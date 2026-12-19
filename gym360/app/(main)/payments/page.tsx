import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate, isValidIsoDate, todayInIndia } from "@/lib/members";
import { formatRupees } from "@/lib/money";
import { addDays } from "@/lib/memberships";
import { METHOD_LABEL, METHODS, type MethodKey } from "@/lib/payments";
import { ConfirmAction } from "@/components/confirm-action";
import { reversePaymentAction } from "./actions";

export const metadata = { title: "Payments · GYM360" };

type Props = PageProps<"/payments">;
type Period = "today" | "week" | "month" | "custom";

const PERIODS: { key: Exclude<Period, "custom">; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
];

function str(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

// Works out the from/to dates for the chosen period
function rangeFor(period: Period, today: string, from: string, to: string) {
  if (period === "week") {
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday
    return { from: addDays(today, -((weekday + 6) % 7)), to: today }; // week starts Monday
  }
  if (period === "month") return { from: `${today.slice(0, 8)}01`, to: today };
  if (period === "custom" && isValidIsoDate(from) && isValidIsoDate(to) && from <= to) return { from, to };
  return { from: today, to: today };
}

export default function PaymentsPage(props: Props) {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold text-[#FFC107]">Payments</h1>
      <Suspense fallback={<p className="text-neutral-400">Loading payments…</p>}>
        <PaymentsContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function PaymentsContent({ searchParams }: { searchParams: Props["searchParams"] }) {
  await requireUser();
  const sp = await searchParams;
  const rawPeriod = str(sp.period);
  const period: Period = ["today", "week", "month", "custom"].includes(rawPeriod) ? (rawPeriod as Period) : "today";
  const rawMethod = str(sp.method);
  const method = (METHODS as string[]).includes(rawMethod) ? (rawMethod as MethodKey) : undefined;

  const today = todayInIndia();
  const range = rangeFor(period, today, str(sp.from), str(sp.to));

  const payments = await prisma.payment.findMany({
    where: {
      paymentDate: {
        gte: new Date(`${range.from}T00:00:00Z`),
        lte: new Date(`${range.to}T00:00:00Z`),
      },
      ...(method ? { method } : {}),
    },
    include: {
      member: { select: { memberCode: true, fullName: true } },
      allocations: { include: { membership: { select: { membershipCode: true } } } },
    },
    orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
    take: 500,
  });

    const refunds = await prisma.refund.findMany({
    where: {
      refundDate: {
        gte: new Date(`${range.from}T00:00:00Z`),
        lte: new Date(`${range.to}T00:00:00Z`),
      },
      ...(method ? { method } : {}),
    },
    select: { amountPaise: true },
  });
  const totalRefunded = refunds.reduce((sum, r) => sum + r.amountPaise, 0);
  const valid = payments.filter((p) => p.status === "VALID");
  const reversed = payments.filter((p) => p.status === "REVERSED");
  const totalCollected = valid.reduce((sum, p) => sum + p.amountPaise, 0);
  const byMethod = METHODS.map((m) => ({
    method: m,
    total: valid.filter((p) => p.method === m).reduce((sum, p) => sum + p.amountPaise, 0),
  })).filter((x) => x.total > 0);

  // So "Reverse" brings you back to this same view
  const query = new URLSearchParams({ period, from: range.from, to: range.to, ...(method ? { method } : {}) });
  const returnTo = `/payments?${query.toString()}`;
  const methodParam = method ? `&method=${method}` : "";

  return (
    <>
      {/* Period tabs */}
      <div className="mb-4 flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <Link
            key={p.key}
            href={`/payments?period=${p.key}${methodParam}`}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition ${
              period === p.key
                ? "border-[#FFC107] bg-[#FFC107] text-black"
                : "border-neutral-700 text-neutral-300 hover:border-[#FFC107] hover:text-[#FFC107]"
            }`}
          >
            {p.label}
          </Link>
        ))}
      </div>

      {/* Custom range and method filter */}
      <Form
        key={returnTo}
        action="/payments"
        className="mb-6 flex flex-wrap items-end gap-2 rounded-xl border border-[#FFC107]/15 bg-[#111111] p-3"
      >
        <input type="hidden" name="period" value="custom" />
        <label className="text-xs text-neutral-400">
          From
          <input type="date" name="from" defaultValue={range.from} max={today}
            className="mt-1 block rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white" />
        </label>
        <label className="text-xs text-neutral-400">
          To
          <input type="date" name="to" defaultValue={range.to} max={today}
            className="mt-1 block rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white" />
        </label>
        <label className="text-xs text-neutral-400">
          Method
          <select name="method" defaultValue={method ?? ""}
            className="mt-1 block rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white">
            <option value="">All methods</option>
            {METHODS.map((m) => (
              <option key={m} value={m}>{METHOD_LABEL[m]}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="rounded-lg bg-[#FFC107] px-5 py-2 text-sm font-bold text-black hover:brightness-110">
          Show
        </button>
      </Form>

      <p className="mb-3 text-sm text-neutral-400">
        {range.from === range.to
          ? formatDate(new Date(`${range.from}T00:00:00Z`))
          : `${formatDate(new Date(`${range.from}T00:00:00Z`))} – ${formatDate(new Date(`${range.to}T00:00:00Z`))}`}
        {method ? ` · ${METHOD_LABEL[method]} only` : ""}
      </p>

      {/* Summary */}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#FFC107]/30 bg-[#111111] p-4">
          <p className="text-xs uppercase tracking-wider text-neutral-500">Net collection</p>
          <p className="text-3xl font-extrabold text-[#FFC107]">{formatRupees(totalCollected - totalRefunded)}</p>
          <p className="text-xs text-neutral-500">
            {formatRupees(totalCollected)} from {valid.length} payment{valid.length === 1 ? "" : "s"}
            {totalRefunded > 0 ? ` − ${formatRupees(totalRefunded)} refunded` : ""}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-800 bg-[#111111] p-4">
          <p className="mb-1 text-xs uppercase tracking-wider text-neutral-500">By method</p>
          {byMethod.length === 0 ? (
            <p className="text-sm text-neutral-600">—</p>
          ) : (
            byMethod.map((x) => (
              <p key={x.method} className="flex justify-between text-sm">
                <span className="text-neutral-400">{METHOD_LABEL[x.method]}</span>
                <span className="font-semibold text-white">{formatRupees(x.total)}</span>
              </p>
            ))
          )}
        </div>
        <div className="rounded-xl border border-neutral-800 bg-[#111111] p-4">
          <p className="text-xs uppercase tracking-wider text-neutral-500">Reversed</p>
          <p className="text-2xl font-bold text-red-300">{reversed.length}</p>
          <p className="text-xs text-neutral-500">
            {formatRupees(reversed.reduce((sum, p) => sum + p.amountPaise, 0))} not counted
          </p>
        </div>
      </div>

      {/* Payment list */}
      {payments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
          No payments in this period.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-[#111111] text-xs uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-4 py-3">Receipt</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {payments.map((p) => {
                const isReversed = p.status === "REVERSED";
                return (
                  <tr key={p.id} className={isReversed ? "opacity-50" : "hover:bg-white/5"}>
                    <td className="px-4 py-3">
                      <Link href={`/receipts/${p.receiptNumber}`} className="font-mono text-[#FFC107] hover:underline">
                        {p.receiptNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-neutral-400">{formatDate(p.paymentDate)}</td>
                    <td className="px-4 py-3">
                      <Link href={`/members/${p.member.memberCode}`} className="hover:text-[#FFC107]">
                        <span className="font-mono text-xs text-neutral-500">{p.member.memberCode}</span>{" "}
                        <span className="font-medium text-white">{p.member.fullName}</span>
                      </Link>
                      {p.allocations[0] && (
                        <span className="block text-xs text-neutral-500">{p.allocations[0].membership.membershipCode}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-neutral-300">
                      {METHOD_LABEL[p.method]}
                      {p.reference && <span className="block text-xs text-neutral-500">{p.reference}</span>}
                    </td>
                    <td className={`px-4 py-3 text-right font-semibold ${isReversed ? "text-neutral-500 line-through" : "text-white"}`}>
                      {formatRupees(p.amountPaise)}
                    </td>
                    <td className="px-4 py-3">
                      {isReversed ? (
                        <span className="rounded bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-300" title={p.reversalReason ?? ""}>
                          Reversed
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">Valid</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        {!isReversed && (
                          <ConfirmAction
                            action={reversePaymentAction.bind(null, p.id, returnTo)}
                            triggerLabel="Reverse"
                            title={`Reverse ${p.receiptNumber} (${formatRupees(p.amountPaise)})?`}
                            message="Use this only if the payment was entered by mistake. It stays in the records as Reversed, is no longer counted, and the member's balance goes back up."
                            confirmLabel="Yes, reverse"
                            askReason
                            danger
                            small
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}