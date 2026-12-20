import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/members";
import { formatRupees } from "@/lib/money";
import { METHOD_LABEL } from "@/lib/payments";
import { istToday } from "@/lib/expenses";
import {
  CONDITION_LABEL, CONDITION_STYLE, EQUIPMENT_TYPE_LABEL, SERVICE_TYPE_LABEL, serviceDue,
  type ConditionKey, type EquipmentTypeKey, type ServiceTypeKey,
} from "@/lib/equipment";
import { ConfirmAction } from "@/components/confirm-action";
import { ServiceForm } from "../service-form";
import { recordServiceAction, voidServiceAction } from "../service-actions";

export const metadata = { title: "Equipment · GYM360" };

type Props = PageProps<"/equipment/[code]">;

export default function EquipmentDetailPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
      <Content params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: { params: Props["params"]; searchParams: Props["searchParams"] }) {
  await connection();
  await requireUser();
  const { code } = await params;
  const sp = await searchParams;
  const today = istToday();

  const e = await prisma.equipment.findUnique({
    where: { equipmentCode: code },
    include: {
      services: {
        orderBy: [{ servicedOn: "desc" }, { createdAt: "desc" }],
        include: { expense: { select: { expenseCode: true } } },
      },
    },
  });
  if (!e) notFound();

  const due = e.condition !== "RETIRED" ? serviceDue(e.nextServiceOn, today) : null;
  const totalCost = e.services.filter((s) => !s.voidedAt).reduce((sum, s) => sum + (s.costPaise ?? 0), 0);
  const warrantyOk = e.warrantyUntil ? e.warrantyUntil.toISOString().slice(0, 10) >= today : null;

  const info: [string, string][] = [
    ["Type", EQUIPMENT_TYPE_LABEL[e.type as EquipmentTypeKey]],
    ["Quantity", String(e.quantity)],
    ["Location", e.location ?? "—"],
    ["Brand / model", [e.brand, e.modelName].filter(Boolean).join(" · ") || "—"],
    ["Serial no.", e.serialNo ?? "—"],
    ["Purchased", e.purchasedOn ? formatDate(e.purchasedOn) : "—"],
    ["Price", e.purchasePricePaise !== null ? formatRupees(e.purchasePricePaise) : "—"],
    ["Warranty until", e.warrantyUntil ? `${formatDate(e.warrantyUntil)} (${warrantyOk ? "valid" : "expired"})` : "—"],
    ["Service every", e.serviceEveryDays ? `${e.serviceEveryDays} days` : "—"],
  ];

  return (
    <div className="space-y-6">
      {sp.saved && (
        <p className="rounded-lg border border-green-500/40 bg-green-500/10 px-4 py-2 text-sm text-green-300">Record saved.</p>
      )}
      {e.deletedAt && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          This equipment is archived. Restore it from the Equipment list (filter: Archived).
        </p>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/equipment" className="text-sm text-neutral-400 hover:text-[#FFC107]">← Equipment</Link>
          <h1 className="text-2xl font-extrabold text-white">
            <span className="font-mono text-base text-[#FFC107]">{e.equipmentCode}</span> {e.name}
          </h1>
          <div className="mt-1 flex gap-2">
            <span className={`rounded px-2 py-0.5 text-xs ${CONDITION_STYLE[e.condition as ConditionKey]}`}>
              {CONDITION_LABEL[e.condition as ConditionKey]}
            </span>
            {due && <span className={`rounded px-2 py-0.5 text-xs ${due.style}`}>Service {due.label.toLowerCase()}</span>}
          </div>
        </div>
        {!e.deletedAt && (
          <Link href={`/equipment/${e.equipmentCode}/edit`} className="rounded-lg border border-[#FFC107]/60 px-4 py-2 text-sm font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-black">
            Edit details
          </Link>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-[#FFC107]">Details</h2>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {info.map(([k, val]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-neutral-800 pb-2 text-sm">
                <dt className="text-neutral-400">{k}</dt>
                <dd className="text-right text-neutral-100">{val}</dd>
              </div>
            ))}
          </dl>
          {e.notes && <p className="mt-4 text-sm text-neutral-300">{e.notes}</p>}
        </section>

        <section className="rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-5">
          <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-[#FFC107]">Service summary</h2>
          <p className="text-xs text-neutral-400">Next service</p>
          <p className="mb-3 text-xl font-bold text-white">{e.nextServiceOn ? formatDate(e.nextServiceOn) : "Not set"}</p>
          <p className="text-xs text-neutral-400">Records</p>
          <p className="mb-3 text-xl font-bold text-white">{e.services.filter((s) => !s.voidedAt).length}</p>
          <p className="text-xs text-neutral-400">Total service / repair cost</p>
          <p className="text-xl font-bold text-orange-400">{formatRupees(totalCost)}</p>
        </section>
      </div>

      {!e.deletedAt && (
        <section className="rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-5">
          <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-[#FFC107]">Record service / repair</h2>
          <ServiceForm
            action={recordServiceAction.bind(null, e.equipmentCode)}
            methods={Object.entries(METHOD_LABEL) as [string, string][]}
            serviceEveryDays={e.serviceEveryDays}
            initialValues={{
              clientRequestId: randomUUID(), type: "SERVICE", servicedOn: today, description: "",
              cost: "", vendor: "", method: "CASH", addExpense: "", newCondition: "GOOD", nextServiceOn: "",
            }}
          />
        </section>
      )}

      <section className="rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-5">
        <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-[#FFC107]">History</h2>
        {e.services.length === 0 ? (
          <p className="text-sm text-neutral-400">No service or repair recorded yet.</p>
        ) : (
          <ul className="divide-y divide-neutral-800">
            {e.services.map((s) => (
              <li key={s.id} className={`flex flex-wrap items-start justify-between gap-3 py-3 ${s.voidedAt ? "opacity-50" : ""}`}>
                <div>
                  <p className={`text-sm text-white ${s.voidedAt ? "line-through" : ""}`}>
                    <span className="font-semibold">{formatDate(s.servicedOn)}</span>
                    <span className="ml-2 rounded bg-neutral-800 px-1.5 py-0.5 text-xs text-neutral-300">
                      {SERVICE_TYPE_LABEL[s.type as ServiceTypeKey]}
                    </span>{" "}
                    {s.description}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {[
                      s.vendor && `By ${s.vendor}`,
                      s.nextServiceOn && `Next: ${formatDate(s.nextServiceOn)}`,
                      s.expense && `Expense ${s.expense.expenseCode}`,
                    ].filter(Boolean).join(" · ")}
                  </p>
                  {s.voidedAt && <p className="text-xs text-red-300">Voided: {s.voidReason}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-white">{s.costPaise ? formatRupees(s.costPaise) : "Free"}</span>
                  {!s.voidedAt && !e.deletedAt && (
                    <ConfirmAction
                      action={voidServiceAction.bind(null, s.id, e.equipmentCode)}
                      triggerLabel="Void"
                      title="Void this record?"
                      message={`${formatDate(s.servicedOn)} · ${s.description}.${s.expense ? ` Its expense ${s.expense.expenseCode} will be voided too.` : ""} The next service date is NOT changed; fix it with Edit details if needed.`}
                      confirmLabel="Yes, void"
                      askReason
                      danger
                      small
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}