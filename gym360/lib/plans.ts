export type Unit = "DAY" | "MONTH";

// Quick-create buttons
export const PLAN_PRESETS = [
  { label: "1 Day", name: "Day Pass", value: 1, unit: "DAY" },
  { label: "1 Month", name: "1 Month", value: 1, unit: "MONTH" },
  { label: "3 Months", name: "3 Months", value: 3, unit: "MONTH" },
  { label: "6 Months", name: "6 Months", value: 6, unit: "MONTH" },
  { label: "1 Year", name: "1 Year", value: 12, unit: "MONTH" },
] as const;

// 1 DAY → "1 day", 3 MONTH → "3 months", 12 MONTH → "1 year"
export function durationLabel(value: number, unit: Unit): string {
  if (unit === "DAY") return value === 1 ? "1 day" : `${value} days`;
  if (value % 12 === 0) return value === 12 ? "1 year" : `${value / 12} years`;
  return value === 1 ? "1 month" : `${value} months`;
}

function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// Last day of the membership (inclusive)
// 1 Jan + 1 month → 31 Jan  |  15 Jan + 1 month → 14 Feb  |  31 Jan + 1 month → 28/29 Feb
// 5 Mar + 1 day → 5 Mar (day pass)
export function membershipEndDate(startIso: string, value: number, unit: Unit): string {
  const [y, m, d] = startIso.split("-").map(Number);

  if (unit === "DAY") {
    return iso(new Date(Date.UTC(y, m - 1, d + value - 1)));
  }

  const totalMonths = m - 1 + value;
  const targetYear = y + Math.floor(totalMonths / 12);
  const targetMonth = totalMonths % 12;
  const daysInTarget = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();

  if (d > daysInTarget) {
    return iso(new Date(Date.UTC(targetYear, targetMonth, daysInTarget)));
  }
  return iso(new Date(Date.UTC(targetYear, targetMonth, d - 1)));
}