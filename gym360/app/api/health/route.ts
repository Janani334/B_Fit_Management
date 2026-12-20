
import { prisma } from "@/lib/prisma";

export async function GET() {
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", database: "connected" });
  } catch (e) {
    console.error("Health check failed:", e);
    const err = e as { code?: string; name?: string; message?: string };
    return Response.json(
      {
        status: "error",
        database: "not connected",
        hasDatabaseUrl,
        code: err.code ?? err.name ?? "unknown",
        hint: (err.message ?? "").split("\n").filter(Boolean).slice(-1)[0]?.slice(0, 160),
      },
      { status: 503 },
    );
  }
}
