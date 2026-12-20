"use client";

import { useTransition } from "react";
import { logReminderAction, type LogInput } from "./actions";

type Props = {
  whatsappHref: string | null;
  smsHref: string | null;
  payload: Omit<LogInput, "channel">;
};

export function ReminderButtons({ whatsappHref, smsHref, payload }: Props) {
  const [pending, start] = useTransition();
  const log = (channel: "WHATSAPP" | "SMS") =>
    start(async () => {
      await logReminderAction({ ...payload, channel });
    });

  return (
    <div className="flex items-center gap-2">
      {whatsappHref && (
        <a
          href={whatsappHref} target="_blank" rel="noopener noreferrer" onClick={() => log("WHATSAPP")}
          className="rounded-lg bg-green-500 px-3 py-1.5 text-xs font-bold text-black hover:bg-green-400"
        >
          WhatsApp
        </a>
      )}
      {smsHref && (
        <a
          href={smsHref} onClick={() => log("SMS")}
          className="rounded-lg border border-neutral-600 px-3 py-1.5 text-xs font-semibold text-neutral-200 hover:border-[#FFC107]"
        >
          SMS
        </a>
      )}
      {pending && <span className="text-xs text-neutral-500">Saving…</span>}
    </div>
  );
}