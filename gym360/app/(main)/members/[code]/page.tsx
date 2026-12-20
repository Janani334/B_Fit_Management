import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import {
  CATEGORY_LABEL, GENDER_LABEL, OWNER_LABEL, calculateAge, formatDate,
  formatDateTime, formatMobile, toIsoDate,
} from "@/lib/members";
import { FIELD_LABEL } from "@/lib/member-snapshot";
import { MembershipCard } from "@/components/membership-card";
import { ConfirmAction } from "@/components/confirm-action";
import { archiveMemberAction, restoreMemberAction } from "../actions";
import { PaymentsCard } from "@/components/payments-card";
import { formatRupees } from "@/lib/money";
import { AttendanceCard } from "@/components/attendance-card";
import { FitnessCard } from "@/components/fitness-card";
import { WorkoutCard } from "@/components/workout-card";
import { TrainerCard } from "@/components/trainer-card";




export const metadata = { title: "Member profile · GYM360" };

type Props = PageProps<"/members/[code]">;

export default function MemberProfilePage(props: Props) {
  return (
    <div>
      <Link href="/members" className="mb-4 inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
        <ArrowLeft className="h-4 w-4" /> Back to members
      </Link>
      <Suspense fallback={<p className="text-neutral-400">Loading profile…</p>}>
        <Profile params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

const ACTION_LABEL: Record<string, string> = {
  MEMBER_CREATED: "Member registered",
  MEMBER_UPDATED: "Member details updated",
  MEMBER_ARCHIVED: "Member archived (deleted)",
  MEMBER_RESTORED: "Member restored",
  MEMBERSHIP_CREATED: "Membership added",
  MEMBERSHIP_CANCELLED: "Membership cancelled",
  MEMBERSHIP_FROZEN: "Membership frozen",
  MEMBERSHIP_RESUMED: "Membership resumed",
  PAYMENT_RECORDED: "Payment received",
  PAYMENT_REVERSED: "Payment reversed",
  REFUND_RECORDED: "Refund given",
  QR_ISSUED: "QR card created",
  QR_REPLACED: "QR card replaced (old card disabled)",
  ATTENDANCE_VOIDED: "Attendance entry voided",
  MEASUREMENT_ADDED: "Measurement recorded",
  MEASUREMENT_DELETED: "Measurement deleted",
  MEASUREMENT_UPDATED: "Measurement edited",
  WORKOUT_PLAN_CREATED: "Workout plan created",
  WORKOUT_PLAN_UPDATED: "Workout plan edited",
  WORKOUT_PLAN_ENDED: "Workout plan ended",
  WORKOUT_PLAN_DELETED: "Workout plan deleted",
  WORKOUT_PLAN_REACTIVATED: "Workout plan made current again",
  MEMBER_TRAINER_CHANGED: "Trainer changed",
  CONTACT_VERIFIED: "Contact number verified",
  LEAVE_REASON_SET: "Leave reason added",
  LEAVE_REASON_REMOVED: "Leave reason removed",
};

const CATEGORY_STYLE = {
  ADULT: "bg-sky-500/15 text-sky-300",
  TEEN: "bg-purple-500/15 text-purple-300",
  CHILD: "bg-emerald-500/15 text-emerald-300",
} as const;

const STATUS_STYLE = {
  ACTIVE: "bg-emerald-500/15 text-emerald-300",
  INACTIVE: "bg-neutral-500/15 text-neutral-300",
  EXPIRED: "bg-red-500/15 text-red-300",
  FROZEN: "bg-sky-500/15 text-sky-300",
} as const;

function Card({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5 ${className}`}>
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#FFC107]">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-neutral-800 py-2 text-sm last:border-0">
      <span className="text-neutral-500">{label}</span>
      <span className="text-right text-neutral-200">{value || <span className="text-neutral-600">—</span>}</span>
    </div>
  );
}

function ComingLater({ title, phase }: { title: string; phase: string }) {
  return (
    <Card title={title}>
      <p className="text-sm text-neutral-500">Available after {phase}.</p>
    </Card>
  );
}

async function Profile({ params, searchParams }: { params: Props["params"]; searchParams: Props["searchParams"] }) {
  await requireUser();
  const { code } = await params;
  const { updated, paid } = await searchParams;

  // Archived members can still be opened (to view history or restore)
  const member = await prisma.member.findFirst({
    where: { memberCode: code.toUpperCase() },
    include: { contact: true },
  });
  if (!member) notFound();
  const archived = member.deletedAt !== null;

  const [family, history] = await Promise.all([
    member.contact
      ? prisma.member.findMany({
          where: {
            deletedAt: null,
            id: { not: member.id },
            contact: { primaryMobile: member.contact.primaryMobile },
          },
          select: { memberCode: true, fullName: true, category: true, dateOfBirth: true },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
    prisma.auditLog.findMany({
      where: { entityType: "Member", entityId: member.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  const age = calculateAge(toIsoDate(member.dateOfBirth));
  const c = member.contact;

  return (
    <div className="space-y-6">
      {archived && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          This member was archived (deleted) on {member.deletedAt ? formatDateTime(member.deletedAt) : ""}.
          They are hidden from lists and search. All history is kept, and you can restore them.
        </p>
      )}
      {updated === "1" && (
        <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">
          ✔ Changes saved.
        </p>
      )}
      {updated === "0" && (
        <p className="rounded-lg border border-neutral-600 bg-white/5 px-4 py-2 text-sm text-neutral-300">
          No changes were made.
        </p>
      )}

            {typeof paid === "string" && (
        <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">
           ✔ Payment recorded. Receipt {paid}.{" "}
          <Link href={`/receipts/${paid}`} className="font-semibold underline">View / print receipt</Link>
        </p>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-[#FFC107]/30 bg-[#111111] p-5">
        <div>
          <p className="font-mono text-sm text-[#FFC107]">{member.memberCode}</p>
          <h1 className="mt-1 text-3xl font-extrabold text-white">{member.fullName}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className={`rounded px-2 py-0.5 text-xs font-semibold ${CATEGORY_STYLE[member.category]}`}>
              {CATEGORY_LABEL[member.category]}
            </span>
            {archived ? (
              <span className="rounded bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-300">Archived</span>
            ) : (
              <span className={`rounded px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[member.status]}`}>
                {member.status.charAt(0) + member.status.slice(1).toLowerCase()}
              </span>
            )}
            <span className="text-neutral-400">
              Age {age} · {GENDER_LABEL[member.gender]} · Registered {formatDate(member.registrationDate)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {archived ? (
            <ConfirmAction
              action={restoreMemberAction.bind(null, member.memberCode)}
              triggerLabel="Restore member"
              title={`Restore ${member.fullName}?`}
              message="They will appear in the members list and search again, with all their history."
              confirmLabel="Yes, restore"
            />
          ) : (
            <>
              <Link
                href={`/qr/${member.memberCode}`}
                className="inline-flex items-center gap-2 rounded-lg border border-[#FFC107]/60 px-4 py-2 text-sm font-semibold text-[#FFC107] transition hover:bg-[#FFC107] hover:text-black"
              >
                QR card
              </Link>
              <Link
                href={`/members/${member.memberCode}/edit`}
                className="inline-flex items-center gap-2 rounded-lg border border-[#FFC107]/60 px-4 py-2 text-sm font-semibold text-[#FFC107] transition hover:bg-[#FFC107] hover:text-black"
              >
                <Pencil className="h-4 w-4" /> Edit
              </Link>
              <ConfirmAction
                action={archiveMemberAction.bind(null, member.memberCode)}
                triggerLabel="Delete"
                title={`Delete ${member.fullName}?`}
                message="The member will be archived: hidden from lists and search. Their memberships, payments and history are kept, and you can restore them later."
                confirmLabel="Yes, archive member"
                askReason
                danger
              />
            </>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Personal details">
          <Row label="Date of birth" value={formatDate(member.dateOfBirth)} />
          <Row label="Age" value={`${age} years`} />
          <Row label="Gender" value={GENDER_LABEL[member.gender]} />
          <Row label="Address" value={member.address} />
          <Row label="City" value={member.city} />
        </Card>

        <Card title="Contact for calls & reminders">
          {c ? (
            <>
              <Row label="Mobile" value={formatMobile(c.primaryMobile)} />
              <Row
                label="Number belongs to"
                value={c.contactOwner === "SELF" ? "Member (own number)" : `${c.guardianName} · ${c.relationship}`}
              />
              <Row label="Owner type" value={OWNER_LABEL[c.contactOwner]} />
              <Row label="Alternate mobile" value={c.alternateMobile ? formatMobile(c.alternateMobile) : null} />
              <Row label="Reminders by" value={c.preferredChannel === "NONE" ? "No reminders" : c.preferredChannel === "SMS" ? "SMS" : "WhatsApp"} />
              <Row label="On WhatsApp / SMS" value={`${c.whatsappEnabled ? "Yes" : "No"} / ${c.smsEnabled ? "Yes" : "No"}`} />
              <Row
                label="Number verified"
                value={c.contactVerified ? "Yes" : <span className="text-amber-400">Not yet</span>}
              />
            </>
          ) : (
            <p className="text-sm text-neutral-500">No contact recorded.</p>
          )}
        </Card>

        <MembershipCard memberId={member.id} memberCode={member.memberCode} readOnly={archived} />

        <Card title={`Family on the same number (${family.length})`}>
          {family.length === 0 ? (
            <p className="text-sm text-neutral-500">No other members use this number.</p>
          ) : (
            <ul className="divide-y divide-neutral-800">
              {family.map((f) => (
                <li key={f.memberCode}>
                  <Link href={`/members/${f.memberCode}`} className="flex justify-between py-2 text-sm hover:text-[#FFC107]">
                    <span>
                      <span className="font-mono text-[#FFC107]">{f.memberCode}</span> · {f.fullName}
                    </span>
                    <span className="text-neutral-500">
                      {CATEGORY_LABEL[f.category]} · {calculateAge(toIsoDate(f.dateOfBirth))} yrs
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Emergency contact">
          <Row label="Name" value={member.emergencyContactName} />
          <Row label="Mobile" value={member.emergencyContactNumber ? formatMobile(member.emergencyContactNumber) : null} />
        </Card>

        <Card title="Medical notes">
          <p className="whitespace-pre-wrap text-sm text-neutral-300">
            {member.medicalNotes || <span className="text-neutral-600">None recorded.</span>}
          </p>
        </Card>

        <Card title="Owner's notes">
          <p className="whitespace-pre-wrap text-sm text-neutral-300">
            {member.notes || <span className="text-neutral-600">None recorded.</span>}
          </p>
        </Card>

        <PaymentsCard memberId={member.id} memberCode={member.memberCode} readOnly={archived} />
        <AttendanceCard memberId={member.id} />
                <TrainerCard memberCode={member.memberCode} readOnly={!!member.deletedAt} />
                <WorkoutCard memberId={member.id} memberCode={member.memberCode} readOnly={archived} />
                <FitnessCard
          memberId={member.id}
          memberCode={member.memberCode}
          isAdult={member.category === "ADULT"}
          readOnly={archived}
        />
        <Card title="Activity timeline" className="lg:col-span-2">
          {history.length === 0 ? (
            <p className="text-sm text-neutral-500">No activity yet.</p>
          ) : (
            <ol className="space-y-4">
              {history.map((h) => {
                const before = (h.before ?? {}) as unknown as Record<string, string | null>;
                const after = (h.after ?? {}) as unknown as Record<string, string | number | null>;
                return (
                  <li key={h.id} className="flex gap-3 text-sm">
                    <span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-[#FFC107]" />
                    <div>
                      <p className="text-neutral-200">
                        {ACTION_LABEL[h.action] ?? h.action}
                        {typeof after.membershipCode === "string" && (
                          <span className="text-neutral-400"> · {after.membershipCode} {after.planName}</span>
                        )}
                      </p>
                      <p className="text-xs text-neutral-500">{formatDateTime(h.createdAt)}</p>
                      {typeof after.reason === "string" && (
                        <p className="mt-0.5 text-xs text-neutral-400">Reason: {after.reason}</p>
                      )}
                       {typeof after.amountPaise === "number" &&
                        (h.action === "PAYMENT_RECORDED" || h.action === "REFUND_RECORDED") && (
                        <p className="mt-0.5 text-xs text-neutral-400">
                          {formatRupees(after.amountPaise)} · {String(after.method)} ·{" "}
                          {h.action === "REFUND_RECORDED" ? `Refund ${String(after.refundNumber)}` : `Receipt ${String(after.receiptNumber)}`}
                        </p>
                      )}

                      {typeof after.daysAdded === "number" && (
                        <p className="mt-0.5 text-xs text-neutral-400">
                          Expiry moved by {after.daysAdded} day{after.daysAdded === 1 ? "" : "s"} → {String(after.newEndDate)}
                        </p>
                      )}

                      {(h.action === "MEMBER_UPDATED" || h.action === "MEASUREMENT_UPDATED") && (  
                        <ul className="mt-1 space-y-0.5 text-xs text-neutral-400">
                          {Object.keys(after).map((key) => (
                            <li key={key}>
                              <span className="text-neutral-500">{FIELD_LABEL[key] ?? key}:</span>{" "}
                              {before[key] ?? "—"} → <span className="text-neutral-200">{String(after[key] ?? "—")}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}