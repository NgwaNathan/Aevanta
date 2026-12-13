import { z } from "zod";
import { CONTACT_TOPICS, PARCEL_SIZES, SERVICE_CODES } from "@/lib/api/types";

/**
 * Tracking references: "AEV-" + 12 Crockford base32 characters, shown as
 * AEV-XXXX-XXXX-XXXX. Must match backend/logistics/references.py.
 */
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const REF_BODY = new RegExp(`^[${CROCKFORD}]{12}$`);

export function normalizeTrackingReference(raw: string): string | null {
  const compact = raw
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  const body = compact.startsWith("AEV") ? compact.slice(3) : compact;
  if (!REF_BODY.test(body)) return null;
  return `AEV-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8)}`;
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .optional()
    .or(z.literal(""));

const phone = z
  .string()
  .trim()
  .regex(/^[+()\d\s-]{6,24}$/, "Enter a valid phone number")
  .optional()
  .or(z.literal(""));

const country = z.string().length(2, "Select a country");

/** Step 1 of the rate request — the shipment itself. */
export const rateShipmentSchema = z.object({
  origin_country: country,
  destination_country: country,
  weight_kg: z.coerce
    .number({ error: "Enter the weight in kg" })
    .positive("Enter the weight in kg")
    .max(30000, "For shipments over 30,000 kg please contact our freight team"),
  parcel_size: z.enum(PARCEL_SIZES, { error: "Choose a size" }),
});

/** Step 2 — who to send the price to, plus optional detail. */
export const rateContactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.email("Enter a valid email address").max(254),
  phone,
  service: z.enum(SERVICE_CODES).optional().or(z.literal("")),
  origin_city: optionalText(120),
  destination_city: optionalText(120),
  quantity: z.coerce
    .number()
    .int()
    .min(1)
    .max(10000)
    .optional()
    .or(z.literal("")),
  notes: optionalText(2000),
  website: z.string().max(0).optional(),
});

export const rateRequestSchema = rateShipmentSchema.extend(
  rateContactSchema.shape,
);
export type RateRequestValues = z.input<typeof rateRequestSchema>;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.email("Enter a valid email address").max(254),
  phone,
  company: optionalText(160),
  topic: z.enum(CONTACT_TOPICS, { error: "Choose a topic" }),
  message: z
    .string()
    .trim()
    .min(10, "Tell us a little more (at least 10 characters)")
    .max(4000),
  website: z.string().max(0).optional(),
});
export type ContactValues = z.input<typeof contactSchema>;
