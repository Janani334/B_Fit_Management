"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { istToday } from "@/lib/expenses";
import { KIND_LABEL, type Kind } from "@/lib/reminder-messages";
import type { ConfirmState } from "@/components/confirm-action";

export type LogInput = {
  kind: string;
  channel: "WHATSAPP" | "SMS";
  memberId: string | null;
  enquiryId: string | null;
  toMobile: string;
  toName: string;
  message: string;
};

export async function logReminderAction(input: LogInput) {
  const user = await requireUser();
  if (!(input.kind in KIND_LABEL)) return;
  if (input.channel !== "WHATSAPP" && input.channel !== "SMS") return;
  if (!/^\d{10}$/.test(input.toMobile)) return;

  await prisma.reminderLog.create({
    data: {
      kind: input.kind as Kind,
      channel: input.channel,
      memberId: input.memberId,
      enquiryId: input.enquiryId,
      toMobile: input.toMobile,
      toName: input.toName.slice(0, 100),
      message: input.message.slice(0, 1000),
      sentOn: new Date(istToday() + "T00:00:00Z"),
      createdById: user.id,
    },
  });
  revalidatePath("/reminders");
}

export async function markContactVerifiedAction(
  memberId: string, returnTo: string, _prev: ConfirmState, _fd: FormData,
): Promise<ConfirmState> {
  const user = await requireUser();
  const c = await prisma.memberContact.findUnique({ where: { memberId } });
  if (!c) return { error: "This member has no contact number." };

  if (!c.contactVerified) {
    await prisma.$transaction([
      prisma.memberContact.update({ where: { memberId }, data: { contactVerified: true } }),
      prisma.auditLog.create({
        data: {
          userId: user.id, action: "CONTACT_VERIFIED", entityType: "Member", entityId: memberId,
          before: { contactVerified: false }, after: { contactVerified: true, mobile: c.primaryMobile },
        },
      }),
    ]);
  }
  revalidatePath("/reminders");
  redirect(returnTo.startsWith("/reminders") ? returnTo : "/reminders");
}