import { Suspense } from "react";
import type { Metadata } from "next";
import { ShipmentDetail } from "@/components/dashboard/shipment-detail";

export const metadata: Metadata = { title: "Shipment" };

export default function ShipmentPage() {
  return (
    <Suspense fallback={null}>
      <ShipmentDetail />
    </Suspense>
  );
}
