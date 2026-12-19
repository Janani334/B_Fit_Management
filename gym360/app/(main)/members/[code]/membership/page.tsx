import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate, toIsoDate, todayInIndia } from "@/lib/members";
import { addDays } from "@/lib/memberships";
import { createMembershipAction } from "./actions";
import { MembershipForm } from "./membership-form";

export const metadata = { title: "Membership · GYM360" };

type Props = PageProps<"/members/[code]/membership">;

export default function MembershipPage(props: Props) {
  return (
    <div className="max-w-2xl">
      <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
        <Loader params={props.params} />
      </Suspense>
    </div>
  );
}

async function Loader({ params }: { params: Props["params"] }) {
  await requireUser();
  await connection();
  const { code } = await params;
  const memberCode = code.toUpperCase();

  const member = await prisma.member.findFirst({ where: { memberCode, deletedAt: null } });
  if (!member) notFound();

  const [plans, latest] = await Promise.all([
    prisma.membershipPlan.findMany({
      where: { isActive: true },
      orderBy: [{ durationUnit: "asc" }, { durationValue: "asc" }],
    }),
    prisma.membership.findFirst({
      where: { memberId: member.id, state: { not: "CANCELLED" } },
      orderBy: { endDate: "desc" },
    }),
  ]);

  const today = todayInIndia();
  const nextFree = latest ? addDays(toIsoDate(latest.endDate), 1) : null;
  const defaultStart = nextFree && nextFree > today ? nextFree : today;

  return (
    <>
      <Link href={`/members/${memberCode}`} className="mb-4 inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
        <ArrowLeft className="h-4 w-4" /> Back to profile
      </Link>
      <h1 className="text-2xl font-extrabold text-[#FFC107]">{latest ? "Renew membership" : "Add membership"}</h1>
      <p className="mb-6 font-mono text-sm text-neutral-400">{memberCode} · {member.fullName}</p>

      {latest && (
        <p className="mb-4 rounded-lg border border-neutral-700 bg-white/5 px-4 py-2 text-sm text-neutral-300">
          Latest membership <span className="font-mono text-[#FFC107]">{latest.membershipCode}</span> ({latest.planName}) ends on{" "}
          <strong>{formatDate(latest.endDate)}</strong>. A renewal can start from the next day.
        </p>
      )}

      {plans.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-8 text-center text-neutral-400">
          No active plans yet.{" "}
          <Link href="/memberships/plans" className="text-[#FFC107] underline">Create a plan first</Link>.
        </div>
      ) : (
        <MembershipForm
          action={createMembershipAction.bind(null, memberCode)}
          plans={plans.map((p) => ({
            id: p.id,
            name: p.name,
            durationValue: p.durationValue,
            durationUnit: p.durationUnit,
            defaultFeePaise: p.defaultFeePaise,
          }))}
          defaultStart={defaultStart}
          cancelHref={`/members/${memberCode}`}
        />
      )}
    </>
  );
}