-- Email + LinkedIn lookup after a scan (Olivier 2026-12-30). NULL = never asked (contacts saved before this feature).
ALTER TABLE contacts ADD COLUMN lookup TEXT;                       -- pending | working | found | suggest | none | off
ALTER TABLE contacts ADD COLUMN lookup_tries INTEGER NOT NULL DEFAULT 0;
ALTER TABLE contacts ADD COLUMN lookup_at TEXT NOT NULL DEFAULT '';
ALTER TABLE contacts ADD COLUMN lookup_data TEXT NOT NULL DEFAULT '';  -- JSON: what was found, and how sure
CREATE INDEX IF NOT EXISTS contacts_lookup ON contacts(lookup, lookup_at) WHERE lookup IN ('pending', 'working');
CREATE TABLE IF NOT EXISTS lookup_cache (key TEXT PRIMARY KEY, data TEXT NOT NULL, created_at TEXT NOT NULL);  -- 30 days: one person scanned by many costs once
CREATE TABLE IF NOT EXISTS lookup_log (user_id TEXT NOT NULL, created_at TEXT NOT NULL);                       -- daily limits
CREATE INDEX IF NOT EXISTS lookup_log_at ON lookup_log(created_at);
