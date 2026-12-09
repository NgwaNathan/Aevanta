# AEVANTA Logistics — Website

```
Norvex/                (project folder — name predates the AEVANTA rebrand)
├── design_reference/   Approved brand materials (untouched originals)
├── frontend/           Next.js 16 · React 19 · TypeScript · Tailwind v4 · shadcn/ui (Radix) · Lucide · Motion
└── backend/            Django 6 · Django REST Framework · SQLite (dev) / PostgreSQL (prod)
```

## Run locally

```bash
# 1. API (port 8000)
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env                      # DJANGO_DEBUG=true for local dev
.venv/bin/python manage.py migrate
.venv/bin/python manage.py createsuperuser # operations admin at /admin/
.venv/bin/python manage.py seed_dev_data   # optional: one DEMO shipment (DEBUG only) — prints its AEV- number
.venv/bin/python manage.py runserver 8000

# 2. Website (port 3000)
cd frontend
cp .env.example .env.local                # NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/public
npm install
npm run dev
```

Checks: `npm run lint` · `npm run typecheck` · `npm run build` (frontend) · `.venv/bin/python manage.py test` (backend).

## Homepage photography — supplied by AEVANTA

Drop files at these exact paths and they appear automatically (no code change; the image manifest regenerates on `dev`/`build`). Until then an on-brand placeholder is shown.

| Slot | Path (under `frontend/public`) | Recommended |
|---|---|---|
| Hero | `/assets/aevanta/images/hero/home-hero.jpg` | Branded truck, landscape, ≥ 2400 px wide; subject on the right |
| Freight tile (large) | `/assets/aevanta/images/freight/home-freight.jpg` | ≥ 1600 px |
| Express tile | `/assets/aevanta/images/trucks/home-express.jpg` | ≥ 1200 px |
| International tile | `/assets/aevanta/images/aircraft/home-international.jpg` | ≥ 1200 px |
| Business tile | `/assets/aevanta/images/warehouse/home-business.jpg` | ≥ 1200 px |
| Business band | `/assets/aevanta/images/team/home-business-band.jpg` | ≥ 2400 px; subject on the right |

Internal pages use interim free-licence photos (`images/services/*`, credits in `images/CREDITS.md`) — replace with AEVANTA originals using the same filenames.

## Brand assets

Approved masters live in `design_reference/AEVANTA/` (logo PNG, brand identity kit, `web-assets/`). The earlier NORVEX materials are kept in `design_reference/` for history only and are no longer used.

| Asset | Source | Used for |
|---|---|---|
| Horizontal lockup (inline SVG, `<Lockup>`) | `web-assets/aevanta-logo-horizontal.svg` | Desktop header, footer |
| Symbol (inline SVG, `<Monogram>`) | `web-assets/aevanta-symbol.svg` | Mobile header, 404, About, CTA watermark, tracking-map parcel |
| Favicon SVG / ICO / 180 px | `web-assets/` | `app/icon.svg` (squared), `favicon.ico`, `apple-icon.png` |
| App icons 192 / 512 | `web-assets/apple-touch-icon-*.png` | Web manifest |
| Logo SVGs (horizontal, stacked, monochrome, symbol, app icon) + raster master | `web-assets/`, `AEVANTA Logistics Logo.png` | Available in `public/assets/aevanta/logos/` |

**Notes:** the supplied SVGs are vector interpretations of the raster master (see `web-assets/README.md`) — review before print or trademark filing. Still missing: a lockup for light backgrounds and original photography.

## Design system (`frontend/src/app/globals.css`)

- **Tokens:** brand palette (obsidian, ink, graphite, slate, signal + hover/active, steel, warm, mist), line colours, semantic colours, display type scale (`text-display-md … 2xl`), 1280 px container, motion durations 150/200/300 ms, `--brand-skew` (−26.4°, the rising-stroke angle shared by the symbol and every brand diagonal). shadcn variables map onto these tokens.
- **Type:** Manrope (display), Inter (UI/body), IBM Plex Mono (references, timestamps) via `next/font`.
- **Signature device:** the monogram diagonal — skewed orange strokes in heroes, eyebrow rules, progress bars.
- **Accessibility:** primary buttons use obsidian text on orange (white on orange fails contrast); supporting text uses `steel-light` (#A3A3AB) for AA on dark; visible focus rings; skip link; reduced-motion respected globally.

## Pages

`/` · `/services` · `/services/{express,international,freight,business}` · `/shipping` (how to ship, **#rates** form, #guidelines, #prohibited-items) · `/tracking` (?ref=, #status-guide) · `/help` · `/network` (#locations) · `/about` · `/contact` (?topic=) · `/legal/{privacy,terms,cookies}` · 404 · sitemap.xml · robots.txt · manifest · OG image. All prerendered static.

## Public API (`backend/logistics`)

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/api/public/tracking/{reference}/` | Route-level data + events only. Malformed and unknown refs both 404. 30/min per IP. |
| POST | `/api/public/rate-requests/` | Rate enquiry (not a booking). Returns `{reference, created_at}` only. 10/hour. |
| POST | `/api/public/contact/` | Returns `{reference, created_at}`. 5/hour. |
| GET | `/api/public/coverage/` | Only `is_confirmed=True` locations. |

Tracking numbers: `AEV-XXXX-XXXX-XXXX`, 60 random bits (Crockford base32). Spam: honeypot field (bot submissions get a fake receipt and are not stored) + per-IP throttling. Operations enter shipments, tracking events and coverage in the Django admin; shipment status is derived from the latest event.

## Live tracking map

`/tracking` shows a **"Where it is now"** Leaflet map next to the tracking history. It has From (A) and To (B) pins, a AEVANTA parcel box (with the monogram) for the current position, name labels, the route so far (solid orange) and the remaining route (dashed). While a shipment is not yet delivered, the page re-checks the API every 60 s and whenever the tab regains focus.

- **Where coordinates come from:** in the admin, operations enter the sender's **pickup address**, the **recipient address**, and an optional **location address** on each tracking event. The backend geocodes these with Nominatim (OpenStreetMap). It tries the full street address first and falls back to the city. Results are cached and failures are tolerated. Coordinates are recalculated when an address changes, but values typed in by hand are never overwritten. Events without a location simply don't appear on the map.
- **Privacy:** exact coordinates are stored internally only. The public API rounds the origin, the destination, and any event within 1 km of either to about 1 km, so a customer's door is never shown. AEVANTA facility events, such as a hub, keep exact coordinates.
- **Production notes:**
  - The backend sends customer addresses to the geocoder, which makes it a data processor. Point `GEOCODER_URL` at a self-hosted Nominatim or a provider covered by a DPA, and set `GEOCODER_USER_AGENT` to identify AEVANTA. To switch geocoding off, set `GEOCODING_ENABLED=false`.
  - The default basemap is **Esri World Street Map**, a light map that labels countries and cities at every zoom level. Esri's terms require an ArcGIS account (a free tier exists) for commercial production use. Alternatively, set `NEXT_PUBLIC_MAP_TILE_URL` and `NEXT_PUBLIC_MAP_TILE_ATTRIBUTION` to another provider, such as MapTiler or Stadia.
- The development command `python manage.py seed_dev_data` (only allowed with `DEBUG=True`) creates a demo shipment from London to Lagos and prints its tracking number. Backend tests: 25, all passing.

## Still required from AEVANTA

- **Business info:** official email, phone, address, hours, social profiles → `frontend/src/config/site.ts` (hidden until set).
- **Legal copy** for privacy, terms and cookies (pages show "Pending legal review").
- **Confirmed coverage** → add in admin → Coverage regions (the network page shows an honest empty state until then).
- **Production infra:** PostgreSQL `DATABASE_URL`, `DJANGO_SECRET_KEY`, allowed hosts/CORS origins, a shared cache (e.g. Redis) for throttling across multiple workers, `NUM_PROXIES` behind a load balancer, SMTP + `AEVANTA_NOTIFY_EMAIL` for enquiry alerts.
- Customer accounts are intentionally **not** built; shipments can gain a nullable customer FK later without changing the public tracking contract.
