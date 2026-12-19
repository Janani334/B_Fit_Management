import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { todayInIndia } from "@/lib/members";
import { memberToFormValues } from "@/lib/member-snapshot";
import { updateMemberAction } from "../../actions";
import { MemberForm } from "../../new/member-form";

export const metadata = { title: "Edit member · GYM360" };

type Params = PageProps<"/members/[code]/edit">["params"];

export default function EditMemberPage(props: PageProps<"/members/[code]/edit">) {
  return (
    <div className="max-w-3xl">
      <Suspense fallback={<p className="text-neutral-400">Loading member…</p>}>
        <EditForm params={props.params} />
      </Suspense>
    </div>
  );
}

async function EditForm({ params }: { params: Params }) {
  await requireUser();
  await connection();
  const { code } = await params;
  const memberCode = code.toUpperCase();

  const member = await prisma.member.findFirst({
    where: { memberCode, deletedAt: null },
    include: { contact: true },
  });
  if (!member) notFound();

  // The member code is fixed into the action, so only this member can be changed
  const action = updateMemberAction.bind(null, memberCode);

  return (
    <>
      <Link href={`/members/${memberCode}`} className="mb-4 inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
        <ArrowLeft className="h-4 w-4" /> Back to profile
      </Link>
      <h1 className="text-2xl font-extrabold text-[#FFC107]">Edit member</h1>
      <p className="mb-6 font-mono text-sm text-neutral-400">{memberCode} · {member.fullName}</p>
      <MemberForm
        today={todayInIndia()}
        action={action}
        initialValues={memberToFormValues(member)}
        submitLabel="Save changes"
        cancelHref={`/members/${memberCode}`}
        excludeCode={memberCode}
      />
    </>
  );
}