import { SectionHeading } from "@/components/site/section-heading";
import { Reveal } from "@/components/site/reveal";

const steps = [
  {
    n: "01",
    title: "Request a price",
    text: "Tell us where your shipment is going, how much it weighs and its size. It takes under a minute.",
  },
  {
    n: "02",
    title: "Confirm with our team",
    text: "We reply with a price and pickup or drop-off options. Nothing is booked until you confirm.",
  },
  {
    n: "03",
    title: "Track every step",
    text: "Your shipment gets a AEVANTA tracking number you can follow online — no account needed.",
  },
];

/** Explains the quote-first process so there is no surprise about the absence of instant pricing. */
export function HowItWorks() {
  return (
    <section aria-labelledby="how-heading" className="border-y border-line bg-ink py-24 md:py-28">
      <div className="container-site">
        <SectionHeading eyebrow="How shipping works" title={<span id="how-heading">Three steps. No guesswork.</span>} />
        <ol className="mt-14 grid gap-px overflow-hidden border border-line bg-line md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.n} className="bg-ink">
              <Reveal delay={i * 0.08} className="relative h-full p-8 md:p-10">
                <span className="font-mono text-5xl font-medium text-signal/90 md:text-6xl">{s.n}</span>
                <h3 className="mt-8 font-display text-xl font-bold text-warm">{s.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-steel-light">{s.text}</p>
                {i < steps.length - 1 && (
                  <span aria-hidden className="absolute top-14 right-0 hidden h-px w-16 bg-gradient-to-r from-transparent to-signal md:block" />
                )}
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
