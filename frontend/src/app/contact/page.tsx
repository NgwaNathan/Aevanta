import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Clock, Mail, MapPin, PackageSearch, Phone, Receipt } from "lucide-react";
import { PageHero } from "@/components/site/page-hero";
import { ContactFormWithTopic } from "@/components/forms/contact-form-with-topic";
import { ContactForm } from "@/components/forms/contact-form";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact the AEVANTA team about shipping, business logistics, freight or partnerships.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  const { contact } = site;
  const details = [
    { icon: Mail, label: "Email", value: contact.email, href: contact.email ? `mailto:${contact.email}` : undefined },
    { icon: Phone, label: "Phone", value: contact.phone, href: contact.phone ? `tel:${contact.phone}` : undefined },
    { icon: MapPin, label: "Address", value: contact.address },
    { icon: Clock, label: "Hours", value: contact.hours },
  ].filter((d) => d.value);

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Talk to AEVANTA."
        intro="Questions about a shipment, business logistics, freight or partnerships — send us a message and our team will reply by email."
      />

      <section aria-label="Contact form" className="py-20 md:py-24">
        <div className="container-site grid gap-14 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <Suspense fallback={<ContactForm />}>
              <ContactFormWithTopic />
            </Suspense>
          </div>

          <aside className="space-y-4 self-start">
            {details.length > 0 && (
              <div className="border border-line bg-ink p-8">
                <h2 className="eyebrow text-signal">Contact details</h2>
                <dl className="mt-6 space-y-5">
                  {details.map(({ icon: Icon, label, value, href }) => (
                    <div key={label} className="flex gap-4">
                      <Icon className="mt-0.5 size-5 text-signal" aria-hidden />
                      <div>
                        <dt className="text-xs text-steel-light">{label}</dt>
                        <dd className="text-mist">{href ? <a href={href} className="hover:text-signal">{value}</a> : value}</dd>
                      </div>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            <div className="border border-line bg-ink p-8">
              <h2 className="eyebrow text-steel">Faster answers</h2>
              <ul className="mt-5 space-y-4">
                <li>
                  <Link href="/tracking" className="flex items-center gap-3 font-semibold text-warm hover:text-signal">
                    <PackageSearch className="size-5 text-signal" aria-hidden /> Track a shipment
                  </Link>
                </li>
                <li>
                  <Link href="/shipping#rates" className="flex items-center gap-3 font-semibold text-warm hover:text-signal">
                    <Receipt className="size-5 text-signal" aria-hidden /> Request shipping rates
                  </Link>
                </li>
              </ul>
              <p className="mt-6 text-sm text-steel-light">
                Shipping with us already? Include your <span className="font-mono text-mist">AEV-</span> tracking number in your message.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
