import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { connection } from "next/server";
import { randomUUID } from "node:crypto";
import { LogIn, LogOut, Search } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { searchMembers } from "@/lib/member-search";
import { CATEGORY_LABEL, formatDate, isValidIsoDate, todayInIndia } from "@/lib/members";
import { STATUS_BADGE, formatTime, stayLabel, type CheckInStatus } from "@/lib/attendance";
import { ConfirmAction } from "@/components/confirm-action";
import { checkInAction, checkOutAction, voidAttendanceAction } from "./actions";

export const metadata = { title: "Attendance · GYM360" };

type Props = PageProps<"/attendance">;

function str(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

function badge(status: string) {
  const key = (["ACTIVE", "EXPIRED", "FROZEN", "NONE"].includes(status) ? status : "NONE") as CheckInStatus;
  return STATUS_BADGE[key];
}

export default function AttendancePage(props: Props) {
  return (
    <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-[#FFC107]">Attendance</h1>
        <div className="flex gap-2">
          <Link
            href="/attendance/register"
            className="rounded-lg bg-[#FFC107] px-4 py-2 text-sm font-bold text-black"
          >
            Register
          </Link>
          <Link
            href="/attendance/history"
            className="rounded-lg border border-[#FFC107]/60 px-5 py-2.5 text-sm font-bold text-[#FFC107] hover:bg-[#FFC107] hover:text-black"
          >
            History
          </Link>
          <Link
            href="/gym-qr"
            style={{ background: "linear-gradient(90deg, #FFC107, #FF8C00)" }}
            className="rounded-lg px-5 py-2.5 text-sm font-extrabold uppercase tracking-wider text-black hover:brightness-110"
          >
            Gym QR poster
          </Link>
        </div>
      </div>
        
      <Suspense fallback={<p className="text-neutral-400">Loading attendance…</p>}>
        <AttendanceContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function AttendanceContent({ searchParams }: { searchParams: Props["searchParams"] }) {
  await requireUser();
  await connection();
  const sp = await searchParams;

  const today = todayInIndia();
  const requested = str(sp.date);
  const day = isValidIsoDate(requested) && requested <= today ? requested : today;
  const isToday = day === today;
  const q = str(sp.q).trim();

  const [records, results] = await Promise.all([
    prisma.attendance.findMany({
      where: { attendanceDate: new Date(`${day}T00:00:00Z`) },
      include: { member: { select: { id: true, memberCode: true, fullName: true } } },
      orderBy: { checkInAt: "desc" },
    }),
    q && isToday ? searchMembers({ q }).then((r) => r.members.slice(0, 10)) : Promise.resolve([]),
  ]);

  const valid = records.filter((r) => !r.voidedAt);
  const inside = valid.filter((r) => !r.checkOutAt);
  const openByMember = new Map(inside.map((r) => [r.memberId, r]));
  const now = new Date();

  const warn = str(sp.warn);
  const warnText: Record<string, string> = {
    EXPIRED: "Their membership has EXPIRED. Please ask them to renew.",
    FROZEN: "Their membership is FROZEN. Resume it if they are back.",
    NONE: "They have NO membership. Please add one.",
  };

  return (
    <>
      {/* Messages */}
      {str(sp.in) && (
        <p className="mb-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">
          ✔ {str(sp.in)} checked in.
        </p>
      )}
      {warn && warnText[warn] && (
        <p className="mb-3 rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-300">
          ⚠ {warnText[warn]}
        </p>
      )}
      {str(sp.out) && (
        <p className="mb-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">
          ✔ {str(sp.out)} checked out.
        </p>
      )}
      {str(sp.voided) && (
        <p className="mb-3 rounded-lg border border-neutral-600 bg-white/5 px-4 py-2 text-sm text-neutral-300">
          Entry voided. It is kept in the records but no longer counted.
        </p>
      )}
      {str(sp.error) && (
        <p className="mb-3 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {str(sp.error)}
        </p>
      )}

      {/* Stats */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#FFC107]/30 bg-[#111111] p-4">
          <p className="text-xs uppercase tracking-wider text-neutral-500">{isToday ? "Visits today" : "Visits"}</p>
          <p className="text-3xl font-extrabold text-[#FFC107]">{valid.length}</p>
        </div>
        <div className="rounded-xl border border-neutral-800 bg-[#111111] p-4">
          <p className="text-xs uppercase tracking-wider text-neutral-500">Inside now</p>
          <p className="text-3xl font-extrabold text-emerald-300">{isToday ? inside.length : "—"}</p>
        </div>
        <div className="col-span-2 rounded-xl border border-neutral-800 bg-[#111111] p-4 sm:col-span-1">
          <p className="mb-1 text-xs uppercase tracking-wider text-neutral-500">Day</p>
          <Form action="/attendance" className="flex gap-2">
            <input
              type="date" name="date" defaultValue={day} max={today}
              className="flex-1 rounded-lg border border-neutral-700 bg-black/60 px-2 py-1.5 text-sm text-white"
            />
            <button type="submit" className="rounded-lg bg-[#FFC107] px-3 text-sm font-bold text-black">Go</button>
          </Form>
          {!isToday && (
            <Link href="/attendance" className="mt-1 inline-block text-xs text-[#FFC107] hover:underline">Back to today</Link>
          )}
        </div>
      </div>

      {/* Check-in search (today only) */}
      {isToday && (
        <section className="mb-6 rounded-xl border border-[#FFC107]/20 bg-[#111111] p-4">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#FFC107]">Check in a member</h2>
          <Form key={q} action="/attendance" className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                name="q" defaultValue={q} autoFocus autoComplete="off"
                placeholder="Name, mobile number or GYM ID"
                className="w-full rounded-lg border border-neutral-700 bg-black/60 py-3 pl-9 pr-3 text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]"
              />
            </div>
            <button type="submit" className="rounded-lg bg-[#FFC107] px-5 font-bold text-black hover:brightness-110">Find</button>
          </Form>

          {q && results.length === 0 && <p className="mt-3 text-sm text-neutral-500">No members found.</p>}

          {results.length > 0 && (
            <ul className="mt-3 divide-y divide-neutral-800">
              {results.map((m) => {
                const open = openByMember.get(m.id);
                return (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="font-semibold text-white">
                        <span className="font-mono text-sm text-[#FFC107]">{m.memberCode}</span> {m.fullName}
                      </p>
                      <p className="text-xs text-neutral-500">{CATEGORY_LABEL[m.category]}</p>
                    </div>
                    {open ? (
                      <span className="rounded-lg bg-emerald-500/15 px-3 py-2 text-sm font-semibold text-emerald-300">
                        Inside since {formatTime(open.checkInAt)}
                      </span>
                    ) : (
                      <form action={checkInAction.bind(null, m.id, randomUUID())}>
                        <button
                          type="submit"
                          style={{ background: "linear-gradient(90deg, #FFC107, #FF8C00)" }}
                          className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-extrabold uppercase text-black hover:brightness-110"
                        >
                          <LogIn className="h-4 w-4" /> Check in
                        </button>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Day's attendance list */}
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-neutral-400">
        {isToday ? "Today" : formatDate(new Date(`${day}T00:00:00Z`))} · {valid.length} visit{valid.length === 1 ? "" : "s"}
      </h2>
      {records.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
          No check-ins {isToday ? "yet today" : "on this day"}.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-[#111111] text-xs uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">In</th>
                <th className="px-4 py-3">Out</th>
                <th className="px-4 py-3">Time spent</th>
                <th className="px-4 py-3">Membership</th>
                <th className="px-4 py-3">Via</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {records.map((r) => {
                const voided = Boolean(r.voidedAt);
                const b = badge(r.membershipStatus);
                return (
                  <tr key={r.id} className={voided ? "opacity-40" : "hover:bg-white/5"}>
                    <td className="px-4 py-3">
                      <Link href={`/members/${r.member.memberCode}`} className="hover:text-[#FFC107]">
                        <span className="font-mono text-xs text-[#FFC107]">{r.member.memberCode}</span>{" "}
                        <span className={`font-medium ${voided ? "line-through" : "text-white"}`}>{r.member.fullName}</span>
                      </Link>
                      {voided && <span className="block text-xs text-red-300">Voided: {r.voidReason}</span>}
                    </td>
                    <td className="px-4 py-3 text-neutral-200">{formatTime(r.checkInAt)}</td>
                    <td className="px-4 py-3 text-neutral-200">
                      {r.checkOutAt ? formatTime(r.checkOutAt) : <span className="text-emerald-300">Inside</span>}
                    </td>
                    <td className="px-4 py-3 text-neutral-400">
                      {stayLabel(r.checkInAt, r.checkOutAt ?? now)}
                      {!r.checkOutAt && !voided && isToday ? " so far" : ""}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded px-2 py-0.5 text-xs font-semibold ${b.style}`}>{b.label}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-500">
                      {r.method === "MEMBER_PHONE" ? "Member phone" : r.method === "QR" ? "QR scan" : "Manual"}
                    </td>
                    <td className="px-4 py-3">
                      {!voided && (
                        <div className="flex justify-end gap-2">
                          {!r.checkOutAt && (
                            <form action={checkOutAction.bind(null, r.id)}>
                              <button
                                type="submit"
                                className="inline-flex items-center gap-1 rounded border border-neutral-600 px-3 py-1.5 text-xs font-semibold text-neutral-200 hover:border-[#FFC107] hover:text-[#FFC107]"
                              >
                                <LogOut className="h-3.5 w-3.5" /> Check out
                              </button>
                            </form>
                          )}
                          <ConfirmAction
                            action={voidAttendanceAction.bind(null, r.id)}
                            triggerLabel="Void"
                            title={`Void ${r.member.fullName}'s check-in at ${formatTime(r.checkInAt)}?`}
                            message="Use this if the check-in was a mistake. It stays in the records but is no longer counted."
                            confirmLabel="Yes, void it"
                            askReason
                            danger
                            small
                          />
                        </div>
                      )}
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