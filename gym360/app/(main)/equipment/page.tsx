import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/members";
import { istToday, addDaysIso } from "@/lib/expenses";
import {
  CONDITION_LABEL, CONDITION_STYLE, EQUIPMENT_TYPE_LABEL, serviceDue,
  type ConditionKey, type EquipmentTypeKey,
} from "@/lib/equipment";
import { ConfirmAction } from "@/components/confirm-action";
import { archiveEquipmentAction, restoreEquipmentAction } from "./actions";

export const metadata = { title: "Equipment · GYM360" };

type Props = PageProps<"/equipment">;

const FILTERS = [
  { key: "all", label: "All (in use)" },
  { key: "attention", label: "Needs attention" },
  { key: "due", label: "Service due (7 days)" },
  { key: "archived", label: "Archived (deleted)" },
];

export default function EquipmentPage(props: Props) {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#FFC107]">Equipment</h1>
          <p className="text-sm text-neutral-400">Machines, weights and accessories in the gym.</p>
        </div>
        <Link href="/equipment/new" className="rounded-lg bg-[#FFC107] px-5 py-2.5 text-sm font-bold text-black">
          + Add equipment
        </Link>
      </div>
      <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: Props["searchParams"] }) {
  await connection();
  await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" && FILTERS.some((f) => f.key === sp.status) ? sp.status : "all";
  const saved = typeof sp.saved === "string" ? sp.saved : "";
  const today = istToday();
  const in7 = new Date(addDaysIso(today, 7) + "T00:00:00Z");

  const ATTENTION: ConditionKey[] = ["NEEDS_SERVICE", "UNDER_REPAIR", "OUT_OF_ORDER"];

  const [items, all] = await Promise.all([
    prisma.equipment.findMany({
      where: {
        ...(status === "archived" ? { deletedAt: { not: null } } : { deletedAt: null }),
        ...(status === "attention" ? { condition: { in: ATTENTION } } : {}),
        ...(status === "due" ? { nextServiceOn: { lte: in7 }, condition: { not: "RETIRED" as const } } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" as const } },
                { equipmentCode: { contains: q.toUpperCase() } },
                { brand: { contains: q, mode: "insensitive" as const } },
                { serialNo: { contains: q, mode: "insensitive" as const } },
              ],
            }
          : {}),
      },
      orderBy: { equipmentCode: "asc" },
    }),
    prisma.equipment.findMany({
      where: { deletedAt: null, condition: { not: "RETIRED" } },
      select: { quantity: true, condition: true, nextServiceOn: true },
    }),
  ]);

  const totalUnits = all.reduce((s, e) => s + e.quantity, 0);
  const attention = all.filter((e) => ATTENTION.includes(e.condition as ConditionKey)).length;
  const due = all.filter((e) => serviceDue(e.nextServiceOn, today)).length;

  return (
    <>
      {saved && (
        <p className="mb-4 rounded-lg border border-green-500/40 bg-green-500/10 px-4 py-2 text-sm text-green-300">
          Equipment {saved} saved.
        </p>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-4 text-center">
          <p className="text-xs text-neutral-400">Items in use</p>
          <p className="text-2xl font-extrabold text-white">{all.length}</p>
          <p className="text-xs text-neutral-500">{totalUnits} pieces</p>
        </div>
        <Link href="/equipment?status=attention" className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-4 text-center hover:border-[#FFC107]/50">
          <p className="text-xs text-neutral-400">Needs attention</p>
          <p className={`text-2xl font-extrabold ${attention ? "text-orange-400" : "text-white"}`}>{attention}</p>
          <p className="text-xs text-neutral-500">service / repair / out of order</p>
        </Link>
        <Link href="/equipment?status=due" className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-4 text-center hover:border-[#FFC107]/50">
          <p className="text-xs text-neutral-400">Service due</p>
          <p className={`text-2xl font-extrabold ${due ? "text-red-400" : "text-white"}`}>{due}</p>
          <p className="text-xs text-neutral-500">overdue or within 7 days</p>
        </Link>
      </div>

      <Form key={q + status} action="/equipment" className="mb-4 flex flex-wrap gap-2">
        <input
          name="q" defaultValue={q} placeholder="Search name, EQP ID, brand or serial no."
          className="min-w-[200px] flex-1 rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white placeholder-neutral-500 outline-none focus:border-[#FFC107]"
        />
        <select name="status" defaultValue={status} className="rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white">
          {FILTERS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
        </select>
        <button type="submit" className="rounded-lg bg-[#FFC107] px-5 text-sm font-bold text-black">Search</button>
      </Form>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
          No equipment{q || status !== "all" ? " matches your search" : " yet. Click + Add equipment"}.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-[#111111] text-xs uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-4 py-3">Equipment</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Qty</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Condition</th>
                <th className="px-4 py-3">Next service</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {items.map((e) => {
                const dueBadge = e.condition !== "RETIRED" ? serviceDue(e.nextServiceOn, today) : null;
                return (
                  <tr key={e.id} className={e.deletedAt ? "opacity-60" : "hover:bg-white/5"}>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-[#FFC107]">{e.equipmentCode}</span>{" "}
                      <span className="font-medium text-white">{e.name}</span>
                      {(e.brand || e.modelName) && (
                        <p className="text-xs text-neutral-500">{[e.brand, e.modelName].filter(Boolean).join(" · ")}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-neutral-400">{EQUIPMENT_TYPE_LABEL[e.type as EquipmentTypeKey]}</td>
                    <td className="px-4 py-3 text-neutral-300">{e.quantity}</td>
                    <td className="px-4 py-3 text-neutral-400">{e.location ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded px-2 py-0.5 text-xs ${CONDITION_STYLE[e.condition as ConditionKey]}`}>
                        {CONDITION_LABEL[e.condition as ConditionKey]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-neutral-300">
                      {e.nextServiceOn ? formatDate(e.nextServiceOn) : "—"}
                      {dueBadge && <span className={`ml-2 rounded px-1.5 py-0.5 text-xs ${dueBadge.style}`}>{dueBadge.label}</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {e.deletedAt ? (
                          <ConfirmAction
                            action={restoreEquipmentAction.bind(null, e.equipmentCode)}
                            triggerLabel="Restore"
                            title={`Restore ${e.name}?`}
                            message="It will appear in the equipment list again."
                            confirmLabel="Yes, restore"
                            small
                          />
                        ) : (
                                                    <>
                            <Link
                              href={`/equipment/${e.equipmentCode}`}
                              className="rounded-lg border border-neutral-600 px-3 py-1.5 text-xs font-semibold text-neutral-200 hover:border-[#FFC107] hover:text-[#FFC107]"
                            >
                              View
                            </Link>
                            <Link
                              href={`/equipment/${e.equipmentCode}/edit`}
                              className="rounded-lg border border-[#FFC107]/60 px-3 py-1.5 text-xs font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-black"
                            >
                              Edit
                            </Link>
                            <ConfirmAction
                              action={archiveEquipmentAction.bind(null, e.equipmentCode)}
                              triggerLabel="Delete"
                              title={`Delete ${e.name}?`}
                              message="It will be archived and hidden. Its service history is kept, and you can restore it later. (If it's sold or broken for good, you can instead Edit → Condition: Retired.)"
                              confirmLabel="Yes, archive"
                              askReason
                              danger
                              small
                            />
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}