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
import { PrintButton } from "./print-button";

export const metadata = { title: "Receipt · GYM360" };

type Props = PageProps<"/receipts/[number]">;

export default function ReceiptPage(props: Props) {
  return (
    <main className="min-h-screen bg-[#0A0A0A] px-4 py-8 print:bg-white print:p-0">
      <Suspense fallback={<p className="text-center text-neutral-400">Loading receipt…</p>}>
        <Receipt params={props.params} />
      </Suspense>
    </main>
  );
}

function Line({ label, value, strong = false }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4 py-1">
      <span className="text-neutral-500">{label}</span>
      <span className={strong ? "font-bold text-neutral-900" : "text-neutral-800"}>{value}</span>
    </div>
  );
}

async function Receipt({ params }: { params: Props["params"] }) {
  await requireUser();
  const { number } = await params;

  const payment = await prisma.payment.findUnique({
    where: { receiptNumber: number.toUpperCase() },
    include: {
      member: { include: { contact: true } },
      allocations: { include: { membership: { include: MONEY_INCLUDE } } },
    },
  });
  if (!payment) notFound();

  const membership = payment.allocations[0]?.membership;
  const money = membership ? membershipMoney(membership) : null;
  const reversed = payment.status === "REVERSED";
  const contact = payment.member.contact;

  return (
    <div className="mx-auto max-w-xl">
      {/* Buttons: hidden when printing */}
      <div className="mb-4 flex items-center justify-between gap-2 print:hidden">
        <Link
          href={`/members/${payment.member.memberCode}`}
          className="inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to profile
        </Link>
        <PrintButton />
      </div>

      <article className="relative overflow-hidden rounded-xl bg-white text-sm text-neutral-900 shadow-2xl print:rounded-none print:shadow-none">
        {/* Header */}
        <header className="flex items-center justify-between gap-4 bg-black px-6 py-4">
          <Image src={BRAND.images.logoWide} alt={BRAND.gymName} width={180} height={72} priority className="h-14 w-auto" />
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-[0.3em] text-neutral-400">Payment receipt</p>
            <p className="font-mono text-xl font-bold text-[#FFC107]">{payment.receiptNumber}</p>
          </div>
        </header>
        <div className="h-1" style={{ background: "linear-gradient(90deg, #FFC107, #FF8C00)" }} />

        {reversed && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="-rotate-12 rounded border-4 border-red-500 px-6 py-2 text-4xl font-black uppercase text-red-500/70">
              Reversed
            </span>
          </div>
        )}

        <div className="space-y-5 px-6 py-5">
          {/* Gym and date */}
          <div className="flex justify-between gap-4">
            <div>
              <p className="text-base font-extrabold">{BRAND.gymName}</p>
              <p className="text-neutral-500">{BRAND.tagline}</p>
              {BRAND.address && <p className="text-neutral-600">{BRAND.address}</p>}
              {BRAND.phone && <p className="text-neutral-600">Ph: {BRAND.phone}</p>}
            </div>
            <div className="text-right">
              <p className="text-neutral-500">Date</p>
              <p className="font-semibold">{formatDate(payment.paymentDate)}</p>
            </div>
          </div>

          {/* Member */}
          <div className="rounded-lg border border-neutral-200 p-3">
            <p className="text-[11px] uppercase tracking-wider text-neutral-500">Received from</p>
            <p className="text-base font-bold">
              {payment.member.fullName}{" "}
              <span className="font-mono text-sm font-normal text-neutral-500">({payment.member.memberCode})</span>
            </p>
            {contact && contact.contactOwner !== "SELF" && (
              <p className="text-neutral-600">Paid by {contact.guardianName} ({contact.relationship})</p>
            )}
            {contact && <p className="text-neutral-600">Mobile: {formatMobile(contact.primaryMobile)}</p>}
          </div>

          {/* Membership */}
          {membership && (
            <div>
              <p className="mb-1 text-[11px] uppercase tracking-wider text-neutral-500">For</p>
              <Line label="Membership" value={`${membership.membershipCode} · ${membership.planName}`} />
              <Line label="Period" value={`${formatDate(membership.startDate)} – ${formatDate(membership.endDate)}`} />
            </div>
          )}

          {/* Amount */}
          <div className="rounded-lg bg-neutral-100 px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Amount received</span>
              <span className="text-2xl font-extrabold">{formatRupees(payment.amountPaise)}</span>
            </div>
            <p className="mt-1 text-xs italic text-neutral-600">{rupeesInWords(payment.amountPaise)}</p>
          </div>

          <div>
            <Line label="Payment method" value={METHOD_LABEL[payment.method]} />
            {payment.reference && <Line label="Reference" value={payment.reference} />}
            {payment.notes && <Line label="Notes" value={payment.notes} />}
          </div>

          {/* Balance */}
          {money && (
            <div className="border-t border-dashed border-neutral-300 pt-3">
              <Line label="Membership fee" value={formatRupees(money.due)} />
              <Line label="Total paid so far" value={formatRupees(money.netPaid)} />
              <Line
                label="Current balance"
                value={money.balance > 0 ? formatRupees(money.balance) : "Fully paid ✔"}
                strong
              />
            </div>
          )}

          {reversed && payment.reversalReason && (
            <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-700">
              This payment was reversed: {payment.reversalReason}
            </p>
          )}

          {/* Footer */}
          <div className="border-t border-neutral-200 pt-3 text-center text-xs text-neutral-500">
            <p className="font-semibold text-neutral-700">Thank you! {BRAND.motto}</p>
            <p className="mt-1">Computer-generated receipt · Recorded {formatDateTime(payment.createdAt)}</p>
          </div>
        </div>
      </article>
    </div>
  );
}