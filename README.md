# Shawon API

A complete API management platform built with **Next.js 15** and **100% self-hosted authentication** — no third-party auth service. Passwords (scrypt), sessions, profiles, API keys, usage, rate limits, billing, settings and logs all live in a **local SQLite database** (`data/shawon.db`, Node's built-in SQLite engine — zero native dependencies).

The gateway exposes 20 endpoints across six categories: **AI**, **Search**, **Media & Downloads**, **Tools & Utilities**, **Social**, and a subscription-gated **18+** catalog.

Every JSON response from the gateway includes `"credit": "Shawon"` and has upstream branding removed. Media endpoints that return binary bytes send the same credit in the `x-credit` header.

---

## Contents

- [Architecture](#architecture)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Local SQLite database](#local-sqlite-database)
- [Authentication system](#authentication-system)
- [Admin account](#admin-account)
- [API catalog](#api-catalog)
- [18+ access](#18-access)
- [Rate limits and quotas](#rate-limits-and-quotas)
- [Dashboard pages](#dashboard-pages)
- [Admin panel](#admin-panel)
- [Security model](#security-model)
- [Deployment notes](#deployment-notes)
- [Project structure](#project-structure)
- [Scripts](#scripts)
- [Troubleshooting](#troubleshooting)

---

## Architecture

```
Browser ──► Next.js (Node server or local machine)
               │
               ├── Own auth (SQLite)  ──► password sign-in, persistent sessions
               ├── SQLite (data/)     ──► profiles, keys, usage, quotas,
               │                          rate limits, billing, settings, logs
               └── Server-side proxy  ──► provider URLs, keys and secrets
                                          never reach the browser
```

- **No Supabase, no external auth.** Login, registration and sessions are implemented in the app with Node's crypto (scrypt) and SQLite.
- **One SQLite file** stores everything, created and seeded automatically on first run.
- **Email delivery is not configured yet.** Sign-up and sign-in work immediately without verification. SMTP credentials were removed; a provider such as Resend can be added later. The database clears any old SMTP fields on boot and disables mail verification.

---

## Features

- **Persistent login** — the sign-in form has a “Keep me signed in for 90 days” option (on by default). Unchecking it creates a browser-session cookie with a one-day server expiry.
- **Self-hosted authentication** — email/password sign-up and sign-in, scrypt password hashing, SHA-256 hashed session tokens, sign-out everywhere, login lockout after repeated failures.
- **One account, many keys** — up to 10 active API keys per account. Every key draws from the same account-wide daily quota.
- **200 free requests per day** — configurable default for new accounts, plus per-minute limits for accounts, endpoints, the whole gateway and each IP.
- **Secure key storage** — the full key is shown once. Only a SHA-256 hash is stored, in a separate table.
- **Server-side upstreams** — provider URLs and secrets live only on the server. They are never bundled, rendered or returned.
- **Response sanitization** — credit/author/powered-by fields are removed recursively and provider hostnames are replaced with “Shawon”.
- **Categorized playground** — test any endpoint with auto-generated forms, category filters, adult-plan lock states, cURL export and JSON inspection.
- **Categorized docs** — per-endpoint parameters, GET/POST examples for cURL, JavaScript and Python, response samples, error codes, a searchable endpoint index and a “test this endpoint” link into the playground.
- **Powerful admin panel** — users (create, grant/revoke 18+, approve plan requests, revoke sessions), API availability, per-endpoint and global throttling, detailed request logs, weekly reports, CSV exports, invoices, announcements, maintenance mode, 18+ kill switch, quick actions, database download and an audit trail.
- **Manual billing** — users request a plan change; admins record invoices, statuses and subscriptions. No Stripe dependency.
- **Responsive dark UI** — custom design system, sidebar layout, local Manrope/JetBrains Mono fonts, no chart library.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15.5 (App Router, Server Actions) |
| UI | React 19, TypeScript, custom CSS, lucide-react |
| Database | Local SQLite via `node:sqlite` (built into Node 24) |
| Authentication | Self-hosted — scrypt + hashed session cookies |
| API gateway | Next.js Route Handler (`app/api/v1/[endpoint]/route.ts`) |
| Rate limiting | Atomic SQLite transactions |
| Hosting | Any Node 24 host with a persistent folder |

> **Runtime requirement:** Node.js **24+** (the built-in `node:sqlite` engine).

---

## Quick start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```powershell
Copy-Item .env.example .env.local
```

Set `NEXT_PUBLIC_SITE_URL` and `IP_HASH_SALT` (any long random string). Prexzy-based endpoints default to `https://prexzyapis.com`; override any provider with the matching `UPSTREAM_*` variable.

### 3. Run

```bash
npm run dev
```

The SQLite database is created and seeded automatically at `data/shawon.db` — including the admin account below.

### 4. Sign in as admin

Open `http://localhost:3000/auth` and sign in with:

- **Email:** `shawonxdev@gmail.com`
- **Password:** `Shawon2810`

You land on `/admin`. **Change the password before going live.**

### 5. Test the gateway

1. Open `/keys` and create a key (shown once).
2. Call any endpoint:

```bash
curl "http://localhost:3000/api/v1/chatgpt-4o?text=Hello" \
  -H "x-api-key: sk_live_your_key_here"
```

POST endpoints such as the uptime monitor accept JSON:

```bash
curl -X POST "http://localhost:3000/api/v1/uptime-robot" \
  -H "x-api-key: sk_live_your_key_here" \
  -H "Content-Type: application/json" \
  -d '{"name":"My service","url":"https://example.com","interval":5}'
```

---

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Yes | Public origin used in docs, links and cURL examples |
| `NEXT_PUBLIC_APP_NAME` | No | Display name (`Shawon API`) |
| `IP_HASH_SALT` | Yes | Salt for hashing request IPs before storage |
| `UPSTREAM_BASE_URL` | No | Provider base for built-in fallbacks (default `https://prexzyapis.com`) |
| `UPSTREAM_CHATGPT_URL` | Yes | ChatGPT 4o provider URL |
| `UPSTREAM_INSTAGRAM_URL` | Yes | Instagram profile provider URL |
| `UPSTREAM_*_URL` | No | Optional overrides for search, download, tools, screenshot and 18+ endpoints |
| `UPTIME_ROBOT_API_KEY` | No | Overrides the server-side monitor-creation key |
| `UPTIME_ROBOT_URL` | No | Overrides the monitor-creation API URL |
| `TEMP_MAIL_MAILTM_BASE` | No | Overrides the Mail.tm base URL (default `https://api.mail.tm`) |
| `TEMP_MAIL_GUERRILLA_BASE` | No | Overrides the Guerrilla Mail endpoint (default `https://api.guerrillamail.com/ajax.php`) |

Provider URLs must **never** use a `NEXT_PUBLIC_` prefix. `.env.local` is gitignored; `.env.example` contains placeholders only.

---

## Local SQLite database

- Automatically created at `data/shawon.db` with WAL mode and foreign keys enabled.
- Schema, plans, endpoints, the admin account and the platform settings row are seeded on first boot.
- The whole `data/` folder is gitignored. Back it up to preserve accounts and usage.
- Admin → Controls has a **Download database** button for backups.

---

## Authentication system

- Email/password registration and login, fully self-hosted.
- Passwords hashed with scrypt; comparisons are timing-safe.
- Sessions are random 256-bit tokens. Only the SHA-256 hash is stored.
- Session cookies are `httpOnly`, `sameSite=lax`, and `secure` in production.
- **Remember me** is checked by default: a 90-day persistent cookie and 90-day database expiry. Unchecked: browser-session cookie and one-day database expiry.
- Repeated failed logins trigger a temporary lockout.
- New accounts are created verified and signed in immediately while email delivery is disabled.
- Users can change their password and revoke all devices from Settings.

There is no email verification requirement today. When a mail provider is added later, verification can be re-enabled without changing the session model.

---

## Admin account

Seeded once on first boot:

- **Email:** `shawonxdev@gmail.com`
- **Password:** `Shawon2810`

The admin role always has 18+ access (but not the global adult kill switch). Change the seeded password before exposing the app publicly.

---

## API catalog

All endpoints are called as `GET` or `POST /api/v1/<slug>` with an `x-api-key` header. Provider URLs remain server-side.

| Category | Endpoints |
| --- | --- |
| AI | `chatgpt-4o` |
| Search | `youtube-search`, `pinterest-search` |
| Media & Downloads | `media-downloader`, `youtube-download`, `tiktok-download`, `spotify-download`, `instagram-download`, `facebook-download` |
| Tools & Utilities | `url-shortener`, `website-screenshot`, `temp-mail`, `uptime-robot` (POST) |
| Social | `instagram-profile` |
| 18+ | `xnxx-search`, `xnxx-download`, `xvideos-search`, `xvideos-download`, `random-nsfw-video`, `random-nsfw-image` |

Notable parameters:

- `url-shortener` accepts `url` plus an optional `custom_name`.
- `uptime-robot` is a `POST` endpoint with a JSON body: `name`, `url`, `interval` (minutes). The provider API key is injected server-side.
- Search endpoints accept `q`; adult search endpoints accept `query`.
- The two random NSFW endpoints take no parameters.
- `website-screenshot`, `random-nsfw-image` and `random-nsfw-video` return the actual media bytes (`image/jpeg`, `image/png` or `video/mp4`) instead of JSON. Read the body as a blob; the credit is also sent in the `x-credit` header.
- `temp-mail` is a stateful GET endpoint driven by an `action` parameter:
  - `action=create` (default) creates a mailbox and returns `email`, `provider` and a `session` token.
  - `action=inbox&session=…` lists the messages in that mailbox.
  - `action=read&session=…&message_id=…` returns the full plain-text message.
  - Mail.tm is tried first; Guerrilla Mail is used automatically if Mail.tm fails.

The playground and docs are generated from `lib/catalog.ts`, so adding an endpoint there plus an upstream mapping in `lib/upstreams.ts` (or a dedicated handler, like `temp-mail`) is enough to ship it.

---

## 18+ access

The 18+ endpoints are protected by a **standalone permission**, not a subscription plan:

1. **Permission** — the account must have `adult_access` granted by an administrator.
2. **Global switch** — `adult_enabled` must be on in Admin → Controls.

Without the permission, the gateway returns `403 adult_access_required`. When the platform switch is off, it returns `503 adult_apis_disabled`. The playground and docs show a lock instead of the request form.

Admins grant or revoke the permission from a user’s detail page, or from the 18+ column on the Users list. Administrators always have access.

> Existing accounts that were on the old "18+" plan were migrated automatically on boot: they keep their request limits, keep 18+ access as a permission, and move to the regular Pro billing plan.

---

## Plan changes

Plan changes are applied by a single atomic helper (`applyPlanToUser`) so the profile, the request limits and the subscription row always move together:

- **Approving a billing request** (Admin → Billing) activates the plan, limits and subscription immediately and clears the user’s daily counter so the new limit applies at once.
- **Editing a user** (Admin → Users → user) saves the same three fields. Picking a plan auto-fills that plan’s allowance, and a “use custom limits” switch lets an admin override it.

Every change is written to the audit trail.

---

## Rate limits and quotas

- **Daily quota** — each account has a UTC-day quota shared by all its keys (200 by default on Free).
- **Account throttle** — requests per minute for the account.
- **Endpoint throttle** — per-endpoint ceiling set by admins.
- **Global throttle** — gateway-wide requests per minute.
- **IP guard** — hashed-IP requests per minute.

All counters are updated atomically in SQLite. Successful responses include:

| Header | Meaning |
| --- | --- |
| `x-request-id` | Unique request ID (also returned in error bodies) |
| `x-latency-ms` | Upstream latency in milliseconds |
| `x-ratelimit-limit` | Account requests-per-minute limit |
| `x-ratelimit-remaining` | Remaining account requests this minute |
| `x-ratelimit-reset` | Seconds until the throttle resets |
| `x-quota-limit` | Daily quota |
| `x-quota-remaining` | Remaining daily requests |
| `x-quota-used` | Requests used today |

Common error codes: `missing_parameter`, `invalid_url`, `invalid_api_key`, `account_inactive`, `adult_access_required`, `adult_apis_disabled`, `endpoint_disabled`, `daily_quota_exceeded`, `rate_limit_exceeded`, `upstream_error`, `upstream_timeout`.

---

## Dashboard pages

| Page | Purpose |
| --- | --- |
| `/dashboard` | Usage overview, quota, recent requests, quick key actions |
| `/usage` | Request analytics and per-endpoint breakdown |
| `/keys` | Create, view and revoke API keys |
| `/playground` | Categorized request tester with adult lock handling |
| `/docs` | Full API reference with GET/POST examples |
| `/billing` | Plan comparison, current subscription, upgrade requests |
| `/settings` | Profile, password and active device management |

---

## Admin panel

| Page | Purpose |
| --- | --- |
| `/admin` | Platform overview and recent activity |
| `/admin/users` | Search, filter (plan, status, 18+ access), create users, edit plans and limits |
| `/admin/users/[id]` | Usage, subscription, keys, password reset, grant/revoke 18+, approve plan requests, revoke sessions |
| `/admin/apis` | Enable/disable endpoints and set per-minute caps |
| `/admin/logs` | Filterable request logs and CSV export |
| `/admin/reports` | Weekly reports and exports |
| `/admin/billing` | MRR, invoices, subscriptions, **one-click plan-request approval**, plan catalogue |
| `/admin/settings` | Global throttles, maintenance mode, signup toggle, 18+ switch, announcement, environment checks, database download, audit trail, rate-limit reset |

---

## Security model

- **Own auth** — scrypt password hashing, timing-safe comparison, hashed session tokens, `httpOnly` cookies, login lockout.
- **Upstream URLs and secrets** exist only in server environment variables or server-only modules. They are never returned, logged, rendered or included in error messages.
- **API keys** are random secrets prefixed `sk_live_`. Only a SHA-256 hash is stored; the full key is displayed once at creation.
- **CORS** is limited to the gateway route. `OPTIONS` is supported for browser clients.
- **Sanitization** removes credit/author/creator/maintainer/powered-by keys recursively and replaces known provider hostnames and labels with “Shawon”.
- **Generic upstream errors** prevent provider details from leaking.
- **Audit logging** records every admin mutation.
- **Key cap** limits each account to 10 active keys.
- **18+ access** is enforced on the server for every request, not just hidden in the UI.

---

## Deployment notes

- **Node 24+** is required for `node:sqlite`.
- **Local / VPS / Docker / Railway / Render / Fly:** keep the project folder (including `data/`) persistent. Put HTTPS in front (Caddy/Nginx or the platform’s built-in TLS).
- After the first deploy, set `NEXT_PUBLIC_SITE_URL` to the final domain.
- `maxDuration = 60` is declared on the gateway route; provider timeouts (30–60s) should fit your host’s function limits.
- **No build-time secrets:** upstream URLs are read at request time, so rotating a provider needs only an environment update and restart.
- Email is intentionally disabled. Add Resend (or another provider) later if you want verification or password-reset emails.

---

## Project structure

```
app/
  api/v1/[endpoint]/route.ts   Gateway: auth, quota, adult gate, proxy
  api/auth/                    Login, register, logout, password reset routes
  (dashboard)/                 User dashboard, usage, keys, playground, docs, billing
  admin/                       Admin overview, users, APIs, logs, reports, billing, settings
components/                    UI: auth form, playground, docs, charts, tables
lib/
  catalog.ts                   Endpoint metadata, categories, plans, adult helpers
  upstreams.ts                 Server-only provider URLs, param mapping, POST bodies
  db.ts                        SQLite connection, schema, seeds, auth, limits
  sanitize.ts                  Response cleanup and Shawon credit
  password.ts                  scrypt hashing / verification
  session.ts                   Session cookies (create, read, revoke)
  data.ts                      Dashboard and admin read queries
  admin-actions.ts             Admin server actions
data/shawon.db                 Local database (gitignored)
```

---

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run typecheck` | TypeScript check without emitting |

---

## Troubleshooting

**“database is locked” during build.** Stop any running dev/production server first, then retry. The app sets a 5-second SQLite busy timeout, but two processes doing heavy writes at once can still collide.

**API returns `503 endpoint_unavailable`.** The matching upstream is missing or malformed. Check the `UPSTREAM_*` variable, or rely on the built-in Prexzy fallback.

**18+ endpoint returns `403 adult_access_required`.** The account has no 18+ permission. Grant it from Admin → Users → user → Grant 18+, or set “18+ API access” to Granted in the account form.

**18+ endpoint returns `503 adult_apis_disabled`.** Enable the adult switch in Admin → Controls.

**Playground says “Paste an API key”.** Create a key on `/keys`; the full key is shown only once.

**Changes to a provider URL do not apply.** Environment variables are read at request time, but a running production server may need a restart on some hosts.
