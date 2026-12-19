import { connection } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  await connection(); // always check live, never use a cached result

  try {
    const userCount = await prisma.user.count();
    return Response.json({
      status: "ok",
      database: "connected",
      users: userCount,
    });
  } catch (error) {
    console.error("Database health check failed:", error);
    return Response.json(
      { status: "error", database: "not connected" },
      { status: 500 }
    );
  }
}
