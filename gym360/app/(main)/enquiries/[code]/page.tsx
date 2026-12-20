import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { GENDER_LABEL, formatDate, formatDateTime, formatMobile } from "@/lib/members";
import { istToday } from "@/lib/expenses";
import {
  CHANNEL_LABEL, ENQ_STATUS_LABEL, ENQ_STATUS_STYLE, SOURCE_LABEL,
  type ChannelKey, type EnqStatusKey, type SourceKey,
} from "@/lib/enquiries";
import { ConfirmAction } from "@/components/confirm-action";
import { FollowUpForm } from "../followup-form";
import {
  addFollowUpAction, archiveEnquiryAction, markJoinedAction, notInterestedAction,
  reopenEnquiryAction, restoreEnquiryAction,
} from "../actions";

export const metadata = { title: "Enquiry · GYM360" };

type Props = PageProps<"/enquiries/[code]">;

const SAVED: Record<string, string> = {
  "1": "Enquiry saved.",
  followup: "Follow-up saved.",
  joined: "Marked as joined. 🎉",
};

export default function EnquiryPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
      <Content params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: { params: Props["params"]; searchParams: Props["searchParams"] }) {
  await connection();
  await requireUser();
  const { code } = await params;
  const sp = await searchParams;
  const today = istToday();

  const e = await prisma.enquiry.findUnique({
    where: { enquiryCode: code },
    include: {
      member: { select: { memberCode: true, fullName: true } },
      followUps: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!e) notFound();

  const sameMobile = await prisma.member.findMany({
    where: { deletedAt: null, contact: { primaryMobile: e.mobile } },
    select: { memberCode: true, fullName: true },
    take: 10,
  });

  const open = e.status === "NEW" || e.status === "FOLLOW_UP";
  const saved = typeof sp.saved === "string" ? SAVED[sp.saved] : undefined;
  const joinErr = typeof sp.joinErr === "string" ? sp.joinErr : "";

  const info: [string, string][] = [
    ["Mobile", formatMobile(e.mobile) + (e.isMinor && e.guardianName ? ` (parent/guardian: ${e.guardianName})` : "")],
    ["Gender", e.gender ? GENDER_LABEL[e.gender] : "—"],
    ["Age", e.age !== null ? `${e.age}${e.isMinor ? " (minor)" : ""}` : "—"],
    ["Interested in", e.interestedIn ?? "—"],
    ["Plan asked about", e.planInterest ?? "—"],
    ["Heard about us", SOURCE_LABEL[e.source as SourceKey] + (e.referredBy ? ` · ${e.referredBy}` : "")],
    ["Enquired on", formatDate(e.createdAt)],
    ["Next follow-up", e.nextFollowUpOn ? formatDate(e.nextFollowUpOn) : "—"],
  ];

  return (
    <div className="space-y-6">
      {saved && <p className="rounded-lg border border-green-500/40 bg-green-500/10 px-4 py-2 text-sm text-green-300">{saved}</p>}
      {e.deletedAt && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">This enquiry is archived.</p>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/enquiries" className="text-sm text-neutral-400 hover:text-[#FFC107]">← Enquiries</Link>
          <h1 className="text-2xl font-extrabold text-white">
            <span className="font-mono text-base text-[#FFC107]">{e.enquiryCode}</span> {e.fullName}
          </h1>
          <span className={`mt-1 inline-block rounded px-2 py-0.5 text-xs ${ENQ_STATUS_STYLE[e.status as EnqStatusKey]}`}>
            {ENQ_STATUS_LABEL[e.status as EnqStatusKey]}
          </span>
          {e.closedReason && <span className="ml-2 text-xs text-neutral-400">Reason: {e.closedReason}</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`tel:+91${e.mobile}`} className="rounded-lg border border-neutral-600 px-4 py-2 text-sm font-semibold text-neutral-200 hover:border-[#FFC107]">
            📞 Call
          </a>
          <a href={`https://wa.me/91${e.mobile}`} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-green-600/60 px-4 py-2 text-sm font-semibold text-green-300 hover:bg-green-600/20">
            WhatsApp
          </a>
          {e.deletedAt ? (
            <ConfirmAction
              action={restoreEnquiryAction.bind(null, e.enquiryCode)}
              triggerLabel="Restore"
              title={`Restore ${e.fullName}?`}
              message="The enquiry will appear in the lists again."
              confirmLabel="Yes, restore"
            />
          ) : (
            <>
              <Link href={`/enquiries/${e.enquiryCode}/edit`} className="rounded-lg border border-[#FFC107]/60 px-4 py-2 text-sm font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-black">
                Edit
              </Link>
              <ConfirmAction
                action={archiveEnquiryAction.bind(null, e.enquiryCode)}
                triggerLabel="Delete"
                title={`Delete enquiry ${e.enquiryCode}?`}
                message="It will be archived and hidden from the lists. You can restore it later."
                confirmLabel="Yes, archive"
                askReason
                danger
              />
            </>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-[#FFC107]">Details</h2>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {info.map(([k, val]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-neutral-800 pb-2 text-sm">
                <dt className="text-neutral-400">{k}</dt>
                <dd className="text-right text-neutral-100">{val}</dd>
              </div>
            ))}
          </dl>
          {e.notes && <p className="mt-4 text-sm text-neutral-300">{e.notes}</p>}
        </section>

        <section className="rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-5">
          <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-[#FFC107]">Membership</h2>
          {e.member ? (
            <p className="text-sm text-neutral-200">
              Joined as{" "}
              <Link href={`/members/${e.member.memberCode}`} className="font-semibold text-green-300 hover:underline">
                {e.member.memberCode} {e.member.fullName}
              </Link>
            </p>
          ) : open && !e.deletedAt ? (
            <>
              <p className="mb-3 text-xs text-neutral-400">
                When they join: first{" "}
                <Link href="/members/new" target="_blank" className="text-[#FFC107] underline">add them as a member</Link>
                , then enter their GYM ID here.
              </p>
              {joinErr && <p className="mb-2 rounded border border-red-500/40 bg-red-500/10 px-2 py-1 text-xs text-red-300">{joinErr}</p>}
              <form action={markJoinedAction.bind(null, e.enquiryCode)} className="flex gap-2">
                <input
                  name="memberCode" placeholder="GYM0003" required
                  className="w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm uppercase text-white outline-none focus:border-[#FFC107]"
                />
                <button type="submit" className="rounded-lg bg-green-500 px-4 py-2 text-sm font-bold text-black">Joined</button>
              </form>
              <div className="mt-4">
                <ConfirmAction
                  action={notInterestedAction.bind(null, e.enquiryCode)}
                  triggerLabel="Not interested"
                  title="Close as not interested?"
                  message="No more follow-ups will be shown. You can reopen it later."
                  confirmLabel="Yes, close"
                  askReason
                  small
                />
              </div>
            </>
          ) : (
            <p className="text-sm text-neutral-400">Not joined.</p>
          )}

          {!open && !e.deletedAt && (
            <div className="mt-4">
              <ConfirmAction
                action={reopenEnquiryAction.bind(null, e.enquiryCode)}
                triggerLabel="Reopen"
                title="Reopen this enquiry?"
                message={e.member ? "The link to the member will be removed and follow-ups start again from today." : "Follow-ups start again from today."}
                confirmLabel="Yes, reopen"
                small
              />
            </div>
          )}

          {sameMobile.length > 0 && (
            <div className="mt-5 border-t border-neutral-800 pt-3">
              <p className="mb-1 text-xs text-neutral-400">Members with this mobile:</p>
              {sameMobile.map((m) => (
                <Link key={m.memberCode} href={`/members/${m.memberCode}`} className="block text-sm text-neutral-200 hover:text-[#FFC107]">
                  <span className="font-mono text-xs text-[#FFC107]">{m.memberCode}</span> {m.fullName}
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {open && !e.deletedAt && (
        <section className="rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-5">
          <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-[#FFC107]">Record follow-up</h2>
          <FollowUpForm action={addFollowUpAction.bind(null, e.enquiryCode)} today={today} />
        </section>
      )}

      <section className="rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-5">
        <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-[#FFC107]">Follow-up history</h2>
        {e.followUps.length === 0 ? (
          <p className="text-sm text-neutral-400">No follow-ups yet.</p>
        ) : (
          <ul className="divide-y divide-neutral-800">
            {e.followUps.map((f) => (
              <li key={f.id} className="py-3 text-sm">
                <p className="text-white">
                  <span className="mr-2 rounded bg-neutral-800 px-1.5 py-0.5 text-xs text-neutral-300">{CHANNEL_LABEL[f.channel as ChannelKey]}</span>
                  {f.outcome}
                </p>
                <p className="text-xs text-neutral-500">
                  {formatDateTime(f.createdAt)}
                  {f.nextFollowUpOn && ` · Next: ${formatDate(f.nextFollowUpOn)}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}