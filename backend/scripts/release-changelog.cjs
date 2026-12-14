#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const GROUPS = Object.freeze([
  ['Features', /^(feat|feature)(\([^)]*\))?!?:\s*/i],
  ['Fixes', /^(fix|bugfix)(\([^)]*\))?!?:\s*/i],
  ['Security', /^(security|sec)(\([^)]*\))?!?:\s*/i],
  ['Performance', /^(perf|performance)(\([^)]*\))?!?:\s*/i],
  ['Documentation', /^(docs|doc)(\([^)]*\))?!?:\s*/i],
  ['Build and operations', /^(build|ci|deploy|ops|chore)(\([^)]*\))?!?:\s*/i],
  ['Tests', /^(test|tests)(\([^)]*\))?!?:\s*/i],
  ['Refactoring', /^(refactor|style)(\([^)]*\))?!?:\s*/i],
]);

function categorize(subject) {
  const line = String(subject || '').trim();
  for (const [group, pattern] of GROUPS) if (pattern.test(line)) return group;
  return 'Other';
}
function cleanSubject(subject) {
  return String(subject || '').replace(/\s+/g, ' ').trim().replace(/[<>]/g, ch => ch === '<' ? '&lt;' : '&gt;');
}
function generateChangelog({ from, to = 'HEAD', gitLog } = {}) {
  if (!from || !String(from).trim()) throw new Error('--from is required (use a reviewed tag or commit)');
  if (!to || !String(to).trim()) throw new Error('--to must be a ref');
  const lines = (gitLog || (() => execFileSync('git', ['log', '--no-merges', '--format=%h%x09%s', `${from}..${to}`], { encoding: 'utf8' })))();
  const commits = String(lines).split(/\r?\n/).filter(Boolean).map(line => {
    const tab = line.indexOf('\t');
    if (tab <= 0) return { hash: 'unknown', subject: cleanSubject(line) };
    return { hash: line.slice(0, tab).replace(/[^0-9a-f]/gi, '').slice(0, 12) || 'unknown', subject: cleanSubject(line.slice(tab + 1)) };
  });
  const byGroup = new Map();
  for (const commit of commits) {
    const group = categorize(commit.subject);
    if (!byGroup.has(group)) byGroup.set(group, []);
    byGroup.get(group).push(commit);
  }
  const order = [...GROUPS.map(([name]) => name), 'Other'];
  const body = [`## Changes: ${from}..${to}`, ''];
  for (const group of order) {
    const items = byGroup.get(group);
    if (!items?.length) continue;
    body.push(`### ${group}`, '');
    for (const item of items) body.push('- ' + item.subject + ' (`' + item.hash + '`)');
    body.push('');
  }
  if (!commits.length) body.push('No non-merge commits in this range.', '');
  return body.join('\n');
}
function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!key.startsWith('--')) throw new Error(`Unexpected argument: ${key}`);
    if (key === '--dry-run') { args.dryRun = true; continue; }
    if (key === '--help') { args.help = true; continue; }
    if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`Missing value for ${key}`);
    args[key.slice(2)] = argv[++i];
  }
  return args;
}
function runCli(argv) {
  const args = parseArgs(argv);
  if (args.help) return 'Usage: node release-changelog.cjs --from REF [--to REF] [--out FILE.md] [--dry-run]';
  const content = generateChangelog({ from: args.from, to: args.to || 'HEAD' });
  if (args.out && !args.dryRun) {
    fs.writeFileSync(path.resolve(args.out), content, { flag: 'wx', mode: 0o600 });
    process.stdout.write(`Changelog written (${content.split('\n').length} lines).\n`);
  } else process.stdout.write(content);
  return content;
}
if (require.main === module) {
  try { runCli(process.argv.slice(2)); }
  catch (error) { console.error(`Changelog generation failed: ${error.message}`); process.exitCode = 1; }
}
module.exports = { GROUPS, categorize, cleanSubject, generateChangelog, parseArgs, runCli };
