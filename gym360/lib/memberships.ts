export type DisplayState = "ACTIVE" | "UPCOMING" | "EXPIRED" | "FROZEN" | "CANCELLED";

export const STATE_LABEL: Record<DisplayState, string> = {
  ACTIVE: "Active",
  UPCOMING: "Upcoming",
  EXPIRED: "Expired",
  FROZEN: "Frozen",
  CANCELLED: "Cancelled",
};

export const STATE_STYLE: Record<DisplayState, string> = {
  ACTIVE: "bg-emerald-500/15 text-emerald-300",
  UPCOMING: "bg-sky-500/15 text-sky-300",
  EXPIRED: "bg-red-500/15 text-red-300",
  FROZEN: "bg-cyan-500/15 text-cyan-300",
  CANCELLED: "bg-neutral-500/15 text-neutral-400",
};

// "2027-01-31" + 1 → "2027-02-01"
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// Whole days from a to b ("2027-01-01" → "2027-01-31" = 30)
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

// Works out what to show: Active, Upcoming, Expired, Frozen or Cancelled
export function displayState(
  m: { state: string; startDate: string; endDate: string },
  today: string
): DisplayState {
  if (m.state === "CANCELLED") return "CANCELLED";
  if (m.state === "FROZEN") return "FROZEN";
  if (m.endDate < today) return "EXPIRED";
  if (m.startDate > today) return "UPCOMING";
  return "ACTIVE";
}