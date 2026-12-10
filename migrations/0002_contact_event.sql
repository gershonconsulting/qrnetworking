-- Event where a contact was met, for any event (also third-party badges with no QRNetworking event).
ALTER TABLE contacts ADD COLUMN event_name TEXT NOT NULL DEFAULT '';
