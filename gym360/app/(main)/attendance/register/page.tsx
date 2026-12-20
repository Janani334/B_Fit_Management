import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/members";
import { istToday } from "@/lib/expenses";
import { LeaveCell } from "./leave-cell";

export const metadata = { title: "Attendance register · GYM360" };

type Props = PageProps<"/attendance/register">;

const D = (iso: string) => new Date(iso + "T00:00:00Z");
const iso = (d: Date) => d.toISOString().slice(0, 10);

function shiftMonth(month: string, by: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

export default function RegisterPage(props: Props) {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#FFC107]">Attendance register</h1>
          <p className="text-sm text-neutral-400">Click a red ✗ to add or change the leave reason.</p>
        </div>
        <Link href="/attendance" className="rounded-lg border border-neutral-600 px-4 py-2 text-sm font-semibold text-neutral-200 hover:border-[#FFC107]">
          ← Attendance
        </Link>
      </div>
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
  const today = istToday();
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : today.slice(0, 7);
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const [y, m] = month.split("-").map(Number);
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const days = Array.from({ length: daysIn }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  const first = D(days[0]);
  const last = D(days[daysIn - 1]);

  const members = await prisma.member.findMany({
    where: {
      deletedAt: null,
      AND: [
        {
          OR: [
            { memberships: { some: { state: { not: "CANCELLED" }, startDate: { lte: last }, endDate: { gte: first } } } },
            { attendance: { some: { voidedAt: null, attendanceDate: { gte: first, lte: last } } } },
          ],
        },
        q
          ? { OR: [{ fullName: { contains: q, mode: "insensitive" as const } }, { memberCode: { contains: q.toUpperCase() } }] }
          : {},
      ],
    },
    select: {
      id: true, memberCode: true, fullName: true,
      memberships: {
        where: { state: { not: "CANCELLED" }, startDate: { lte: last }, endDate: { gte: first } },
        select: { startDate: true, endDate: true, freezes: { select: { startDate: true, endDate: true } } },
      },
      attendance: {
        where: { voidedAt: null, attendanceDate: { gte: first, lte: last } },
        select: { attendanceDate: true },
      },
    },
    orderBy: { memberCode: "asc" },
  });

  const leaves = await prisma.memberLeave.findMany({
    where: { memberId: { in: members.map((mm) => mm.id) }, leaveDate: { gte: first, lte: last } },
  });
  const reasonOf = new Map(leaves.map((l) => [`${l.memberId}:${iso(l.leaveDate)}`, l.reason]));

  type Cell = "P" | "A" | "F" | "N" | "T" | "";

  const rows = members.map((mem) => {
    const present = new Set(mem.attendance.map((a) => iso(a.attendanceDate)));
    const ranges = mem.memberships.map((ms) => ({
      s: iso(ms.startDate),
      e: iso(ms.endDate),
      freezes: ms.freezes.map((f) => ({ s: iso(f.startDate), e: f.endDate ? iso(f.endDate) : "9999-12-31" })),
    }));

    const cells: Cell[] = days.map((day) => {
      if (day > today) return "";
      if (present.has(day)) return "P";
      const r = ranges.find((x) => x.s <= day && day <= x.e);
      if (!r) return "N";
      if (r.freezes.some((f) => f.s <= day && day <= f.e)) return "F";
      return day === today ? "T" : "A";
    });

    const reasons = new Map<string, { label: string; n: number }>();
    days.forEach((day, i) => {
      if (cells[i] !== "A") return;
      const label = reasonOf.get(`${mem.id}:${day}`) ?? "No reason";
      const k = label.toLowerCase();
      const cur = reasons.get(k);
      reasons.set(k, { label: cur?.label ?? label, n: (cur?.n ?? 0) + 1 });
    });

    return {
      mem, cells,
      presentCount: cells.filter((c) => c === "P").length,
      absentCount: cells.filter((c) => c === "A").length,
      reasons: [...reasons.values()].sort((a, b) => b.n - a.n),
    };
  });

  const monthLabel = D(days[0]).toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href={`/attendance/register?month=${shiftMonth(month, -1)}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className="rounded-lg border border-neutral-700 px-3 py-2 text-sm text-neutral-200 hover:border-[#FFC107]">◀</Link>
        <span className="min-w-[140px] text-center font-bold text-white">{monthLabel}</span>
        <Link href={`/attendance/register?month=${shiftMonth(month, 1)}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className="rounded-lg border border-neutral-700 px-3 py-2 text-sm text-neutral-200 hover:border-[#FFC107]">▶</Link>

        <Form key={month + q} action="/attendance/register" className="ml-auto flex flex-wrap gap-2">
          <input type="month" name="month" defaultValue={month} className="rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white" />
          <input name="q" defaultValue={q} placeholder="Search member" className="rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white placeholder-neutral-500" />
          <button type="submit" className="rounded-lg bg-[#FFC107] px-4 text-sm font-bold text-black">Show</button>
        </Form>
      </div>

      <div className="mb-3 flex flex-wrap gap-4 text-xs text-neutral-400">
        <span><span className="mr-1 inline-flex h-4 w-4 items-center justify-center rounded bg-green-500 text-[10px] font-bold text-black">✓</span>Present</span>
        <span><span className="mr-1 inline-flex h-4 w-4 items-center justify-center rounded bg-red-500 text-[10px] font-bold text-white">✗</span>Absent, reason added</span>
        <span><span className="mr-1 inline-flex h-4 w-4 items-center justify-center rounded bg-red-500/20 text-[10px] font-bold text-red-400">✗</span>Absent, no reason yet</span>
        <span><span className="mr-1 text-neutral-600">–</span>No membership / frozen</span>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
          No members with a membership in {monthLabel}.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
          <table className="text-center text-xs">
            <thead className="bg-[#111111] text-neutral-400">
              <tr>
                <th className="sticky left-0 z-10 min-w-[180px] bg-[#111111] px-3 py-2 text-left">Member</th>
                {days.map((day) => {
                  const dow = D(day).getUTCDay();
                  return (
                    <th key={day} className={`min-w-[30px] px-0.5 py-2 ${dow === 0 ? "text-red-300" : ""} ${day === today ? "bg-[#FFC107]/20 text-[#FFC107]" : ""}`}>
                      <div className="font-bold">{Number(day.slice(8))}</div>
                      <div className="text-[9px]">{"SMTWTFS"[dow]}</div>
                    </th>
                  );
                })}
                <th className="min-w-[60px] px-2 py-2 text-green-300">✓ Present</th>
                <th className="min-w-[60px] px-2 py-2 text-red-300">✗ Absent</th>
                <th className="min-w-[220px] px-3 py-2 text-left">Leave reasons</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {rows.map(({ mem, cells, presentCount, absentCount, reasons }) => (
                <tr key={mem.id} className="hover:bg-white/5">
                  <td className="sticky left-0 z-10 bg-[#0A0A0A] px-3 py-2 text-left">
                    <Link href={`/members/${mem.memberCode}`} className="hover:text-[#FFC107]">
                      <span className="font-mono text-[10px] text-[#FFC107]">{mem.memberCode}</span>{" "}
                      <span className="text-sm text-white">{mem.fullName}</span>
                    </Link>
                  </td>
                  {cells.map((c, i) => {
                    const day = days[i];
                    return (
                      <td key={day} className={`px-0.5 py-1.5 ${day === today ? "bg-[#FFC107]/5" : ""}`}>
                        {c === "P" && (
                          <span title="Present" className="mx-auto flex h-6 w-6 items-center justify-center rounded bg-green-500 text-xs font-bold text-black">✓</span>
                        )}
                        {c === "A" && (
                          <LeaveCell
                            memberId={mem.id} memberName={mem.fullName} date={day}
                            dateLabel={formatDate(D(day))} reason={reasonOf.get(`${mem.id}:${day}`) ?? null}
                          />
                        )}
                        {c === "F" && <span title="Membership frozen" className="text-neutral-600">–</span>}
                        {c === "N" && <span title="No membership" className="text-neutral-700">–</span>}
                        {c === "T" && <span title="Today – not checked in yet" className="text-neutral-500">·</span>}
                      </td>
                    );
                  })}
                  <td className="px-2 py-2 text-sm font-bold text-green-300">{presentCount}</td>
                  <td className="px-2 py-2 text-sm font-bold text-red-300">{absentCount}</td>
                  <td className="px-3 py-2 text-left">
                    <div className="flex flex-wrap gap-1">
                      {reasons.length === 0 ? (
                        <span className="text-neutral-600">—</span>
                      ) : (
                        reasons.map((r) => (
                          <span key={r.label} className={`rounded px-1.5 py-0.5 ${r.label === "No reason" ? "bg-neutral-800 text-neutral-400" : "bg-red-500/15 text-red-200"}`}>
                            {r.label} ×{r.n}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}