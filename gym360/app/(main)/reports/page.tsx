import { Suspense } from "react";
import Form from "next/form";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/members";
import { formatRupees } from "@/lib/money";
import { METHOD_LABEL } from "@/lib/payments";
import {
  EXPENSE_CATEGORY_LABEL, RANGES, expenseRange, istToday, type ExpenseCategoryKey,
} from "@/lib/expenses";

export const metadata = { title: "Reports · GYM360" };

type Props = PageProps<"/reports">;

const D = (iso: string) => new Date(iso + "T00:00:00Z");
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function ReportsPage(props: Props) {
  return (
    <div>
      <h1 className="text-2xl font-extrabold text-[#FFC107]">Reports</h1>
      <p className="mb-6 text-sm text-neutral-400">Choose a period. Every number comes from your records.</p>
      <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: Props["searchParams"] }) {
  await connection();
  await requireUser();
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const r = expenseRange(str("range"), istToday(), str("from"), str("to"));
  const range = { gte: D(r.from), lte: D(r.to) };
  const dayCount = Math.round((D(r.to).getTime() - D(r.from).getTime()) / 86400000) + 1;

  const [payments, refunds, expenses, members, newMembers, memberships, visits] = await Promise.all([
    prisma.payment.findMany({ where: { status: "VALID", paymentDate: range }, select: { amountPaise: true, method: true } }),
    prisma.refund.findMany({ where: { refundDate: range }, select: { amountPaise: true } }),
    prisma.expense.findMany({ where: { voidedAt: null, spentOn: range }, select: { amountPaise: true, category: true } }),
    prisma.member.findMany({ where: { deletedAt: null }, select: { category: true, status: true } }),
    prisma.member.count({ where: { deletedAt: null, registrationDate: range } }),
    prisma.membership.findMany({
      where: { startDate: range, state: { not: "CANCELLED" } },
      select: { kind: true, planName: true, finalFeePaise: true },
    }),
    prisma.attendance.findMany({ where: { voidedAt: null, attendanceDate: range }, select: { memberId: true, attendanceDate: true, checkInAt: true } }),
  ]);

  // Money
  const collected = payments.reduce((s, p) => s + p.amountPaise, 0);
  const refunded = refunds.reduce((s, x) => s + x.amountPaise, 0);
  const net = collected - refunded;
  const spent = expenses.reduce((s, e) => s + e.amountPaise, 0);
  const byMethod = new Map<string, number>();
  for (const p of payments) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + p.amountPaise);
  const byCategory = new Map<string, number>();
  for (const e of expenses) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amountPaise);

  // Members
  const count = (f: (m: (typeof members)[number]) => boolean) => members.filter(f).length;

  // Memberships
  const byPlan = new Map<string, { n: number; fee: number }>();
  for (const m of memberships) {
    const cur = byPlan.get(m.planName) ?? { n: 0, fee: 0 };
    byPlan.set(m.planName, { n: cur.n + 1, fee: cur.fee + m.finalFeePaise });
  }

  // Attendance
  const uniqueMembers = new Set(visits.map((v) => v.memberId)).size;
  const perDow = Array(7).fill(0) as number[];
  const perHour = Array(24).fill(0) as number[];
  for (const v of visits) {
    perDow[v.attendanceDate.getUTCDay()]++;
    const h = Number(v.checkInAt.toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
    if (h >= 0 && h < 24) perHour[h]++;
  }
  const dowMax = Math.max(1, ...perDow);
  const hourMax = Math.max(1, ...perHour);
  const busyHours = perHour.map((n, h) => ({ h, n })).filter((x) => x.n > 0);

  const qs = new URLSearchParams({ range: r.key, ...(r.key === "custom" ? { from: r.from, to: r.to } : {}) }).toString();
  const card = "rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-5";
  const h2 = "mb-4 text-sm font-extrabold uppercase tracking-wider text-[#FFC107]";
  const line = "flex justify-between border-b border-neutral-800 py-1.5 text-sm";

  return (
    <div className="space-y-6">
      <Form key={qs} action="/reports" className="flex flex-wrap items-end gap-2">
        <select name="range" defaultValue={r.key} className="rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white">
          {RANGES.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
        </select>
        <input type="date" name="from" defaultValue={r.from} className="rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white" />
        <input type="date" name="to" defaultValue={r.to} className="rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white" />
        <button type="submit" className="rounded-lg bg-[#FFC107] px-5 py-2.5 text-sm font-bold text-black">Show</button>
        <span className="text-xs text-neutral-500">
          {formatDate(D(r.from))} – {formatDate(D(r.to))} · {dayCount} day{dayCount === 1 ? "" : "s"} (dates are used with &quot;Custom&quot;)
        </span>
      </Form>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Big label="Collected (net)" value={formatRupees(net)} tone="text-green-300" sub={`${formatRupees(collected)} in − ${formatRupees(refunded)} refunds`} />
        <Big label="Expenses" value={formatRupees(spent)} tone="text-orange-400" sub={`${expenses.length} entries`} />
        <Big label="Profit" value={formatRupees(net - spent)} tone={net - spent >= 0 ? "text-green-300" : "text-red-400"} sub="net collected − expenses" />
        <Big label="Visits" value={String(visits.length)} tone="text-white" sub={`${uniqueMembers} members · ${(visits.length / dayCount).toFixed(1)} per day`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className={h2}>Collection by method</h2>
          {byMethod.size === 0 ? <p className="text-sm text-neutral-400">No payments in this period.</p> : (
            [...byMethod.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <div key={k} className={line}>
                <span className="text-neutral-300">{METHOD_LABEL[k as keyof typeof METHOD_LABEL]}</span>
                <span className="font-semibold text-white">{formatRupees(v)}</span>
              </div>
            ))
          )}
          {refunded > 0 && (
            <div className={line}><span className="text-neutral-300">Refunds</span><span className="font-semibold text-red-300">− {formatRupees(refunded)}</span></div>
          )}
        </section>

        <section className={card}>
          <h2 className={h2}>Expenses by category</h2>
          {byCategory.size === 0 ? <p className="text-sm text-neutral-400">No expenses in this period.</p> : (
            [...byCategory.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <div key={k} className={line}>
                <span className="text-neutral-300">{EXPENSE_CATEGORY_LABEL[k as ExpenseCategoryKey]}</span>
                <span className="font-semibold text-white">{formatRupees(v)}</span>
              </div>
            ))
          )}
        </section>

        <section className={card}>
          <h2 className={h2}>Members</h2>
          <div className={line}><span className="text-neutral-300">Total members</span><span className="font-semibold text-white">{members.length}</span></div>
          <div className={line}><span className="text-neutral-300">New joins in this period</span><span className="font-semibold text-white">{newMembers}</span></div>
          <div className={line}><span className="text-neutral-300">Adults · Teens · Children</span><span className="font-semibold text-white">{count((m) => m.category === "ADULT")} · {count((m) => m.category === "TEEN")} · {count((m) => m.category === "CHILD")}</span></div>
          <div className={line}><span className="text-neutral-300">Active · Expired · Frozen · Inactive</span><span className="font-semibold text-white">{count((m) => m.status === "ACTIVE")} · {count((m) => m.status === "EXPIRED")} · {count((m) => m.status === "FROZEN")} · {count((m) => m.status === "INACTIVE")}</span></div>
        </section>

        <section className={card}>
          <h2 className={h2}>Memberships started</h2>
          <div className={line}><span className="text-neutral-300">New · Renewals · Plan changes</span><span className="font-semibold text-white">{memberships.filter((m) => m.kind === "NEW").length} · {memberships.filter((m) => m.kind === "RENEWAL").length} · {memberships.filter((m) => m.kind === "PLAN_CHANGE").length}</span></div>
          {[...byPlan.entries()].sort((a, b) => b[1].n - a[1].n).map(([plan, v]) => (
            <div key={plan} className={line}>
              <span className="text-neutral-300">{plan} × {v.n}</span>
              <span className="font-semibold text-white">{formatRupees(v.fee)}</span>
            </div>
          ))}
          {byPlan.size === 0 && <p className="text-sm text-neutral-400">No memberships started in this period.</p>}
        </section>

        <section className={card}>
          <h2 className={h2}>Busiest days</h2>
          <div className="flex h-32 items-end gap-2">
            {perDow.map((n, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] text-neutral-400">{n || ""}</span>
                <div className="w-full rounded-t bg-[#FFC107]/70" style={{ height: `${(n / dowMax) * 100}%`, minHeight: n ? 4 : 1 }} />
                <span className="text-[10px] text-neutral-500">{DOW[i]}</span>
              </div>
            ))}
          </div>
        </section>

        <section className={card}>
          <h2 className={h2}>Busiest hours (check-in time)</h2>
          {busyHours.length === 0 ? <p className="text-sm text-neutral-400">No visits in this period.</p> : (
            <div className="flex h-32 items-end gap-1">
              {busyHours.map(({ h, n }) => (
                <div key={h} className="flex flex-1 flex-col items-center gap-1" title={`${h}:00 – ${h + 1}:00 · ${n} visits`}>
                  <span className="text-[10px] text-neutral-400">{n}</span>
                  <div className="w-full rounded-t bg-orange-500/70" style={{ height: `${(n / hourMax) * 100}%`, minHeight: 4 }} />
                  <span className="text-[10px] text-neutral-500">{h % 12 === 0 ? 12 : h % 12}{h < 12 ? "a" : "p"}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className={card}>
        <h2 className={h2}>Download for Excel (CSV)</h2>
        <div className="flex flex-wrap gap-2">
          {[
            ["payments", "Payments"], ["refunds", "Refunds"], ["expenses", "Expenses"],
            ["attendance", "Attendance"], ["memberships", "Memberships"],
          ].map(([k, label]) => (
            <a key={k} href={`/api/reports/${k}?${qs}`} className="rounded-lg border border-[#FFC107]/60 px-4 py-2 text-sm font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-black">
              ⬇ {label}
            </a>
          ))}
          <a href="/api/reports/members" className="rounded-lg border border-neutral-600 px-4 py-2 text-sm font-semibold text-neutral-200 hover:border-[#FFC107]">
            ⬇ All members
          </a>
        </div>
        <p className="mt-3 text-xs text-neutral-500">
          Files use the period above (members list is always complete). Medical notes are never included. Keep these files private: they contain phone numbers.
        </p>
      </section>
    </div>
  );
}

function Big({ label, value, sub, tone }: { label: string; value: string; sub: string; tone: string }) {
  return (
    <div className="rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-4">
      <p className="text-xs text-neutral-400">{label}</p>
      <p className={`text-2xl font-extrabold ${tone}`}>{value}</p>
      <p className="text-xs text-neutral-500">{sub}</p>
    </div>
  );
}