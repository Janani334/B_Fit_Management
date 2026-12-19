"use server";

import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { isValidIsoDate, normalizeMobile, todayInIndia } from "@/lib/members";
import { formatTime, membershipStatusFor } from "@/lib/attendance";
import { deviceMobile, forgetDevice, rememberDevice } from "@/lib/member-device";
import { checkinHours, isValidGymKey } from "@/lib/checkin";
import { formatClock } from "@/lib/settings";

export type FirstTimeState = { error: string | null };

function go(key: string, params: Record<string, string>): never {
  redirect(`/checkin?${new URLSearchParams({ k: key, ...params }).toString()}`);
}

// Check in, or check out if already inside (same rules as the front desk)
async function toggleAttendance(memberId: string, requestId: string): Promise<Record<string, string>> {
  const member = await prisma.member.findFirst({ where: { id: memberId, deletedAt: null } });
  if (!member) return { error: "notyours" };
  const who = member.fullName;

  const today = todayInIndia();
  const todayDate = new Date(`${today}T00:00:00Z`);
  const now = new Date();

  const open = await prisma.attendance.findFirst({
    where: { memberId, attendanceDate: todayDate, checkOutAt: null, voidedAt: null },
  });
  if (open) {
    if (now.getTime() - open.checkInAt.getTime() < 5 * 60_000) {
      return { done: "already", who, at: formatTime(open.checkInAt) };
    }
    await prisma.attendance.update({ where: { id: open.id }, data: { checkOutAt: now } });
    return { done: "out", who, at: formatTime(now) };
  }

  const recent = await prisma.attendance.findFirst({
    where: { memberId, voidedAt: null, checkInAt: { gte: new Date(now.getTime() - 2 * 60_000) } },
  });
  if (recent) return { done: "recent", who };

  const status = await membershipStatusFor(memberId, today);
  try {
    await prisma.attendance.create({
      data: {
        clientRequestId: requestId,
        memberId,
        attendanceDate: todayDate,
        checkInAt: now,
        method: "MEMBER_PHONE",
        membershipStatus: status,
      },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { done: "already", who };
    }
    console.error("Self check-in failed:", error);
    return { error: "save" };
  }

  return { done: "in", who, at: formatTime(now), ...(status !== "ACTIVE" ? { warn: status } : {}) };
}

// ───────── FIRST TIME: verify with mobile + date of birth ─────────
export async function firstTimeAction(
  key: string,
  _previous: FirstTimeState,
  formData: FormData
): Promise<FirstTimeState> {
  if (!(await isValidGymKey(key))) {
    return { error: "This QR code is not valid any more. Scan the poster at the gym." };
  }

  const { open, hours } = await checkinHours();
  if (!open) return { error: `Check-in is open ${formatClock(hours.from)} – ${formatClock(hours.to)}.` };

  const mobile = normalizeMobile(String(formData.get("mobile") ?? ""));
  const dob = String(formData.get("dob") ?? "");
  if (!mobile || !isValidIsoDate(dob)) {
    return { error: "Enter your 10-digit mobile number and date of birth." };
  }

  const matches = await prisma.member.findMany({
    where: {
      deletedAt: null,
      dateOfBirth: new Date(`${dob}T00:00:00Z`),
      contact: { primaryMobile: mobile },
    },
    select: { id: true },
  });

  if (matches.length === 0) {
    await new Promise((resolve) => setTimeout(resolve, 1500)); // slows down guessing
    return { error: "No member found with this mobile number and date of birth. Please ask at the front desk." };
  }

  await rememberDevice(mobile);

  // Twins with the same birthday: let them pick from the list
  if (matches.length > 1) go(key, {});

  go(key, await toggleAttendance(matches[0].id, randomUUID()));
}

// ───────── NEXT VISITS: one tap ─────────
export async function selfCheckAction(key: string, memberId: string, requestId: string, _formData?: FormData) {
  if (!(await isValidGymKey(key))) go(key, { error: "old" });

  const { open } = await checkinHours();
  if (!open) go(key, { error: "closed" });

  const mobile = await deviceMobile();
  if (!mobile) go(key, {});

  // The member must belong to this phone's verified number
  const member = await prisma.member.findFirst({
    where: { id: memberId, deletedAt: null, contact: { primaryMobile: mobile } },
    select: { id: true },
  });
  if (!member) go(key, { error: "notyours" });

  go(key, await toggleAttendance(memberId, requestId));
}

export async function forgetDeviceAction(key: string, _formData?: FormData) {
  await forgetDevice();
  go(key, {});
}