/** Wire types for the staff API (backend/logistics/staff_serializers.py, staff_views.py). */

import type { ParcelSize, ServiceCode, ShipmentStatus } from "@/lib/api/types";

export type { ShipmentStatus };

export type StaffUser = {
  username: string;
  name: string;
  email: string;
  is_superuser: boolean;
};

export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export type StaffEvent = {
  id: number;
  status: ShipmentStatus;
  status_display: string;
  description: string;
  location_address: string;
  location_city: string;
  location_country: string;
  location_lat: number | null;
  location_lng: number | null;
  occurred_at: string;
  created_at: string;
};

export type ShipmentListItem = {
  id: string;
  reference: string;
  service: ServiceCode;
  service_display: string;
  status: ShipmentStatus;
  status_display: string;
  origin_city: string;
  origin_country: string;
  destination_city: string;
  destination_country: string;
  sender_name: string;
  recipient_name: string;
  created_at: string;
  updated_at: string;
};

/** Writable shipment fields (create / edit). */
export type ShipmentInput = {
  service: ServiceCode | "";
  origin_city: string;
  origin_region: string;
  origin_postal_code: string;
  origin_country: string;
  destination_city: string;
  destination_region: string;
  destination_postal_code: string;
  destination_country: string;
  sender_name: string;
  sender_email: string;
  sender_phone: string;
  pickup_address: string;
  recipient_name: string;
  recipient_email: string;
  recipient_phone: string;
  recipient_address: string;
  contents: string;
  pieces: number | string;
  weight_kg: number | string | null;
  parcel_size: ParcelSize | "";
  internal_notes: string;
};

export type StaffShipment = Omit<
  ShipmentInput,
  "service" | "pieces" | "weight_kg"
> &
  Omit<ShipmentListItem, "sender_name" | "recipient_name"> & {
    pieces: number;
    weight_kg: string | null;
    created_by: string | null;
    origin_lat: number | null;
    origin_lng: number | null;
    destination_lat: number | null;
    destination_lng: number | null;
    events: StaffEvent[];
  };

export type EventInput = {
  status: ShipmentStatus;
  occurred_at: string;
  description: string;
  location_address: string;
  location_city: string;
  location_country: string;
  /** Exact point picked on the map; omit to geocode the address/city on save. */
  location_lat?: number | null;
  location_lng?: number | null;
};

export type Stats = {
  range: { days: number; start: string; end: string; generated_at: string };
  kpis: {
    total: number;
    active: number;
    delivered: number;
    exceptions: number;
    created_in_range: number;
    created_prev_range: number;
    open_rate_requests: number;
    unhandled_messages: number;
  };
  series: { date: string; created: number; delivered: number }[];
  by_status: { status: ShipmentStatus; label: string; count: number }[];
  by_service: { service: ServiceCode; label: string; count: number }[];
  top_routes: { origin: string; destination: string; count: number }[];
  recent: ShipmentListItem[];
};

export type RateRequestState = "new" | "quoted" | "closed";

export type StaffRateRequest = {
  id: number;
  reference: string;
  origin_country: string;
  origin_city: string;
  destination_country: string;
  destination_city: string;
  weight_kg: string;
  parcel_size: ParcelSize;
  parcel_size_display: string;
  quantity: number | null;
  service: ServiceCode | "";
  service_display: string;
  name: string;
  email: string;
  phone: string;
  notes: string;
  state: RateRequestState;
  created_at: string;
};

export type StaffContactMessage = {
  id: number;
  reference: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  topic: string;
  topic_display: string;
  message: string;
  handled: boolean;
  created_at: string;
};

export type EmailAudience = "recipient" | "sender";

/** "console" = no email service configured yet; emails are printed to the server log. */
export type EmailDelivery = "console" | "smtp" | string;

export type CreatedShipment = StaffShipment & {
  emails_sent: EmailAudience[];
  email_delivery: EmailDelivery;
};

export type EmailPreview = {
  audience: EmailAudience;
  to: string;
  subject: string;
  html: string;
  delivery: EmailDelivery;
  enabled: boolean;
};

/** Result of splitting a pasted address (backend/logistics/address_parse.py). */
export type ParsedAddress = {
  name: string;
  street: string;
  city: string;
  region: string;
  postal_code: string;
  country: string;
  email: string;
  phone: string;
  notes: string[];
};

/* ---- Website chat ------------------------------------------------------ */

export type ChatStatus = "open" | "closed";

export type StaffChatMessage = {
  id: number;
  author: "visitor" | "staff";
  name: string;
  body: string;
  /** Staff reply was also sent by email. */
  emailed: boolean;
  created_at: string;
};

export type ConversationListItem = {
  id: string;
  reference: string;
  name: string;
  email: string;
  tracking_reference: string;
  status: ChatStatus;
  staff_unread: number;
  last_message_at: string;
  created_at: string;
  preview: string | null;
  preview_author: "visitor" | "staff" | null;
};

export type Conversation = Omit<
  ConversationListItem,
  "preview" | "preview_author"
> & {
  shipment_id: string | null;
  page_url: string;
  /** The visitor's chat window polled in the last ~45 s. */
  visitor_online: boolean;
  visitor_last_seen_at: string | null;
  messages: StaffChatMessage[];
};

export type ChatSummary = { unread: number; open: number };

/** Addresses on outgoing email (staff_views.EmailSettingsView). */
export type EmailSettingsInput = {
  from_name: string;
  from_email: string;
  support_email: string;
  notify_email: string;
  shipment_emails_enabled: boolean;
};

export type EmailSettings = EmailSettingsInput & {
  updated_at: string;
  updated_by: string | null;
  delivery: EmailDelivery;
  can_edit: boolean;
};
