import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const env = process.env;
const cfg = {
  site: env.SITE || 'https://paintersdesk.com',
  endpoint: env.ENDPOINT || 'https://api.indexnow.org/indexnow',
  prev: env.PREV,
  out: env.OUT,
  dry: env.DRY === '1',
  waitMin: +env.WAIT_MIN || 20,
};
// IndexNow fetches keyLocation and checks it holds KEY; do not delete /<KEY>.txt. https://www.indexnow.org/documentation
const KEY = '8abfb52d9694848e51838673ef203536';
// Bing flags big one-off sends as "batch mode" and asks for streaming: a few addresses at a time as they appear.
// So each run sends at most MAX_PER_RUN, in posts of URLS_PER_POST; the rest wait for the next deploy or the daily run.
const URLS_PER_POST = 100;
const MAX_PER_RUN = 500;
const PAUSE_BETWEEN_POSTS_MS = 5e3;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(path) {
  const r = await fetch(`${cfg.site}${path}?indexnow=${Date.now()}`, { headers: { 'user-agent': 'PaintersDesk-IndexNow/1.0' } });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.text();
}

const swVersion = src => +src.match(/VERSION='painters-desk-v(\d+)'/)?.[1] || 0;

async function waitForLiveVersion(want) {
  const until = Date.now() + cfg.waitMin * 60e3;
  for (;;) {
    const live = swVersion(await get('/sw.js').catch(() => ''));
    // A later push can deploy first, so a newer live version also means this commit's pages are out.
    if (live >= want) return;
    if (Date.now() > until) throw new Error(`Live site still on v${live || 'unknown'}, expected v${want} or newer: deploy not finished, nothing sent`);
    console.log(`Live site on v${live || 'unknown'}, waiting for v${want}...`);
    await sleep(30e3);
  }
}

async function readSitemapUrls() {
  const locs = [...(await get('/sitemap.xml')).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replace(/&amp;/g, '&'));
  const urls = [...new Set(locs.filter(u => u.startsWith(cfg.site + '/')))];
  if (urls.length < 100) throw new Error(`Sitemap has only ${urls.length} addresses, nothing sent`);
  return urls;
}

function readPrev() {
  if (!cfg.prev || !existsSync(cfg.prev)) return null;
  return new Set(readFileSync(cfg.prev, 'utf8').split('\n').filter(Boolean));
}

function pickUrlsToSend(urls, prev) {
  if (!prev) return []; // seed run: save the list so the next deploy has something to compare with
  return urls.filter(u => !prev.has(u)).slice(0, MAX_PER_RUN);
}

// Addresses to treat as sent next time: the old list plus what went out now, so anything held back goes in a later run.
function nextList(urls, prev, sent) {
  if (!prev) return urls;
  const done = new Set(sent);
  return urls.filter(u => prev.has(u) || done.has(u));
}

async function submit(urls) {
  for (let i = 0; i < urls.length; i += URLS_PER_POST) {
    if (i) await sleep(PAUSE_BETWEEN_POSTS_MS);
    const body = { host: new URL(cfg.site).host, key: KEY, keyLocation: `${cfg.site}/${KEY}.txt`, urlList: urls.slice(i, i + URLS_PER_POST) };
    if (cfg.dry) { console.log(`Dry run: would send ${body.urlList.length}`); continue; }
    const r = await fetch(cfg.endpoint, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) });
    if (r.status !== 200 && r.status !== 202) throw new Error(`IndexNow refused the batch: HTTP ${r.status} ${await r.text()}`);
    console.log(`IndexNow: ${body.urlList.length} sent, HTTP ${r.status}`);
  }
}

await waitForLiveVersion(swVersion(readFileSync(new URL('../sw.js', import.meta.url), 'utf8')));
if ((await get(`/${KEY}.txt`)).trim() !== KEY) throw new Error('Key file does not hold the key');
const urls = await readSitemapUrls();
const prev = readPrev();
const send = pickUrlsToSend(urls, prev);
const waiting = prev ? urls.filter(u => !prev.has(u)).length - send.length : 0;
console.log(`${urls.length} addresses in the sitemap; ${prev ? prev.size + ' last run' : 'no saved list'}; sending ${send.length}${waiting ? `, ${waiting} held for the next run` : ''}.`);
send.slice(0, 20).forEach(u => console.log('  ' + u));
if (send.length > 20) console.log(`  ...and ${send.length - 20} more`);
await submit(send);
if (cfg.out) writeFileSync(cfg.out, nextList(urls, prev, send).join('\n') + '\n');
