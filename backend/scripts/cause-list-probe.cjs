#!/usr/bin/env node
// Standalone probe for the Supreme Court cause-list ingest.
// Fetches ONE Appellate Division page and ONE High Court Division page from
// the official supremecourt.gov.bd, parses them, prints counts + first rows.
// Polite by design: sequential requests with a delay, identifying
// user-agent, HTML cached under /tmp (use --force to re-fetch).
//
// Usage: node scripts/cause-list-probe.cjs [--date YYYY-MM-DD]
//          [--ad-court 1] [--hcd-court 16] [--force]
// Default date: today in Asia/Dhaka. Sitting days are Sun-Thu outside
// vacation; pick a past sitting day if today has no list yet.
//
// NOTE: parsing logic mirrors backend/src/cause-list.ts (kept dependency-
// free so the probe runs without a build). Keep the two in sync.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const UA = 'MindCRM-Legal-Research/0.1 (cause-list MVP probe; contact: mindnetik)';
const CACHE_DIR = '/tmp/mindcrm-cause-list-cache';

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
function todayDhaka() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
}
const date = arg('date', todayDhaka());
const force = process.argv.includes('--force');
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error(`Bad --date ${date}, expected YYYY-MM-DD`);
  process.exit(2);
}
const [y, m, d] = date.split('-');
const dateParam = encodeURIComponent(`${d}/${m}/${y}`);

const PAGES = [
  { division: 'appellate', courtId: Number(arg('ad-court', '1')),
    url: `https://www.supremecourt.gov.bd/web/cause_list_print_app.php?div_id=1&court_id=${arg('ad-court', '1')}&date1=${dateParam}&result=1` },
  { division: 'high_court', courtId: Number(arg('hcd-court', '16')),
    url: `https://supremecourt.gov.bd/cl/cause_list.php?court_id=${arg('hcd-court', '16')}&date1=${dateParam}` },
];

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (w, n) => ENTITIES[n.toLowerCase()] ?? w)
    .replace(/\s+/g, ' ')
    .trim();
}

function parse(html, division) {
  const entries = [];
  let courtLabel = null, benchLabel = null, heading = null;
  for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)]
      .map((c) => htmlToText(c[1]));
    const nonEmpty = cells.filter(Boolean);
    if (!nonEmpty.length) continue;
    const isData = cells.length >= 3 && /^\d+$/.test(cells[0]) && cells[1].length > 0;
    if (!isData) {
      const text = nonEmpty.join(' ');
      if (/bench\s*:/i.test(text)) benchLabel = text;
      else if (/court no\.?/i.test(text) && text.length < 80 && !courtLabel) courtLabel = text;
      else if (nonEmpty.length === 1 && text.length >= 3 && text.length < 160 &&
        !/cause list for|supreme court of bangladesh|sl\.?\s*nos?|case nos?|name of the parties/i.test(text)) {
        heading = text;
      }
      continue;
    }
    const ref = /^\s*([A-Za-z][A-Za-z. ]*?)\s+(?:No\.?\s*)?(\d+)\s*(?:\(([^)]+)\))?\s*(?:\/|of)\s*(\d{2,4})\b/.exec(cells[1]);
    entries.push({
      serial: Number(cells[0]), courtLabel, benchLabel, heading,
      caseCell: cells[1],
      caseType: ref && !/^(in re|no number|tender)\b/i.test(ref[1]) ? ref[1].trim() : null,
      caseNo: ref && !/^(in re|no number|tender)\b/i.test(ref[1]) ? Number(ref[2]) : null,
      parties: cells[2] || null,
      result: (division === 'appellate' ? cells[4] : cells[3]) || null,
    });
  }
  return entries;
}

async function getPage(page) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const cacheFile = path.join(CACHE_DIR, `${page.division}-${page.courtId}-${date}.html`);
  if (!force && fs.existsSync(cacheFile)) {
    return { html: fs.readFileSync(cacheFile, 'utf8'), fromCache: true, status: 'cache' };
  }
  const res = await fetch(page.url, {
    headers: { 'user-agent': UA, accept: 'text/html' },
    signal: AbortSignal.timeout(30000),
  });
  const html = await res.text();
  if (res.ok) fs.writeFileSync(cacheFile, html);
  return { html, fromCache: false, status: res.status };
}

(async () => {
  console.log(`Cause-list probe for ${date} (cache: ${CACHE_DIR}${force ? ', --force' : ''})`);
  for (const [i, page] of PAGES.entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, 1500)); // be polite
    const t0 = Date.now();
    try {
      const { html, fromCache, status } = await getPage(page);
      const entries = parse(html, page.division);
      const withRef = entries.filter((e) => e.caseNo !== null);
      const types = {};
      for (const e of withRef) types[e.caseType] = (types[e.caseType] || 0) + 1;
      const headings = [...new Set(entries.map((e) => e.heading).filter(Boolean))];
      console.log(`\n== ${page.division} court_id=${page.courtId} ==`);
      console.log(`URL: ${page.url}`);
      console.log(`HTTP ${status}${fromCache ? ' (cached)' : ''}, ${html.length} bytes, ` +
        `sha256 ${crypto.createHash('sha256').update(html).digest('hex').slice(0, 12)}…, ${Date.now() - t0}ms`);
      console.log(`Entries parsed: ${entries.length} (with case number: ${withRef.length}, ` +
        `no-number/In re: ${entries.length - withRef.length})`);
      console.log(`Court: ${entries[0]?.courtLabel ?? '(none)'} | Bench: ${entries[0]?.benchLabel ?? '(none)'}`);
      console.log(`Headings (${headings.length}): ${headings.slice(0, 8).join(' | ')}`);
      console.log(`Case types: ${Object.entries(types).sort((a, b) => b[1] - a[1])
        .map(([t, n]) => `${t}=${n}`).join(', ') || '(none)'}`);
      console.log('First rows:');
      for (const e of entries.slice(0, 5)) {
        console.log(`  #${e.serial} [${e.heading ?? '-'}] ${e.caseCell.slice(0, 70)}` +
          ` :: ${(e.parties || '').slice(0, 60)}${e.result ? ` :: ${e.result.slice(0, 40)}` : ''}`);
      }
    } catch (err) {
      console.log(`\n== ${page.division} court_id=${page.courtId} ==`);
      console.log(`FAILED: ${err.message}`);
      process.exitCode = 1;
    }
  }
})();
