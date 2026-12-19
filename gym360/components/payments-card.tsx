import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/members";
import { formatRupees } from "@/lib/money";
import { METHOD_LABEL, MONEY_INCLUDE, membershipMoney } from "@/lib/payments";

type Props = { memberId: string; memberCode: string; readOnly?: boolean };

export async function PaymentsCard({ memberId, memberCode, readOnly = false }: Props) {
  const [memberships, payments, refunds] = await Promise.all([
    prisma.membership.findMany({ where: { memberId }, include: MONEY_INCLUDE }),
    prisma.payment.findMany({
      where: { memberId },
      include: { allocations: { include: { membership: { select: { membershipCode: true } } } } },
      orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
      take: 50,
    }),
    prisma.refund.findMany({
      where: { memberId },
      include: { membership: { select: { membershipCode: true } } },
      orderBy: [{ refundDate: "desc" }, { createdAt: "desc" }],
      take: 50,
    }),
  ]);

  let totalDue = 0;
  let totalPaid = 0;
  let pending = 0;
  let refundable = 0;
  for (const m of memberships) {
    const money = membershipMoney(m);
    if (m.state !== "CANCELLED") totalDue += money.due;
    totalPaid += money.netPaid;
    pending += money.balance;
    refundable += Math.max(0, money.netPaid);
  }

  return (
    <section className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#FFC107]">Payments & balance</h2>
        {!readOnly && (
          <div className="flex gap-2">
            {refundable > 0 && (
              <Link
                href={`/members/${memberCode}/refund`}
                className="rounded-lg border border-red-500/60 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-500 hover:text-white"
              >
                Refund
              </Link>
            )}
            {pending > 0 && (
              <Link
                href={`/members/${memberCode}/payment`}
                className="rounded-lg bg-[#FFC107] px-3 py-1.5 text-xs font-bold text-black hover:brightness-110"
              >
                Record payment
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-black/40 p-3">
          <p className="text-xs text-neutral-500">Total fees</p>
          <p className="text-lg font-bold text-white">{formatRupees(totalDue)}</p>
        </div>
        <div className="rounded-lg bg-black/40 p-3">
          <p className="text-xs text-neutral-500">Paid</p>
          <p className="text-lg font-bold text-emerald-300">{formatRupees(totalPaid)}</p>
        </div>
        <div className="rounded-lg bg-black/40 p-3">
          <p className="text-xs text-neutral-500">Pending</p>
          <p className={`text-lg font-bold ${pending > 0 ? "text-amber-400" : "text-emerald-300"}`}>
            {pending > 0 ? formatRupees(pending) : "Nil"}
          </p>
        </div>
      </div>

      {payments.length === 0 ? (
        <p className="mt-4 text-sm text-neutral-500">No payments yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-neutral-800 text-sm">
          {payments.map((p) => {
            const reversed = p.status === "REVERSED";
            return (
              <li key={p.id} className={`flex flex-wrap items-center justify-between gap-2 py-2 ${reversed ? "opacity-50" : ""}`}>
                <span>
                  <Link href={`/receipts/${p.receiptNumber}`} className="font-mono text-xs text-[#FFC107] hover:underline">
                    {p.receiptNumber}
                  </Link>{" "}
                  <span className="text-neutral-400">
                    {formatDate(p.paymentDate)} · {METHOD_LABEL[p.method]}
                    {p.reference ? ` · ${p.reference}` : ""}
                    {p.allocations[0] ? ` · ${p.allocations[0].membership.membershipCode}` : ""}
                  </span>
                </span>
                <span className={`font-semibold ${reversed ? "text-neutral-500 line-through" : "text-white"}`}>
                  {formatRupees(p.amountPaise)}
                  {reversed && <span className="ml-2 text-xs font-normal text-red-300">Reversed</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {refunds.length > 0 && (
        <div className="mt-4">
          <p className="mb-1 text-xs uppercase tracking-wider text-neutral-500">Refunds</p>
          <ul className="divide-y divide-neutral-800 text-sm">
            {refunds.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <Link href={`/refunds/${r.refundNumber}`} className="font-mono text-xs text-red-300 hover:underline">
                    {r.refundNumber}
                  </Link>{" "}
                  <span className="text-neutral-400">
                    {formatDate(r.refundDate)} · {METHOD_LABEL[r.method]} · {r.membership.membershipCode} · {r.reason}
                  </span>
                </span>
                <span className="font-semibold text-red-300">− {formatRupees(r.amountPaise)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}