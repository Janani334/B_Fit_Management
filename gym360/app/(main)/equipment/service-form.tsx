"use client";

import { useActionState, useState } from "react";
import { CONDITION_LABEL, SERVICE_TYPE_LABEL } from "@/lib/equipment";
import type { ServiceFormState } from "./service-actions";

type Props = {
  action: (prev: ServiceFormState, fd: FormData) => Promise<ServiceFormState>;
  initialValues: Record<string, string>;
  methods: [string, string][];
  serviceEveryDays: number | null;
};

const input =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]";
const label = "mb-1 block text-xs font-semibold uppercase tracking-wider text-neutral-400";

export function ServiceForm({ action, initialValues, methods, serviceEveryDays }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = state.values ?? initialValues;
  const [addExpense, setAddExpense] = useState(v.addExpense === "on");

  return (
    <form key={JSON.stringify(state.values ?? {})} action={formAction} className="space-y-4">
      <input type="hidden" name="clientRequestId" value={v.clientRequestId} />
      {state.error && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{state.error}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className={label}>Type *</label>
          <select name="type" defaultValue={v.type} className={input}>
            {Object.entries(SERVICE_TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className={label}>Date *</label>
          <input name="servicedOn" type="date" defaultValue={v.servicedOn} max={initialValues.servicedOn} required className={input} />
        </div>
        <div>
          <label className={label}>Condition after *</label>
          <select name="newCondition" defaultValue={v.newCondition} className={input}>
            {Object.entries(CONDITION_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div className="sm:col-span-3">
          <label className={label}>What was done *</label>
          <input name="description" defaultValue={v.description} required placeholder="e.g. Belt lubricated, motor checked" className={input} />
        </div>
        <div>
          <label className={label}>Cost (₹)</label>
          <input name="cost" defaultValue={v.cost} inputMode="decimal" placeholder="0 if free" className={input} />
        </div>
        <div>
          <label className={label}>Vendor / technician</label>
          <input name="vendor" defaultValue={v.vendor} className={input} />
        </div>
        <div>
          <label className={label}>Next service date</label>
          <input name="nextServiceOn" type="date" defaultValue={v.nextServiceOn} className={input} />
          <p className="mt-1 text-xs text-neutral-500">
            {serviceEveryDays ? `Empty = date + ${serviceEveryDays} days` : "Empty = no next date"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-neutral-800 bg-black/40 p-3">
        <label className="flex items-center gap-2 text-sm text-neutral-200">
          <input
            type="checkbox" name="addExpense" defaultChecked={addExpense}
            onChange={(e) => setAddExpense(e.target.checked)}
            className="h-4 w-4 accent-[#FFC107]"
          />
          Also save the cost as an expense
        </label>
        {addExpense && (
          <select name="method" defaultValue={v.method} className="rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white">
            {methods.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        )}
      </div>

      <button type="submit" disabled={pending} className="rounded-lg bg-[#FFC107] px-6 py-2.5 text-sm font-bold text-black disabled:opacity-60">
        {pending ? "Saving…" : "Save record"}
      </button>
    </form>
  );
}