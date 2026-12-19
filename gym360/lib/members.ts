// Helpers used by both the server and the browser

export const CATEGORY_LABEL = {
  ADULT: "Adult",
  TEEN: "Teenager",
  CHILD: "Child",
} as const;

export const OWNER_LABEL = {
  SELF: "Own number",
  PARENT: "Parent",
  GUARDIAN: "Guardian",
  OTHER: "Other",
} as const;

export type Category = keyof typeof CATEGORY_LABEL;

// Accepts "98765 43210", "+91 9876543210", "09876543210" → "9876543210"
export function normalizeMobile(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export function formatMobile(mobile: string): string {
  return mobile.length === 10 ? `${mobile.slice(0, 5)} ${mobile.slice(5)}` : mobile;
}

// Today's date in India as "YYYY-MM-DD"
export function todayInIndia(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function calculateAge(dobIso: string, todayIso: string = todayInIndia()): number {
  const [by, bm, bd] = dobIso.split("-").map(Number);
  const [ty, tm, td] = todayIso.split("-").map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age--;
  return age;
}

// Under 13 = Child, 13–17 = Teenager, 18+ = Adult
export function categoryForAge(age: number): Category {
  if (age >= 18) return "ADULT";
  if (age >= 13) return "TEEN";
  return "CHILD";
}

// "15 Jan 1990" (for dates like date of birth)
export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(date);
}

// "19 Dec 2026, 6:20 pm" (Indian time)
export function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
  }).format(date);
}

export const GENDER_LABEL = { MALE: "Male", FEMALE: "Female", OTHER: "Other" } as const;