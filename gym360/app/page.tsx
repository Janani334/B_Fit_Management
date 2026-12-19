import { Suspense } from "react";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { logoutAction } from "@/app/login/actions";
import { BRAND } from "@/lib/brand";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#0A0A0A] text-white">
      <header className="flex items-center justify-between border-b border-[#FFC107]/20 px-4 py-3 sm:px-8">
        <Image
          src={BRAND.images.logoWide}
          alt={BRAND.gymName}
          width={180}
          height={72}
          priority
          className="h-12 w-auto"
        />
        <form action={logoutAction}>
          <button
            type="submit"
            className="rounded-lg border border-[#FFC107]/60 px-4 py-2 text-sm font-semibold text-[#FFC107] transition hover:bg-[#FFC107] hover:text-black"
          >
            Logout
          </button>
        </form>
      </header>

      <section className="px-4 py-10 sm:px-8">
        <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
          <Welcome />
        </Suspense>
      </section>
    </main>
  );
}

async function Welcome() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div>
      <h1 className="text-3xl font-extrabold text-[#FFC107]">Welcome, {user.name}</h1>
      <p className="mt-2 text-neutral-400">
        You are signed in to {BRAND.appName}. The dashboard comes in a later step.
      </p>
    </div>
  );
}