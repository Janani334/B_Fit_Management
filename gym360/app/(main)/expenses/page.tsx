import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/members";
import { formatRupees } from "@/lib/money";
import { METHOD_LABEL } from "@/lib/payments";
import { EXPENSE_CATEGORY_LABEL, RANGES, expenseRange, istToday, type ExpenseCategoryKey } from "@/lib/expenses";
import { ConfirmAction } from "@/components/confirm-action";
import { voidExpenseAction } from "./actions";

export const metadata = { title: "Expenses · GYM360" };

type Props = PageProps<"/expenses">;

export default function ExpensesPage(props: Props) {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#FFC107]">Expenses</h1>
          <p className="text-sm text-neutral-400">Money spent on running the gym.</p>
        </div>
        <Link href="/expenses/new" className="rounded-lg bg-[#FFC107] px-5 py-2.5 text-sm font-bold text-black">
          + Add expense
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
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");

  const range = expenseRange(str("range"), istToday(), str("from"), str("to"));
  const cat = str("category") in EXPENSE_CATEGORY_LABEL ? (str("category") as ExpenseCategoryKey) : "";
  const saved = str("saved");

  const expenses = await prisma.expense.findMany({
    where: {
      spentOn: { gte: new Date(range.from + "T00:00:00Z"), lte: new Date(range.to + "T00:00:00Z") },
      ...(cat ? { category: cat } : {}),
    },
    include: { trainer: { select: { trainerCode: true, fullName: true } } },
    orderBy: [{ spentOn: "desc" }, { createdAt: "desc" }],
    take: 1000,
  });

  const valid = expenses.filter((e) => !e.voidedAt);
  const total = valid.reduce((s, e) => s + e.amountPaise, 0);
  const byCategory = new Map<string, number>();
  for (const e of valid) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amountPaise);
  const categoryTotals = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);

  const qs = new URLSearchParams({ range: range.key, ...(range.key === "custom" ? { from: range.from, to: range.to } : {}), ...(cat ? { category: cat } : {}) });
  const returnTo = `/expenses?${qs.toString()}`;

  return (
    <>
      {saved && (
        <p className="mb-4 rounded-lg border border-green-500/40 bg-green-500/10 px-4 py-2 text-sm text-green-300">
          Expense {saved} saved.
        </p>
      )}

      <Form key={returnTo} action="/expenses" className="mb-5 flex flex-wrap items-end gap-2">
        <select name="range" defaultValue={range.key} className="rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white">
          {RANGES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
        </select>
        <input type="date" name="from" defaultValue={range.from} className="rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white" />
        <input type="date" name="to" defaultValue={range.to} className="rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white" />
        <select name="category" defaultValue={cat} className="rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-sm text-white">
          <option value="">All categories</option>
          {Object.entries(EXPENSE_CATEGORY_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button type="submit" className="rounded-lg bg-[#FFC107] px-5 py-2.5 text-sm font-bold text-black">Show</button>
      </Form>
      <p className="-mt-3 mb-5 text-xs text-neutral-500">Dates are used only when you choose &quot;Custom&quot;.</p>

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-4 text-center">
          <p className="text-xs text-neutral-400">Total spent</p>
          <p className="text-2xl font-extrabold text-orange-400">{formatRupees(total)}</p>
          <p className="text-xs text-neutral-500">{formatDate(new Date(range.from + "T00:00:00Z"))} – {formatDate(new Date(range.to + "T00:00:00Z"))}</p>
        </div>
        <div className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-4 sm:col-span-2">
          <p className="mb-2 text-xs text-neutral-400">By category</p>
          {categoryTotals.length === 0 ? (
            <p className="text-sm text-neutral-500">No expenses in this period.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {categoryTotals.map(([k, paise]) => (
                <span key={k} className="rounded-lg bg-black/50 px-3 py-1.5 text-sm">
                  <span className="text-neutral-400">{EXPENSE_CATEGORY_LABEL[k as ExpenseCategoryKey]}</span>{" "}
                  <span className="font-semibold text-white">{formatRupees(paise)}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {expenses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
          No expenses in this period.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#FFC107]/15">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-[#111111] text-xs uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Expense</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Paid by</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {expenses.map((e) => (
                <tr key={e.id} className={e.voidedAt ? "opacity-50" : "hover:bg-white/5"}>
                  <td className="px-4 py-3 text-neutral-300">{formatDate(e.spentOn)}</td>
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs text-[#FFC107]">{e.expenseCode}</span>{" "}
                    <span className={`text-white ${e.voidedAt ? "line-through" : ""}`}>{e.description}</span>
                    {(e.paidTo || e.trainer) && (
                      <p className="text-xs text-neutral-500">
                        To: {e.trainer ? `${e.trainer.trainerCode} ${e.trainer.fullName}` : e.paidTo}
                        {e.referenceNo ? ` · Ref ${e.referenceNo}` : ""}
                      </p>
                    )}
                    {e.voidedAt && <p className="text-xs text-red-300">Voided: {e.voidReason}</p>}
                  </td>
                  <td className="px-4 py-3 text-neutral-400">{EXPENSE_CATEGORY_LABEL[e.category as ExpenseCategoryKey]}</td>
                  <td className="px-4 py-3 text-neutral-400">{METHOD_LABEL[e.method]}</td>
                  <td className={`px-4 py-3 text-right font-semibold ${e.voidedAt ? "text-neutral-500 line-through" : "text-white"}`}>
                    {formatRupees(e.amountPaise)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {e.voidedAt ? (
                      <span className="text-xs text-neutral-500">Voided</span>
                    ) : (
                      <ConfirmAction
                        action={voidExpenseAction.bind(null, e.id, returnTo)}
                        triggerLabel="Void"
                        title={`Void ${e.expenseCode}?`}
                        message={`${formatRupees(e.amountPaise)} · ${e.description}. It stays in the list as voided and is removed from totals. Add a new correct expense if needed.`}
                        confirmLabel="Yes, void expense"
                        askReason
                        danger
                        small
                      />
                    )}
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