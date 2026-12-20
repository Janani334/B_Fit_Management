"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CONDITION_LABEL, EQUIPMENT_TYPE_LABEL } from "@/lib/equipment";
import type { EquipmentFormState } from "./actions";

type Props = {
  action: (prev: EquipmentFormState, fd: FormData) => Promise<EquipmentFormState>;
  initialValues: Record<string, string>;
  submitLabel: string;
};

const input =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]";
const label = "mb-1 block text-xs font-semibold uppercase tracking-wider text-neutral-400";

export function EquipmentForm({ action, initialValues, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = state.values ?? initialValues;

  return (
    <form key={JSON.stringify(v)} action={formAction} className="max-w-3xl space-y-6 rounded-xl border border-[#FFC107]/15 bg-[#111111] p-6">
      {state.error && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{state.error}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className={label}>Name *</label>
          <input name="name" defaultValue={v.name} required placeholder="e.g. Treadmill, Leg press, Dumbbell set 2–20 kg" className={input} />
        </div>
        <div>
          <label className={label}>Type *</label>
          <select name="type" defaultValue={v.type} required className={input}>
            <option value="">— Choose —</option>
            {Object.entries(EQUIPMENT_TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className={label}>Brand</label>
          <input name="brand" defaultValue={v.brand} className={input} />
        </div>
        <div>
          <label className={label}>Model</label>
          <input name="modelName" defaultValue={v.modelName} className={input} />
        </div>
        <div>
          <label className={label}>Serial no.</label>
          <input name="serialNo" defaultValue={v.serialNo} className={input} />
        </div>
        <div>
          <label className={label}>Quantity *</label>
          <input name="quantity" type="number" min={1} max={1000} defaultValue={v.quantity} required className={input} />
        </div>
        <div>
          <label className={label}>Location</label>
          <input name="location" defaultValue={v.location} placeholder="e.g. Cardio area" className={input} />
        </div>
        <div>
          <label className={label}>Condition *</label>
          <select name="condition" defaultValue={v.condition} required className={input}>
            {Object.entries(CONDITION_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
      </div>

      <div>
        <p className="mb-3 text-sm font-bold text-[#FFC107]">Purchase &amp; warranty</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className={label}>Purchase date</label>
            <input name="purchasedOn" type="date" defaultValue={v.purchasedOn} className={input} />
          </div>
          <div>
            <label className={label}>Price (₹)</label>
            <input name="purchasePrice" defaultValue={v.purchasePrice} inputMode="decimal" className={input} />
          </div>
          <div>
            <label className={label}>Warranty until</label>
            <input name="warrantyUntil" type="date" defaultValue={v.warrantyUntil} className={input} />
          </div>
        </div>
      </div>

      <div>
        <p className="mb-3 text-sm font-bold text-[#FFC107]">Service</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className={label}>Service every (days)</label>
            <input name="serviceEveryDays" type="number" min={1} defaultValue={v.serviceEveryDays} placeholder="e.g. 90" className={input} />
          </div>
          <div>
            <label className={label}>Next service date</label>
            <input name="nextServiceOn" type="date" defaultValue={v.nextServiceOn} className={input} />
          </div>
        </div>
        <p className="mt-2 text-xs text-neutral-500">Leave the next date empty and it will be counted from today.</p>
      </div>

      <div>
        <label className={label}>Notes</label>
        <textarea name="notes" defaultValue={v.notes} rows={2} className={input} />
      </div>

      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-[#FFC107] px-6 py-2.5 text-sm font-bold text-black disabled:opacity-60">
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link href="/equipment" className="rounded-lg border border-neutral-600 px-6 py-2.5 text-sm font-semibold text-neutral-200">
          Cancel
        </Link>
      </div>
    </form>
  );
}