import type { LucideIcon } from "lucide-react";
import { Building2, Plane, Truck, Zap } from "lucide-react";
import type { MediaKey } from "@/config/media";
import type { ServiceCode } from "@/lib/api/types";

/**
 * Service division copy. Describes what each service is for and how it works —
 * no timelines, prices, coverage or performance claims until AEVANTA confirms them.
 */
export type Service = {
  code: ServiceCode;
  slug: string;
  name: string;
  index: string;
  icon: LucideIcon;
  short: string;
  headline: string;
  intro: string;
  image: MediaKey;
  homeImage: MediaKey;
  includes: { title: string; text: string }[];
  idealFor: string[];
  feature?: { id: string; eyebrow: string; title: string; text: string; points: string[] };
};

export const services: Service[] = [
  {
    code: "express",
    slug: "express",
    name: "AEVANTA Express",
    index: "01",
    icon: Zap,
    short: "Courier and parcel delivery.",
    headline: "Parcels, handled with urgency.",
    intro:
      "Courier and parcel delivery for documents and packages that need to move quickly and arrive in good condition — with tracking from hand-over to delivery.",
    image: "express",
    homeImage: "homeExpress",
    includes: [
      { title: "Documents & parcels", text: "Envelopes, small boxes and standard parcels for personal and commercial senders." },
      { title: "Collection or drop-off", text: "Arrange a pickup with our team, or hand your parcel over at a AEVANTA point where available." },
      { title: "Shipment tracking", text: "Every Express shipment gets a AEVANTA tracking number you can follow online without an account." },
      { title: "Delivery updates", text: "Status changes are recorded by our operations team as your parcel moves." },
    ],
    idealFor: ["Contracts and time-sensitive documents", "Gifts and personal parcels", "Samples and small commercial orders"],
  },
  {
    code: "international",
    slug: "international",
    name: "AEVANTA International",
    index: "02",
    icon: Plane,
    short: "Cross-border parcel shipping.",
    headline: "Across borders, with clarity.",
    intro:
      "International parcel shipping with guidance on documentation and customs, so cross-border shipments are prepared correctly before they leave.",
    image: "international",
    homeImage: "homeInternational",
    includes: [
      { title: "Cross-border parcels", text: "Parcel shipping between supported origin and destination countries." },
      { title: "Customs documentation", text: "Guidance on commercial invoices, declarations and the information customs will ask for." },
      { title: "Customs status visibility", text: "When a shipment is with customs, tracking shows it — so you know where the delay sits." },
      { title: "Destination checks", text: "We confirm destination availability and restrictions when you request rates." },
    ],
    idealFor: ["Sending parcels to family abroad", "Cross-border ecommerce orders", "International document shipments"],
  },
  {
    code: "freight",
    slug: "freight",
    name: "AEVANTA Freight",
    index: "03",
    icon: Truck,
    short: "Commercial cargo and freight transportation.",
    headline: "Cargo that keeps business moving.",
    intro:
      "Freight transportation for commercial cargo — palletised goods, bulk loads and shipments too large or heavy for parcel networks — planned around your cargo.",
    image: "freight",
    homeImage: "homeFreight",
    includes: [
      { title: "Palletised freight", text: "Single pallets through to multi-pallet consignments." },
      { title: "Bulk and heavy cargo", text: "Planning for high-volume or heavy loads, including handling requirements." },
      { title: "Cargo planning", text: "We review dimensions, weight and handling needs before confirming a solution." },
      { title: "Shipment visibility", text: "Freight shipments carry a AEVANTA reference for tracking progress." },
    ],
    idealFor: ["Manufacturers and distributors", "Retail stock replenishment", "Project and equipment cargo"],
    feature: {
      id: "bulk-cargo",
      eyebrow: "Bulk cargo",
      title: "High-volume shipments, planned properly.",
      text: "Bulk and palletised cargo is quoted individually. Share the cargo type, pallet count, dimensions and any handling requirements and our freight team will come back with options.",
      points: ["Pallet count and dimensions", "Total weight and cargo type", "Loading and unloading conditions", "Hazardous or special-handling flags"],
    },
  },
  {
    code: "business",
    slug: "business",
    name: "AEVANTA Business",
    index: "04",
    icon: Building2,
    short: "Logistics solutions for businesses and ecommerce.",
    headline: "Logistics that scales with you.",
    intro:
      "Shipping support for companies and online sellers that ship regularly — one partner for parcels, international orders and freight, with a team that understands your operation.",
    image: "business",
    homeImage: "homeBusiness",
    includes: [
      { title: "Regular shipping", text: "A consistent process for businesses that send parcels or cargo every week." },
      { title: "Mixed shipment types", text: "Parcels, international orders and freight managed through one relationship." },
      { title: "Dedicated contact", text: "Talk to a AEVANTA team member who knows your account and shipping pattern." },
      { title: "Tracking for your customers", text: "Share AEVANTA tracking numbers so your customers can follow their orders." },
    ],
    idealFor: ["Online stores and marketplaces", "SMEs with regular shipping", "Distributors and wholesalers"],
    feature: {
      id: "ecommerce",
      eyebrow: "Ecommerce logistics",
      title: "Order delivery for online sellers.",
      text: "Whether you send ten orders a week or a thousand, we'll work with you on a shipping setup that fits — from domestic parcel delivery to cross-border orders.",
      points: ["Parcel delivery for customer orders", "Cross-border order shipping", "Shareable tracking for your customers", "Volume-based rate discussions"],
    },
  },
];

export function getService(slug: string) {
  return services.find((s) => s.slug === slug);
}
