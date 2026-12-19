"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { isValidIsoDate, todayInIndia } from "@/lib/members";
import { formatRupees, rupeesToPaise } from "@/lib/money";
import { addDays } from "@/lib/memberships";
import { METHODS, MONEY_INCLUDE, membershipMoney, type MethodKey } from "@/lib/payments";

export type PaymentFormState = {
  errors: Record<string, string>;
  values: Record<string, string>;
};

function isMethod(value: string): value is MethodKey {
  return (METHODS as string[]).includes(value);
}

export async function recordPaymentAction(
  memberCode: string,
  _previous: PaymentFormState,
  formData: FormData
): Promise<PaymentFormState> {
  const user = await requireUser();

  const values = {
    membershipId: String(formData.get("membershipId") ?? ""),
    amount: String(formData.get("amount") ?? "").trim(),
    paymentDate: String(formData.get("paymentDate") ?? "").trim(),
    method: String(formData.get("method") ?? ""),
    reference: String(formData.get("reference") ?? "").trim(),
    notes: String(formData.get("notes") ?? "").trim(),
    requestId: String(formData.get("requestId") ?? ""),
  };
  const errors: Record<string, string> = {};
  const today = todayInIndia();

  if (!values.requestId) errors.form = "Please reload the page and try again.";
  if (!values.membershipId) errors.membershipId = "Choose a membership.";

  const amountPaise = rupeesToPaise(values.amount);
  if (amountPaise === null || amountPaise <= 0) errors.amount = "Enter the amount in rupees, e.g. 1000.";

  if (!isValidIsoDate(values.paymentDate)) errors.paymentDate = "Enter a valid date.";
  else if (values.paymentDate > today) errors.paymentDate = "The payment date cannot be in the future.";
  else if (values.paymentDate < addDays(today, -730)) errors.paymentDate = "The date is more than 2 years ago. Please check it.";

  const method = values.method;
  if (!isMethod(method)) errors.method = "Choose how the member paid.";

  if (Object.keys(errors).length > 0 || amountPaise === null || !isMethod(method)) {
    return { errors, values };
  }

  // Already saved? (e.g. the button was clicked twice)
  const already = await prisma.payment.findUnique({ where: { clientRequestId: values.requestId } });
  if (already) redirect(`/members/${memberCode}?paid=${already.receiptNumber}`);

  let receiptNumber: string;
  try {
    receiptNumber = await prisma.$transaction(async (tx) => {
      const membership = await tx.membership.findUnique({
        where: { id: values.membershipId },
        include: { member: true, ...MONEY_INCLUDE },
      });
      if (!membership || membership.member.memberCode !== memberCode || membership.member.deletedAt) {
        throw new Error("NOT_FOUND");
      }
      if (membership.state === "CANCELLED") throw new Error("CANCELLED");

      const { balance } = membershipMoney(membership);
      if (amountPaise > balance) throw new Error(`TOO_MUCH:${balance}`);

      const counter = await tx.counter.upsert({
        where: { name: "receipt" },
        create: { name: "receipt", value: 1 },
        update: { value: { increment: 1 } },
      });
      const code = `RCT${String(counter.value).padStart(4, "0")}`;

      await tx.payment.create({
        data: {
          receiptNumber: code,
          clientRequestId: values.requestId,
          memberId: membership.memberId,
          paymentDate: new Date(`${values.paymentDate}T00:00:00Z`),
          amountPaise,
          method,
          reference: values.reference || null,
          notes: values.notes || null,
          allocations: { create: { membershipId: membership.id, amountPaise } },
        },
      });

      await tx.auditLog.create({
        data: {
          action: "PAYMENT_RECORDED",
          entityType: "Member",
          entityId: membership.memberId,
          userId: user.id,
          after: {
            receiptNumber: code,
            membershipCode: membership.membershipCode,
            amountPaise,
            method,
            balanceAfterPaise: balance - amountPaise,
          },
        },
      });

      return code;
    });
  } catch (error) {
    // Two clicks at the same moment: the second one finds the first payment
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      const saved = await prisma.payment.findUnique({ where: { clientRequestId: values.requestId } });
      if (saved) redirect(`/members/${memberCode}?paid=${saved.receiptNumber}`);
    }
    const message = error instanceof Error ? error.message : "";
    if (message === "NOT_FOUND") return { errors: { form: "Membership not found." }, values };
    if (message === "CANCELLED") return { errors: { membershipId: "This membership is cancelled." }, values };
    if (message.startsWith("TOO_MUCH:")) {
      const balance = Number(message.slice("TOO_MUCH:".length));
      return {
        errors: {
          amount: balance === 0
            ? "This membership is already fully paid."
            : `The amount is more than the pending balance (${formatRupees(balance)}).`,
        },
        values,
      };
    }
    console.error("Record payment failed:", error);
    return { errors: { form: "Could not save the payment. Check your internet connection and try again." }, values };
  }

  redirect(`/members/${memberCode}?paid=${receiptNumber}`);
}