const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const src=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const migration=src('db/042_ui_sync.sql');
const routes=src('src/main.ts');
const tasks=src('src/legal-work-tasks.ts');
const requirements=src('src/client-requirements.ts');
const ui=src('trial/legal.js');
const html=src('trial/legal.html');

test('migration 042 scopes chamber tasks to tenant and keeps soft delete only',()=>{
  assert.match(migration,/CREATE TABLE mindcrm\.legal_work_tasks/);
  assert.match(migration,/FOREIGN KEY \(tenant_id,case_id\)/);
  assert.match(migration,/FOREIGN KEY \(tenant_id,assignee_id\)/);
  assert.match(migration,/ENABLE ROW LEVEL SECURITY/);
  assert.match(migration,/FORCE ROW LEVEL SECURITY/);
  assert.match(migration,/tenant_id=mindcrm\.current_tenant\(\)/);
  assert.match(migration,/GRANT SELECT,INSERT,UPDATE ON mindcrm\.legal_work_tasks TO mindcrm_runtime/);
  assert.doesNotMatch(migration,/GRANT[^;]*DELETE/);
  assert.match(migration,/monthly_salary numeric\(18,2\)/);
});

test('work-task handlers enforce permission, tenant filters, assignee and optimistic version',()=>{
  assert.match(routes,/@Get\('legal\/work-tasks'\)/);
  assert.match(routes,/@Post\('legal\/work-tasks'\)/);
  assert.match(routes,/@Patch\('legal\/work-tasks\/:id'\)/);
  assert.match(routes,/@Delete\('legal\/work-tasks\/:id'\)/);
  assert.match(tasks,/await allow\(c,'legal:read'\)/);
  assert.match(tasks,/await allow\(c,'legal:write'\)/);
  assert.match(tasks,/t\.tenant_id=\$1/);
  assert.match(tasks,/Active assignee required/);
  assert.match(tasks,/old\.version!==v\.version/);
  assert.match(tasks,/deleted_at=now\(\)/);
});

test('client deactivate and HR routes honor API access and fee privacy',()=>{
  assert.match(routes,/@Patch\('legal\/clients\/:id'\)/);
  assert.match(routes,/@Delete\('legal\/clients\/:id'\)/);
  assert.match(routes,/@Get\('legal\/hr\/staff'\)/);
  assert.match(routes,/@Post\('legal\/hr\/attendance'\)/);
  assert.match(routes,/@Post\('legal\/hr\/leave'\)/);
  assert.match(routes,/@Patch\('legal\/hr\/leave\/:id'\)/);
  assert.match(requirements,/if\('monthly_salary' in v\)await allow\(c,'legal:fees'\)/);
  assert.match(requirements,/fees\?'s\.monthly_salary':'NULL::numeric monthly_salary'/);
  assert.match(ui,/API\.fees\?\(k\.fee_agreed/);
  assert.match(ui,/salary:API\.fees\?/);
  assert.match(ui,/const apiCanWrite=\(\)=>!API\.connected\|\|API\.permissions===null/);
});

test('UI step 2 maps local-first entities, preserves empty guard and leaves protected behavior intact',()=>{
  for(const path of ['fetchAll(\'matters\',100)','fetchAll(\'work-tasks\',200)','fetchAll(\'paper-files\',100)','fetchAll(\'documents\',100)','hr/staff','fetchAll(\'hr/attendance','fetchAll(\'hr/leave\',200)'])
    assert.ok(ui.includes(path),path+' read is wired');
  assert.match(ui,/offset\+=limit/);
  for(const fn of ['mapMatter','mapTask','mapPaperFile','mapDocument','refreshFromApi','editClientApi','editCaseApi','deactivateClientApi'])
    assert.match(ui,new RegExp('function '+fn+'|window\\.'+fn+'='),fn+' is present');
  assert.match(ui,/API\.empty=!bRows\.length&&!cRows\.length&&!kRows\.length/);
  assert.match(ui,/mindlegal-local-snapshot/);
  assert.match(ui,/\/v1\/legal\/archive\/case\//);
  assert.match(ui,/\/v1\/legal\/archive\/file\//);
  assert.match(ui,/\/v1\/legal\/hr\/attendance/);
  assert.match(ui,/\/v1\/legal\/hr\/leave/);
  assert.match(html,/legal\.js/);
  assert.match(src('src/main.ts'),/scriptSrc:\["'self'"\]/);
  assert.match(ui,/window\.gatewayPay=function\(clientId,caseId\)/);
  assert.match(ui,/bKash \/ card \/ bank/);
  assert.match(ui,/Reset workspace/);
  assert.match(ui,/const isSuperAdminOwner=function\(\)/);
  assert.match(ui,/resetData=function\(\)\{if\(!isSuperAdminOwner\(\)\)return deny\(\)/);
});
