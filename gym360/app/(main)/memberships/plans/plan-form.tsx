"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { PLAN_PRESETS, durationLabel, type Unit } from "@/lib/plans";
import type { PlanFormState } from "./actions";

type Props = {
  action: (state: PlanFormState, formData: FormData) => Promise<PlanFormState>;
  initialValues?: Record<string, string>;
  isEdit: boolean;
};

const inputClass =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-white " +
  "placeholder-neutral-500 outline-none transition focus:border-[#FFC107] focus:ring-2 focus:ring-[#FFC107]/40";

export function PlanForm({ action, initialValues, isEdit }: Props) {
  const [state, formAction, pending] = useActionState(action, {
    errors: {},
    values: initialValues ?? {},
  });
  const v = state.values;
  const e = state.errors;

  const [name, setName] = useState(initialValues?.name ?? "");
  const [durationValue, setDurationValue] = useState(initialValues?.durationValue ?? "");
  const [durationUnit, setDurationUnit] = useState<Unit>(
    initialValues?.durationUnit === "DAY" ? "DAY" : "MONTH"
  );

  const preview =
    Number.isInteger(Number(durationValue)) && Number(durationValue) > 0
      ? durationLabel(Number(durationValue), durationUnit)
      : null;

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {e.form && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {e.form}
        </p>
      )}

      {!isEdit && (
        <div>
          <p className="mb-2 text-xs uppercase tracking-wider text-neutral-500">Quick fill</p>
          <div className="flex flex-wrap gap-2">
            {PLAN_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setName(p.name);
                  setDurationValue(String(p.value));
                  setDurationUnit(p.unit);
                }}
                className="rounded-full border border-[#FFC107]/50 px-3 py-1 text-xs font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-black"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <label htmlFor="name" className="mb-1 block text-sm text-neutral-300">
          Plan name <span className="text-[#FFC107]">*</span>
        </label>
        <input id="name" name="name" value={name} onChange={(ev) => setName(ev.target.value)} placeholder="e.g. 3 Months" className={inputClass} />
        {e.name && <p className="mt-1 text-xs text-red-400">{e.name}</p>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="durationValue" className="mb-1 block text-sm text-neutral-300">
            Length <span className="text-[#FFC107]">*</span>
          </label>
          <input
            id="durationValue" name="durationValue" type="number" min={1} inputMode="numeric"
            value={durationValue} onChange={(ev) => setDurationValue(ev.target.value)} className={inputClass}
          />
          {e.durationValue && <p className="mt-1 text-xs text-red-400">{e.durationValue}</p>}
        </div>
        <div>
          <label htmlFor="durationUnit" className="mb-1 block text-sm text-neutral-300">Unit</label>
          <select
            id="durationUnit" name="durationUnit" value={durationUnit}
            onChange={(ev) => setDurationUnit(ev.target.value === "DAY" ? "DAY" : "MONTH")} className={inputClass}
          >
            <option value="DAY">Days</option>
            <option value="MONTH">Months</option>
          </select>
          {e.durationUnit && <p className="mt-1 text-xs text-red-400">{e.durationUnit}</p>}
        </div>
      </div>
      {preview && <p className="-mt-2 text-xs text-neutral-500">Plan length: {preview}</p>}

      <div>
        <label htmlFor="fee" className="mb-1 block text-sm text-neutral-300">
          Fee (₹) <span className="text-[#FFC107]">*</span>
        </label>
        <input id="fee" name="fee" inputMode="decimal" defaultValue={v.fee} placeholder="e.g. 2500" className={inputClass} />
        {e.fee && <p className="mt-1 text-xs text-red-400">{e.fee}</p>}
      </div>

      <div>
        <label htmlFor="description" className="mb-1 block text-sm text-neutral-300">Description (optional)</label>
        <textarea id="description" name="description" rows={2} defaultValue={v.description} className={inputClass} />
      </div>

      <div className="flex gap-2">
        <button
          type="submit" disabled={pending}
          style={{ background: "linear-gradient(90deg, #FFC107, #FF8C00)" }}
          className="flex-1 rounded-lg px-4 py-2.5 text-sm font-extrabold uppercase tracking-wider text-black hover:brightness-110 disabled:opacity-60"
        >
          {pending ? "Saving…" : isEdit ? "Save changes" : "Add plan"}
        </button>
        {isEdit && (
          <Link href="/memberships/plans" className="rounded-lg border border-neutral-700 px-4 py-2.5 text-sm text-neutral-300 hover:bg-white/5">
            Cancel
          </Link>
        )}
      </div>

      {isEdit && (
        <p className="text-xs text-neutral-500">
          Changing a plan only affects new memberships. Existing memberships keep their original fee and length.
        </p>
      )}
    </form>
  );
}