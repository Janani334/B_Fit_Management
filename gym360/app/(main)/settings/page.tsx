import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDateTime } from "@/lib/members";
import { ConfirmAction } from "@/components/confirm-action";
import { PasswordForm } from "./password-form";
import { signOutEverywhereAction } from "./actions";

export const metadata = { title: "Settings · GYM360" };

function deviceName(ua: string | null) {
  if (!ua) return "Unknown device";
  const os = /Android/i.test(ua) ? "Android phone" : /iPhone|iPad/i.test(ua) ? "iPhone / iPad" : /Windows/i.test(ua) ? "Windows computer" : /Mac OS/i.test(ua) ? "Mac" : "Other device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${browser} on ${os}`;
}

export default function SettingsPage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-extrabold text-[#FFC107]">Settings</h1>
      <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await connection();
  const user = await requireUser();
  const [sessions, lastBackup] = await Promise.all([
    prisma.session.findMany({ where: { userId: user.id }, orderBy: { lastSeenAt: "desc" } }),
    prisma.auditLog.findFirst({ where: { action: "BACKUP_DOWNLOADED" }, orderBy: { createdAt: "desc" } }),
  ]);

  const card = "rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-5";
  const h2 = "mb-4 text-sm font-extrabold uppercase tracking-wider text-[#FFC107]";

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={card}>
        <h2 className={h2}>Account</h2>
        <p className="text-white">{user.name}</p>
        <p className="text-sm text-neutral-400">{user.email}</p>
      </section>

      <section className={card}>
        <h2 className={h2}>Gym QR &amp; opening hours</h2>
        <p className="mb-3 text-sm text-neutral-400">Print the check-in poster, change opening hours, or replace the QR code.</p>
        <Link href="/gym-qr" className="rounded-lg border border-[#FFC107]/60 px-4 py-2 text-sm font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-black">
          Open Gym QR settings
        </Link>
      </section>

      <section className={card}>
        <h2 className={h2}>Change password</h2>
        <PasswordForm />
      </section>

      <section className={card}>
        <h2 className={h2}>Signed-in devices</h2>
        <ul className="mb-4 divide-y divide-neutral-800">
          {sessions.map((s) => (
            <li key={s.id} className="py-2 text-sm">
              <p className="text-white">{deviceName(s.userAgent)}</p>
              <p className="text-xs text-neutral-500">Last active {formatDateTime(s.lastSeenAt)} · signed in {formatDateTime(s.createdAt)}</p>
            </li>
          ))}
        </ul>
        <ConfirmAction
          action={signOutEverywhereAction}
          triggerLabel="Sign out everywhere"
          title="Sign out on all devices?"
          message="Every device (including this one) will be signed out. Use this if a phone is lost or someone else knows your password, and change your password too."
          confirmLabel="Yes, sign out everywhere"
          danger
        />
      </section>

      <section className={`${card} lg:col-span-2`}>
        <h2 className={h2}>Backup</h2>
        <p className="mb-3 text-sm text-neutral-300">
          Download one file with all your gym data: members, contacts, memberships, payments, refunds, attendance,
          workouts, measurements, trainers, expenses, equipment, enquiries, reminders and the activity history.
          Passwords and secret QR codes are not included.
        </p>
        <a href="/api/backup" className="inline-block rounded-lg bg-[#FFC107] px-6 py-2.5 text-sm font-bold text-black">
          ⬇ Download full backup
        </a>
        <p className="mt-3 text-xs text-neutral-500">
          {lastBackup ? `Last backup: ${formatDateTime(lastBackup.createdAt)}.` : "No backup downloaded yet."} Do this at least
          once a week and keep the file somewhere safe and private (pen drive, Google Drive). It contains members&apos; phone numbers.
        </p>
      </section>
    </div>
  );
}