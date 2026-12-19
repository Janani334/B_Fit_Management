import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { connection } from "next/server";
import QRCode from "qrcode";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/session";
import { BRAND } from "@/lib/brand";
import { SETTING, formatClock, getOpeningHours, getSetting } from "@/lib/settings";
import { ConfirmAction } from "@/components/confirm-action";
import { PrintButton } from "@/app/receipts/[number]/print-button";
import { issueGymQrAction, saveOpeningHoursAction } from "./actions";

export const metadata = { title: "Gym QR poster · GYM360" };

type Props = PageProps<"/gym-qr">;

export default function GymQrPage(props: Props) {
  return (
    <main className="min-h-screen bg-[#0A0A0A] px-4 py-8 print:bg-white print:p-0">
      <Suspense fallback={<p className="text-center text-neutral-400">Loading…</p>}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: { searchParams: Props["searchParams"] }) {
  await requireUser();
  await connection();
  const sp = await searchParams;

  const [token, hours, h] = await Promise.all([getSetting(SETTING.checkinToken), getOpeningHours(), headers()]);

  // The web address the QR opens (taken from the address you're using right now)
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const isLocal = host.startsWith("localhost") || host.startsWith("127.");
  const url = token ? `${proto}://${host}/checkin?k=${token}` : null;

  const svg = url
    ? await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } })
    : null;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between gap-2 print:hidden">
        <Link href="/attendance" className="inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
          <ArrowLeft className="h-4 w-4" /> Back to attendance
        </Link>
        {svg && <PrintButton />}
      </div>

      {!svg ? (
        <div className="rounded-xl border border-[#FFC107]/30 bg-[#111111] p-8 text-center print:hidden">
          <h1 className="mb-2 text-xl font-extrabold text-[#FFC107]">Gym check-in QR</h1>
          <p className="mb-5 text-neutral-300">Create the QR poster that members scan at the entrance.</p>
          <ConfirmAction
            action={issueGymQrAction}
            triggerLabel="Create gym QR"
            title="Create the gym check-in QR?"
            message="You'll get a poster to print and stick at the entrance."
            confirmLabel="Create"
          />
        </div>
      ) : (
        <>
          {isLocal && (
            <p className="mb-4 rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-amber-300 print:hidden">
              ⚠ This QR points to <strong>{host}</strong>, which only works on this computer. Members&apos; phones can&apos;t open it.
              Print the real poster after the website is online (final step).
            </p>
          )}

          {/* The poster */}
          <article className="overflow-hidden rounded-2xl border-4 border-[#FFC107] bg-black text-center print:rounded-none">
            <div className="flex justify-center px-6 pt-6">
              <Image src={BRAND.images.logoWide} alt={BRAND.gymName} width={320} height={128} priority className="h-28 w-auto" />
            </div>
            <div className="mt-4 h-1.5" style={{ background: "linear-gradient(90deg, #FFC107, #FF8C00)" }} />
            <div className="px-8 pb-8 pt-6">
              <p className="text-4xl font-black uppercase tracking-wide text-[#FFC107]">Scan to check in</p>
              <p className="mt-1 text-sm uppercase tracking-[0.3em] text-neutral-400">Members only</p>
              <div
                className="mx-auto mt-6 w-72 rounded-2xl bg-white p-4"
                dangerouslySetInnerHTML={{ __html: svg }}
              />
              <ol className="mx-auto mt-6 max-w-sm space-y-1 text-left text-base text-neutral-200">
                <li><span className="font-bold text-[#FFC107]">1.</span> Open your phone camera</li>
                <li><span className="font-bold text-[#FFC107]">2.</span> Scan this code and open the link</li>
                <li><span className="font-bold text-[#FFC107]">3.</span> Tap <strong>Check in</strong>. Scan again when you leave.</li>
              </ol>
              <p className="mt-6 text-xs text-neutral-500">
                Check-in open {formatClock(hours.from)} – {formatClock(hours.to)} · {BRAND.motto}
              </p>
            </div>
          </article>

          {/* Settings: hidden when printing */}
          <div className="mt-6 space-y-4 print:hidden">
            <p className="break-all text-xs text-neutral-500">
              Link inside the QR:{" "}
              <a href={url ?? "#"} target="_blank" rel="noreferrer" className="text-[#FFC107] underline">{url}</a>
            </p>
            <section className="rounded-xl border border-[#FFC107]/20 bg-[#111111] p-5">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#FFC107]">Check-in hours</h2>
              {sp.saved === "1" && <p className="mb-3 text-sm text-emerald-300">✔ Hours saved.</p>}
              {sp.hoursError === "1" && <p className="mb-3 text-sm text-red-300">The closing time must be after the opening time.</p>}
              <form action={saveOpeningHoursAction} className="flex flex-wrap items-end gap-3">
                <label className="text-xs text-neutral-400">
                  Opens
                  <input type="time" name="from" defaultValue={hours.from} required
                    className="mt-1 block rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-white" />
                </label>
                <label className="text-xs text-neutral-400">
                  Closes
                  <input type="time" name="to" defaultValue={hours.to} required
                    className="mt-1 block rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-white" />
                </label>
                <button type="submit" className="rounded-lg bg-[#FFC107] px-5 py-2 text-sm font-bold text-black hover:brightness-110">
                  Save hours
                </button>
              </form>
              <p className="mt-2 text-xs text-neutral-500">Phone check-ins outside these hours are refused.</p>
            </section>

            <section className="rounded-xl border border-red-500/20 bg-[#111111] p-5">
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-red-300">Replace QR</h2>
              <p className="mb-3 text-sm text-neutral-400">
                If you think someone is using a photo of the poster from outside, replace it.
                The old poster and all photos of it stop working immediately, and you print the new one.
              </p>
              <ConfirmAction
                action={issueGymQrAction}
                triggerLabel="Replace QR"
                title="Replace the gym QR?"
                message="The current poster will stop working immediately. Remember to print and put up the new one."
                confirmLabel="Yes, replace"
                danger
                small
              />
            </section>
          </div>
        </>
      )}
    </div>
  );
}