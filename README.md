# Hiking Camel — Gear for Every Adventure

A complete, bilingual (English / العربية) e-commerce store and back-office suite for **[@hikingcameleg](https://instagram.com/hikingcameleg)**. The app is built as a single Next.js 15 project with a login-first storefront, Cash-on-Delivery and InstaPay checkout, a private admin dashboard, email + Google Sheets automation, Excel backups, and a bilingual AI hiking guide.

> **Everything runs locally out of the box.** Email, Google Sheets, Google Sign-In and the AI assistant are optional integrations: the storefront, checkout, admin dashboard, exports and the AI fallback keep working when they are not configured.

---

## What is included

### Storefront
- **Login-first access** — `/shop`, `/cart`, `/checkout`, `/orders` and `/contact` require a signed-in account. Admins are provisioned from environment variables; clients sign up with email + password.
- **Bilingual UI with instant toggle** — EN/AR switch in the header, full RTL/LTR layout, localized Cairo/Tajawal typography, `hc_lang` cookie for server rendering plus `localStorage` persistence.
- **Curated gear catalogue** — 8 seeded products with custom SVG artwork, category filters, live search, product detail pages, stock awareness and bilingual product copy with automatic EN/AR fallback.
- **Cart & checkout** — editable cart persisted in `localStorage`, shipping fee, server-side stock and price verification, order summary.
  - **Cash on Delivery** creates an order immediately (`Cash on Delivery (Unpaid)` / `Pending Confirmation`).
  - **InstaPay** requires a JPEG/PNG/WebP receipt (max 5 MB) with a secure upload, copy buttons for the IPA `armondayman@instapay` and phone `01273648772`, and initial status `Pending Payment Verification`.
- **Order history** — status timeline, payment badges, receipt lightbox, reorder button.
- **Contact form** — validated and rate-limited, delivered to the store inbox when Gmail is configured.
- **Camel Guide assistant** — floating bilingual chat with live stock/price context, streaming-free proxy API, prompt-injection safeguards, per-user rate limits and a rule-based offline fallback.

### Admin dashboard (`/admin`)
- Overview with revenue, order, client and low-stock stats, recent orders, quick actions, integration health and activity feed.
- Product manager: bilingual create/edit/delete, EGP pricing, stock, category, active toggle, drag-free image upload with progress and preview.
- Order manager: search, status/payment filters, receipt lightbox, verify/reject payment with notes, ascending status transitions with stock restoration on cancellation.
- Settings: InstaPay IPA/phone, support email, Instagram URL, shipping fee, low-stock threshold.
- One-click Excel export (`.xlsx` with `Inventory`, `Orders`, `Users` sheets, Arabic-safe).
- Optional daily backup email via Vercel Cron / any scheduler.

### Automation
- Gmail SMTP notifications: welcome, order confirmation, admin receipt alert, payment verified/rejected, status updates, contact form, daily backup.
- Google Sheets live sync to `Inventory`, `Orders` and `Users` tabs using a service account (raw REST, no `googleapis` dependency).
- HMAC-signed, expiring receipt links for admin emails and spreadsheet rows.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15.5 (App Router, Route Handlers, Server Actions-free API) |
| UI | React 19, TypeScript (strict), Tailwind CSS 3.4 |
| Database | `node:sqlite` (`DatabaseSync`) — zero external services |
| Auth | `bcryptjs` password hashing + `jose` HS256 JWT in an HttpOnly cookie |
| Validation | Zod schemas + sanitization |
| Files | Local private `storage/` directory, magic-byte validation, random UUID names |
| Email | Nodemailer over Gmail SMTP |
| Sheets | Google Sheets REST + service-account JWT |
| Excel | ExcelJS |
| Icons | Lucide React |

**Prerequisites:** Node.js **22.5+** (required by `node:sqlite`) and npm. Tested on Node 26.

---

## Quick start

```bash
cd hiking-camel
npm install
cp .env.example .env        # Windows: copy .env.example .env
```

Generate the required secrets and the admin password hash:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
npm run admin:hash -- "a-long-unique-password"
```

Put the three random values into `AUTH_SECRET`, `RECEIPT_LINK_SECRET` and `CRON_SECRET`, then paste the generated `ADMIN_PASSWORD_HASH` line exactly as printed (the script escapes `$`, see below).

```bash
npm run dev
```

Open **http://localhost:3000** and sign in with `ADMIN_EMAIL` + the password you hashed. Clients can create an account from the login page.

> **This workspace already contains a configured `.env` for local previews.** Its demo admin account is `hikingcameleg@gmail.com` with password `CamelTrek!2026`. Treat it as a local development credential only and regenerate the hash before any public deployment. `.env` is git-ignored and is never exposed to the browser.

### Available scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build (also type-checks and lints) |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint (`next/core-web-vitals`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run admin:hash -- "password"` | Generate a bcrypt hash ready to paste into `.env` |
| `npm run smoke` | HTTP end-to-end smoke test (needs a running server) |

---

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `APP_URL` | Yes | Public origin, e.g. `http://localhost:3000` or `https://hikingcamel.com`. Used for cookies, emails, OAuth redirects and signed receipt links. |
| `AUTH_SECRET` | Yes | ≥ 32 random bytes; signs session JWTs. Changing it signs everyone out. |
| `RECEIPT_LINK_SECRET` | Recommended | Separate HMAC secret for expiring receipt links. Falls back to `AUTH_SECRET`. |
| `CRON_SECRET` | For backups | Protects `/api/cron/backup`. |
| `ADMIN_EMAIL` | Yes | Admin login email; provisioned automatically on first DB access. Defaults to `hikingcameleg@gmail.com`. |
| `ADMIN_PASSWORD_HASH` | Yes | bcrypt hash (`$2b$12$...`). Generate with `npm run admin:hash`. **Escape the `$` characters** (see note). |
| `GMAIL_USER` | Optional | Gmail address used to send notifications. |
| `GMAIL_APP_PASSWORD` | Optional | 16-character Google App Password (not the normal Gmail password). |
| `STORE_EMAIL` | Optional | Inbox for new-order/admin alerts and daily backups (defaults to the admin email). |
| `GOOGLE_SHEET_ID` | Optional | Spreadsheet ID from its URL. |
| `GOOGLE_SHEETS_CREDENTIALS` | Optional | Service-account JSON, either raw single-line JSON or its base64 encoding. |
| `AI_API_KEY` | Optional | Enables the live AI assistant (any OpenAI-compatible API). |
| `AI_BASE_URL` | Optional | Default `https://api.openai.com/v1`. |
| `AI_MODEL` | Optional | Default `gpt-4o-mini`. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional | Enables “Continue with Google”. |
| `DATABASE_PATH` | Optional | Default `./data/hiking-camel.db`. |
| `STORAGE_DIR` | Optional | Default `./storage`. Receipts live in `receipts/`, product images in `products/`. |

### ⚠️ The bcrypt `$` escaping gotcha

Next.js (via `@next/env`) expands `$NAME` inside `.env` values. A raw bcrypt hash such as `$2b$12$abc...` gets truncated to `.abc...` when read by the app. Always paste the hash **with backslashes**, exactly as `npm run admin:hash` prints it:

```dotenv
ADMIN_PASSWORD_HASH='\$2b\$12\$...'
```

Single quotes prevent shell-style interpolation; the backslashes stop Next.js from expanding the dollar signs. Restart the dev server after changing `.env`.

---

## Optional integrations

### Gmail SMTP
1. Enable 2-Step Verification on the Google account.
2. Google Account → **Security → App passwords** → create a password for “Mail”.
3. Set `GMAIL_USER`, `GMAIL_APP_PASSWORD` (the 16-character app password) and `STORE_EMAIL`.
4. Restart. The admin overview/settings show the integration as configured. When unset, all mail is logged to the server console instead of failing checkout.

### Google Sheets live sync
1. In Google Cloud Console create a project, enable the **Google Sheets API**, and create a **Service Account**.
2. Create a JSON key for the service account and download it.
3. Create a Google Sheet, then **share it with the service account's `client_email` as Editor**.
4. Copy the spreadsheet ID from the URL (`/spreadsheets/d/<ID>/edit`).
5. Put the JSON on one line (or base64-encode the file) into `GOOGLE_SHEETS_CREDENTIALS`, and set `GOOGLE_SHEET_ID`.
6. Restart. On first write the app creates the `Inventory`, `Orders` and `Users` tabs, headers and formatting automatically.

### AI assistant
Set `AI_API_KEY` (and optionally `AI_BASE_URL`, `AI_MODEL`) to any OpenAI-compatible chat-completions endpoint. The proxy injects live product/stock/price context, caps message size/count, rate-limits per user and refuses prompt-injection attempts. With no key, the assistant answers from a built-in bilingual intent engine using the same live inventory, so the widget never breaks.

### Google Sign-In
1. In Google Cloud Console → **Credentials → Create OAuth client ID → Web application**.
2. Authorized redirect URI: `${APP_URL}/api/auth/google/callback`.
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
4. Restart; the Google button on the login card becomes active.

### Daily Excel backup email
`vercel.json` already schedules `GET /api/cron/backup` daily at 20:00 UTC. Set `CRON_SECRET`; Vercel sends it automatically as a Bearer token. On other hosts, call:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://your-domain.com/api/cron/backup
```

The endpoint builds the same multi-sheet workbook as the admin export and emails it to `STORE_EMAIL`. It returns `503` when `CRON_SECRET` is missing, `401` for a wrong secret, and reports `emailSent: false` when Gmail is not configured. Manual download is always available at **Admin → Settings → Excel backup** (`/api/admin/export`).

---

## Persistence & deployment

### Recommended: a Node host with a persistent disk (VPS, Docker, Railway, Render, Fly.io volume)
SQLite and receipt images are files. Attach a persistent volume and point `DATABASE_PATH` and `STORAGE_DIR` at it (absolute paths are supported), e.g.:

```dotenv
DATABASE_PATH="/var/lib/hiking-camel/hiking-camel.db"
STORAGE_DIR="/var/lib/hiking-camel/storage"
```

Then:

```bash
npm ci
npm run build
npm run start        # behind Nginx/Caddy with HTTPS
```

- Run as a non-root user; make the data and storage directories writable only by that user.
- Back up `data/` and `storage/` (or at minimum use the Excel export) on a schedule.
- Set `APP_URL` to the real HTTPS origin and use a strong `AUTH_SECRET`, `RECEIPT_LINK_SECRET`, `CRON_SECRET` and admin password.

### Vercel / serverless caveat
Vercel's filesystem is **ephemeral**. SQLite writes and uploaded receipts/product images can disappear between invocations or deploys, so Vercel is only appropriate for a demo or a read-only preview. For production on serverless you must move the repository layer to a hosted database (Postgres/Turso/Neon) and storage to S3/R2 — both are deliberately isolated behind `src/lib/repo.ts`, `src/lib/db.ts` and `src/lib/storage.ts` to make that swap contained. The included `vercel.json` cron is harmless on Vercel but only useful once persistence is solved.

### Reverse proxy & HTTPS
The session cookie is `HttpOnly`, `SameSite=Lax` and automatically `Secure` when `APP_URL` is HTTPS or `NODE_ENV=production`. HSTS is sent by `next.config.ts`. Terminate TLS at the proxy and forward `Host`/`X-Forwarded-*` headers so CSRF origin checks and OAuth redirects work.

---

## Security model

- **Passwords:** bcrypt cost 12; plaintext passwords are never stored, logged or sent to the browser.
- **Sessions:** signed HS256 JWT in an HttpOnly cookie, 7-day expiry, with a per-user `sessionVersion` checked against the database so password resets/forced sign-outs invalidate old tokens.
- **Authorization:** every admin page calls `requirePageAdmin()` and every admin route calls `requireApiAdmin()` — UI hiding is never the only control. Order/receipt routes verify ownership (or admin role).
- **CSRF:** SameSite=Lax cookies plus `assertSameOrigin()` on all mutating requests (Origin/Sec-Fetch-Site checks).
- **Uploads:** MIME allow-list, 5 MB cap, magic-byte inspection, random UUID filenames, path-traversal guards, private receipts served only through authenticated or HMAC-signed routes.
- **Validation:** Zod schemas for every payload, shared server/client field errors, HTML escaping in emails, spreadsheet formula sanitization.
- **Rate limits:** SQLite-backed per-IP/per-account buckets for login, signup, orders, uploads, chat, contact and admin mutations.
- **Headers/CSP:** strict Content-Security-Policy, `nosniff`, `DENY` framing, Referrer-Policy, Permissions-Policy, HSTS, no `X-Powered-By`.
- **Secrets:** server-only env vars, `.env` git-ignored, `.env.example` kept blank.

Before going live: rotate every secret in `.env`, use a unique admin password, remove/rotate demo data, configure a real support email, and ensure backups are encrypted at rest.

---

## Project structure

```
hiking-camel/
├─ src/
│  ├─ app/
│  │  ├─ (storefront pages: shop, cart, checkout, orders, contact)
│  │  ├─ admin/               # overview, products, orders, settings
│  │  ├─ api/                 # auth, orders, receipts, chat, contact, admin, cron
│  │  ├─ login/
│  │  ├─ layout.tsx           # fonts, metadata, providers, lang/dir
│  │  ├─ error.tsx / not-found.tsx / loading.tsx
│  │  └─ robots.ts / sitemap.ts / manifest.webmanifest
│  ├─ components/             # store, admin, auth, ui, providers
│  └─ lib/                    # db, repo, auth, security, validation, mail,
│                             # sheets, excel, ai, storage, orders, i18n, labels
├─ public/brand/              # logo, mark, OG artwork
├─ public/products/           # seed product SVGs
├─ scripts/hash-password.mjs
├─ data/                      # SQLite database (git-ignored)
├─ storage/                   # receipts + product uploads (git-ignored)
├─ vercel.json
└─ .env.example
```

---

## Smoke test

With the dev/production server running:

```bash
npm run smoke
```

The script exercises the real HTTP surface with a cookie jar: page gating, client signup/sign-in, COD order creation, InstaPay order with a generated PNG receipt, admin login, order listing, payment verification/rejection, Arabic chat fallback, admin product CRUD, settings save and Excel export. It prints a pass/fail line per step and exits non-zero on failure. Use `SMOKE_BASE_URL` to target another origin.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `ADMIN_PASSWORD_HASH is missing or invalid` in the console | The hash was truncated by `$` expansion or is not bcrypt. Re-run `npm run admin:hash` and paste the escaped output, then restart. |
| Admin login fails after editing `.env` | Restart the server; env is read at boot. The admin row is re-provisioned from the hash on startup. |
| Emails are not arriving | Check `GMAIL_APP_PASSWORD` is an App Password, not the account password; check spam; server logs show `[mail] skipped` when unconfigured. |
| Sheets return 403 | Share the spreadsheet with the service account `client_email` as Editor and enable the Sheets API. |
| `node:sqlite` not found | Use Node 22.5+ (`node -v`). |
| Arabic shows as `????` in Windows PowerShell | Console encoding only — files and the browser are UTF-8. |
| Changed port | Set `APP_URL` to the same origin and restart. |

---

## Credits

- Logo: custom Hiking Camel wordmark/mark built on the **camel** silhouette from [game-icons.net](https://game-icons.net/), licensed **CC BY 3.0**.
- Fonts: **Outfit** and **Cairo**, SIL Open Font License, self-hosted via `next/font`.
- Product illustrations: original SVGs created for this project.
- Icons: [Lucide](https://lucide.dev), ISC License.

---

Made for **Hiking Camel** · [@hikingcameleg](https://instagram.com/hikingcameleg) · Gear for Every Adventure.
