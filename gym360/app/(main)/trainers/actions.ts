"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { GENDER_LABEL } from "@/lib/members";
import type { ConfirmState } from "@/components/confirm-action";

export type TrainerFormState = { error?: string; values?: Record<string, string> };

const FIELDS = ["fullName", "mobile", "email", "gender", "specialization", "joinedOn", "salary", "notes"] as const;

function readForm(fd: FormData) {
  const v: Record<string, string> = {};
  for (const f of FIELDS) v[f] = String(fd.get(f) ?? "").trim();
  return v;
}

function validate(v: Record<string, string>) {
  if (v.fullName.length < 2) return { error: "Enter the trainer's full name." } as const;

  const mobile = v.mobile.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
  if (!/^[6-9]\d{9}$/.test(mobile)) return { error: "Enter a valid 10-digit mobile number." } as const;

  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return { error: "Enter a valid email or leave it empty." } as const;

  const gender = v.gender && v.gender in GENDER_LABEL ? (v.gender as keyof typeof GENDER_LABEL) : null;
  if (v.gender && !gender) return { error: "Choose a valid gender." } as const;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.joinedOn) || isNaN(Date.parse(v.joinedOn)))
    return { error: "Choose the joining date." } as const;

  let monthlySalaryPaise: number | null = null;
  if (v.salary) {
    const n = Number(v.salary.replace(/,/g, ""));
    if (!isFinite(n) || n < 0 || n > 10000000) return { error: "Enter a valid monthly salary in rupees." } as const;
    monthlySalaryPaise = Math.round(n * 100);
  }

  return {
    data: {
      fullName: v.fullName,
      mobile,
      email: v.email || null,
      gender,
      specialization: v.specialization || null,
      joinedOn: new Date(v.joinedOn + "T00:00:00Z"),
      monthlySalaryPaise,
      notes: v.notes || null,
    },
  } as const;
}

async function duplicateMobile(mobile: string, exceptId?: string) {
  return prisma.trainer.findFirst({
    where: { mobile, deletedAt: null, ...(exceptId ? { id: { not: exceptId } } : {}) },
  });
}

export async function createTrainerAction(_prev: TrainerFormState, fd: FormData): Promise<TrainerFormState> {
  const user = await requireUser();
  const values = readForm(fd);
  const r = validate(values);
  if ("error" in r) return { error: r.error, values };

  const dup = await duplicateMobile(r.data.mobile);
  if (dup) return { error: `${dup.fullName} (${dup.trainerCode}) already uses this mobile number.`, values };

  const trainer = await prisma.$transaction(async (tx) => {
    const c = await tx.counter.upsert({
      where: { name: "TRN" },
      create: { name: "TRN", value: 1 },
      update: { value: { increment: 1 } },
    });
    const t = await tx.trainer.create({
      data: { trainerCode: `TRN${String(c.value).padStart(3, "0")}`, ...r.data },
    });
    await tx.auditLog.create({
      data: {
        userId: user.id, action: "TRAINER_CREATED", entityType: "Trainer", entityId: t.id,
        after: { trainerCode: t.trainerCode, fullName: t.fullName },
      },
    });
    return t;
  });

  revalidatePath("/trainers");
  redirect(`/trainers?saved=${trainer.trainerCode}`);
}

export async function updateTrainerAction(code: string, _prev: TrainerFormState, fd: FormData): Promise<TrainerFormState> {
  const user = await requireUser();
  const values = readForm(fd);
  const r = validate(values);
  if ("error" in r) return { error: r.error, values };

  const old = await prisma.trainer.findUnique({ where: { trainerCode: code } });
  if (!old || old.deletedAt) return { error: "Trainer not found.", values };

  const dup = await duplicateMobile(r.data.mobile, old.id);
  if (dup) return { error: `${dup.fullName} (${dup.trainerCode}) already uses this mobile number.`, values };

  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const [k, to] of Object.entries(r.data)) {
    const from = old[k as keyof typeof old];
    const a = from instanceof Date ? from.toISOString().slice(0, 10) : from;
    const b = to instanceof Date ? to.toISOString().slice(0, 10) : to;
    if (a !== b) changes[k] = { from: a, to: b };
  }

  if (Object.keys(changes).length > 0) {
    await prisma.$transaction([
      prisma.trainer.update({ where: { id: old.id }, data: r.data }),
      prisma.auditLog.create({
        data: {
          userId: user.id, action: "TRAINER_UPDATED", entityType: "Trainer", entityId: old.id,
          after: JSON.parse(JSON.stringify({ trainerCode: code, changes })),
        },
      }),
    ]);
  }

  revalidatePath("/trainers");
  redirect(`/trainers?saved=${code}`);
}

export async function setTrainerActiveAction(
  code: string, active: boolean, _prev: ConfirmState, _fd: FormData,
): Promise<ConfirmState> {
  const user = await requireUser();
  const t = await prisma.trainer.findUnique({ where: { trainerCode: code } });
  if (!t || t.deletedAt) return { error: "Trainer not found." };

  await prisma.$transaction([
    prisma.trainer.update({ where: { id: t.id }, data: { isActive: active } }),
    prisma.auditLog.create({
      data: {
        userId: user.id, action: active ? "TRAINER_ACTIVATED" : "TRAINER_DEACTIVATED",
        entityType: "Trainer", entityId: t.id, after: { trainerCode: code },
      },
    }),
  ]);
  revalidatePath("/trainers");
  redirect("/trainers");
}

export async function archiveTrainerAction(code: string, _prev: ConfirmState, fd: FormData): Promise<ConfirmState> {
  const user = await requireUser();
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Please enter a reason." };

  const t = await prisma.trainer.findUnique({
    where: { trainerCode: code },
    include: { _count: { select: { members: { where: { deletedAt: null } } } } },
  });
  if (!t || t.deletedAt) return { error: "Trainer not found." };
  if (t._count.members > 0)
    return { error: `${t._count.members} member(s) still have this trainer. Assign them another trainer first.` };

  await prisma.$transaction([
    prisma.trainer.update({ where: { id: t.id }, data: { deletedAt: new Date(), isActive: false } }),
    prisma.auditLog.create({
      data: {
        userId: user.id, action: "TRAINER_ARCHIVED", entityType: "Trainer", entityId: t.id,
        after: { trainerCode: code, reason },
      },
    }),
  ]);
  revalidatePath("/trainers");
  redirect("/trainers");
}

export async function restoreTrainerAction(code: string, _prev: ConfirmState, _fd: FormData): Promise<ConfirmState> {
  const user = await requireUser();
  const t = await prisma.trainer.findUnique({ where: { trainerCode: code } });
  if (!t || !t.deletedAt) return { error: "Trainer not found in archive." };

  await prisma.$transaction([
    prisma.trainer.update({ where: { id: t.id }, data: { deletedAt: null, isActive: true } }),
    prisma.auditLog.create({
      data: {
        userId: user.id, action: "TRAINER_RESTORED", entityType: "Trainer", entityId: t.id,
        after: { trainerCode: code },
      },
    }),
  ]);
  revalidatePath("/trainers");
  redirect("/trainers");
}