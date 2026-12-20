"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hashPassword, verifyPassword } from "@/lib/password";
import { SESSION_COOKIE } from "@/lib/auth-constants";
import type { ConfirmState } from "@/components/confirm-action";

export type PasswordState = { error?: string };

export async function changePasswordAction(_prev: PasswordState, fd: FormData): Promise<PasswordState> {
  const user = await requireUser();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const confirm = String(fd.get("confirm") ?? "");

  if (next.length < 8) return { error: "New password must be at least 8 characters." };
  if (next !== confirm) return { error: "The two new passwords don't match." };
  if (next === current) return { error: "New password must be different from the current one." };

  const row = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!row || !(await verifyPassword(current, row.passwordHash))) return { error: "Current password is wrong." };

  const passwordHash = await hashPassword(next);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.session.deleteMany({ where: { userId: user.id } }),
    prisma.auditLog.create({ data: { userId: user.id, action: "PASSWORD_CHANGED", entityType: "User", entityId: user.id } }),
  ]);

  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

export async function signOutEverywhereAction(_prev: ConfirmState, _fd: FormData): Promise<ConfirmState> {
  const user = await requireUser();
  await prisma.$transaction([
    prisma.session.deleteMany({ where: { userId: user.id } }),
    prisma.auditLog.create({ data: { userId: user.id, action: "SIGNED_OUT_EVERYWHERE", entityType: "User", entityId: user.id } }),
  ]);
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}