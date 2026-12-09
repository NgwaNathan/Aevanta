import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

type ArrowLinkProps = React.ComponentProps<typeof Link> & { tone?: "signal" | "warm" };

/** Inline text link with a directional arrow that advances on hover. */
export function ArrowLink({ className, children, tone = "signal", ...props }: ArrowLinkProps) {
  return (
    <Link
      className={cn(
        "group/arrow inline-flex items-center gap-2 text-sm font-semibold tracking-[0.06em] uppercase transition-colors duration-150",
        tone === "signal" ? "text-signal hover:text-warm" : "text-warm hover:text-signal",
        className,
      )}
      {...props}
    >
      {children}
      <ArrowRight aria-hidden className="size-4 transition-transform duration-200 group-hover/arrow:translate-x-1" />
    </Link>
  );
}
