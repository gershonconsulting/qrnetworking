-- The introduction email also invites the scanned person to the app (Olivier 2026-12-30: viral objective). Count what it brings.
ALTER TABLE intros ADD COLUMN ref TEXT NOT NULL DEFAULT '';          -- in the invitation link /hi/<ref>; '' = no invitation (B already had an account)
ALTER TABLE intros ADD COLUMN opened_at TEXT NOT NULL DEFAULT '';    -- invitation link first opened
ALTER TABLE intros ADD COLUMN joined_user_id TEXT NOT NULL DEFAULT ''; -- account created from this introduction
CREATE INDEX IF NOT EXISTS intros_ref ON intros(ref) WHERE ref != '';
