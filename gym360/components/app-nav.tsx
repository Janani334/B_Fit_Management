"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { NAV_ITEMS } from "@/lib/navigation";
import { BRAND } from "@/lib/brand";

export function AppNav({ userSlot }: { userSlot: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

    const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#FFC107]/20 bg-[#0A0A0A]/95 px-4 py-2 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="rounded-lg p-2 text-[#FFC107] hover:bg-white/5"
        >
          <Menu className="h-6 w-6" />
        </button>
        <Image
          src={BRAND.images.logoWide}
          alt={BRAND.gymName}
          width={120}
          height={48}
          priority
          className="h-9 w-auto"
        />
        <span className="w-10" />
      </header>

      {/* Dark overlay behind the mobile menu */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar: always visible on desktop, slides in on mobile */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-[#FFC107]/20 bg-[#0D0D0D] transition-transform duration-200 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-4 py-4">
          <Image
            src={BRAND.images.logoWide}
            alt={BRAND.gymName}
            width={160}
            height={64}
            priority
            className="h-12 w-auto"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="rounded-lg p-2 text-neutral-400 hover:bg-white/5 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;

              if (!item.ready) {
                return (
                  <li key={item.href}>
                    <span
                      title="Coming in a later step"
                      className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2 text-sm text-neutral-600"
                    >
                      <Icon className="h-5 w-5" />
                      {item.label}
                      <span className="ml-auto rounded bg-white/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-neutral-500">
                        Soon
                      </span>
                    </span>
                  </li>
                );
              }

              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-[#FFC107] text-black"
                        : "text-neutral-300 hover:bg-white/5 hover:text-[#FFC107]"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-[#FFC107]/20 p-4">{userSlot}</div>
      </aside>
    </>
  );
}