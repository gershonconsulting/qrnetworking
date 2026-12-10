-- Badge design per event: format (4x3, 4x6, cr80) and logo (data: URL, max ~300 KB).
ALTER TABLE events ADD COLUMN badge_format TEXT NOT NULL DEFAULT '4x3';
ALTER TABLE events ADD COLUMN logo TEXT NOT NULL DEFAULT '';
