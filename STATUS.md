# QRNetworking.com — STATUS (updated 2026-12-10)

Repo: gershonconsulting/qrnetworking · Branch: main · Version 1.11.0
Deploy route: Cloudflare Worker `qrnetworking` + D1 `qrnetworking` (id 6d62f238-…, migrations 0001-0008 applied by hand via Cloudflare MCP). Push to main deploys once Workers Builds is connected.

## ✅ Done
- ✅ Rebuilt from scratch (old Flutter app lived only in a dead novita.ai sandbox; no code recovered yet)
- ✅ Homepage redesigned in the gershon.ai style (v1.2.0: navy hero, serif headline, bigger logo, LinkedIn-first CTA), privacy policy, terms
- ✅ Sign-in: email + password, built-in owner (APP_PASSWORD), Sign in with LinkedIn (OIDC, client 786zlf9s8q5jt6)
- ✅ Personal QR card per user; badge scan page with Connect on LinkedIn / vCard / save
- ✅ Scanner in the phone browser; contacts with notes, search, follow-up email, CSV + vCard export
- ✅ Events: participants by form, CSV file or paste; printable QR badges on 6-per-sheet labels
- ✅ Admin: create users (temp password, Resend email optional), reset, role, deactivate, delete
- ✅ v1.1.0 Any event, self-serve (Olivier 2026-12-10): anyone signs in with LinkedIn (OPEN_SIGNUP=1), creates their own events, uploads participants (CSV file or paste), prints badges. Organizers see only their events; admins see all. Categories: Attendee, Exhibitor, Sponsor, Staff. Scanner asks "Event you are at" (remembered); saved on each contact and used in the follow-up email
- ✅ v1.3.0 (Olivier 2026-12-10): Staff role (admin adds it under Users): participants + badges of every event, cannot delete events or manage users. Event host company: name, contact first/last name, website/domain, LinkedIn company page; event details editable. Participant form: first + last name. /PrivacyPolicy serves the policy (LinkedIn app URL)
- ✅ v1.4.0 (Olivier 2026-12-10 "Access as a User, As Event Manager. Dashboard"): two dashboards with a switch. As a user (/app): card, scanner, contacts. As event manager (/app/manage): events, upcoming, participants, badge scans, per-event category split and scans (own events; staff/admin see all)
- ✅ v1.5.0 Badge designer per event (src/badges.js): one format for now (Olivier): adhesive labels 4 × 3⅓ in, 6 per letter sheet, Avery 5164/8164 positions (label size to be confirmed by Olivier; Amazon page not reachable from Claude), colour with presets, logo upload (PNG/JPG/WebP/SVG ≤300 KB, stored as data URL), preview page; first name very large, last name, title and company larger
- ✅ v1.6.0 "Suggest colours from the company website" in badge design (src/colors.js: theme-color meta, brand CSS variables, most used saturated colours from the page + up to 3 stylesheets)
- ✅ v1.7.0 Promotional code on New event (optional, validated). GERSHONFRIEND = free. Admin manages codes (add, % off, on/off) under Users
- ✅ v1.8.0 Pricing page /pricing (Olivier 2026-12-10): per event, free ≤25 participants, $99 ≤100, $249 ≤300, $599 ≤1,000, quote above
- ✅ v1.9.0 Individual plan (Olivier 2026-12-10, src/billing.js): first 20 contacts free per account, then packs 50 = $25, 200 = $69, Show Pass 7 days unlimited = $79 (never expire). Badges from a QRNetworking event never count. users.scan_count / contact_credits / pass_until, purchases table. My plan page (/app/plan), Stripe Checkout by lookup keys qrn_pack_50 / qrn_pack_200 / qrn_show_pass, signed webhook /stripe/webhook (idempotent). Blocking after 20 starts only once both Stripe secrets exist. Shown on /pricing#individuals
- ✅ v1.10.0 Event plans: events.plan (free 25 / p100 / p300 / p1000). Adding or importing past the limit goes to /app/events/:id/plan; Stripe Checkout (lookup keys qrn_event_100/300/1000, else inline price); upgrades pay the difference; promo % applied; 100% code (GERSHONFRIEND) = largest plan, no checkout. Admin/staff never limited. Limits only apply once both Stripe secrets exist
- ✅ Stripe test sandbox set up by Olivier 2026-12-10 (3 event products, webhook qrnetworking-worker → /stripe/webhook)
- ❌ Stripe secrets STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET: form opened for Olivier to paste (2026-12-10); then end-to-end test with test cards
- ❌ Individual products (qrn_pack_50 / qrn_pack_200 / qrn_show_pass) not in Stripe yet: checkout works anyway with inline prices
- ✅ Tests: npm test 12/12, e2e 106/106 (local wrangler dev + D1), desktop 1366 + phone 390 px no overflow

## ❌ Open
- ✅ Worker `qrnetworking` created from this repo (Workers Builds, branch main); Cloudflare GitHub app given access to the repo (2026-12-10)
- ✅ Secrets APP_PASSWORD, LINKEDIN_CLIENT_SECRET set by Olivier (2026-12-10)
- ✅ qrnetworking.com zone moved to Cloudflare (mail records kept); custom domains www + apex on the Worker (2026-12-10)
- ✅ LinkedIn app redirect URLs: www.qrnetworking.com/callback + qrnetworking.oattia.workers.dev/callback (sign-in from workers.dev returns there)
- ✅ From the original Flutter app (zip from Olivier, 2026-12-10): CES + NRF badge links parsed on scan: URL path …/EVENT/ID/LASTNAME/FIRSTNAME/COMPANY (l4e.us, or any host when the last 3 segments are upper-case names; same rule as the original CES and NRF_RetailConnect apps); follow-up email "Met at <event>" with the QRNetworking.com line
- ❌ Not ported (on purpose): guessed emails/LinkedIn URLs with "accuracy" scores (they were invented, not verified), Firebase Analytics. Mobile app = later (Olivier: web first)
- ❌ The original Flutter code hard-codes the old LinkedIn client secret: it is not committed here; rotate it
- ✅ v1.11.0 New-user email alert (Olivier 2026-12-11, src/mail.js): on LinkedIn sign-up, email to NOTIFY_EMAIL or else every active admin; sender notifications@gershon.ai (verified in Resend). Same sender for invite emails. Recipients: NOTIFY_EMAIL in wrangler.toml (report@gershonconsulting.com + oattia@gmail.com)
- ✅ 2026-12-30 New-user alert goes to report@ (NOTIFY_EMAIL in wrangler.toml), standard subject
- ❌ Secret RESEND_API_KEY (Resend, sending access, domain gershon.ai) to be pasted by Olivier in Cloudflare; until then no email is sent

## Known issues
- Camera scanning needs HTTPS (works on the real domain / workers.dev, not on plain http)
