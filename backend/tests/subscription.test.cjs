const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('src/subscription.ts', 'utf8');
const migration = fs.readFileSync('db/038_subscription.sql', 'utf8');
const executable = source.replace(/^export /gm, '') +
  '\nglobalThis.__subscriptionExports={EDITIONS,PAYMENT_METHODS,SUBSCRIPTION_STATUSES,'
  + 'BILLING_PERIODS,DEFAULT_GRACE_DAYS,addDays,daysBetween,normalizeEdition,'
  + 'normalizePaymentMethod,editionAllows,trialEndsOn,trialDaysLeft,subscriptionState,'
  + 'seatLimitCheck,canAddSeat,planFeatureGate,validateManualActivation,computeRenewalPeriod};';
const context = { Object, Error, Array, String, Number, Boolean, Math, Date };
vm.runInNewContext(executable, context);
const api = context.__subscriptionExports;

test('methods are cash/bank/cheque only; no wire, bKash, or gateway', () => {
  assert.deepEqual(Array.from(api.PAYMENT_METHODS), ['cash', 'bank', 'cheque']);
  assert.equal(api.normalizePaymentMethod(' Cheque '), 'cheque');
  for (const bad of ['wire', 'bkash', 'bKash', 'card', 'gateway', '', null]) {
    assert.throws(() => api.normalizePaymentMethod(bad), /cash, bank, or cheque/, String(bad));
  }
});

test('date math is deterministic ISO, rejects impossible dates', () => {
  assert.equal(api.addDays('2026-12-14', 30), '2027-01-13');
  assert.equal(api.addDays('2028-02-28', 1), '2028-02-29'); // leap year
  assert.equal(api.daysBetween('2026-12-14', '2026-12-14'), 0);
  assert.equal(api.daysBetween('2026-12-14', '2026-12-10'), -4);
  assert.throws(() => api.addDays('2026-02-30', 1), /real calendar date/);
  assert.throws(() => api.addDays('14-12-2026', 1), /ISO calendar date/);
  assert.throws(() => api.addDays('', 1), /ISO calendar date/);
});

test('trial end is inclusive; days left signed, null when unrecorded', () => {
  assert.equal(api.trialEndsOn('2026-12-15', 14), '2026-12-28');
  assert.equal(api.trialEndsOn('2026-12-15', 1), '2026-12-15');
  assert.equal(api.trialEndsOn('2026-12-15', 0), '');
  assert.equal(api.trialDaysLeft('2026-12-28', '2026-12-15'), 13);
  assert.equal(api.trialDaysLeft('2026-12-28', '2026-12-28'), 0);
  assert.equal(api.trialDaysLeft('2026-12-28', '2026-12-31'), -3);
  assert.equal(api.trialDaysLeft('', '2026-12-15'), null);
  assert.throws(() => api.trialEndsOn('2026-12-15', -1), /non-negative/);
});

test('subscriptionState: trial/active, grace window, then past_due', () => {
  const trial = { status: 'trial', trial_ends_on: '2026-12-28', current_period_end: '' };
  assert.deepEqual({ ...api.subscriptionState(trial, '2026-12-20') },
    { state: 'trial', access: true, days_left: 8, ends_on: '2026-12-28' });
  assert.equal(api.subscriptionState(trial, '2026-12-28').state, 'trial'); // inclusive
  const grace = api.subscriptionState(trial, '2027-01-04'); // 7 days past, default grace
  assert.equal(grace.state, 'grace'); assert.equal(grace.access, true);
  const late = api.subscriptionState(trial, '2027-01-05');
  assert.equal(late.state, 'past_due'); assert.equal(late.access, false);

  const active = { status: 'active', trial_ends_on: '', current_period_end: '2027-01-14' };
  assert.equal(api.subscriptionState(active, '2027-01-14').state, 'active');
  assert.equal(api.subscriptionState(active, '2027-01-15', 0).state, 'past_due'); // no grace
  assert.equal(api.subscriptionState(active, '2027-01-21', 7).state, 'grace');
  assert.equal(api.subscriptionState(active, '2027-01-22', 7).state, 'past_due');
});

test('subscriptionState: manual overrides win, open-ended, stored past_due', () => {
  const paid = { trial_ends_on: '', current_period_end: '2027-12-31' };
  assert.equal(api.subscriptionState({ status: 'suspended', ...paid }, '2026-12-15').access, false);
  assert.equal(api.subscriptionState({ status: 'cancelled', ...paid }, '2026-12-15').state, 'cancelled');
  const open = api.subscriptionState(
    { status: 'active', trial_ends_on: '', current_period_end: '' }, '2026-12-15');
  assert.deepEqual({ ...open }, { state: 'active', access: true, days_left: null, ends_on: '' });
  // Stored past_due but period still covers today: grace, access kept.
  assert.equal(api.subscriptionState({ status: 'past_due', ...paid }, '2026-12-15').state, 'grace');
  assert.equal(api.subscriptionState(
    { status: 'past_due', trial_ends_on: '', current_period_end: '' }, '2026-12-15').access, false);
  assert.throws(() => api.subscriptionState({ status: 'free' }, '2026-12-15'), /status must be/);
  assert.throws(() => api.subscriptionState({ status: 'trial' }, 'not-a-date'), /ISO/);
  assert.throws(() => api.subscriptionState({ status: 'trial' }, '2026-12-15', -1), /graceDays/);
});

test('seat limits: 0 is unlimited, at/over limit reported exactly', () => {
  const plan = { seat_limit: 5 };
  assert.deepEqual({ ...api.seatLimitCheck(3, plan) },
    { seats_used: 3, seat_limit: 5, unlimited: false, remaining: 2, at_limit: false, over_limit: false });
  assert.equal(api.seatLimitCheck(5, plan).at_limit, true);
  assert.equal(api.seatLimitCheck(5, plan).remaining, 0);
  assert.equal(api.seatLimitCheck(7, plan).over_limit, true); // downgrade case
  const unlimited = api.seatLimitCheck(500, { seat_limit: 0 });
  assert.equal(unlimited.unlimited, true); assert.equal(unlimited.remaining, null);
  assert.equal(api.canAddSeat(4, plan), true);
  assert.equal(api.canAddSeat(5, plan), false);
  assert.equal(api.canAddSeat(3, plan, 2), true);
  assert.equal(api.canAddSeat(3, plan, 3), false);
  assert.equal(api.canAddSeat(9999, { seat_limit: 0 }), true);
  assert.throws(() => api.canAddSeat(-1, plan), /seatsUsed/);
  assert.throws(() => api.seatLimitCheck(1, { seat_limit: -2 }), /seat_limit/);
  assert.throws(() => api.canAddSeat(1, plan, 0), /adding/);
});

test('feature gate is strict boolean; edition gate needs matching/both plan', () => {
  const chamber = { features: { legal: true, cause_list: true, invoices: false } };
  assert.equal(api.planFeatureGate(chamber, 'cause_list'), true);
  assert.equal(api.planFeatureGate(chamber, 'invoices'), false);
  assert.equal(api.planFeatureGate(chamber, 'inventory'), false);
  assert.equal(api.planFeatureGate({ features: { legal: 'yes' } }, 'legal'), false);
  assert.equal(api.planFeatureGate({}, 'legal'), false);
  assert.throws(() => api.planFeatureGate(chamber, ' '), /Feature key/);

  assert.equal(api.editionAllows('chamber', 'chamber'), true);
  assert.equal(api.editionAllows('chamber', 'trading'), false);
  assert.equal(api.editionAllows('chamber', 'both'), false); // both workspace needs both plan
  assert.equal(api.editionAllows('both', 'chamber'), true);
  assert.equal(api.editionAllows('both', 'both'), true);
  assert.throws(() => api.editionAllows('enterprise', 'chamber'), /chamber, trading, or both/);
});

test('manual activation: reference required for bank/cheque, amount checked', () => {
  const ok = api.validateManualActivation(
    { method: 'cheque', reference: ' CHQ-123 ', amount: '15000.00', plan_code: 'chamber_starter', period_start: '2026-12-15' });
  assert.equal(ok.ok, true); assert.equal(ok.reference, 'CHQ-123'); assert.equal(ok.errors.length, 0);
  assert.equal(api.validateManualActivation(
    { method: 'cash', reference: '', amount: '5000', plan_code: 'trading_starter', period_start: '' }).ok, true);

  const noRef = api.validateManualActivation(
    { method: 'bank', reference: '  ', amount: '5000', plan_code: 'both_starter', period_start: '' });
  assert.equal(noRef.ok, false);
  assert.ok(noRef.errors.some(e => /Bank reference is required/.test(e)));
  const noChequeNo = api.validateManualActivation(
    { method: 'cheque', reference: '', amount: '5000', plan_code: 'both_starter', period_start: '' });
  assert.ok(noChequeNo.errors.some(e => /Cheque number is required/.test(e)));

  for (const amount of ['0', '-5', '10.999', 'abc', '']) {
    const r = api.validateManualActivation(
      { method: 'cash', reference: '', amount, plan_code: 'chamber_starter', period_start: '' });
    assert.equal(r.ok, false, amount);
    assert.ok(r.errors.some(e => /Amount must be/.test(e)), amount);
  }
  const wire = api.validateManualActivation(
    { method: 'wire', reference: 'X1', amount: '5000', plan_code: 'chamber_starter', period_start: '' });
  assert.equal(wire.ok, false);
  assert.ok(wire.errors.some(e => /cash, bank, or cheque/.test(e)));
  const noPlan = api.validateManualActivation(
    { method: 'cash', reference: '', amount: '5000', plan_code: '', period_start: '2026-13-01' });
  assert.equal(noPlan.errors.length, 2); // plan + bad date reported together
});

test('renewal period stacks before expiry, restarts after, clamps month-end', () => {
  assert.deepEqual({ ...api.computeRenewalPeriod('', 'monthly', '2026-12-15') },
    { period_start: '2026-12-15', period_end: '2027-01-14' });
  assert.deepEqual({ ...api.computeRenewalPeriod('2027-01-14', 'monthly', '2026-12-20') },
    { period_start: '2027-01-15', period_end: '2027-02-14' }); // stacked, no days lost
  assert.deepEqual({ ...api.computeRenewalPeriod('2026-11-30', 'monthly', '2026-12-15') },
    { period_start: '2026-12-15', period_end: '2027-01-14' }); // expired: restart today
  assert.deepEqual({ ...api.computeRenewalPeriod('', 'yearly', '2026-12-15') },
    { period_start: '2026-12-15', period_end: '2027-12-14' });
  assert.equal(api.computeRenewalPeriod('', 'monthly', '2028-01-31').period_end, '2028-02-28');
  assert.equal(api.computeRenewalPeriod('', 'yearly', '2028-02-29').period_end, '2029-02-27');
  assert.throws(() => api.computeRenewalPeriod('', 'weekly', '2026-12-15'), /monthly or yearly/);
});

test('migration 038 is draft, additive, RLS-forced, manual methods only', () => {
  assert.match(migration, /^-- DRAFT ONLY — do not include in a production migration run until reviewed\./);
  assert.match(migration, /BEGIN;[\s\S]*COMMIT;\s*$/);
  for (const table of ['subscription_plans', 'tenant_subscriptions', 'subscription_payments']) {
    assert.match(migration, new RegExp('CREATE TABLE mindcrm\\.' + table), table);
    assert.match(migration, new RegExp('ALTER TABLE mindcrm\\.' + table + ' FORCE ROW LEVEL SECURITY'), table);
    assert.match(migration, new RegExp('REVOKE ALL ON mindcrm\\.' + table + ' FROM PUBLIC'), table);
  }
  // Tenant tables scoped exactly like the house pattern; plan catalog read-only.
  assert.equal((migration.match(/CREATE POLICY tenant_scope/g) || []).length, 2);
  assert.match(migration, /USING \(tenant_id = mindcrm\.current_tenant\(\)\)\s*\n\s*WITH CHECK \(tenant_id = mindcrm\.current_tenant\(\)\)/);
  assert.match(migration, /GRANT SELECT ON mindcrm\.subscription_plans TO mindcrm_runtime/);
  assert.match(migration, /GRANT SELECT, INSERT, UPDATE ON mindcrm\.tenant_subscriptions TO mindcrm_runtime/);
  assert.match(migration, /GRANT SELECT, INSERT ON mindcrm\.subscription_payments TO mindcrm_runtime/);
  assert.doesNotMatch(migration, /GRANT[^;]*DELETE/);
  // Cash/bank/cheque only, reference required for bank/cheque, in both tables.
  assert.equal((migration.match(/IN \('cash','bank','cheque'\)/g) || []).length, 2);
  assert.doesNotMatch(migration, /'wire'|'bkash'|'bKash'|'card'/);
  assert.match(migration, /method = 'cash' OR length\(btrim\(coalesce\(reference, ''\)\)\) > 0/);
  // Statuses, editions, billing periods, one live subscription per tenant.
  assert.match(migration, /status IN \('trial','active','past_due','suspended','cancelled'\)/);
  assert.match(migration, /edition IN \('chamber','trading','both'\)/);
  assert.match(migration, /billing_period IN \('monthly','yearly'\)/);
  assert.match(migration, /CREATE UNIQUE INDEX tenant_subscriptions_one_live/);
  // Composite FKs against verified (tenant_id,id) PKs.
  for (const fk of ['tenant_subscriptions', 'documents', 'members']) {
    assert.match(migration, new RegExp(
      'FOREIGN KEY \\(tenant_id, \\w+\\)\\s*\\n?\\s*REFERENCES mindcrm\\.' + fk + '\\(tenant_id, id\\)'), fk);
  }
  assert.match(migration, /plan_code text NOT NULL REFERENCES mindcrm\.subscription_plans\(code\)/);
  // Seed: 3 starter plans, price 0 = TBD, no invented market prices.
  for (const code of ['chamber_starter', 'trading_starter', 'both_starter']) {
    assert.ok(migration.includes("'" + code + "'"), code);
  }
  assert.match(migration, /price_amount 0 = TBD by owner/);
  assert.doesNotMatch(migration, /price_amount numeric\(18,2\) NOT NULL DEFAULT [1-9]/);
  // Does not touch the existing operator contract table or edition draft.
  assert.doesNotMatch(migration, /ALTER TABLE mindcrm\.platform_subscriptions/);
  assert.doesNotMatch(migration, /workspace_editions/);
});
