import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate, formatMobile } from "@/lib/members";
import { istToday } from "@/lib/expenses";
import {
  ENQ_STATUS_LABEL, ENQ_STATUS_STYLE, OPEN_STATUSES, SOURCE_LABEL,
  type EnqStatusKey, type SourceKey,
} from "@/lib/enquiries";

export const metadata = { title: "Enquiries · GYM360" };

type Props = PageProps<"/enquiries">;

const TABS = [
  { key: "today", label: "Follow up today" },
  { key: "open", label: "Open" },
  { key: "joined", label: "Joined" },
  { key: "lost", label: "Not interested" },
  { key: "archived", label: "Archived" },
  { key: "all", label: "All" },
] as const;

export default function EnquiriesPage(props: Props) {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#FFC107]">Enquiries</h1>
          <p className="text-sm text-neutral-400">People who asked about joining. Follow up until they join.</p>
        </div>
        <Link href="/enquiries/new" className="rounded-lg bg-[#FFC107] px-5 py-2.5 text-sm font-bold text-black">
          + New enquiry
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
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "today";
  const today = istToday();
  const todayDate = new Date(today + "T00:00:00Z");
  const digits = q.replace(/\D/g, "");

  const dueWhere = { deletedAt: null, status: { in: [...OPEN_STATUSES] }, nextFollowUpOn: { lte: todayDate } };

  const tabWhere =
    tab === "today" ? dueWhere
    : tab === "open" ? { deletedAt: null, status: { in: [...OPEN_STATUSES] } }
    : tab === "joined" ? { deletedAt: null, status: "JOINED" as const }
    : tab === "lost" ? { deletedAt: null, status: "NOT_INTERESTED" as const }
    : tab === "archived" ? { deletedAt: { not: null } }
    : { deletedAt: null };

  const [items, dueCount, openCount] = await Promise.all([
    prisma.enquiry.findMany({
      where: {
        ...tabWhere,
        ...(q
          ? {
              OR: [
                { fullName: { contains: q, mode: "insensitive" as const } },
                { enquiryCode: { contains: q.toUpperCase() } },
                ...(digits.length >= 3 ? [{ mobile: { contains: digits } }] : []),
              ],
            }
          : {}),
      },
      include: { member: { select: { memberCode: true } } },
      orderBy: tab === "today" || tab === "open" ? [{ nextFollowUpOn: "asc" }, { createdAt: "desc" }] : [{ createdAt: "desc" }],
      take: 500,
    }),
    prisma.enquiry.count({ where: dueWhere }),
    prisma.enquiry.count({ where: { deletedAt: null, status: { in: [...OPEN_STATUSES] } } }),
  ]);

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/enquiries?tab=${t.key}`}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              tab === t.key ? "bg-[#FFC107] text-black" : "border border-neutral-700 text-neutral-300 hover:border-[#FFC107]"
            }`}
          >
            {t.label}
            {t.key === "today" && dueCount > 0 && <span className="ml-1.5 rounded-full bg-red-500 px-1.5 text-xs text-white">{dueCount}</span>}
            {t.key === "open" && <span className="ml-1.5 text-xs opacity-70">{openCount}</span>}
          </Link>
        ))}
      </div>

      <Form key={q + tab} action="/enquiries" className="mb-4 flex gap-2">
        <input type="hidden" name="tab" value={tab} />
        <input
          name="q" defaultValue={q} placeholder="Search name, ENQ ID or mobile"
          className="flex-1 rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]"
        />
        <button type="submit" className="rounded-lg bg-[#FFC107] px-5 text-sm font-bold text-black">Search</button>
      </Form>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
          {tab === "today" && !q ? "No follow-ups due today. 🎉" : "No enquiries here."}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-[#111111] text-xs uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-4 py-3">Enquiry</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Interested in</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Next follow-up</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {items.map((e) => {
                const next = e.nextFollowUpOn?.toISOString().slice(0, 10);
                const overdue = next && next < today && (e.status === "NEW" || e.status === "FOLLOW_UP");
                return (
                  <tr key={e.id} className={e.deletedAt ? "opacity-60" : "hover:bg-white/5"}>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-[#FFC107]">{e.enquiryCode}</span>{" "}
                      <span className="font-medium text-white">{e.fullName}</span>
                      {e.isMinor && <span className="ml-2 rounded bg-purple-500/15 px-1.5 py-0.5 text-xs text-purple-300">Minor</span>}
                      <p className="text-xs text-neutral-500">Enquired {formatDate(e.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3 text-neutral-300">
                      {formatMobile(e.mobile)}
                      {e.isMinor && e.guardianName && <p className="text-xs text-neutral-500">({e.guardianName})</p>}
                    </td>
                    <td className="px-4 py-3 text-neutral-400">{e.interestedIn ?? "—"}</td>
                    <td className="px-4 py-3 text-neutral-400">{SOURCE_LABEL[e.source as SourceKey]}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded px-2 py-0.5 text-xs ${ENQ_STATUS_STYLE[e.status as EnqStatusKey]}`}>
                        {ENQ_STATUS_LABEL[e.status as EnqStatusKey]}
                      </span>
                      {e.member && <p className="mt-1 font-mono text-xs text-green-300">{e.member.memberCode}</p>}
                    </td>
                    <td className={`px-4 py-3 ${overdue ? "font-semibold text-red-300" : "text-neutral-300"}`}>
                      {e.nextFollowUpOn ? formatDate(e.nextFollowUpOn) : "—"}
                      {overdue && <span className="ml-1 text-xs">(overdue)</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/enquiries/${e.enquiryCode}`}
                        className="rounded-lg border border-[#FFC107]/60 px-3 py-1.5 text-xs font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-black"
                      >
                        Open
                      </Link>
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