import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate, isValidIsoDate, todayInIndia } from "@/lib/members";
import { addDays } from "@/lib/memberships";
import { STATUS_BADGE, formatTime, stayLabel, type CheckInStatus } from "@/lib/attendance";

export const metadata = { title: "Attendance history · GYM360" };

type Props = PageProps<"/attendance/history">;

const VIA_LABEL: Record<string, string> = { MANUAL: "Manual", QR: "QR card", MEMBER_PHONE: "Member phone" };

function str(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

function showIso(iso: string) {
  return formatDate(new Date(`${iso}T00:00:00Z`));
}

export default function AttendanceHistoryPage(props: Props) {
  return (
    <div>
      <Link href="/attendance" className="mb-4 inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
        <ArrowLeft className="h-4 w-4" /> Back to today
      </Link>
      <h1 className="mb-4 text-2xl font-extrabold text-[#FFC107]">Attendance history</h1>
      <Suspense fallback={<p className="text-neutral-400">Loading history…</p>}>
        <History searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function History({ searchParams }: { searchParams: Props["searchParams"] }) {
  await requireUser();
  const sp = await searchParams;
  const today = todayInIndia();

  let from = str(sp.from);
  let to = str(sp.to);
  if (!isValidIsoDate(from)) from = addDays(today, -6);
  if (!isValidIsoDate(to) || to > today) to = today;
  if (from > to) from = to;
  const q = str(sp.q).trim();

  const records = await prisma.attendance.findMany({
    where: {
      voidedAt: null,
      attendanceDate: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) },
      ...(q
        ? {
            member: {
              OR: [
                { fullName: { contains: q, mode: "insensitive" as const } },
                { memberCode: { contains: q.toUpperCase() } },
              ],
            },
          }
        : {}),
    },
    include: { member: { select: { memberCode: true, fullName: true } } },
    orderBy: [{ attendanceDate: "desc" }, { checkInAt: "desc" }],
    take: 2000,
  });

  // Group by day
  const byDay = new Map<string, typeof records>();
  for (const r of records) {
    const day = r.attendanceDate.toISOString().slice(0, 10);
    byDay.set(day, [...(byDay.get(day) ?? []), r]);
  }
  const uniqueMembers = new Set(records.map((r) => r.memberId)).size;

  const quick = [
    { label: "Yesterday", from: addDays(today, -1), to: addDays(today, -1) },
    { label: "Last 7 days", from: addDays(today, -6), to: today },
    { label: "This month", from: `${today.slice(0, 8)}01`, to: today },
  ];
  const qParam = q ? `&q=${encodeURIComponent(q)}` : "";

  return (
    <>
      {/* Quick ranges */}
      <div className="mb-3 flex flex-wrap gap-2">
        {quick.map((r) => {
          const active = r.from === from && r.to === to;
          return (
            <Link
              key={r.label}
              href={`/attendance/history?from=${r.from}&to=${r.to}${qParam}`}
              className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${
                active ? "border-[#FFC107] bg-[#FFC107] text-black" : "border-neutral-700 text-neutral-300 hover:border-[#FFC107] hover:text-[#FFC107]"
              }`}
            >
              {r.label}
            </Link>
          );
        })}
      </div>

      {/* Filters */}
      <Form key={`${from}|${to}|${q}`} action="/attendance/history"
        className="mb-6 flex flex-wrap items-end gap-2 rounded-xl border border-[#FFC107]/15 bg-[#111111] p-3">
        <label className="text-xs text-neutral-400">
          From
          <input type="date" name="from" defaultValue={from} max={today}
            className="mt-1 block rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white" />
        </label>
        <label className="text-xs text-neutral-400">
          To
          <input type="date" name="to" defaultValue={to} max={today}
            className="mt-1 block rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white" />
        </label>
        <label className="min-w-[200px] flex-1 text-xs text-neutral-400">
          Member (optional)
          <input name="q" defaultValue={q} placeholder="Name or GYM ID"
            className="mt-1 block w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white placeholder-neutral-500" />
        </label>
        <button type="submit" className="rounded-lg bg-[#FFC107] px-5 py-2 text-sm font-bold text-black hover:brightness-110">
          Show
        </button>
      </Form>

      {/* Summary */}
      <p className="mb-2 text-sm text-neutral-400">
        {from === to ? showIso(from) : `${showIso(from)} – ${showIso(to)}`}
        {q ? ` · "${q}"` : ""}
      </p>
      <div className="mb-6 grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#FFC107]/30 bg-[#111111] p-4">
          <p className="text-xs uppercase tracking-wider text-neutral-500">Total visits</p>
          <p className="text-3xl font-extrabold text-[#FFC107]">{records.length}</p>
        </div>
        <div className="rounded-xl border border-neutral-800 bg-[#111111] p-4">
          <p className="text-xs uppercase tracking-wider text-neutral-500">Different members</p>
          <p className="text-3xl font-extrabold text-white">{uniqueMembers}</p>
        </div>
        <div className="rounded-xl border border-neutral-800 bg-[#111111] p-4">
          <p className="text-xs uppercase tracking-wider text-neutral-500">Days with visits</p>
          <p className="text-3xl font-extrabold text-white">{byDay.size}</p>
        </div>
      </div>

      {/* Day by day */}
      {records.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
          No visits in this period.
        </div>
      ) : (
        <div className="space-y-5">
          {[...byDay.entries()].map(([day, rows]) => (
            <section key={day} className="overflow-hidden rounded-xl border border-[#FFC107]/15">
              <div className="flex items-center justify-between bg-[#111111] px-4 py-2">
                <h2 className="font-bold text-white">{showIso(day)}</h2>
                <span className="text-sm text-[#FFC107]">{rows.length} visit{rows.length === 1 ? "" : "s"}</span>
              </div>
              <ul className="divide-y divide-neutral-800 text-sm">
                {rows.map((r) => {
                  const key = (["ACTIVE", "EXPIRED", "FROZEN", "NONE"].includes(r.membershipStatus)
                    ? r.membershipStatus
                    : "NONE") as CheckInStatus;
                  const b = STATUS_BADGE[key];
                  return (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 hover:bg-white/5">
                      <Link href={`/members/${r.member.memberCode}`} className="hover:text-[#FFC107]">
                        <span className="font-mono text-xs text-[#FFC107]">{r.member.memberCode}</span>{" "}
                        <span className="font-medium text-white">{r.member.fullName}</span>
                      </Link>
                      <span className="flex flex-wrap items-center gap-3 text-neutral-400">
                        <span>
                          {formatTime(r.checkInAt)} → {r.checkOutAt ? formatTime(r.checkOutAt) : "—"}
                          {r.checkOutAt ? ` · ${stayLabel(r.checkInAt, r.checkOutAt)}` : ""}
                        </span>
                        <span className="text-xs">{VIA_LABEL[r.method] ?? r.method}</span>
                        <span className={`rounded px-2 py-0.5 text-xs font-semibold ${b.style}`}>{b.label}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}