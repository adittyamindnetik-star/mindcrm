\set ON_ERROR_STOP on
-- Trusted operator only. First create/invite the user in the identity provider
-- and verify the confirmed Auth UUID and issuer. Do not accept a guessed UUID.
-- Required psql variables: issuer, subject, tenant_id, role_id, display_name.
-- Existing members are not modified; use the authenticated admin UI instead.
BEGIN;
SELECT id AS verified_role FROM mindcrm.roles WHERE tenant_id=:'tenant_id'::uuid AND id=:'role_id'::uuid \gset
INSERT INTO mindcrm.identities(issuer,subject) VALUES(:'issuer',:'subject')
ON CONFLICT(issuer,subject) DO NOTHING;
SELECT id AS identity_id FROM mindcrm.identities WHERE issuer=:'issuer' AND subject=:'subject' \gset
INSERT INTO mindcrm.members(tenant_id,identity_id,role_id,display_name)
VALUES(:'tenant_id'::uuid,:'identity_id'::uuid,:'verified_role'::uuid,:'display_name')
RETURNING id AS member_id \gset
COMMIT;
\echo Provisioned member :member_id
