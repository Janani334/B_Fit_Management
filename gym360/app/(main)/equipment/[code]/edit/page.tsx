import { Suspense } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { EquipmentForm } from "../../equipment-form";
import { updateEquipmentAction } from "../../actions";

export const metadata = { title: "Edit equipment · GYM360" };

type Props = PageProps<"/equipment/[code]/edit">;

const d = (x: Date | null) => (x ? x.toISOString().slice(0, 10) : "");

export default function EditEquipmentPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Props["params"] }) {
  await requireUser();
  const { code } = await params;
  const e = await prisma.equipment.findUnique({ where: { equipmentCode: code } });
  if (!e || e.deletedAt) notFound();

  return (
    <div>
      <h1 className="mb-6 text-2xl font-extrabold text-[#FFC107]">
        Edit equipment <span className="font-mono text-base text-neutral-400">{e.equipmentCode}</span>
      </h1>
      <EquipmentForm
        action={updateEquipmentAction.bind(null, e.equipmentCode)}
        submitLabel="Save changes"
        initialValues={{
          name: e.name, type: e.type, brand: e.brand ?? "", modelName: e.modelName ?? "",
          serialNo: e.serialNo ?? "", quantity: String(e.quantity), location: e.location ?? "",
          purchasedOn: d(e.purchasedOn),
          purchasePrice: e.purchasePricePaise !== null ? String(e.purchasePricePaise / 100) : "",
          warrantyUntil: d(e.warrantyUntil), condition: e.condition,
          serviceEveryDays: e.serviceEveryDays !== null ? String(e.serviceEveryDays) : "",
          nextServiceOn: d(e.nextServiceOn), notes: e.notes ?? "",
        }}
      />
    </div>
  );
}