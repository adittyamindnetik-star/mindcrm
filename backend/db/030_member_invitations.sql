BEGIN;
CREATE TABLE mindcrm.member_invitations(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),id uuid NOT NULL DEFAULT gen_random_uuid(),
 email text NOT NULL CHECK(email=lower(btrim(email)) AND length(email)<=254),display_name text NOT NULL CHECK(length(display_name) BETWEEN 1 AND 200),
 role_id uuid NOT NULL,token_hash text NOT NULL CHECK(token_hash ~ '^[0-9a-f]{64}$'),expires_at timestamptz NOT NULL,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','claimed','revoked')),
 created_by uuid NOT NULL,claimed_by uuid,created_at timestamptz NOT NULL DEFAULT now(),claimed_at timestamptz,
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,token_hash),
 FOREIGN KEY(tenant_id,role_id) REFERENCES mindcrm.roles(tenant_id,id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id),
 FOREIGN KEY(tenant_id,claimed_by) REFERENCES mindcrm.members(tenant_id,id),
 CHECK((state='claimed' AND claimed_by IS NOT NULL AND claimed_at IS NOT NULL) OR (state<>'claimed' AND claimed_by IS NULL AND claimed_at IS NULL))
);
CREATE UNIQUE INDEX one_pending_invitation_per_email ON mindcrm.member_invitations(tenant_id,email) WHERE state='pending';
ALTER TABLE mindcrm.member_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.member_invitations FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.member_invitations USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
REVOKE ALL ON mindcrm.member_invitations FROM PUBLIC;
GRANT SELECT,INSERT ON mindcrm.member_invitations TO mindcrm_runtime;
GRANT UPDATE(state,claimed_by,claimed_at) ON mindcrm.member_invitations TO mindcrm_runtime;
-- The API verifies provider identity before setting these transaction-local values.
CREATE POLICY identity_self_insert ON mindcrm.identities FOR INSERT TO mindcrm_runtime WITH CHECK(
 issuer=current_setting('mindcrm.issuer',true) AND subject=current_setting('mindcrm.subject',true)
);
GRANT INSERT(issuer,subject,email) ON mindcrm.identities TO mindcrm_runtime;
GRANT INSERT(tenant_id,identity_id,role_id,display_name) ON mindcrm.members TO mindcrm_runtime;
COMMIT;
