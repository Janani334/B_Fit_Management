import { prisma } from "@/lib/prisma";

const CATEGORIES = ["ADULT", "TEEN", "CHILD"] as const;
const STATUSES = ["ACTIVE", "INACTIVE", "EXPIRED", "FROZEN"] as const;

function isOneOf<T extends string>(list: readonly T[], value: string): value is T {
  return (list as readonly string[]).includes(value);
}

// Turns "+91 98765", "098765" etc. into plain digits for searching
function phoneDigits(query: string): string | null {
  if (!/^[\d\s+\-()]+$/.test(query)) return null; // contains letters → not a phone search
  let digits = query.replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.length >= 3 ? digits : null;
}

export async function searchMembers(params: {
  q?: string;
  category?: string;
  status?: string;
}) {
  const q = (params.q ?? "").trim();
  const rawCategory = params.category ?? "";
  const rawStatus = params.status ?? "";
  const category = isOneOf(CATEGORIES, rawCategory) ? rawCategory : undefined;
  const status = isOneOf(STATUSES, rawStatus) ? rawStatus : undefined;

  const digits = q ? phoneDigits(q) : null;
  const isPhoneSearch = digits !== null;

  const textFilter =
    q === ""
      ? undefined
      : isPhoneSearch
        ? [
            { contact: { primaryMobile: { contains: digits } } },
            { contact: { alternateMobile: { contains: digits } } },
          ]
        : [
            { fullName: { contains: q, mode: "insensitive" as const } },
            { memberCode: { contains: q.toUpperCase() } },
          ];

  const members = await prisma.member.findMany({
    where: {
      deletedAt: null,
      ...(category ? { category } : {}),
      ...(status ? { status } : {}),
      ...(textFilter ? { OR: textFilter } : {}),
    },
    include: { contact: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return { members, isPhoneSearch };
}