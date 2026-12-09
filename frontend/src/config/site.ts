/**
 * Business facts. Anything that is not yet verified stays `null` and the UI
 * hides it — never fill these with guesses.
 */
export const site = {
  name: "AEVANTA",
  legalName: "AEVANTA Logistics",
  descriptor: "Global Logistics",
  tagline: "Moving the world. Delivering beyond.",
  description:
    "AEVANTA Logistics connects people and businesses through courier delivery, international shipping and freight transportation.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  contact: {
    email: null as string | null,
    phone: null as string | null,
    address: null as string | null,
    hours: null as string | null,
  },
  social: [] as { label: string; href: string }[],
} as const;
