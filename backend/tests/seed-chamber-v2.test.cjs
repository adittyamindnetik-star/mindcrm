'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {buildV2,PAYMENT_METHODS}=require('../scripts/seed-chamber-v2.cjs');

test('v2 seed is deterministic for the same seed and date',()=>assert.deepEqual(buildV2({seed:'fixture',asOf:'2027-01-04'}),buildV2({seed:'fixture',asOf:'2027-01-04'})));
test('default pack has requested client/case variety and derived health counts',()=>{const d=buildV2();assert.equal(d.clients.length,30);assert.equal(d.cases.length,80);assert.ok(d.retainers.length);assert.ok(d.invoices.length);assert.ok(d.deadlines.length);assert.ok(d.checklist.some(x=>x.status==='missing'));assert.ok(d.checklist.some(x=>x.status==='received'));assert.deepEqual(d.health.caseStatusCounts.running,d.cases.filter(x=>x.status==='running').length);assert.equal(d.meta.fictional,true);});
test('all payment fixtures use the permitted methods and amounts are string decimals',()=>{const d=buildV2();assert.ok(d.payments.length);for(const p of d.payments)assert.ok(PAYMENT_METHODS.includes(p.method));for(const inv of d.invoices){assert.match(inv.total,/^\d+$/);assert.match(inv.balance,/^\d+$/);}});
test('seed validation bounds the generated dataset',()=>{assert.throws(()=>buildV2({clients:0}),/bounded integers/);assert.throws(()=>buildV2({clients:5,cases:4}),/cases must be/);assert.throws(()=>buildV2({asOf:'2027-02-31'}),/valid YYYY-MM-DD/);});
