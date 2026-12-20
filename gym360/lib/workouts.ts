export type ExerciseRow = {
  dayLabel: string;
  exerciseName: string;
  sets: string;
  reps: string;
  weightKg: string;
  durationMin: string;
  restSeconds: string;
  notes: string;
};

export const EMPTY_ROW: ExerciseRow = {
  dayLabel: "", exerciseName: "", sets: "", reps: "", weightKg: "", durationMin: "", restSeconds: "", notes: "",
};

export type CleanExercise = {
  dayLabel: string | null;
  exerciseName: string;
  sets: number | null;
  reps: string | null;
  weightKg: number | null;
  durationMin: number | null;
  restSeconds: number | null;
  notes: string | null;
  sortOrder: number;
};

export const EXERCISE_SUGGESTIONS = [
  "Bench Press", "Incline Dumbbell Press", "Chest Fly", "Push-ups",
  "Lat Pulldown", "Seated Cable Row", "Deadlift", "Pull-ups",
  "Shoulder Press", "Lateral Raise", "Front Raise", "Shrugs",
  "Barbell Curl", "Hammer Curl", "Tricep Pushdown", "Skull Crushers",
  "Squat", "Leg Press", "Lunges", "Leg Extension", "Leg Curl", "Calf Raise",
  "Plank", "Crunches", "Leg Raises", "Russian Twist",
  "Treadmill", "Cycling", "Cross Trainer", "Skipping", "Stretching",
];

export const GOAL_SUGGESTIONS = [
  "Weight loss", "Muscle gain", "Strength", "General fitness", "Endurance", "Toning", "Rehabilitation",
];

function toNumber(value: string, min: number, max: number, integer: boolean): number | null | "bad" {
  const v = value.trim();
  if (v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) return "bad";
  return Math.round(n * 10) / 10;
}

// Reads and checks the exercise rows sent by the form
export function parseExercises(json: string): { rows: CleanExercise[]; error: string | null } {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { rows: [], error: "Could not read the exercise list. Please try again." };
  }
  if (!Array.isArray(raw)) return { rows: [], error: "Could not read the exercise list. Please try again." };
  if (raw.length > 100) return { rows: [], error: "A plan can have at most 100 exercises." };

  const rows: CleanExercise[] = [];
  for (let i = 0; i < raw.length; i++) {
    const r = (raw[i] ?? {}) as Record<string, unknown>;
    const get = (k: keyof ExerciseRow) => String(r[k] ?? "").trim();
    const name = get("exerciseName");
    const others = [get("sets"), get("reps"), get("weightKg"), get("durationMin"), get("restSeconds"), get("notes")];

    if (!name) {
      if (others.every((o) => o === "")) continue; // empty row: ignore
      return { rows: [], error: `Row ${i + 1}: enter the exercise name.` };
    }

    const sets = toNumber(get("sets"), 1, 20, true);
    if (sets === "bad") return { rows: [], error: `${name}: sets must be a whole number from 1 to 20.` };
    const weightKg = toNumber(get("weightKg"), 0, 500, false);
    if (weightKg === "bad") return { rows: [], error: `${name}: weight must be between 0 and 500 kg.` };
    const durationMin = toNumber(get("durationMin"), 1, 300, true);
    if (durationMin === "bad") return { rows: [], error: `${name}: minutes must be a whole number from 1 to 300.` };
    const restSeconds = toNumber(get("restSeconds"), 0, 600, true);
    if (restSeconds === "bad") return { rows: [], error: `${name}: rest must be a whole number from 0 to 600 seconds.` };
    const reps = get("reps");
    if (reps.length > 20) return { rows: [], error: `${name}: reps is too long (e.g. "12" or "8-12").` };

    rows.push({
      dayLabel: get("dayLabel").slice(0, 60) || null,
      exerciseName: name.slice(0, 80),
      sets,
      reps: reps || null,
      weightKg,
      durationMin,
      restSeconds,
      notes: get("notes").slice(0, 200) || null,
      sortOrder: rows.length,
    });
  }

  if (rows.length === 0) return { rows: [], error: "Add at least one exercise." };
  return { rows, error: null };
}

// Groups exercises under their day heading, keeping the order
export function groupByDay<T extends { dayLabel: string | null }>(rows: T[]): { day: string; items: T[] }[] {
  const groups: { day: string; items: T[] }[] = [];
  for (const row of rows) {
    const day = row.dayLabel ?? "Exercises";
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.items.push(row);
    else groups.push({ day, items: [row] });
  }
  return groups;
}

// "3 × 12 · 40 kg · rest 60s" (for display)
export function exerciseSummary(e: {
  sets: number | null; reps: string | null; weightKg: number | null; durationMin: number | null; restSeconds: number | null;
}): string {
  const parts: string[] = [];
  if (e.sets && e.reps) parts.push(`${e.sets} × ${e.reps}`);
  else if (e.sets) parts.push(`${e.sets} sets`);
  else if (e.reps) parts.push(`${e.reps} reps`);
  if (e.weightKg !== null) parts.push(`${e.weightKg} kg`);
  if (e.durationMin !== null) parts.push(`${e.durationMin} min`);
  if (e.restSeconds !== null) parts.push(`rest ${e.restSeconds}s`);
  return parts.join(" · ");
}