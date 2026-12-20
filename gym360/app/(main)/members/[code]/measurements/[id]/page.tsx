import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate, todayInIndia } from "@/lib/members";
import { MEASURE_FIELDS } from "@/lib/fitness";
import { updateMeasurementAction } from "../actions";
import { MeasurementForm } from "../measurement-form";

export const metadata = { title: "Edit measurement · GYM360" };

type Props = PageProps<"/members/[code]/measurements/[id]">;

export default function EditMeasurementPage(props: Props) {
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
  const { code, id } = await params;
  const memberCode = code.toUpperCase();

  const member = await prisma.member.findFirst({ where: { memberCode, deletedAt: null } });
  if (!member) notFound();

  const m = await prisma.fitnessMeasurement.findFirst({ where: { id, memberId: member.id } });
  if (!m) notFound();

  const initialValues: Record<string, string> = {
    measuredOn: m.measuredOn.toISOString().slice(0, 10),
    notes: m.notes ?? "",
  };
  for (const f of MEASURE_FIELDS) {
    const value = m[f.key];
    initialValues[f.key] = value === null ? "" : String(value);
  }

  return (
    <>
      <Link href={`/members/${memberCode}`} className="mb-4 inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
        <ArrowLeft className="h-4 w-4" /> Back to profile
      </Link>
      <h1 className="text-2xl font-extrabold text-[#FFC107]">Edit measurement</h1>
      <p className="mb-6 font-mono text-sm text-neutral-400">
        {memberCode} · {member.fullName} · {formatDate(m.measuredOn)}
      </p>
      <MeasurementForm
        action={updateMeasurementAction.bind(null, m.id, memberCode)}
        today={todayInIndia()}
        lastHeight={null}
        isAdult={member.category === "ADULT"}
        cancelHref={`/members/${memberCode}`}
        initialValues={initialValues}
        submitLabel="Save changes"
      />
    </>
  );
}