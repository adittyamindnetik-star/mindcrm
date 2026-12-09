BEGIN;
ALTER TABLE mindcrm.attachments ADD COLUMN scan_state text NOT NULL DEFAULT 'unverified' CHECK(scan_state IN ('unverified','trusted_test','clean'));
ALTER TABLE mindcrm.attachments ADD COLUMN scanned_at timestamptz;
COMMIT;
