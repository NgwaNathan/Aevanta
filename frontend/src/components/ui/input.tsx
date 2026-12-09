import * as React from "react"
import { cn } from "@/lib/utils"

/** Shared field chrome — also used by native <select> and <textarea>. */
export const fieldClasses =
  "w-full min-w-0 rounded-sm border border-line-strong bg-ink px-3.5 text-base text-warm transition-colors duration-150 outline-none placeholder:text-steel hover:border-line-bright focus-visible:border-signal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/25 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-error aria-invalid:ring-2 aria-invalid:ring-error/20 md:text-sm"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(fieldClasses, "h-12", className)}
      {...props}
    />
  )
}

export { Input }
