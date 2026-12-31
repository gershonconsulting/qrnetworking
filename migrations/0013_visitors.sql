-- People who use the scanner before registering (Olivier 2026-12-31: know when there is a new user).
-- No name, no internet address and nothing about the badges scanned; not linked to an account after registration.
CREATE TABLE IF NOT EXISTS visitors (
  id TEXT PRIMARY KEY,                       -- random, in the cookie qn_v
  created_at TEXT NOT NULL,
  last_seen TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  device TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT '',
  place TEXT NOT NULL DEFAULT '',            -- city, region, country
  tz TEXT NOT NULL DEFAULT '',
  scans INTEGER NOT NULL DEFAULT 0,
  first_scan_at TEXT NOT NULL DEFAULT '',
  pressed_at TEXT NOT NULL DEFAULT '',       -- first press on Register with LinkedIn
  joined_at TEXT NOT NULL DEFAULT '',        -- new account created
  alerted_at TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS visitors_scan ON visitors(first_scan_at) WHERE first_scan_at != '';
CREATE INDEX IF NOT EXISTS visitors_seen ON visitors(last_seen);
