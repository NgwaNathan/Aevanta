"use client";

import { useRouter } from "next/navigation";
import { PageHeader } from "./shell";
import type { CreatedShipment } from "@/lib/staff/types";
import { ShipmentForm } from "./shipment-form";

export function NewShipment() {
  const router = useRouter();
  return (
    <>
      <PageHeader
        eyebrow="Shipments"
        title="New shipment"
        description="A tracking number and barcode are generated as soon as the shipment is created."
      />
      <div className="max-w-5xl border border-line bg-graphite p-5 sm:p-8">
        <ShipmentForm
          mode="create"
          onSaved={(s) => {
            const { emails_sent = [], email_delivery = "" } =
              s as Partial<CreatedShipment>;
            const qs = new URLSearchParams({
              created: "1",
              emailed: emails_sent.join(","),
              delivery: email_delivery,
            });
            router.push(`/dashboard/shipments/${s.id}?${qs}`);
          }}
          onCancel={() => router.back()}
        />
      </div>
    </>
  );
}
