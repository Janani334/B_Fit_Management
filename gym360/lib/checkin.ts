import { SETTING, getOpeningHours, getSetting, nowTimeInIndia } from "@/lib/settings";

// Is this the gym's current QR code?
export async function isValidGymKey(key: string): Promise<boolean> {
  if (!key) return false;
  const token = await getSetting(SETTING.checkinToken);
  return token !== null && token === key;
}

// Is check-in open right now?
export async function checkinHours() {
  const hours = await getOpeningHours();
  const now = nowTimeInIndia();
  return { open: now >= hours.from && now <= hours.to, hours };
}