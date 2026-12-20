import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { todayInIndia } from "@/lib/members";
import { saveWorkoutPlanAction } from "../actions";
import { WorkoutForm } from "../workout-form";

export const metadata = { title: "Edit workout plan · GYM360" };

type Props = PageProps<"/members/[code]/workouts/[planId]">;

export default function EditWorkoutPage(props: Props) {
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
  const { code, planId } = await params;
  const memberCode = code.toUpperCase();

  const member = await prisma.member.findFirst({ where: { memberCode, deletedAt: null } });
  if (!member) notFound();

  const plan = await prisma.workoutPlan.findFirst({
    where: { id: planId, memberId: member.id },
    include: { exercises: { orderBy: { sortOrder: "asc" } } },
  });
  if (!plan) notFound();

  const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

  return (
    <>
      <Link href={`/members/${memberCode}`} className="mb-4 inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
        <ArrowLeft className="h-4 w-4" /> Back to profile
      </Link>
      <h1 className="text-2xl font-extrabold text-[#FFC107]">Edit workout plan</h1>
      <p className="mb-6 font-mono text-sm text-neutral-400">{memberCode} · {member.fullName}</p>
      <WorkoutForm
        action={saveWorkoutPlanAction.bind(null, memberCode, plan.id)}
        today={todayInIndia()}
        isEdit
        cancelHref={`/members/${memberCode}`}
        initialValues={{
          name: plan.name,
          goal: plan.goal ?? "",
          startDate: iso(plan.startDate),
          endDate: iso(plan.endDate),
          instructions: plan.instructions ?? "",
          dietNotes: plan.dietNotes ?? "",
          notes: plan.notes ?? "",
        }}
        initialRows={plan.exercises.map((x) => ({
          dayLabel: x.dayLabel ?? "",
          exerciseName: x.exerciseName,
          sets: x.sets === null ? "" : String(x.sets),
          reps: x.reps ?? "",
          weightKg: x.weightKg === null ? "" : String(x.weightKg),
          durationMin: x.durationMin === null ? "" : String(x.durationMin),
          restSeconds: x.restSeconds === null ? "" : String(x.restSeconds),
          notes: x.notes ?? "",
        }))}
      />
    </>
  );
}