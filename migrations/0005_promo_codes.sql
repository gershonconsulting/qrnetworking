-- Promotional codes entered when an event is created. GERSHONFRIEND = free (Olivier 2026-12-10).
CREATE TABLE IF NOT EXISTS promo_codes (
  code TEXT PRIMARY KEY,           -- upper case
  label TEXT NOT NULL DEFAULT '',
  percent_off INTEGER NOT NULL DEFAULT 100,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT ''
);
INSERT OR IGNORE INTO promo_codes (code, label, percent_off, active, created_at) VALUES ('GERSHONFRIEND', 'Friends of Gershon: free', 100, 1, '2026-12-10T00:00:00Z');
ALTER TABLE events ADD COLUMN promo_code TEXT NOT NULL DEFAULT '';
