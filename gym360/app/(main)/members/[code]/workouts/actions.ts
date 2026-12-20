"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { isValidIsoDate, todayInIndia } from "@/lib/members";
import { parseExercises } from "@/lib/workouts";
import type { ConfirmState } from "@/components/confirm-action";

export type WorkoutFormState = {
  errors: Record<string, string>;
  values: Record<string, string>;
};

// Creates a new plan (planId = null) or saves changes to an existing one
export async function saveWorkoutPlanAction(
  memberCode: string,
  planId: string | null,
  _previous: WorkoutFormState,
  formData: FormData
): Promise<WorkoutFormState> {
  const user = await requireUser();
  const read = (k: string) => String(formData.get(k) ?? "").trim();

  const values = {
    name: read("name"),
    goal: read("goal"),
    startDate: read("startDate"),
    endDate: read("endDate"),
    instructions: read("instructions"),
    dietNotes: read("dietNotes"),
    notes: read("notes"),
    exercises: String(formData.get("exercises") ?? "[]"),
    replaceCurrent: formData.get("replaceCurrent") === "on" ? "on" : "",
  };
  const errors: Record<string, string> = {};

  if (values.name.length < 2) errors.name = "Enter a plan name, e.g. Fat loss – Beginner.";
  if (!isValidIsoDate(values.startDate)) errors.startDate = "Enter a valid start date.";
  if (values.endDate && !isValidIsoDate(values.endDate)) errors.endDate = "Enter a valid end date or leave it empty.";
  else if (values.endDate && values.startDate && values.endDate < values.startDate) {
    errors.endDate = "The end date must be after the start date.";
  }

  const { rows, error } = parseExercises(values.exercises);
  if (error) errors.exercises = error;
  if (Object.keys(errors).length > 0) return { errors, values };

  const member = await prisma.member.findFirst({ where: { memberCode, deletedAt: null } });
  if (!member) return { errors: { form: "Member not found." }, values };

  const planData = {
    name: values.name,
    goal: values.goal || null,
    startDate: new Date(`${values.startDate}T00:00:00Z`),
    endDate: values.endDate ? new Date(`${values.endDate}T00:00:00Z`) : null,
    instructions: values.instructions || null,
    dietNotes: values.dietNotes || null,
    notes: values.notes || null,
  };

  try {
    await prisma.$transaction(async (tx) => {
      if (planId) {
        const existing = await tx.workoutPlan.findFirst({ where: { id: planId, memberId: member.id } });
        if (!existing) throw new Error("NOT_FOUND");
        await tx.workoutPlan.update({ where: { id: planId }, data: planData });
        await tx.workoutExercise.deleteMany({ where: { planId } });
        await tx.workoutExercise.createMany({ data: rows.map((r) => ({ ...r, planId })) });
        await tx.auditLog.create({
          data: {
            action: "WORKOUT_PLAN_UPDATED",
            entityType: "Member",
            entityId: member.id,
            userId: user.id,
            after: { planName: values.name, exercises: rows.length },
          },
        });
      } else {
        if (values.replaceCurrent === "on") {
          await tx.workoutPlan.updateMany({ where: { memberId: member.id, isActive: true }, data: { isActive: false } });
        }
        await tx.workoutPlan.create({
          data: { ...planData, memberId: member.id, exercises: { create: rows } },
        });
        await tx.auditLog.create({
          data: {
            action: "WORKOUT_PLAN_CREATED",
            entityType: "Member",
            entityId: member.id,
            userId: user.id,
            after: { planName: values.name, exercises: rows.length },
          },
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return { errors: { form: "This plan no longer exists." }, values };
    }
    console.error("Save workout plan failed:", error);
    return { errors: { form: "Could not save the plan. Check your internet connection and try again." }, values };
  }

  redirect(`/members/${memberCode}`);
}

// Marks a plan as finished (kept in history)
export async function endWorkoutPlanAction(
  planId: string,
  memberCode: string,
  _previous: ConfirmState,
  _formData: FormData
): Promise<ConfirmState> {
  const user = await requireUser();
  const plan = await prisma.workoutPlan.findUnique({ where: { id: planId }, include: { member: true } });
  if (!plan || plan.member.memberCode !== memberCode) return { error: "Plan not found." };
  if (!plan.isActive) return { error: "This plan has already ended." };

  const today = todayInIndia();
  try {
    await prisma.$transaction([
      prisma.workoutPlan.update({
        where: { id: planId },
        data: { isActive: false, endDate: plan.endDate ?? new Date(`${today}T00:00:00Z`) },
      }),
      prisma.auditLog.create({
        data: {
          action: "WORKOUT_PLAN_ENDED",
          entityType: "Member",
          entityId: plan.memberId,
          userId: user.id,
          after: { planName: plan.name },
        },
      }),
    ]);
  } catch (error) {
    console.error("End workout plan failed:", error);
    return { error: "Could not end the plan. Check your internet connection and try again." };
  }

  redirect(`/members/${memberCode}`);
}

// ───────── DELETE A PLAN ─────────
export async function deleteWorkoutPlanAction(
  planId: string,
  memberCode: string,
  _previous: ConfirmState,
  formData: FormData
): Promise<ConfirmState> {
  const user = await requireUser();
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Please enter a reason (at least 3 letters)." };

  const plan = await prisma.workoutPlan.findUnique({
    where: { id: planId },
    include: { member: true, exercises: { orderBy: { sortOrder: "asc" } } },
  });
  if (!plan || plan.member.memberCode !== memberCode) return { error: "Plan not found." };

  try {
    await prisma.$transaction([
      // Exercises are removed together with the plan
      prisma.workoutPlan.delete({ where: { id: planId } }),
      prisma.auditLog.create({
        data: {
          action: "WORKOUT_PLAN_DELETED",
          entityType: "Member",
          entityId: plan.memberId,
          userId: user.id,
          before: {
            planName: plan.name,
            startDate: plan.startDate.toISOString().slice(0, 10),
            exercises: plan.exercises.map((x) => x.exerciseName).join(", "),
          },
          after: { reason },
        },
      }),
    ]);
  } catch (error) {
    console.error("Delete workout plan failed:", error);
    return { error: "Could not delete the plan. Check your internet connection and try again." };
  }

  redirect(`/members/${memberCode}`);
}

// ───────── MAKE AN OLD PLAN CURRENT AGAIN ─────────
export async function reactivateWorkoutPlanAction(
  planId: string,
  memberCode: string,
  _previous: ConfirmState,
  _formData: FormData
): Promise<ConfirmState> {
  const user = await requireUser();
  const plan = await prisma.workoutPlan.findUnique({ where: { id: planId }, include: { member: true } });
  if (!plan || plan.member.memberCode !== memberCode) return { error: "Plan not found." };
  if (plan.isActive) return { error: "This plan is already the current plan." };

  try {
    await prisma.$transaction([
      prisma.workoutPlan.updateMany({ where: { memberId: plan.memberId, isActive: true }, data: { isActive: false } }),
      prisma.workoutPlan.update({ where: { id: planId }, data: { isActive: true, endDate: null } }),
      prisma.auditLog.create({
        data: {
          action: "WORKOUT_PLAN_REACTIVATED",
          entityType: "Member",
          entityId: plan.memberId,
          userId: user.id,
          after: { planName: plan.name },
        },
      }),
    ]);
  } catch (error) {
    console.error("Reactivate workout plan failed:", error);
    return { error: "Could not update the plan. Check your internet connection and try again." };
  }

  redirect(`/members/${memberCode}`);
}