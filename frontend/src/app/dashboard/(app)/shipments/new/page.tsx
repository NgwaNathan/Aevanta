import type { Metadata } from "next";
import { NewShipment } from "@/components/dashboard/new-shipment";

export const metadata: Metadata = { title: "New shipment" };

export default function NewShipmentPage() {
  return <NewShipment />;
}
