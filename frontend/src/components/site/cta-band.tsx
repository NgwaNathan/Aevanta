import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Monogram } from "@/components/brand/monogram";

type CtaBandProps = {
  title?: string;
  text?: string;
  cta?: { label: string; href: string };
  secondary?: { label: string; href: string };
};

/** The orange closing band used at the end of most pages. */
export function CtaBand({
  title = "Ready to move?",
  text = "Tell us what you need to ship and our team will help you find the right logistics solution.",
  cta = { label: "Request rates", href: "/shipping#rates" },
  secondary = { label: "Contact our team", href: "/contact" },
}: CtaBandProps) {
  return (
    <section className="relative overflow-hidden bg-signal text-obsidian">
      <Monogram
        tone="dark"
        className="pointer-events-none absolute -right-16 -bottom-10 w-[34rem] opacity-[0.12] md:-right-8"
      />
      <div className="container-site relative flex flex-col gap-10 py-20 md:py-24 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h2 className="font-display text-display-xl font-extrabold uppercase">{title}</h2>
          <p className="mt-5 text-lg leading-relaxed text-obsidian/80">{text}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="inverse" size="lg">
            <Link href={cta.href}>
              {cta.label}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
          {secondary && (
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-obsidian/40 text-obsidian hover:border-obsidian hover:bg-obsidian/5"
            >
              <Link href={secondary.href}>{secondary.label}</Link>
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
