import { Suspense, type ReactNode } from "react";
import { LogOut } from "lucide-react";
import { AppNav } from "@/components/app-nav";
import { requireUser } from "@/lib/session";
import { logoutAction } from "@/app/login/actions";

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white">
      {/* The sidebar reads the current address, so it streams in */}
      <Suspense fallback={<SidebarPlaceholder />}>
        <AppNav
          userSlot={
            <Suspense fallback={<p className="text-sm text-neutral-500">Loading…</p>}>
              <UserBox />
            </Suspense>
          }
        />
      </Suspense>
      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8">{children}</div>
      </main>
    </div>
  );
}

// Empty dark sidebar shown for a split second while the real one loads
function SidebarPlaceholder() {
  return (
    <>
      <div className="h-[53px] border-b border-[#FFC107]/20 bg-[#0A0A0A] lg:hidden" />
      <div className="fixed inset-y-0 left-0 hidden w-64 border-r border-[#FFC107]/20 bg-[#0D0D0D] lg:block" />
    </>
  );
}

async function UserBox() {
  const user = await requireUser();
  return (
    <div>
      <p className="truncate text-sm font-semibold text-white">{user.name}</p>
      <p className="truncate text-xs text-neutral-500">{user.email}</p>
      <form action={logoutAction} className="mt-3">
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#FFC107]/60 px-3 py-2 text-sm font-semibold text-[#FFC107] transition hover:bg-[#FFC107] hover:text-black"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </form>
    </div>
  );
}