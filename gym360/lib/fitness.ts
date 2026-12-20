export const MEASURE_FIELDS = [
  { key: "weightKg", label: "Weight", unit: "kg", min: 2, max: 300 },
  { key: "heightCm", label: "Height", unit: "cm", min: 40, max: 250 },
  { key: "chestCm", label: "Chest", unit: "cm", min: 20, max: 250 },
  { key: "waistCm", label: "Waist", unit: "cm", min: 20, max: 250 },
  { key: "hipCm", label: "Hip", unit: "cm", min: 20, max: 250 },
  { key: "armCm", label: "Arm", unit: "cm", min: 5, max: 100 },
  { key: "thighCm", label: "Thigh", unit: "cm", min: 10, max: 150 },
  { key: "bodyFatPct", label: "Body fat", unit: "%", min: 1, max: 75 },
] as const;

export type MeasureKey = (typeof MEASURE_FIELDS)[number]["key"];

// BMI = weight (kg) ÷ height (m)²
export function calcBmi(weightKg?: number | null, heightCm?: number | null): number | null {
  if (!weightKg || !heightCm) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

// Asian-Indian adult cut-offs. For under-18s, BMI needs age-based growth charts.
export function bmiCategory(bmi: number, isAdult: boolean): { label: string; style: string } {
  if (!isAdult) return { label: "Under 18: use growth charts", style: "bg-neutral-500/15 text-neutral-300" };
  if (bmi < 18.5) return { label: "Underweight", style: "bg-sky-500/15 text-sky-300" };
  if (bmi < 23) return { label: "Normal", style: "bg-emerald-500/15 text-emerald-300" };
  if (bmi < 25) return { label: "Overweight", style: "bg-amber-500/15 text-amber-300" };
  return { label: "Obese", style: "bg-red-500/15 text-red-300" };
}

// 72 → "72", 72.456 → "72.5"
export function fmtNum(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}