import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertOctagon,
  ArrowRight,
  Banknote,
  BatteryWarning,
  Bomb,
  Biohazard,
  Box,
  FileText,
  Flame,
  Leaf,
  PawPrint,
  Pill,
  ShieldAlert,
  Tag,
  Swords,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/site/page-hero";
import { SectionHeading } from "@/components/site/section-heading";
import { RateRequestForm } from "@/components/forms/rate-request-form";

export const metadata: Metadata = {
  title: "Ship a Package",
  description:
    "How to ship with AEVANTA: request rates, confirm with our team, pack your shipment and track it online. Includes shipping guidelines and prohibited items.",
  alternates: { canonical: "/shipping" },
};

const steps = [
  { title: "Request rates", text: "Share the route, weight and size using the form below." },
  { title: "Confirm with our team", text: "We reply with a price and pickup or drop-off options." },
  { title: "Pack your shipment", text: "Follow our packing and labelling guidelines." },
  { title: "Hand it over", text: "At collection, or at an agreed drop-off point." },
  { title: "Track it", text: "Follow progress online with your AEVANTA tracking number." },
];

const guidelines = [
  {
    icon: Box,
    title: "Packing",
    points: [
      "Use a sturdy box in good condition, sized close to the contents.",
      "Wrap items individually and fill empty space so nothing moves.",
      "Seal all seams with strong packing tape — not string or masking tape.",
      "Place fragile items in the centre with at least 5 cm of cushioning.",
    ],
  },
  {
    icon: Tag,
    title: "Labelling",
    points: [
      "Attach the label to the largest flat surface, clear of seams.",
      "Remove or cover old labels and barcodes.",
      "Include a full return address and the recipient's contact details.",
      "For multi-piece shipments, label every piece.",
    ],
  },
  {
    icon: FileText,
    title: "Documents",
    points: [
      "International shipments need an accurate description and value of the contents.",
      "Commercial goods usually require a commercial invoice.",
      "Some destinations require extra permits or certificates.",
      "Our team will confirm the documents needed when we reply with your price.",
    ],
  },
];

const prohibited = [
  { icon: Bomb, label: "Explosives, fireworks and ammunition" },
  { icon: Swords, label: "Weapons and firearms, including replicas" },
  { icon: Flame, label: "Flammable liquids, gases and aerosols" },
  { icon: Biohazard, label: "Toxic, corrosive or infectious substances" },
  { icon: Pill, label: "Illegal drugs and controlled substances" },
  { icon: ShieldAlert, label: "Counterfeit or pirated goods" },
];

const restricted = [
  { icon: BatteryWarning, label: "Lithium batteries and devices containing them" },
  { icon: Banknote, label: "Cash, precious metals and negotiable instruments" },
  { icon: Leaf, label: "Perishable food, plants and seeds" },
  { icon: PawPrint, label: "Animal products and live animals" },
];

export default function ShippingPage() {
  return (
    <>
      <PageHero
        eyebrow="Ship a package"
        title="Ready to send? Here's how."
        intro="Request a price, confirm with our team and hand your shipment over — then follow it online. No account needed."
        image="shipping"
      >
        <Button asChild size="lg">
          <Link href="#rates">
            Request rates <ArrowRight aria-hidden />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="#guidelines">Shipping guidelines</Link>
        </Button>
      </PageHero>

      <section id="how-to-ship" aria-labelledby="how-to-ship-heading" className="py-24 md:py-28">
        <div className="container-site">
          <SectionHeading eyebrow="How to ship" title={<span id="how-to-ship-heading">Five steps from request to delivery</span>} />
          <ol className="mt-14 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-5">
            {steps.map((s, i) => (
              <li key={s.title} className="bg-obsidian p-7">
                <span className="font-mono text-3xl text-signal">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-6 font-display text-lg font-bold text-warm">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-steel-light">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="rates" aria-labelledby="rates-heading" className="border-y border-line bg-ink py-24 md:py-28">
        <div className="container-site grid gap-14 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <SectionHeading
              eyebrow="Request rates"
              title={<span id="rates-heading">Get a price for your shipment</span>}
              intro="The more detail you share, the more accurate our reply. Only the route, weight, size and your contact details are required."
            />
            <div className="mt-12">
              <RateRequestForm variant="full" />
            </div>
          </div>
          <aside aria-label="What happens next" className="self-start border border-line bg-obsidian p-8 lg:sticky lg:top-28">
            <h3 className="eyebrow text-signal">What happens next</h3>
            <ol className="mt-6 space-y-6">
              {[
                ["We review your request", "A member of our team checks the route, size and any special requirements."],
                ["You receive a price", "We email you a price and the pickup or drop-off options available."],
                ["You decide", "Nothing is booked or charged until you confirm with us."],
              ].map(([t, d], i) => (
                <li key={t} className="grid grid-cols-[2rem_1fr] gap-3">
                  <span className="font-mono text-sm text-signal">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="font-semibold text-warm">{t}</p>
                    <p className="mt-1 text-sm leading-relaxed text-steel-light">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-8 border-t border-line pt-6 text-sm text-steel-light">
              Shipping pallets or bulk cargo?{" "}
              <Link href="/services/freight#bulk-cargo" className="text-signal underline-offset-4 hover:underline">
                See AEVANTA Freight
              </Link>
              .
            </div>
          </aside>
        </div>
      </section>

      <section id="guidelines" aria-labelledby="guidelines-heading" className="py-24 md:py-28">
        <div className="container-site">
          <SectionHeading
            eyebrow="Shipping guidelines"
            title={<span id="guidelines-heading">Pack it right, label it clearly</span>}
            intro="Well-prepared shipments move faster and arrive in better condition."
          />
          <div className="mt-14 grid gap-4 lg:grid-cols-3">
            {guidelines.map(({ icon: Icon, title, points }) => (
              <div key={title} className="border border-line bg-ink p-8">
                <Icon className="size-7 text-signal" strokeWidth={1.6} aria-hidden />
                <h3 className="mt-5 font-display text-xl font-bold text-warm">{title}</h3>
                <ul className="mt-5 space-y-3">
                  {points.map((p) => (
                    <li key={p} className="flex gap-3 text-sm leading-relaxed text-mist">
                      <span aria-hidden className="mt-2 h-0.5 w-3 shrink-0 -skew-x-[26deg] bg-signal" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="prohibited-items" aria-labelledby="prohibited-heading" className="border-t border-line bg-ink py-24 md:py-28">
        <div className="container-site">
          <SectionHeading
            eyebrow="Prohibited items"
            title={<span id="prohibited-heading">What we can&apos;t carry</span>}
            intro="The categories below cannot be shipped, or need approval before shipping. Rules vary by destination — our team confirms what applies to your shipment when you request rates."
          />
          <div className="mt-14 grid gap-12 lg:grid-cols-2">
            <div>
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-warm">
                <AlertOctagon className="size-5 text-error" aria-hidden /> Prohibited
              </h3>
              <ul className="mt-5 grid gap-px border border-line bg-line sm:grid-cols-2">
                {prohibited.map(({ icon: Icon, label }) => (
                  <li key={label} className="flex items-center gap-4 bg-obsidian p-5 text-sm text-mist">
                    <Icon className="size-5 shrink-0 text-error" aria-hidden />
                    {label}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-warm">
                <ShieldAlert className="size-5 text-warning" aria-hidden /> Restricted — ask first
              </h3>
              <ul className="mt-5 grid gap-px border border-line bg-line sm:grid-cols-2">
                {restricted.map(({ icon: Icon, label }) => (
                  <li key={label} className="flex items-center gap-4 bg-obsidian p-5 text-sm text-mist">
                    <Icon className="size-5 shrink-0 text-warning" aria-hidden />
                    {label}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="mt-8 max-w-3xl text-sm text-steel-light">
            This list is a guide, not a complete legal list. Carrier rules and the laws of the origin and destination countries also apply. If you&apos;re
            unsure, <Link href="/contact" className="text-signal underline-offset-4 hover:underline">ask our team</Link> before shipping.
          </p>
        </div>
      </section>
    </>
  );
}
