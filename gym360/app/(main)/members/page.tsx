import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { Search, UserPlus } from "lucide-react";
import { requireUser } from "@/lib/session";
import { searchMembers } from "@/lib/member-search";
import { CATEGORY_LABEL, OWNER_LABEL, calculateAge, formatMobile, toIsoDate } from "@/lib/members";
import { ConfirmAction } from "@/components/confirm-action";
import { archiveMemberAction, restoreMemberAction } from "./actions";
import { refreshMemberStatuses } from "@/lib/member-status";

export const metadata = { title: "Members · GYM360" };

type SearchParams = PageProps<"/members">["searchParams"];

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
        <MembersContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const inputClass =
  "rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white " +
  "placeholder-neutral-500 outline-none focus:border-[#FFC107] focus:ring-2 focus:ring-[#FFC107]/40";

const CATEGORY_STYLE = {
  ADULT: "bg-sky-500/15 text-sky-300",
  TEEN: "bg-purple-500/15 text-purple-300",
  CHILD: "bg-emerald-500/15 text-emerald-300",
} as const;

const STATUS_STYLE = {
  ACTIVE: "bg-emerald-500/15 text-emerald-300",
  INACTIVE: "bg-neutral-500/15 text-neutral-300",
  EXPIRED: "bg-red-500/15 text-red-300",
  FROZEN: "bg-sky-500/15 text-sky-300",
} as const;

async function MembersContent({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();
  await refreshMemberStatuses();
  const sp = await searchParams;
  const q = first(sp.q) ?? "";
  const category = first(sp.category) ?? "";
  const status = first(sp.status) ?? "";
  const created = first(sp.created);
  const filtering = q !== "" || category !== "" || status !== "";

  const { members, isPhoneSearch } = await searchMembers({ q, category, status });

  return (
    <>
      {created && (
        <p className="mb-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">
          ✔ Member {created} was added.
        </p>
      )}

      {/* Search and filters */}
      <Form key={`${q}|${category}|${status}`} action="/members" className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search name, mobile number or GYM ID"
            className={`${inputClass} w-full pl-9`}
          />
        </div>
        <select name="category" defaultValue={category} className={inputClass}>
          <option value="">All categories</option>
          <option value="ADULT">Adults</option>
          <option value="TEEN">Teenagers</option>
          <option value="CHILD">Children</option>
        </select>
        <select name="status" defaultValue={status} className={inputClass}>
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="EXPIRED">Expired</option>
          <option value="FROZEN">Frozen</option>
          <option value="ARCHIVED">Archived (deleted)</option>
        </select>
        <button
          type="submit"
          className="rounded-lg bg-[#FFC107] px-5 py-2.5 text-sm font-bold text-black hover:brightness-110"
        >
          Search
        </button>
        {filtering && (
          <Link href="/members" className="rounded-lg border border-neutral-700 px-4 py-2.5 text-sm text-neutral-300 hover:bg-white/5">
            Clear
          </Link>
        )}
      </Form>

      {/* Shared number notice */}
      {isPhoneSearch && members.length > 1 && (
        <p className="mb-4 rounded-lg border border-[#FFC107]/40 bg-[#FFC107]/10 px-4 py-2 text-sm text-[#FFC107]">
          This number is shared by {members.length} members. Select the correct member below.
        </p>
      )}

      <p className="mb-2 text-xs text-neutral-500">
        {members.length} member{members.length === 1 ? "" : "s"}
        {filtering ? " found" : ""}
      </p>

      {members.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
          {filtering ? (
            "No members match your search."
          ) : (
            <>No members yet. Click <span className="text-[#FFC107]">Add member</span> to register the first one.</>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-[#111111] text-xs uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Age</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Number of</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-white/5">
                  <td className="px-4 py-3 font-mono text-[#FFC107]">
                    <Link href={`/members/${m.memberCode}`} className="hover:underline">{m.memberCode}</Link>
                  </td>
                  <td className="px-4 py-3 font-medium text-white">
                    <Link href={`/members/${m.memberCode}`} className="hover:text-[#FFC107]">{m.fullName}</Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded px-2 py-0.5 text-xs font-semibold ${CATEGORY_STYLE[m.category]}`}>
                      {CATEGORY_LABEL[m.category]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-neutral-300">{calculateAge(toIsoDate(m.dateOfBirth))}</td>
                  <td className="px-4 py-3 text-neutral-300">
                    {m.contact ? formatMobile(m.contact.primaryMobile) : "—"}
                  </td>
                  <td className="px-4 py-3 text-neutral-400">
                    {m.contact
                      ? m.contact.contactOwner === "SELF"
                        ? OWNER_LABEL.SELF
                        : `${m.contact.guardianName} (${m.contact.relationship})`
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    {m.deletedAt ? (
                      <span className="rounded bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-300">Archived</span>
                    ) : (
                      <span className={`rounded px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[m.status]}`}>
                        {m.status.charAt(0) + m.status.slice(1).toLowerCase()}
                                            </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/members/${m.memberCode}`}
                        className="rounded-lg border border-neutral-600 px-3 py-1.5 text-xs font-semibold text-neutral-200 hover:border-[#FFC107] hover:text-[#FFC107]"
                      >
                        View
                      </Link>
                      {m.deletedAt ? (
                        <ConfirmAction
                          action={restoreMemberAction.bind(null, m.memberCode)}
                          triggerLabel="Restore"
                          title={`Restore ${m.fullName}?`}
                          message="They will appear in the members list and search again, with all their history."
                          confirmLabel="Yes, restore"
                          small
                        />
                      ) : (
                        <>
                          <Link
                            href={`/members/${m.memberCode}/edit`}
                            className="rounded-lg border border-[#FFC107]/60 px-3 py-1.5 text-xs font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-black"
                          >
                            Edit
                          </Link>
                          <ConfirmAction
                            action={archiveMemberAction.bind(null, m.memberCode)}
                            triggerLabel="Delete"
                            title={`Delete ${m.fullName}?`}
                            message="The member will be archived: hidden from lists and search. Their memberships, payments and history are kept, and you can restore them later."
                            confirmLabel="Yes, archive member"
                            askReason
                            danger
                            small
                          />
                        </>
                      )}
                    </div>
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