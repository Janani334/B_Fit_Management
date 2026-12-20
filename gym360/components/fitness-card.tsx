import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/members";
import { MEASURE_FIELDS, bmiCategory, calcBmi, fmtNum } from "@/lib/fitness";
import { LineChart } from "@/components/line-chart";
import { ConfirmAction } from "@/components/confirm-action";
import { deleteMeasurementAction } from "@/app/(main)/members/[code]/measurements/actions";

type Props = { memberId: string; memberCode: string; isAdult: boolean; readOnly?: boolean };

function shortDate(d: Date) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(d);
}

export async function FitnessCard({ memberId, memberCode, isAdult, readOnly = false }: Props) {
  const rows = await prisma.fitnessMeasurement.findMany({
    where: { memberId },
    orderBy: [{ measuredOn: "asc" }, { createdAt: "asc" }],
    take: 100,
  });

  const latest = rows[rows.length - 1];
  const previous = rows[rows.length - 2];

  const knownHeight = [...rows].reverse().find((r) => r.heightCm)?.heightCm ?? null;
  const bmi = latest ? calcBmi(latest.weightKg, latest.heightCm ?? knownHeight) : null;
  const category = bmi ? bmiCategory(bmi, isAdult) : null;

  const series = (key: "weightKg" | "waistCm") =>
    rows.filter((r) => r[key] !== null).map((r) => ({ label: shortDate(r.measuredOn), value: r[key] as number }));

  return (
    <section className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5 lg:col-span-2">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#FFC107]">Fitness progress</h2>
        {!readOnly && (
          <Link
            href={`/members/${memberCode}/measurements`}
            className="rounded-lg bg-[#FFC107] px-3 py-1.5 text-xs font-bold text-black hover:brightness-110"
          >
            Add measurement
          </Link>
        )}
      </div>

      {!latest ? (
        <p className="text-sm text-neutral-500">No measurements yet.</p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-xs text-neutral-500">
              Latest: {formatDate(latest.measuredOn)}
              {previous ? ` · compared with ${formatDate(previous.measuredOn)}` : ""}
            </p>
            <table className="w-full text-sm">
              <thead className="text-xs text-neutral-500">
                <tr>
                  <th className="py-1 text-left font-normal">Measure</th>
                  {previous && <th className="py-1 text-right font-normal">Before</th>}
                  <th className="py-1 text-right font-normal">Now</th>
                  {previous && <th className="py-1 text-right font-normal">Change</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {MEASURE_FIELDS.map((f) => {
                  const now = latest[f.key];
                  const before = previous?.[f.key] ?? null;
                  if (now === null && before === null) return null;
                  const diff = now !== null && before !== null ? Math.round((now - before) * 10) / 10 : null;
                  return (
                    <tr key={f.key}>
                      <td className="py-1.5 text-neutral-400">{f.label}</td>
                      {previous && (
                        <td className="py-1.5 text-right text-neutral-500">{before !== null ? `${fmtNum(before)} ${f.unit}` : "—"}</td>
                      )}
                      <td className="py-1.5 text-right font-semibold text-white">{now !== null ? `${fmtNum(now)} ${f.unit}` : "—"}</td>
                      {previous && (
                        <td className="py-1.5 text-right text-neutral-300">
                          {diff === null || diff === 0 ? "—" : `${diff > 0 ? "▲" : "▼"} ${fmtNum(Math.abs(diff))}`}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {bmi && category && (
              <p className="mt-3 text-sm text-neutral-300">
                BMI <span className="text-lg font-bold text-white">{bmi}</span>{" "}
                <span className={`ml-1 rounded px-2 py-0.5 text-xs font-semibold ${category.style}`}>{category.label}</span>
              </p>
            )}
          </div>

          <div className="space-y-3">
            <LineChart title="Weight" unit="kg" points={series("weightKg")} />
            <LineChart title="Waist" unit="cm" points={series("waistCm")} color="#38bdf8" />
            {rows.length < 2 && <p className="text-xs text-neutral-500">Charts appear after the second measurement.</p>}
          </div>

          <div className="lg:col-span-2">
            <p className="mb-1 text-xs uppercase tracking-wider text-neutral-500">History</p>
            <ul className="divide-y divide-neutral-800 text-sm">
              {[...rows].reverse().map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-neutral-300">
                    {formatDate(r.measuredOn)}
                    <span className="text-neutral-500">
                      {r.weightKg !== null ? ` · ${fmtNum(r.weightKg)} kg` : ""}
                      {r.waistCm !== null ? ` · waist ${fmtNum(r.waistCm)} cm` : ""}
                      {r.thighCm !== null ? ` · thigh ${fmtNum(r.thighCm)} cm` : ""}
                      {r.notes ? ` · ${r.notes}` : ""}
                    </span>
                  </span>
                  {!readOnly && (
                    <div className="flex gap-2">
                      <Link
                        href={`/members/${memberCode}/measurements/${r.id}`}
                        className="rounded-lg border border-[#FFC107]/60 px-3 py-1.5 text-xs font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-black"
                      >
                        Edit
                      </Link>
                      <ConfirmAction
                        action={deleteMeasurementAction.bind(null, r.id, memberCode)}
                        triggerLabel="Delete"
                        title={`Delete the ${formatDate(r.measuredOn)} measurement?`}
                        message="Use this only if it was entered by mistake. The old values are kept in the activity timeline."
                        confirmLabel="Yes, delete"
                        askReason
                        danger
                        small
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}