"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { isValidIsoDate, todayInIndia } from "@/lib/members";
import { formatRupees, rupeesToPaise } from "@/lib/money";
import { addDays } from "@/lib/memberships";
import { METHODS, MONEY_INCLUDE, membershipMoney, type MethodKey } from "@/lib/payments";

export type RefundFormState = {
  errors: Record<string, string>;
  values: Record<string, string>;
};

function isMethod(value: string): value is MethodKey {
  return (METHODS as string[]).includes(value);
}

export async function recordRefundAction(
  memberCode: string,
  _previous: RefundFormState,
  formData: FormData
): Promise<RefundFormState> {
  const user = await requireUser();

  const values = {
    membershipId: String(formData.get("membershipId") ?? ""),
    amount: String(formData.get("amount") ?? "").trim(),
    refundDate: String(formData.get("refundDate") ?? "").trim(),
    method: String(formData.get("method") ?? ""),
    reason: String(formData.get("reason") ?? "").trim(),
    requestId: String(formData.get("requestId") ?? ""),
  };
  const errors: Record<string, string> = {};
  const today = todayInIndia();

  if (!values.requestId) errors.form = "Please reload the page and try again.";
  if (!values.membershipId) errors.membershipId = "Choose a membership.";

  const amountPaise = rupeesToPaise(values.amount);
  if (amountPaise === null || amountPaise <= 0) errors.amount = "Enter the refund amount in rupees.";

  if (!isValidIsoDate(values.refundDate)) errors.refundDate = "Enter a valid date.";
  else if (values.refundDate > today) errors.refundDate = "The refund date cannot be in the future.";
  else if (values.refundDate < addDays(today, -730)) errors.refundDate = "The date is more than 2 years ago. Please check it.";

  const method = values.method;
  if (!isMethod(method)) errors.method = "Choose how the money was returned.";
  if (values.reason.length < 3) errors.reason = "Please enter the reason for the refund.";

  if (Object.keys(errors).length > 0 || amountPaise === null || !isMethod(method)) {
    return { errors, values };
  }

  // Already saved? (double click)
  const already = await prisma.refund.findUnique({ where: { clientRequestId: values.requestId } });
  if (already) redirect(`/refunds/${already.refundNumber}`);

  let refundNumber: string;
  try {
    refundNumber = await prisma.$transaction(async (tx) => {
      const membership = await tx.membership.findUnique({
        where: { id: values.membershipId },
        include: { member: true, ...MONEY_INCLUDE },
      });
      if (!membership || membership.member.memberCode !== memberCode) throw new Error("NOT_FOUND");

      const { netPaid } = membershipMoney(membership);
      if (amountPaise > netPaid) throw new Error(`TOO_MUCH:${netPaid}`);

      const counter = await tx.counter.upsert({
        where: { name: "refund" },
        create: { name: "refund", value: 1 },
        update: { value: { increment: 1 } },
      });
      const code = `RFD${String(counter.value).padStart(4, "0")}`;

      await tx.refund.create({
        data: {
          refundNumber: code,
          clientRequestId: values.requestId,
          memberId: membership.memberId,
          membershipId: membership.id,
          refundDate: new Date(`${values.refundDate}T00:00:00Z`),
          amountPaise,
          method,
          reason: values.reason,
        },
      });

      await tx.auditLog.create({
        data: {
          action: "REFUND_RECORDED",
          entityType: "Member",
          entityId: membership.memberId,
          userId: user.id,
          after: {
            refundNumber: code,
            membershipCode: membership.membershipCode,
            amountPaise,
            method,
            reason: values.reason,
          },
        },
      });

      return code;
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      const saved = await prisma.refund.findUnique({ where: { clientRequestId: values.requestId } });
      if (saved) redirect(`/refunds/${saved.refundNumber}`);
    }
    const message = error instanceof Error ? error.message : "";
    if (message === "NOT_FOUND") return { errors: { form: "Membership not found." }, values };
    if (message.startsWith("TOO_MUCH:")) {
      const paid = Number(message.slice("TOO_MUCH:".length));
      return { errors: { amount: `You can refund at most ${formatRupees(paid)} (the amount paid for this membership).` }, values };
    }
    console.error("Record refund failed:", error);
    return { errors: { form: "Could not save the refund. Check your internet connection and try again." }, values };
  }

  redirect(`/refunds/${refundNumber}`);
}