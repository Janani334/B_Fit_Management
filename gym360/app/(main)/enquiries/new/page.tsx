import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/session";
import { istToday } from "@/lib/expenses";
import { EnquiryForm } from "../enquiry-form";
import { createEnquiryAction } from "../actions";

export const metadata = { title: "New enquiry · GYM360" };

export default function NewEnquiryPage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-extrabold text-[#FFC107]">New enquiry</h1>
      <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
        <Loader />
      </Suspense>
    </div>
  );
}

async function Loader() {
  await connection();
  await requireUser();
  return (
    <EnquiryForm
      action={createEnquiryAction}
      submitLabel="Save enquiry"
      cancelHref="/enquiries"
      initialValues={{
        fullName: "", mobile: "", gender: "", age: "", guardianName: "", interestedIn: "",
        planInterest: "", source: "WALK_IN", referredBy: "", nextFollowUpOn: istToday(), notes: "",
      }}
    />
  );
}