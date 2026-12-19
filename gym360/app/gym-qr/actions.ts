"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { newQrToken } from "@/lib/qr";
import { SETTING, getSetting, setSetting } from "@/lib/settings";
import type { ConfirmState } from "@/components/confirm-action";

// Creates the gym QR, or replaces it (old posters stop working)
export async function issueGymQrAction(_previous: ConfirmState, _formData: FormData): Promise<ConfirmState> {
  const user = await requireUser();
  const replacing = (await getSetting(SETTING.checkinToken)) !== null;

  try {
    await setSetting(SETTING.checkinToken, newQrToken());
    await prisma.auditLog.create({
      data: {
        action: replacing ? "GYM_QR_REPLACED" : "GYM_QR_CREATED",
        entityType: "Settings",
        entityId: "checkin",
        userId: user.id,
      },
    });
  } catch (error) {
    console.error("Gym QR failed:", error);
    return { error: "Could not save. Check your internet connection and try again." };
  }

  redirect("/gym-qr");
}

// Saves the hours when members can check in by phone
export async function saveOpeningHoursAction(formData: FormData) {
  const user = await requireUser();
  const from = String(formData.get("from") ?? "");
  const to = String(formData.get("to") ?? "");
  const valid = /^\d{2}:\d{2}$/;

  if (!valid.test(from) || !valid.test(to) || from >= to) {
    redirect("/gym-qr?hoursError=1");
  }

  await setSetting(SETTING.openFrom, from);
  await setSetting(SETTING.openTo, to);
  await prisma.auditLog.create({
    data: { action: "CHECKIN_HOURS_CHANGED", entityType: "Settings", entityId: "checkin", userId: user.id, after: { from, to } },
  });

  redirect("/gym-qr?saved=1");
}