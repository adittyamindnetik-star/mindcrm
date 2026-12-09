// Usage from backend: node scripts/bundle-migrations.cjs > mindcrm-fresh.sql
// No credentials or fixture records. The generated SQL is for a fresh database
// and a trusted SQL editor/operator only. Each existing migration owns its transaction.
const fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../db');
const names=fs.readdirSync(dir).filter(n=>/^\d{3}_.+\.sql$/.test(n)).sort();
if(names.length!==30||names.some((n,i)=>Number(n.slice(0,3))!==i+1))throw Error('Review migration list before bundling');
const guard="DO $$ BEGIN IF current_setting('server_version_num')::int<150000 THEN RAISE EXCEPTION 'PostgreSQL 15+ required'; END IF; IF EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='mindcrm') THEN RAISE EXCEPTION 'Existing mindcrm schema; refuse fresh install'; END IF; IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='mindcrm_runtime' AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcreatedb AND NOT rolcreaterole) THEN RAISE EXCEPTION 'Create restricted runtime role first'; END IF; END $$;";
const parts=names.map(n=>{const s=fs.readFileSync(path.join(dir,n),'utf8');if(/^\s*\\/m.test(s))throw Error('psql-only directive in '+n);return '-- '+n+'\n'+s});
process.stdout.write('-- Fresh schema only. Never run on an existing workspace.\n'+guard+'\n'+parts.join('\n\n')+'\n');
