'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {classifyConsentMessage,updateConsent,isQuietHours,mayNotify}=require('../src/notification-consent.cjs');

test('English and Bangla exact opt-out keywords withdraw consent',()=>{for(const word of ['STOP','Unsubscribe!','বন্ধ','থামুন।','আর নয়'])assert.equal(classifyConsentMessage(word),'opt_out',word);});
test('keyword matching does not treat ordinary sentences as an opt-out command',()=>{assert.equal(classifyConsentMessage('Please stop calling me later'),'other');});
test('opt-in is explicit and an opt-out takes precedence in the state record',()=>{const c=updateConsent(null,'YES',{channel:'sms',at:'2026-12-15T02:00:00Z'});assert.equal(c.state,'granted');const o=updateConsent(c,'বন্ধ',{channel:'sms',at:'2026-12-15T02:01:00Z'});assert.equal(o.state,'withdrawn');});
test('Bangladesh quiet hours handle overnight interval in configured timezone',()=>{assert.equal(isQuietHours('2026-12-14T16:00:00Z'),true);assert.equal(isQuietHours('2026-12-15T04:00:00Z'),false);});
test('no consent and quiet hours both block notification eligibility',()=>{assert.equal(mayNotify({state:'unknown'},'2026-12-15T05:00:00Z').allowed,false);assert.deepEqual(mayNotify({state:'granted'},'2026-12-14T16:00:00Z').reason,'quiet_hours');});
test('invalid channel and quiet-hour input are rejected',()=>{assert.throws(()=>updateConsent(null,'YES',{channel:'push'}),/channel/);assert.throws(()=>isQuietHours(new Date(),{start:'9pm'}),/HH:MM/);});
