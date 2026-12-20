import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/session";
import { TrainerForm } from "../trainer-form";
import { createTrainerAction } from "../actions";

export const metadata = { title: "Add trainer · GYM360" };

export default function NewTrainerPage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-extrabold text-[#FFC107]">Add trainer</h1>
      <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
        <FormWithToday />
      </Suspense>
    </div>
  );
}

async function FormWithToday() {
  await connection();
  await requireUser();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return (
    <TrainerForm
      action={createTrainerAction}
      submitLabel="Save trainer"
      initialValues={{ fullName: "", mobile: "", email: "", gender: "", specialization: "", joinedOn: today, salary: "", notes: "" }}
    />
  );
}