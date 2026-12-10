-- Individual plan (Olivier 2026-12-10): 20 free contacts, then prepaid packs (never expire) or a 7-day Show Pass.
ALTER TABLE users ADD COLUMN contact_credits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN pass_until TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,            -- Stripe Checkout session id (makes webhook retries harmless)
  user_id TEXT NOT NULL,
  product TEXT NOT NULL,          -- pack50 | pack200 | pass7
  amount_cents INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'usd',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS purchases_user ON purchases(user_id);
