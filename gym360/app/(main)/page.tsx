import { Suspense } from "react";
import { requireUser } from "@/lib/session";
import { BRAND } from "@/lib/brand";

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
      <Welcome />
    </Suspense>
  );
}

async function Welcome() {
  const user = await requireUser();
  return (
    <div>
      <h1 className="text-3xl font-extrabold text-[#FFC107]">Welcome, {user.name}</h1>
      <p className="mt-2 text-neutral-400">
        You are signed in to {BRAND.appName}. The live dashboard comes in a later step.
      </p>
    </div>
  );
}
