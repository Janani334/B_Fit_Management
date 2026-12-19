import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

const COOKIE = "gym360_device";
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

function hash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// After a successful verification: remember this phone for one year
export async function rememberDevice(mobile: string) {
  const token = randomBytes(32).toString("base64url");
  await prisma.memberDevice.create({ data: { tokenHash: hash(token), primaryMobile: mobile } });
  const cookieStore = await cookies();
  cookieStore.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/checkin",
    maxAge: ONE_YEAR_SECONDS,
  });
}

// Which mobile number this phone was verified for (or null)
export async function deviceMobile(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const device = await prisma.memberDevice.findUnique({ where: { tokenHash: hash(token) } });
  if (!device || device.revokedAt) return null;
  await prisma.memberDevice.update({ where: { id: device.id }, data: { lastSeenAt: new Date() } });
  return device.primaryMobile;
}

export async function forgetDevice() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE)?.value;
  if (token) {
    await prisma.memberDevice.updateMany({ where: { tokenHash: hash(token) }, data: { revokedAt: new Date() } });
  }
  cookieStore.delete({ name: COOKIE, path: "/checkin" });
}