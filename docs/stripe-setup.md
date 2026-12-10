# QRNetworking.com: Stripe setup (for Charles)

**Goal:** connect QRNetworking.com to Stripe so organizers pay once per event, by number of participants, and individuals (no event) can buy contact packs. Claude writes the payment code; you only set up Stripe and Cloudflare. Plan on about 30 minutes.

**Never paste a secret key or webhook secret in chat, email or Slack.** Type them only into Cloudflare (step 6).

## Pricing to set up (one-time payment per event, USD)

| Plan | Participants | Price |
|---|---|---|
| Free | up to 25 | $0 (no Stripe product needed) |
| Event 100 | up to 100 | $99 |
| Event 300 | up to 300 | $249 |
| Event 1,000 | up to 1,000 | $599 |
| More than 1,000 | quote | handled by email, no product |

### Individuals (no event, approved by Olivier 2026-12-10)

| Product | What it gives | Price |
|---|---|---|
| Free | first 20 contacts per account | $0 (no Stripe product needed) |
| Contact pack 50 | 50 more contacts, never expire | $25 |
| Contact pack 200 | 200 more contacts, never expire | $69 |
| Show Pass | unlimited contacts for 7 days | $79 |

Scanning badges of an event that runs on QRNetworking is always free and never counts. **The individual plan is already built and live in the app**: it starts charging as soon as the two Cloudflare secrets of step 6 exist. Until then nobody is blocked.

Promotional codes (for example GERSHONFRIEND = free) are handled inside QRNetworking. An event with a 100% code skips Stripe entirely. Nothing to set up in Stripe for them.

## 1. Stripe account

1. Sign in at https://dashboard.stripe.com with the Gershon Consulting account. If QRNetworking should have its own statement and payouts, create a new account: top-left account menu → **New account** → name it `QRNetworking`.
2. **Settings → Business → Public details:**
   - Public business name: `QRNetworking.com`
   - Statement descriptor: `QRNETWORKING` (5 to 22 characters)
   - Support email: `hello@gershon.ai`
   - Website: `https://www.qrnetworking.com`
3. **Settings → Business → Branding:** upload the QRNetworking logo, brand colour `#FE1B04`, accent `#0E1726`.
4. **Settings → Customer emails:** turn on **Successful payments** (receipts) and **Refunds**.
5. Make sure the account is activated (bank account and business details filled in). Otherwise it can only take test payments.

## 2. Work in Test mode first

Turn on **Test mode** (toggle, top right). Do steps 3 to 6 in test mode first. Claude tests the full flow with Stripe test cards. Then repeat steps 3 to 6 in live mode.

## 3. Products and prices

**Product catalog → + Add product.** Create 6 products, each with **one-off** pricing in **USD** (not recurring):

| Product name | Description | Price | Lookup key (under "More options") |
|---|---|---|---|
| QRNetworking Event 100 | One event, up to 100 participants | 99.00 USD, one-off | `qrn_event_100` |
| QRNetworking Event 300 | One event, up to 300 participants | 249.00 USD, one-off | `qrn_event_300` |
| QRNetworking Event 1,000 | One event, up to 1,000 participants | 599.00 USD, one-off | `qrn_event_1000` |
| QRNetworking Contact pack 50 | 50 contacts for individuals, never expire | 25.00 USD, one-off | `qrn_pack_50` |
| QRNetworking Contact pack 200 | 200 contacts for individuals, never expire | 69.00 USD, one-off | `qrn_pack_200` |
| QRNetworking Show Pass | Unlimited contacts for 7 days | 79.00 USD, one-off | `qrn_show_pass` |

If a product or lookup key is missing, the app still charges the right amount with an inline price, but the product names in Stripe reports are nicer with the products. Upgrades (for example Event 100 → Event 300) charge the difference as an inline price.

The lookup keys matter. The app finds the prices by these keys, so prices can change later without code changes. If you can't find the lookup key field, copy each **price ID** (`price_...`) instead. Price IDs are not secret.

Optional, if you want Stripe to collect sales tax: **Settings → Tax**, turn on Stripe Tax and set the tax code of each product to "Software as a service (SaaS), business use". Tell Claude if you do this.

## 4. API key (restricted)

**Developers → API keys → + Create restricted key.**
- Name: `qrnetworking-worker`
- Permissions:
  - **Checkout Sessions: Write**
  - **Prices: Read**
  - **Products: Read**
  - **Customers: Write**
  - **Refunds: Write** (only if admins should refund from the app; otherwise leave it at None)
  - Everything else: **None**
- Click **Create key**, then copy the key (`rk_test_...` in test mode, `rk_live_...` in live mode). It is shown once. Keep it for step 6 only.

## 5. Webhook

**Developers → Webhooks → + Add endpoint** (in the new Workbench this is **Event destinations → Add destination → Webhook endpoint**).
- Endpoint URL: `https://www.qrnetworking.com/stripe/webhook`
- Events to send:
  - `checkout.session.completed`
  - `checkout.session.async_payment_succeeded`
  - `checkout.session.async_payment_failed`
  - `checkout.session.expired`
  - `charge.refunded`
- Save, then open the endpoint and click **Reveal** under **Signing secret** (`whsec_...`). Keep it for step 6 only.

## 6. Put the secrets in Cloudflare (never in GitHub)

Cloudflare dashboard → **Workers & Pages → qrnetworking → Settings → Variables and Secrets → + Add**:

| Name | Type | Value |
|---|---|---|
| `STRIPE_SECRET_KEY` | **Secret** | the restricted key from step 4 |
| `STRIPE_WEBHOOK_SECRET` | **Secret** | the `whsec_...` from step 5 |
| `STRIPE_MODE` | Text | `test` (change to `live` after the live setup) |

Click **Deploy** (or Save and deploy) after adding them.

## 7. Tell Claude it's done

Reply in the QRNetworking project with:
- "Stripe test setup done"
- the 6 lookup keys (or the 6 price IDs if you used those). The three individual products **must** use the lookup keys `qrn_pack_50`, `qrn_pack_200`, `qrn_show_pass` because the app already looks for them
- whether Stripe Tax is on

Do **not** send the keys themselves. Claude then builds the payment step:
- choosing the plan when an event is created, or when participants go past the plan's limit
- Stripe Checkout
- the webhook that marks the event as paid
- receipts and the admin view

Claude tests it with Stripe test cards and reports back. To test the individual plan yourself: sign in, open **My plan**, buy a pack with card `4242 4242 4242 4242` (any future date, any CVC), and check that the contacts left go up.

## 8. Go live

After Olivier approves the test flow:
1. Switch Stripe to live mode and repeat steps 3, 4 and 5 (the live mode has its own products, key and webhook secret).
2. In Cloudflare, replace `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` with the live values, and set `STRIPE_MODE` to `live`.
3. Tell Claude "Stripe live setup done". Claude runs a final check with a small real payment that Olivier makes and then refunds.

## Questions to settle with Olivier (Claude needs the answers)

- **Plan changes:** if an event grows past its plan (for example from 100 to 150 participants), should the organizer pay the price difference ($249 − $99 = $150) or the full higher price? Default: the difference.
- **Refunds:** should refunds be allowed after badges are printed? Default: refund only on request, by email, decided by an admin.
- **Later option (not now):** an annual unlimited plan for individuals, around $199/year.
- **Invoices:** do organizers need a formal invoice with their company details? Default: a Stripe receipt only.
