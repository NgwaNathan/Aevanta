import type { Metadata } from "next";
import Link from "next/link";
import { FileWarning } from "lucide-react";
import { PageHero } from "@/components/site/page-hero";

/**
 * Legal pages. The section structure is in place; the wording must be supplied
 * by AEVANTA's legal advisers — nothing here should be read as policy text.
 */
const docs = {
  privacy: {
    title: "Privacy Policy",
    sections: [
      "Who we are",
      "What information we collect (tracking lookups, rate requests, contact messages)",
      "How we use your information",
      "Legal basis for processing",
      "How long we keep information",
      "Who we share information with",
      "Your rights",
      "How to contact us about privacy",
    ],
  },
  terms: {
    title: "Terms of Service",
    sections: ["Use of this website", "Rate requests are enquiries, not bookings", "Tracking information", "Shipping terms and conditions of carriage", "Limitation of liability", "Changes to these terms", "Governing law"],
  },
  cookies: {
    title: "Cookie Policy",
    sections: ["What cookies are", "Cookies this website uses", "Managing cookies", "Changes to this policy"],
  },
} as const;

export type DocKey = keyof typeof docs;

export function legalMetadata(key: DocKey): Metadata {
  return { title: docs[key].title, robots: { index: false } };
}

export function LegalPage({ doc: key }: { doc: DocKey }) {
  const doc = docs[key];
  return (
    <>
      <PageHero eyebrow="Legal" title={doc.title} />
      <section className="py-16 md:py-20">
        <div className="container-site max-w-3xl">
          <div role="note" className="flex gap-4 border border-warning/40 border-l-2 border-l-warning bg-warning/10 p-6">
            <FileWarning className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
            <div className="text-sm leading-relaxed text-mist">
              <p className="font-semibold text-warm">Pending legal review</p>
              <p className="mt-1">
                The final {doc.title.toLowerCase()} is being prepared. If you have a question in the meantime,{" "}
                <Link href="/contact" className="text-signal underline-offset-4 hover:underline">contact us</Link>.
              </p>
            </div>
          </div>
          <h2 className="mt-12 eyebrow text-steel">This document will cover</h2>
          <ol className="mt-5 space-y-3">
            {doc.sections.map((s, i) => (
              <li key={s} className="flex gap-4 border-b border-line pb-3 text-mist">
                <span className="font-mono text-sm text-signal">{String(i + 1).padStart(2, "0")}</span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
