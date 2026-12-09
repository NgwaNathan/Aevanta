import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { footerColumns, legalLinks } from "@/config/navigation";
import { site } from "@/config/site";

export function SiteFooter() {
  const { contact, social } = site;
  const hasContact = Boolean(contact.email || contact.phone || contact.address);

  return (
    <footer className="relative border-t border-line bg-ink">
      <div aria-hidden className="absolute top-0 left-0 h-0.5 w-40 bg-signal" />
      <div className="container-site grid gap-12 py-16 md:py-20 lg:grid-cols-[1.3fr_2fr]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-7 font-display text-sm font-extrabold tracking-[0.12em] text-warm uppercase">
            Moving the world. <span className="text-signal">Delivering beyond.</span>
          </p>
          <p className="mt-4 text-sm leading-relaxed text-steel-light">{site.description}</p>

          {hasContact && (
            <address className="mt-6 space-y-1 text-sm text-mist not-italic">
              {contact.address && <p>{contact.address}</p>}
              {contact.phone && <p><a href={`tel:${contact.phone}`} className="hover:text-signal">{contact.phone}</a></p>}
              {contact.email && <p><a href={`mailto:${contact.email}`} className="hover:text-signal">{contact.email}</a></p>}
            </address>
          )}

          {social.length > 0 && (
            <ul className="mt-6 flex gap-4 text-sm">
              {social.map((s) => (
                <li key={s.href}>
                  <a href={s.href} rel="me noopener" target="_blank" className="text-steel-light hover:text-warm">{s.label}</a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          {footerColumns.map((col) => (
            <div key={col.title}>
              <h2 className="eyebrow text-steel">{col.title}</h2>
              <ul className="mt-5 space-y-3">
                {col.links.map((link) => (
                  <li key={link.href + link.label}>
                    <Link href={link.href} className="text-sm text-mist transition-colors hover:text-signal">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-line">
        <div className="container-site flex flex-col gap-4 py-6 text-xs text-steel-light md:flex-row md:items-center md:justify-between">
          <p>© {site.legalName}. All rights reserved.</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {legalLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="hover:text-warm">{link.label}</Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
