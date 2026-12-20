"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { istToday } from "@/lib/expenses";

export async function saveLeaveReasonAction(input: {
  memberId: string;
  date: string;
  reason: string;
}): Promise<{ error?: string }> {
  const user = await requireUser();
  const reason = input.reason.trim().slice(0, 100);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || isNaN(Date.parse(input.date))) return { error: "Invalid date." };
  if (input.date > istToday()) return { error: "You can't add a reason for a future day." };

  const member = await prisma.member.findUnique({ where: { id: input.memberId }, select: { id: true, deletedAt: true } });
  if (!member || member.deletedAt) return { error: "Member not found." };

  const leaveDate = new Date(input.date + "T00:00:00Z");
  const key = { memberId_leaveDate: { memberId: member.id, leaveDate } };
  const old = await prisma.memberLeave.findUnique({ where: key });

  if (!reason) {
    if (old) {
      await prisma.$transaction([
        prisma.memberLeave.delete({ where: key }),
        prisma.auditLog.create({
          data: {
            userId: user.id, action: "LEAVE_REASON_REMOVED", entityType: "Member", entityId: member.id,
            before: { date: input.date, reason: old.reason },
          },
        }),
      ]);
    }
  } else if (old?.reason !== reason) {
    await prisma.$transaction([
      prisma.memberLeave.upsert({
        where: key,
        create: { memberId: member.id, leaveDate, reason, createdById: user.id },
        update: { reason },
      }),
      prisma.auditLog.create({
        data: {
          userId: user.id, action: "LEAVE_REASON_SET", entityType: "Member", entityId: member.id,
          before: { reason: old?.reason ?? null },
          after: { date: input.date, reason },
        },
      }),
    ]);
  }

  revalidatePath("/attendance/register");
  return {};
}