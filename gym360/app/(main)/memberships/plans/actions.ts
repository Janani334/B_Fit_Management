"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { rupeesToPaise } from "@/lib/money";

export type PlanFormState = {
  errors: Record<string, string>;
  values: Record<string, string>;
};

export async function savePlanAction(
  planId: string | null,
  _previous: PlanFormState,
  formData: FormData
): Promise<PlanFormState> {
  const user = await requireUser();

  const values = {
    name: String(formData.get("name") ?? "").trim(),
    durationValue: String(formData.get("durationValue") ?? "").trim(),
    durationUnit: String(formData.get("durationUnit") ?? "").trim(),
    fee: String(formData.get("fee") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
  };
  const errors: Record<string, string> = {};

  if (values.name.length < 2) errors.name = "Enter a plan name, e.g. 3 Months.";

   const unit: "DAY" | "MONTH" | null =
    values.durationUnit === "DAY" ? "DAY" : values.durationUnit === "MONTH" ? "MONTH" : null;
  if (!unit) errors.durationUnit = "Choose days or months.";

  const durationValue = Number(values.durationValue);
  const maxValue = unit === "DAY" ? 365 : 36;
  if (!Number.isInteger(durationValue) || durationValue < 1 || durationValue > maxValue) {
    errors.durationValue = `Enter a whole number from 1 to ${maxValue}.`;
  }

  const feePaise = rupeesToPaise(values.fee);
  if (feePaise === null || feePaise <= 0) errors.fee = "Enter the fee in rupees, e.g. 2500.";

  if (Object.keys(errors).length > 0 || !unit || feePaise === null) {
    return { errors, values };
  }

  const data = {
    name: values.name,
    durationValue,
    durationUnit: unit,
    defaultFeePaise: feePaise,
    description: values.description || null,
  };

  try {
    await prisma.$transaction(async (tx) => {
      if (planId) {
        const existing = await tx.membershipPlan.findUnique({ where: { id: planId } });
        if (!existing) throw new Error("NOT_FOUND");
        await tx.membershipPlan.update({ where: { id: planId }, data });
        await tx.auditLog.create({
          data: {
            action: "PLAN_UPDATED",
            entityType: "MembershipPlan",
            entityId: planId,
            userId: user.id,
            before: {
              name: existing.name,
              durationValue: existing.durationValue,
              durationUnit: existing.durationUnit,
              defaultFeePaise: existing.defaultFeePaise,
            },
            after: { name: data.name, durationValue, durationUnit: unit, defaultFeePaise: feePaise },
          },
        });
      } else {
        const plan = await tx.membershipPlan.create({ data });
        await tx.auditLog.create({
          data: {
            action: "PLAN_CREATED",
            entityType: "MembershipPlan",
            entityId: plan.id,
            userId: user.id,
            after: { name: data.name, durationValue, durationUnit: unit, defaultFeePaise: feePaise },
          },
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return { errors: { form: "This plan no longer exists." }, values };
    }
    console.error("Save plan failed:", error);
    return { errors: { form: "Could not save the plan. Check your internet connection and try again." }, values };
  }

  redirect("/memberships/plans?saved=1");
}

export async function togglePlanAction(planId: string) {
  const user = await requireUser();
  const plan = await prisma.membershipPlan.findUnique({ where: { id: planId } });
  if (!plan) redirect("/memberships/plans");

  await prisma.$transaction([
    prisma.membershipPlan.update({ where: { id: planId }, data: { isActive: !plan.isActive } }),
    prisma.auditLog.create({
      data: {
        action: plan.isActive ? "PLAN_DEACTIVATED" : "PLAN_ACTIVATED",
        entityType: "MembershipPlan",
        entityId: planId,
        userId: user.id,
      },
    }),
  ]);

  redirect("/memberships/plans");
}