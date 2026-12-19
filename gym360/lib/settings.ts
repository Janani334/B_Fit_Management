import { prisma } from "@/lib/prisma";

export const SETTING = {
  checkinToken: "checkin.token",
  openFrom: "checkin.openFrom",
  openTo: "checkin.openTo",
} as const;

export const DEFAULT_OPEN_FROM = "05:00";
export const DEFAULT_OPEN_TO = "22:00";

export async function getSetting(key: string): Promise<string | null> {
  const row = await prisma.appSetting.findUnique({ where: { key } });
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await prisma.appSetting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });
}

export async function getOpeningHours(): Promise<{ from: string; to: string }> {
  const [from, to] = await Promise.all([getSetting(SETTING.openFrom), getSetting(SETTING.openTo)]);
  return { from: from ?? DEFAULT_OPEN_FROM, to: to ?? DEFAULT_OPEN_TO };
}

// Current time in India as "HH:MM"
export function nowTimeInIndia(): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata",
  }).format(new Date());
}

// "05:00" → "5:00 am"
export function formatClock(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}