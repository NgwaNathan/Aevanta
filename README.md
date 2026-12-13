# AEVANTA Logistics — Website

```
Norvex/                (project folder — name predates the AEVANTA rebrand)
├── design_reference/   Approved brand materials (untouched originals)
├── frontend/           Next.js 16 · React 19 · TypeScript · Tailwind v4 · shadcn/ui (Radix) · Lucide · Motion
└── backend/            Django 6 · Django REST Framework · SQLite (dev) / PostgreSQL (prod)
```

## Run with Docker (recommended)

Needs Docker Desktop (or Docker Engine + Compose v2) and `make`.

```bash
make up          # creates .env with random secrets, builds, starts everything
make superuser   # staff login for /dashboard and /admin/
make seed        # optional: one DEMO shipment
```

Website http://localhost:3000 · API http://localhost:8000/api/public/ · Admin http://localhost:8000/admin/

| Container | What it runs |
|---|---|
| `web` | Next.js standalone server (`frontend/Dockerfile`) |
| `api` | Django + gunicorn (3 workers), WhiteNoise for admin static files; applies migrations on start (`backend/Dockerfile`) |
| `db` | PostgreSQL 18; data in the `aevanta_pgdata` volume (survives `make down`) |
| `redis` | Shared cache for rate limits and the chat's "team online" status |

Common commands: `make logs` · `make logs-api` (emails show up here until `EMAIL_HOST` is set) · `make down` · `make test` · `make backup` / `make restore FILE=…` · `make help` lists them all.

Settings live in the root `.env` (template: `.env.example`). `NEXT_PUBLIC_*` values are compiled into the website, so run `make up` again (it rebuilds) after changing them.

**Production:** every merge to `main` is tested and deployed to the VPS automatically by GitHub Actions. One-time server and GitHub setup, backups, restores and rollbacks are in [DEPLOYMENT.md](DEPLOYMENT.md).

## Run locally without Docker

```bash
make install     # backend venv + npm packages, creates backend/.env and frontend/.env.local
make dev         # API :8000 + website :3000 with hot reload (SQLite)
```

Or step by step:

```bash
# 1. API (port 8000)
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env                      # DJANGO_DEBUG=true for local dev
.venv/bin/python manage.py migrate
.venv/bin/python manage.py createsuperuser # staff login for /dashboard (and /admin/)
.venv/bin/python manage.py seed_dev_data   # optional: one DEMO shipment (DEBUG only) — prints its AEV- number
.venv/bin/python manage.py runserver 8000

# 2. Website (port 3000)
cd frontend
cp .env.example .env.local                # NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/public
npm install
npm run dev
```

Checks: `make check` (lint, typecheck, backend tests) · `npm run build` (frontend).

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
| POST | `/api/public/chat/` | Start a website chat `{name, email, tracking_reference?, message}` → `{id, token, …}`. 5/hour. |
| GET · POST | `/api/public/chat/{id}/?after=` · `chat/{id}/messages/` `{body}` | Header `X-Chat-Token`. Poll 60/min, messages 30/hour. |
| GET · POST | `/api/public/chat/status/` · `chat/resume/` `{key}` | Team online? · redeem an email "continue" link (issues a new token). |

Tracking numbers: `AEV-XXXX-XXXX-XXXX`, 60 random bits (Crockford base32). Spam: honeypot field (bot submissions get a fake receipt and are not stored) + per-IP throttling. Operations create shipments and tracking events in the staff dashboard (`/dashboard`); coverage is managed in the Django admin. Shipment status is derived from the latest event.

## Staff dashboard (`/dashboard`)

Sign in at `/dashboard/login` with any **active staff** user (`is_staff`; create one with `createsuperuser`, or tick *Staff status* in `/admin/`).

- **Overview** — KPIs, created/delivered chart, status/service/route breakdowns (each with a table view), recent shipments.
- **New shipment** — paste the sender's and recipient's address exactly as the customer sent it (one line, several lines, with or without name/phone/email) and press *Fill in fields*: it is split into name, street, city, state/region, ZIP/postcode and country for review (`backend/logistics/address_parse.py`; checked against the geocoder when enabled). The sender's city/country is the origin and the recipient's is the destination.
- **Shipments** — search (reference, names, emails, cities), filter by status/service, create, edit, delete. Creating a shipment issues the `AEV-` tracking number and a Code 128 barcode immediately.
- **Shipment page** — barcode, details, printable 4×6 in label, and a **Move parcel** map: click where the parcel is now (or *At origin* / *At destination*), pick the new status and save — city and country fill in from the click, and the exact point is stored on the tracking update. The map stays visible while editing. Updates without a click are geocoded from the city/address as before.
- **Messages** — live chats from the website's chat bubble (unread badge in the sidebar). Reply in the thread; tick **Also email this reply** to send it to the visitor's inbox too (it's ticked automatically when the visitor has left the site). Mark chats resolved; a visitor message reopens them. Chats that mention a tracking number link to the shipment.
- **Enquiries** — quote requests (New → Quoted → Closed) and contact messages (open/handled).

**Customer emails.** Creating a shipment emails the **recipient** (and the **sender**, if given) a branded email with the shipping label (barcode embedded), the tracking number as copyable text, and a *Track your shipment* link to `PUBLIC_SITE_URL/tracking?ref=…`. The shipment page has a **Customer email** panel to preview each email and send it again. Templates: `backend/logistics/templates/logistics/emails/`. Until `EMAIL_HOST` is set in `backend/.env`, emails are printed to the backend console instead of being sent — see `backend/.env.example` for the SMTP settings (Postmark, Resend, Amazon SES, Mailgun or your domain's SMTP all work).

**Website chat.** The orange bubble (bottom-right of every public page, `frontend/src/components/site/chat-widget.tsx`) asks for name, email, an optional tracking number and a message. The visitor's browser keeps a private token (only its hash is stored), so only they can read the chat. The widget shows *online* while any admin has the dashboard open (it polls every 20 s) and *away* otherwise. No websockets: the open chat polls every 4 s. Emailed replies include a **Continue the conversation** link (signed, valid 30 days) that reopens the chat on the site; *Reply-To* is `SUPPORT_EMAIL`, so plain email replies reach the team too.

### Staff API (`/api/staff/`, session cookie + CSRF, staff only)

| Method | Endpoint |
|---|---|
| GET | `auth/csrf/` · `auth/me/` — POST `auth/login/` (10/min) · `auth/logout/` |
| GET | `stats/?days=7..365` |
| GET, POST | `shipments/?q=&status=&service=&page=` (`status=active` = not delivered) |
| GET, PATCH, DELETE | `shipments/{id}/` |
| POST · DELETE | `shipments/{id}/events/` · `shipments/{id}/events/{event_id}/` |
| GET | `shipments/{id}/barcode.svg` |
| GET · POST | `shipments/{id}/email/?audience=recipient\|sender` (preview HTML) · `{audience: recipient\|sender\|both}` (send again, 20/hour) |
| POST | `parse-address/` `{text}` — split a pasted address into fields |
| GET | `geocode/reverse/?lat=&lng=` — city/country for a point clicked on the map (40/min) |
| GET | `chats/summary/` (unread badge; marks the team online) · `chats/?status=open\|closed\|all&q=` |
| GET · PATCH | `chats/{id}/` (opening marks it read) · `{status: open\|closed}` |
| POST | `chats/{id}/messages/` `{body, send_email}` — reply; `send_email` also emails it (20/hour) |
| GET · PATCH | `rate-requests/?state=` · `rate-requests/{id}/` (`state`) |
| GET · PATCH | `contact-messages/?handled=` · `contact-messages/{id}/` (`handled`) |

In production the website and API share one domain (`aevanta.com` and `aevanta.com/api/…`, routed by Caddy) over HTTPS, so the dashboard login cookie works without cross-site setup. See [DEPLOYMENT.md](DEPLOYMENT.md).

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
