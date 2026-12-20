import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/members";
import { formatRupees } from "@/lib/money";
import { MONEY_INCLUDE, membershipMoney } from "@/lib/payments";
import { addDaysIso, istToday } from "@/lib/expenses";
import { loadReminders } from "@/lib/reminders";
import { refreshMemberStatuses } from "@/lib/member-status";

export const metadata = { title: "Dashboard · GYM360" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="text-neutral-400">Loading dashboard…</p>}>
      <Dashboard />
    </Suspense>
  );
}

const D = (iso: string) => new Date(iso + "T00:00:00Z");
const ist = (d: Date) => d.toISOString().slice(0, 10);
const time = (d: Date) =>
  d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const monthName = (ym: string) =>
  new Date(ym + "-01T00:00:00Z").toLocaleString("en-IN", { month: "short", timeZone: "UTC" });

async function Dashboard() {
  await connection();
  const user = await requireUser();
  await refreshMemberStatuses();

  const today = istToday();
  const t = D(today);
  const monthStart = D(today.slice(0, 8) + "01");
  const firstMonth = (() => {
    const d = new Date(monthStart);
    d.setUTCMonth(d.getUTCMonth() - 5);
    return d;
  })();
  const in7 = D(addDaysIso(today, 7));

  const [
    checkinsToday, activeMembers, totalMembers,
    payToday, refToday, payMonth, refMonth, expMonth,
    payments6, refunds6, expenses6, att14,
    openMemberships, equipmentAlerts, recentPayments, reminders,
  ] = await Promise.all([
    prisma.attendance.findMany({
      where: { attendanceDate: t, voidedAt: null },
      include: { member: { select: { memberCode: true, fullName: true } } },
      orderBy: { checkInAt: "desc" },
    }),
    prisma.member.count({ where: { deletedAt: null, status: "ACTIVE" } }),
    prisma.member.count({ where: { deletedAt: null } }),
    prisma.payment.aggregate({ where: { status: "VALID", paymentDate: t }, _sum: { amountPaise: true } }),
    prisma.refund.aggregate({ where: { refundDate: t }, _sum: { amountPaise: true } }),
    prisma.payment.aggregate({ where: { status: "VALID", paymentDate: { gte: monthStart, lte: t } }, _sum: { amountPaise: true } }),
    prisma.refund.aggregate({ where: { refundDate: { gte: monthStart, lte: t } }, _sum: { amountPaise: true } }),
    prisma.expense.aggregate({ where: { voidedAt: null, spentOn: { gte: monthStart, lte: t } }, _sum: { amountPaise: true } }),
    prisma.payment.findMany({ where: { status: "VALID", paymentDate: { gte: firstMonth, lte: t } }, select: { paymentDate: true, amountPaise: true } }),
    prisma.refund.findMany({ where: { refundDate: { gte: firstMonth, lte: t } }, select: { refundDate: true, amountPaise: true } }),
    prisma.expense.findMany({ where: { voidedAt: null, spentOn: { gte: firstMonth, lte: t } }, select: { spentOn: true, amountPaise: true } }),
    prisma.attendance.findMany({ where: { voidedAt: null, attendanceDate: { gte: D(addDaysIso(today, -13)), lte: t } }, select: { attendanceDate: true } }),
    prisma.membership.findMany({ where: { state: { in: ["ACTIVE", "FROZEN"] }, member: { deletedAt: null } }, include: MONEY_INCLUDE }),
    prisma.equipment.count({
      where: {
        deletedAt: null,
        condition: { not: "RETIRED" },
        OR: [{ condition: { in: ["NEEDS_SERVICE", "UNDER_REPAIR", "OUT_OF_ORDER"] } }, { nextServiceOn: { lte: in7 } }],
      },
    }),
    prisma.payment.findMany({
      where: { status: "VALID" },
      include: { member: { select: { memberCode: true, fullName: true } } },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    loadReminders(today),
  ]);

  const sum = (x: { _sum: { amountPaise: number | null } }) => x._sum.amountPaise ?? 0;
  const collectedToday = sum(payToday) - sum(refToday);
  const collectedMonth = sum(payMonth) - sum(refMonth);
  const spentMonth = sum(expMonth);
  const profit = collectedMonth - spentMonth;
  const insideNow = checkinsToday.filter((a) => !a.checkOutAt).length;
  const pendingDues = openMemberships.reduce((s, m) => s + membershipMoney(m).balance, 0);

  // Last 6 months: collection vs expenses
  const months: string[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(firstMonth);
    d.setUTCMonth(d.getUTCMonth() + i);
    months.push(ist(d).slice(0, 7));
  }
  const inc = new Map(months.map((m) => [m, 0]));
  const exp = new Map(months.map((m) => [m, 0]));
  for (const p of payments6) { const k = ist(p.paymentDate).slice(0, 7); inc.set(k, (inc.get(k) ?? 0) + p.amountPaise); }
  for (const r of refunds6) { const k = ist(r.refundDate).slice(0, 7); inc.set(k, (inc.get(k) ?? 0) - r.amountPaise); }
  for (const e of expenses6) { const k = ist(e.spentOn).slice(0, 7); exp.set(k, (exp.get(k) ?? 0) + e.amountPaise); }
  const moneyMax = Math.max(1, ...months.map((m) => Math.max(inc.get(m) ?? 0, exp.get(m) ?? 0)));

  // Last 14 days: check-ins
  const days: string[] = [];
  for (let i = 13; i >= 0; i--) days.push(addDaysIso(today, -i));
  const perDay = new Map(days.map((d) => [d, 0]));
  for (const a of att14) { const k = ist(a.attendanceDate); perDay.set(k, (perDay.get(k) ?? 0) + 1); }
  const dayMax = Math.max(1, ...perDay.values());

  const attention = [
    { label: "Expiring in 7 days", value: String(reminders.EXPIRING.length), href: "/reminders?tab=EXPIRING", hot: reminders.EXPIRING.length > 0 },
    { label: "Pending dues", value: formatRupees(pendingDues), href: "/reminders?tab=PAYMENT_DUE", hot: pendingDues > 0 },
    { label: "Enquiry follow-ups due", value: String(reminders.ENQUIRY_FOLLOWUP.length), href: "/enquiries?tab=today", hot: reminders.ENQUIRY_FOLLOWUP.length > 0 },
    { label: "Expired (last 30 days)", value: String(reminders.EXPIRED.length), href: "/reminders?tab=EXPIRED", hot: reminders.EXPIRED.length > 0 },
    { label: "Not coming (7+ days)", value: String(reminders.ABSENT.length), href: "/reminders?tab=ABSENT", hot: reminders.ABSENT.length > 0 },
    { label: "Birthdays today", value: String(reminders.BIRTHDAY.length), href: "/reminders?tab=BIRTHDAY", hot: reminders.BIRTHDAY.length > 0 },
    { label: "Equipment alerts", value: String(equipmentAlerts), href: "/equipment?status=attention", hot: equipmentAlerts > 0 },
  ];

  const card = "rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-5";
  const h2 = "mb-4 text-sm font-extrabold uppercase tracking-wider text-[#FFC107]";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">
          Welcome, <span className="text-[#FFC107]">{user.name}</span>
        </h1>
        <p className="text-sm text-neutral-400">{formatDate(t)} · B Discipline | B Strong | B Fit</p>
      </div>

      {/* Today & this month */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Stat label="Check-ins today" value={String(checkinsToday.length)} sub={`${insideNow} inside now`} href="/attendance" />
        <Stat label="Active members" value={String(activeMembers)} sub={`of ${totalMembers} members`} href="/members" />
        <Stat label="Collected today" value={formatRupees(collectedToday)} sub="after refunds" href="/payments" tone="green" />
        <Stat label="Collected this month" value={formatRupees(collectedMonth)} sub="after refunds" href="/payments" tone="green" />
        <Stat label="Expenses this month" value={formatRupees(spentMonth)} sub="valid only" href="/expenses" tone="orange" />
        <Stat
          label="Profit this month" value={formatRupees(profit)} sub="collected − expenses" href="/expenses"
          tone={profit >= 0 ? "green" : "red"}
        />
      </div>

      {/* Needs attention */}
      <section className={card}>
        <h2 className={h2}>Needs attention</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {attention.map((a) => (
            <Link key={a.label} href={a.href} className="rounded-xl border border-neutral-800 bg-black/40 p-3 hover:border-[#FFC107]/60">
              <p className="text-xs text-neutral-400">{a.label}</p>
              <p className={`text-xl font-extrabold ${a.hot ? "text-orange-400" : "text-white"}`}>{a.value}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className={h2}>Check-ins · last 14 days</h2>
          <div className="flex h-40 items-end gap-1.5">
            {days.map((d) => {
              const n = perDay.get(d) ?? 0;
              return (
                <div key={d} className="flex flex-1 flex-col items-center gap-1" title={`${formatDate(D(d))}: ${n}`}>
                  <span className="text-[10px] text-neutral-400">{n || ""}</span>
                  <div className={`w-full rounded-t ${d === today ? "bg-[#FFC107]" : "bg-[#FFC107]/50"}`} style={{ height: `${(n / dayMax) * 100}%`, minHeight: n ? 4 : 1 }} />
                  <span className="text-[10px] text-neutral-500">{d.slice(8, 10)}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className={card}>
          <h2 className={h2}>Collection vs expenses · 6 months</h2>
          <div className="flex h-40 items-end gap-3">
            {months.map((m) => {
              const i = Math.max(0, inc.get(m) ?? 0);
              const e = exp.get(m) ?? 0;
              return (
                <div key={m} className="flex flex-1 flex-col items-center gap-1" title={`${monthName(m)}: in ${formatRupees(i)}, out ${formatRupees(e)}`}>
                  <div className="flex h-full w-full items-end justify-center gap-1">
                    <div className="w-1/2 rounded-t bg-green-500/80" style={{ height: `${(i / moneyMax) * 100}%`, minHeight: i ? 4 : 1 }} />
                    <div className="w-1/2 rounded-t bg-orange-500/80" style={{ height: `${(e / moneyMax) * 100}%`, minHeight: e ? 4 : 1 }} />
                  </div>
                  <span className="text-[10px] text-neutral-500">{monthName(m)}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-3 flex gap-4 text-xs text-neutral-400">
            <span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-green-500" />Collected</span>
            <span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-orange-500" />Expenses</span>
          </p>
        </section>
      </div>

      {/* Lists */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#FFC107]">Today&apos;s check-ins</h2>
            <Link href="/attendance" className="text-xs text-neutral-400 hover:text-[#FFC107]">Open attendance →</Link>
          </div>
          {checkinsToday.length === 0 ? (
            <p className="text-sm text-neutral-400">No check-ins yet today.</p>
          ) : (
            <ul className="divide-y divide-neutral-800">
              {checkinsToday.slice(0, 8).map((a) => (
                <li key={a.id} className="flex justify-between py-2 text-sm">
                  <Link href={`/members/${a.member.memberCode}`} className="text-white hover:text-[#FFC107]">
                    <span className="font-mono text-xs text-[#FFC107]">{a.member.memberCode}</span> {a.member.fullName}
                  </Link>
                  <span className="text-neutral-400">
                    {time(a.checkInAt)} {a.checkOutAt ? `→ ${time(a.checkOutAt)}` : <span className="text-green-300">· inside</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#FFC107]">Latest payments</h2>
            <Link href="/payments" className="text-xs text-neutral-400 hover:text-[#FFC107]">All payments →</Link>
          </div>
          {recentPayments.length === 0 ? (
            <p className="text-sm text-neutral-400">No payments yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-800">
              {recentPayments.map((p) => (
                <li key={p.id} className="flex justify-between py-2 text-sm">
                  <span>
                    <Link href={`/receipts/${p.receiptNumber}`} className="font-mono text-xs text-[#FFC107] hover:underline">{p.receiptNumber}</Link>{" "}
                    <Link href={`/members/${p.member.memberCode}`} className="text-white hover:text-[#FFC107]">{p.member.fullName}</Link>
                    <span className="ml-2 text-xs text-neutral-500">{formatDate(p.paymentDate)}</span>
                  </span>
                  <span className="font-semibold text-green-300">{formatRupees(p.amountPaise)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({
  label, value, sub, href, tone,
}: { label: string; value: string; sub: string; href: string; tone?: "green" | "orange" | "red" }) {
  const color = tone === "green" ? "text-green-300" : tone === "orange" ? "text-orange-400" : tone === "red" ? "text-red-400" : "text-white";
  return (
    <Link href={href} className="rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-4 hover:border-[#FFC107]/60">
      <p className="text-xs text-neutral-400">{label}</p>
      <p className={`text-2xl font-extrabold ${color}`}>{value}</p>
      <p className="text-xs text-neutral-500">{sub}</p>
    </Link>
  );
}