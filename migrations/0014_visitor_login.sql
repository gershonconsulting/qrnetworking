-- Why a registration with LinkedIn did not finish (Olivier 2026-12-31). Empty after a press = the person did not come back from LinkedIn.
ALTER TABLE visitors ADD COLUMN login_note TEXT NOT NULL DEFAULT '';
