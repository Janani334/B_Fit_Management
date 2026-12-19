"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { formatRupees, rupeesToPaise } from "@/lib/money";
import { METHOD_LABEL, METHODS, type MethodKey } from "@/lib/payments";
import type { RefundFormState } from "./actions";

export type RefundOption = { id: string; label: string; paidPaise: number; cancelled: boolean };

type Props = {
  action: (state: RefundFormState, formData: FormData) => Promise<RefundFormState>;
  memberships: RefundOption[];
  today: string;
  requestId: string;
  cancelHref: string;
};

const inputClass =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-white " +
  "placeholder-neutral-500 outline-none transition focus:border-[#FFC107] focus:ring-2 focus:ring-[#FFC107]/40";

export function RefundForm({ action, memberships, today, requestId, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, { errors: {}, values: {} });
  const e = state.errors;
  const v = state.values;

  const [membershipId, setMembershipId] = useState(memberships[0]?.id ?? "");
  const [method, setMethod] = useState<MethodKey>("CASH");
  const [amount, setAmount] = useState("");
  const selected = memberships.find((m) => m.id === membershipId);
  const amountPaise = rupeesToPaise(amount);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="method" value={method} />

      {e.form && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {e.form}
        </p>
      )}

      <section className="space-y-4 rounded-xl border border-red-500/20 bg-[#111111] p-5">
        <div>
          <label htmlFor="membershipId" className="mb-1 block text-sm text-neutral-300">
            Refund for membership <span className="text-[#FFC107]">*</span>
          </label>
          <select id="membershipId" name="membershipId" value={membershipId} onChange={(ev) => setMembershipId(ev.target.value)} className={inputClass}>
            {memberships.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
          {e.membershipId && <p className="mt-1 text-xs text-red-400">{e.membershipId}</p>}
          {selected && !selected.cancelled && (
            <p className="mt-1 text-xs text-amber-400">
              This membership is still running. After a refund, the member will owe this amount again.
              For a member who is leaving, cancel the membership first.
            </p>
          )}
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="amount" className="text-sm text-neutral-300">
              Refund amount (₹) <span className="text-[#FFC107]">*</span>
            </label>
            {selected && <span className="text-xs text-neutral-500">Paid: {formatRupees(selected.paidPaise)}</span>}
          </div>
          <input id="amount" name="amount" inputMode="decimal" value={amount} onChange={(ev) => setAmount(ev.target.value)} className={inputClass} />
          {e.amount && <p className="mt-1 text-xs text-red-400">{e.amount}</p>}
        </div>

        <div>
          <p className="mb-1 text-sm text-neutral-300">
            Returned by <span className="text-[#FFC107]">*</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {METHODS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                  method === m
                    ? "border-[#FFC107] bg-[#FFC107] text-black"
                    : "border-neutral-700 text-neutral-300 hover:border-[#FFC107] hover:text-[#FFC107]"
                }`}
              >
                {METHOD_LABEL[m]}
              </button>
            ))}
          </div>
          {e.method && <p className="mt-1 text-xs text-red-400">{e.method}</p>}
        </div>

        <div>
          <label htmlFor="refundDate" className="mb-1 block text-sm text-neutral-300">
            Refund date <span className="text-[#FFC107]">*</span>
          </label>
          <input id="refundDate" name="refundDate" type="date" max={today} defaultValue={v.refundDate || today} className={inputClass} />
          {e.refundDate && <p className="mt-1 text-xs text-red-400">{e.refundDate}</p>}
        </div>

        <div>
          <label htmlFor="reason" className="mb-1 block text-sm text-neutral-300">
            Reason <span className="text-[#FFC107]">*</span>
          </label>
          <textarea id="reason" name="reason" rows={2} defaultValue={v.reason} placeholder="e.g. Member moved to another city" className={inputClass} />
          {e.reason && <p className="mt-1 text-xs text-red-400">{e.reason}</p>}
        </div>
      </section>

      <div className="flex justify-end gap-3">
        <Link href={cancelHref} className="rounded-lg border border-neutral-700 px-5 py-2.5 text-sm font-semibold text-neutral-300 hover:bg-white/5">
          Cancel
        </Link>
        <button
          type="submit" disabled={pending}
          className="rounded-lg bg-red-600 px-6 py-2.5 text-sm font-extrabold uppercase tracking-wider text-white hover:bg-red-500 disabled:opacity-60"
        >
          {pending ? "Saving…" : `Save refund${amountPaise ? ` · ${formatRupees(amountPaise)}` : ""}`}
        </button>
      </div>
    </form>
  );
}