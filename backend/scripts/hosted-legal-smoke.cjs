#!/usr/bin/env node
'use strict';
// Read-only hosted smoke checks. No response bodies or credentials are printed.
function validateOptions(env) {
  let url;
  try { url = new URL(env.BASE_URL); } catch { throw new Error('Set a valid BASE_URL origin'); }
  const local = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
      url.username || url.password || url.search || url.hash || url.pathname !== '/')
    throw new Error('BASE_URL must be an HTTPS origin or local HTTP origin');
  const token = env.SMOKE_API_TOKEN || '';
  const workspace = env.SMOKE_WORKSPACE_ID || '';
  if (!!token !== !!workspace) throw new Error('Set both smoke credentials or neither');
  if (token && (!/^[A-Za-z0-9._~-]+$/.test(token) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(workspace)))
    throw new Error('Invalid smoke credential format');
  return { origin: url.origin, token, workspace };
}
async function runSmoke(env, fetchImpl = globalThis.fetch) {
  const { origin, token, workspace } = validateOptions(env);
  const results = [];
  async function check(label, path, headers, validate) {
    const started = Date.now();
    try {
      const response = await fetchImpl(origin + path, {
        method: 'GET', headers, redirect: 'error', signal: AbortSignal.timeout(60000)
      });
      if (!validate(response.status, response)) throw new Error('status');
      if (response.status === 200) {
        const body = await response.json();
        if (!validate(200, response, body)) throw new Error('shape');
      }
      results.push({ check: label, pass: true, ms: Date.now() - started });
    } catch {
      results.push({ check: label, pass: false, ms: Date.now() - started });
    }
  }
  const health = (s, r, b) => s === 200 && (b === undefined || b?.status === 'ok');
  const config = (s, r, b) => s === 200 && (b === undefined ||
    (typeof b?.supabaseUrl === 'string' && b.supabaseUrl.length > 0 && typeof b?.anonKey === 'string' && b.anonKey.length > 0));
  const array = (s, r, b) => s === 200 && (b === undefined || Array.isArray(b));
  const diary = (s, r, b) => s === 200 && (b === undefined || Array.isArray(b.entries));
  const denied = s => s === 401 || s === 403;
  await check('health', '/v1/health', {}, health);
  await check('config', '/v1/config', {}, config);
  await check('legal unauthenticated denial', '/v1/legal/board?limit=1', {}, denied);
  if (token) {
    const headers = { Authorization: 'Bearer ' + token, 'x-workspace': workspace };
    await check('legal today', '/v1/legal/today', headers,
      (s, r, b) => s === 200 && (b === undefined || typeof b.date === 'string'));
    await check('legal board', '/v1/legal/board?limit=1&offset=0', headers, array);
    await check('legal diary', '/v1/legal/diary?view=day', headers, diary);
  } else {
    results.push({ check: 'authenticated legal checks', skipped: true });
  }
  return results;
}
if (require.main === module) {
  runSmoke(process.env).then(results => {
    for (const r of results) process.stdout.write(JSON.stringify(r) + '\n');
    if (results.some(r => r.pass === false) ||
        (process.env.SMOKE_REQUIRE_AUTH === 'true' && results.some(r => r.skipped))) process.exitCode = 1;
  }).catch(() => {
    process.stderr.write('Invalid smoke configuration. See hosted smoke specification.\n');
    process.exitCode = 2;
  });
}
module.exports = { validateOptions, runSmoke };
