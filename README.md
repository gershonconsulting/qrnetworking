# QRNetworking.com by Gershon.AI

Event networking with QR badges: organizers create events and print badges, attendees scan each other from the phone browser, connect on LinkedIn and export their contacts.

- **Stack:** one Cloudflare Worker (`src/index.js`) + D1 database `qrnetworking` (`migrations/`). No build step; wrangler bundles `src/`.
- **Look:** same as the other Gershon.AI apps (Geist, ink `#0E1726`, Gershon red `#FE1B04`).

## Pages
| Path | What |
|---|---|
| `/` | Homepage "QRNetworking.com by Gershon.AI" |
| `/privacy` (`/PrivacyPolicy` redirects), `/terms` | Legal pages |
| `/scan` | Public scanner, no account. Scans stay on the phone until the visitor registers; `/app/claim` saves them. `?event=` fills in the event |
| `/login`, `/auth/linkedin`, `/callback` | Register and sign in with LinkedIn (OIDC), the only way in for users |
| `/login/owner` | Built-in owner (`APP_PASSWORD`) |
| `/c/<token>` | Card opened by scanning a badge: Connect on LinkedIn, save vCard, save to my contacts |
| `/app` | Home with my QR card |
| `/app/scan` | Camera scanner (BarcodeDetector, jsQR fallback) — QRNetworking badges, vCard, MECARD, LinkedIn URLs, plain text |
| `/app/contacts` | Search, notes, follow-up email, CSV + vCard export |
| `/app/profile` | My card, LinkedIn link |
| `/app/events` (admin) | Events, attendees (form or pasted CSV), printable 4×3 in badges |
| `/app/admin` (admin) | Invite users by LinkedIn email (emailed via Resend if configured), role, deactivate, delete |

## Config
`wrangler.toml` vars: `PUBLIC_ORIGIN`, `LINKEDIN_CLIENT_ID`, `OPEN_SIGNUP` ("1" lets unknown LinkedIn users create an account).
Secrets (Cloudflare dashboard, never in git): `APP_PASSWORD`, `LINKEDIN_CLIENT_SECRET`, optional `SESSION_SECRET`, `RESEND_API_KEY`, `MAIL_FROM`.

## Develop / test
```
npm install
printf 'APP_PASSWORD=test-owner-pass\nLINKEDIN_CLIENT_SECRET=dummy\nSTRIPE_SECRET_KEY=sk_test_x\nSTRIPE_WEBHOOK_SECRET=whsec_localtest\nPAYMENTS_TEST=1\nRESEND_API_KEY=dummy\nOPENAI_API_KEY=dummy\nSERPER_API_KEY=dummy\nPUBLIC_ORIGIN=http://127.0.0.1:8787\nINTRO_DEFAULT_UNTIL=2099-01-01\n' > .dev.vars
npm test            # unit tests
npm run dev         # local worker + local D1 on :8787
npm run e2e         # end-to-end checks against the local worker
```
Deploy: push to `main` (Cloudflare Workers Builds). Schema changes: add `migrations/000N_*.sql` and apply with `npx wrangler d1 migrations apply qrnetworking --remote`.
