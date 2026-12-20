export const EXPENSE_CATEGORY_LABEL = {
  RENT: "Rent",
  ELECTRICITY: "Electricity",
  WATER: "Water",
  SALARY: "Salary",
  EQUIPMENT_PURCHASE: "Equipment purchase",
  EQUIPMENT_REPAIR: "Equipment repair",
  MAINTENANCE: "Maintenance",
  CLEANING: "Cleaning",
  SUPPLIES: "Supplies / stock",
  MARKETING: "Marketing",
  INTERNET_PHONE: "Internet / phone",
  OTHER: "Other",
} as const;

export type ExpenseCategoryKey = keyof typeof EXPENSE_CATEGORY_LABEL;

export function istToday() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

export function addDaysIso(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const RANGES = [
  { key: "today", label: "Today" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "lastmonth", label: "Last month" },
  { key: "custom", label: "Custom" },
] as const;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function expenseRange(key: string, today: string, from?: string, to?: string) {
  if (key === "today") return { key, from: today, to: today };
  if (key === "week") {
    const dow = new Date(today + "T00:00:00Z").getUTCDay();
    return { key, from: addDaysIso(today, -((dow + 6) % 7)), to: today };
  }
  if (key === "lastmonth") {
    const firstThis = today.slice(0, 8) + "01";
    const lastPrev = addDaysIso(firstThis, -1);
    return { key, from: lastPrev.slice(0, 8) + "01", to: lastPrev };
  }
  if (key === "custom" && from && to && ISO.test(from) && ISO.test(to)) {
    return from <= to ? { key, from, to } : { key, from: to, to: from };
  }
  return { key: "month", from: today.slice(0, 8) + "01", to: today };
}