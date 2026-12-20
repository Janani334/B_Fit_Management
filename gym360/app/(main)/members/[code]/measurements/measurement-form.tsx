"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { MEASURE_FIELDS, bmiCategory, calcBmi } from "@/lib/fitness";
import type { MeasurementFormState } from "./actions";

type Props = {
  action: (state: MeasurementFormState, formData: FormData) => Promise<MeasurementFormState>;
  today: string;
  lastHeight: number | null;
  isAdult: boolean;
  cancelHref: string;
  initialValues?: Record<string, string>;
  submitLabel?: string;
};

const inputClass =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-white " +
  "placeholder-neutral-500 outline-none focus:border-[#FFC107] focus:ring-2 focus:ring-[#FFC107]/40";

export function MeasurementForm({
  action, today, lastHeight, isAdult, cancelHref, initialValues, submitLabel = "Save measurement",
}: Props) {
  const [state, formAction, pending] = useActionState(action, { errors: {}, values: initialValues ?? {} });
  const e = state.errors;
  const v = state.values;

  const [weight, setWeight] = useState(v.weightKg ?? "");
  const [height, setHeight] = useState(v.heightCm || (lastHeight ? String(lastHeight) : ""));
  const bmi = calcBmi(Number(weight) || null, Number(height) || null);
  const category = bmi ? bmiCategory(bmi, isAdult) : null;

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {e.form && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">{e.form}</p>
      )}

      <section className="space-y-4 rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5">
        <div className="max-w-xs">
          <label htmlFor="measuredOn" className="mb-1 block text-sm text-neutral-300">
            Date <span className="text-[#FFC107]">*</span>
          </label>
          <input id="measuredOn" name="measuredOn" type="date" max={today} defaultValue={v.measuredOn || today} className={inputClass} />
          {e.measuredOn && <p className="mt-1 text-xs text-red-400">{e.measuredOn}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {MEASURE_FIELDS.map((f) => {
            const controlled = f.key === "weightKg" || f.key === "heightCm";
            return (
              <div key={f.key}>
                <label htmlFor={f.key} className="mb-1 block text-sm text-neutral-300">
                  {f.label} <span className="text-neutral-500">({f.unit})</span>
                </label>
                {controlled ? (
                  <input
                    id={f.key} name={f.key} inputMode="decimal"
                    value={f.key === "weightKg" ? weight : height}
                    onChange={(ev) => (f.key === "weightKg" ? setWeight(ev.target.value) : setHeight(ev.target.value))}
                    className={inputClass}
                  />
                ) : (
                  <input id={f.key} name={f.key} inputMode="decimal" defaultValue={v[f.key]} className={inputClass} />
                )}
                {e[f.key] && <p className="mt-1 text-xs text-red-400">{e[f.key]}</p>}
              </div>
            );
          })}
        </div>

        <div className="rounded-lg border border-[#FFC107]/30 bg-[#FFC107]/5 px-4 py-3 text-sm">
          BMI:{" "}
          {bmi ? (
            <>
              <span className="text-lg font-bold text-white">{bmi}</span>{" "}
              {category && <span className={`ml-2 rounded px-2 py-0.5 text-xs font-semibold ${category.style}`}>{category.label}</span>}
            </>
          ) : (
            <span className="text-neutral-500">enter weight and height</span>
          )}
        </div>

        <div>
          <label htmlFor="notes" className="mb-1 block text-sm text-neutral-300">Notes (optional)</label>
          <textarea id="notes" name="notes" rows={2} defaultValue={v.notes} className={inputClass} />
        </div>
      </section>

      <div className="flex justify-end gap-3">
        <Link href={cancelHref} className="rounded-lg border border-neutral-700 px-5 py-2.5 text-sm font-semibold text-neutral-300 hover:bg-white/5">
          Cancel
        </Link>
        <button
          type="submit" disabled={pending}
          style={{ background: "linear-gradient(90deg, #FFC107, #FF8C00)" }}
          className="rounded-lg px-6 py-2.5 text-sm font-extrabold uppercase tracking-wider text-black hover:brightness-110 disabled:opacity-60"
        >
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}