"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import {
  calculateAge,
  categoryForAge,
  isValidIsoDate,
  normalizeMobile,
  todayInIndia,
} from "@/lib/members";
import { snapshotFromDb, type MemberSnapshot } from "@/lib/member-snapshot";

export type MemberFormState = {
  errors: Record<string, string>;
  values: Record<string, string>;
};

const GENDERS = ["MALE", "FEMALE", "OTHER"] as const;
const OWNERS = ["SELF", "PARENT", "GUARDIAN", "OTHER"] as const;
const CHANNELS = ["WHATSAPP", "SMS", "NONE"] as const;

function isOneOf<T extends string>(list: readonly T[], value: string): value is T {
  return (list as readonly string[]).includes(value);
}

function read(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function orNull(value: string): string | null {
  return value === "" ? null : value;
}

type ParsedMember = {
  fullName: string;
  dob: string;
  gender: (typeof GENDERS)[number];
  category: ReturnType<typeof categoryForAge>;
  address: string | null;
  city: string | null;
  emergencyContactName: string | null;
  emergencyContactNumber: string | null;
  medicalNotes: string | null;
  notes: string | null;
  primaryMobile: string;
  contactOwner: (typeof OWNERS)[number];
  guardianName: string | null;
  relationship: string | null;
  alternateMobile: string | null;
  whatsappEnabled: boolean;
  smsEnabled: boolean;
  preferredChannel: (typeof CHANNELS)[number];
};

// Keep what was typed so the form can be refilled if there is an error
function collectValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$")) values[key] = value;
  }
  return values;
}

// Checks every field. Used by both "add" and "edit".
function parseMemberForm(formData: FormData): {
  errors: Record<string, string>;
  data: ParsedMember | null;
} {
  const errors: Record<string, string> = {};

  const fullName = read(formData, "fullName");
  if (fullName.length < 2) errors.fullName = "Enter the member's full name.";

  const dob = read(formData, "dateOfBirth");
  const today = todayInIndia();
  let age: number | null = null;
  if (!isValidIsoDate(dob)) {
    errors.dateOfBirth = "Enter a valid date of birth.";
  } else if (dob > today) {
    errors.dateOfBirth = "Date of birth cannot be in the future.";
  } else {
    age = calculateAge(dob, today);
    if (age > 100) errors.dateOfBirth = "Please check the date of birth.";
  }
  const category = age === null ? null : categoryForAge(age);

  const gender = read(formData, "gender");
  if (!isOneOf(GENDERS, gender)) errors.gender = "Select a gender.";

  const mobile = normalizeMobile(read(formData, "primaryMobile"));
  if (!mobile) errors.primaryMobile = "Enter a valid 10-digit Indian mobile number.";

  const owner = read(formData, "contactOwner");
  if (!isOneOf(OWNERS, owner)) {
    errors.contactOwner = "Select whose number this is.";
  } else if (owner === "SELF" && category === "CHILD") {
    errors.contactOwner = "For a child, record the number as the parent's or guardian's.";
  }

  const guardianName = read(formData, "guardianName");
  const relationship = read(formData, "relationship");
  if (owner !== "SELF") {
    if (guardianName.length < 2) errors.guardianName = "Enter the name of the person who owns this number.";
    if (relationship.length < 2) errors.relationship = "Enter their relationship to the member (e.g. Father).";
  }

  const altRaw = read(formData, "alternateMobile");
  const alternateMobile = altRaw ? normalizeMobile(altRaw) : null;
  if (altRaw && !alternateMobile) errors.alternateMobile = "Enter a valid 10-digit mobile number or leave it empty.";

  const channel = read(formData, "preferredChannel");
  if (!isOneOf(CHANNELS, channel)) errors.preferredChannel = "Select a reminder method.";

  const emergencyName = read(formData, "emergencyContactName");
  const emergencyRaw = read(formData, "emergencyContactNumber");
  const emergencyNumber = emergencyRaw ? normalizeMobile(emergencyRaw) : null;
  if (emergencyRaw && !emergencyNumber) errors.emergencyContactNumber = "Enter a valid 10-digit mobile number or leave it empty.";

  if (
    Object.keys(errors).length > 0 || !category || !mobile ||
    !isOneOf(GENDERS, gender) || !isOneOf(OWNERS, owner) || !isOneOf(CHANNELS, channel)
  ) {
    return { errors, data: null };
  }

  return {
    errors,
    data: {
      fullName,
      dob,
      gender,
      category,
      address: orNull(read(formData, "address")),
      city: orNull(read(formData, "city")),
      emergencyContactName: orNull(emergencyName),
      emergencyContactNumber: emergencyNumber,
      medicalNotes: orNull(read(formData, "medicalNotes")),
      notes: orNull(read(formData, "notes")),
      primaryMobile: mobile,
      contactOwner: owner,
      guardianName: owner === "SELF" ? null : guardianName,
      relationship: owner === "SELF" ? null : relationship,
      alternateMobile,
      whatsappEnabled: formData.get("whatsappEnabled") === "on",
      smsEnabled: formData.get("smsEnabled") === "on",
      preferredChannel: channel,
    },
  };
}

function snapshotFromParsed(d: ParsedMember): MemberSnapshot {
  return {
    fullName: d.fullName,
    dateOfBirth: d.dob,
    gender: d.gender,
    category: d.category,
    address: d.address,
    city: d.city,
    emergencyContactName: d.emergencyContactName,
    emergencyContactNumber: d.emergencyContactNumber,
    primaryMobile: d.primaryMobile,
    contactOwner: d.contactOwner,
    guardianName: d.guardianName,
    relationship: d.relationship,
    alternateMobile: d.alternateMobile,
    whatsappEnabled: d.whatsappEnabled ? "Yes" : "No",
    smsEnabled: d.smsEnabled ? "Yes" : "No",
    preferredChannel: d.preferredChannel,
    medicalNotes: d.medicalNotes,
    notes: d.notes,
  };
}

function memberData(d: ParsedMember) {
  return {
    fullName: d.fullName,
    dateOfBirth: new Date(`${d.dob}T00:00:00Z`),
    gender: d.gender,
    category: d.category,
    address: d.address,
    city: d.city,
    emergencyContactName: d.emergencyContactName,
    emergencyContactNumber: d.emergencyContactNumber,
    medicalNotes: d.medicalNotes,
    notes: d.notes,
  };
}

function contactData(d: ParsedMember) {
  return {
    primaryMobile: d.primaryMobile,
    contactOwner: d.contactOwner,
    guardianName: d.guardianName,
    relationship: d.relationship,
    alternateMobile: d.alternateMobile,
    whatsappEnabled: d.whatsappEnabled,
    smsEnabled: d.smsEnabled,
    preferredChannel: d.preferredChannel,
  };
}

function pick(snapshot: MemberSnapshot, keys: string[]): MemberSnapshot {
  return Object.fromEntries(keys.map((k) => [k, snapshot[k] ?? null]));
}

// ───────── ADD MEMBER ─────────
export async function createMemberAction(
  _previous: MemberFormState,
  formData: FormData
): Promise<MemberFormState> {
  const user = await requireUser();
  const values = collectValues(formData);
  const { errors, data } = parseMemberForm(formData);
  if (!data) return { errors, values };

  let memberCode: string;
  try {
    memberCode = await prisma.$transaction(async (tx) => {
      const counter = await tx.counter.upsert({
        where: { name: "member" },
        create: { name: "member", value: 1 },
        update: { value: { increment: 1 } },
      });
      const code = `GYM${String(counter.value).padStart(4, "0")}`;

      const member = await tx.member.create({
        data: { memberCode: code, ...memberData(data), contact: { create: contactData(data) } },
      });

      await tx.auditLog.create({
        data: {
          action: "MEMBER_CREATED",
          entityType: "Member",
          entityId: member.id,
          userId: user.id,
          after: { memberCode: code, ...snapshotFromParsed(data) },
        },
      });

      return code;
    });
  } catch (error) {
    console.error("Create member failed:", error);
    return {
      errors: { form: "Could not save the member. Check your internet connection and try again." },
      values,
    };
  }

  redirect(`/members?created=${memberCode}`);
}

// ───────── EDIT MEMBER ─────────
export async function updateMemberAction(
  memberCode: string,
  _previous: MemberFormState,
  formData: FormData
): Promise<MemberFormState> {
  const user = await requireUser();
  const values = collectValues(formData);
  const { errors, data } = parseMemberForm(formData);
  if (!data) return { errors, values };

  let changed = false;
  try {
    changed = await prisma.$transaction(async (tx) => {
      const existing = await tx.member.findFirst({
        where: { memberCode, deletedAt: null },
        include: { contact: true },
      });
      if (!existing) throw new Error("NOT_FOUND");

      const before = snapshotFromDb(existing);
      const after = snapshotFromParsed(data);
      const changedKeys = Object.keys(after).filter((k) => before[k] !== after[k]);
      if (changedKeys.length === 0) return false;

      // Only THIS member's row and THIS member's contact row are updated
      await tx.member.update({
        where: { id: existing.id },
        data: {
          ...memberData(data),
          contact: { upsert: { create: contactData(data), update: contactData(data) } },
        },
      });

      await tx.auditLog.create({
        data: {
          action: "MEMBER_UPDATED",
          entityType: "Member",
          entityId: existing.id,
          userId: user.id,
          before: pick(before, changedKeys),
          after: pick(after, changedKeys),
        },
      });

      return true;
    });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return { errors: { form: "This member no longer exists." }, values };
    }
    console.error("Update member failed:", error);
    return {
      errors: { form: "Could not save the changes. Check your internet connection and try again." },
      values,
    };
  }

  redirect(`/members/${memberCode}?updated=${changed ? "1" : "0"}`);
}

// Lists members who already use this mobile number (optionally skipping one member)
export async function findMembersByPhoneAction(rawPhone: string, excludeCode?: string) {
  await requireUser();
  const mobile = normalizeMobile(rawPhone);
  if (!mobile) return [];

  const contacts = await prisma.memberContact.findMany({
    where: {
      primaryMobile: mobile,
      member: {
        deletedAt: null,
        ...(excludeCode ? { memberCode: { not: excludeCode } } : {}),
      },
    },
    select: {
      guardianName: true,
      member: { select: { memberCode: true, fullName: true, category: true, createdAt: true } },
    },
    orderBy: { member: { createdAt: "asc" } },
  });

  return contacts.map((c) => ({
    memberCode: c.member.memberCode,
    fullName: c.member.fullName,
    category: c.member.category,
    guardianName: c.guardianName,
  }));
}

// ───────── ARCHIVE ("DELETE") AND RESTORE ─────────
import type { ConfirmState } from "@/components/confirm-action";

export async function archiveMemberAction(
  memberCode: string,
  _previous: ConfirmState,
  formData: FormData
): Promise<ConfirmState> {
  const user = await requireUser();
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Please enter a reason (at least 3 letters)." };

  const member = await prisma.member.findFirst({ where: { memberCode, deletedAt: null } });
  if (!member) return { error: "Member not found, or already archived." };

  // Don't archive someone with a running membership: cancel it first
  const today = todayInIndia();
  const running = await prisma.membership.findFirst({
    where: {
      memberId: member.id,
      state: { not: "CANCELLED" },
      endDate: { gte: new Date(`${today}T00:00:00Z`) },
    },
  });
  if (running) {
    return { error: `This member has a running membership (${running.membershipCode}). Cancel it first from the membership card.` };
  }

  try {
    await prisma.$transaction([
      prisma.member.update({
        where: { id: member.id },
        data: { deletedAt: new Date(), status: "INACTIVE" },
      }),
      prisma.auditLog.create({
        data: { action: "MEMBER_ARCHIVED", entityType: "Member", entityId: member.id, userId: user.id, after: { reason } },
      }),
    ]);
  } catch (error) {
    console.error("Archive member failed:", error);
    return { error: "Could not archive the member. Check your internet connection and try again." };
  }

  redirect(`/members/${memberCode}`);
}

export async function restoreMemberAction(
  memberCode: string,
  _previous: ConfirmState,
  _formData: FormData
): Promise<ConfirmState> {
  const user = await requireUser();
  const member = await prisma.member.findFirst({ where: { memberCode, deletedAt: { not: null } } });
  if (!member) return { error: "Member not found, or not archived." };

  try {
    await prisma.$transaction([
      prisma.member.update({ where: { id: member.id }, data: { deletedAt: null } }),
      prisma.auditLog.create({
        data: { action: "MEMBER_RESTORED", entityType: "Member", entityId: member.id, userId: user.id },
      }),
    ]);
  } catch (error) {
    console.error("Restore member failed:", error);
    return { error: "Could not restore the member. Check your internet connection and try again." };
  }

  redirect(`/members/${memberCode}`);
}