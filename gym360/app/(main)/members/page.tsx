import { Suspense } from "react";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { CATEGORY_LABEL, OWNER_LABEL, calculateAge, formatMobile, toIsoDate } from "@/lib/members";

export const metadata = { title: "Members · GYM360" };

export default function MembersPage(props: PageProps<"/members">) {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-[#FFC107]">Members</h1>
        <Link
          href="/members/new"
          style={{ background: "linear-gradient(90deg, #FFC107, #FF8C00)" }}
          className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-extrabold uppercase tracking-wider text-black hover:brightness-110"
        >
          <UserPlus className="h-4 w-4" /> Add member
        </Link>
      </div>
      <Suspense fallback={<p className="text-neutral-400">Loading members…</p>}>
        <MemberList searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

const CATEGORY_STYLE = {
  ADULT: "bg-sky-500/15 text-sky-300",
  TEEN: "bg-purple-500/15 text-purple-300",
  CHILD: "bg-emerald-500/15 text-emerald-300",
} as const;

async function MemberList({ searchParams }: { searchParams: PageProps<"/members">["searchParams"] }) {
  await requireUser();
  const { created } = await searchParams;

  const members = await prisma.member.findMany({
    where: { deletedAt: null },
    include: { contact: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <>
      {typeof created === "string" && (
        <p className="mb-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">
          ✔ Member {created} was added.
        </p>
      )}

      {members.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
          No members yet. Click <span className="text-[#FFC107]">Add member</span> to register the first one.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-[#111111] text-xs uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Age</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Number of</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-white/5">
                  <td className="px-4 py-3 font-mono text-[#FFC107]">{m.memberCode}</td>
                  <td className="px-4 py-3 font-medium text-white">{m.fullName}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded px-2 py-0.5 text-xs font-semibold ${CATEGORY_STYLE[m.category]}`}>
                      {CATEGORY_LABEL[m.category]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-neutral-300">{calculateAge(toIsoDate(m.dateOfBirth))}</td>
                  <td className="px-4 py-3 text-neutral-300">{m.contact ? formatMobile(m.contact.primaryMobile) : "—"}</td>
                  <td className="px-4 py-3 text-neutral-400">
                    {m.contact
                      ? m.contact.contactOwner === "SELF"
                        ? OWNER_LABEL.SELF
                        : `${m.contact.guardianName} (${m.contact.relationship})`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}