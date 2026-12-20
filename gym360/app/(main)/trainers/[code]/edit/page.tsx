import { Suspense } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { TrainerForm } from "../../trainer-form";
import { updateTrainerAction } from "../../actions";

export const metadata = { title: "Edit trainer · GYM360" };

type Props = PageProps<"/trainers/[code]/edit">;

export default function EditTrainerPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Props["params"] }) {
  await requireUser();
  const { code } = await params;
  const t = await prisma.trainer.findUnique({ where: { trainerCode: code } });
  if (!t || t.deletedAt) notFound();

  return (
    <div>
      <h1 className="mb-6 text-2xl font-extrabold text-[#FFC107]">
        Edit trainer <span className="font-mono text-base text-neutral-400">{t.trainerCode}</span>
      </h1>
      <TrainerForm
        action={updateTrainerAction.bind(null, t.trainerCode)}
        submitLabel="Save changes"
        initialValues={{
          fullName: t.fullName,
          mobile: t.mobile,
          email: t.email ?? "",
          gender: t.gender ?? "",
          specialization: t.specialization ?? "",
          joinedOn: t.joinedOn.toISOString().slice(0, 10),
          salary: t.monthlySalaryPaise !== null ? String(t.monthlySalaryPaise / 100) : "",
          notes: t.notes ?? "",
        }}
      />
    </div>
  );
}