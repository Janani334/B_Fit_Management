"use client";

import { useActionState } from "react";
import { CHANNEL_LABEL } from "@/lib/enquiries";
import type { FollowUpState } from "./actions";

type Props = {
  action: (prev: FollowUpState, fd: FormData) => Promise<FollowUpState>;
  today: string;
};

const input =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]";

export function FollowUpForm({ action, today }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = state.values ?? { channel: "CALL", outcome: "", nextFollowUpOn: "" };

  return (
    <form key={JSON.stringify(state.values ?? {})} action={formAction} className="space-y-3">
      {state.error && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{state.error}</p>
      )}
      <div className="grid gap-3 sm:grid-cols-4">
        <select name="channel" defaultValue={v.channel} className={input}>
          {Object.entries(CHANNEL_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <input name="outcome" defaultValue={v.outcome} required placeholder="What did they say?" className={`${input} sm:col-span-2`} />
        <input name="nextFollowUpOn" type="date" min={today} defaultValue={v.nextFollowUpOn} title="Next follow-up date" className={input} />
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-[#FFC107] px-5 py-2 text-sm font-bold text-black disabled:opacity-60">
          {pending ? "Saving…" : "Save follow-up"}
        </button>
        <span className="text-xs text-neutral-500">Leave the date empty if no next follow-up is needed.</span>
      </div>
    </form>
  );
}