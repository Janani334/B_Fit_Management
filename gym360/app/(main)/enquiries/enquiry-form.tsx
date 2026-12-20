"use client";

import { useActionState } from "react";
import Link from "next/link";
import { GENDER_LABEL } from "@/lib/members";
import { SOURCE_LABEL } from "@/lib/enquiries";
import type { EnquiryFormState } from "./actions";

type Props = {
  action: (prev: EnquiryFormState, fd: FormData) => Promise<EnquiryFormState>;
  initialValues: Record<string, string>;
  submitLabel: string;
  cancelHref: string;
};

const input =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]";
const label = "mb-1 block text-xs font-semibold uppercase tracking-wider text-neutral-400";

export function EnquiryForm({ action, initialValues, submitLabel, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = state.values ?? initialValues;

  return (
    <form key={JSON.stringify(v)} action={formAction} className="max-w-3xl space-y-5 rounded-xl border border-[#FFC107]/15 bg-[#111111] p-6">
      {state.error && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{state.error}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className={label}>Name *</label>
          <input name="fullName" defaultValue={v.fullName} required className={input} />
        </div>
        <div>
          <label className={label}>Mobile *</label>
          <input name="mobile" defaultValue={v.mobile} required inputMode="numeric" placeholder="10-digit number" className={input} />
        </div>
        <div>
          <label className={label}>Gender</label>
          <select name="gender" defaultValue={v.gender} className={input}>
            <option value="">—</option>
            {Object.entries(GENDER_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className={label}>Age</label>
          <input name="age" type="number" min={1} max={100} defaultValue={v.age} className={input} />
        </div>
        <div>
          <label className={label}>Parent / guardian name</label>
          <input name="guardianName" defaultValue={v.guardianName} placeholder="Required if under 18" className={input} />
        </div>
        <div>
          <label className={label}>Interested in</label>
          <input name="interestedIn" defaultValue={v.interestedIn} placeholder="e.g. Weight loss" className={input} />
        </div>
        <div>
          <label className={label}>Plan asked about</label>
          <input name="planInterest" defaultValue={v.planInterest} placeholder="e.g. 3 Months" className={input} />
        </div>
        <div>
          <label className={label}>Next follow-up</label>
          <input name="nextFollowUpOn" type="date" defaultValue={v.nextFollowUpOn} className={input} />
        </div>
        <div>
          <label className={label}>Heard about us *</label>
          <select name="source" defaultValue={v.source} className={input}>
            {Object.entries(SOURCE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className={label}>Referred by</label>
          <input name="referredBy" defaultValue={v.referredBy} placeholder="Member name / GYM ID (if referral)" className={input} />
        </div>
        <div className="sm:col-span-3">
          <label className={label}>Notes</label>
          <textarea name="notes" defaultValue={v.notes} rows={2} className={input} />
        </div>
      </div>

      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-[#FFC107] px-6 py-2.5 text-sm font-bold text-black disabled:opacity-60">
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link href={cancelHref} className="rounded-lg border border-neutral-600 px-6 py-2.5 text-sm font-semibold text-neutral-200">
          Cancel
        </Link>
      </div>
    </form>
  );
}