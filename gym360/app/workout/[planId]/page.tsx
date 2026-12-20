import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { BRAND } from "@/lib/brand";
import { formatDate } from "@/lib/members";
import { groupByDay } from "@/lib/workouts";
import { PrintButton } from "@/app/receipts/[number]/print-button";

export const metadata = { title: "Workout plan · GYM360" };

type Props = PageProps<"/workout/[planId]">;

export default function WorkoutPrintPage(props: Props) {
  return (
    <main className="min-h-screen bg-[#0A0A0A] px-4 py-8 print:bg-white print:p-0">
      <Suspense fallback={<p className="text-center text-neutral-400">Loading…</p>}>
        <Sheet params={props.params} />
      </Suspense>
    </main>
  );
}

async function Sheet({ params }: { params: Props["params"] }) {
  await requireUser();
  const { planId } = await params;

  const plan = await prisma.workoutPlan.findUnique({
    where: { id: planId },
    include: { member: true, exercises: { orderBy: { sortOrder: "asc" } } },
  });
  if (!plan) notFound();

  const days = groupByDay(plan.exercises);
  const cell = "border border-neutral-300 px-2 py-1.5";

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between gap-2 print:hidden">
        <Link href={`/members/${plan.member.memberCode}`} className="inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
          <ArrowLeft className="h-4 w-4" /> Back to profile
        </Link>
        <PrintButton />
      </div>

      <article className="overflow-hidden rounded-xl bg-white text-sm text-neutral-900 print:rounded-none">
        <header className="flex items-center justify-between gap-4 bg-black px-6 py-4">
          <Image src={BRAND.images.logoWide} alt={BRAND.gymName} width={180} height={72} priority className="h-14 w-auto" />
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-[0.3em] text-neutral-400">Workout plan</p>
            <p className="text-lg font-bold text-[#FFC107]">{plan.name}</p>
          </div>
        </header>
        <div className="h-1" style={{ background: "linear-gradient(90deg, #FFC107, #FF8C00)" }} />

        <div className="space-y-5 px-6 py-5">
          <div className="flex flex-wrap justify-between gap-2">
            <div>
              <p className="text-base font-bold">{plan.member.fullName}</p>
              <p className="font-mono text-xs text-neutral-500">{plan.member.memberCode}</p>
            </div>
            <div className="text-right text-neutral-600">
              {plan.goal && <p>Goal: <strong>{plan.goal}</strong></p>}
              <p>
                From {formatDate(plan.startDate)}
                {plan.endDate ? ` to ${formatDate(plan.endDate)}` : ""}
              </p>
            </div>
          </div>

          {days.map((d) => (
            <div key={d.day} className="break-inside-avoid">
              <h2 className="mb-1 font-bold uppercase tracking-wide">{d.day}</h2>
              <table className="w-full border-collapse text-left">
                <thead className="bg-neutral-100 text-xs">
                  <tr>
                    <th className={cell}>Exercise</th>
                    <th className={`${cell} w-14 text-center`}>Sets</th>
                    <th className={`${cell} w-16 text-center`}>Reps</th>
                    <th className={`${cell} w-16 text-center`}>Kg</th>
                    <th className={`${cell} w-14 text-center`}>Min</th>
                    <th className={`${cell} w-16 text-center`}>Rest</th>
                    <th className={cell}>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((x) => (
                    <tr key={x.id}>
                      <td className={`${cell} font-medium`}>{x.exerciseName}</td>
                      <td className={`${cell} text-center`}>{x.sets ?? ""}</td>
                      <td className={`${cell} text-center`}>{x.reps ?? ""}</td>
                      <td className={`${cell} text-center`}>{x.weightKg ?? ""}</td>
                      <td className={`${cell} text-center`}>{x.durationMin ?? ""}</td>
                      <td className={`${cell} text-center`}>{x.restSeconds !== null ? `${x.restSeconds}s` : ""}</td>
                      <td className={`${cell} text-xs text-neutral-600`}>{x.notes ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

          {plan.instructions && (
            <div className="break-inside-avoid rounded-lg border border-neutral-200 p-3">
              <p className="mb-1 text-xs font-bold uppercase text-neutral-500">Instructions</p>
              <p className="whitespace-pre-wrap">{plan.instructions}</p>
            </div>
          )}
          {plan.dietNotes && (
            <div className="break-inside-avoid rounded-lg border border-neutral-200 p-3">
              <p className="mb-1 text-xs font-bold uppercase text-neutral-500">Diet &amp; fitness recommendations</p>
              <p className="whitespace-pre-wrap">{plan.dietNotes}</p>
            </div>
          )}

          <p className="border-t border-neutral-200 pt-3 text-center text-xs text-neutral-500">
            {BRAND.gymName} · {BRAND.motto}
          </p>
        </div>
      </article>
    </div>
  );
}