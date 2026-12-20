import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDateTime, formatMobile } from "@/lib/members";
import { istToday } from "@/lib/expenses";
import { loadReminders } from "@/lib/reminders";
import {
  KIND_LABEL, buildMessage, smsLink, whatsappLink, type Kind, type Lang,
} from "@/lib/reminder-messages";
import { ConfirmAction } from "@/components/confirm-action";
import { ReminderButtons } from "./reminder-buttons";
import { markContactVerifiedAction } from "./actions";

export const metadata = { title: "Reminders · GYM360" };

type Props = PageProps<"/reminders">;

const TABS: { key: Kind | "HISTORY"; label: string }[] = [
  { key: "EXPIRING", label: "Expiring" },
  { key: "EXPIRED", label: "Expired" },
  { key: "PAYMENT_DUE", label: "Payment pending" },
  { key: "BIRTHDAY", label: "Birthdays" },
  { key: "ABSENT", label: "Not coming" },
  { key: "ENQUIRY_FOLLOWUP", label: "Enquiries" },
  { key: "HISTORY", label: "History" },
];

export default function RemindersPage(props: Props) {
  return (
    <div>
      <h1 className="text-2xl font-extrabold text-[#FFC107]">Reminders</h1>
      <p className="mb-6 text-sm text-neutral-400">
        Tap WhatsApp or SMS: the message opens ready to send from your phone. Each tap is logged.
      </p>
      <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: Props["searchParams"] }) {
  await connection();
  await requireUser();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "EXPIRING";
  const lang: Lang = sp.lang === "ta" ? "ta" : "en";
  const today = istToday();
  const t = new Date(today + "T00:00:00Z");

  const [lists, todayLogs] = await Promise.all([
    loadReminders(today),
    prisma.reminderLog.findMany({ where: { sentOn: t }, select: { kind: true, memberId: true, enquiryId: true, channel: true } }),
  ]);

  const sent = new Map<string, string[]>();
  for (const l of todayLogs) {
    const k = `${l.kind}:${l.memberId ?? l.enquiryId}`;
    sent.set(k, [...(sent.get(k) ?? []), l.channel === "WHATSAPP" ? "WhatsApp" : "SMS"]);
  }

  const returnTo = `/reminders?tab=${tab}&lang=${lang}`;
  const link = (k: string, l: Lang = lang) => `/reminders?tab=${k}&lang=${l}`;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {TABS.map((tb) => {
            const n = tb.key === "HISTORY" ? null : lists[tb.key].length;
            return (
              <Link
                key={tb.key} href={link(tb.key)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
                  tab === tb.key ? "bg-[#FFC107] text-black" : "border border-neutral-700 text-neutral-300 hover:border-[#FFC107]"
                }`}
              >
                {tb.label}
                {n !== null && n > 0 && <span className="ml-1.5 rounded-full bg-red-500 px-1.5 text-xs text-white">{n}</span>}
              </Link>
            );
          })}
        </div>
        <div className="flex overflow-hidden rounded-lg border border-neutral-700 text-sm">
          <Link href={link(tab, "en")} className={`px-3 py-1.5 ${lang === "en" ? "bg-[#FFC107] font-bold text-black" : "text-neutral-300"}`}>English</Link>
          <Link href={link(tab, "ta")} className={`px-3 py-1.5 ${lang === "ta" ? "bg-[#FFC107] font-bold text-black" : "text-neutral-300"}`}>தமிழ்</Link>
        </div>
      </div>

      {tab === "HISTORY" ? <History /> : (
        lists[tab].length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
            Nobody to remind here today. 🎉
          </div>
        ) : (
          <ul className="space-y-3">
            {lists[tab].map((it) => {
              const message = buildMessage(it.kind, lang, { name: it.name, isMinor: it.isMinor, date: it.date, amount: it.amount });
              const sentWith = sent.get(`${it.kind}:${it.memberId ?? it.enquiryId}`);
              const profile = it.memberId ? `/members/${it.code}` : `/enquiries/${it.code}`;
              const ready = it.mobile && !it.block && it.verified;

              return (
                <li key={`${it.kind}-${it.code}`} className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Link href={profile} className="font-semibold text-white hover:text-[#FFC107]">
                        <span className="font-mono text-xs text-[#FFC107]">{it.code}</span> {it.name}
                      </Link>
                      {it.isMinor && <span className="ml-2 rounded bg-purple-500/15 px-1.5 py-0.5 text-xs text-purple-300">To parent</span>}
                      <p className="text-sm text-neutral-300">{it.detail}</p>
                      {it.mobile && <p className="text-xs text-neutral-500">To: {it.toName} · {formatMobile(it.mobile)}</p>}
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      {sentWith && (
                        <span className="rounded bg-green-500/15 px-2 py-0.5 text-xs text-green-300">
                          ✓ Sent today ({[...new Set(sentWith)].join(", ")})
                        </span>
                      )}
                      {it.block ? (
                        <span className="text-xs text-neutral-500">{it.block}</span>
                      ) : !it.verified && it.memberId ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-yellow-300">Number not verified</span>
                          <ConfirmAction
                            action={markContactVerifiedAction.bind(null, it.memberId, returnTo)}
                            triggerLabel="I confirmed this number"
                            title={`Verify ${it.mobile ? formatMobile(it.mobile) : ""}?`}
                            message={`Only confirm if you have checked with ${it.toName} that this number is correct and they agree to get reminders.`}
                            confirmLabel="Yes, number is verified"
                            small
                          />
                        </div>
                      ) : ready ? (
                        <ReminderButtons
                          whatsappHref={it.canWhatsapp ? whatsappLink(it.mobile!, message) : null}
                          smsHref={it.canSms ? smsLink(it.mobile!, message) : null}
                          payload={{
                            kind: it.kind, memberId: it.memberId, enquiryId: it.enquiryId,
                            toMobile: it.mobile!, toName: it.toName, message,
                          }}
                        />
                      ) : null}
                    </div>
                  </div>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-neutral-500">Message preview</summary>
                    <p className="mt-1 whitespace-pre-wrap rounded-lg bg-black/50 p-3 text-sm text-neutral-200">{message}</p>
                  </details>
                </li>
              );
            })}
          </ul>
        )
      )}
    </>
  );
}

async function History() {
  const logs = await prisma.reminderLog.findMany({ orderBy: { sentAt: "desc" }, take: 100 });
  if (logs.length === 0) {
    return <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">No reminders sent yet.</div>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-[#111111] text-xs uppercase tracking-wider text-neutral-400">
          <tr>
            <th className="px-4 py-3">When</th>
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3">To</th>
            <th className="px-4 py-3">Via</th>
            <th className="px-4 py-3">Message</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-800">
          {logs.map((l) => (
            <tr key={l.id}>
              <td className="px-4 py-3 text-neutral-300">{formatDateTime(l.sentAt)}</td>
              <td className="px-4 py-3 text-neutral-300">{KIND_LABEL[l.kind as Kind]}</td>
              <td className="px-4 py-3 text-neutral-200">{l.toName}<p className="text-xs text-neutral-500">{formatMobile(l.toMobile)}</p></td>
              <td className="px-4 py-3 text-neutral-400">{l.channel === "WHATSAPP" ? "WhatsApp" : "SMS"}</td>
              <td className="max-w-md truncate px-4 py-3 text-neutral-400" title={l.message}>{l.message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}