import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate, formatMobile } from "@/lib/members";
import { ConfirmAction } from "@/components/confirm-action";
import { archiveTrainerAction, restoreTrainerAction, setTrainerActiveAction } from "./actions";

export const metadata = { title: "Trainers · GYM360" };

type Props = PageProps<"/trainers">;

const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "inactive", label: "Inactive" },
  { key: "archived", label: "Archived (deleted)" },
];

export default function TrainersPage(props: Props) {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#FFC107]">Trainers</h1>
          <p className="text-sm text-neutral-400">Your gym&apos;s trainers and coaches.</p>
        </div>
        <Link href="/trainers/new" className="rounded-lg bg-[#FFC107] px-5 py-2.5 text-sm font-bold text-black">
          + Add trainer
        </Link>
      </div>
      <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: Props["searchParams"] }) {
  await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" && FILTERS.some((f) => f.key === sp.status) ? sp.status : "all";
  const saved = typeof sp.saved === "string" ? sp.saved : "";
  const digits = q.replace(/\D/g, "");

  const trainers = await prisma.trainer.findMany({
    where: {
      ...(status === "archived" ? { deletedAt: { not: null } } : { deletedAt: null }),
      ...(status === "active" ? { isActive: true } : {}),
      ...(status === "inactive" ? { isActive: false } : {}),
      ...(q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" as const } },
              { trainerCode: { contains: q.toUpperCase() } },
              ...(digits.length >= 3 ? [{ mobile: { contains: digits } }] : []),
            ],
          }
        : {}),
    },
    include: { _count: { select: { members: { where: { deletedAt: null } } } } },
    orderBy: { trainerCode: "asc" },
  });

  return (
    <>
      {saved && (
        <p className="mb-4 rounded-lg border border-green-500/40 bg-green-500/10 px-4 py-2 text-sm text-green-300">
          Trainer {saved} saved.
        </p>
      )}

      <Form key={q + status} action="/trainers" className="mb-4 flex flex-wrap gap-2">
        <input
          name="q" defaultValue={q} placeholder="Search name, TRN ID or mobile"
          className="min-w-[200px] flex-1 rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]"
        />
        <select name="status" defaultValue={status} className="rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white">
          {FILTERS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
        </select>
        <button type="submit" className="rounded-lg bg-[#FFC107] px-5 text-sm font-bold text-black">Search</button>
      </Form>

      {trainers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
          No trainers{q || status !== "all" ? " match your search" : " yet. Click "}
          {!q && status === "all" && <span className="text-[#FFC107]">+ Add trainer</span>}.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-[#111111] text-xs uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-4 py-3">Trainer</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Specialisation</th>
                <th className="px-4 py-3">Members</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {trainers.map((t) => (
                <tr key={t.id} className="hover:bg-white/5">
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs text-[#FFC107]">{t.trainerCode}</span>{" "}
                    <span className="font-medium text-white">{t.fullName}</span>
                  </td>
                  <td className="px-4 py-3 text-neutral-300">{formatMobile(t.mobile)}</td>
                  <td className="px-4 py-3 text-neutral-400">{t.specialization ?? "—"}</td>
                  <td className="px-4 py-3 text-neutral-300">{t._count.members}</td>
                  <td className="px-4 py-3 text-neutral-400">{formatDate(t.joinedOn)}</td>
                  <td className="px-4 py-3">
                    {t.deletedAt ? (
                      <span className="rounded bg-red-500/15 px-2 py-0.5 text-xs text-red-300">Archived</span>
                    ) : t.isActive ? (
                      <span className="rounded bg-green-500/15 px-2 py-0.5 text-xs text-green-300">Active</span>
                    ) : (
                      <span className="rounded bg-neutral-500/20 px-2 py-0.5 text-xs text-neutral-300">Inactive</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {t.deletedAt ? (
                        <ConfirmAction
                          action={restoreTrainerAction.bind(null, t.trainerCode)}
                          triggerLabel="Restore"
                          title={`Restore ${t.fullName}?`}
                          message="The trainer will appear in the list again as Active."
                          confirmLabel="Yes, restore"
                          small
                        />
                      ) : (
                        <>
                          <Link
                            href={`/trainers/${t.trainerCode}/edit`}
                            className="rounded-lg border border-[#FFC107]/60 px-3 py-1.5 text-xs font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-black"
                          >
                            Edit
                          </Link>
                          <ConfirmAction
                            action={setTrainerActiveAction.bind(null, t.trainerCode, !t.isActive)}
                            triggerLabel={t.isActive ? "Deactivate" : "Activate"}
                            title={t.isActive ? `Deactivate ${t.fullName}?` : `Activate ${t.fullName}?`}
                            message={
                              t.isActive
                                ? "They won't be offered for new workout plans or members. Their history stays."
                                : "They can be assigned to members and workout plans again."
                            }
                            confirmLabel={t.isActive ? "Yes, deactivate" : "Yes, activate"}
                            small
                          />
                          <ConfirmAction
                            action={archiveTrainerAction.bind(null, t.trainerCode)}
                            triggerLabel="Delete"
                            title={`Delete ${t.fullName}?`}
                            message="The trainer will be archived and hidden. Old workout plans still show their name, and you can restore them later."
                            confirmLabel="Yes, archive trainer"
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