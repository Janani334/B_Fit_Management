import "dotenv/config";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { prisma } from "../lib/prisma";
import { hashPassword } from "../lib/password";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function main() {
  // Only one owner account is allowed
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log("An owner account already exists. Nothing was changed.");
    return;
  }

  const rl = readline.createInterface({ input, output });
  const name = (await rl.question("Owner full name: ")).trim();
  const email = (await rl.question("Owner email: ")).trim().toLowerCase();
  const password = await rl.question("Password (minimum 8 characters): ");
  const confirm = await rl.question("Type the password again: ");
  rl.close();

  if (name.length < 2) throw new Error("Name is too short.");
  if (!EMAIL_PATTERN.test(email)) throw new Error("Email address is not valid.");
  if (password.length < 8) throw new Error("Password must be at least 8 characters.");
  if (password !== confirm) throw new Error("The two passwords do not match.");

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({
    data: { name, email, passwordHash },
    select: { name: true, email: true },
  });

  console.log(`✔ Owner account created for ${user.name} (${user.email})`);
}

main()
  .catch((error) => {
    console.error("✘ Could not create the owner account:", error.message ?? error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());