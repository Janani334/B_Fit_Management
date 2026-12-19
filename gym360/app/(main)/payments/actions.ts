"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { MONEY_INCLUDE, membershipMoney } from "@/lib/payments";
import type { ConfirmState } from "@/components/confirm-action";

// Marks a wrong payment as Reversed. It is never deleted.
export async function reversePaymentAction(
  paymentId: string,
  returnTo: string,
  _previous: ConfirmState,
  formData: FormData
): Promise<ConfirmState> {
  const user = await requireUser();
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Please enter a reason (at least 3 letters)." };

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { allocations: { include: { membership: { include: MONEY_INCLUDE } } } },
  });
  if (!payment) return { error: "Payment not found." };
  if (payment.status === "REVERSED") return { error: "This payment is already reversed." };

  // Don't allow it if money from this payment was already refunded
  for (const a of payment.allocations) {
    const money = membershipMoney(a.membership);
    if (money.netPaid - a.amountPaise < 0) {
      return {
        error: `Cannot reverse: ${a.membership.membershipCode} has refunds that depend on this payment.`,
      };
    }
  }

  try {
    await prisma.$transaction([
      prisma.payment.update({
        where: { id: paymentId },
        data: { status: "REVERSED", reversedAt: new Date(), reversalReason: reason },
      }),
      prisma.auditLog.create({
        data: {
          action: "PAYMENT_REVERSED",
          entityType: "Member",
          entityId: payment.memberId,
          userId: user.id,
          after: { receiptNumber: payment.receiptNumber, amountPaise: payment.amountPaise, reason },
        },
      }),
    ]);
  } catch (error) {
    console.error("Reverse payment failed:", error);
    return { error: "Could not reverse the payment. Check your internet connection and try again." };
  }

  // Only go back to pages inside the app
  const safeReturn = returnTo.startsWith("/payments") || returnTo.startsWith("/members") ? returnTo : "/payments";
  redirect(safeReturn);
}