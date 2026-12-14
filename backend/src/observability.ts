/* Standalone observability helpers; no HTTP middleware or metrics endpoint is wired.
 * Typing note: the unit tests execute this file as plain JavaScript (vm), so
 * types are expressed through inference-friendly defaults instead of TS-only
 * annotation syntax. Signatures still check strictly under tsc. */
const NO_ERROR = new Error('__no_error__');

export const ERROR_TAXONOMY = Object.freeze({
  database: ['ECONNREFUSED', 'ETIMEDOUT', 'PG_CONNECTION'],
  authentication: ['AUTH_INVALID', 'AUTH_EXPIRED', 'AUTH_FORBIDDEN'],
  validation: ['VALIDATION', 'INVALID_INPUT'],
  provider: ['PROVIDER_REJECTED', 'PROVIDER_TIMEOUT', 'PROVIDER_RATE_LIMIT'],
  upstream: ['UPSTREAM_UNAVAILABLE', 'UPSTREAM_BAD_RESPONSE'],
  rate_limit: ['RATE_LIMITED'],
});

const SAFE_FIELDS = Object.freeze([
  'component', 'operation', 'error_category', 'error_code', 'http_status',
  'duration_ms', 'attempt', 'outcome', 'provider', 'count', 'request_id',
]);
const EVENT_RE = /^[a-z][a-z0-9_.-]{0,79}$/;
const REQUEST_ID_RE = /^[A-Za-z0-9._:-]{8,96}$/;
const METRICS = Object.freeze(['cause_list_runs', 'notifications', 'billing_events']);

export function createRequestId(incoming = '', makeId = () => '') {
  if (typeof incoming === 'string' && REQUEST_ID_RE.test(incoming)) return incoming;
  if (typeof makeId === 'function') {
    const value = makeId();
    if (typeof value === 'string' && REQUEST_ID_RE.test(value)) return value;
  }
  const random = globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function'
    ? globalThis.crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `req-${random}`;
}

export function classifyError(error = NO_ERROR) {
  const candidate = typeof error === 'string' ? error
    : error && (typeof error === 'object' || typeof error === 'function')
      ? String(Reflect.get(error, 'code') || Reflect.get(error, 'name') || '') : '';
  for (const [category, codes] of Object.entries(ERROR_TAXONOMY)) {
    if (codes.includes(candidate)) return { category, code: candidate };
  }
  return { category: 'unknown', code: 'UNCLASSIFIED' };
}

function safeScalar(value = '') {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'string' && value.length <= 120 && !/[\r\n\u0000-\u001f]/.test(value)) return value;
  return undefined;
}
function safeContext(context = {}) {
  const source = context && typeof context === 'object' ? context : {};
  const output = new Map();
  for (const key of SAFE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      const value = safeScalar(Reflect.get(source, key));
      if (value !== undefined) output.set(key, value);
    }
  }
  const requestId = output.get('request_id');
  if (requestId && !REQUEST_ID_RE.test(requestId)) output.delete('request_id');
  return Object.fromEntries(output);
}

export function createLogger({ sink = (record = {}) => console.log(JSON.stringify(record)), clock = () => new Date() } = {}) {
  if (typeof sink !== 'function' || typeof clock !== 'function') throw new Error('Logger sink and clock must be functions');
  function write(level = 'info', event = 'undefined', context = {}, error = NO_ERROR) {
    if (!EVENT_RE.test(String(event))) throw new Error('Invalid observability event name');
    const safe = safeContext(context);
    const classification = error === NO_ERROR ? null : classifyError(error);
    const record = {
      timestamp: new Date(clock()).toISOString(),
      level,
      event: String(event),
      ...safe,
      ...(classification ? { error_category: classification.category, error_code: classification.code } : {}),
    };
    sink(record);
    return record;
  }
  return Object.freeze({
    info: (event = 'undefined', context = {}) => write('info', event, context),
    warn: (event = 'undefined', context = {}) => write('warn', event, context),
    error: (event = 'undefined', context = {}, error = NO_ERROR) => write('error', event, context, error),
  });
}

export function createMetricsRegistry() {
  const counters = new Map(METRICS.map(name => [name, 0]));
  return Object.freeze({
    increment(name = '', amount = 1) {
      if (!counters.has(name)) throw new Error(`Unknown metric: ${name}`);
      if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1000000) throw new Error('Metric increment must be a positive safe integer');
      const next = (counters.get(name) ?? 0) + amount;
      counters.set(name, next);
      return next;
    },
    snapshot() { return Object.fromEntries(counters); },
    reset() { for (const name of counters.keys()) counters.set(name, 0); },
  });
}

export function alertThresholds() {
  // Starting values require calibration against a real pilot's volume and SLOs.
  return Object.freeze([
    { metric: 'cause_list_runs', condition: '3 failures in 15 minutes', severity: 'warning' },
    { metric: 'notifications', condition: '5 provider failures in 5 minutes', severity: 'warning' },
    { metric: 'billing_events', condition: 'any persistence failure', severity: 'critical' },
  ].map(item => ({ ...item, verified: false })));
}
