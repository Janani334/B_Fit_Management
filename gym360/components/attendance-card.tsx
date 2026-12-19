import { prisma } from "@/lib/prisma";
import { formatDate, todayInIndia } from "@/lib/members";
import { addDays } from "@/lib/memberships";
import { formatTime, stayLabel } from "@/lib/attendance";

const VIA_LABEL: Record<string, string> = {
  MANUAL: "Manual",
  QR: "QR card",
  MEMBER_PHONE: "Member phone",
};

export async function AttendanceCard({ memberId }: { memberId: string }) {
  const today = todayInIndia();
  const monthStart = `${today.slice(0, 8)}01`;
  const from30 = addDays(today, -29);

  const [recent, monthCount, total, last30] = await Promise.all([
    prisma.attendance.findMany({
      where: { memberId, voidedAt: null },
      orderBy: { checkInAt: "desc" },
      take: 10,
    }),
    prisma.attendance.count({
      where: { memberId, voidedAt: null, attendanceDate: { gte: new Date(`${monthStart}T00:00:00Z`) } },
    }),
    prisma.attendance.count({ where: { memberId, voidedAt: null } }),
    prisma.attendance.findMany({
      where: { memberId, voidedAt: null, attendanceDate: { gte: new Date(`${from30}T00:00:00Z`) } },
      select: { attendanceDate: true },
    }),
  ]);

  const visitedDays = new Set(last30.map((a) => a.attendanceDate.toISOString().slice(0, 10)));
  const days = Array.from({ length: 30 }, (_, i) => addDays(from30, i));

  return (
    <section className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5">
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#FFC107]">Attendance</h2>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-black/40 p-3">
          <p className="text-xs text-neutral-500">This month</p>
          <p className="text-lg font-bold text-[#FFC107]">{monthCount}</p>
        </div>
        <div className="rounded-lg bg-black/40 p-3">
          <p className="text-xs text-neutral-500">Last 30 days</p>
          <p className="text-lg font-bold text-white">{visitedDays.size} days</p>
        </div>
        <div className="rounded-lg bg-black/40 p-3">
          <p className="text-xs text-neutral-500">Total visits</p>
          <p className="text-lg font-bold text-white">{total}</p>
        </div>
      </div>

      {/* 30-day strip: gold = came that day */}
      <div className="mt-4">
        <p className="mb-1 text-xs text-neutral-500">Last 30 days</p>
        <div className="grid grid-cols-15 gap-1" style={{ gridTemplateColumns: "repeat(15, minmax(0, 1fr))" }}>
          {days.map((d) => (
            <span
              key={d}
              title={formatDate(new Date(`${d}T00:00:00Z`))}
              className={`aspect-square rounded-sm ${
                visitedDays.has(d) ? "bg-[#FFC107]" : "bg-neutral-800"
              } ${d === today ? "ring-1 ring-white/60" : ""}`}
            />
          ))}
        </div>
      </div>

      {recent.length === 0 ? (
        <p className="mt-4 text-sm text-neutral-500">No visits yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-neutral-800 text-sm">
          {recent.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-neutral-200">
                {formatDate(a.attendanceDate)}{" "}
                <span className="text-neutral-400">
                  · {formatTime(a.checkInAt)} → {a.checkOutAt ? formatTime(a.checkOutAt) : <span className="text-emerald-300">inside</span>}
                </span>
              </span>
              <span className="text-xs text-neutral-500">
                {a.checkOutAt ? stayLabel(a.checkInAt, a.checkOutAt) : ""} · {VIA_LABEL[a.method] ?? a.method}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}