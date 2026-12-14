/* Pure subscription policy helpers for the 038 draft (plans, trial/grace
 * state, seat limits, feature gates, manual cash/bank/cheque activation,
 * renewal periods). No DB wiring and no API route is registered here; see
 * SUBSCRIPTION.md for the routes the parent registers later.
 *
 * Conventions (deterministic, timezone-free):
 * - All dates are ISO calendar strings 'YYYY-MM-DD'; '' means "no date".
 * - Period/trial end dates are INCLUSIVE: access runs through that date.
 * - seat_limit 0 means unlimited (matches db/038_subscription.sql).
 * - plan.features is a flat object map of feature-key -> boolean.
 * - Amounts cross this boundary as decimal strings (pg numeric), max 2dp.
 * - Payment methods are Bangladesh manual methods only: cash, bank,
 *   cheque. No wire, no bKash, no gateway.
 *
 * Typing note: the unit tests execute this file as plain JavaScript (vm),
 * so types are expressed through inference-friendly defaults instead of
 * TS-only annotation syntax. Signatures still check strictly under tsc. */

export const EDITIONS = Object.freeze(['chamber', 'trading', 'both']);
export const PAYMENT_METHODS = Object.freeze(['cash', 'bank', 'cheque']);
export const SUBSCRIPTION_STATUSES = Object.freeze(
  ['trial', 'active', 'past_due', 'suspended', 'cancelled']);
export const BILLING_PERIODS = Object.freeze(['monthly', 'yearly']);
export const DEFAULT_GRACE_DAYS = 7;

const DAY_MS = 86400000;

function parseISODate(value = '') {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Date must be an ISO calendar date (YYYY-MM-DD)');
  }
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const ms = Date.UTC(year, month - 1, day);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1
      || back.getUTCDate() !== day) {
    throw new Error('Date must be a real calendar date (YYYY-MM-DD)');
  }
  return ms;
}

function formatISODate(ms = 0) {
  const d = new Date(ms);
  const pad = (n = 0) => String(n).padStart(2, '0');
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
}

export function addDays(iso = '', days = 0) {
  if (!Number.isInteger(days)) throw new Error('days must be an integer');
  return formatISODate(parseISODate(iso) + days * DAY_MS);
}

/* Signed whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from = '', to = '') {
  return Math.round((parseISODate(to) - parseISODate(from)) / DAY_MS);
}

function addMonthsClamped(iso = '', months = 0) {
  parseISODate(iso);
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const total = (year * 12 + (month - 1)) + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  const pad = (n = 0) => String(n).padStart(2, '0');
  return targetYear + '-' + pad(targetMonth) + '-' + pad(Math.min(day, lastDay));
}

export function normalizeEdition(value = '') {
  if (typeof value !== 'string') throw new Error('Edition must be a string');
  const edition = value.trim().toLowerCase();
  if (!EDITIONS.includes(edition)) {
    throw new Error('Edition must be chamber, trading, or both');
  }
  return edition;
}

export function normalizePaymentMethod(value = '') {
  if (typeof value !== 'string') {
    throw new Error('Payment method must be a string: cash, bank, or cheque');
  }
  const method = value.trim().toLowerCase();
  if (!PAYMENT_METHODS.includes(method)) {
    throw new Error('Payment method must be cash, bank, or cheque');
  }
  return method;
}

/* A plan covers a workspace when the plan edition is 'both', or matches the
 * workspace edition exactly. A 'both' workspace therefore needs a 'both'
 * plan; a chamber-only plan never unlocks trading modules and vice versa. */
export function editionAllows(planEdition = '', workspaceEdition = '') {
  const plan = normalizeEdition(planEdition);
  const workspace = normalizeEdition(workspaceEdition);
  return plan === 'both' || plan === workspace;
}

/* Inclusive last trial day: a 14-day trial starting 2026-12-15 ends
 * 2026-12-28 (14 calendar days counting the start day). */
export function trialEndsOn(startOn = '', trialDays = 0) {
  if (!Number.isInteger(trialDays) || trialDays < 0) {
    throw new Error('trialDays must be a non-negative integer');
  }
  if (trialDays === 0) return '';
  return addDays(startOn, trialDays - 1);
}

/* Signed days from today until the inclusive trial end: 0 on the last
 * trial day, negative once expired. null when no trial end is recorded. */
export function trialDaysLeft(trialEnds = '', today = '') {
  if (trialEnds === '') return null;
  return daysBetween(today, trialEnds);
}

/* Derive the effective state from the stored status plus dates. Stored
 * 'suspended'/'cancelled' are manual overrides and always win. Otherwise
 * access runs through the inclusive end date, then `graceDays` of grace
 * (access kept, renewal due), then past_due (access off) until an admin
 * records a payment and reactivates. The stored status is not mutated
 * here; a sweep job or admin action persists transitions later. */
export function subscriptionState(
  sub = { status: '', trial_ends_on: '', current_period_end: '' },
  today = '',
  graceDays = DEFAULT_GRACE_DAYS,
) {
  if (!sub || typeof sub !== 'object') throw new Error('Subscription is required');
  const status = typeof sub.status === 'string' ? sub.status.trim().toLowerCase() : '';
  if (!SUBSCRIPTION_STATUSES.includes(status)) {
    throw new Error('Subscription status must be trial, active, past_due, suspended, or cancelled');
  }
  if (!Number.isInteger(graceDays) || graceDays < 0) {
    throw new Error('graceDays must be a non-negative integer');
  }
  parseISODate(today);
  if (status === 'cancelled') {
    return { state: 'cancelled', access: false, days_left: null, ends_on: '' };
  }
  if (status === 'suspended') {
    return { state: 'suspended', access: false, days_left: null, ends_on: '' };
  }
  const endsOn = status === 'trial' ? (sub.trial_ends_on || '') : (sub.current_period_end || '');
  if (endsOn === '') {
    /* No end date recorded: trial/active stays open-ended; a stored
     * past_due with no period end has nothing to grace against. */
    if (status === 'past_due') {
      return { state: 'past_due', access: false, days_left: null, ends_on: '' };
    }
    return { state: status, access: true, days_left: null, ends_on: '' };
  }
  const daysLeft = daysBetween(today, endsOn);
  if (daysLeft >= 0) {
    /* Stored past_due but the paid period still covers today: treat as
     * grace so access is kept while an admin corrects the stored status. */
    const state = status === 'past_due' ? 'grace' : status;
    return { state, access: true, days_left: daysLeft, ends_on: endsOn };
  }
  if (-daysLeft <= graceDays) {
    return { state: 'grace', access: true, days_left: daysLeft, ends_on: endsOn };
  }
  return { state: 'past_due', access: false, days_left: daysLeft, ends_on: endsOn };
}

function seatLimitOf(plan = { seat_limit: 0 }) {
  if (!plan || typeof plan !== 'object') throw new Error('Plan is required');
  const limit = plan.seat_limit;
  if (!Number.isInteger(limit) || limit < 0) {
    throw new Error('Plan seat_limit must be a non-negative integer (0 means unlimited)');
  }
  return limit;
}

function checkSeatsUsed(seatsUsed = 0) {
  if (!Number.isInteger(seatsUsed) || seatsUsed < 0) {
    throw new Error('seatsUsed must be a non-negative integer');
  }
  return seatsUsed;
}

/* seatsUsed should be the live count of active members for the tenant,
 * not the seats_used cache column. remaining is null when unlimited. */
export function seatLimitCheck(seatsUsed = 0, plan = { seat_limit: 0 }) {
  const used = checkSeatsUsed(seatsUsed);
  const limit = seatLimitOf(plan);
  const unlimited = limit === 0;
  return {
    seats_used: used,
    seat_limit: limit,
    unlimited,
    remaining: unlimited ? null : Math.max(0, limit - used),
    at_limit: !unlimited && used >= limit,
    over_limit: !unlimited && used > limit,
  };
}

export function canAddSeat(seatsUsed = 0, plan = { seat_limit: 0 }, adding = 1) {
  const used = checkSeatsUsed(seatsUsed);
  if (!Number.isInteger(adding) || adding < 1) {
    throw new Error('adding must be a positive integer');
  }
  const limit = seatLimitOf(plan);
  return limit === 0 || used + adding <= limit;
}

/* Strict boolean gate over plan.features ({feature: true}). Unknown or
 * non-true values are denied; there is no wildcard. */
export function planFeatureGate(plan = { features: {} }, feature = '') {
  if (!plan || typeof plan !== 'object') throw new Error('Plan is required');
  if (typeof feature !== 'string' || feature.trim() === '') {
    throw new Error('Feature key must be a non-empty string');
  }
  const key = feature.trim();
  const features = plan.features && typeof plan.features === 'object' ? plan.features : {};
  const entry = Object.entries(features).find(([name]) => name === key);
  return Boolean(entry && entry[1] === true);
}

/* Validate a manual activation/renewal payment before anything is
 * recorded. Returns {ok, errors, method, reference} instead of throwing,
 * so an admin form can show every problem at once. Reference (cheque
 * number / bank reference) is required for bank and cheque, optional for
 * cash. Amount is a decimal string > 0 with at most 2 decimal places. */
export function validateManualActivation(
  input = { method: '', reference: '', amount: '', plan_code: '', period_start: '' },
) {
  const errors = [];
  const source = input && typeof input === 'object' ? input
    : { method: '', reference: '', amount: '', plan_code: '', period_start: '' };
  let method = '';
  try {
    method = normalizePaymentMethod(source.method || '');
  } catch {
    errors.push('Payment method must be cash, bank, or cheque');
  }
  const reference = typeof source.reference === 'string' ? source.reference.trim() : '';
  if ((method === 'bank' || method === 'cheque') && reference === '') {
    errors.push(method === 'cheque'
      ? 'Cheque number is required for cheque payments'
      : 'Bank reference is required for bank payments');
  }
  const amount = typeof source.amount === 'string' ? source.amount.trim() : '';
  if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
    errors.push('Amount must be a positive amount with at most 2 decimal places');
  }
  const planCode = typeof source.plan_code === 'string' ? source.plan_code.trim() : '';
  if (planCode === '') errors.push('Plan code is required');
  const periodStart = typeof source.period_start === 'string' ? source.period_start.trim() : '';
  if (periodStart !== '') {
    try {
      parseISODate(periodStart);
    } catch {
      errors.push('Period start must be an ISO calendar date (YYYY-MM-DD)');
    }
  }
  return { ok: errors.length === 0, errors, method, reference };
}

/* Next paid period, inclusive on both ends. Renewing before expiry stacks
 * from the day after the current period end (no paid days lost); renewing
 * after expiry (or first activation, currentPeriodEnd '') starts today.
 * Monthly from 2026-12-15 ends 2027-01-14; month-end starts clamp
 * (2028-01-31 monthly ends 2028-02-28). */
export function computeRenewalPeriod(currentPeriodEnd = '', billingPeriod = 'monthly', today = '') {
  const period = typeof billingPeriod === 'string' ? billingPeriod.trim().toLowerCase() : '';
  if (!BILLING_PERIODS.includes(period)) {
    throw new Error('Billing period must be monthly or yearly');
  }
  parseISODate(today);
  let start = today;
  if (currentPeriodEnd !== '') {
    parseISODate(currentPeriodEnd);
    if (daysBetween(today, currentPeriodEnd) >= 0) start = addDays(currentPeriodEnd, 1);
  }
  const end = addDays(addMonthsClamped(start, period === 'yearly' ? 12 : 1), -1);
  return { period_start: start, period_end: end };
}
