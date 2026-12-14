const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const chamber=fs.readFileSync('src/chamber.ts','utf8');
const migration=fs.readFileSync('db/034_chamber_ops.sql','utf8');

function extract(name){
  const match=chamber.match(new RegExp('export function '+name+'\\([\\s\\S]*?\\n\\}'));
  assert.ok(match,name+' exists in src/chamber.ts');
  return match[0].replace('export function','function')
    .replace(/\((\w+):[^,)]+/g,'($1').replace(/,(\w+):[^,)]+/g,',$1');
}
test('phone normalization + send links',()=>{
  const src=[extract('normalizePhone'),extract('waLink'),extract('mailtoLink'),extract('smsLink')]
    .join('\n')+';({normalizePhone,waLink,mailtoLink,smsLink})';
  const f=vm.runInNewContext(src);
  assert.equal(f.normalizePhone('01712-345678'),'8801712345678');
  assert.equal(f.normalizePhone('+880 1712 345678'),'8801712345678');
  assert.match(f.waLink('01712345678','Hearing tomorrow'),/^https:\/\/wa\.me\/8801712345678\?text=Hearing%20tomorrow$/);
  assert.match(f.mailtoLink('a@b.com','Case update','Body text'),/^mailto:a@b\.com\?subject=Case%20update&body=Body%20text$/);
  assert.match(f.smsLink('01712345678','Hi'),/^sms:\+8801712345678\?&body=Hi$/);
});
test('templates render EN and Bangla for every kind',()=>{
  assert.match(chamber,/renderTemplate/);
  for(const kind of ['hearing','payment','document','general','handover'])
    assert.ok(chamber.includes(kind+':{'),'template '+kind);
  assert.match(chamber,/প্রিয়/); // Bangla variants present
  assert.match(chamber,/fee of/);
});
test('migration: checklist, outbox, next action, board view, RLS',()=>{
  assert.match(migration,/ALTER TABLE mindcrm\.legal_cases[\s\S]*next_action text/);
  assert.match(migration,/next_action_due date/);
  for(const table of ['legal_document_checklist','legal_notifications'])
    assert.match(migration,new RegExp('CREATE TABLE mindcrm\\.'+table));
  assert.match(migration,/channel text NOT NULL CHECK\(channel IN \('whatsapp','email','sms'\)\)/);
  assert.match(migration,/status text NOT NULL DEFAULT 'queued' CHECK\(status IN \('draft','queued','sent','failed'\)\)/);
  assert.match(migration,/CREATE VIEW mindcrm\.legal_case_board WITH \(security_invoker=true\)/);
  assert.match(migration,/file_place/);assert.match(migration,/docs_missing/);
  assert.match(migration,/FORCE ROW LEVEL SECURITY/);
  assert.match(migration,/GRANT SELECT,INSERT,UPDATE ON mindcrm\.%I TO mindcrm_runtime/);
});
test('one view, reminders, handover, timeline exported',()=>{
  for(const fn of ['caseBoard','clientBoard','setNextAction','listChecklist','seedChecklist',
    'addChecklistItem','updateChecklistItem','createNotification','listNotifications',
    'markNotification','remindersDue','queueHearingReminders','handoverCase','caseTimeline','handlerLoad'])
    assert.ok(chamber.includes('export async function '+fn),'missing '+fn);
  assert.match(chamber,/legal\.case\.handover/);
  assert.match(chamber,/legal_case_board/);
  assert.match(chamber,/allow\(c,'legal:fees'\)/); // fee figures stay gated
});
