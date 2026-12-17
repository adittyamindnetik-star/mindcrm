-- UI/API step 2: chamber work tasks and private HR salary synchronization.
-- Additive; migrations 001-041 are unchanged.
BEGIN;
CREATE TABLE mindcrm.legal_work_tasks (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 250),
  case_id uuid, assignee_id uuid NOT NULL, due_date date NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','for_review','done')),
  notes text, deleted_at timestamptz,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,assignee_id) REFERENCES mindcrm.members(tenant_id,id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX legal_work_tasks_due ON mindcrm.legal_work_tasks(tenant_id,due_date,status)
  WHERE deleted_at IS NULL;
CREATE INDEX legal_work_tasks_assignee ON mindcrm.legal_work_tasks(tenant_id,assignee_id,due_date)
  WHERE deleted_at IS NULL;
ALTER TABLE mindcrm.hr_staff_profiles
  ADD COLUMN monthly_salary numeric(18,2) CHECK(monthly_salary IS NULL OR monthly_salary>=0);
ALTER TABLE mindcrm.legal_work_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.legal_work_tasks FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.legal_work_tasks
  USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
REVOKE ALL ON mindcrm.legal_work_tasks FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE ON mindcrm.legal_work_tasks TO mindcrm_runtime;
COMMIT;
