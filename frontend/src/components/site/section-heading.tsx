import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  eyebrow?: string;
  title: React.ReactNode;
  intro?: React.ReactNode;
  align?: "left" | "center";
  as?: "h1" | "h2";
  className?: string;
  /** Tone for use on the orange band. */
  tone?: "default" | "onSignal";
};

/** Eyebrow + rising orange rule + display title — the standard section opener. */
export function SectionHeading({
  eyebrow,
  title,
  intro,
  align = "left",
  as: Tag = "h2",
  className,
  tone = "default",
}: SectionHeadingProps) {
  const onSignal = tone === "onSignal";
  return (
    <div className={cn("max-w-3xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && (
        <p
          className={cn(
            "eyebrow mb-5 flex items-center gap-3",
            onSignal ? "text-obsidian" : "text-signal",
            align === "center" && "justify-center",
          )}
        >
          <span aria-hidden className={cn("h-0.5 w-8 -skew-x-[26deg]", onSignal ? "bg-obsidian" : "bg-signal")} />
          {eyebrow}
        </p>
      )}
      <Tag
        className={cn(
          "font-display text-display-lg font-extrabold uppercase",
          onSignal ? "text-obsidian" : "text-warm",
        )}
      >
        {title}
      </Tag>
      {intro && (
        <p className={cn("mt-5 text-base leading-relaxed md:text-lg", onSignal ? "text-obsidian/80" : "text-steel-light")}>
          {intro}
        </p>
      )}
    </div>
  );
}
