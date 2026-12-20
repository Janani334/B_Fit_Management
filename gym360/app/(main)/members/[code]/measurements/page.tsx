import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { todayInIndia } from "@/lib/members";
import { addMeasurementAction } from "./actions";
import { MeasurementForm } from "./measurement-form";

export const metadata = { title: "Add measurement · GYM360" };

type Props = PageProps<"/members/[code]/measurements">;

export default function MeasurementPage(props: Props) {
  return (
    <div className="max-w-3xl">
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

  const lastWithHeight = await prisma.fitnessMeasurement.findFirst({
    where: { memberId: member.id, heightCm: { not: null } },
    orderBy: { measuredOn: "desc" },
    select: { heightCm: true },
  });

  return (
    <>
      <Link href={`/members/${memberCode}`} className="mb-4 inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
        <ArrowLeft className="h-4 w-4" /> Back to profile
      </Link>
      <h1 className="text-2xl font-extrabold text-[#FFC107]">Add measurement</h1>
      <p className="mb-6 font-mono text-sm text-neutral-400">{memberCode} · {member.fullName}</p>
      <MeasurementForm
        action={addMeasurementAction.bind(null, memberCode)}
        today={todayInIndia()}
        lastHeight={lastWithHeight?.heightCm ?? null}
        isAdult={member.category === "ADULT"}
        cancelHref={`/members/${memberCode}`}
      />
    </>
  );
}