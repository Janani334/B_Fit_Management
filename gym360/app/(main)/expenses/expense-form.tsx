"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { EXPENSE_CATEGORY_LABEL } from "@/lib/expenses";
import { createExpenseAction, type ExpenseFormState } from "./actions";

type Props = {
  initialValues: Record<string, string>;
  methods: [string, string][];
  trainers: { id: string; label: string }[];
};

const input =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]";
const label = "mb-1 block text-xs font-semibold uppercase tracking-wider text-neutral-400";

export function ExpenseForm({ initialValues, methods, trainers }: Props) {
  const [state, formAction, pending] = useActionState<ExpenseFormState, FormData>(createExpenseAction, {});
  const v = state.values ?? initialValues;
  const [category, setCategory] = useState(v.category);

  return (
    <form key={JSON.stringify(state.values ?? {})} action={formAction} className="max-w-2xl space-y-5 rounded-xl border border-[#FFC107]/15 bg-[#111111] p-6">
      <input type="hidden" name="clientRequestId" value={v.clientRequestId} />
      {state.error && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{state.error}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label}>Category *</label>
          <select name="category" defaultValue={v.category} onChange={(e) => setCategory(e.target.value)} required className={input}>
            <option value="">— Choose —</option>
            {Object.entries(EXPENSE_CATEGORY_LABEL).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label}>Amount (₹) *</label>
          <input name="amount" defaultValue={v.amount} required inputMode="decimal" placeholder="e.g. 2500" className={input} />
        </div>

        {category === "SALARY" && (
          <div className="sm:col-span-2">
            <label className={label}>Trainer (for salary)</label>
            <select name="trainerId" defaultValue={v.trainerId} className={input}>
              <option value="">— Not a trainer / other staff —</option>
              {trainers.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
        )}

        <div className="sm:col-span-2">
          <label className={label}>Description *</label>
          <input name="description" defaultValue={v.description} required placeholder="e.g. December rent, Treadmill belt repair" className={input} />
        </div>
        <div>
          <label className={label}>Date *</label>
          <input name="spentOn" type="date" defaultValue={v.spentOn} max={initialValues.spentOn} required className={input} />
        </div>
        <div>
          <label className={label}>Paid by *</label>
          <select name="method" defaultValue={v.method} required className={input}>
            {methods.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className={label}>Paid to</label>
          <input name="paidTo" defaultValue={v.paidTo} placeholder="Shop / person name" className={input} />
        </div>
        <div>
          <label className={label}>Reference / bill no.</label>
          <input name="referenceNo" defaultValue={v.referenceNo} placeholder="UPI ref, bill no." className={input} />
        </div>
        <div className="sm:col-span-2">
          <label className={label}>Notes</label>
          <textarea name="notes" defaultValue={v.notes} rows={2} className={input} />
        </div>
      </div>

      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-[#FFC107] px-6 py-2.5 text-sm font-bold text-black disabled:opacity-60">
          {pending ? "Saving…" : "Save expense"}
        </button>
        <Link href="/expenses" className="rounded-lg border border-neutral-600 px-6 py-2.5 text-sm font-semibold text-neutral-200">
          Cancel
        </Link>
      </div>
    </form>
  );
}