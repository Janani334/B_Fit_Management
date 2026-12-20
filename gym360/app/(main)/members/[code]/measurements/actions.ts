"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { isValidIsoDate, todayInIndia } from "@/lib/members";
import { addDays } from "@/lib/memberships";
import { MEASURE_FIELDS, type MeasureKey } from "@/lib/fitness";
import type { ConfirmState } from "@/components/confirm-action";

export type MeasurementFormState = {
  errors: Record<string, string>;
  values: Record<string, string>;
};

type Parsed = {
  measuredOn: string;
  notes: string | null;
  data: Record<MeasureKey, number | null>;
};

// Checks the form. Used by both "add" and "edit".
function parseMeasurementForm(formData: FormData) {
  const values: Record<string, string> = {
    measuredOn: String(formData.get("measuredOn") ?? "").trim(),
    notes: String(formData.get("notes") ?? "").trim(),
  };
  for (const f of MEASURE_FIELDS) values[f.key] = String(formData.get(f.key) ?? "").trim();

  const errors: Record<string, string> = {};
  const today = todayInIndia();

  if (!isValidIsoDate(values.measuredOn)) errors.measuredOn = "Enter a valid date.";
  else if (values.measuredOn > today) errors.measuredOn = "The date cannot be in the future.";
  else if (values.measuredOn < addDays(today, -3650)) errors.measuredOn = "Please check the date.";

  const data = {} as Record<MeasureKey, number | null>;
  for (const f of MEASURE_FIELDS) {
    const raw = values[f.key];
    if (raw === "") {
      data[f.key] = null;
      continue;
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n < f.min || n > f.max) {
      errors[f.key] = `Enter ${f.label.toLowerCase()} between ${f.min} and ${f.max} ${f.unit}.`;
    } else {
      data[f.key] = Math.round(n * 10) / 10;
    }
  }

  if (MEASURE_FIELDS.every((f) => values[f.key] === "")) errors.form = "Enter at least one measurement.";

  const parsed: Parsed | null =
    Object.keys(errors).length > 0 ? null : { measuredOn: values.measuredOn, notes: values.notes || null, data };
  return { errors, values, parsed };
}

// ───────── ADD ─────────
export async function addMeasurementAction(
  memberCode: string,
  _previous: MeasurementFormState,
  formData: FormData
): Promise<MeasurementFormState> {
  const user = await requireUser();
  const { errors, values, parsed } = parseMeasurementForm(formData);
  if (!parsed) return { errors, values };

  const member = await prisma.member.findFirst({ where: { memberCode, deletedAt: null } });
  if (!member) return { errors: { form: "Member not found." }, values };

  try {
    await prisma.$transaction(async (tx) => {
      await tx.fitnessMeasurement.create({
        data: {
          memberId: member.id,
          measuredOn: new Date(`${parsed.measuredOn}T00:00:00Z`),
          notes: parsed.notes,
          ...parsed.data,
        },
      });
      await tx.auditLog.create({
        data: {
          action: "MEASUREMENT_ADDED",
          entityType: "Member",
          entityId: member.id,
          userId: user.id,
          after: { measuredOn: parsed.measuredOn, ...parsed.data },
        },
      });
    });
  } catch (error) {
    console.error("Add measurement failed:", error);
    return { errors: { form: "Could not save. Check your internet connection and try again." }, values };
  }

  redirect(`/members/${memberCode}`);
}

// ───────── EDIT ─────────
export async function updateMeasurementAction(
  measurementId: string,
  memberCode: string,
  _previous: MeasurementFormState,
  formData: FormData
): Promise<MeasurementFormState> {
  const user = await requireUser();
  const { errors, values, parsed } = parseMeasurementForm(formData);
  if (!parsed) return { errors, values };

  const existing = await prisma.fitnessMeasurement.findUnique({
    where: { id: measurementId },
    include: { member: true },
  });
  if (!existing || existing.member.memberCode !== memberCode) {
    return { errors: { form: "Measurement not found." }, values };
  }

  // Compare old and new values
  const before: Record<string, string | number | null> = {
    measuredOn: existing.measuredOn.toISOString().slice(0, 10),
    notes: existing.notes,
  };
  const after: Record<string, string | number | null> = { measuredOn: parsed.measuredOn, notes: parsed.notes };
  for (const f of MEASURE_FIELDS) {
    before[f.key] = existing[f.key];
    after[f.key] = parsed.data[f.key];
  }
  const changed = Object.keys(after).filter((k) => before[k] !== after[k]);
  if (changed.length === 0) redirect(`/members/${memberCode}`);

  try {
    await prisma.$transaction([
      prisma.fitnessMeasurement.update({
        where: { id: measurementId },
        data: {
          measuredOn: new Date(`${parsed.measuredOn}T00:00:00Z`),
          notes: parsed.notes,
          ...parsed.data,
        },
      }),
      prisma.auditLog.create({
        data: {
          action: "MEASUREMENT_UPDATED",
          entityType: "Member",
          entityId: existing.memberId,
          userId: user.id,
          before: Object.fromEntries(changed.map((k) => [k, before[k]])),
          after: Object.fromEntries(changed.map((k) => [k, after[k]])),
        },
      }),
    ]);
  } catch (error) {
    console.error("Update measurement failed:", error);
    return { errors: { form: "Could not save the changes. Check your internet connection and try again." }, values };
  }

  redirect(`/members/${memberCode}`);
}

// ───────── DELETE ─────────
export async function deleteMeasurementAction(
  measurementId: string,
  memberCode: string,
  _previous: ConfirmState,
  formData: FormData
): Promise<ConfirmState> {
  const user = await requireUser();
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Please enter a reason (at least 3 letters)." };

  const m = await prisma.fitnessMeasurement.findUnique({ where: { id: measurementId }, include: { member: true } });
  if (!m || m.member.memberCode !== memberCode) return { error: "Measurement not found." };

  try {
    await prisma.$transaction([
      prisma.fitnessMeasurement.delete({ where: { id: measurementId } }),
      prisma.auditLog.create({
        data: {
          action: "MEASUREMENT_DELETED",
          entityType: "Member",
          entityId: m.memberId,
          userId: user.id,
          before: {
            measuredOn: m.measuredOn.toISOString().slice(0, 10),
            weightKg: m.weightKg, heightCm: m.heightCm, chestCm: m.chestCm, waistCm: m.waistCm,
            hipCm: m.hipCm, armCm: m.armCm, thighCm: m.thighCm, bodyFatPct: m.bodyFatPct,
          },
          after: { reason },
        },
      }),
    ]);
  } catch (error) {
    console.error("Delete measurement failed:", error);
    return { error: "Could not delete. Check your internet connection and try again." };
  }

  redirect(`/members/${memberCode}`);
}