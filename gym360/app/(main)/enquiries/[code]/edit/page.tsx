import { Suspense } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { EnquiryForm } from "../../enquiry-form";
import { updateEnquiryAction } from "../../actions";

export const metadata = { title: "Edit enquiry · GYM360" };

type Props = PageProps<"/enquiries/[code]/edit">;

export default function EditEnquiryPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Props["params"] }) {
  await requireUser();
  const { code } = await params;
  const e = await prisma.enquiry.findUnique({ where: { enquiryCode: code } });
  if (!e || e.deletedAt) notFound();

  return (
    <div>
      <h1 className="mb-6 text-2xl font-extrabold text-[#FFC107]">
        Edit enquiry <span className="font-mono text-base text-neutral-400">{e.enquiryCode}</span>
      </h1>
      <EnquiryForm
        action={updateEnquiryAction.bind(null, e.enquiryCode)}
        submitLabel="Save changes"
        cancelHref={`/enquiries/${e.enquiryCode}`}
        initialValues={{
          fullName: e.fullName, mobile: e.mobile, gender: e.gender ?? "",
          age: e.age !== null ? String(e.age) : "", guardianName: e.guardianName ?? "",
          interestedIn: e.interestedIn ?? "", planInterest: e.planInterest ?? "",
          source: e.source, referredBy: e.referredBy ?? "",
          nextFollowUpOn: e.nextFollowUpOn ? e.nextFollowUpOn.toISOString().slice(0, 10) : "",
          notes: e.notes ?? "",
        }}
      />
    </div>
  );
}