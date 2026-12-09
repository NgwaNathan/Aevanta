import { cn } from "@/lib/utils";

type MonogramProps = {
  className?: string;
  /** "brand" = approved white + orange; "white"/"dark" = monochrome versions. */
  tone?: "brand" | "white" | "dark";
  title?: string;
};

/** Path data for the approved AEVANTA "A" symbol (design_reference/AEVANTA/web-assets/aevanta-symbol.svg). */
export const SYMBOL_PATHS = {
  /** Rising left stroke — structure colour. */
  left: "M8 88 L48 12 L78 12 L38 88 Z",
  /** Right leg — accent colour. */
  right: "M48 12 L72 12 L108 88 L79 88 Z",
  /** Forward swoosh — accent colour. */
  swoosh: "M8 88 L33 88 L111 54 L132 54 L55 88 Z",
} as const;

/** The approved AEVANTA symbol. viewBox is cropped to the artwork bounds. */
export function Monogram({ className, tone = "brand", title }: MonogramProps) {
  const structure = tone === "dark" ? "#0B0B0C" : "#F5F3EF";
  const accent = tone === "brand" ? "#FF6A00" : structure;
  return (
    <svg
      viewBox="8 12 124 76"
      className={cn("h-auto", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
    >
      <path d={SYMBOL_PATHS.left} fill={structure} />
      <path d={SYMBOL_PATHS.right} fill={accent} />
      <path d={SYMBOL_PATHS.swoosh} fill={accent} />
    </svg>
  );
}
