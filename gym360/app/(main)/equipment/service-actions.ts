"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { METHOD_LABEL } from "@/lib/payments";
import { istToday, addDaysIso } from "@/lib/expenses";
import {
  CONDITION_LABEL, SERVICE_TYPE_LABEL, type ConditionKey, type ServiceTypeKey,
} from "@/lib/equipment";
import type { ConfirmState } from "@/components/confirm-action";

export type ServiceFormState = { error?: string; values?: Record<string, string> };

const FIELDS = [
  "clientRequestId", "type", "servicedOn", "description", "cost", "vendor",
  "method", "addExpense", "newCondition", "nextServiceOn",
] as const;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export async function recordServiceAction(code: string, _prev: ServiceFormState, fd: FormData): Promise<ServiceFormState> {
  const user = await requireUser();
  const v: Record<string, string> = {};
  for (const f of FIELDS) v[f] = String(fd.get(f) ?? "").trim();
  const fail = (error: string) => ({ error, values: v });

  const eq = await prisma.equipment.findUnique({ where: { equipmentCode: code } });
  if (!eq || eq.deletedAt) return fail("Equipment not found.");

  if (!(v.type in SERVICE_TYPE_LABEL)) return fail("Choose service, repair or inspection.");
  if (!ISO.test(v.servicedOn) || isNaN(Date.parse(v.servicedOn))) return fail("Choose the date.");
  if (v.servicedOn > istToday()) return fail("The date can't be in the future.");
  if (v.description.length < 3) return fail("Write what was done.");
  if (!(v.newCondition in CONDITION_LABEL)) return fail("Choose the condition after this work.");

  let costPaise: number | null = null;
  if (v.cost) {
    const n = Number(v.cost.replace(/,/g, ""));
    if (!isFinite(n) || n < 0 || n > 10000000) return fail("Enter a valid cost in rupees.");
    costPaise = Math.round(n * 100);
  }

  const addExpense = v.addExpense === "on";
  if (addExpense && !costPaise) return fail("Enter the cost to save it as an expense.");
  if (addExpense && !(v.method in METHOD_LABEL)) return fail("Choose how it was paid.");

  let nextServiceOn: Date | null = null;
  if (v.nextServiceOn) {
    if (!ISO.test(v.nextServiceOn) || isNaN(Date.parse(v.nextServiceOn))) return fail("Check the next service date.");
    if (v.nextServiceOn <= v.servicedOn) return fail("Next service date must be after the service date.");
    nextServiceOn = new Date(v.nextServiceOn + "T00:00:00Z");
  } else if (eq.serviceEveryDays) {
    nextServiceOn = new Date(addDaysIso(v.servicedOn, eq.serviceEveryDays) + "T00:00:00Z");
  }

  // Double-submit protection
  if (addExpense && v.clientRequestId) {
    const dup = await prisma.expense.findUnique({ where: { clientRequestId: v.clientRequestId } });
    if (dup) redirect(`/equipment/${code}?saved=1`);
  }
  const recent = await prisma.equipmentService.findFirst({
    where: {
      equipmentId: eq.id, description: v.description, voidedAt: null,
      servicedOn: new Date(v.servicedOn + "T00:00:00Z"),
      createdAt: { gte: new Date(Date.now() - 60_000) },
    },
  });
  if (recent) redirect(`/equipment/${code}?saved=1`);

  const type = v.type as ServiceTypeKey;

  await prisma.$transaction(async (tx) => {
    let expenseId: string | null = null;

    if (addExpense && costPaise) {
      const c = await tx.counter.upsert({
        where: { name: "EXP" },
        create: { name: "EXP", value: 1 },
        update: { value: { increment: 1 } },
      });
      const exp = await tx.expense.create({
        data: {
          expenseCode: `EXP${String(c.value).padStart(4, "0")}`,
          clientRequestId: v.clientRequestId || crypto.randomUUID(),
          category: type === "REPAIR" ? "EQUIPMENT_REPAIR" : "MAINTENANCE",
          description: `${SERVICE_TYPE_LABEL[type]}: ${eq.name} (${code}) – ${v.description}`.slice(0, 200),
          amountPaise: costPaise,
          spentOn: new Date(v.servicedOn + "T00:00:00Z"),
          method: v.method as keyof typeof METHOD_LABEL,
          paidTo: v.vendor || null,
          createdById: user.id,
        },
      });
      expenseId = exp.id;
      await tx.auditLog.create({
        data: {
          userId: user.id, action: "EXPENSE_RECORDED", entityType: "Expense", entityId: exp.id,
          after: { expenseCode: exp.expenseCode, amountPaise: costPaise, equipmentCode: code },
        },
      });
    }

    const s = await tx.equipmentService.create({
      data: {
        equipmentId: eq.id, type,
        servicedOn: new Date(v.servicedOn + "T00:00:00Z"),
        description: v.description, costPaise, vendor: v.vendor || null,
        nextServiceOn, expenseId, createdById: user.id,
      },
    });

    await tx.equipment.update({
      where: { id: eq.id },
      data: { condition: v.newCondition as ConditionKey, nextServiceOn },
    });

    await tx.auditLog.create({
      data: {
        userId: user.id, action: "EQUIPMENT_SERVICE_RECORDED", entityType: "Equipment", entityId: eq.id,
        before: { condition: eq.condition, nextServiceOn: eq.nextServiceOn?.toISOString().slice(0, 10) ?? null },
        after: {
          serviceId: s.id, type, costPaise, condition: v.newCondition,
          nextServiceOn: nextServiceOn?.toISOString().slice(0, 10) ?? null,
        },
      },
    });
  });

  revalidatePath(`/equipment/${code}`);
  revalidatePath("/equipment");
  revalidatePath("/expenses");
  redirect(`/equipment/${code}?saved=1`);
}

export async function voidServiceAction(
  serviceId: string, code: string, _prev: ConfirmState, fd: FormData,
): Promise<ConfirmState> {
  const user = await requireUser();
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Please enter a reason (at least 3 letters)." };

  const s = await prisma.equipmentService.findUnique({ where: { id: serviceId }, include: { expense: true } });
  if (!s) return { error: "Record not found." };
  if (s.voidedAt) return { error: "Already voided." };

  await prisma.$transaction(async (tx) => {
    await tx.equipmentService.update({ where: { id: s.id }, data: { voidedAt: new Date(), voidReason: reason } });
    if (s.expense && !s.expense.voidedAt) {
      await tx.expense.update({
        where: { id: s.expense.id },
        data: { voidedAt: new Date(), voidReason: `Service record voided: ${reason}`, voidedById: user.id },
      });
      await tx.auditLog.create({
        data: {
          userId: user.id, action: "EXPENSE_VOIDED", entityType: "Expense", entityId: s.expense.id,
          before: { status: "VALID" },
          after: { expenseCode: s.expense.expenseCode, amountPaise: s.expense.amountPaise, reason },
        },
      });
    }
    await tx.auditLog.create({
      data: {
        userId: user.id, action: "EQUIPMENT_SERVICE_VOIDED", entityType: "Equipment", entityId: s.equipmentId,
        after: { serviceId: s.id, reason },
      },
    });
  });

  revalidatePath(`/equipment/${code}`);
  revalidatePath("/expenses");
  redirect(`/equipment/${code}`);
}