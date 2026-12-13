import { Suspense } from "react";
import type { Metadata } from "next";
import { ShipmentLabel } from "@/components/dashboard/shipment-label";

export const metadata: Metadata = { title: "Shipping label" };

export default function ShipmentLabelPage() {
  return (
    <Suspense fallback={null}>
      <ShipmentLabel />
    </Suspense>
  );
}
