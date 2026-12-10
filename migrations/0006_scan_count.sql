-- Contacts a user saved that count toward the individual plan (event badges excluded). Not reduced when contacts are deleted.
ALTER TABLE users ADD COLUMN scan_count INTEGER NOT NULL DEFAULT 0;
UPDATE users SET scan_count = (SELECT COUNT(*) FROM contacts k WHERE k.user_id = users.id AND k.event_id IS NULL);
