// Tells Bing (and the other IndexNow engines: Yandex, Seznam, Naver...) about new pages, so they are crawled in days, not weeks.
// Run by .github/workflows/indexnow.yml after each deploy of main. It:
//   1. waits until the live site serves the sw.js VERSION of this checkout (the deploy has finished),
//   2. reads the live sitemap.xml and compares it with the list saved by the last run (PREV file),
//   3. sends the new addresses to IndexNow and writes the full list to OUT for the next run.
// With no PREV list (first run, or the saved list expired) it only saves the list, unless ALL=1, which sends every address.
// The key is the file /<KEY>.txt in the site root; IndexNow fetches it to check the request comes from the site owner.
// Env: PREV, OUT (paths), ALL=1, SITE (default https://paintersdesk.com), ENDPOINT (default https://api.indexnow.org/indexnow),
//      WAIT_MIN (minutes to wait for the deploy, default 20), DRY=1 (print, don't send).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const KEY = '8abfb52d9694848e51838673ef203536';
const SITE = process.env.SITE || 'https://paintersdesk.com';
const ENDPOINT = process.env.ENDPOINT || 'https://api.indexnow.org/indexnow';
const BATCH = 10000; // IndexNow's limit per request
const sleep = ms => new Promise(r => setTimeout(r, ms));
const get = async path => {
  const r = await fetch(SITE + path + (path.includes('?') ? '&' : '?') + 'indexnow=' + Date.now(), { headers: { 'user-agent': 'PaintersDesk-IndexNow/1.0' } });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.text();
};

// 1. Wait for the deploy.
const want = readFileSync(new URL('../sw.js', import.meta.url), 'utf8').match(/VERSION='([^']+)'/)[1];
const until = Date.now() + (+process.env.WAIT_MIN || 20) * 60e3;
for (;;) {
  const live = (await get('/sw.js').catch(() => '')).match(/VERSION='([^']+)'/)?.[1];
  if (live === want) break;
  if (Date.now() > until) throw new Error(`Live site still on ${live || 'unknown'}, expected ${want}: deploy not finished, nothing sent`);
  console.log(`Live site on ${live || 'unknown'}, waiting for ${want}...`);
  await sleep(30e3);
}
if ((await get(`/${KEY}.txt`)).trim() !== KEY) throw new Error('Key file does not hold the key');

// 2. Compare the sitemap with the last run's list.
const urls = [...new Set([...(await get('/sitemap.xml')).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replace(/&amp;/g, '&')).filter(u => u.startsWith(SITE + '/')))];
if (urls.length < 100) throw new Error(`Sitemap has only ${urls.length} addresses, nothing sent`);
const prev = process.env.PREV && existsSync(process.env.PREV) ? new Set(readFileSync(process.env.PREV, 'utf8').split('\n').filter(Boolean)) : null;
const send = process.env.ALL === '1' ? urls : prev ? urls.filter(u => !prev.has(u)) : [];
console.log(`${urls.length} addresses in the sitemap; ${prev ? prev.size + ' last run' : 'no saved list'}; sending ${send.length}.`);
send.slice(0, 20).forEach(u => console.log('  ' + u));
if (send.length > 20) console.log(`  ...and ${send.length - 20} more`);

// 3. Send, then save the list.
const host = new URL(SITE).host;
for (let i = 0; i < send.length; i += BATCH) {
  const body = { host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: send.slice(i, i + BATCH) };
  if (process.env.DRY === '1') { console.log(`Dry run: would send ${body.urlList.length}`); continue; }
  const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) });
  // 200 = received, 202 = received, key check pending. Anything else means the batch was refused.
  if (r.status !== 200 && r.status !== 202) throw new Error(`IndexNow refused the batch: HTTP ${r.status} ${await r.text()}`);
  console.log(`IndexNow: ${body.urlList.length} sent, HTTP ${r.status}`);
}
if (process.env.OUT) writeFileSync(process.env.OUT, urls.join('\n') + '\n');
