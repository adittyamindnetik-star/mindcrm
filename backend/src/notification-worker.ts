// Legal notification worker: drains mindcrm.legal_notifications rows with
// status='queued' through the provider adapters in notification-provider.ts.
//
// Safety model (demo tomorrow — additive only, no schema change):
// - DRY-RUN IS THE DEFAULT. Unless NOTIFY_DRY_RUN is explicitly 0/false/no/off
//   (MINDCRM_NOTIFICATION_DRY_RUN honoured as fallback), the worker only
//   reports what WOULD be sent: it calls no provider, writes nothing, and
//   leaves rows queued with attempt_count untouched. Safe to run anywhere.
// - Claim: one short transaction SELECTs due queued rows
//   FOR UPDATE SKIP LOCKED and leases them by pushing scheduled_for
//   `leaseSeconds` into the future while incrementing attempt_count.
//   Concurrent workers therefore never claim the same row, and a worker
//   that crashes mid-send simply lets the lease expire — the row becomes
//   due again and is retried. No 'sending' status exists in the schema
//   (034 check constraint), so the lease IS the claim.
// - Send happens OUTSIDE any transaction (no locks held during provider
//   calls). Completion is a short UPDATE per row: sent (+sent_at,
//   provider_ref), re-queued with exponential backoff (retryable error and
//   attempts left), or failed (non-retryable / attempts exhausted).
// - Delivery is AT-LEAST-ONCE: if the process dies after the provider
//   accepted a message but before the completion UPDATE, the lease expires
//   and the message may be sent again. Hearing/payment reminders tolerate
//   a rare duplicate; do not use this worker for messages that must be
//   exactly-once without provider-side idempotency keys.
// - Tenant isolation: legal_notifications has FORCE RLS tenant_scope, so the
//   multi-tenant runner sets mindcrm.tenant_id per tenant session (like
//   cause-list runIngestJob) and processes each chamber separately.
// - WhatsApp note: rows store rendered body text, not template variables.
//   The WhatsApp adapter sends the approved template mapped for kind/lang
//   with no body parameters; chambers whose approved templates take
//   variables must extend the outbox before enabling live WhatsApp.
// - Email note: the SMTP adapter needs a host-injected transport; the CLI
//   has none, so live email rows fail non-retryably until main.ts (or the
//   host) injects one. WhatsApp/SMS work from env config alone.
//
// Cron (Asia/Dhaka, every 5 min is plenty for reminders):
//   NOTIFY_DRY_RUN=1 DATABASE_URL=... node scripts/notify-worker.cjs
// Flip NOTIFY_DRY_RUN=0 only after provider credentials + templates are set.
import {
  createNotificationProviders, ProviderError, retryDelayMs,
  type LegalNotificationChannel, type LegalNotificationKind,
  type NotificationLanguage, type NotificationProvider, type ProviderEnvironment,
} from './notification-provider';

export interface WorkerDb {
  query(text: string, params?: unknown[]): Promise<{ rows: any[]; rowCount?: number | null }>;
}

export interface QueuedNotification {
  tenant_id: string; id: string;
  channel: LegalNotificationChannel; kind: LegalNotificationKind;
  lang: NotificationLanguage; recipient: string;
  subject: string | null; body: string;
  attempt_count: number; scheduled_for: string | null;
}

export interface WorkerOptions {
  /** Default true. Dry-run never calls providers and never writes. */
  dryRun?: boolean;
  limit?: number;          // rows per tenant per run (default 50, max 500)
  maxAttempts?: number;    // total attempts incl. this one (default 5)
  leaseSeconds?: number;   // claim lease (default 300)
  backoffBaseMs?: number;  // first retry delay (default 60_000)
  backoffMaxMs?: number;   // retry delay cap (default 3_600_000)
  now?: Date;
}

export interface WorkerSummary {
  dry_run: boolean;
  claimed: number; sent: number; requeued: number; failed: number;
  results: Array<{
    id: string; channel: string; attempt: number;
    outcome: 'dry_run' | 'sent' | 'requeued' | 'failed';
    provider_ref?: string; error?: string; next_attempt_at?: string;
  }>;
}

const FALSEY = new Set(['0', 'false', 'no', 'off']);

/** NOTIFY_DRY_RUN wins; MINDCRM_NOTIFICATION_DRY_RUN is the fallback; default dry. */
export function isNotifyDryRun(env: Record<string, string | undefined> = process.env): boolean {
  const raw = env.NOTIFY_DRY_RUN ?? env.MINDCRM_NOTIFICATION_DRY_RUN;
  if (raw === undefined || raw.trim() === '') return true;
  return !FALSEY.has(raw.trim().toLowerCase());
}

/** Provider env aligned with the worker flag so adapters cannot go live alone. */
export function providerEnv(env: Record<string, string | undefined> = process.env): ProviderEnvironment {
  return { ...env, MINDCRM_NOTIFICATION_DRY_RUN: isNotifyDryRun(env) ? '1' : '0' } as ProviderEnvironment;
}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  const n = Math.floor(value ?? fallback);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

const DUE_WHERE = `status='queued' AND (scheduled_for IS NULL OR scheduled_for <= $1::timestamptz)`;

/** Read-only preview used by dry-run: due rows, no locks held, no writes. */
export async function previewDue(db: WorkerDb, opts: WorkerOptions = {}): Promise<QueuedNotification[]> {
  const now = (opts.now ?? new Date()).toISOString();
  const limit = clampInt(opts.limit, 50, 1, 500);
  const r = await db.query(
    `SELECT tenant_id,id,channel,kind,lang,recipient,subject,body,attempt_count,scheduled_for
       FROM mindcrm.legal_notifications
      WHERE ${DUE_WHERE}
      ORDER BY scheduled_for NULLS FIRST, created_at
      LIMIT $2`, [now, limit]);
  return r.rows as QueuedNotification[];
}

/**
 * Claim due rows inside the CALLER's transaction. Leases via scheduled_for
 * and increments attempt_count, so the returned attempt_count is the attempt
 * number about to be made. Caller must COMMIT before sending.
 */
export async function claimDue(db: WorkerDb, opts: WorkerOptions = {}): Promise<QueuedNotification[]> {
  const now = opts.now ?? new Date();
  const limit = clampInt(opts.limit, 50, 1, 500);
  const leaseSeconds = clampInt(opts.leaseSeconds, 300, 30, 3600);
  const leaseUntil = new Date(now.getTime() + leaseSeconds * 1000).toISOString();
  const r = await db.query(
    `WITH due AS (
       SELECT tenant_id,id FROM mindcrm.legal_notifications
        WHERE ${DUE_WHERE}
        ORDER BY scheduled_for NULLS FIRST, created_at
        LIMIT $2
        FOR UPDATE SKIP LOCKED
     )
     UPDATE mindcrm.legal_notifications n
        SET scheduled_for=$3::timestamptz, attempt_count=n.attempt_count+1,
            version=n.version+1, updated_at=now()
       FROM due
      WHERE n.tenant_id=due.tenant_id AND n.id=due.id
      RETURNING n.tenant_id,n.id,n.channel,n.kind,n.lang,n.recipient,
                n.subject,n.body,n.attempt_count,n.scheduled_for`,
    [now.toISOString(), limit, leaseUntil]);
  return r.rows as QueuedNotification[];
}

export type SendOutcome =
  | { outcome: 'sent'; providerRef?: string }
  | { outcome: 'requeued' | 'failed'; error: string; retryable: boolean };

/** One provider attempt for one claimed row. Never throws. */
export async function attemptSend(
  providers: Record<LegalNotificationChannel, NotificationProvider>,
  row: QueuedNotification,
  opts: WorkerOptions = {},
): Promise<SendOutcome> {
  const maxAttempts = clampInt(opts.maxAttempts, 5, 1, 20);
  try {
    const provider = providers[row.channel];
    if (!provider) throw new ProviderError(`No provider adapter for channel ${row.channel}`);
    const result = await provider.send({
      channel: row.channel, kind: row.kind, lang: row.lang,
      recipient: row.recipient, subject: row.subject ?? undefined, body: row.body,
    });
    if (result.status === 'sent') return { outcome: 'sent', providerRef: result.provider_ref };
    if (result.status === 'dry_run') {
      // A dry-run adapter result in a live run means env flags disagree.
      // Treat as non-retryable failure rather than silently marking sent.
      return { outcome: 'failed', error: 'Provider returned dry_run during live worker run; check NOTIFY_DRY_RUN alignment', retryable: false };
    }
    return { outcome: row.attempt_count >= maxAttempts ? 'failed' : 'requeued', error: 'Provider reported failure', retryable: true };
  } catch (error) {
    const retryable = error instanceof ProviderError ? error.retryable : true;
    const message = error instanceof Error ? error.message : 'Provider request failed';
    return {
      outcome: retryable && row.attempt_count < maxAttempts ? 'requeued' : 'failed',
      error: message.slice(0, 500), retryable,
    };
  }
}

/** Persist one outcome. Returns the next attempt time when re-queued. */
export async function completeNotification(
  db: WorkerDb, row: QueuedNotification, outcome: SendOutcome, opts: WorkerOptions = {},
): Promise<string | undefined> {
  const now = opts.now ?? new Date();
  if (outcome.outcome === 'sent') {
    await db.query(
      `UPDATE mindcrm.legal_notifications
          SET status='sent', sent_at=$3::timestamptz, provider_ref=$4, error=NULL,
              version=version+1, updated_at=now()
        WHERE tenant_id=$1 AND id=$2 AND status='queued'`,
      [row.tenant_id, row.id, now.toISOString(), outcome.providerRef ?? null]);
    return undefined;
  }
  if (outcome.outcome === 'requeued') {
    const delay = retryDelayMs(row.attempt_count, opts.backoffBaseMs ?? 60_000, opts.backoffMaxMs ?? 3_600_000);
    const next = new Date(now.getTime() + delay).toISOString();
    await db.query(
      `UPDATE mindcrm.legal_notifications
          SET status='queued', scheduled_for=$3::timestamptz, error=$4,
              version=version+1, updated_at=now()
        WHERE tenant_id=$1 AND id=$2 AND status='queued'`,
      [row.tenant_id, row.id, next, outcome.error]);
    return next;
  }
  await db.query(
    `UPDATE mindcrm.legal_notifications
        SET status='failed', error=$3, version=version+1, updated_at=now()
      WHERE tenant_id=$1 AND id=$2 AND status='queued'`,
    [row.tenant_id, row.id, outcome.error]);
  return undefined;
}

/**
 * Process one tenant's queue. `db` must be a client whose session already
 * carries the tenant RLS context (see runNotificationWorker) and must NOT
 * be inside a caller transaction in live mode — the claim uses its own
 * short transaction so provider calls hold no locks.
 */
export async function processNotificationQueue(
  db: WorkerDb,
  providers: Record<LegalNotificationChannel, NotificationProvider>,
  opts: WorkerOptions = {},
): Promise<WorkerSummary> {
  const dryRun = opts.dryRun ?? true;
  const summary: WorkerSummary = { dry_run: dryRun, claimed: 0, sent: 0, requeued: 0, failed: 0, results: [] };

  if (dryRun) {
    const rows = await previewDue(db, opts);
    summary.claimed = rows.length;
    for (const row of rows) {
      summary.results.push({ id: row.id, channel: row.channel, attempt: row.attempt_count + 1, outcome: 'dry_run' });
    }
    return summary;
  }

  await db.query('BEGIN');
  let claimed: QueuedNotification[];
  try {
    await db.query("SET LOCAL lock_timeout='5s'");
    claimed = await claimDue(db, opts);
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK').catch(() => undefined);
    throw error;
  }
  summary.claimed = claimed.length;

  for (const row of claimed) {
    const outcome = await attemptSend(providers, row, opts);
    const nextAttemptAt = await completeNotification(db, row, outcome, opts);
    summary[outcome.outcome] += 1;
    summary.results.push({
      id: row.id, channel: row.channel, attempt: row.attempt_count,
      outcome: outcome.outcome,
      provider_ref: outcome.outcome === 'sent' ? outcome.providerRef : undefined,
      error: outcome.outcome === 'sent' ? undefined : outcome.error,
      next_attempt_at: nextAttemptAt,
    });
  }
  return summary;
}

export interface WorkerPool {
  query(text: string, params?: unknown[]): Promise<{ rows: any[] }>;
  connect(): Promise<WorkerDb & { release(): void }>;
}

/**
 * Multi-tenant runner for cron/CLI: every active tenant, one session each,
 * RLS context set at session level (reset before the client is released).
 * A tenant that errors is reported and does not stop the others.
 */
export async function runNotificationWorker(
  pool: WorkerPool,
  opts: WorkerOptions & { tenantId?: string; env?: Record<string, string | undefined> } = {},
): Promise<{ dry_run: boolean; tenants: Array<{ tenant: string; error?: string } & Partial<WorkerSummary>> }> {
  const env = opts.env ?? process.env;
  const dryRun = opts.dryRun ?? isNotifyDryRun(env);
  const providers = createNotificationProviders(providerEnv(env));
  const tenants = opts.tenantId
    ? [{ id: opts.tenantId }]
    : (await pool.query('SELECT id FROM mindcrm.tenants WHERE active ORDER BY created_at')).rows;

  const perTenant: Array<{ tenant: string; error?: string } & Partial<WorkerSummary>> = [];
  for (const tenant of tenants) {
    const db = await pool.connect();
    try {
      await db.query("SELECT set_config('mindcrm.tenant_id',$1,false)", [tenant.id]);
      const summary = await processNotificationQueue(db, providers, { ...opts, dryRun });
      perTenant.push({ tenant: tenant.id, ...summary });
    } catch (error) {
      perTenant.push({ tenant: tenant.id, error: String((error as Error)?.message ?? error).slice(0, 300) });
    } finally {
      await db.query("SELECT set_config('mindcrm.tenant_id','',false)").catch(() => undefined);
      db.release();
    }
  }
  return { dry_run: dryRun, tenants: perTenant };
}
