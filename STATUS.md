# QRNetworking.com — STATUS (updated 2026-12-31)

Repo: gershonconsulting/qrnetworking · Branch: main · Version 1.19.1
Deploy route: Cloudflare Worker `qrnetworking` + D1 `qrnetworking` (id 6d62f238-…, migrations 0001-0013 applied by hand via Cloudflare MCP). Push to main deploys once Workers Builds is connected.

## ✅ Done
- ✅ Rebuilt from scratch (old Flutter app lived only in a dead novita.ai sandbox; no code recovered yet)
- ✅ Homepage redesigned in the gershon.ai style (v1.2.0: navy hero, serif headline, bigger logo, LinkedIn-first CTA), privacy policy, terms
- ✅ Sign-in: LinkedIn only (OIDC, client 786zlf9s8q5jt6). Built-in owner (APP_PASSWORD) at /login/owner, not linked anywhere
- ✅ Personal QR card per user; badge scan page with Connect on LinkedIn / vCard / save
- ✅ Scanner in the phone browser; contacts with notes, search, follow-up email, CSV + vCard export
- ✅ Events: participants by form, CSV file or paste; printable QR badges on 6-per-sheet labels
- ✅ Admin: invite users by LinkedIn email (Resend email optional), role, deactivate, delete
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
- ✅ Stripe test secrets saved in Cloudflare (seen 2026-12-30); end-to-end test-card run still to do (needs var PAYMENTS_TEST=1)
- ✅ v1.12.0 CES (Olivier 2026-12-30): scanner first, then registration. /scan is open without an account (link with the event filled in: /scan?event=CES%202027); scans stay on the phone (localStorage), then "Register with LinkedIn" → /app/claim saves them to the account. Email/password sign-in removed; admin invites a user by email + role and they sign in with LinkedIn. QR reader served from our own domain (public/), falls back to it if the browser's own reader fails
- ✅ v1.12.1 Homepage opens on one huge round "Scan Badge" button (Olivier's pick, 2026-12-30) → /scan, no account; organizer sections stay below
- ✅ v1.12.0 Stripe test keys no longer block anyone: limits and Checkout start only with live-mode keys, or with var PAYMENTS_TEST=1 to try test cards
- ✅ v1.13.0 Introduction emails (Olivier 2026-12-30, src/intro.js): after a scan, ONE shared email To A (scanner) and B (scanned) from introductions@qrnetworking.com (verified in Resend), subject "Connection At <event> - A (Company) - B (Company)" (for CES just "Connection - A - B", Olivier 2026-12-30), LinkedIn links, "in common" part by OpenAI (gpt-6-luna, var OPENAI_MODEL) from titles + companies only. Cron every minute, 2 min after the last edit; once per pair of people; 200 per scanner per day; opt-out /introductions/stop. Waits until A has company + LinkedIn URL (My card) and B has an email. Contacts saved before the feature are never sent unless A presses the button. Switch: var INTRO_EMAILS off/auto/confirm (Olivier chose auto, shared email); INTRO_DEFAULT_EVENT = CES 2027 for scans without event before 2027-01-12
- ✅ Secret OPENAI_API_KEY saved by Olivier (2026-12-30), so introductions are on. ❌ First real email (OpenAI + Resend keys end to end) not confirmed yet
- ❌ CES/NRF badge QR codes hold only name + company: email and LinkedIn come from the search (v1.15.0) or the scanner types them
- ✅ v1.14.0 Viral invitation (Olivier 2026-12-30: the introduction email must bring scanned people to the app; approved sample): one button for B → /hi/<ref> → /scan; on LinkedIn registration the scanner is saved as B's first contact; counts (sent, invited, opened, accounts) on admin Users; no invitation when B already has an account; postal address in the footer (CAN-SPAM)
- ✅ v1.15.0 Email + LinkedIn search after a scan (Olivier 2026-12-30, src/lookup.js, rules taken from EnricherPro v5.3): starts with the scan, the cron does the rest. Services run in this order, each only when its secret is set: Apollo (optional), Serper (LinkedIn from Google results), Snov.io (company → domain → email), MillionVerifier (mailbox exists). A sure match (right company, full name in the address, mailbox confirmed) fills the contact, and the introduction then goes out; anything less is shown as "Is this …?" to confirm. Addresses are never invented; catch-all proves nothing. 30-day cache, limits LOOKUP_USER_DAY 150 / LOOKUP_DAY 600, switch LOOKUP. Contacts saved before it are only searched by button, and that never sends the introduction by itself
- ✅ v1.16.0 In doubt, the scanner chooses the person (Olivier 2026-12-30): up to 6 people with photo, name, title/company and source, or "None of these". Photos from Google Images through Serper (same key, 1 more search): beside a LinkedIn profile only when the photo comes from that profile. No face recognition; photos are linked, not copied, and dropped after the choice. After the choice Apollo is asked for the email of exactly that profile
- ✅ v1.16.1 Once Google settles the LinkedIn profile, Apollo is asked for the email of exactly that profile (one more credit, only when its first answer was no sure match)
- ✅ Test badges (l4e.us/AKL/TEST01 Christelle, TEST02 Olivier; and the first pair): accepted even for your own name, never introduced automatically
- ❌ Search is off until Olivier saves the keys: SNOVIO_CLIENT_ID, SNOVIO_CLIENT_SECRET, MILLIONVERIFIER_API_KEY, SERPER_API_KEY. Not yet run against the real services from the app
- ✅ v1.15.2 Introduction email carries the "not associated with CES" notice when the event name contains CES (Olivier 2026-12-30)
- ❌ Individual products (qrn_pack_50 / qrn_pack_200 / qrn_show_pass) not in Stripe yet: checkout works anyway with inline prices
- ✅ v1.17.0 Points and rank by scans (Olivier 2026-12-30, src/rank.js): "You are #3 using this app, with 42 scans" on the dashboard, the scanner and after each scan. 10 points per different badge, once (table badge_scans, kept when a contact is deleted). Counts only camera reads of QRNetworking badges and trade-show badge links; not pasted text, vCards, test badges, your own badge or badges of an event you created. Other users' names are never shown; the Gershon team is not ranked; a scan past the plan limit still scores. Admin Users page lists the top 20 with warning signs: a made-up QR code cannot be detected, so check them before giving a prize
- ✅ v1.17.1 Prize for the top scanner is LIVE (Olivier 2026-12-30: any country can win): Ray-Ban Meta smart glasses, ends Jan 9, 2027 11:59 pm Pacific, winner told by email Jan 10. Banner on dashboard + scanner, rules at /prize (18+, not Arizona, void where prohibited; not lawyer-reviewed). Off switch: CONTEST in wrangler.toml. Do not switch on Stripe live payments before it ends: paid scans would make it a paid contest
- ✅ Tests: npm test 53/53, e2e 163/163 (CONTEST=on) (local wrangler dev + D1), desktop 1366 + phone 390 px no overflow

- ✅ v1.13.1 Scanner reads only the badge inside the red frame (before, a badge beside it, even off screen, could be read); your own show badge is refused; the same badge scanned again opens the existing contact

- ✅ v1.15.1 Independence notice (not affiliated with CES / CTA) at the bottom of every page (NOTICE in src/ui.js); "Made for CES" removed from the Show Pass. Not lawyer-reviewed; CTA permission contact: brand@cta.tech

- ✅ v1.17.5 Before registering, each scan also shows the ID number printed on the badge (Olivier 2026-12-30), still no name or company
- ✅ v1.19.0 Alert at the first scan by someone without an account + visitor counts on Users (Olivier 2026-12-31, src/visitors.js, public/visit.js → POST /hit, table visitors): device, language, approximate city, source, number of scans; never the IP address or what was scanned; not linked to the account after registration; deleted after 365 days. Emails to NOTIFY_EMAIL one by one up to 30 per 24 h, then one grouped email an hour. Source from utm_source, referrer or an introduction invitation: put ?utm_source=… on campaign links
- ✅ v1.19.0 Nevada law (Olivier 2026-12-31: people from abroad agree to Nevada rules, no EU consent prompt): terms, privacy policy section 8 (NRS 603A), line on scan, badge and sign-in pages. Not lawyer-reviewed. v1.19.1: /prize rules too (Olivier 2026-12-31)
- ✅ v1.18.0 Big green check when a scan is saved, with or without an account (Olivier 2026-12-30). Not shown for a badge already scanned (guest) or refused
- ✅ v1.17.7 More emails: company website also found by its home page title, formats first.last / flast / firstlast / first_last each confirmed by MillionVerifier (flast stays a suggestion), Apollo's address is dropped when MillionVerifier says it no longer exists. Needs MILLIONVERIFIER_API_KEY
- ✅ v1.17.6 CES 2027 test badge B5G/555555 Girard counts as a test badge (no automatic introduction, no ranking). B5G/506172 Attia does not: it is Olivier's real badge number
- ✅ v1.17.4 No event field when scanning (Olivier 2026-12-30: only CES 2027 is live). Scans are saved under INTRO_DEFAULT_EVENT until INTRO_DEFAULT_UNTIL (2027-01-12), then the field comes back
- ✅ v1.17.3 "Sign out" button at the top of the app on phones (it was hidden below 860px)
- ✅ v1.17.2 Without an account a visitor sees only how many badges they scanned and the time of each, with "Who are they? Register with LinkedIn" (Olivier 2026-12-30). Same for a QRNetworking badge opened with the phone camera (/c/<token>): no name reaches the browser, the scan is kept for after registration; /c/demo stays open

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
- ✅ Secret RESEND_API_KEY saved by Olivier in Cloudflare (2026-12-30); alerts live. Stripe secrets also saved

## Known issues
- Contacts are saved by QR text; CES 2027 registration-email QR checked 2026-12-30: reads correctly (HTTPS://L4E.US/B5G/<confirmation id>/LAST/FIRST/COMPANY, all upper case, company cut to about 15 characters; no email, title or LinkedIn). A printed CES 2027 badge is not checked yet
- Camera scanning needs HTTPS (works on the real domain / workers.dev, not on plain http)
