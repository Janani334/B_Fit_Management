"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createSession, deleteCurrentSession } from "@/lib/session";

export type LoginState = { error: string | null; email: string };

// Used when the email doesn't exist, so a wrong email takes as long as a wrong password
let dummyHash: Promise<string> | null = null;
function getDummyHash() {
  dummyHash ??= hashPassword("placeholder-password-not-used");
  return dummyHash;
}

export async function loginAction(
  _previous: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Please enter your email and password.", email };
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    const passwordOk = await verifyPassword(
      password,
      user?.passwordHash ?? (await getDummyHash())
    );

    if (!user || !passwordOk) {
      return { error: "Incorrect email or password.", email };
    }

    const userAgent = (await headers()).get("user-agent");
    await createSession(user.id, userAgent);
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
  } catch (error) {
    console.error("Login failed:", error);
    return {
      error: "Could not sign in. Check your internet connection and try again.",
      email,
    };
  }

  redirect("/");
}

export async function logoutAction() {
  await deleteCurrentSession();
  redirect("/login");
}