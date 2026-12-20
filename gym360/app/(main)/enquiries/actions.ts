"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { GENDER_LABEL } from "@/lib/members";
import { istToday } from "@/lib/expenses";
import { CHANNEL_LABEL, SOURCE_LABEL, type ChannelKey, type SourceKey } from "@/lib/enquiries";
import type { ConfirmState } from "@/components/confirm-action";

export type EnquiryFormState = { error?: string; values?: Record<string, string> };

const FIELDS = [
  "fullName", "mobile", "gender", "age", "guardianName", "interestedIn",
  "planInterest", "source", "referredBy", "nextFollowUpOn", "notes",
] as const;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function read(fd: FormData) {
  const v: Record<string, string> = {};
  for (const f of FIELDS) v[f] = String(fd.get(f) ?? "").trim();
  return v;
}

function validate(v: Record<string, string>) {
  if (v.fullName.length < 2) return { error: "Enter the person's name." } as const;

  const mobile = v.mobile.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
  if (!/^[6-9]\d{9}$/.test(mobile)) return { error: "Enter a valid 10-digit mobile number." } as const;

  const gender = v.gender && v.gender in GENDER_LABEL ? (v.gender as keyof typeof GENDER_LABEL) : null;

  let age: number | null = null;
  if (v.age) {
    age = Number(v.age);
    if (!Number.isInteger(age) || age < 1 || age > 100) return { error: "Age must be 1 to 100." } as const;
  }
  const isMinor = age !== null && age < 18;
  if (isMinor && v.guardianName.length < 2)
    return { error: "Under 18: enter the parent/guardian name. The mobile number should be theirs." } as const;

  if (!(v.source in SOURCE_LABEL)) return { error: "Choose how they heard about the gym." } as const;

  let nextFollowUpOn: Date | null = null;
  if (v.nextFollowUpOn) {
    if (!ISO.test(v.nextFollowUpOn) || isNaN(Date.parse(v.nextFollowUpOn))) return { error: "Check the follow-up date." } as const;
    nextFollowUpOn = new Date(v.nextFollowUpOn + "T00:00:00Z");
  }

  return {
    data: {
      fullName: v.fullName, mobile, gender, age, isMinor,
      guardianName: isMinor ? v.guardianName : v.guardianName || null,
      interestedIn: v.interestedIn || null,
      planInterest: v.planInterest || null,
      source: v.source as SourceKey,
      referredBy: v.referredBy || null,
      nextFollowUpOn,
      notes: v.notes || null,
    },
  } as const;
}

const plain = (x: unknown) => (x instanceof Date ? x.toISOString().slice(0, 10) : x);

export async function createEnquiryAction(_prev: EnquiryFormState, fd: FormData): Promise<EnquiryFormState> {
  const user = await requireUser();
  const values = read(fd);
  const r = validate(values);
  if ("error" in r) return { error: r.error, values };

  const enq = await prisma.$transaction(async (tx) => {
    const c = await tx.counter.upsert({
      where: { name: "ENQ" },
      create: { name: "ENQ", value: 1 },
      update: { value: { increment: 1 } },
    });
    const e = await tx.enquiry.create({
      data: { enquiryCode: `ENQ${String(c.value).padStart(4, "0")}`, ...r.data, createdById: user.id },
    });
    await tx.auditLog.create({
      data: {
        userId: user.id, action: "ENQUIRY_CREATED", entityType: "Enquiry", entityId: e.id,
        after: { enquiryCode: e.enquiryCode, fullName: e.fullName },
      },
    });
    return e;
  });

  revalidatePath("/enquiries");
  redirect(`/enquiries/${enq.enquiryCode}?saved=1`);
}

export async function updateEnquiryAction(code: string, _prev: EnquiryFormState, fd: FormData): Promise<EnquiryFormState> {
  const user = await requireUser();
  const values = read(fd);
  const r = validate(values);
  if ("error" in r) return { error: r.error, values };

  const old = await prisma.enquiry.findUnique({ where: { enquiryCode: code } });
  if (!old || old.deletedAt) return { error: "Enquiry not found.", values };

  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const [k, to] of Object.entries(r.data)) {
    const from = plain(old[k as keyof typeof old]);
    if (from !== plain(to)) changes[k] = { from, to: plain(to) };
  }

  if (Object.keys(changes).length > 0) {
    await prisma.$transaction([
      prisma.enquiry.update({ where: { id: old.id }, data: r.data }),
      prisma.auditLog.create({
        data: {
          userId: user.id, action: "ENQUIRY_UPDATED", entityType: "Enquiry", entityId: old.id,
          after: JSON.parse(JSON.stringify({ enquiryCode: code, changes })),
        },
      }),
    ]);
  }

  revalidatePath("/enquiries");
  redirect(`/enquiries/${code}?saved=1`);
}

export type FollowUpState = { error?: string; values?: Record<string, string> };

export async function addFollowUpAction(code: string, _prev: FollowUpState, fd: FormData): Promise<FollowUpState> {
  const user = await requireUser();
  const v = {
    channel: String(fd.get("channel") ?? ""),
    outcome: String(fd.get("outcome") ?? "").trim(),
    nextFollowUpOn: String(fd.get("nextFollowUpOn") ?? "").trim(),
  };
  const fail = (error: string) => ({ error, values: v });

  const e = await prisma.enquiry.findUnique({ where: { enquiryCode: code } });
  if (!e || e.deletedAt) return fail("Enquiry not found.");
  if (e.status === "JOINED" || e.status === "NOT_INTERESTED") return fail("This enquiry is closed. Reopen it first.");

  if (!(v.channel in CHANNEL_LABEL)) return fail("Choose how you contacted them.");
  if (v.outcome.length < 2) return fail("Write what they said.");

  let next: Date | null = null;
  if (v.nextFollowUpOn) {
    if (!ISO.test(v.nextFollowUpOn) || isNaN(Date.parse(v.nextFollowUpOn))) return fail("Check the next follow-up date.");
    if (v.nextFollowUpOn < istToday()) return fail("Next follow-up can't be in the past.");
    next = new Date(v.nextFollowUpOn + "T00:00:00Z");
  }

  await prisma.$transaction([
    prisma.enquiryFollowUp.create({
      data: { enquiryId: e.id, channel: v.channel as ChannelKey, outcome: v.outcome, nextFollowUpOn: next, createdById: user.id },
    }),
    prisma.enquiry.update({ where: { id: e.id }, data: { status: "FOLLOW_UP", nextFollowUpOn: next } }),
    prisma.auditLog.create({
      data: {
        userId: user.id, action: "ENQUIRY_FOLLOWED_UP", entityType: "Enquiry", entityId: e.id,
        after: { channel: v.channel, outcome: v.outcome, nextFollowUpOn: v.nextFollowUpOn || null },
      },
    }),
  ]);

  revalidatePath("/enquiries");
  redirect(`/enquiries/${code}?saved=followup`);
}

export async function markJoinedAction(code: string, fd: FormData) {
  const user = await requireUser();
  const memberCode = String(fd.get("memberCode") ?? "").trim().toUpperCase();
  const back = (msg: string) => redirect(`/enquiries/${code}?joinErr=${encodeURIComponent(msg)}`);

  const e = await prisma.enquiry.findUnique({ where: { enquiryCode: code } });
  if (!e || e.deletedAt) back("Enquiry not found.");
  if (!memberCode) back("Enter the member's GYM ID, e.g. GYM0003.");

  const member = await prisma.member.findUnique({ where: { memberCode }, include: { enquiry: true } });
  if (!member || member.deletedAt) back(`No member found with ID ${memberCode}.`);
  if (member!.enquiry && member!.enquiry.id !== e!.id)
    back(`${memberCode} is already linked to enquiry ${member!.enquiry.enquiryCode}.`);

  await prisma.$transaction([
    prisma.enquiry.update({
      where: { id: e!.id },
      data: { status: "JOINED", memberId: member!.id, nextFollowUpOn: null, closedReason: null },
    }),
    prisma.auditLog.create({
      data: {
        userId: user.id, action: "ENQUIRY_JOINED", entityType: "Enquiry", entityId: e!.id,
        after: { enquiryCode: code, memberCode },
      },
    }),
  ]);

  revalidatePath("/enquiries");
  redirect(`/enquiries/${code}?saved=joined`);
}

export async function notInterestedAction(code: string, _prev: ConfirmState, fd: FormData): Promise<ConfirmState> {
  const user = await requireUser();
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Please enter a reason (at least 3 letters)." };
  const e = await prisma.enquiry.findUnique({ where: { enquiryCode: code } });
  if (!e || e.deletedAt) return { error: "Enquiry not found." };

  await prisma.$transaction([
    prisma.enquiry.update({ where: { id: e.id }, data: { status: "NOT_INTERESTED", closedReason: reason, nextFollowUpOn: null } }),
    prisma.auditLog.create({
      data: { userId: user.id, action: "ENQUIRY_CLOSED", entityType: "Enquiry", entityId: e.id, after: { enquiryCode: code, reason } },
    }),
  ]);
  revalidatePath("/enquiries");
  redirect(`/enquiries/${code}`);
}

export async function reopenEnquiryAction(code: string, _prev: ConfirmState, _fd: FormData): Promise<ConfirmState> {
  const user = await requireUser();
  const e = await prisma.enquiry.findUnique({ where: { enquiryCode: code } });
  if (!e || e.deletedAt) return { error: "Enquiry not found." };

  await prisma.$transaction([
    prisma.enquiry.update({
      where: { id: e.id },
      data: { status: "FOLLOW_UP", closedReason: null, memberId: null, nextFollowUpOn: new Date(istToday() + "T00:00:00Z") },
    }),
    prisma.auditLog.create({
      data: {
        userId: user.id, action: "ENQUIRY_REOPENED", entityType: "Enquiry", entityId: e.id,
        before: { status: e.status, memberId: e.memberId }, after: { status: "FOLLOW_UP" },
      },
    }),
  ]);
  revalidatePath("/enquiries");
  redirect(`/enquiries/${code}`);
}

export async function archiveEnquiryAction(code: string, _prev: ConfirmState, fd: FormData): Promise<ConfirmState> {
  const user = await requireUser();
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Please enter a reason (at least 3 letters)." };
  const e = await prisma.enquiry.findUnique({ where: { enquiryCode: code } });
  if (!e || e.deletedAt) return { error: "Enquiry not found." };

  await prisma.$transaction([
    prisma.enquiry.update({ where: { id: e.id }, data: { deletedAt: new Date() } }),
    prisma.auditLog.create({
      data: { userId: user.id, action: "ENQUIRY_ARCHIVED", entityType: "Enquiry", entityId: e.id, after: { enquiryCode: code, reason } },
    }),
  ]);
  revalidatePath("/enquiries");
  redirect("/enquiries?tab=archived");
}

export async function restoreEnquiryAction(code: string, _prev: ConfirmState, _fd: FormData): Promise<ConfirmState> {
  const user = await requireUser();
  const e = await prisma.enquiry.findUnique({ where: { enquiryCode: code } });
  if (!e || !e.deletedAt) return { error: "Enquiry not found in archive." };

  await prisma.$transaction([
    prisma.enquiry.update({ where: { id: e.id }, data: { deletedAt: null } }),
    prisma.auditLog.create({
      data: { userId: user.id, action: "ENQUIRY_RESTORED", entityType: "Enquiry", entityId: e.id, after: { enquiryCode: code } },
    }),
  ]);
  revalidatePath("/enquiries");
  redirect(`/enquiries/${code}`);
}