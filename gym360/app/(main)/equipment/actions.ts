"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { istToday, addDaysIso } from "@/lib/expenses";
import {
  CONDITION_LABEL, EQUIPMENT_TYPE_LABEL, type ConditionKey, type EquipmentTypeKey,
} from "@/lib/equipment";
import type { ConfirmState } from "@/components/confirm-action";

export type EquipmentFormState = { error?: string; values?: Record<string, string> };

const FIELDS = [
  "name", "type", "brand", "modelName", "serialNo", "quantity", "location",
  "purchasedOn", "purchasePrice", "warrantyUntil", "condition",
  "serviceEveryDays", "nextServiceOn", "notes",
] as const;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function optDate(s: string): Date | null | "bad" {
  if (!s) return null;
  if (!ISO.test(s) || isNaN(Date.parse(s))) return "bad";
  return new Date(s + "T00:00:00Z");
}

function validate(v: Record<string, string>) {
  if (v.name.length < 2) return { error: "Enter the equipment name." } as const;
  if (!(v.type in EQUIPMENT_TYPE_LABEL)) return { error: "Choose the equipment type." } as const;
  if (!(v.condition in CONDITION_LABEL)) return { error: "Choose the condition." } as const;

  const quantity = Number(v.quantity || "1");
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) return { error: "Quantity must be 1 to 1000." } as const;

  const purchasedOn = optDate(v.purchasedOn);
  const warrantyUntil = optDate(v.warrantyUntil);
  let nextServiceOn = optDate(v.nextServiceOn);
  if (purchasedOn === "bad" || warrantyUntil === "bad" || nextServiceOn === "bad") return { error: "Check the dates." } as const;
  if (v.purchasedOn && v.purchasedOn > istToday()) return { error: "Purchase date can't be in the future." } as const;

  let purchasePricePaise: number | null = null;
  if (v.purchasePrice) {
    const n = Number(v.purchasePrice.replace(/,/g, ""));
    if (!isFinite(n) || n < 0 || n > 100000000) return { error: "Enter a valid price in rupees." } as const;
    purchasePricePaise = Math.round(n * 100);
  }

  let serviceEveryDays: number | null = null;
  if (v.serviceEveryDays) {
    const d = Number(v.serviceEveryDays);
    if (!Number.isInteger(d) || d < 1 || d > 3650) return { error: "Service every … days must be 1 to 3650." } as const;
    serviceEveryDays = d;
  }
  // If no next service date given but an interval is, count from today
  if (!nextServiceOn && serviceEveryDays) nextServiceOn = new Date(addDaysIso(istToday(), serviceEveryDays) + "T00:00:00Z");

  return {
    data: {
      name: v.name,
      type: v.type as EquipmentTypeKey,
      brand: v.brand || null,
      modelName: v.modelName || null,
      serialNo: v.serialNo || null,
      quantity,
      location: v.location || null,
      purchasedOn,
      purchasePricePaise,
      warrantyUntil,
      condition: v.condition as ConditionKey,
      serviceEveryDays,
      nextServiceOn,
      notes: v.notes || null,
    },
  } as const;
}

function read(fd: FormData) {
  const v: Record<string, string> = {};
  for (const f of FIELDS) v[f] = String(fd.get(f) ?? "").trim();
  return v;
}

const plain = (x: unknown) => (x instanceof Date ? x.toISOString().slice(0, 10) : x);

export async function createEquipmentAction(_prev: EquipmentFormState, fd: FormData): Promise<EquipmentFormState> {
  const user = await requireUser();
  const values = read(fd);
  const r = validate(values);
  if ("error" in r) return { error: r.error, values };

  const eq = await prisma.$transaction(async (tx) => {
    const c = await tx.counter.upsert({
      where: { name: "EQP" },
      create: { name: "EQP", value: 1 },
      update: { value: { increment: 1 } },
    });
    const e = await tx.equipment.create({
      data: { equipmentCode: `EQP${String(c.value).padStart(3, "0")}`, ...r.data },
    });
    await tx.auditLog.create({
      data: {
        userId: user.id, action: "EQUIPMENT_ADDED", entityType: "Equipment", entityId: e.id,
        after: { equipmentCode: e.equipmentCode, name: e.name, quantity: e.quantity },
      },
    });
    return e;
  });

  revalidatePath("/equipment");
  redirect(`/equipment?saved=${eq.equipmentCode}`);
}

export async function updateEquipmentAction(code: string, _prev: EquipmentFormState, fd: FormData): Promise<EquipmentFormState> {
  const user = await requireUser();
  const values = read(fd);
  const r = validate(values);
  if ("error" in r) return { error: r.error, values };

  const old = await prisma.equipment.findUnique({ where: { equipmentCode: code } });
  if (!old || old.deletedAt) return { error: "Equipment not found.", values };

  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const [k, to] of Object.entries(r.data)) {
    const from = plain(old[k as keyof typeof old]);
    if (from !== plain(to)) changes[k] = { from, to: plain(to) };
  }

  if (Object.keys(changes).length > 0) {
    await prisma.$transaction([
      prisma.equipment.update({ where: { id: old.id }, data: r.data }),
      prisma.auditLog.create({
        data: {
          userId: user.id, action: "EQUIPMENT_UPDATED", entityType: "Equipment", entityId: old.id,
          after: JSON.parse(JSON.stringify({ equipmentCode: code, changes })),
        },
      }),
    ]);
  }

  revalidatePath("/equipment");
  redirect(`/equipment?saved=${code}`);
}

export async function archiveEquipmentAction(code: string, _prev: ConfirmState, fd: FormData): Promise<ConfirmState> {
  const user = await requireUser();
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Please enter a reason (at least 3 letters)." };

  const e = await prisma.equipment.findUnique({ where: { equipmentCode: code } });
  if (!e || e.deletedAt) return { error: "Equipment not found." };

  await prisma.$transaction([
    prisma.equipment.update({ where: { id: e.id }, data: { deletedAt: new Date() } }),
    prisma.auditLog.create({
      data: {
        userId: user.id, action: "EQUIPMENT_ARCHIVED", entityType: "Equipment", entityId: e.id,
        after: { equipmentCode: code, reason },
      },
    }),
  ]);
  revalidatePath("/equipment");
  redirect("/equipment");
}

export async function restoreEquipmentAction(code: string, _prev: ConfirmState, _fd: FormData): Promise<ConfirmState> {
  const user = await requireUser();
  const e = await prisma.equipment.findUnique({ where: { equipmentCode: code } });
  if (!e || !e.deletedAt) return { error: "Equipment not found in archive." };

  await prisma.$transaction([
    prisma.equipment.update({ where: { id: e.id }, data: { deletedAt: null } }),
    prisma.auditLog.create({
      data: {
        userId: user.id, action: "EQUIPMENT_RESTORED", entityType: "Equipment", entityId: e.id,
        after: { equipmentCode: code },
      },
    }),
  ]);
  revalidatePath("/equipment");
  redirect("/equipment?status=archived");
}