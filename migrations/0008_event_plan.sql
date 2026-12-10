-- Event plans (Olivier 2026-12-10): free up to 25 participants, then one-time payment per event by size.
ALTER TABLE events ADD COLUMN plan TEXT NOT NULL DEFAULT 'free';
UPDATE events SET plan = 'p1000' WHERE promo_code IN (SELECT code FROM promo_codes WHERE percent_off >= 100);
