import Link from "next/link";
import { cn } from "@/lib/utils";
import { Monogram, SYMBOL_PATHS } from "./monogram";

type LogoProps = {
  className?: string;
  /** Show the symbol only below the `sm` breakpoint. */
  compactOnMobile?: boolean;
  /** Kept for API compatibility — the lockup is inline SVG, so there is nothing to preload. */
  priority?: boolean;
};

/**
 * Approved primary horizontal lockup (light-on-dark), drawn inline from
 * design_reference/AEVANTA/web-assets/aevanta-logo-horizontal.svg. The wordmark
 * is set in the site's Manrope so it renders exactly as the vector master intends.
 */
export function Lockup({ className }: { className?: string }) {
  return (
    <svg viewBox="12 32 708 130" className={cn("h-auto", className)} aria-hidden focusable="false">
      <g transform="translate(12 35) scale(1.18)">
        <path d={SYMBOL_PATHS.left} fill="#F5F3EF" />
        <path d={SYMBOL_PATHS.right} fill="#FF6A00" />
        <path d={SYMBOL_PATHS.swoosh} fill="#FF6A00" />
      </g>
      <path d="M190 40 V150" stroke="#F5F3EF" strokeWidth="3" />
      <g style={{ fontFamily: "var(--font-manrope), Manrope, Arial, sans-serif" }} fill="#F5F3EF">
        <text x="226" y="104" fontSize="91" fontStyle="italic" fontWeight="800" letterSpacing="-3">
          AEVANT<tspan fill="#FF6A00">A</tspan>
        </text>
        <text x="236" y="150" fontSize="28" fontWeight="600" letterSpacing="13.5">
          LOGISTICS
        </text>
      </g>
    </svg>
  );
}

export function Logo({ className, compactOnMobile = false }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label="AEVANTA Logistics — home"
      className={cn("inline-flex shrink-0 items-center rounded-sm", className)}
    >
      {compactOnMobile && <Monogram className="w-11 sm:hidden" />}
      <Lockup className={cn("w-[180px] lg:w-[200px]", compactOnMobile && "hidden sm:block")} />
    </Link>
  );
}
