import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { BRAND } from "@/lib/brand";
import { CATEGORY_LABEL } from "@/lib/members";
import { qrPayload } from "@/lib/qr";
import { ConfirmAction } from "@/components/confirm-action";
import { PrintButton } from "@/app/receipts/[number]/print-button";
import { issueQrAction } from "./actions";

export const metadata = { title: "QR card · GYM360" };

type Props = PageProps<"/qr/[code]">;

export default function QrCardPage(props: Props) {
  return (
    <main className="min-h-screen bg-[#0A0A0A] px-4 py-8 print:bg-white print:p-0">
      <Suspense fallback={<p className="text-center text-neutral-400">Loading…</p>}>
        <QrCard params={props.params} />
      </Suspense>
    </main>
  );
}

async function QrCard({ params }: { params: Props["params"] }) {
  await requireUser();
  const { code } = await params;
  const memberCode = code.toUpperCase();

  const member = await prisma.member.findFirst({ where: { memberCode, deletedAt: null } });
  if (!member) notFound();

  const svg = member.qrToken
    ? await QRCode.toString(qrPayload(member.qrToken), {
        type: "svg",
        margin: 1,
        errorCorrectionLevel: "M",
        color: { dark: "#000000", light: "#ffffff" },
      })
    : null;

  return (
    <div className="mx-auto max-w-sm">
      <div className="mb-4 flex items-center justify-between gap-2 print:hidden">
        <Link href={`/members/${memberCode}`} className="inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
          <ArrowLeft className="h-4 w-4" /> Back to profile
        </Link>
        {svg && <PrintButton />}
      </div>

      {!svg ? (
        <div className="rounded-xl border border-[#FFC107]/30 bg-[#111111] p-6 text-center">
          <p className="mb-4 text-neutral-300">{member.fullName} doesn&apos;t have a QR card yet.</p>
          <ConfirmAction
            action={issueQrAction.bind(null, memberCode)}
            triggerLabel="Create QR card"
            title="Create a QR card?"
            message="A secret code is generated for this member. It contains no personal information."
            confirmLabel="Create"
          />
        </div>
      ) : (
        <>
          {/* The card */}
          <article className="overflow-hidden rounded-2xl border-2 border-[#FFC107] bg-black text-center shadow-2xl print:shadow-none">
            <div className="flex justify-center bg-black px-4 pt-4">
              <Image src={BRAND.images.logoWide} alt={BRAND.gymName} width={200} height={80} priority className="h-16 w-auto" />
            </div>
            <div className="h-1" style={{ background: "linear-gradient(90deg, #FFC107, #FF8C00)" }} />
            <div className="px-6 pb-5 pt-4">
              <p className="text-xl font-extrabold uppercase text-white">{member.fullName}</p>
              <p className="font-mono text-sm text-[#FFC107]">
                {member.memberCode} · {CATEGORY_LABEL[member.category]}
              </p>
              <div
                className="mx-auto mt-4 w-56 rounded-xl bg-white p-3"
                dangerouslySetInnerHTML={{ __html: svg }}
              />
              <p className="mt-3 text-[11px] uppercase tracking-[0.3em] text-neutral-400">Scan at entry</p>
              <p className="mt-1 text-[10px] text-neutral-600">{BRAND.motto}</p>
            </div>
          </article>

          <div className="mt-6 rounded-xl border border-neutral-800 bg-[#111111] p-4 text-sm text-neutral-400 print:hidden">
            <p className="mb-3">Lost card? Replacing it creates a new code, and the old card stops working immediately.</p>
            <ConfirmAction
              action={issueQrAction.bind(null, memberCode)}
              triggerLabel="Replace QR (lost card)"
              title="Replace this QR card?"
              message="The old QR card will stop working immediately. You'll need to print or share the new one."
              confirmLabel="Yes, replace"
              danger
              small
            />
          </div>
        </>
      )}
    </div>
  );
}