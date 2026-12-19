import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { todayInIndia } from "@/lib/members";
import { createMemberAction } from "../actions";
import { MemberForm } from "./member-form";

export const metadata = { title: "Add member · GYM360" };

export default function NewMemberPage() {
  return (
    <div className="max-w-3xl">
      <Link href="/members" className="mb-4 inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
        <ArrowLeft className="h-4 w-4" /> Back to members
      </Link>
      <h1 className="mb-6 text-2xl font-extrabold text-[#FFC107]">Add member</h1>
      <Suspense fallback={<p className="text-neutral-400">Loading form…</p>}>
        <FormWithToday />
      </Suspense>
    </div>
  );
}

async function FormWithToday() {
  await connection();
  return (
    <MemberForm
      today={todayInIndia()}
      action={createMemberAction}
      submitLabel="Save member"
      cancelHref="/members"
    />
  );
}