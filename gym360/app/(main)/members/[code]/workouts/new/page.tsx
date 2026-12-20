import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { todayInIndia } from "@/lib/members";
import type { ExerciseRow } from "@/lib/workouts";
import { saveWorkoutPlanAction } from "../actions";
import { WorkoutForm } from "../workout-form";

export const metadata = { title: "New workout plan · GYM360" };

type Props = PageProps<"/members/[code]/workouts/new">;

export default function NewWorkoutPage(props: Props) {
  return (
    <div className="max-w-6xl">
      <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
        <Loader params={props.params} />
      </Suspense>
    </div>
  );
}

async function Loader({ params }: { params: Props["params"] }) {
  await requireUser();
  await connection();
  const { code } = await params;
  const memberCode = code.toUpperCase();

  const member = await prisma.member.findFirst({ where: { memberCode, deletedAt: null } });
  if (!member) notFound();

  // Start from the current plan, if there is one
  const current = await prisma.workoutPlan.findFirst({
    where: { memberId: member.id, isActive: true },
    include: { exercises: { orderBy: { sortOrder: "asc" } } },
    orderBy: { startDate: "desc" },
  });

  const initialRows: ExerciseRow[] | undefined = current?.exercises.map((x) => ({
    dayLabel: x.dayLabel ?? "",
    exerciseName: x.exerciseName,
    sets: x.sets === null ? "" : String(x.sets),
    reps: x.reps ?? "",
    weightKg: x.weightKg === null ? "" : String(x.weightKg),
    durationMin: x.durationMin === null ? "" : String(x.durationMin),
    restSeconds: x.restSeconds === null ? "" : String(x.restSeconds),
    notes: x.notes ?? "",
  }));

  return (
    <>
      <Link href={`/members/${memberCode}`} className="mb-4 inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
        <ArrowLeft className="h-4 w-4" /> Back to profile
      </Link>
      <h1 className="text-2xl font-extrabold text-[#FFC107]">New workout plan</h1>
      <p className="mb-6 font-mono text-sm text-neutral-400">{memberCode} · {member.fullName}</p>
      <WorkoutForm
        action={saveWorkoutPlanAction.bind(null, memberCode, null)}
        today={todayInIndia()}
        isEdit={false}
        cancelHref={`/members/${memberCode}`}
        initialValues={current ? { goal: current.goal ?? "", instructions: current.instructions ?? "", dietNotes: current.dietNotes ?? "" } : undefined}
        initialRows={initialRows}
        copiedFrom={current?.name ?? null}
      />
    </>
  );
}