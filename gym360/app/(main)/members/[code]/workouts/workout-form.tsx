"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { EMPTY_ROW, EXERCISE_SUGGESTIONS, GOAL_SUGGESTIONS, type ExerciseRow } from "@/lib/workouts";
import type { WorkoutFormState } from "./actions";

type Props = {
  action: (state: WorkoutFormState, formData: FormData) => Promise<WorkoutFormState>;
  today: string;
  isEdit: boolean;
  cancelHref: string;
  initialValues?: Record<string, string>;
  initialRows?: ExerciseRow[];
  copiedFrom?: string | null;
};

const inputClass =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-white " +
  "placeholder-neutral-500 outline-none focus:border-[#FFC107] focus:ring-2 focus:ring-[#FFC107]/40";
const cellClass =
  "w-full rounded-md border border-neutral-700 bg-black/60 px-2 py-2 text-sm text-white " +
  "placeholder-neutral-600 outline-none focus:border-[#FFC107]";

export function WorkoutForm({ action, today, isEdit, cancelHref, initialValues, initialRows, copiedFrom }: Props) {
  const [state, formAction, pending] = useActionState(action, { errors: {}, values: initialValues ?? {} });
  const e = state.errors;
  const v = state.values;

  const [rows, setRows] = useState<ExerciseRow[]>(
    initialRows && initialRows.length > 0 ? initialRows : [{ ...EMPTY_ROW, dayLabel: "Day 1" }]
  );

  function update(index: number, key: keyof ExerciseRow, value: string) {
    setRows((current) => current.map((r, i) => (i === index ? { ...r, [key]: value } : r)));
  }
  function addExercise() {
    const lastDay = rows[rows.length - 1]?.dayLabel ?? "";
    setRows((current) => [...current, { ...EMPTY_ROW, dayLabel: lastDay }]);
  }
  function addDay() {
    const dayCount = new Set(rows.map((r) => r.dayLabel).filter(Boolean)).size;
    setRows((current) => [...current, { ...EMPTY_ROW, dayLabel: `Day ${dayCount + 1}` }]);
  }
  function remove(index: number) {
    setRows((current) => (current.length === 1 ? [{ ...EMPTY_ROW }] : current.filter((_, i) => i !== index)));
  }
  function move(index: number, step: -1 | 1) {
    setRows((current) => {
      const target = index + step;
      if (target < 0 || target >= current.length) return current;
      const copy = [...current];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  }

  return (
    <form action={formAction} className="space-y-6" noValidate>
      <input type="hidden" name="exercises" value={JSON.stringify(rows)} />
      <datalist id="exercise-list">
        {EXERCISE_SUGGESTIONS.map((x) => <option key={x} value={x} />)}
      </datalist>
      <datalist id="goal-list">
        {GOAL_SUGGESTIONS.map((x) => <option key={x} value={x} />)}
      </datalist>

      {e.form && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">{e.form}</p>
      )}

      {/* Plan details */}
      <section className="grid gap-4 rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="mb-1 block text-sm text-neutral-300">Plan name <span className="text-[#FFC107]">*</span></label>
          <input id="name" name="name" defaultValue={v.name} placeholder="e.g. Fat loss – Beginner" className={inputClass} />
          {e.name && <p className="mt-1 text-xs text-red-400">{e.name}</p>}
        </div>
        <div>
          <label htmlFor="goal" className="mb-1 block text-sm text-neutral-300">Goal</label>
          <input id="goal" name="goal" list="goal-list" defaultValue={v.goal} placeholder="e.g. Weight loss" className={inputClass} />
        </div>
        <div>
          <label htmlFor="startDate" className="mb-1 block text-sm text-neutral-300">Start date <span className="text-[#FFC107]">*</span></label>
          <input id="startDate" name="startDate" type="date" defaultValue={v.startDate || today} className={inputClass} />
          {e.startDate && <p className="mt-1 text-xs text-red-400">{e.startDate}</p>}
        </div>
        <div>
          <label htmlFor="endDate" className="mb-1 block text-sm text-neutral-300">End date (optional)</label>
          <input id="endDate" name="endDate" type="date" defaultValue={v.endDate} className={inputClass} />
          {e.endDate && <p className="mt-1 text-xs text-red-400">{e.endDate}</p>}
        </div>
      </section>

      {/* Exercises */}
      <section className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#FFC107]">Exercises</h2>
          {copiedFrom && <p className="text-xs text-neutral-500">Started from &quot;{copiedFrom}&quot;. Change what you need.</p>}
        </div>
        {e.exercises && (
          <p className="mb-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{e.exercises}</p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="text-neutral-500">
              <tr>
                <th className="pb-2 pr-2 font-normal">Day</th>
                <th className="pb-2 pr-2 font-normal">Exercise *</th>
                <th className="w-16 pb-2 pr-2 font-normal">Sets</th>
                <th className="w-20 pb-2 pr-2 font-normal">Reps</th>
                <th className="w-20 pb-2 pr-2 font-normal">Kg</th>
                <th className="w-16 pb-2 pr-2 font-normal">Min</th>
                <th className="w-20 pb-2 pr-2 font-normal">Rest (s)</th>
                <th className="pb-2 pr-2 font-normal">Note</th>
                <th className="w-24 pb-2 font-normal" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="align-top">
                  <td className="pb-2 pr-2"><input value={r.dayLabel} onChange={(ev) => update(i, "dayLabel", ev.target.value)} placeholder="Day 1 – Chest" className={cellClass} /></td>
                  <td className="pb-2 pr-2"><input value={r.exerciseName} list="exercise-list" onChange={(ev) => update(i, "exerciseName", ev.target.value)} placeholder="Bench Press" className={cellClass} /></td>
                  <td className="pb-2 pr-2"><input value={r.sets} inputMode="numeric" onChange={(ev) => update(i, "sets", ev.target.value)} placeholder="3" className={cellClass} /></td>
                  <td className="pb-2 pr-2"><input value={r.reps} onChange={(ev) => update(i, "reps", ev.target.value)} placeholder="12" className={cellClass} /></td>
                  <td className="pb-2 pr-2"><input value={r.weightKg} inputMode="decimal" onChange={(ev) => update(i, "weightKg", ev.target.value)} placeholder="20" className={cellClass} /></td>
                  <td className="pb-2 pr-2"><input value={r.durationMin} inputMode="numeric" onChange={(ev) => update(i, "durationMin", ev.target.value)} className={cellClass} /></td>
                  <td className="pb-2 pr-2"><input value={r.restSeconds} inputMode="numeric" onChange={(ev) => update(i, "restSeconds", ev.target.value)} placeholder="60" className={cellClass} /></td>
                  <td className="pb-2 pr-2"><input value={r.notes} onChange={(ev) => update(i, "notes", ev.target.value)} className={cellClass} /></td>
                  <td className="pb-2">
                    <div className="flex gap-1">
                      <button type="button" onClick={() => move(i, -1)} aria-label="Move up" className="rounded border border-neutral-700 p-1.5 text-neutral-400 hover:text-[#FFC107]"><ArrowUp className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => move(i, 1)} aria-label="Move down" className="rounded border border-neutral-700 p-1.5 text-neutral-400 hover:text-[#FFC107]"><ArrowDown className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => remove(i)} aria-label="Remove" className="rounded border border-neutral-700 p-1.5 text-neutral-400 hover:text-red-400"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={addExercise} className="inline-flex items-center gap-1 rounded-lg border border-[#FFC107]/60 px-3 py-2 text-sm font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-black">
            <Plus className="h-4 w-4" /> Add exercise
          </button>
          <button type="button" onClick={addDay} className="inline-flex items-center gap-1 rounded-lg border border-neutral-700 px-3 py-2 text-sm font-semibold text-neutral-300 hover:border-[#FFC107] hover:text-[#FFC107]">
            <Plus className="h-4 w-4" /> New day
          </button>
        </div>
      </section>

      {/* Notes */}
      <section className="grid gap-4 rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5">
        <div>
          <label htmlFor="instructions" className="mb-1 block text-sm text-neutral-300">Instructions</label>
          <textarea id="instructions" name="instructions" rows={3} defaultValue={v.instructions} placeholder="e.g. Warm up 10 minutes before. Increase weight every 2 weeks." className={inputClass} />
        </div>
        <div>
          <label htmlFor="dietNotes" className="mb-1 block text-sm text-neutral-300">Diet &amp; fitness recommendations</label>
          <textarea id="dietNotes" name="dietNotes" rows={3} defaultValue={v.dietNotes} placeholder="e.g. 2.5 L water daily, protein with every meal, avoid sugary drinks." className={inputClass} />
        </div>
        <div>
          <label htmlFor="notes" className="mb-1 block text-sm text-neutral-300">Private notes (not printed)</label>
          <textarea id="notes" name="notes" rows={2} defaultValue={v.notes} className={inputClass} />
        </div>
        {!isEdit && (
          <label className="flex items-center gap-2 text-sm text-neutral-300">
            <input type="checkbox" name="replaceCurrent" defaultChecked className="h-4 w-4 accent-[#FFC107]" />
            Replace the current plan (it moves to history)
          </label>
        )}
      </section>

      <div className="flex justify-end gap-3">
        <Link href={cancelHref} className="rounded-lg border border-neutral-700 px-5 py-2.5 text-sm font-semibold text-neutral-300 hover:bg-white/5">Cancel</Link>
        <button
          type="submit" disabled={pending}
          style={{ background: "linear-gradient(90deg, #FFC107, #FF8C00)" }}
          className="rounded-lg px-6 py-2.5 text-sm font-extrabold uppercase tracking-wider text-black hover:brightness-110 disabled:opacity-60"
        >
          {pending ? "Saving…" : isEdit ? "Save changes" : "Save plan"}
        </button>
      </div>
    </form>
  );
}