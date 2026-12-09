const test=require('node:test'),assert=require('node:assert/strict'),{Pool}=require('pg'),{randomUUID}=require('node:crypto');
const {assertPlatformRole,overview,changePlan}=require('../dist/platform');
test('separate platform role can manage contracts but cannot read tenant customer content',{skip:!process.env.TEST_PLATFORM_DATABASE_URL,timeout:20000},async()=>{
 const platform=new Pool({connectionString:process.env.TEST_PLATFORM_DATABASE_URL}),owner=new Pool({connectionString:process.env.TEST_ADMIN_DATABASE_URL}),runtime=new Pool({connectionString:process.env.TEST_RUNTIME_DATABASE_URL});let c;
 try{await assertPlatformRole(platform);await assert.rejects(assertPlatformRole(runtime));
 const t=(await owner.query("INSERT INTO mindcrm.tenants(slug,legal_name) VALUES($1,'Platform fixture') RETURNING id",['platform-'+randomUUID()])).rows[0].id;
 await assert.rejects(platform.query('SELECT legal_name FROM mindcrm.parties'),{code:'42501'});
 await assert.rejects(platform.query('SELECT title FROM mindcrm.documents'),{code:'42501'});
 await assert.rejects(platform.query('SELECT display_name FROM mindcrm.members'),{code:'42501'});
 await assert.rejects(runtime.query('SELECT * FROM mindcrm.platform_events'),{code:'42501'});
 c=await platform.connect();await c.query('BEGIN');assert.ok((await overview(c)).tenants.some(x=>x.id===t));
 const v={version:0,plan:'professional',state:'active',period_start:'2026-01-01',period_end:null,reference:'TEST-CONTRACT',confirm:true};
 const r=await changePlan(c,'test-operator',t,v);assert.equal(r.plan,'professional');await c.query('COMMIT');
 assert.equal((await owner.query('SELECT plan FROM mindcrm.workspace_settings WHERE tenant_id=$1',[t])).rows[0].plan,'professional');
 assert.equal((await owner.query('SELECT count(*)::int n FROM mindcrm.platform_events WHERE tenant_id=$1',[t])).rows[0].n,1);
 await c.query('BEGIN');await assert.rejects(changePlan(c,'test-operator',t,v),e=>e.getStatus()===409);await c.query('ROLLBACK');
 }finally{if(c)c.release();await Promise.all([platform.end(),owner.end(),runtime.end()]);}
});
