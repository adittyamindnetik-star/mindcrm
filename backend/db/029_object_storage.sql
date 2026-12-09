BEGIN;
ALTER TABLE mindcrm.attachments ALTER COLUMN content DROP NOT NULL;
ALTER TABLE mindcrm.attachments ADD COLUMN storage_key text;
ALTER TABLE mindcrm.attachments ADD CONSTRAINT attachment_location_check CHECK(
 (content IS NOT NULL AND storage_key IS NULL AND octet_length(content)=byte_size) OR
 (content IS NULL AND storage_key='mindcrm/'||tenant_id::text||'/'||id::text)
);
GRANT UPDATE(content,storage_key) ON mindcrm.attachments TO mindcrm_runtime;
COMMIT;
