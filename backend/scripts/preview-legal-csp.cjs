#!/usr/bin/env node
'use strict';
// Preview only. Never edits the input HTML.
const fs = require('node:fs');
const path = require('node:path');

function extract(html) {
  const scripts = [];
  const pattern = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  const preview = html.replace(pattern, (tag, attrs, body) => {
    if (/(?:^|\s)src\s*=/i.test(attrs)) return tag;
    const type = attrs.match(/(?:^|\s)type\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))/i);
    const kind = (type && (type[1] ?? type[2] ?? type[3]) || '').toLowerCase();
    if (kind === 'application/json' || kind === 'application/ld+json') return tag;
    if (kind && kind !== 'text/javascript' && kind !== 'application/javascript')
      throw new Error('Unsupported inline script type; review manually');
    const remaining = attrs.replace(/(?:^|\s)type\s*=\s*(?:"[^"]*"|'[^']*'|[^\s]+)/i, '').trim();
    if (remaining) throw new Error('Unsupported inline script attributes; review manually');
    const name = 'legal-inline-' + String(scripts.length + 1).padStart(2, '0') + '.js';
    scripts.push({ name, body });
    return '<script' + attrs + ' src="' + name + '"></script>';
  });
  return { html: preview, scripts };
}

function main(args) {
  let input = path.resolve(__dirname, '../trial/legal.html');
  let out;
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if ((flag !== '--input' && flag !== '--out') || !args[i + 1] || args[i + 1].startsWith('--'))
      throw new Error('Usage: node preview-legal-csp.cjs [--input file] [--out new-directory]');
    const value = path.resolve(args[++i]);
    if (flag === '--input') input = value;
    else out = value;
  }
  const result = extract(fs.readFileSync(input, 'utf8'));
  if (out) {
    // Refuse existing directories, including the source directory.
    fs.mkdirSync(out);
    for (const script of result.scripts)
      fs.writeFileSync(path.join(out, script.name), script.body, { flag: 'wx' });
    fs.writeFileSync(path.join(out, 'legal-preview.html'), result.html, { flag: 'wx' });
  }
  process.stdout.write(JSON.stringify({ mode: out ? 'preview' : 'inspect', scripts: result.scripts.map(s => s.name) }) + '\n');
}
if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (error) { process.stderr.write(String(error.message) + '\n'); process.exitCode = 1; }
}
module.exports = { extract };
