import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDate, toIsoDate, todayInIndia } from "@/lib/members";
import { formatRupees } from "@/lib/money";
import { durationLabel } from "@/lib/plans";
import { STATE_LABEL, STATE_STYLE, daysBetween, displayState } from "@/lib/memberships";
import { ConfirmAction } from "@/components/confirm-action";
import { cancelMembershipAction } from "@/app/(main)/members/[code]/membership/actions";

type Props = { memberId: string; memberCode: string; readOnly?: boolean };

export async function MembershipCard({ memberId, memberCode, readOnly = false }: Props) {
  const memberships = await prisma.membership.findMany({
    where: { memberId },
    orderBy: { startDate: "desc" },
  });

  const today = todayInIndia();
  const rows = memberships.map((m) => {
    const start = toIsoDate(m.startDate);
    const end = toIsoDate(m.endDate);
    return { ...m, start, end, shown: displayState({ state: m.state, startDate: start, endDate: end }, today) };
  });

  const current =
    rows.find((r) => r.shown === "ACTIVE" || r.shown === "FROZEN") ??
    rows.find((r) => r.shown === "UPCOMING") ??
    rows[0];
  const others = rows.filter((r) => r.id !== current?.id);
  const daysLeft = current && current.shown === "ACTIVE" ? daysBetween(today, current.end) : null;
  const canCancel = !readOnly && current && ["ACTIVE", "UPCOMING", "FROZEN"].includes(current.shown);

  return (
    <section className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#FFC107]">Membership & renewals</h2>
        {!readOnly && (
          <Link
            href={`/members/${memberCode}/membership`}
            className="rounded-lg bg-[#FFC107] px-3 py-1.5 text-xs font-bold text-black hover:brightness-110"
          >
            {rows.length === 0 ? "Add membership" : "Renew"}
          </Link>
        )}
      </div>

      {!current ? (
        <p className="text-sm text-neutral-500">No membership yet.</p>
      ) : (
        <>
          <div className="rounded-lg border border-neutral-800 bg-black/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-lg font-bold text-white">{current.planName}</p>
              <span className={`rounded px-2 py-0.5 text-xs font-semibold ${STATE_STYLE[current.shown]}`}>
                {STATE_LABEL[current.shown]}
              </span>
            </div>
            <p className="font-mono text-xs text-neutral-500">
              {current.membershipCode} · {durationLabel(current.durationValue, current.durationUnit)}
            </p>
            <p className="mt-2 text-sm text-neutral-300">
              {formatDate(current.startDate)} → <span className="font-semibold text-[#FFC107]">{formatDate(current.endDate)}</span>
            </p>
            {daysLeft !== null && (
              <p className={`mt-1 text-sm font-semibold ${daysLeft <= 7 ? "text-amber-400" : "text-emerald-300"}`}>
                {daysLeft === 0 ? "Expires today" : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`}
              </p>
            )}
            <p className="mt-2 text-sm text-neutral-400">
              Fee {formatRupees(current.finalFeePaise)}
              {current.discountPaise > 0 && (
                <span className="text-neutral-500"> (after {formatRupees(current.discountPaise)} discount)</span>
              )}
            </p>

            {canCancel && (
              <div className="mt-3">
                <ConfirmAction
                  action={cancelMembershipAction.bind(null, current.id, memberCode)}
                  triggerLabel="Cancel membership"
                  title={`Cancel ${current.membershipCode}?`}
                  message="The membership will be marked as Cancelled and kept in the history. Any refund is handled in Payments."
                  confirmLabel="Yes, cancel it"
                  askReason
                  danger
                  small
                />
              </div>
            )}
          </div>

          {others.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs uppercase tracking-wider text-neutral-500">History</p>
              <ul className="divide-y divide-neutral-800 text-sm">
                {others.map((r) => (
                  <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span className="text-neutral-300">
                      <span className="font-mono text-xs text-neutral-500">{r.membershipCode}</span> {r.planName}
                    </span>
                    <span className="text-neutral-400">
                      {formatDate(r.startDate)} → {formatDate(r.endDate)} ·{" "}
                      <span className={`rounded px-1.5 py-0.5 text-xs ${STATE_STYLE[r.shown]}`}>{STATE_LABEL[r.shown]}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}