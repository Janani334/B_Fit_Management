import { Suspense, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { BRAND } from "@/lib/brand";
import { formatDate, formatDateTime, formatMobile } from "@/lib/members";
import { formatRupees } from "@/lib/money";
import { METHOD_LABEL, MONEY_INCLUDE, membershipMoney } from "@/lib/payments";
import { rupeesInWords } from "@/lib/amount-words";
import { PrintButton } from "@/app/receipts/[number]/print-button";

export const metadata = { title: "Refund slip · GYM360" };

type Props = PageProps<"/refunds/[number]">;

export default function RefundSlipPage(props: Props) {
  return (
    <main className="min-h-screen bg-[#0A0A0A] px-4 py-8 print:bg-white print:p-0">
      <Suspense fallback={<p className="text-center text-neutral-400">Loading…</p>}>
        <Slip params={props.params} />
      </Suspense>
    </main>
  );
}

function Line({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1">
      <span className="text-neutral-500">{label}</span>
      <span className="text-right text-neutral-800">{value}</span>
    </div>
  );
}

async function Slip({ params }: { params: Props["params"] }) {
  await requireUser();
  const { number } = await params;

  const refund = await prisma.refund.findUnique({
    where: { refundNumber: number.toUpperCase() },
    include: {
      member: { include: { contact: true } },
      membership: { include: MONEY_INCLUDE },
    },
  });
  if (!refund) notFound();

  const money = membershipMoney(refund.membership);
  const contact = refund.member.contact;

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4 flex items-center justify-between gap-2 print:hidden">
        <Link href={`/members/${refund.member.memberCode}`} className="inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
          <ArrowLeft className="h-4 w-4" /> Back to profile
        </Link>
        <PrintButton />
      </div>

      <p className="mb-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300 print:hidden">
        ✔ Refund {refund.refundNumber} saved.
      </p>

      <article className="overflow-hidden rounded-xl bg-white text-sm text-neutral-900 shadow-2xl print:rounded-none print:shadow-none">
        <header className="flex items-center justify-between gap-4 bg-black px-6 py-4">
          <Image src={BRAND.images.logoWide} alt={BRAND.gymName} width={180} height={72} priority className="h-14 w-auto" />
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-[0.3em] text-neutral-400">Refund slip</p>
            <p className="font-mono text-xl font-bold text-red-400">{refund.refundNumber}</p>
          </div>
        </header>
        <div className="h-1 bg-red-500" />

        <div className="space-y-5 px-6 py-5">
          <div className="flex justify-between gap-4">
            <div>
              <p className="text-base font-extrabold">{BRAND.gymName}</p>
              <p className="text-neutral-500">{BRAND.tagline}</p>
              {BRAND.phone && <p className="text-neutral-600">Ph: {BRAND.phone}</p>}
            </div>
            <div className="text-right">
              <p className="text-neutral-500">Date</p>
              <p className="font-semibold">{formatDate(refund.refundDate)}</p>
            </div>
          </div>

          <div className="rounded-lg border border-neutral-200 p-3">
            <p className="text-[11px] uppercase tracking-wider text-neutral-500">Refunded to</p>
            <p className="text-base font-bold">
              {refund.member.fullName}{" "}
              <span className="font-mono text-sm font-normal text-neutral-500">({refund.member.memberCode})</span>
            </p>
            {contact && contact.contactOwner !== "SELF" && (
              <p className="text-neutral-600">Via {contact.guardianName} ({contact.relationship})</p>
            )}
            {contact && <p className="text-neutral-600">Mobile: {formatMobile(contact.primaryMobile)}</p>}
          </div>

          <div>
            <Line label="Membership" value={`${refund.membership.membershipCode} · ${refund.membership.planName}`} />
            <Line label="Period" value={`${formatDate(refund.membership.startDate)} – ${formatDate(refund.membership.endDate)}`} />
            <Line label="Reason" value={refund.reason} />
          </div>

          <div className="rounded-lg bg-red-50 px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Amount refunded</span>
              <span className="text-2xl font-extrabold text-red-700">{formatRupees(refund.amountPaise)}</span>
            </div>
            <p className="mt-1 text-xs italic text-neutral-600">{rupeesInWords(refund.amountPaise)}</p>
          </div>

          <div>
            <Line label="Returned by" value={METHOD_LABEL[refund.method]} />
            <Line label="Total paid for membership (after refunds)" value={formatRupees(money.netPaid)} />
          </div>

          <div className="grid grid-cols-2 gap-8 pt-8 text-center text-xs text-neutral-500">
            <p className="border-t border-neutral-300 pt-1">Received by (member / guardian)</p>
            <p className="border-t border-neutral-300 pt-1">For {BRAND.gymName}</p>
          </div>

          <p className="border-t border-neutral-200 pt-3 text-center text-xs text-neutral-500">
            Computer-generated refund slip · Recorded {formatDateTime(refund.createdAt)}
          </p>
        </div>
      </article>
    </div>
  );
}