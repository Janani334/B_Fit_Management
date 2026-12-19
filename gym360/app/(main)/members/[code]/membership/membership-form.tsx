"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { formatDate, isValidIsoDate } from "@/lib/members";
import { formatRupees, paiseToInput, rupeesToPaise } from "@/lib/money";
import { durationLabel, membershipEndDate, type Unit } from "@/lib/plans";
import type { MembershipFormState } from "./actions";

export type PlanOption = {
  id: string;
  name: string;
  durationValue: number;
  durationUnit: Unit;
  defaultFeePaise: number;
};

type Props = {
  action: (state: MembershipFormState, formData: FormData) => Promise<MembershipFormState>;
  plans: PlanOption[];
  defaultStart: string;
  cancelHref: string;
};

const inputClass =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-white " +
  "placeholder-neutral-500 outline-none transition focus:border-[#FFC107] focus:ring-2 focus:ring-[#FFC107]/40";

function showDate(iso: string) {
  return formatDate(new Date(`${iso}T00:00:00Z`));
}

export function MembershipForm({ action, plans, defaultStart, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, { errors: {}, values: {} });
  const e = state.errors;

  const [planId, setPlanId] = useState(plans[0]?.id ?? "");
  const [startDate, setStartDate] = useState(defaultStart);
  const [fee, setFee] = useState(plans[0] ? paiseToInput(plans[0].defaultFeePaise) : "");
  const [discount, setDiscount] = useState("");

  const plan = plans.find((p) => p.id === planId);
  const endDate =
    plan && isValidIsoDate(startDate) ? membershipEndDate(startDate, plan.durationValue, plan.durationUnit) : null;

  const feePaise = rupeesToPaise(fee);
  const discountPaise = discount === "" ? 0 : rupeesToPaise(discount);
  const finalPaise =
    feePaise !== null && discountPaise !== null && discountPaise <= feePaise ? feePaise - discountPaise : null;

  function choosePlan(id: string) {
    setPlanId(id);
    const chosen = plans.find((p) => p.id === id);
    if (chosen) setFee(paiseToInput(chosen.defaultFeePaise));
  }

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {e.form && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {e.form}
        </p>
      )}

      <section className="space-y-4 rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5">
        <div>
          <label htmlFor="planId" className="mb-1 block text-sm text-neutral-300">
            Plan <span className="text-[#FFC107]">*</span>
          </label>
          <select id="planId" name="planId" value={planId} onChange={(ev) => choosePlan(ev.target.value)} className={inputClass}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {durationLabel(p.durationValue, p.durationUnit)} · {formatRupees(p.defaultFeePaise)}
              </option>
            ))}
          </select>
          {e.planId && <p className="mt-1 text-xs text-red-400">{e.planId}</p>}
        </div>

        <div>
          <label htmlFor="startDate" className="mb-1 block text-sm text-neutral-300">
            Start date <span className="text-[#FFC107]">*</span>
          </label>
          <input
            id="startDate" name="startDate" type="date" value={startDate}
            onChange={(ev) => setStartDate(ev.target.value)} className={inputClass}
          />
          {e.startDate && <p className="mt-1 text-xs text-red-400">{e.startDate}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="fee" className="mb-1 block text-sm text-neutral-300">
              Fee (₹) <span className="text-[#FFC107]">*</span>
            </label>
            <input id="fee" name="fee" inputMode="decimal" value={fee} onChange={(ev) => setFee(ev.target.value)} className={inputClass} />
            {e.fee && <p className="mt-1 text-xs text-red-400">{e.fee}</p>}
          </div>
          <div>
            <label htmlFor="discount" className="mb-1 block text-sm text-neutral-300">Discount (₹)</label>
            <input
              id="discount" name="discount" inputMode="decimal" placeholder="0"
              value={discount} onChange={(ev) => setDiscount(ev.target.value)} className={inputClass}
            />
            {e.discount && <p className="mt-1 text-xs text-red-400">{e.discount}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="notes" className="mb-1 block text-sm text-neutral-300">Notes (optional)</label>
          <textarea id="notes" name="notes" rows={2} className={inputClass} />
        </div>
      </section>

      {/* Live summary */}
      <section className="rounded-xl border border-[#FFC107]/40 bg-[#FFC107]/5 p-5 text-sm">
        <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#FFC107]">Summary</h2>
        <div className="grid grid-cols-2 gap-y-2">
          <span className="text-neutral-400">Plan</span>
          <span className="text-right text-white">{plan ? plan.name : "—"}</span>
          <span className="text-neutral-400">Starts</span>
          <span className="text-right text-white">{isValidIsoDate(startDate) ? showDate(startDate) : "—"}</span>
          <span className="text-neutral-400">Expires</span>
          <span className="text-right font-semibold text-[#FFC107]">{endDate ? showDate(endDate) : "—"}</span>
          <span className="text-neutral-400">Final fee</span>
          <span className="text-right text-lg font-extrabold text-white">
            {finalPaise !== null ? formatRupees(finalPaise) : "—"}
          </span>
        </div>
        <p className="mt-3 text-xs text-neutral-500">Payments are recorded separately in Phase 4.</p>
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
          {pending ? "Saving…" : "Save membership"}
        </button>
      </div>
    </form>
  );
}