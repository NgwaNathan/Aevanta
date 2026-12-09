import type { ShipmentStatus } from "@/lib/api/types";

export type StatusTone = "neutral" | "progress" | "success" | "attention";

export const statusGuide: Record<ShipmentStatus, { label: string; tone: StatusTone; meaning: string }> = {
  created: {
    label: "Shipment Created",
    tone: "neutral",
    meaning: "Your shipment has been registered with AEVANTA and is waiting to be collected or dropped off.",
  },
  picked_up: {
    label: "Picked Up",
    tone: "progress",
    meaning: "The shipment is in AEVANTA hands and on its way to our network.",
  },
  at_facility: {
    label: "At Sorting Facility",
    tone: "progress",
    meaning: "The shipment is being processed at a sorting or handling facility.",
  },
  in_transit: {
    label: "In Transit",
    tone: "progress",
    meaning: "The shipment is moving between locations toward its destination.",
  },
  customs: {
    label: "Customs Processing",
    tone: "attention",
    meaning: "For international shipments: the shipment is being cleared by customs. Duration depends on the destination authority.",
  },
  out_for_delivery: {
    label: "Out for Delivery",
    tone: "progress",
    meaning: "The shipment is with a courier for final delivery.",
  },
  delivered: {
    label: "Delivered",
    tone: "success",
    meaning: "The shipment has been delivered.",
  },
  exception: {
    label: "Delivery Exception",
    tone: "attention",
    meaning: "Something needs attention — for example an access issue or missing information. Our team will follow up; you can also contact us.",
  },
};

/** Order used by the visual progress bar (customs & exception are off-path states). */
export const progressPath: ShipmentStatus[] = ["created", "picked_up", "in_transit", "out_for_delivery", "delivered"];
