"use client";

import { useActionState, useState } from "react";

export type ConfirmState = { error: string | null };

type Props = {
  action: (state: ConfirmState, formData: FormData) => Promise<ConfirmState>;
  triggerLabel: string;
  title: string;
  message: string;
  confirmLabel: string;
  askReason?: boolean;
  danger?: boolean;
  small?: boolean;
};

export function ConfirmAction({
  action, triggerLabel, title, message, confirmLabel, askReason = false, danger = false, small = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(action, { error: null });

  const size = small ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm";
  const triggerClass = danger
    ? `rounded-lg border border-red-500/60 font-semibold text-red-300 transition hover:bg-red-500 hover:text-white ${size}`
    : `rounded-lg border border-[#FFC107]/60 font-semibold text-[#FFC107] transition hover:bg-[#FFC107] hover:text-black ${size}`;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={triggerClass}>
        {triggerLabel}
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <form action={formAction} className="w-full max-w-md rounded-xl border border-[#FFC107]/30 bg-[#111111] p-6 shadow-2xl">
            <h2 className={`text-lg font-bold ${danger ? "text-red-300" : "text-[#FFC107]"}`}>{title}</h2>
            <p className="mt-2 text-sm text-neutral-300">{message}</p>

            {askReason && (
              <div className="mt-4">
                <label htmlFor="reason" className="mb-1 block text-sm text-neutral-300">
                  Reason <span className="text-[#FFC107]">*</span>
                </label>
                <textarea
                  id="reason" name="reason" rows={2} autoFocus
                  placeholder="e.g. Moved to another city"
                  className="w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white outline-none focus:border-[#FFC107]"
                />
              </div>
            )}

            {state.error && (
              <p role="alert" className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                {state.error}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button" onClick={() => setOpen(false)} disabled={pending}
                className="rounded-lg border border-neutral-700 px-4 py-2 text-sm text-neutral-300 hover:bg-white/5"
              >
                Go back
              </button>
              <button
                type="submit" disabled={pending}
                className={`rounded-lg px-4 py-2 text-sm font-bold disabled:opacity-60 ${
                  danger ? "bg-red-600 text-white hover:bg-red-500" : "bg-[#FFC107] text-black hover:brightness-110"
                }`}
              >
                {pending ? "Please wait…" : confirmLabel}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}