/**
 * Wire types for the AEVANTA public API (backend/logistics/serializers.py).
 * Field names mirror the JSON exactly (snake_case).
 */

export const SHIPMENT_STATUSES = [
  "created",
  "picked_up",
  "at_facility",
  "in_transit",
  "customs",
  "out_for_delivery",
  "delivered",
  "exception",
] as const;

export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

/**
 * City/area-level place. Coordinates of customer premises are rounded by the
 * API (~1 km); AEVANTA facility scans are exact. Null when not recorded.
 */
export type Place = {
  city: string;
  country: string;
  /** State / region code, e.g. "FL" — shipment origin/destination only. */
  region?: string;
  lat: number | null;
  lng: number | null;
};

export type TrackingEvent = {
  status: ShipmentStatus;
  description: string;
  location: Place | null;
  occurred_at: string;
};

export type PublicShipment = {
  reference: string;
  status: ShipmentStatus;
  service: string;
  origin: Place;
  destination: Place;
  /** Package facts carriers normally publish. No contents, names or addresses. */
  package: { pieces: number; weight_kg: number | null; packaging: string };
  created_at: string;
  updated_at: string;
  /** Newest first. Only events recorded by AEVANTA operations. */
  events: TrackingEvent[];
};

export const PARCEL_SIZES = [
  "envelope",
  "small",
  "medium",
  "large",
  "pallet",
] as const;
export type ParcelSize = (typeof PARCEL_SIZES)[number];

export const SERVICE_CODES = [
  "express",
  "international",
  "freight",
  "business",
] as const;
export type ServiceCode = (typeof SERVICE_CODES)[number];

export type RateRequestInput = {
  origin_country: string;
  destination_country: string;
  weight_kg: number;
  parcel_size: ParcelSize;
  name: string;
  email: string;
  phone?: string;
  service?: ServiceCode;
  origin_city?: string;
  destination_city?: string;
  quantity?: number;
  notes?: string;
  /** Honeypot — must stay empty. */
  website?: string;
};

export type RateRequestReceipt = { reference: string; created_at: string };

export const CONTACT_TOPICS = [
  "general",
  "tracking",
  "shipping",
  "business",
  "partnership",
  "other",
] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export type ContactInput = {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  topic: ContactTopic;
  message: string;
  website?: string;
};

export type ContactReceipt = { reference: string; created_at: string };

export type CoverageEntry = {
  country_code: string;
  city: string;
  services: ServiceCode[];
  notes: string;
};

/** DRF validation errors: field → messages (plus `non_field_errors`). */
export type FieldErrors = Record<string, string[]>;

/* ---- Website chat ------------------------------------------------------ */

export type ChatMessage = {
  id: number;
  author: "visitor" | "staff";
  /** Visitor's name, or the staff member's first name / "AEVANTA team". */
  name: string;
  body: string;
  created_at: string;
};

export type ChatThread = {
  id: string;
  reference: string;
  name: string;
  email: string;
  status: "open" | "closed";
  /** Someone on the team has the dashboard open right now. */
  online: boolean;
  messages: ChatMessage[];
  /** Replies the visitor hasn't seen (only on polls). */
  unread?: number;
};

/** Returned once when a chat starts (or is resumed from an email link). */
export type ChatSession = ChatThread & { token: string };

export type ChatStartInput = {
  name: string;
  email: string;
  tracking_reference?: string;
  message: string;
  page?: string;
  website?: string;
};
