import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, LifeBuoy, PackageSearch, Receipt } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/site/page-hero";
import { SectionHeading } from "@/components/site/section-heading";

export const metadata: Metadata = {
  title: "Help Center",
  description: "Answers about tracking, shipping and rates with AEVANTA, and how to reach our team.",
  alternates: { canonical: "/help" },
};

const groups = [
  {
    id: "tracking",
    title: "Tracking",
    faqs: [
      ["Where do I find my tracking number?", "Your AEVANTA tracking number starts with AEV- and appears on your shipping receipt and confirmation email. If you're the recipient, ask the sender to share it."],
      ["My tracking number isn't found.", "Check for typos — tracking numbers use letters and numbers in the format AEV-XXXX-XXXX-XXXX. A new shipment can take a short time to appear after it's registered. If it still isn't found, contact us with your details."],
      ["My shipment hasn't updated in a while.", "Updates are recorded when your shipment is scanned at key points. Longer gaps can happen during line-haul transport or customs clearance. If you're concerned, contact our team with your tracking number."],
      ["Do I need an account to track?", "No. Anyone with the tracking number can see the shipment status. We never show recipient addresses or phone numbers on the tracking page."],
      ["What does each status mean?", "See the status guide on the tracking page for a description of every status."],
    ],
  },
  {
    id: "shipping",
    title: "Shipping and rates",
    faqs: [
      ["Why isn't there an instant price?", "Rates depend on the route, size, weight and any special handling. Our team reviews each request and replies with a confirmed price, so you're never quoted a number we can't honour."],
      ["Is a rate request a booking?", "No. A rate request is an enquiry. Nothing is booked or charged until you confirm with our team."],
      ["Which countries do you ship to?", "Coverage is confirmed per shipment. Check the network page, or request rates and we'll confirm whether we can serve your route."],
      ["Can I ship pallets or bulk cargo?", "Yes — AEVANTA Freight handles commercial cargo. Share the cargo details through the contact form and our freight team will follow up."],
      ["What can't I ship?", "See the prohibited items section of the Ship a Package page. Rules vary by destination, so our team confirms what applies when you request rates."],
    ],
  },
] as const;

const shortcuts = [
  { icon: PackageSearch, title: "Track a shipment", href: "/tracking" },
  { icon: Receipt, title: "Request rates", href: "/shipping#rates" },
  { icon: LifeBuoy, title: "Contact support", href: "/contact" },
];

export default function HelpPage() {
  return (
    <>
      <PageHero eyebrow="Help center" title="How can we help?" intro="Quick answers about tracking, shipping and rates — and a direct line to our team when you need one." />

      <section aria-label="Shortcuts" className="border-b border-line">
        <ul className="container-site grid gap-px bg-line sm:grid-cols-3">
          {shortcuts.map(({ icon: Icon, title, href }) => (
            <li key={href} className="bg-obsidian">
              <Link href={href} className="group/s flex items-center justify-between gap-4 py-7 pr-4 sm:px-6">
                <span className="flex items-center gap-4 font-display font-bold text-warm">
                  <Icon className="size-6 text-signal" strokeWidth={1.6} aria-hidden />
                  {title}
                </span>
                <ArrowRight className="size-5 text-steel transition-[color,transform] group-hover/s:translate-x-1 group-hover/s:text-signal" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {groups.map((g) => (
        <section key={g.id} id={g.id} aria-labelledby={`${g.id}-heading`} className="py-20 even:border-t even:border-line even:bg-ink">
          <div className="container-site grid gap-10 lg:grid-cols-[1fr_2fr]">
            <SectionHeading eyebrow="FAQ" title={<span id={`${g.id}-heading`}>{g.title}</span>} />
            <Accordion type="multiple" className="border-t border-line">
              {g.faqs.map(([q, a]) => (
                <AccordionItem key={q} value={q} className="border-b border-line">
                  <AccordionTrigger className="py-6 text-base font-semibold text-warm hover:no-underline">{q}</AccordionTrigger>
                  <AccordionContent className="pb-6 text-sm leading-relaxed text-steel-light">{a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>
      ))}

      <section aria-labelledby="still-heading" className="border-t border-line py-20">
        <div className="container-site flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <h2 id="still-heading" className="font-display text-display-md font-extrabold text-warm uppercase">Still need help?</h2>
            <p className="mt-2 text-steel-light">Send us a message and a member of our team will get back to you.</p>
          </div>
          <Button asChild size="lg">
            <Link href="/contact">
              Contact our team <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
