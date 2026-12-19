import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { randomUUID } from "node:crypto";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate, todayInIndia } from "@/lib/members";
import { formatRupees } from "@/lib/money";
import { MONEY_INCLUDE, membershipMoney } from "@/lib/payments";
import { recordPaymentAction } from "./actions";
import { PaymentForm } from "./payment-form";


export const metadata = { title: "Record payment · GYM360" };

type Props = PageProps<"/members/[code]/payment">;

export default function RecordPaymentPage(props: Props) {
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

  const memberships = await prisma.membership.findMany({
    where: { memberId: member.id, state: { not: "CANCELLED" } },
    include: MONEY_INCLUDE,
    orderBy: { startDate: "desc" },
  });

  const options = memberships
    .map((m) => {
      const { balance } = membershipMoney(m);
      return {
        id: m.id,
        balancePaise: balance,
        label: `${m.membershipCode} · ${m.planName} · ${formatDate(m.startDate)} – ${formatDate(m.endDate)} · Balance ${formatRupees(balance)}`,
      };
    })
    .filter((o) => o.balancePaise > 0);

  return (
    <>
      <Link href={`/members/${memberCode}`} className="mb-4 inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
        <ArrowLeft className="h-4 w-4" /> Back to profile
      </Link>
      <h1 className="text-2xl font-extrabold text-[#FFC107]">Record payment</h1>
      <p className="mb-6 font-mono text-sm text-neutral-400">{memberCode} · {member.fullName}</p>

      {options.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-8 text-center text-neutral-400">
          Nothing to collect: every membership is fully paid, or there is no membership yet.
        </div>
      ) : (
        <PaymentForm
          action={recordPaymentAction.bind(null, memberCode)}
          memberships={options}
          today={todayInIndia()}
          requestId={randomUUID()}
          cancelHref={`/members/${memberCode}`}
        />
      )}
    </>
  );
}