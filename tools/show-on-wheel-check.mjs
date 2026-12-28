// Show on wheel from an empty My collection (Android tester report, 2026-12-28): the page froze until a reload.
// A painter with paints on the wheel but none owned taps Show on wheel on My collection. The Add to your collection?
// pop-up must be visible and the page must still take taps; Add paints fills the collection; the next Show on wheel
// opens the wheel, where Change paints and Clear all still open their pop-ups.
// Every page also fails if any modal pop-up opens without being visible, since that blocks every tap on the page.
// Runs against a local site (npm run dev with DEV_LOGIN=1 in .dev.vars). Screenshots go to the folder given.
// NODE_PATH=/opt/node-tools/node_modules node tools/show-on-wheel-check.mjs [base url] [screenshot folder]
import {chromium, devices} from 'playwright';
import fs from 'node:fs';
const B = process.argv[2] || 'http://localhost:8787', OUT = process.argv[3] || '/tmp/show-on-wheel-check';
fs.mkdirSync(OUT, {recursive: true});
const b = await chromium.launch({args: ['--no-sandbox']});
const fails = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const errs = [], RUN = Date.now().toString(36);
const tappable = (pg, sel) => pg.click(sel, {timeout: 3000}).then(() => true, () => false);

for (const [opts, tag] of [[devices['Pixel 7'], 'android'], [{viewport: {width: 1280, height: 900}}, 'desktop']]) {
  const ctx = await b.newContext(opts);
  await ctx.addInitScript(() => {
    try { for (const [k, v] of [['pd-seen', '1'], ['pd-look', 'ink'], ['pd-gt', '1'], ['pd-tips-off', '1'], ['pd-start', 'later']]) localStorage.setItem(k, v); } catch (e) {}
    // A modal that isn't drawn still makes the rest of the page inert: record every one.
    window.pdHiddenModals = [];
    const show = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function () {
      show.call(this);
      requestAnimationFrame(() => { const r = this.getBoundingClientRect(); if (this.open && (!r.width || !r.height)) window.pdHiddenModals.push(this.id || this.className); });
    };
  });
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(tag + ': ' + e.message));
  await pg.goto(B + '/api/auth/dev?name=' + encodeURIComponent('Empty ' + tag + ' ' + RUN) + '&return=/');
  await pg.waitForFunction(() => typeof P !== 'undefined' && P.length > 1000, null, {timeout: 60000});
  const onWheel = await pg.evaluate(() => P.filter(p => p.on && !p.mix && p.g !== 'B').length);
  ok(onWheel > 0, `${tag}: new account has ${onWheel} paints on the wheel`);

  await pg.goto(B + '/#/paints');
  await pg.waitForFunction(() => /empty/.test(document.getElementById('pcnt')?.textContent || ''), null, {timeout: 20000});
  await pg.click('#pWheel');
  await pg.waitForTimeout(400);
  const add = await pg.evaluate(() => { const d = document.getElementById('addDlg'), r = d.getBoundingClientRect(); return {open: d.open, w: r.width, h: r.height}; });
  ok(add.open && add.w > 0 && add.h > 0, `${tag}: Show on wheel shows the Add to your collection? pop-up (${Math.round(add.w)}x${Math.round(add.h)})`);
  await pg.screenshot({path: `${OUT}/${tag}-add-popup.png`});
  const live = await tappable(pg, '#addNo') && await tappable(pg, '#pEdit');
  ok(live, `${tag}: the page still takes taps (Cancel, then Edit my collection)`);
  if (!live) { await ctx.close(); continue; }
  await pg.evaluate(() => document.getElementById('colDlg')?.close());

  await pg.click('#pWheel');
  await pg.click('#addDlg button[value="ok"]', {timeout: 3000}).catch(() => {});
  await pg.waitForTimeout(800);
  const cnt = await pg.textContent('#pcnt');
  ok(cnt.includes(`You own ${onWheel} paint`), `${tag}: Add paints fills the collection ("${cnt}")`);

  await pg.click('#pWheel');
  await pg.waitForFunction(() => !document.getElementById('v-wheel').hidden, null, {timeout: 5000}).catch(() => {});
  ok(await pg.evaluate(() => location.hash === '#/' && !document.getElementById('v-wheel').hidden), `${tag}: Show on wheel then opens the wheel`);
  ok(await tappable(pg, '#pickBtn') && await pg.evaluate(() => document.getElementById('pickDlg').open), `${tag}: Change paints opens on the wheel`);
  await pg.click('#pickOk');
  ok(await tappable(pg, '#wClr') && await pg.evaluate(() => document.getElementById('clrDlg').open), `${tag}: Clear all asks first on the wheel`);
  await pg.click('#clrNo');

  const hidden = await pg.evaluate(() => window.pdHiddenModals);
  ok(!hidden.length, `${tag}: no pop-up opened invisibly${hidden.length ? ' (' + hidden.join(', ') + ')' : ''}`);
  await ctx.close();
}
await b.close();
ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
console.log(fails.length ? `\n${fails.length} failed` : '\nall passed');
process.exit(fails.length ? 1 : 0);
