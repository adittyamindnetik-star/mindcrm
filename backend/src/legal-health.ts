// Legal edition health/readiness snapshot. Standalone: register in main.ts as
//   @Get('legal/health')  // Admin or legal:read; see LEGAL_HEALTH note below
// inside the usual transaction() wrapper so RLS scopes the notification
// counts to the caller's chamber. Cause-list fetch runs are global public
// data (033), so that section is the same for every tenant.
//
// Migration level is inferred from marker tables (there is no
// schema_migrations ledger in this codebase): each legal migration created
// a table nothing else creates, so presence is a reliable level probe.
//   032 legal_cases · 033 cause_list_fetch_runs
//   034 legal_notifications · 035 legal_case_documents
// A level below EXPECTED means the deploy is ahead of the database — the
// one failure mode worth paging on before a demo.
//
// Status rules (kept deliberately simple and documented, not magic):
//   degraded if migration level < expected, OR no cause-list run has
//   finished in the last 36h (evening job dead / never scheduled), OR the
//   latest cause-list date failed on every bench, OR notifications are
//   terminally failed in the last 24h, OR a queued notification is >24h
//   overdue (worker dead). Otherwise ok. `reasons` lists every trigger so
//   an operator never has to guess why it is degraded.
import type { WorkerDb } from './notification-worker';

export const EXPECTED_LEGAL_MIGRATION = 35;

export const LEGAL_MODULES = [
  'cases', 'matters', 'diary', 'conflict-check', 'case-board',
  'document-checklist', 'notifications-outbox', 'notification-worker',
  'cause-list', 'reports', 'billing', 'health',
] as const;

const MIGRATION_MARKERS: Array<{ level: number; table: string }> = [
  { level: 32, table: 'mindcrm.legal_cases' },
  { level: 33, table: 'mindcrm.cause_list_fetch_runs' },
  { level: 34, table: 'mindcrm.legal_notifications' },
  { level: 35, table: 'mindcrm.legal_case_documents' },
];

export interface LegalHealth {
  status: 'ok' | 'degraded';
  reasons: string[];
  checked_at: string;
  migration: { level: number; expected: number; markers: Record<string, boolean> };
  modules: string[];
  cause_list: {
    last_run_started_at: string | null;
    last_run_finished_at: string | null;
    last_list_date: string | null;
    latest_date_benches: { succeeded: number; unchanged: number; failed: number; running: number };
    entries_for_last_list_date: number;
  };
  notifications: {
    tenant_scoped: boolean;
    by_status: { draft: number; queued: number; sent: number; failed: number };
    queued_due: number;
    oldest_queued_due_at: string | null;
    failed_last_24h: number;
  };
}

function iso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  const text = String(value);
  return text.length > 10 && !text.includes('T') ? text.replace(' ', 'T') : text;
}

export async function legalHealth(
  db: WorkerDb,
  opts: { tenantId?: string; now?: Date; expectedMigration?: number } = {},
): Promise<LegalHealth> {
  const now = opts.now ?? new Date();
  const expected = opts.expectedMigration ?? EXPECTED_LEGAL_MIGRATION;
  const reasons: string[] = [];

  // --- migration level -----------------------------------------------------
  const markers: Record<string, boolean> = {};
  let level = 0;
  for (const marker of MIGRATION_MARKERS) {
    const r = await db.query('SELECT to_regclass($1) IS NOT NULL AS present', [marker.table]);
    const present = Boolean(r.rows[0]?.present);
    markers[marker.table] = present;
    if (present) level = Math.max(level, marker.level);
  }
  if (level < expected) reasons.push(`migration level ${level} below expected ${expected}`);

  // --- cause list ----------------------------------------------------------
  const causeList: LegalHealth['cause_list'] = {
    last_run_started_at: null, last_run_finished_at: null, last_list_date: null,
    latest_date_benches: { succeeded: 0, unchanged: 0, failed: 0, running: 0 },
    entries_for_last_list_date: 0,
  };
  if (markers['mindcrm.cause_list_fetch_runs']) {
    const last = (await db.query(
      `SELECT max(started_at) AS started, max(finished_at) AS finished,
              max(list_date)::text AS list_date
         FROM mindcrm.cause_list_fetch_runs`)).rows[0] ?? {};
    causeList.last_run_started_at = iso(last.started);
    causeList.last_run_finished_at = iso(last.finished);
    causeList.last_list_date = last.list_date ? String(last.list_date).slice(0, 10) : null;

    if (!causeList.last_run_finished_at) {
      reasons.push('cause-list job has never finished a run');
    } else if (now.getTime() - Date.parse(causeList.last_run_finished_at) > 36 * 3600_000) {
      reasons.push('cause-list last finished run is over 36h old');
    }

    if (causeList.last_list_date) {
      const benches = await db.query(
        `SELECT status, count(*)::int AS n FROM mindcrm.cause_list_fetch_runs
          WHERE list_date=$1::date
            AND started_at >= (SELECT max(started_at) - interval '12 hours'
                                 FROM mindcrm.cause_list_fetch_runs WHERE list_date=$1::date)
          GROUP BY status`, [causeList.last_list_date]);
      for (const row of benches.rows) {
        if (row.status in causeList.latest_date_benches) {
          (causeList.latest_date_benches as Record<string, number>)[row.status] = Number(row.n);
        }
      }
      const b = causeList.latest_date_benches;
      if (b.failed > 0 && b.succeeded + b.unchanged === 0) {
        reasons.push('cause-list latest date failed on every bench');
      }
      const entries = await db.query(
        'SELECT count(*)::int AS n FROM mindcrm.cause_list_entries WHERE list_date=$1::date',
        [causeList.last_list_date]);
      causeList.entries_for_last_list_date = Number(entries.rows[0]?.n ?? 0);
    }
  }

  // --- notifications -------------------------------------------------------
  const notifications: LegalHealth['notifications'] = {
    tenant_scoped: Boolean(opts.tenantId),
    by_status: { draft: 0, queued: 0, sent: 0, failed: 0 },
    queued_due: 0, oldest_queued_due_at: null, failed_last_24h: 0,
  };
  if (markers['mindcrm.legal_notifications']) {
    // With tenantId the caller must already carry that RLS context; the
    // explicit predicate keeps the count honest even on an admin connection.
    const scope = opts.tenantId ? 'tenant_id=$2 AND ' : '';
    const params: unknown[] = [now.toISOString()];
    if (opts.tenantId) params.push(opts.tenantId);
    const counts = await db.query(
      `SELECT status, count(*)::int AS n FROM mindcrm.legal_notifications
        ${opts.tenantId ? 'WHERE tenant_id=$1' : ''} GROUP BY status`,
      opts.tenantId ? [opts.tenantId] : []);
    for (const row of counts.rows) {
      if (row.status in notifications.by_status) {
        (notifications.by_status as Record<string, number>)[row.status] = Number(row.n);
      }
    }
    const due = (await db.query(
      `SELECT count(*)::int AS due,
              min(coalesce(scheduled_for, created_at)) AS oldest
         FROM mindcrm.legal_notifications
        WHERE ${scope}status='queued'
          AND (scheduled_for IS NULL OR scheduled_for <= $1::timestamptz)`, params)).rows[0] ?? {};
    notifications.queued_due = Number(due.due ?? 0);
    notifications.oldest_queued_due_at = iso(due.oldest);
    if (notifications.oldest_queued_due_at
        && now.getTime() - Date.parse(notifications.oldest_queued_due_at) > 24 * 3600_000) {
      reasons.push('queued notification overdue by over 24h (worker not running?)');
    }
    const failed = (await db.query(
      `SELECT count(*)::int AS n FROM mindcrm.legal_notifications
        WHERE ${scope}status='failed' AND updated_at >= $1::timestamptz - interval '24 hours'`,
      params)).rows[0] ?? {};
    notifications.failed_last_24h = Number(failed.n ?? 0);
    if (notifications.failed_last_24h > 0) {
      reasons.push(`${notifications.failed_last_24h} notification(s) failed in the last 24h`);
    }
  }

  return {
    status: reasons.length ? 'degraded' : 'ok',
    reasons,
    checked_at: now.toISOString(),
    migration: { level, expected, markers },
    modules: [...LEGAL_MODULES],
    cause_list: causeList,
    notifications,
  };
}
