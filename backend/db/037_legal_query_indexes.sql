-- DRAFT ONLY — proposed indexes; do not apply until query plans and load tests
-- on representative data justify them. CONCURRENTLY statements must not be
-- wrapped in a transaction block. Review each index's write/storage cost.
CREATE INDEX CONCURRENTLY IF NOT EXISTS legal_diary_matter_date
  ON mindcrm.legal_diary_entries(tenant_id,matter_id,entry_date)
  WHERE matter_id IS NOT NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS legal_matters_handler_status
  ON mindcrm.legal_matters(tenant_id,responsible_id,status,created_at DESC)
  WHERE responsible_id IS NOT NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS legal_paper_party_status_place
  ON mindcrm.legal_paper_files(tenant_id,party_id,status,place)
  WHERE party_id IS NOT NULL;
