import { requireUser } from "@/lib/session";
import { Suspense } from "react";
import { EquipmentForm } from "../equipment-form";
import { createEquipmentAction } from "../actions";

export const metadata = { title: "Add equipment · GYM360" };

export default function NewEquipmentPage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-extrabold text-[#FFC107]">Add equipment</h1>
      <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>
        <Loader />
      </Suspense>
    </div>
  );
}

async function Loader() {
  await requireUser();
  return (
    <EquipmentForm
      action={createEquipmentAction}
      submitLabel="Save equipment"
      initialValues={{
        name: "", type: "", brand: "", modelName: "", serialNo: "", quantity: "1", location: "",
        purchasedOn: "", purchasePrice: "", warrantyUntil: "", condition: "GOOD",
        serviceEveryDays: "", nextServiceOn: "", notes: "",
      }}
    />
  );
}