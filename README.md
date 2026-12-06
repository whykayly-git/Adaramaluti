# Adaramaluti House of Fashion

A production-ready Next.js storefront for Adaramaluti House of Fashion — a Nigerian luxury
fashion house — with a built-in e-commerce store that accepts payments from customers in Nigeria
and abroad.

## Tech Stack

- **Next.js 16** (App Router, TypeScript)
- **Tailwind CSS 4** — theme colors defined in [`app/globals.css`](app/globals.css)
- **Poppins** via `next/font/google`
- **Zustand** — cart, wishlist and currency state (persisted to `localStorage`)
- **React Hook Form + Zod** — checkout, bespoke and contact forms
- **Lucide React** — icons
- **Bank transfer, Stripe** — payments

## Getting Started

```bash
npm install
cp .env.example .env.local   # then fill in your test/sandbox keys
npm run dev
```

Open [http://localhost:4100](http://localhost:4100).

## Project Structure

```
app/                  Routes (App Router) — pages + API routes
  api/payments/        Stripe routes
components/
  ui/                  Generic building blocks (Button, Logo, Container, ...)
  layout/              Navbar, Footer, CartDrawer, WhatsAppButton, ...
  home/, shop/, checkout/, bespoke/, contact/, legal/
data/                  Product/collection/lookbook accessors (DB-backed, see lib/db.ts) + seed-*.ts
lib/                   site-config, currency, shipping, payments/, validation/, db.ts, admin-*.ts
store/                 Zustand stores (cart, wishlist, currency)
types/                 Shared TypeScript types
```

## Editing Brand Details

Brand details (name, tagline, logo, contact info, social links) are editable live at
**`/admin/settings`** — see [Admin Dashboard](#admin-dashboard) below. [`lib/site-config.ts`](lib/site-config.ts)
only holds the *default* values used until an admin overrides them (and the values used by a
handful of admin-only, non-live-editable spots like the login page branding).

The logo file is `public/images/logo.png`. The supplied source photo has a textured background,
so the `Logo` component renders it inside a white rounded badge everywhere it appears, keeping it
readable against both light and dark surfaces. Swap in a version with a transparent/white
background at that path for a cleaner look, then re-run:

```bash
node scripts/generate-icons.mjs   # regenerates app/icon.png and app/apple-icon.png
```

## Currency

Prices are stored in NGN (`priceNGN` on each product) and converted for display using the static
rates in [`lib/currency.ts`](lib/currency.ts). To use live rates, replace `exchangeRates` with a
fetch to a rates API (e.g. exchangerate.host, Open Exchange Rates) on a schedule/cron, or fetch on
each request inside a server component and pass the rates down.

Visitors from Nigeria are defaulted to NGN and everyone else to USD, detected via
`proxy.ts` (using the `x-vercel-ip-country` header on Vercel) — this can be manually
overridden at any time with the currency switcher in the navbar.

## Payments

| Currency | Method |
|---|---|
| NGN | Direct bank transfer into the business account shown at checkout |
| USD / GBP / EUR | Stripe (cards, Apple Pay, Google Pay) |

The customer doesn't choose a method at checkout — it's selected automatically from their
currency.

**Bank transfer has no payment gateway**, so there's nothing to verify automatically: `POST
/api/orders` records the order as `pending`, the confirmation page shows the business's bank
details (from `/admin/settings`) plus the order reference to use as the transfer narration, and an
admin manually confirms it from **`/admin/orders/[reference]`** (*Mark as Paid* / *Mark as
Failed*, via `PATCH /api/admin/orders/[reference]`) once the transfer lands.

Stripe has its own API route under `app/api/payments/stripe/`:

- **`/api/payments/stripe`** — `POST` creates a Stripe Checkout Session; `GET ?session_id=`
  retrieves it for the confirmation page and marks the order paid on success.
  `/api/payments/stripe/webhook` verifies the `checkout.session.completed` event via Stripe's
  signature check and does the same — this is the actual source of truth in a real deployment,
  since it doesn't depend on the customer's browser making it back to the confirmation page.

Stripe's secret keys are read from environment variables server-side only (see `.env.example`) —
never exposed to the browser. The bank account details are not a secret in the same way (they're
shown to every NGN customer at checkout) — edit them at `/admin/settings`.

**Orders are persisted server-side**, not just in the customer's `sessionStorage`: `POST
/api/orders` (public, called by `CheckoutClient` right before redirecting to the payment provider,
or before showing bank transfer details) writes a `pending` order row, and Stripe's verify/webhook
routes (or an admin, for bank transfer) flip it to `paid`. This means an order survives even if the
customer closes the tab before returning. View them at **`/admin/orders`**.

### Getting a Stripe sandbox/test key

- Create an account at [stripe.com](https://stripe.com), then find your test secret
  key under *Developers → API keys*. Create a webhook endpoint pointing at
  `https://<your-domain>/api/payments/stripe/webhook` for the `checkout.session.completed` event
  to get a webhook signing secret.

### Switching to live keys

Replace the `sk_test_...` keys in your environment with their live equivalents (`sk_live_...`),
and create a live-mode Stripe webhook endpoint. No code changes are required.

## Bot & abuse protection

The public Contact, Bespoke, Newsletter and checkout (`/api/orders`) endpoints are rate-limited
(see [`lib/rate-limit.ts`](lib/rate-limit.ts)) and have a honeypot field — a hidden input real
visitors never fill in; a bot that auto-fills every field it finds trips it, and the request is
silently accepted without being stored, so the bot doesn't learn to look for it specifically.

Contact and Bespoke also support [Cloudflare Turnstile](https://www.cloudflare.com/products/turnstile/)
(a free CAPTCHA) — set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` (see
`.env.example`) to require a solved challenge before either form submits
([`lib/turnstile.ts`](lib/turnstile.ts), [`components/ui/Turnstile.tsx`](components/ui/Turnstile.tsx)).
Leave them unset and both forms work exactly as before, just without it. Newsletter signup doesn't
get the CAPTCHA widget — it's a single-field, one-click signup, and a visible challenge there would
cost more conversions than it's worth; rate limiting and the honeypot still apply.

## Admin Dashboard

Everything below lives in a local SQLite database (via Node's built-in `node:sqlite`, see
[`lib/db.ts`](lib/db.ts)), editable at **`/admin`**, protected by a signed, password-gated session
(see [`lib/admin-auth.ts`](lib/admin-auth.ts) and `proxy.ts`):

- **`/admin`** — Submissions: bespoke requests, contact messages and newsletter subscribers,
  newest first.
- **`/admin/orders`** — every order, from `pending` (checkout started) through `paid`; click
  through for the full order (items, customer, shipping address, payment provider) — pending
  orders show *Mark as Paid* / *Mark as Failed* buttons, since bank transfers have no gateway to
  confirm them automatically.
- **`/admin/products`** — full product management: add, edit, delete, prices, sizes, colors,
  images, stock and featured status. Changes are live on `/shop` immediately.
- **`/admin/collections`** — add, edit, delete collections shown on `/collections` and the home page.
- **`/admin/lookbook`** — add or remove images from the `/lookbook` gallery.
- **`/admin/testimonials`** — add, edit, delete the "Client Love" testimonials shown on the home page.
- **`/admin/settings`** — brand details (name, tagline, logo, email, phone, WhatsApp, address,
  social links — shown in the navbar, footer, home hero, receipts, metadata, etc.), the bank
  transfer account details shown to NGN customers at checkout — with a *Show at checkout* toggle
  that, switched off, blocks NGN checkout with a "temporarily unavailable" message instead of
  showing the account details (USD/GBP/EUR checkout via Stripe is unaffected) — checkout shipping
  rates (label/description/rate/ETA for the three zones — the zone ids themselves are fixed, since
  they're a literal type used by the checkout form and order records), and the Shipping & Returns,
  Privacy Policy, Terms of Service and Contact page content.
- **`/admin/admins`** — manage who has dashboard access (see below).

The **Submissions** and **Orders** nav links show a red unread-count badge for bespoke
requests/contact messages and orders created since an admin last opened that page — it clears the
moment someone visits it. There's no email service wired up, so this in-dashboard badge is the
notification; check back on `/admin` and `/admin/orders` periodically, or keep a tab open.

The product/collection/lookbook/testimonial data that used to live in static files now lives in
the database, seeded once on first run from `data/seed-products.ts`, `data/seed-collections.ts`,
`data/seed-lookbook.ts` and `data/seed-testimonials.ts`. `data/products.ts`, `data/collections.ts`,
`data/lookbook.ts` and `data/testimonials.ts` are thin, DB-backed accessor functions — the rest of
the app (shop, product pages, home, sitemap, etc.)
reads through those and never touches `lib/db.ts` directly. Brand settings work the same way via
`lib/site-settings.ts`, and legal/info page text via `lib/page-content.ts`.

Legal/info page content uses a lightweight markdown-lite convention (`## Heading`, `- bullet`,
blank lines between blocks), rendered by `<MarkdownLite>` — plain text in, React elements out, no
`dangerouslySetInnerHTML`.

### Image uploads

Every image field (product photos, collection covers, lookbook images, the logo) is a real file
upload — pick a photo from your phone's camera/gallery or your computer, no URL-pasting needed
(`components/admin/ImageUploader.tsx` for a single image, `MultiImageUploader.tsx` for a product's
multiple images). `POST /api/admin/upload` (session-gated, JPEG/PNG/WEBP/GIF, 8MB max) saves the
file to `public/uploads/<uuid>.<ext>` and returns that path, which is then submitted like any other
field. Same hosting caveat as the database: this needs a persistent filesystem — on an ephemeral
host (Vercel), uploaded files vanish on redeploy, so swap in a hosted object store (S3, Cloudinary,
Vercel Blob) before relying on this in that kind of production deployment.

**Editing something and not seeing it change?** Every admin write calls `revalidatePath("/", "layout")`
so edits show up immediately even on pages Next.js prerendered at build time — this matters in
production (`next build && next start`), where pages without dynamic data are statically cached;
in `next dev` everything re-renders on every request regardless, so this distinction is invisible
locally. If you add a new admin-editable field somewhere, make sure whatever route writes it also
revalidates.

### Admin accounts

There's no sign-up page — accounts are invite-only, created from inside the dashboard
(`/admin/admins`) by an existing admin. That has a bootstrapping problem for the very first login,
solved like this: set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env.local` (see `.env.example`). The
first successful login with those exact credentials creates that admin account for real, in the
database — after that, invite further admins from `/admin/admins` instead of relying on the env
vars again. An admin can't remove their own account or the last remaining admin, so there's always
at least one way in.

**Forgot a password?** There's no email service wired up, so recovery uses a separate
`ADMIN_RECOVERY_CODE` secret instead of an emailed link: `/admin/login` → *Forgot password?* →
enter the admin's email, the recovery code, and a new password. This calls
`/api/admin/reset-password`, which stores a salted scrypt hash in the database (see
`lib/admin-password.ts`). Keep the recovery code as secret as a password — anyone with it can
reset any admin's login.

Both `/api/admin/login` and `/api/admin/reset-password` are rate-limited (see
[`lib/rate-limit.ts`](lib/rate-limit.ts)): 5 attempts per 15 minutes per email, 20 per 15 minutes
per IP, in-memory — fine for this app's single Node process, but swap for a shared store (Redis,
Upstash) before running more than one instance.

Every mutating `/api/admin/*` route is also CSRF-protected (see [`lib/csrf.ts`](lib/csrf.ts)): the
login route sets a `adaramaluti_csrf` cookie, and `requireAdminSession` ([`lib/require-admin.ts`](lib/require-admin.ts))
rejects any non-GET request whose `X-CSRF-Token` header doesn't match it. Admin client components
call [`lib/admin-fetch.ts`](lib/admin-fetch.ts)'s `adminFetch` instead of the global `fetch` so
that header is always attached — use it for any new admin-facing request too.

### Note on hosting

The SQLite file lives at `.data/app.db` on disk. This works well on a host with a persistent
filesystem, but resets on every deploy on an ephemeral/serverless host (e.g. Vercel) and isn't
shared across server instances. Swap `lib/db.ts` for a hosted database (Turso, Supabase, Postgres)
before relying on this — submissions, orders, admin accounts, products and collections — in that
kind of production deployment.

### Encryption at rest

Setting `DB_ENCRYPTION_KEY` (see `.env.example`) encrypts the JSON blobs that hold customer PII —
order customer details and bespoke/contact submission payloads — before they're written to SQLite,
so raw access to `.data/app.db` doesn't expose names, emails, phones or addresses directly (see
[`lib/db-encryption.ts`](lib/db-encryption.ts)). It's optional and opt-in: unset, nothing changes.
This is field-level encryption, not full-database encryption — node:sqlite has no SQLCipher-style
whole-file encryption, and adding that means a native module (`node-gyp`, prebuilt binaries per
platform), which is exactly what using Node's built-in SQLite was meant to avoid. Newsletter and
admin emails are left as plaintext since they're also lookup/primary-key columns (encryption's
random IV makes identical plaintexts encrypt differently each time, which breaks `=` lookups and
uniqueness). Most hosts (Render included) also encrypt persistent disks at rest by default — this
is an extra layer on top of that, not a replacement for it.

## Shipping

Shipping zones and rates are configured in [`lib/shipping.ts`](lib/shipping.ts) — Lagos, other
Nigerian states, and international, each with its own rate and delivery estimate.

## SEO

Per-page metadata, Open Graph tags (including a generated `/opengraph-image`), `sitemap.ts` and
`robots.ts` are all wired up out of the box.

## Build

```bash
npm run build
npm run start
```
