import { Suspense } from "react";
import Image from "next/image";
import { connection } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { BRAND } from "@/lib/brand";
import { CATEGORY_LABEL, todayInIndia } from "@/lib/members";
import { formatTime } from "@/lib/attendance";
import { deviceMobile } from "@/lib/member-device";
import { checkinHours, isValidGymKey } from "@/lib/checkin";
import { formatClock } from "@/lib/settings";
import { firstTimeAction, forgetDeviceAction, selfCheckAction } from "./actions";
import { FirstTimeForm } from "./first-time-form";

export const metadata = { title: `Check in · ${BRAND.gymName}` };

type Props = PageProps<"/checkin">;

function str(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

export default function CheckinPage(props: Props) {
  return (
    <main className="min-h-screen bg-[#0A0A0A] px-4 py-6 text-white">
      <div className="mx-auto max-w-md">
        <div className="mb-5 flex justify-center">
          <Image src={BRAND.images.logoWide} alt={BRAND.gymName} width={220} height={88} priority className="h-20 w-auto" />
        </div>
        <Suspense fallback={<p className="text-center text-neutral-400">Loading…</p>}>
          <Content searchParams={props.searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

const WARN: Record<string, string> = {
  EXPIRED: "Your membership has EXPIRED. Please renew at the front desk.",
  FROZEN: "Your membership is FROZEN. Please meet the front desk.",
  NONE: "No active membership found. Please meet the front desk.",
};

const ERRORS: Record<string, string> = {
  old: "This QR code is not valid any more. Scan the poster at the gym.",
  closed: "Check-in is closed right now.",
  notyours: "This member is not linked to this phone.",
  save: "Could not save. Check your internet and try again.",
};

async function Content({ searchParams }: { searchParams: Props["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const key = str(sp.k);

  if (!(await isValidGymKey(key))) {
    return (
      <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-center">
        <p className="text-xl font-bold text-red-300">QR code not valid</p>
        <p className="mt-2 text-neutral-300">Please scan the check-in poster at the gym entrance.</p>
      </div>
    );
  }

  const { open, hours } = await checkinHours();
  const mobile = await deviceMobile();
  const done = str(sp.done);
  const who = str(sp.who);
  const at = str(sp.at);
  const warn = str(sp.warn);
  const error = str(sp.error);

  // Members on this phone's verified number, and who is inside today
  const members = mobile
    ? await prisma.member.findMany({
        where: { deletedAt: null, contact: { primaryMobile: mobile } },
        select: { id: true, fullName: true, memberCode: true, category: true },
        orderBy: { createdAt: "asc" },
      })
    : [];
  const openToday = members.length
    ? await prisma.attendance.findMany({
        where: {
          memberId: { in: members.map((m) => m.id) },
          attendanceDate: new Date(`${todayInIndia()}T00:00:00Z`),
          checkOutAt: null,
          voidedAt: null,
        },
        select: { memberId: true, checkInAt: true },
      })
    : [];
  const insideSince = new Map(openToday.map((a) => [a.memberId, a.checkInAt]));

  return (
    <div className="space-y-4">
      {/* Result of the last tap */}
      {done === "in" && (
        <div className="rounded-2xl border-2 border-emerald-400 bg-emerald-500/15 p-6 text-center">
          <p className="text-4xl">✅</p>
          <p className="mt-2 text-2xl font-extrabold text-emerald-200">Checked in!</p>
          <p className="text-lg text-white">Welcome, {who}{at ? ` · ${at}` : ""}</p>
          {WARN[warn] && <p className="mt-3 rounded-lg bg-amber-500/20 px-3 py-2 font-bold text-amber-300">⚠ {WARN[warn]}</p>}
        </div>
      )}
      {done === "out" && (
        <div className="rounded-2xl border-2 border-sky-400 bg-sky-500/15 p-6 text-center">
          <p className="text-4xl">👋</p>
          <p className="mt-2 text-2xl font-extrabold text-sky-200">Checked out</p>
          <p className="text-lg text-white">See you next time, {who}!{at ? ` · ${at}` : ""}</p>
        </div>
      )}
      {done === "already" && (
        <div className="rounded-2xl border border-neutral-600 bg-white/5 p-5 text-center text-neutral-200">
          {who} is already checked in{at ? ` since ${at}` : ""}. Scan again when you leave.
        </div>
      )}
      {done === "recent" && (
        <div className="rounded-2xl border border-neutral-600 bg-white/5 p-5 text-center text-neutral-200">
          Just recorded a moment ago. ✔
        </div>
      )}
      {ERRORS[error] && (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-5 text-center text-red-300">{ERRORS[error]}</div>
      )}

      {!open && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 text-center text-amber-300">
          Check-in is open {formatClock(hours.from)} – {formatClock(hours.to)}.
        </div>
      )}

      {/* Not verified yet → first-time form */}
      {!mobile && open && <FirstTimeForm action={firstTimeAction.bind(null, key)} />}

      {/* Verified phone → one tap per member */}
      {mobile && (
        <>
          {members.length === 0 ? (
            <p className="text-center text-neutral-400">No active members on this phone&apos;s number.</p>
          ) : (
            <ul className="space-y-3">
              {members.map((m) => {
                const since = insideSince.get(m.id);
                return (
                  <li key={m.id} className="rounded-2xl border border-[#FFC107]/30 bg-[#111111] p-4">
                    <div className="mb-3 flex items-center gap-3">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFC107] text-xl font-extrabold text-black">
                        {m.fullName.slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <p className="text-lg font-bold">{m.fullName}</p>
                        <p className="text-xs text-neutral-400">
                          {m.memberCode} · {CATEGORY_LABEL[m.category]}
                          {since ? ` · Inside since ${formatTime(since)}` : ""}
                        </p>
                      </div>
                    </div>
                    <form action={selfCheckAction.bind(null, key, m.id, randomUUID())}>
                      <button
                        type="submit"
                        disabled={!open}
                        className={`w-full rounded-xl px-4 py-4 text-lg font-extrabold uppercase tracking-wider disabled:opacity-40 ${
                          since ? "bg-sky-500 text-white" : "text-black"
                        }`}
                        style={since ? undefined : { background: "linear-gradient(90deg, #FFC107, #FF8C00)" }}
                      >
                        {since ? "Check out" : "Check in"}
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}

          <form action={forgetDeviceAction.bind(null, key)} className="pt-2 text-center">
            <button type="submit" className="text-xs text-neutral-500 underline hover:text-neutral-300">
              Not your phone? Forget this phone
            </button>
          </form>
        </>
      )}

      <p className="pt-4 text-center text-xs text-neutral-600">{BRAND.motto}</p>
    </div>
  );
}