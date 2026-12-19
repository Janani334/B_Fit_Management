import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { Search } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate, toIsoDate, todayInIndia } from "@/lib/members";
import { formatRupees } from "@/lib/money";
import { STATE_LABEL, STATE_STYLE, addDays, daysBetween, displayState } from "@/lib/memberships";
import { MembershipsTabs } from "@/components/memberships-tabs";

export const metadata = { title: "Memberships · GYM360" };

type Props = PageProps<"/memberships">;

type View = "active" | "expiring" | "expired" | "upcoming" | "frozen" | "cancelled" | "all";

const VIEWS: { key: View; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "expiring", label: "Expiring in 7 days" },
  { key: "expired", label: "Expired (not renewed)" },
  { key: "upcoming", label: "Upcoming" },
  { key: "frozen", label: "Frozen" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

function isView(value: string): value is View {
  return VIEWS.some((v) => v.key === value);
}

// Which memberships belong in each tab
// Which memberships belong in each tab
function whereFor(view: View, today: Date, inSevenDays: Date) {
  switch (view) {
    case "active":
      return { state: "ACTIVE" as const, startDate: { lte: today }, endDate: { gte: today } };
    case "expiring":
      return { state: "ACTIVE" as const, startDate: { lte: today }, endDate: { gte: today, lte: inSevenDays } };
    case "expired":
      // Ended, and no renewal was added after it
      return { state: "ACTIVE" as const, endDate: { lt: today }, next: { is: null } };
    case "upcoming":
      return { state: "ACTIVE" as const, startDate: { gt: today } };
    case "frozen":
      return { state: "FROZEN" as const };
    case "cancelled":
      return { state: "CANCELLED" as const };
    default:
      return {};
  }
}
export default function MembershipsPage(props: Props) {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold text-[#FFC107]">Memberships</h1>
      <MembershipsTabs current="list" />
      <Suspense fallback={<p className="text-neutral-400">Loading memberships…</p>}>
        <MembershipList searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function MembershipList({ searchParams }: { searchParams: Props["searchParams"] }) {
  await requireUser();
  const sp = await searchParams;
  const rawView = typeof sp.view === "string" ? sp.view : "active";
  const view: View = isView(rawView) ? rawView : "active";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const todayIso = todayInIndia();
  const today = new Date(`${todayIso}T00:00:00Z`);
  const inSevenDays = new Date(`${addDays(todayIso, 7)}T00:00:00Z`);

  const memberFilter = { member: { deletedAt: null } };
  const searchFilter = q
    ? {
        OR: [
          { membershipCode: { contains: q.toUpperCase() } },
          { member: { memberCode: { contains: q.toUpperCase() } } },
          { member: { fullName: { contains: q, mode: "insensitive" as const } } },
        ],
      }
    : {};

  const orderBy =
    view === "active" || view === "expiring"
      ? { endDate: "asc" as const }
      : view === "expired"
        ? { endDate: "desc" as const }
        : { startDate: "desc" as const };

  const [counts, memberships] = await Promise.all([
    Promise.all(
      VIEWS.map((v) =>
        prisma.membership.count({ where: { ...whereFor(v.key, today, inSevenDays), ...memberFilter } })
      )
    ),
    prisma.membership.findMany({
      where: { ...whereFor(view, today, inSevenDays), ...memberFilter, ...searchFilter },
      include: { member: { select: { memberCode: true, fullName: true } } },
      orderBy,
      take: 200,
    }),
  ]);

  return (
    <>
      {/* Filter tabs with counts */}
      <div className="mb-4 flex flex-wrap gap-2">
        {VIEWS.map((v, i) => {
          const selected = v.key === view;
          const warn = v.key === "expiring" || v.key === "expired";
          return (
            <Link
              key={v.key}
              href={`/memberships?view=${v.key}`}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                selected
                  ? "border-[#FFC107] bg-[#FFC107] text-black"
                  : "border-neutral-700 text-neutral-300 hover:border-[#FFC107] hover:text-[#FFC107]"
              }`}
            >
              {v.label}
              <span
                className={`rounded-full px-1.5 ${
                  selected ? "bg-black/20" : warn && counts[i] > 0 ? "bg-amber-500/20 text-amber-300" : "bg-white/10"
                }`}
              >
                {counts[i]}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Search */}
      <Form key={`${view}|${q}`} action="/memberships" className="mb-4 flex gap-2">
        <input type="hidden" name="view" value={view} />
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search member name, GYM ID or MS ID"
            className="w-full rounded-lg border border-neutral-700 bg-black/60 py-2.5 pl-9 pr-3 text-sm text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]"
          />
        </div>
        <button type="submit" className="rounded-lg bg-[#FFC107] px-5 py-2.5 text-sm font-bold text-black hover:brightness-110">
          Search
        </button>
      </Form>

      {memberships.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
          {q ? "No memberships match your search." : "No memberships in this list."}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-[#111111] text-xs uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-4 py-3">Membership</th>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Start</th>
                <th className="px-4 py-3">Expires</th>
                <th className="px-4 py-3">Days</th>
                <th className="px-4 py-3">Fee</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {memberships.map((m) => {
                const start = toIsoDate(m.startDate);
                const end = toIsoDate(m.endDate);
                const shown = displayState({ state: m.state, startDate: start, endDate: end }, todayIso);
                const days = daysBetween(todayIso, end);
                return (
                  <tr key={m.id} className="hover:bg-white/5">
                    <td className="px-4 py-3 font-mono text-neutral-400">{m.membershipCode}</td>
                    <td className="px-4 py-3">
                      <Link href={`/members/${m.member.memberCode}`} className="hover:text-[#FFC107]">
                        <span className="font-mono text-[#FFC107]">{m.member.memberCode}</span>{" "}
                        <span className="font-medium text-white">{m.member.fullName}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-neutral-300">{m.planName}</td>
                    <td className="px-4 py-3 text-neutral-400">{formatDate(m.startDate)}</td>
                    <td className="px-4 py-3 font-semibold text-neutral-200">{formatDate(m.endDate)}</td>
                    <td className="px-4 py-3">
                      {shown === "ACTIVE" ? (
                        <span className={days <= 7 ? "font-semibold text-amber-400" : "text-emerald-300"}>
                          {days === 0 ? "Today" : `${days} left`}
                        </span>
                      ) : shown === "EXPIRED" ? (
                        <span className="text-red-300">{Math.abs(days)} ago</span>
                      ) : (
                        <span className="text-neutral-600">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-neutral-300">{formatRupees(m.finalFeePaise)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded px-2 py-0.5 text-xs font-semibold ${STATE_STYLE[shown]}`}>
                        {STATE_LABEL[shown]}
                      </span>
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