import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDate, toIsoDate, todayInIndia } from "@/lib/members";
import { formatRupees } from "@/lib/money";
import { durationLabel } from "@/lib/plans";
import { STATE_LABEL, STATE_STYLE, addDays, daysBetween, displayState } from "@/lib/memberships";
import { ConfirmAction } from "@/components/confirm-action";
import {
  cancelMembershipAction,
  freezeMembershipAction,
  resumeMembershipAction,
} from "@/app/(main)/members/[code]/membership/actions";

type Props = { memberId: string; memberCode: string; readOnly?: boolean };

function showIso(iso: string) {
  return formatDate(new Date(`${iso}T00:00:00Z`));
}

export async function MembershipCard({ memberId, memberCode, readOnly = false }: Props) {
  const memberships = await prisma.membership.findMany({
    where: { memberId },
    include: { freezes: { orderBy: { startDate: "desc" } } },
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

  const openFreeze = current?.freezes.find((f) => f.endDate === null);
  const frozenSoFar = openFreeze ? Math.max(0, daysBetween(toIsoDate(openFreeze.startDate), today)) : 0;

  const canFreeze = !readOnly && current?.shown === "ACTIVE";
  const canResume = !readOnly && current?.shown === "FROZEN";
  const canCancel = !readOnly && current && ["ACTIVE", "UPCOMING", "FROZEN"].includes(current.shown);

  return (
    <section className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#FFC107]">Membership & renewals</h2>
        {!readOnly && current?.shown !== "FROZEN" && (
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

            {openFreeze && (
              <p className="mt-1 text-sm font-semibold text-cyan-300">
                Frozen since {formatDate(openFreeze.startDate)} · {frozenSoFar} day{frozenSoFar === 1 ? "" : "s"} so far
                {openFreeze.reason ? ` · ${openFreeze.reason}` : ""}
              </p>
            )}

            <p className="mt-2 text-sm text-neutral-400">
              Fee {formatRupees(current.finalFeePaise)}
              {current.discountPaise > 0 && (
                <span className="text-neutral-500"> (after {formatRupees(current.discountPaise)} discount)</span>
              )}
            </p>

            {(canFreeze || canResume || canCancel) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {canFreeze && (
                  <ConfirmAction
                    action={freezeMembershipAction.bind(null, current.id, memberCode)}
                    triggerLabel="Freeze"
                    title={`Freeze ${current.membershipCode}?`}
                    message="The membership pauses from today. When you resume it, the expiry date moves forward by the number of frozen days."
                    confirmLabel="Yes, freeze"
                    askReason
                    small
                  />
                )}
                {canResume && (
                  <ConfirmAction
                    action={resumeMembershipAction.bind(null, current.id, memberCode)}
                    triggerLabel="Resume"
                    title={`Resume ${current.membershipCode}?`}
                    message={`Frozen for ${frozenSoFar} day${frozenSoFar === 1 ? "" : "s"}. The expiry will move from ${formatDate(current.endDate)} to ${showIso(addDays(current.end, frozenSoFar))}.`}
                    confirmLabel="Yes, resume"
                    small
                  />
                )}
                {canCancel && (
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
                )}
              </div>
            )}

            {current.freezes.some((f) => f.endDate !== null) && (
              <div className="mt-3 border-t border-neutral-800 pt-2">
                <p className="mb-1 text-xs uppercase tracking-wider text-neutral-500">Freeze history</p>
                <ul className="space-y-0.5 text-xs text-neutral-400">
                  {current.freezes
                    .filter((f) => f.endDate !== null)
                    .map((f) => (
                      <li key={f.id}>
                        {formatDate(f.startDate)} → {f.endDate ? formatDate(f.endDate) : ""} · +{f.daysAdded ?? 0} days
                        {f.reason ? ` · ${f.reason}` : ""}
                      </li>
                    ))}
                </ul>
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