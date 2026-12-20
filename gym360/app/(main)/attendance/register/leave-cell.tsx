"use client";

import { useState, useTransition } from "react";
import { saveLeaveReasonAction } from "./actions";

const QUICK = ["Sick", "Out of town", "Exam", "Function / event", "Work", "Not informed"];

type Props = {
  memberId: string;
  memberName: string;
  date: string;
  dateLabel: string;
  reason: string | null;
};

export function LeaveCell({ memberId, memberName, date, dateLabel, reason }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(reason ?? "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function save(value: string) {
    setError("");
    start(async () => {
      const r = await saveLeaveReasonAction({ memberId, date, reason: value });
      if (r.error) setError(r.error);
      else setOpen(false);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setText(reason ?? ""); setError(""); setOpen(true); }}
        title={reason ? `Absent – ${reason}` : "Absent – click to add reason"}
        className={`mx-auto flex h-6 w-6 items-center justify-center rounded text-xs font-bold hover:ring-2 hover:ring-[#FFC107] ${
          reason ? "bg-red-500 text-white" : "bg-red-500/20 text-red-400"
        }`}
      >
        ✗
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-2xl border border-[#FFC107]/30 bg-[#111111] p-5 text-left">
            <h3 className="text-lg font-bold text-[#FFC107]">Leave reason</h3>
            <p className="mb-4 text-sm text-neutral-400">{memberName} · {dateLabel}</p>

            <div className="mb-3 flex flex-wrap gap-2">
              {QUICK.map((q) => (
                <button
                  key={q} type="button" onClick={() => setText(q)}
                  className={`rounded-full border px-3 py-1 text-xs ${
                    text === q ? "border-[#FFC107] bg-[#FFC107] font-bold text-black" : "border-neutral-700 text-neutral-300 hover:border-[#FFC107]"
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>

            <input
              value={text} onChange={(e) => setText(e.target.value)} maxLength={100} autoFocus
              placeholder="Type the reason"
              className="w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]"
            />
            {error && <p className="mt-2 text-sm text-red-300">{error}</p>}

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button" disabled={pending || !text.trim()} onClick={() => save(text)}
                className="rounded-lg bg-[#FFC107] px-5 py-2 text-sm font-bold text-black disabled:opacity-50"
              >
                {pending ? "Saving…" : "Save"}
              </button>
              {reason && (
                <button
                  type="button" disabled={pending} onClick={() => save("")}
                  className="rounded-lg border border-red-500/60 px-4 py-2 text-sm font-semibold text-red-300"
                >
                  Remove reason
                </button>
              )}
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-neutral-600 px-4 py-2 text-sm text-neutral-200">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}