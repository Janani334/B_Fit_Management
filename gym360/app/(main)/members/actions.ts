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

export async function createMemberAction(
  _previous: MemberFormState,
  formData: FormData
): Promise<MemberFormState> {
  const user = await requireUser();

  // Keep what was typed so the form can be refilled if there is an error
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$")) values[key] = value;
  }

  const errors: Record<string, string> = {};

  // Personal details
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

  // Contact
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
  const whatsappEnabled = formData.get("whatsappEnabled") === "on";
  const smsEnabled = formData.get("smsEnabled") === "on";

  // Emergency contact
  const emergencyName = read(formData, "emergencyContactName");
  const emergencyRaw = read(formData, "emergencyContactNumber");
  const emergencyNumber = emergencyRaw ? normalizeMobile(emergencyRaw) : null;
  if (emergencyRaw && !emergencyNumber) errors.emergencyContactNumber = "Enter a valid 10-digit mobile number or leave it empty.";

  if (Object.keys(errors).length > 0 || !category || !mobile
      || !isOneOf(GENDERS, gender) || !isOneOf(OWNERS, owner) || !isOneOf(CHANNELS, channel)) {
    return { errors, values };
  }

  let memberCode: string;
  try {
    memberCode = await prisma.$transaction(async (tx) => {
      // Safely get the next number (no duplicates even if two people save at once)
      const counter = await tx.counter.upsert({
        where: { name: "member" },
        create: { name: "member", value: 1 },
        update: { value: { increment: 1 } },
      });
      const code = `GYM${String(counter.value).padStart(4, "0")}`;

      const member = await tx.member.create({
        data: {
          memberCode: code,
          fullName,
          dateOfBirth: new Date(`${dob}T00:00:00Z`),
          gender,
          category,
          address: orNull(read(formData, "address")),
          city: orNull(read(formData, "city")),
          emergencyContactName: orNull(emergencyName),
          emergencyContactNumber: emergencyNumber,
          medicalNotes: orNull(read(formData, "medicalNotes")),
          notes: orNull(read(formData, "notes")),
          contact: {
            create: {
              primaryMobile: mobile,
              contactOwner: owner,
              guardianName: owner === "SELF" ? null : guardianName,
              relationship: owner === "SELF" ? null : relationship,
              alternateMobile,
              whatsappEnabled,
              smsEnabled,
              preferredChannel: channel,
            },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          action: "MEMBER_CREATED",
          entityType: "Member",
          entityId: member.id,
          userId: user.id,
          after: { memberCode: code, fullName, dateOfBirth: dob, category, primaryMobile: mobile, contactOwner: owner },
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

// Lists members who already use this mobile number
export async function findMembersByPhoneAction(rawPhone: string) {
  await requireUser();
  const mobile = normalizeMobile(rawPhone);
  if (!mobile) return [];

  const contacts = await prisma.memberContact.findMany({
    where: { primaryMobile: mobile, member: { deletedAt: null } },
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