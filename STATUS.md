# QRNetworking.com — STATUS (updated 2026-12-09)

Repo: gershonconsulting/qrnetworking · Branch: main · Version 1.0.0
Deploy route: Cloudflare Worker `qrnetworking` + D1 `qrnetworking` (id 6d62f238-…, schema applied 2026-12-09). Push to main deploys once Workers Builds is connected.

## ✅ Done
- ✅ Rebuilt from scratch (old Flutter app lived only in a dead novita.ai sandbox; no code recovered yet)
- ✅ Homepage "QRNetworking.com by Gershon.AI" (events.gershon.ai look), privacy policy, terms
- ✅ Sign-in: email + password, built-in owner (APP_PASSWORD), Sign in with LinkedIn (OIDC, client 786zlf9s8q5jt6)
- ✅ Personal QR card per user; badge scan page with Connect on LinkedIn / vCard / save
- ✅ Scanner in the phone browser; contacts with notes, search, follow-up email, CSV + vCard export
- ✅ Events: attendees by form or pasted CSV, printable 4×3 in QR badges (6 per letter page)
- ✅ Admin: create users (temp password, Resend email optional), reset, role, deactivate, delete
- ✅ Tests: npm test 8/8, e2e 55/55 (local wrangler dev + D1), desktop 1366 + phone 390 px no overflow

## ❌ Open
- ✅ Worker `qrnetworking` created from this repo (Workers Builds, branch main); Cloudflare GitHub app given access to the repo (2026-12-10)
- ❌ Set secrets APP_PASSWORD, LINKEDIN_CLIENT_SECRET (Olivier, Worker -> Settings -> Variables and secrets)
- ❌ qrnetworking.com DNS is at Tierra (ns1/ns2.tierra.net, mail mx1/mx2.daemonmail.net); www forwards to a dead sandbox. Needs zone on Cloudflare, then enable custom-domain routes in wrangler.toml
- ❌ LinkedIn app: add product "Sign In with LinkedIn using OpenID Connect"; redirect URL https://www.qrnetworking.com/callback already set
- ✅ From the original Flutter app (zip from Olivier, 2026-12-10): CES badge links (l4e.us/…/LAST/FIRST/COMPANY) parsed on scan; follow-up email "Met at <event>" with the QRNetworking.com line
- ❌ Not ported (on purpose): guessed emails/LinkedIn URLs with "accuracy" scores (they were invented, not verified), Firebase Analytics. Mobile app = later (Olivier: web first)
- ❌ The original Flutter code hard-codes the old LinkedIn client secret: it is not committed here; rotate it
- ❌ Optional: RESEND_API_KEY + verified sending domain for invite emails

## Known issues
- Camera scanning needs HTTPS (works on the real domain / workers.dev, not on plain http)
