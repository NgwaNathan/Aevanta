import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-sm border border-transparent font-sans font-semibold whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 ease-brand outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-error [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-signal text-obsidian hover:bg-signal-hover active:bg-signal-active",
        outline:
          "border-line-bright bg-transparent text-warm hover:border-warm hover:bg-warm/5",
        secondary: "bg-slate text-warm hover:bg-line-strong",
        inverse: "bg-obsidian text-warm hover:bg-graphite",
        ghost: "text-warm hover:bg-white/5",
        destructive: "bg-error/15 text-error hover:bg-error/25",
        link: "h-auto px-0 text-signal underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-5 text-[0.8125rem] tracking-[0.08em] uppercase",
        sm: "h-9 px-4 text-xs tracking-[0.08em] uppercase",
        lg: "h-13 px-7 text-sm tracking-[0.1em] uppercase",
        icon: "size-10",
        "icon-sm": "size-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
