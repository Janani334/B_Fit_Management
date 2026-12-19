"use client";

import { useActionState } from "react";
import type { FirstTimeState } from "./actions";

type Props = { action: (state: FirstTimeState, formData: FormData) => Promise<FirstTimeState> };

const inputClass =
  "w-full rounded-xl border border-neutral-700 bg-black/60 px-4 py-3.5 text-lg text-white " +
  "placeholder-neutral-500 outline-none focus:border-[#FFC107] focus:ring-2 focus:ring-[#FFC107]/40";

export function FirstTimeForm({ action }: Props) {
  const [state, formAction, pending] = useActionState(action, { error: null });

  return (
    <form action={formAction} className="space-y-4 rounded-2xl border border-[#FFC107]/30 bg-[#111111] p-5">
      <div>
        <p className="text-lg font-bold text-white">First time on this phone?</p>
        <p className="text-sm text-neutral-400">Verify once. Next time it&apos;s just one tap.</p>
      </div>

      <div>
        <label htmlFor="mobile" className="mb-1 block text-sm text-neutral-300">Registered mobile number</label>
        <input id="mobile" name="mobile" type="tel" inputMode="numeric" autoComplete="tel" placeholder="98765 43210" className={inputClass} />
      </div>

      <div>
        <label htmlFor="dob" className="mb-1 block text-sm text-neutral-300">Member&apos;s date of birth</label>
        <input id="dob" name="dob" type="date" className={inputClass} />
        <p className="mt-1 text-xs text-neutral-500">Parents: enter your child&apos;s date of birth.</p>
      </div>

      {state.error && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {state.error}
        </p>
      )}

      <button
        type="submit" disabled={pending}
        style={{ background: "linear-gradient(90deg, #FFC107, #FF8C00)" }}
        className="w-full rounded-xl px-4 py-4 text-lg font-extrabold uppercase tracking-wider text-black disabled:opacity-60"
      >
        {pending ? "Checking…" : "Verify & check in"}
      </button>
    </form>
  );
}