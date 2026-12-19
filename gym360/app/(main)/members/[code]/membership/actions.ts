"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate, isValidIsoDate, toIsoDate, todayInIndia } from "@/lib/members";
import { rupeesToPaise } from "@/lib/money";
import { membershipEndDate } from "@/lib/plans";
import { addDays, daysBetween } from "@/lib/memberships";
import type { ConfirmState } from "@/components/confirm-action";

export type MembershipFormState = {
  errors: Record<string, string>;
  values: Record<string, string>;
};

// ───────── ADD / RENEW A MEMBERSHIP ─────────
export async function createMembershipAction(
  memberCode: string,
  _previous: MembershipFormState,
  formData: FormData
): Promise<MembershipFormState> {
  const user = await requireUser();

  const values = {
    planId: String(formData.get("planId") ?? ""),
    startDate: String(formData.get("startDate") ?? "").trim(),
    fee: String(formData.get("fee") ?? "").trim(),
    discount: String(formData.get("discount") ?? "").trim(),
    notes: String(formData.get("notes") ?? "").trim(),
  };
  const errors: Record<string, string> = {};
  const today = todayInIndia();

  if (!values.planId) errors.planId = "Choose a plan.";

  if (!isValidIsoDate(values.startDate)) {
    errors.startDate = "Enter a valid start date.";
  } else if (values.startDate > addDays(today, 60)) {
    errors.startDate = "The start date can be at most 60 days from today.";
  } else if (values.startDate < addDays(today, -730)) {
    errors.startDate = "The start date is more than 2 years ago. Please check it.";
  }

  const feePaise = rupeesToPaise(values.fee);
  if (feePaise === null || feePaise <= 0) errors.fee = "Enter the fee in rupees, e.g. 2500.";

  const discountPaise = values.discount === "" ? 0 : rupeesToPaise(values.discount);
  if (discountPaise === null) errors.discount = "Enter the discount in rupees, or leave it empty.";
  else if (feePaise !== null && discountPaise > feePaise) errors.discount = "The discount cannot be more than the fee.";

  if (Object.keys(errors).length > 0 || feePaise === null || discountPaise === null) {
    return { errors, values };
  }

  let membershipCode: string;
  try {
    membershipCode = await prisma.$transaction(async (tx) => {
      const member = await tx.member.findFirst({ where: { memberCode, deletedAt: null } });
      if (!member) throw new Error("MEMBER_NOT_FOUND");

      const plan = await tx.membershipPlan.findUnique({ where: { id: values.planId } });
      if (!plan || !plan.isActive) throw new Error("PLAN_NOT_AVAILABLE");

      // Block overlapping memberships, and renewals while frozen
      const latest = await tx.membership.findFirst({
        where: { memberId: member.id, state: { not: "CANCELLED" } },
        orderBy: { endDate: "desc" },
        include: { next: true },
      });
      if (latest && latest.state === "FROZEN") throw new Error("FROZEN");
      if (latest) {
        const latestEnd = toIsoDate(latest.endDate);
        if (values.startDate <= latestEnd) throw new Error(`OVERLAP:${latestEnd}`);
      }

      const endDate = membershipEndDate(values.startDate, plan.durationValue, plan.durationUnit);

      const counter = await tx.counter.upsert({
        where: { name: "membership" },
        create: { name: "membership", value: 1 },
        update: { value: { increment: 1 } },
      });
      const code = `MS${String(counter.value).padStart(4, "0")}`;
      const finalFeePaise = feePaise - discountPaise;

      await tx.membership.create({
        data: {
          membershipCode: code,
          memberId: member.id,
          planId: plan.id,
          // Copied from the plan so later plan edits never change this membership
          planName: plan.name,
          durationValue: plan.durationValue,
          durationUnit: plan.durationUnit,
          kind: latest ? "RENEWAL" : "NEW",
          previousId: latest && !latest.next ? latest.id : null,
          startDate: new Date(`${values.startDate}T00:00:00Z`),
          endDate: new Date(`${endDate}T00:00:00Z`),
          agreedFeePaise: feePaise,
          discountPaise,
          finalFeePaise,
          notes: values.notes || null,
        },
      });

      if (values.startDate <= today && endDate >= today) {
        await tx.member.update({ where: { id: member.id }, data: { status: "ACTIVE" } });
      }

      await tx.auditLog.create({
        data: {
          action: "MEMBERSHIP_CREATED",
          entityType: "Member",
          entityId: member.id,
          userId: user.id,
          after: {
            membershipCode: code,
            planName: plan.name,
            startDate: values.startDate,
            endDate,
            agreedFeePaise: feePaise,
            discountPaise,
            finalFeePaise,
          },
        },
      });

      return code;
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "MEMBER_NOT_FOUND") return { errors: { form: "This member no longer exists." }, values };
    if (message === "FROZEN") return { errors: { form: "The current membership is frozen. Resume it before adding a renewal." }, values };
    if (message === "PLAN_NOT_AVAILABLE") return { errors: { planId: "This plan is no longer available. Choose another." }, values };
    if (message.startsWith("OVERLAP:")) {
      const latestEnd = message.slice("OVERLAP:".length);
      const nextDay = addDays(latestEnd, 1);
      return {
        errors: {
          startDate: `This member already has a membership until ${formatDate(new Date(`${latestEnd}T00:00:00Z`))}. Start on or after ${formatDate(new Date(`${nextDay}T00:00:00Z`))}.`,
        },
        values,
      };
    }
    console.error("Create membership failed:", error);
    return { errors: { form: "Could not save the membership. Check your internet connection and try again." }, values };
  }

  redirect(`/members/${memberCode}?membership=${membershipCode}`);
}

// ───────── CANCEL A MEMBERSHIP ─────────
export async function cancelMembershipAction(
  membershipId: string,
  memberCode: string,
  _previous: ConfirmState,
  formData: FormData
): Promise<ConfirmState> {
  const user = await requireUser();
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Please enter a reason (at least 3 letters)." };

  const membership = await prisma.membership.findUnique({
    where: { id: membershipId },
    include: { member: true },
  });
  if (!membership || membership.member.memberCode !== memberCode) return { error: "Membership not found." };
  if (membership.state === "CANCELLED") return { error: "This membership is already cancelled." };

  const today = todayInIndia();
  const endIso = toIsoDate(membership.endDate);
  if (endIso < today) return { error: "This membership has already expired. There is nothing to cancel." };

  try {
    await prisma.$transaction(async (tx) => {
      await tx.membership.update({ where: { id: membershipId }, data: { state: "CANCELLED" } });
      if (toIsoDate(membership.startDate) <= today) {
        await tx.member.update({ where: { id: membership.memberId }, data: { status: "INACTIVE" } });
      }
      await tx.auditLog.create({
        data: {
          action: "MEMBERSHIP_CANCELLED",
          entityType: "Member",
          entityId: membership.memberId,
          userId: user.id,
          after: { membershipCode: membership.membershipCode, planName: membership.planName, reason },
        },
      });
    });
  } catch (error) {
    console.error("Cancel membership failed:", error);
    return { error: "Could not cancel the membership. Check your internet connection and try again." };
  }

  redirect(`/members/${memberCode}`);
}

// ───────── FREEZE A MEMBERSHIP ─────────
export async function freezeMembershipAction(
  membershipId: string,
  memberCode: string,
  _previous: ConfirmState,
  formData: FormData
): Promise<ConfirmState> {
  const user = await requireUser();
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Please enter a reason (at least 3 letters)." };

  const membership = await prisma.membership.findUnique({
    where: { id: membershipId },
    include: { member: true, next: true },
  });
  if (!membership || membership.member.memberCode !== memberCode) return { error: "Membership not found." };

  const today = todayInIndia();
  const start = toIsoDate(membership.startDate);
  const end = toIsoDate(membership.endDate);
  if (membership.state !== "ACTIVE" || start > today || end < today) {
    return { error: "Only a membership that is running today can be frozen." };
  }
  if (membership.next && membership.next.state !== "CANCELLED") {
    return {
      error: `A renewal (${membership.next.membershipCode}) is already booked after this membership. Cancel that renewal first.`,
    };
  }

  try {
    await prisma.$transaction([
      prisma.membership.update({ where: { id: membershipId }, data: { state: "FROZEN" } }),
      prisma.membershipFreeze.create({
        data: { membershipId, startDate: new Date(`${today}T00:00:00Z`), reason },
      }),
      prisma.member.update({ where: { id: membership.memberId }, data: { status: "FROZEN" } }),
      prisma.auditLog.create({
        data: {
          action: "MEMBERSHIP_FROZEN",
          entityType: "Member",
          entityId: membership.memberId,
          userId: user.id,
          after: { membershipCode: membership.membershipCode, planName: membership.planName, reason, frozenFrom: today },
        },
      }),
    ]);
  } catch (error) {
    console.error("Freeze membership failed:", error);
    return { error: "Could not freeze the membership. Check your internet connection and try again." };
  }

  redirect(`/members/${memberCode}`);
}

// ───────── RESUME A FROZEN MEMBERSHIP ─────────
export async function resumeMembershipAction(
  membershipId: string,
  memberCode: string,
  _previous: ConfirmState,
  _formData: FormData
): Promise<ConfirmState> {
  const user = await requireUser();

  const membership = await prisma.membership.findUnique({
    where: { id: membershipId },
    include: { member: true, freezes: { where: { endDate: null } } },
  });
  if (!membership || membership.member.memberCode !== memberCode) return { error: "Membership not found." };
  if (membership.state !== "FROZEN") return { error: "This membership is not frozen." };

  const openFreeze = membership.freezes[0];
  if (!openFreeze) return { error: "No open freeze was found for this membership." };

  const today = todayInIndia();
  const frozenDays = Math.max(0, daysBetween(toIsoDate(openFreeze.startDate), today));
  const newEnd = addDays(toIsoDate(membership.endDate), frozenDays);

  try {
    await prisma.$transaction([
      prisma.membershipFreeze.update({
        where: { id: openFreeze.id },
        data: { endDate: new Date(`${today}T00:00:00Z`), daysAdded: frozenDays },
      }),
      prisma.membership.update({
        where: { id: membershipId },
        data: { state: "ACTIVE", endDate: new Date(`${newEnd}T00:00:00Z`) },
      }),
      prisma.member.update({ where: { id: membership.memberId }, data: { status: "ACTIVE" } }),
      prisma.auditLog.create({
        data: {
          action: "MEMBERSHIP_RESUMED",
          entityType: "Member",
          entityId: membership.memberId,
          userId: user.id,
          after: {
            membershipCode: membership.membershipCode,
            planName: membership.planName,
            daysAdded: frozenDays,
            newEndDate: newEnd,
          },
        },
      }),
    ]);
  } catch (error) {
    console.error("Resume membership failed:", error);
    return { error: "Could not resume the membership. Check your internet connection and try again." };
  }

  redirect(`/members/${memberCode}`);
}