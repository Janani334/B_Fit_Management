import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/members";
import { bmiCategory, calcBmi, fmtNum } from "@/lib/fitness";

export const metadata = { title: "Fitness progress · GYM360" };

type Props = PageProps<"/progress">;

export default function ProgressPage(props: Props) {
  return (
    <div>
      <h1 className="mb-1 text-2xl font-extrabold text-[#FFC107]">Fitness progress</h1>
      <p className="mb-6 text-sm text-neutral-400">Latest measurement of every member. Add or edit measurements from the member&apos;s profile.</p>
      <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: Props["searchParams"] }) {
  await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const rows = await prisma.fitnessMeasurement.findMany({
    where: {
      member: {
        deletedAt: null,
        ...(q
          ? {
              OR: [
                { fullName: { contains: q, mode: "insensitive" as const } },
                { memberCode: { contains: q.toUpperCase() } },
              ],
            }
          : {}),
      },
    },
    include: { member: { select: { id: true, memberCode: true, fullName: true, category: true } } },
    orderBy: [{ measuredOn: "desc" }, { createdAt: "desc" }],
    take: 3000,
  });

  // Keep each member's latest and previous measurement
  type Row = (typeof rows)[number];
  const byMember = new Map<string, { latest: Row; previous?: Row; lastHeight: number | null }>();
  for (const r of rows) {
    const entry = byMember.get(r.memberId);
    if (!entry) {
      byMember.set(r.memberId, { latest: r, lastHeight: r.heightCm });
    } else {
      if (!entry.previous) entry.previous = r;
      if (entry.lastHeight === null && r.heightCm !== null) entry.lastHeight = r.heightCm;
    }
  }
  const list = [...byMember.values()];

  return (
    <>
      <Form key={q} action="/progress" className="mb-4 flex gap-2">
        <input
          name="q" defaultValue={q} placeholder="Search member name or GYM ID"
          className="flex-1 rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]"
        />
        <button type="submit" className="rounded-lg bg-[#FFC107] px-5 text-sm font-bold text-black">Search</button>
      </Form>

      <p className="mb-2 text-xs text-neutral-500">{list.length} member{list.length === 1 ? "" : "s"} with measurements</p>

      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
          No measurements{q ? " match your search" : " yet"}. Open a member&apos;s profile and click <span className="text-[#FFC107]">Add measurement</span>.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-[#111111] text-xs uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Last measured</th>
                <th className="px-4 py-3">Weight</th>
                <th className="px-4 py-3">Change</th>
                <th className="px-4 py-3">Waist</th>
                <th className="px-4 py-3">BMI</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {list.map(({ latest, previous, lastHeight }) => {
                const bmi = calcBmi(latest.weightKg, latest.heightCm ?? lastHeight);
                const cat = bmi ? bmiCategory(bmi, latest.member.category === "ADULT") : null;
                const diff =
                  latest.weightKg !== null && previous?.weightKg != null
                    ? Math.round((latest.weightKg - previous.weightKg) * 10) / 10
                    : null;
                return (
                  <tr key={latest.memberId} className="hover:bg-white/5">
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-[#FFC107]">{latest.member.memberCode}</span>{" "}
                      <span className="font-medium text-white">{latest.member.fullName}</span>
                    </td>
                    <td className="px-4 py-3 text-neutral-400">{formatDate(latest.measuredOn)}</td>
                    <td className="px-4 py-3 text-neutral-200">{latest.weightKg !== null ? `${fmtNum(latest.weightKg)} kg` : "—"}</td>
                    <td className="px-4 py-3 text-neutral-300">
                      {diff === null || diff === 0 ? "—" : `${diff > 0 ? "▲" : "▼"} ${fmtNum(Math.abs(diff))} kg`}
                    </td>
                    <td className="px-4 py-3 text-neutral-400">{latest.waistCm !== null ? `${fmtNum(latest.waistCm)} cm` : "—"}</td>
                    <td className="px-4 py-3">
                      {bmi && cat ? (
                        <span className="text-neutral-200">
                          {bmi} <span className={`ml-1 rounded px-1.5 py-0.5 text-xs ${cat.style}`}>{cat.label}</span>
                        </span>
                      ) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link href={`/members/${latest.member.memberCode}/measurements`} className="rounded-lg border border-[#FFC107]/60 px-3 py-1.5 text-xs font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-black">
                          Add new
                        </Link>
                        <Link href={`/members/${latest.member.memberCode}`} className="rounded-lg border border-neutral-600 px-3 py-1.5 text-xs font-semibold text-neutral-200 hover:border-[#FFC107] hover:text-[#FFC107]">
                          Profile
                        </Link>
                      </div>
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