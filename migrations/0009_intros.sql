-- Introduction emails after a scan (Olivier 2026-12-30). NULL = never asked (all contacts saved before this feature).
ALTER TABLE contacts ADD COLUMN intro TEXT;                       -- pending | sending | sent | skip | failed
ALTER TABLE contacts ADD COLUMN intro_tries INTEGER NOT NULL DEFAULT 0;
ALTER TABLE contacts ADD COLUMN intro_at TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS contacts_intro ON contacts(intro, updated_at) WHERE intro IS NOT NULL;
CREATE TABLE IF NOT EXISTS intros (           -- one introduction per pair of people, whoever scanned whom
  pair TEXT PRIMARY KEY,                      -- both emails, lower case, sorted
  contact_id TEXT NOT NULL, user_id TEXT NOT NULL, sent_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS intros_user ON intros(user_id, sent_at);
CREATE TABLE IF NOT EXISTS intro_optouts (email TEXT PRIMARY KEY, created_at TEXT NOT NULL);
