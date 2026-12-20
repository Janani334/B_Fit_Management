import { prisma } from "@/lib/prisma";
import { formatMobile } from "@/lib/members";
import { assignTrainerAction } from "@/app/(main)/members/trainer-actions";

export async function TrainerCard({ memberCode, readOnly }: { memberCode: string; readOnly?: boolean }) {
  const member = await prisma.member.findUnique({
    where: { memberCode },
    select: { trainer: true },
  });
  const current = member?.trainer ?? null;

  const trainers = readOnly
    ? []
    : await prisma.trainer.findMany({
        where: { deletedAt: null, isActive: true },
        orderBy: { fullName: "asc" },
        select: { id: true, trainerCode: true, fullName: true, specialization: true },
      });

  const currentMissing = current && !trainers.some((t) => t.id === current.id);

  return (
    <section className="rounded-2xl border border-[#FFC107]/20 bg-[#0F0F0F] p-5">
      <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-[#FFC107]">Personal trainer</h2>

      {current ? (
        <div className="mb-4">
          <p className="font-semibold text-white">
            <span className="font-mono text-xs text-[#FFC107]">{current.trainerCode}</span> {current.fullName}
            {(!current.isActive || current.deletedAt) && (
              <span className="ml-2 rounded bg-neutral-500/20 px-2 py-0.5 text-xs text-neutral-300">Inactive</span>
            )}
          </p>
          <p className="text-sm text-neutral-400">
            {formatMobile(current.mobile)}
            {current.specialization ? ` · ${current.specialization}` : ""}
          </p>
        </div>
      ) : (
        <p className="mb-4 text-sm text-neutral-400">No trainer assigned.</p>
      )}

      {!readOnly && (
        <form action={assignTrainerAction.bind(null, memberCode)} className="flex gap-2">
          <select
            name="trainerId"
            defaultValue={current?.id ?? ""}
            className="flex-1 rounded-lg border border-neutral-700 bg-black/60 px-3 py-2 text-sm text-white outline-none focus:border-[#FFC107]"
          >
            <option value="">— No trainer —</option>
            {currentMissing && current && (
              <option value={current.id} disabled>
                {current.trainerCode} {current.fullName} (inactive)
              </option>
            )}
            {trainers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.trainerCode} {t.fullName}
                {t.specialization ? ` · ${t.specialization}` : ""}
              </option>
            ))}
          </select>
          <button type="submit" className="rounded-lg bg-[#FFC107] px-4 py-2 text-sm font-bold text-black">
            Save
          </button>
        </form>
      )}
    </section>
  );
}