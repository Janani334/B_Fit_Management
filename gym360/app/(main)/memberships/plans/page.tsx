import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { formatRupees, paiseToInput } from "@/lib/money";
import { durationLabel } from "@/lib/plans";
import { savePlanAction, togglePlanAction } from "./actions";
import { PlanForm } from "./plan-form";
import { MembershipsTabs } from "@/components/memberships-tabs";

export const metadata = { title: "Membership plans · GYM360" };

type Props = PageProps<"/memberships/plans">;

export default function PlansPage(props: Props) {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold text-[#FFC107]">Memberships</h1>
      <MembershipsTabs current="plans" />
      <p className="mb-6 text-sm text-neutral-400">The plans you offer. Each new membership copies the plan&apos;s fee and length.</p>
      <Suspense fallback={<p className="text-neutral-400">Loading plans…</p>}>
        <PlansContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function PlansContent({ searchParams }: { searchParams: Props["searchParams"] }) {
  await requireUser();
  const sp = await searchParams;
  const editId = typeof sp.edit === "string" ? sp.edit : undefined;
  const saved = sp.saved === "1";

  const plans = await prisma.membershipPlan.findMany({
    orderBy: [{ isActive: "desc" }, { durationUnit: "asc" }, { durationValue: "asc" }],
    include: { _count: { select: { memberships: true } } },
  });
  const editing = editId ? plans.find((p) => p.id === editId) : undefined;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      {/* Plan list */}
      <div>
        {saved && (
          <p className="mb-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">
            ✔ Plan saved.
          </p>
        )}
        {plans.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
            No plans yet. Use the quick-fill buttons on the right to add your first plan.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-[#111111] text-xs uppercase tracking-wider text-neutral-400">
                <tr>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Length</th>
                  <th className="px-4 py-3">Fee</th>
                  <th className="px-4 py-3">Used</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {plans.map((p) => (
                  <tr key={p.id} className={p.isActive ? "hover:bg-white/5" : "opacity-50"}>
                    <td className="px-4 py-3 font-semibold text-white">
                      {p.name}
                      {p.description && <p className="text-xs font-normal text-neutral-500">{p.description}</p>}
                    </td>
                    <td className="px-4 py-3 text-neutral-300">{durationLabel(p.durationValue, p.durationUnit)}</td>
                    <td className="px-4 py-3 font-semibold text-[#FFC107]">{formatRupees(p.defaultFeePaise)}</td>
                    <td className="px-4 py-3 text-neutral-400">{p._count.memberships}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded px-2 py-0.5 text-xs font-semibold ${p.isActive ? "bg-emerald-500/15 text-emerald-300" : "bg-neutral-500/15 text-neutral-400"}`}>
                        {p.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link
                          href={`/memberships/plans?edit=${p.id}`}
                          className="rounded border border-neutral-700 px-3 py-1 text-xs text-neutral-300 hover:border-[#FFC107] hover:text-[#FFC107]"
                        >
                          Edit
                        </Link>
                        <form action={togglePlanAction.bind(null, p.id)}>
                          <button
                            type="submit"
                            className="rounded border border-neutral-700 px-3 py-1 text-xs text-neutral-300 hover:border-[#FFC107] hover:text-[#FFC107]"
                          >
                            {p.isActive ? "Deactivate" : "Activate"}
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / edit form */}
      <section className="h-fit rounded-xl border border-[#FFC107]/20 bg-[#111111] p-5">
        <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-[#FFC107]">
          {editing ? `Edit: ${editing.name}` : "Add a plan"}
        </h2>
        <PlanForm
          key={editing?.id ?? "new"}
          action={savePlanAction.bind(null, editing?.id ?? null)}
          isEdit={Boolean(editing)}
          initialValues={
            editing
              ? {
                  name: editing.name,
                  durationValue: String(editing.durationValue),
                  durationUnit: editing.durationUnit,
                  fee: paiseToInput(editing.defaultFeePaise),
                  description: editing.description ?? "",
                }
              : undefined
          }
        />
      </section>
    </div>
  );
}