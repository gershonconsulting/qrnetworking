-- Scan ranking (Olivier 2026-12-30). One row per different badge a user scanned; kept when the contact is deleted, so a badge never counts twice.
CREATE TABLE IF NOT EXISTS badge_scans (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  person TEXT NOT NULL,              -- t:<card token>, or b:<name>|<start of company> for a trade-show badge
  contact_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,          -- when it reached the server (scans made before registering: when the user registered)
  PRIMARY KEY (user_id, person)
);
-- Kept on the user so that showing a rank reads the users only.
ALTER TABLE users ADD COLUMN scans INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN last_scan_at TEXT NOT NULL DEFAULT '';
