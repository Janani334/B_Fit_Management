"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export async function assignTrainerAction(memberCode: string, fd: FormData) {
  const user = await requireUser();
  const trainerId = String(fd.get("trainerId") ?? "") || null;

  const member = await prisma.member.findUnique({ where: { memberCode }, include: { trainer: true } });
  if (!member || member.deletedAt) throw new Error("Member not found.");
  if (member.trainerId === trainerId) redirect(`/members/${memberCode}`);

  let next = null;
  if (trainerId) {
    next = await prisma.trainer.findFirst({ where: { id: trainerId, deletedAt: null, isActive: true } });
    if (!next) throw new Error("This trainer is not active.");
  }

  await prisma.$transaction([
    prisma.member.update({ where: { id: member.id }, data: { trainerId } }),
    prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "MEMBER_TRAINER_CHANGED",
        entityType: "Member",
        entityId: member.id,
        before: { trainer: member.trainer ? `${member.trainer.trainerCode} ${member.trainer.fullName}` : null },
        after: { trainer: next ? `${next.trainerCode} ${next.fullName}` : null },
      },
    }),
  ]);

  revalidatePath(`/members/${memberCode}`);
  revalidatePath("/trainers");
  redirect(`/members/${memberCode}`);
}