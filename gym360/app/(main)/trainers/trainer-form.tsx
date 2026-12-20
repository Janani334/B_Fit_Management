"use client";

import { useActionState } from "react";
import Link from "next/link";
import { GENDER_LABEL } from "@/lib/members";
import type { TrainerFormState } from "./actions";

type Props = {
  action: (prev: TrainerFormState, fd: FormData) => Promise<TrainerFormState>;
  initialValues: Record<string, string>;
  submitLabel: string;
};

const input =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]";
const label = "mb-1 block text-xs font-semibold uppercase tracking-wider text-neutral-400";

export function TrainerForm({ action, initialValues, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = state.values ?? initialValues;

  return (
    <form key={JSON.stringify(v)} action={formAction} className="max-w-2xl space-y-5 rounded-xl border border-[#FFC107]/15 bg-[#111111] p-6">
      {state.error && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{state.error}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={label}>Full name *</label>
          <input name="fullName" defaultValue={v.fullName} required className={input} />
        </div>
        <div>
          <label className={label}>Mobile *</label>
          <input name="mobile" defaultValue={v.mobile} required inputMode="numeric" placeholder="10-digit number" className={input} />
        </div>
        <div>
          <label className={label}>Email</label>
          <input name="email" type="email" defaultValue={v.email} className={input} />
        </div>
        <div>
          <label className={label}>Gender</label>
          <select name="gender" defaultValue={v.gender} className={input}>
            <option value="">—</option>
            {Object.entries(GENDER_LABEL).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label}>Joining date *</label>
          <input name="joinedOn" type="date" defaultValue={v.joinedOn} required className={input} />
        </div>
        <div>
          <label className={label}>Specialisation</label>
          <input name="specialization" defaultValue={v.specialization} placeholder="e.g. Weight loss, Strength, Zumba" className={input} />
        </div>
        <div>
          <label className={label}>Monthly salary (₹)</label>
          <input name="salary" defaultValue={v.salary} inputMode="decimal" placeholder="e.g. 15000" className={input} />
        </div>
        <div className="sm:col-span-2">
          <label className={label}>Notes</label>
          <textarea name="notes" defaultValue={v.notes} rows={3} className={input} />
        </div>
      </div>

      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-[#FFC107] px-6 py-2.5 text-sm font-bold text-black disabled:opacity-60">
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link href="/trainers" className="rounded-lg border border-neutral-600 px-6 py-2.5 text-sm font-semibold text-neutral-200">
          Cancel
        </Link>
      </div>
    </form>
  );
}