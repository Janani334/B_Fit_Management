import { prisma } from "@/lib/prisma";
import { toIsoDate } from "@/lib/members";

export type CheckInStatus = "ACTIVE" | "EXPIRED" | "FROZEN" | "NONE";

export const STATUS_BADGE: Record<CheckInStatus, { label: string; style: string }> = {
  ACTIVE: { label: "Active", style: "bg-emerald-500/15 text-emerald-300" },
  EXPIRED: { label: "Expired", style: "bg-red-500/15 text-red-300" },
  FROZEN: { label: "Frozen", style: "bg-cyan-500/15 text-cyan-300" },
  NONE: { label: "No membership", style: "bg-amber-500/15 text-amber-300" },
};

// Is the member's membership valid today?
export async function membershipStatusFor(memberId: string, today: string): Promise<CheckInStatus> {
  const memberships = await prisma.membership.findMany({
    where: { memberId, state: { not: "CANCELLED" } },
    select: { state: true, startDate: true, endDate: true },
  });
  if (memberships.length === 0) return "NONE";

  let hasPast = false;
  for (const m of memberships) {
    const start = toIsoDate(m.startDate);
    const end = toIsoDate(m.endDate);
    if (m.state === "FROZEN") return "FROZEN";
    if (start <= today && end >= today) return "ACTIVE";
    if (end < today) hasPast = true;
  }
  return hasPast ? "EXPIRED" : "NONE";
}

// 7:05 am (Indian time)
export function formatTime(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
  }).format(date);
}

// "1 h 20 min"
export function stayLabel(from: Date, to: Date): string {
  const minutes = Math.max(0, Math.round((to.getTime() - from.getTime()) / 60_000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}