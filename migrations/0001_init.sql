-- QRNetworking.com schema v1
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'member',        -- admin | member
  pw_salt TEXT, pw_hash TEXT,
  sv INTEGER NOT NULL DEFAULT 1,              -- bump to sign out everywhere
  must_change INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  li_sub TEXT UNIQUE, li_picture TEXT,
  title TEXT NOT NULL DEFAULT '', company TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '', linkedin_url TEXT NOT NULL DEFAULT '',
  card_token TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL, last_login TEXT
);
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  starts_on TEXT NOT NULL DEFAULT '', ends_on TEXT NOT NULL DEFAULT '',
  venue TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#FE1B04',
  created_by TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS attendees (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  card_token TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', company TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', linkedin_url TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Attendee',
  user_id TEXT, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS attendees_event ON attendees(event_id, name);
CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id TEXT,
  source_token TEXT,
  name TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', company TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', linkedin_url TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', raw TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS contacts_user ON contacts(user_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS contacts_user_source ON contacts(user_id, source_token) WHERE source_token IS NOT NULL;
