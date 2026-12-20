"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { METHOD_LABEL } from "@/lib/payments";
import { EXPENSE_CATEGORY_LABEL, istToday, type ExpenseCategoryKey } from "@/lib/expenses";
import type { ConfirmState } from "@/components/confirm-action";

export type ExpenseFormState = { error?: string; values?: Record<string, string> };

const FIELDS = [
  "clientRequestId", "category", "description", "amount", "spentOn",
  "method", "paidTo", "referenceNo", "trainerId", "notes",
] as const;

export async function createExpenseAction(_prev: ExpenseFormState, fd: FormData): Promise<ExpenseFormState> {
  const user = await requireUser();
  const v: Record<string, string> = {};
  for (const f of FIELDS) v[f] = String(fd.get(f) ?? "").trim();
  const fail = (error: string) => ({ error, values: v });

  if (!v.clientRequestId) return fail("Form expired. Please reload the page.");

  // Same form submitted twice (double click / slow network) → don't save twice
  const existing = await prisma.expense.findUnique({ where: { clientRequestId: v.clientRequestId } });
  if (existing) redirect(`/expenses?saved=${existing.expenseCode}`);

  if (!(v.category in EXPENSE_CATEGORY_LABEL)) return fail("Choose a category.");
  if (v.description.length < 2) return fail("Write what this expense was for.");

  const amount = Number(v.amount.replace(/,/g, ""));
  if (!isFinite(amount) || amount <= 0 || amount > 10000000) return fail("Enter a valid amount in rupees.");
  const amountPaise = Math.round(amount * 100);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.spentOn) || isNaN(Date.parse(v.spentOn))) return fail("Choose the date.");
  if (v.spentOn > istToday()) return fail("The date can't be in the future.");
  if (v.spentOn < "2000-01-01") return fail("Check the date.");

  if (!(v.method in METHOD_LABEL)) return fail("Choose how it was paid.");

  let trainer = null;
  if (v.category === "SALARY" && v.trainerId) {
    trainer = await prisma.trainer.findFirst({ where: { id: v.trainerId, deletedAt: null } });
    if (!trainer) return fail("Choose a valid trainer.");
  }

  const expense = await prisma.$transaction(async (tx) => {
    const c = await tx.counter.upsert({
      where: { name: "EXP" },
      create: { name: "EXP", value: 1 },
      update: { value: { increment: 1 } },
    });
    const e = await tx.expense.create({
      data: {
        expenseCode: `EXP${String(c.value).padStart(4, "0")}`,
        clientRequestId: v.clientRequestId,
        category: v.category as ExpenseCategoryKey,
        description: v.description,
        amountPaise,
        spentOn: new Date(v.spentOn + "T00:00:00Z"),
        method: v.method as keyof typeof METHOD_LABEL,
        paidTo: v.paidTo || trainer?.fullName || null,
        referenceNo: v.referenceNo || null,
        notes: v.notes || null,
        trainerId: trainer?.id ?? null,
        createdById: user.id,
      },
    });
    await tx.auditLog.create({
      data: {
        userId: user.id, action: "EXPENSE_RECORDED", entityType: "Expense", entityId: e.id,
        after: { expenseCode: e.expenseCode, category: e.category, amountPaise, spentOn: v.spentOn },
      },
    });
    return e;
  });

  revalidatePath("/expenses");
  redirect(`/expenses?saved=${expense.expenseCode}`);
}

export async function voidExpenseAction(
  id: string, returnTo: string, _prev: ConfirmState, fd: FormData,
): Promise<ConfirmState> {
  const user = await requireUser();
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Please enter a reason (at least 3 letters)." };

  const e = await prisma.expense.findUnique({ where: { id } });
  if (!e) return { error: "Expense not found." };
  if (e.voidedAt) return { error: "This expense is already voided." };

  await prisma.$transaction([
    prisma.expense.update({
      where: { id },
      data: { voidedAt: new Date(), voidReason: reason, voidedById: user.id },
    }),
    prisma.auditLog.create({
      data: {
        userId: user.id, action: "EXPENSE_VOIDED", entityType: "Expense", entityId: id,
        before: { status: "VALID" },
        after: { expenseCode: e.expenseCode, amountPaise: e.amountPaise, reason },
      },
    }),
  ]);

  revalidatePath("/expenses");
  redirect(returnTo.startsWith("/expenses") ? returnTo : "/expenses");
}