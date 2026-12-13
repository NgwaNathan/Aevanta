import { Suspense } from "react";
import type { Metadata } from "next";
import { ShipmentsList } from "@/components/dashboard/shipments-list";

export const metadata: Metadata = { title: "Shipments" };

export default function ShipmentsPage() {
  return (
    <Suspense fallback={null}>
      <ShipmentsList />
    </Suspense>
  );
}
