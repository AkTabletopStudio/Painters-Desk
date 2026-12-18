// Tap sweeper: signs in as the seeded heavy painter (seed-heavy.mjs), opens each route, taps every visible control once
// on a phone-sized screen, and records how long the page stays busy after each tap (long tasks) into a JSON-lines file.
// node tap-sweep.mjs <cpu slowdown, 1 = this computer, 4 = mid-range phone> <out.jsonl> <route> [route...]
// BASE=http://localhost:8787 (default), ONLY=<regex> taps only matching controls, MAXT=80 controls per route.
// Buttons that delete, send, post, share and the like are skipped; confirm()/alert() are stubbed.
import {chromium} from 'playwright';
import fs from 'node:fs';
const B = process.env.BASE || 'http://localhost:8787';
const [rate, outF, ...routes] = [+process.argv[2] || 1, process.argv[3], ...process.argv.slice(4)];
const USER = process.env.PD_USER || 'Big Collector';
const MAXT = +process.env.MAXT || 80;
const SKIP = /delete|remove|sign ?out|log ?out|report|block|unsubscribe|reset|clear|empty|restore|send|post\b|publish|submit|untick|leave|ban\b|mute|install|download|copy link|share|print|upload|take photo|camera|scan/i;
const b = await chromium.launch({args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
const ctx = await b.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 2, isMobile: true, hasTouch: true});
await ctx.addInitScript(() => {
  try { localStorage.setItem('pd-seen', '1'); localStorage.setItem('pd-look', 'ink'); localStorage.setItem('pd-tour', '1'); } catch (e) {}
  window.confirm = () => false; window.alert = () => {}; window.prompt = () => null; window.print = () => {};
  window.__lt = []; window.__ev = [];
  new PerformanceObserver(l => { for (const e of l.getEntries()) __lt.push([e.startTime, e.duration]); }).observe({type: 'longtask', buffered: true});
  new PerformanceObserver(l => { for (const e of l.getEntries()) __ev.push([e.startTime, e.duration, e.name, e.processingEnd - e.processingStart]); }).observe({type: 'event', durationThreshold: 16, buffered: true});
});
const pg = await ctx.newPage();
pg.on('dialog', d => d.dismiss().catch(() => {}));
const errs = []; pg.on('pageerror', e => errs.push(String(e).slice(0, 160)));
const cdp = await ctx.newCDPSession(pg);
await pg.goto(B + '/api/auth/dev?name=' + encodeURIComponent(USER) + '&return=/');
await pg.waitForFunction(() => typeof P !== 'undefined' && P.length > 1000, null, {timeout: 60000});
await cdp.send('Emulation.setCPUThrottlingRate', {rate});
const out = fs.createWriteStream(outF, {flags: 'a'});

// Wait until the main thread has been free of long tasks for `quiet` ms; returns busy time since t0.
async function settle(t0, quiet = 600, max = 30000) {
  return pg.evaluate(([t0, quiet, max]) => new Promise(res => {
    const tick = () => {
      const now = performance.now(); const lt = __lt.filter(x => x[0] + x[1] >= t0);
      const end = lt.length ? Math.max(...lt.map(x => x[0] + x[1])) : t0;
      if (now - end >= quiet || now - t0 > max) return res(Math.round(end - t0));
      setTimeout(tick, 50);
    };
    setTimeout(tick, 50);
  }), [t0, quiet, max]);
}

// Visible, enabled, tappable controls, with a stable key so they can be found again after a re-render.
const enumerate = () => pg.evaluate((skipSrc) => {
  const skip = new RegExp(skipSrc, 'i'); const seen = {}; const res = [];
  const els = document.querySelectorAll('button, a[href], summary, [role=tab], [role=button], label.chip, .ctabs a, input[type=checkbox], input[type=radio], select');
  for (const el of els) {
    const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || el.closest('[hidden]') || el.disabled) continue;
    const dlg = el.closest('dialog'); if (dlg && !dlg.open) continue;
    let txt = (el.getAttribute('aria-label') || el.title || el.textContent || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 50);
    if (skip.test(txt) || skip.test(el.id || '')) continue;
    const href = el.getAttribute && el.getAttribute('href');
    if (href && (/^https?:/.test(href) && !href.startsWith(location.origin) || /^\/api\/|^mailto:|^tel:/.test(href))) continue;
    if (el.closest('#tree')) continue; // per-paint ticks: one sample is enough, handled separately
    const key = el.tagName + '#' + (el.id || '') + '|' + txt; seen[key] = (seen[key] || 0) + 1;
    res.push({key: key + '|' + seen[key], txt, tag: el.tagName, href: href || ''});
  }
  return res;
}, SKIP.source);
const findAndTag = key => pg.evaluate(([key, skipSrc]) => {
  const skip = new RegExp(skipSrc, 'i'); const seen = {};
  document.querySelectorAll('[data-sk]').forEach(e => e.removeAttribute('data-sk'));
  for (const el of document.querySelectorAll('button, a[href], summary, [role=tab], [role=button], label.chip, .ctabs a, input[type=checkbox], input[type=radio], select')) {
    const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || el.closest('[hidden]') || el.disabled) continue;
    const dlg = el.closest('dialog'); if (dlg && !dlg.open) continue;
    let txt = (el.getAttribute('aria-label') || el.title || el.textContent || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 50);
    if (skip.test(txt) || skip.test(el.id || '')) continue;
    if (el.closest('#tree')) continue;
    const k = el.tagName + '#' + (el.id || '') + '|' + txt; seen[k] = (seen[k] || 0) + 1;
    if (k + '|' + seen[k] === key) { el.setAttribute('data-sk', '1'); el.scrollIntoView({block: 'center'}); return true; }
  }
  return false;
}, [key, SKIP.source]);

async function open(route) {
  await pg.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  if (route.startsWith('#')) {
    if (!pg.url().startsWith(B + '/') || /\/(guides|paints)/.test(new URL(pg.url()).pathname)) await pg.goto(B + '/' + route, {waitUntil: 'load'});
    else await pg.evaluate(r => { if (location.hash !== r) location.hash = r; else dispatchEvent(new HashChangeEvent('hashchange')); }, route);
  } else if (pg.url() !== B + route) await pg.goto(B + route, {waitUntil: 'load'});
  const t0 = await pg.evaluate(() => performance.now());
  return settle(t0, 800);
}

for (const route of routes) {
  const loadBusy = await open(route);
  out.write(JSON.stringify({route, action: '(open)', busy: loadBusy}) + '\n');
  const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
  const list = (await enumerate()).filter(c => !only || only.test(c.key)).slice(0, MAXT);
  console.error(route, 'controls', list.length);
  for (const c of list) {
    try {
      await open(route);
      if (!await findAndTag(c.key)) { out.write(JSON.stringify({route, action: c.key, missing: true}) + '\n'); continue; }
      const urlBefore = pg.url();
      const t0 = await pg.evaluate(() => performance.now());
      const nav = pg.waitForNavigation({timeout: 3000}).catch(() => null);
      await pg.locator('[data-sk]').first().tap({timeout: 3000, force: true}).catch(e => pg.evaluate(() => document.querySelector('[data-sk]')?.click()));
      const navd = await nav;
      if (navd && pg.url().split('#')[0] !== urlBefore.split('#')[0]) {
        await pg.waitForLoadState('load').catch(() => {});
        const busy = await settle(0, 800).catch(() => -1);
        out.write(JSON.stringify({route, action: c.key, navigated: pg.url().replace(B, ''), busy}) + '\n');
        continue;
      }
      const busy = await settle(t0);
      const m = await pg.evaluate(t0 => {
        const ev = __ev.filter(x => x[0] >= t0 - 5); const lt = __lt.filter(x => x[0] >= t0 - 5);
        return {inp: Math.round(Math.max(0, ...ev.map(x => x[1]))), longMax: Math.round(Math.max(0, ...lt.map(x => x[1]))), longSum: Math.round(lt.reduce((a, x) => a + x[1], 0)), longN: lt.length, dom: document.getElementsByTagName('*').length, hash: location.hash, dlg: [...document.querySelectorAll('dialog[open]')].map(d => d.id).join(',')};
      }, t0);
      out.write(JSON.stringify({route, action: c.key, busy, ...m}) + '\n');
    } catch (e) {
      out.write(JSON.stringify({route, action: c.key, error: String(e).slice(0, 140)}) + '\n');
    }
  }
}
out.write(JSON.stringify({errs: [...new Set(errs)].slice(0, 20)}) + '\n');
out.end(); await b.close();
