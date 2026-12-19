"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { newQrToken } from "@/lib/qr";
import type { ConfirmState } from "@/components/confirm-action";

export async function issueQrAction(
  memberCode: string,
  _previous: ConfirmState,
  _formData: FormData
): Promise<ConfirmState> {
  const user = await requireUser();
  const member = await prisma.member.findFirst({ where: { memberCode, deletedAt: null } });
  if (!member) return { error: "Member not found." };

  const replacing = member.qrToken !== null;
  try {
    await prisma.$transaction([
      // The new secret replaces the old one, so the old card stops working
      prisma.member.update({ where: { id: member.id }, data: { qrToken: newQrToken() } }),
      prisma.auditLog.create({
        data: {
          action: replacing ? "QR_REPLACED" : "QR_ISSUED",
          entityType: "Member",
          entityId: member.id,
          userId: user.id,
        },
      }),
    ]);
  } catch (error) {
    console.error("Issue QR failed:", error);
    return { error: "Could not create the QR card. Check your internet connection and try again." };
  }

  redirect(`/qr/${memberCode}`);
}