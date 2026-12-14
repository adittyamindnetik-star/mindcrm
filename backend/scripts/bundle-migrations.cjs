// Usage from backend: node scripts/bundle-migrations.cjs > mindcrm-fresh.sql
// No credentials or fixture records. The generated SQL is for a fresh database
// and a trusted SQL editor/operator only. Each existing migration owns its transaction.
const fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../db');
const EXCLUDE=new Set(['036_edition.sql','038_subscription.sql','039_legal_query_indexes.sql']); // drafts: unwired / undecided / CONCURRENTLY
const all=fs.readdirSync(dir).filter(n=>/^\d{3}_.+\.sql$/.test(n)).sort();
const names=all.filter(n=>!EXCLUDE.has(n));
const nums=names.map(n=>Number(n.slice(0,3)));
if(names.length<1||nums.some((n,i)=>i>0&&n<=nums[i-1]))throw Error('Review migration list before bundling');
const guard="DO $$ BEGIN IF current_setting('server_version_num')::int<150000 THEN RAISE EXCEPTION 'PostgreSQL 15+ required'; END IF; IF EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='mindcrm') THEN RAISE EXCEPTION 'Existing mindcrm schema; refuse fresh install'; END IF; IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='mindcrm_runtime' AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcreatedb AND NOT rolcreaterole) THEN RAISE EXCEPTION 'Create restricted runtime role first'; END IF; END $$;";
const parts=names.map(n=>{const s=fs.readFileSync(path.join(dir,n),'utf8');if(/^\s*\\/m.test(s))throw Error('psql-only directive in '+n);return '-- '+n+'\n'+s});
const header=['-- MindCRM Legal fresh install: migrations '+names[0].slice(0,3)+'-'+names[names.length-1].slice(0,3)+' (excluded drafts: '+[...EXCLUDE].join(', ')+')',
'-- Fresh schema only. Never run on an existing workspace.',
'-- BEFORE running, create the runtime role (choose a strong password):',
"--   CREATE ROLE mindcrm_runtime LOGIN PASSWORD '<strong-password>' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;",
'-- The API refuses to start unless it connects as mindcrm_runtime.',''].join('\n');
process.stdout.write(header+guard+'\n'+parts.join('\n\n')+'\n');
