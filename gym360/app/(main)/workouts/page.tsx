import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/members";

export const metadata = { title: "Workouts · GYM360" };

type Props = PageProps<"/workouts">;

export default function WorkoutsPage(props: Props) {
  return (
    <div>
      <h1 className="mb-1 text-2xl font-extrabold text-[#FFC107]">Workouts</h1>
      <p className="mb-6 text-sm text-neutral-400">Current workout plans of all members. Create or change a plan from the member&apos;s profile.</p>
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

  const plans = await prisma.workoutPlan.findMany({
    where: {
      isActive: true,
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
    include: {
      member: { select: { memberCode: true, fullName: true } },
      _count: { select: { exercises: true } },
    },
    orderBy: { startDate: "desc" },
    take: 500,
  });

  return (
    <>
      <Form key={q} action="/workouts" className="mb-4 flex gap-2">
        <input
          name="q" defaultValue={q} placeholder="Search member name or GYM ID"
          className="flex-1 rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]"
        />
        <button type="submit" className="rounded-lg bg-[#FFC107] px-5 text-sm font-bold text-black">Search</button>
      </Form>

      <p className="mb-2 text-xs text-neutral-500">{plans.length} active plan{plans.length === 1 ? "" : "s"}</p>

      {plans.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
          No active workout plans{q ? " match your search" : " yet"}. Open a member&apos;s profile and click <span className="text-[#FFC107]">Create plan</span>.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-[#111111] text-xs uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Goal</th>
                <th className="px-4 py-3">Started</th>
                <th className="px-4 py-3">Exercises</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {plans.map((p) => (
                <tr key={p.id} className="hover:bg-white/5">
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs text-[#FFC107]">{p.member.memberCode}</span>{" "}
                    <span className="font-medium text-white">{p.member.fullName}</span>
                  </td>
                  <td className="px-4 py-3 text-neutral-200">{p.name}</td>
                  <td className="px-4 py-3 text-neutral-400">{p.goal ?? "—"}</td>
                  <td className="px-4 py-3 text-neutral-400">{formatDate(p.startDate)}</td>
                  <td className="px-4 py-3 text-neutral-400">{p._count.exercises}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Link href={`/workout/${p.id}`} className="rounded-lg border border-neutral-600 px-3 py-1.5 text-xs font-semibold text-neutral-200 hover:border-[#FFC107] hover:text-[#FFC107]">
                        Print
                      </Link>
                      <Link href={`/members/${p.member.memberCode}/workouts/${p.id}`} className="rounded-lg border border-[#FFC107]/60 px-3 py-1.5 text-xs font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-black">
                        Edit
                      </Link>
                      <Link href={`/members/${p.member.memberCode}`} className="rounded-lg border border-neutral-600 px-3 py-1.5 text-xs font-semibold text-neutral-200 hover:border-[#FFC107] hover:text-[#FFC107]">
                        Profile
                      </Link>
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