import { Suspense } from "react";
import { connection } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { METHOD_LABEL } from "@/lib/payments";
import { istToday } from "@/lib/expenses";
import { ExpenseForm } from "../expense-form";

export const metadata = { title: "Add expense · GYM360" };

export default function NewExpensePage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-extrabold text-[#FFC107]">Add expense</h1>
      <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
        <FormLoader />
      </Suspense>
    </div>
  );
}

async function FormLoader() {
  await connection();
  await requireUser();
  const trainers = await prisma.trainer.findMany({
    where: { deletedAt: null },
    orderBy: { fullName: "asc" },
    select: { id: true, trainerCode: true, fullName: true },
  });

  return (
    <ExpenseForm
      methods={Object.entries(METHOD_LABEL) as [string, string][]}
      trainers={trainers.map((t) => ({ id: t.id, label: `${t.trainerCode} ${t.fullName}` }))}
      initialValues={{
        clientRequestId: randomUUID(),
        category: "", description: "", amount: "", spentOn: istToday(),
        method: "CASH", paidTo: "", referenceNo: "", trainerId: "", notes: "",
      }}
    />
  );
}