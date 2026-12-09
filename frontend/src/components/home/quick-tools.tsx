import Link from "next/link";
import { ArrowUpRight, Container, LifeBuoy, MapPin, Send } from "lucide-react";

const tools = [
  { title: "Ship a Package", text: "How to send with AEVANTA, step by step.", href: "/shipping", icon: Send },
  { title: "Freight Services", text: "Cargo, pallets and bulk shipments.", href: "/services/freight", icon: Container },
  { title: "Our Network", text: "Where we operate and locations.", href: "/network", icon: MapPin },
  { title: "Support", text: "Help with shipments and tracking.", href: "/help", icon: LifeBuoy },
];

/** Quick-access tiles that sit beside the Track / Quote panel. */
export function QuickTools() {
  return (
    <nav aria-label="Quick tools">
      <ul className="grid h-full grid-cols-2 border-t border-l border-line">
        {tools.map(({ title, text, href, icon: Icon }) => (
          <li key={href} className="border-r border-b border-line">
            <Link
              href={href}
              className="group/tool relative flex h-full min-h-40 flex-col justify-between gap-6 p-5 transition-colors duration-200 hover:bg-graphite md:p-6"
            >
              <span className="flex items-start justify-between">
                <Icon className="size-7 text-signal" strokeWidth={1.6} aria-hidden />
                <ArrowUpRight
                  className="size-5 text-steel transition-[color,transform] duration-200 group-hover/tool:translate-x-0.5 group-hover/tool:-translate-y-0.5 group-hover/tool:text-signal"
                  aria-hidden
                />
              </span>
              <span>
                <span className="block font-display text-base font-bold text-warm md:text-lg">{title}</span>
                <span className="mt-1 block text-sm leading-snug text-steel-light">{text}</span>
              </span>
              <span aria-hidden className="absolute bottom-0 left-0 h-0.5 w-0 bg-signal transition-[width] duration-300 group-hover/tool:w-full" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
