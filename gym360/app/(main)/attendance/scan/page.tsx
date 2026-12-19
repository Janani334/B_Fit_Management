import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Scanner } from "./scanner";

export const metadata = { title: "Scan QR · GYM360" };

export default function ScanPage() {
  return (
    <div>
      <Link href="/attendance" className="mb-4 inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-[#FFC107]">
        <ArrowLeft className="h-4 w-4" /> Back to attendance
      </Link>
      <h1 className="mb-4 text-2xl font-extrabold text-[#FFC107]">Scan QR</h1>
      <Scanner />
    </div>
  );
}