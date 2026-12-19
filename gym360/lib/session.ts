import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE,
  IDLE_TIMEOUT_MS,
  ABSOLUTE_TIMEOUT_MS,
} from "@/lib/auth-constants";

export type CurrentUser = { id: string; name: string; email: string };

// Only a hash of the token is saved in the database
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string, userAgent?: string | null) {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();

  await prisma.session.create({
    data: {
      id: hashToken(token),
      userId,
      expiresAt: new Date(now + IDLE_TIMEOUT_MS),
      absoluteExpiresAt: new Date(now + ABSOLUTE_TIMEOUT_MS),
      userAgent: userAgent ? userAgent.slice(0, 255) : null,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(now + ABSOLUTE_TIMEOUT_MS),
  });
}

// cache() = checked only once per page load, even if used in many places
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { id: hashToken(token) },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!session) return null;

  const now = new Date();

  if (session.expiresAt <= now || session.absoluteExpiresAt <= now) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (now.getTime() - session.lastSeenAt.getTime() > 60_000) {
    const newExpiry = Math.min(
      now.getTime() + IDLE_TIMEOUT_MS,
      session.absoluteExpiresAt.getTime()
    );
    await prisma.session.update({
      where: { id: session.id },
      data: { lastSeenAt: now, expiresAt: new Date(newExpiry) },
    });
  }

  return session.user;
});

// Use in every protected page: returns the user or sends to login
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function deleteCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { id: hashToken(token) } });
  }
  cookieStore.delete(SESSION_COOKIE);
}