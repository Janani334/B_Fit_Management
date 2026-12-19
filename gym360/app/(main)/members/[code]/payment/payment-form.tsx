"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { formatRupees, paiseToInput, rupeesToPaise } from "@/lib/money";
import { METHOD_LABEL, METHODS, type MethodKey } from "@/lib/payments";
import type { PaymentFormState } from "./actions";

export type MembershipOption = { id: string; label: string; balancePaise: number };

type Props = {
  action: (state: PaymentFormState, formData: FormData) => Promise<PaymentFormState>;
  memberships: MembershipOption[];
  today: string;
  requestId: string;
  cancelHref: string;
};

const inputClass =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-white " +
  "placeholder-neutral-500 outline-none transition focus:border-[#FFC107] focus:ring-2 focus:ring-[#FFC107]/40";

const REFERENCE_LABEL: Record<MethodKey, string> = {
  CASH: "Reference (optional)",
  UPI: "UPI transaction ID",
  BANK_TRANSFER: "Bank transfer reference / UTR",
  CARD: "Card transaction / approval number",
  OTHER: "Reference",
};

export function PaymentForm({ action, memberships, today, requestId, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, { errors: {}, values: {} });
  const e = state.errors;

  const [membershipId, setMembershipId] = useState(memberships[0]?.id ?? "");
  const selected = memberships.find((m) => m.id === membershipId);
  const [amount, setAmount] = useState(selected ? paiseToInput(selected.balancePaise) : "");
  const [method, setMethod] = useState<MethodKey>("CASH");

  const amountPaise = rupeesToPaise(amount);
  const remaining =
    selected && amountPaise !== null && amountPaise <= selected.balancePaise
      ? selected.balancePaise - amountPaise
      : null;

  function chooseMembership(id: string) {
    setMembershipId(id);
    const m = memberships.find((x) => x.id === id);
    if (m) setAmount(paiseToInput(m.balancePaise));
  }

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="method" value={method} />

      {e.form && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {e.form}
        </p>
      )}

      <section className="space-y-4 rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5">
        <div>
          <label htmlFor="membershipId" className="mb-1 block text-sm text-neutral-300">
            For membership <span className="text-[#FFC107]">*</span>
          </label>
          <select id="membershipId" name="membershipId" value={membershipId} onChange={(ev) => chooseMembership(ev.target.value)} className={inputClass}>
            {memberships.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
          {e.membershipId && <p className="mt-1 text-xs text-red-400">{e.membershipId}</p>}
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="amount" className="text-sm text-neutral-300">
              Amount (₹) <span className="text-[#FFC107]">*</span>
            </label>
            {selected && (
              <button
                type="button"
                onClick={() => setAmount(paiseToInput(selected.balancePaise))}
                className="text-xs font-semibold text-[#FFC107] hover:underline"
              >
                Full balance: {formatRupees(selected.balancePaise)}
              </button>
            )}
          </div>
          <input id="amount" name="amount" inputMode="decimal" value={amount} onChange={(ev) => setAmount(ev.target.value)} className={inputClass} />
          {e.amount && <p className="mt-1 text-xs text-red-400">{e.amount}</p>}
          {!e.amount && remaining !== null && (
            <p className="mt-1 text-xs text-neutral-500">
              {remaining === 0 ? "This pays the membership in full." : `Balance after this payment: ${formatRupees(remaining)}`}
            </p>
          )}
        </div>

        <div>
          <p className="mb-1 text-sm text-neutral-300">
            Paid by <span className="text-[#FFC107]">*</span>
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

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="paymentDate" className="mb-1 block text-sm text-neutral-300">
              Payment date <span className="text-[#FFC107]">*</span>
            </label>
            <input id="paymentDate" name="paymentDate" type="date" max={today} defaultValue={state.values.paymentDate || today} className={inputClass} />
            {e.paymentDate && <p className="mt-1 text-xs text-red-400">{e.paymentDate}</p>}
          </div>
          <div>
            <label htmlFor="reference" className="mb-1 block text-sm text-neutral-300">{REFERENCE_LABEL[method]}</label>
            <input id="reference" name="reference" defaultValue={state.values.reference} className={inputClass} />
          </div>
        </div>

        <div>
          <label htmlFor="notes" className="mb-1 block text-sm text-neutral-300">Notes (optional)</label>
          <textarea id="notes" name="notes" rows={2} defaultValue={state.values.notes} className={inputClass} />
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
          {pending ? "Saving…" : `Save payment${amountPaise ? ` · ${formatRupees(amountPaise)}` : ""}`}
        </button>
      </div>
    </form>
  );
}