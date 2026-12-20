import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/members";
import { formatRupees } from "@/lib/money";
import { MONEY_INCLUDE, membershipMoney } from "@/lib/payments";
import { addDaysIso } from "@/lib/expenses";
import type { Kind } from "@/lib/reminder-messages";

export type ReminderItem = {
  kind: Kind;
  memberId: string | null;
  enquiryId: string | null;
  code: string;
  name: string;
  isMinor: boolean;
  toName: string;
  mobile: string | null;
  detail: string;
  date?: string;
  amount?: string;
  canWhatsapp: boolean;
  canSms: boolean;
  verified: boolean;
  block?: string;
};

const D = (iso: string) => new Date(iso + "T00:00:00Z");

const MEMBER_SELECT = {
  id: true,
  memberCode: true,
  fullName: true,
  category: true,
  contact: {
    select: {
      primaryMobile: true, contactOwner: true, guardianName: true,
      whatsappEnabled: true, smsEnabled: true, preferredChannel: true, contactVerified: true,
    },
  },
} as const;

type MemberLite = {
  id: string;
  memberCode: string;
  fullName: string;
  category: string;
  contact: {
    primaryMobile: string; contactOwner: string; guardianName: string | null;
    whatsappEnabled: boolean; smsEnabled: boolean; preferredChannel: string; contactVerified: boolean;
  } | null;
};

function forMember(kind: Kind, m: MemberLite, detail: string, extra: { date?: string; amount?: string } = {}): ReminderItem {
  const c = m.contact;
  // Children, or a number that belongs to someone else → message goes to the parent/guardian
  const isMinor = m.category !== "ADULT" || (!!c && c.contactOwner !== "SELF");
  const off = !c || c.preferredChannel === "NONE";
  let block: string | undefined;
  if (!c) block = "No contact number";
  else if (off || (!c.whatsappEnabled && !c.smsEnabled)) block = "Reminders turned off for this member";

  return {
    kind, memberId: m.id, enquiryId: null, code: m.memberCode, name: m.fullName, isMinor,
    toName: isMinor ? c?.guardianName || "Parent / guardian" : m.fullName,
    mobile: c?.primaryMobile ?? null,
    detail,
    canWhatsapp: !off && !!c?.whatsappEnabled,
    canSms: !off && !!c?.smsEnabled,
    verified: !!c?.contactVerified,
    block,
    ...extra,
  };
}

export async function loadReminders(today: string): Promise<Record<Kind, ReminderItem[]>> {
  const t = D(today);

  const [expiringMs, expiredMs, openMs, members, runningMs, enquiries] = await Promise.all([
    // Ends within the next 7 days, not renewed yet
    prisma.membership.findMany({
      where: {
        state: "ACTIVE", next: { is: null }, startDate: { lte: t },
        endDate: { gte: t, lte: D(addDaysIso(today, 7)) }, member: { deletedAt: null },
      },
      include: { member: { select: MEMBER_SELECT } },
      orderBy: { endDate: "asc" },
    }),
    // Ended in the last 30 days, not renewed
    prisma.membership.findMany({
      where: {
        state: "ACTIVE", next: { is: null },
        endDate: { gte: D(addDaysIso(today, -30)), lt: t }, member: { deletedAt: null },
      },
      include: {
        member: {
          select: {
            ...MEMBER_SELECT,
            memberships: { where: { state: { not: "CANCELLED" }, endDate: { gte: t } }, select: { id: true } },
          },
        },
      },
      orderBy: { endDate: "desc" },
    }),
    // For pending balances
    prisma.membership.findMany({
      where: { state: { in: ["ACTIVE", "FROZEN"] }, member: { deletedAt: null } },
      include: { ...MONEY_INCLUDE, member: { select: MEMBER_SELECT } },
    }),
    // For birthdays
    prisma.member.findMany({
      where: { deletedAt: null },
      select: { ...MEMBER_SELECT, dateOfBirth: true },
    }),
    // Running memberships (started at least 7 days ago), with last visit
    prisma.membership.findMany({
      where: {
        state: "ACTIVE", startDate: { lte: D(addDaysIso(today, -7)) }, endDate: { gte: t },
        member: { deletedAt: null },
      },
      include: {
        member: {
          select: {
            ...MEMBER_SELECT,
            attendance: {
              where: { voidedAt: null }, orderBy: { attendanceDate: "desc" }, take: 1,
              select: { attendanceDate: true },
            },
          },
        },
      },
    }),
    prisma.enquiry.findMany({
      where: { deletedAt: null, status: { in: ["NEW", "FOLLOW_UP"] }, nextFollowUpOn: { lte: t } },
      orderBy: { nextFollowUpOn: "asc" },
    }),
  ]);

  // Expiring
  const EXPIRING = expiringMs.map((ms) => {
    const end = ms.endDate.toISOString().slice(0, 10);
    const days = Math.round((D(end).getTime() - t.getTime()) / 86400000);
    return forMember(
      "EXPIRING", ms.member,
      `${ms.planName} ends ${formatDate(ms.endDate)} (${days === 0 ? "today" : `${days} day${days === 1 ? "" : "s"} left`})`,
      { date: formatDate(ms.endDate) },
    );
  });

  // Expired (skip members who already have another running/upcoming membership)
  const seenExpired = new Set<string>();
  const EXPIRED = expiredMs
    .filter((ms) => ms.member.memberships.length === 0)
    .filter((ms) => (seenExpired.has(ms.member.id) ? false : (seenExpired.add(ms.member.id), true)))
    .map((ms) => forMember("EXPIRED", ms.member, `${ms.planName} ended ${formatDate(ms.endDate)}`, { date: formatDate(ms.endDate) }));

  // Payment pending (total per member)
  const dueByMember = new Map<string, { member: MemberLite; balance: number }>();
  for (const ms of openMs) {
    const { balance } = membershipMoney(ms);
    if (balance <= 0) continue;
    const cur = dueByMember.get(ms.member.id);
    dueByMember.set(ms.member.id, { member: ms.member, balance: (cur?.balance ?? 0) + balance });
  }
  const PAYMENT_DUE = [...dueByMember.values()]
    .sort((a, b) => b.balance - a.balance)
    .map(({ member, balance }) =>
      forMember("PAYMENT_DUE", member, `Balance ${formatRupees(balance)}`, { amount: formatRupees(balance) }),
    );

  // Birthdays today
  const md = today.slice(5, 10);
  const BIRTHDAY = members
    .filter((m) => m.dateOfBirth.toISOString().slice(5, 10) === md)
    .map((m) => forMember("BIRTHDAY", m, `Turns ${Number(today.slice(0, 4)) - m.dateOfBirth.getUTCFullYear()} today 🎂`));

  // Not coming: no visit in the last 7 days
  const cutoff = addDaysIso(today, -6);
  const seenAbsent = new Set<string>();
  const ABSENT = runningMs
    .filter((ms) => {
      if (seenAbsent.has(ms.member.id)) return false;
      seenAbsent.add(ms.member.id);
      const last = ms.member.attendance[0]?.attendanceDate.toISOString().slice(0, 10);
      return !last || last < cutoff;
    })
    .map((ms) => {
      const last = ms.member.attendance[0]?.attendanceDate;
      return forMember("ABSENT", ms.member, last ? `Last visit ${formatDate(last)}` : "No visits yet");
    });

  // Enquiry follow-ups due
  const ENQUIRY_FOLLOWUP: ReminderItem[] = enquiries.map((e) => ({
    kind: "ENQUIRY_FOLLOWUP", memberId: null, enquiryId: e.id, code: e.enquiryCode, name: e.fullName,
    isMinor: e.isMinor, toName: e.isMinor ? e.guardianName || "Parent / guardian" : e.fullName,
    mobile: e.mobile,
    detail: `Follow-up due ${e.nextFollowUpOn ? formatDate(e.nextFollowUpOn) : ""}${e.interestedIn ? ` · ${e.interestedIn}` : ""}`,
    canWhatsapp: true, canSms: true, verified: true,
  }));

  return { EXPIRING, EXPIRED, PAYMENT_DUE, BIRTHDAY, ABSENT, ENQUIRY_FOLLOWUP };
}