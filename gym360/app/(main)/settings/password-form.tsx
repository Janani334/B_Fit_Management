"use client";

import { useActionState } from "react";
import { changePasswordAction, type PasswordState } from "./actions";

const input =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white outline-none focus:border-[#FFC107]";
const label = "mb-1 block text-xs font-semibold uppercase tracking-wider text-neutral-400";

export function PasswordForm() {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePasswordAction, {});
  return (
    <form action={action} className="max-w-md space-y-3">
      {state.error && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{state.error}</p>
      )}
      <div>
        <label className={label}>Current password</label>
        <input name="current" type="password" autoComplete="current-password" required className={input} />
      </div>
      <div>
        <label className={label}>New password (8+ characters)</label>
        <input name="next" type="password" autoComplete="new-password" minLength={8} required className={input} />
      </div>
      <div>
        <label className={label}>New password again</label>
        <input name="confirm" type="password" autoComplete="new-password" minLength={8} required className={input} />
      </div>
      <button type="submit" disabled={pending} className="rounded-lg bg-[#FFC107] px-6 py-2.5 text-sm font-bold text-black disabled:opacity-60">
        {pending ? "Saving…" : "Change password"}
      </button>
      <p className="text-xs text-neutral-500">After changing, all devices are signed out. Sign in again with the new password.</p>
    </form>
  );
}