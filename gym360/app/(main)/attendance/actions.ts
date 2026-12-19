"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { todayInIndia } from "@/lib/members";
import { formatTime, membershipStatusFor } from "@/lib/attendance";
import type { ConfirmState } from "@/components/confirm-action";
import { parseQrPayload } from "@/lib/qr";
import type { CheckInStatus } from "@/lib/attendance";

function back(params: Record<string, string>): never {
  redirect(`/attendance?${new URLSearchParams(params).toString()}`);
}

// ───────── CHECK IN ─────────
export async function checkInAction(memberId: string, requestId: string, _formData?: FormData) {
  await requireUser();

  // Double-tap: this exact check-in was already saved
  const already = await prisma.attendance.findUnique({ where: { clientRequestId: requestId } });
  if (already) back({});

  const member = await prisma.member.findFirst({ where: { id: memberId, deletedAt: null } });
  if (!member) back({ error: "Member not found." });

  const today = todayInIndia();
  const todayDate = new Date(`${today}T00:00:00Z`);
  const now = new Date();

  // Already inside?
  const open = await prisma.attendance.findFirst({
    where: { memberId, attendanceDate: todayDate, checkOutAt: null, voidedAt: null },
  });
  if (open) {
    back({ error: `${member.fullName} is already checked in since ${formatTime(open.checkInAt)}. Check them out first.` });
  }

  // Checked in moments ago? (accidental repeat)
  const recent = await prisma.attendance.findFirst({
    where: { memberId, voidedAt: null, checkInAt: { gte: new Date(now.getTime() - 2 * 60_000) } },
  });
  if (recent) back({ error: `${member.fullName} was checked in less than 2 minutes ago.` });

  const status = await membershipStatusFor(memberId, today);

  try {
    await prisma.attendance.create({
      data: {
        clientRequestId: requestId,
        memberId,
        attendanceDate: todayDate,
        checkInAt: now,
        method: "MANUAL",
        membershipStatus: status,
      },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") back({});
    console.error("Check-in failed:", error);
    back({ error: "Could not save the check-in. Check your internet connection and try again." });
  }

  back({ in: member.memberCode, ...(status !== "ACTIVE" ? { warn: status } : {}) });
}

// ───────── CHECK OUT ─────────
export async function checkOutAction(attendanceId: string, _formData?: FormData) {
  await requireUser();
  const record = await prisma.attendance.findUnique({
    where: { id: attendanceId },
    include: { member: { select: { memberCode: true } } },
  });
  if (!record || record.voidedAt) back({ error: "Attendance record not found." });
  if (record.checkOutAt) back({ error: "Already checked out." });

  await prisma.attendance.update({ where: { id: attendanceId }, data: { checkOutAt: new Date() } });
  back({ out: record.member.memberCode });
}

// ───────── VOID A WRONG ENTRY ─────────
export async function voidAttendanceAction(
  attendanceId: string,
  _previous: ConfirmState,
  formData: FormData
): Promise<ConfirmState> {
  const user = await requireUser();
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Please enter a reason (at least 3 letters)." };

  const record = await prisma.attendance.findUnique({ where: { id: attendanceId } });
  if (!record) return { error: "Attendance record not found." };
  if (record.voidedAt) return { error: "This entry is already voided." };

  try {
    await prisma.$transaction([
      prisma.attendance.update({ where: { id: attendanceId }, data: { voidedAt: new Date(), voidReason: reason } }),
      prisma.auditLog.create({
        data: {
          action: "ATTENDANCE_VOIDED",
          entityType: "Member",
          entityId: record.memberId,
          userId: user.id,
          after: {
            date: record.attendanceDate.toISOString().slice(0, 10),
            checkIn: formatTime(record.checkInAt),
            reason,
          },
        },
      }),
    ]);
  } catch (error) {
    console.error("Void attendance failed:", error);
    return { error: "Could not void the entry. Check your internet connection and try again." };
  }

  back({ voided: "1" });
}

// ───────── QR SCAN: check in, or check out if already inside ─────────
export type ScanResult = {
  kind: "in" | "out" | "info" | "error";
  title: string;
  message?: string;
  member?: { code: string; name: string };
  status?: CheckInStatus;
};

export async function qrScanAction(scannedText: string, requestId: string): Promise<ScanResult> {
  await requireUser();

  const token = parseQrPayload(scannedText);
  if (!token) return { kind: "error", title: "Not a GYM360 card", message: "This QR code is not a member card." };

  const already = await prisma.attendance.findUnique({ where: { clientRequestId: requestId } });
  if (already) return { kind: "info", title: "Already recorded" };

  const member = await prisma.member.findFirst({ where: { qrToken: token } });
  if (!member) {
    return { kind: "error", title: "Card not recognised", message: "This card may have been replaced. Ask for the new card." };
  }
  if (member.deletedAt) {
    return { kind: "error", title: "Member archived", message: `${member.fullName} is archived. Restore them first.` };
  }
  const who = { code: member.memberCode, name: member.fullName };

  const today = todayInIndia();
  const todayDate = new Date(`${today}T00:00:00Z`);
  const now = new Date();

  // Inside already: a second scan checks them out (after 5 minutes)
  const open = await prisma.attendance.findFirst({
    where: { memberId: member.id, attendanceDate: todayDate, checkOutAt: null, voidedAt: null },
  });
  if (open) {
    if (now.getTime() - open.checkInAt.getTime() < 5 * 60_000) {
      return { kind: "info", title: "Already checked in", message: `Checked in at ${formatTime(open.checkInAt)}.`, member: who };
    }
    await prisma.attendance.update({ where: { id: open.id }, data: { checkOutAt: now } });
    return {
      kind: "out",
      title: "Checked out",
      message: `In ${formatTime(open.checkInAt)} → Out ${formatTime(now)}. See you next time!`,
      member: who,
    };
  }

  const recent = await prisma.attendance.findFirst({
    where: { memberId: member.id, voidedAt: null, checkInAt: { gte: new Date(now.getTime() - 2 * 60_000) } },
  });
  if (recent) return { kind: "info", title: "Just scanned", message: "Scanned less than 2 minutes ago.", member: who };

  const status = await membershipStatusFor(member.id, today);
  try {
    await prisma.attendance.create({
      data: {
        clientRequestId: requestId,
        memberId: member.id,
        attendanceDate: todayDate,
        checkInAt: now,
        method: "QR",
        membershipStatus: status,
      },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { kind: "info", title: "Already recorded", member: who };
    }
    console.error("QR check-in failed:", error);
    return { kind: "error", title: "Could not save", message: "Check the internet connection and scan again." };
  }

  const warning: Record<CheckInStatus, string | undefined> = {
    ACTIVE: undefined,
    EXPIRED: "Membership EXPIRED. Please renew.",
    FROZEN: "Membership is FROZEN.",
    NONE: "No membership. Please add one.",
  };
  return { kind: "in", title: "Checked in", message: warning[status] ?? `Welcome at ${formatTime(now)}!`, member: who, status };
}