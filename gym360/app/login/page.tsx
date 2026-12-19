import Image from "next/image";
import { BRAND } from "@/lib/brand";
import { LoginForm } from "./login-form";

export const metadata = { title: `Sign in · ${BRAND.appName}` };

export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-black px-4 py-10">
      {/* Brick-wall poster as background */}
      <Image
        src={BRAND.images.loginBackground}
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover opacity-35"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at center, rgba(0,0,0,0.35), rgba(0,0,0,0.92))",
        }}
      />

      {/* Login card */}
      <div className="relative w-full max-w-md rounded-2xl border border-[#FFC107]/30 bg-black/80 p-8 shadow-[0_0_48px_rgba(255,193,7,0.18)] backdrop-blur">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image
            src={BRAND.images.emblem}
            alt={`${BRAND.gymName} logo`}
            width={160}
            height={160}
            priority
            className="h-auto w-32"
          />
          <h1 className="mt-4 text-2xl font-extrabold uppercase tracking-wide text-[#FFC107]">
            {BRAND.gymName}
          </h1>
          <p className="text-xs uppercase tracking-[0.35em] text-neutral-400">
            {BRAND.tagline}
          </p>
          <p className="mt-4 text-sm text-neutral-300">
            Owner sign in · {BRAND.appName}
          </p>
        </div>

        <LoginForm />
      </div>
    </main>
  );
}