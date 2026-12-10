-- Company hosting the event: name, website, domain (derived from the website) and LinkedIn company page.
ALTER TABLE events ADD COLUMN host_company TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN host_website TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN host_domain TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN host_linkedin TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN host_first_name TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN host_last_name TEXT NOT NULL DEFAULT '';
