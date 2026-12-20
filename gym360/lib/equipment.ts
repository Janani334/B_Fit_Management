export const EQUIPMENT_TYPE_LABEL = {
  CARDIO: "Cardio",
  STRENGTH_MACHINE: "Strength machine",
  FREE_WEIGHTS: "Free weights",
  ACCESSORY: "Accessory",
  OTHER: "Other",
} as const;

export const CONDITION_LABEL = {
  GOOD: "Good",
  NEEDS_SERVICE: "Needs service",
  UNDER_REPAIR: "Under repair",
  OUT_OF_ORDER: "Out of order",
  RETIRED: "Retired",
} as const;

export const CONDITION_STYLE: Record<keyof typeof CONDITION_LABEL, string> = {
  GOOD: "bg-green-500/15 text-green-300",
  NEEDS_SERVICE: "bg-yellow-500/15 text-yellow-300",
  UNDER_REPAIR: "bg-orange-500/15 text-orange-300",
  OUT_OF_ORDER: "bg-red-500/15 text-red-300",
  RETIRED: "bg-neutral-500/20 text-neutral-400",
};

export type EquipmentTypeKey = keyof typeof EQUIPMENT_TYPE_LABEL;
export type ConditionKey = keyof typeof CONDITION_LABEL;

/** "Overdue" / "Due soon" (within 7 days) / null */
export function serviceDue(next: Date | null, today: string) {
  if (!next) return null;
  const n = next.toISOString().slice(0, 10);
  if (n < today) return { label: "Overdue", style: "bg-red-500/15 text-red-300" };
  const soon = new Date(today + "T00:00:00Z");
  soon.setUTCDate(soon.getUTCDate() + 7);
  if (n <= soon.toISOString().slice(0, 10)) return { label: "Due soon", style: "bg-yellow-500/15 text-yellow-300" };
  return null;
}

export const SERVICE_TYPE_LABEL = {
  SERVICE: "Service",
  REPAIR: "Repair",
  INSPECTION: "Inspection",
} as const;

export type ServiceTypeKey = keyof typeof SERVICE_TYPE_LABEL;