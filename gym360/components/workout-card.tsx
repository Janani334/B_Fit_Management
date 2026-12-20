import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/members";
import { exerciseSummary, groupByDay } from "@/lib/workouts";
import { ConfirmAction } from "@/components/confirm-action";
import {
  deleteWorkoutPlanAction,
  endWorkoutPlanAction,
  reactivateWorkoutPlanAction,
} from "@/app/(main)/members/[code]/workouts/actions";

type Props = { memberId: string; memberCode: string; readOnly?: boolean };

const smallLink =
  "rounded-lg border px-3 py-1.5 text-xs font-semibold transition";

export async function WorkoutCard({ memberId, memberCode, readOnly = false }: Props) {
  const plans = await prisma.workoutPlan.findMany({
    where: { memberId },
    include: { exercises: { orderBy: { sortOrder: "asc" } } },
    orderBy: [{ isActive: "desc" }, { startDate: "desc" }],
  });

  const current = plans.find((p) => p.isActive);
  const history = plans.filter((p) => p.id !== current?.id);

  return (
    <section className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5 lg:col-span-2">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#FFC107]">Workout plan</h2>
        {!readOnly && (
          <Link
            href={`/members/${memberCode}/workouts/new`}
            className="rounded-lg bg-[#FFC107] px-3 py-1.5 text-xs font-bold text-black hover:brightness-110"
          >
            {current ? "New / updated plan" : "Create plan"}
          </Link>
        )}
      </div>

      {!current ? (
        <p className="text-sm text-neutral-500">No active workout plan.</p>
      ) : (
        <div className="rounded-lg border border-neutral-800 bg-black/40 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-lg font-bold text-white">{current.name}</p>
              <p className="text-xs text-neutral-500">
                {current.goal ? `${current.goal} · ` : ""}From {formatDate(current.startDate)}
                {current.endDate ? ` to ${formatDate(current.endDate)}` : ""} · {current.exercises.length} exercises
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/workout/${current.id}`} className={`${smallLink} border-neutral-600 text-neutral-200 hover:border-[#FFC107] hover:text-[#FFC107]`}>
                Print
              </Link>
              {!readOnly && (
                <>
                  <Link href={`/members/${memberCode}/workouts/${current.id}`} className={`${smallLink} border-[#FFC107]/60 text-[#FFC107] hover:bg-[#FFC107] hover:text-black`}>
                    Edit
                  </Link>
                  <ConfirmAction
                    action={endWorkoutPlanAction.bind(null, current.id, memberCode)}
                    triggerLabel="End plan"
                    title={`End "${current.name}"?`}
                    message="The plan moves to Previous plans. You can still view, print or make it current again."
                    confirmLabel="Yes, end it"
                    small
                  />
                  <ConfirmAction
                    action={deleteWorkoutPlanAction.bind(null, current.id, memberCode)}
                    triggerLabel="Delete"
                    title={`Delete "${current.name}"?`}
                    message="The plan and its exercises will be removed. Its name and exercise list are kept in the activity timeline."
                    confirmLabel="Yes, delete"
                    askReason
                    danger
                    small
                  />
                </>
              )}
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {groupByDay(current.exercises).map((d) => (
              <div key={d.day}>
                <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#FFC107]">{d.day}</p>
                <ul className="space-y-1 text-sm">
                  {d.items.map((x) => (
                    <li key={x.id} className="flex justify-between gap-3">
                      <span className="text-neutral-200">{x.exerciseName}</span>
                      <span className="text-right text-xs text-neutral-500">{exerciseSummary(x)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {current.dietNotes && (
            <div className="mt-4 rounded-lg bg-[#FFC107]/5 p-3 text-sm">
              <p className="mb-1 text-xs font-bold uppercase text-[#FFC107]">Diet &amp; fitness</p>
              <p className="whitespace-pre-wrap text-neutral-300">{current.dietNotes}</p>
            </div>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div className="mt-4">
          <p className="mb-1 text-xs uppercase tracking-wider text-neutral-500">Previous plans</p>
          <ul className="divide-y divide-neutral-800 text-sm">
            {history.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-neutral-300">
                  {p.name}{" "}
                  <span className="text-neutral-500">
                    · {formatDate(p.startDate)}{p.endDate ? ` – ${formatDate(p.endDate)}` : ""} · {p.exercises.length} exercise{p.exercises.length === 1 ? "" : "s"}
                  </span>
                </span>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/workout/${p.id}`} className={`${smallLink} border-neutral-600 text-neutral-200 hover:border-[#FFC107] hover:text-[#FFC107]`}>
                    View / print
                  </Link>
                  {!readOnly && (
                    <>
                      <Link href={`/members/${memberCode}/workouts/${p.id}`} className={`${smallLink} border-[#FFC107]/60 text-[#FFC107] hover:bg-[#FFC107] hover:text-black`}>
                        Edit
                      </Link>
                      <ConfirmAction
                        action={reactivateWorkoutPlanAction.bind(null, p.id, memberCode)}
                        triggerLabel="Make current"
                        title={`Make "${p.name}" the current plan?`}
                        message={current ? `"${current.name}" will move to Previous plans.` : "This plan becomes the member's current plan."}
                        confirmLabel="Yes, make current"
                        small
                      />
                      <ConfirmAction
                        action={deleteWorkoutPlanAction.bind(null, p.id, memberCode)}
                        triggerLabel="Delete"
                        title={`Delete "${p.name}"?`}
                        message="The plan and its exercises will be removed. Its name and exercise list are kept in the activity timeline."
                        confirmLabel="Yes, delete"
                        askReason
                        danger
                        small
                      />
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}