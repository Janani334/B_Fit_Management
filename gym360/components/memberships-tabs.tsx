import Link from "next/link";

export function MembershipsTabs({ current }: { current: "list" | "plans" }) {
  const tab = (active: boolean) =>
    `rounded-lg px-4 py-2 text-sm font-semibold transition ${
      active ? "bg-[#FFC107] text-black" : "text-neutral-300 hover:bg-white/5 hover:text-[#FFC107]"
    }`;

  return (
    <div className="mb-6 inline-flex gap-1 rounded-xl border border-[#FFC107]/20 bg-[#111111] p-1">
      <Link href="/memberships" className={tab(current === "list")}>All memberships</Link>
      <Link href="/memberships/plans" className={tab(current === "plans")}>Plans</Link>
    </div>
  );
}