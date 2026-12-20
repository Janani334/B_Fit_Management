import { prisma } from "@/lib/prisma";
import { istToday } from "@/lib/expenses";

type S = "ACTIVE" | "INACTIVE" | "EXPIRED" | "FROZEN";

/** Makes every member's status match their memberships. Safe to run often. */
export async function refreshMemberStatuses() {
  const today = istToday();
  const members = await prisma.member.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      status: true,
      memberships: {
        where: { state: { not: "CANCELLED" } },
        select: { state: true, endDate: true },
      },
    },
  });

  const change: Record<S, string[]> = { ACTIVE: [], INACTIVE: [], EXPIRED: [], FROZEN: [] };
  for (const m of members) {
    let s: S = "INACTIVE";
    if (m.memberships.some((x) => x.state === "FROZEN")) s = "FROZEN";
    else if (m.memberships.some((x) => x.state === "ACTIVE" && x.endDate.toISOString().slice(0, 10) >= today)) s = "ACTIVE";
    else if (m.memberships.length > 0) s = "EXPIRED";
    if (m.status !== s) change[s].push(m.id);
  }

  await Promise.all(
    (Object.keys(change) as S[])
      .filter((s) => change[s].length > 0)
      .map((s) => prisma.member.updateMany({ where: { id: { in: change[s] } }, data: { status: s } })),
  );
}