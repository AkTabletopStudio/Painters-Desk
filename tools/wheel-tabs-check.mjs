// Wheel tabs (My picks, My collection, one temporary set): a set shown from a palette, photo, tutorial, compare and so on opens in
// a temporary tab and never writes the painter's saved picks (localStorage pd-wheel, or the account via onSelSave).
// Signed out, then with a faked signed-in collection (OWN and onSelSave set from the page, no real API).
// Serve the repo: python3 -m http.server 8765. Then, with a node_modules symlink next to this file (ln -s /opt/node-tools/node_modules tools/node_modules):
// node tools/wheel-tabs-check.mjs [base url] [screenshot folder]
import {chromium} from 'playwright';
import fs from 'node:fs';
const B = process.argv[2] || 'http://localhost:8765', OUT = process.argv[3] || '/home/user/scratch';
fs.mkdirSync(OUT, {recursive: true});
const fails = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const errs = [], cerrs = [];
const b = await chromium.launch();
async function open(viewport, hash = '#/') {
  const ctx = await b.newContext({viewport});
  await ctx.addInitScript(() => { for (const k of ['pd-seen', 'pd-gt', 'pd-tip']) localStorage.setItem(k, '1'); });
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(hash + ' ' + e.message));
  // The static server has no /api, so the sign-in check (/api/me) answers 404: that one is expected.
  pg.on('console', m => { if (m.type() === 'error' && !/status of 404/.test(m.text())) cerrs.push(hash + ' ' + m.text()); });
  pg.on('response', r => { if (r.status() >= 400 && !r.url().includes('/api/')) cerrs.push(hash + ' HTTP ' + r.status() + ' ' + r.url()); });
  await pg.goto(B + '/' + hash);
  await pg.waitForFunction(() => { try { return P.length > 1000 && !!document.getElementById('wtabs'); } catch (e) { return false; } }, null, {timeout: 60000});
  await pg.waitForTimeout(1200);
  return pg;
}
const onKeys = pg => pg.evaluate(() => P.filter(p => p.on && !p.mix).map(p => p.k).sort().join('\n'));
const saved = pg => pg.evaluate(() => localStorage.getItem('pd-wheel'));
const savedKeys = pg => pg.evaluate(() => { const w = JSON.parse(localStorage.getItem('pd-wheel')), g = new Set(w.g), k = new Set(w.k); return P.filter(p => !p.mix && (g.has(p.g) || k.has(p.k))).map(p => p.k).sort().join('\n'); });
const vis = (pg, id) => pg.evaluate(id => { const e = document.getElementById(id); return !!e && e.getClientRects().length > 0; }, id);
const text = (pg, id) => pg.evaluate(id => document.getElementById(id).textContent, id);
const view = pg => pg.evaluate(() => VIEW.kind);

let pg = await open({width: 1366, height: 900});
// Picks: 12 paints from two ranges, saved the normal way.
await pg.evaluate(() => { P.forEach(p => p.on = false); P.filter(p => !p.mix).slice(300, 312).forEach(p => p.on = true); sync(); });
const picks = await onKeys(pg), w0 = await saved(pg);
ok(!!w0 && picks.split('\n').length === 12, 'signed out: 12 picks saved to pd-wheel');
ok(!(await vis(pg, 'wtabs')), 'signed out, no temporary set: the tab strip is hidden');

// (a) a set from the Palettes page opens in a temporary tab and leaves pd-wheel alone
const tmpA = await pg.evaluate(() => { const ps = P.filter(p => !p.mix).slice(2000, 2010); pdShowSet(ps, {name: 'Autumn palette', from: 'Palettes'}, {sel: ps[0]}); return ps.map(p => p.k).sort().join('\n'); });
await pg.waitForTimeout(200);
ok(await view(pg) === 'tmp' && await vis(pg, 'wtabs') && await vis(pg, 'wtT'), '(a) pdShowSet: temporary tab shows');
ok((await text(pg, 'wtT')).includes('Autumn palette') && (await text(pg, 'wtT')).includes('from Palettes'), '(a) tab reads "Autumn palette" and "from Palettes"');
ok(await onKeys(pg) === tmpA, '(a) the wheel shows exactly the palette');
ok(await saved(pg) === w0, '(a) pd-wheel unchanged after pdShowSet');
ok((await text(pg, 'wtPn')) === '12 paints', '(a) My picks tab still counts 12 paints');
ok(!(await vis(pg, 'wchips')) && !(await vis(pg, 'wClr')) && await vis(pg, 'wKeep') && await vis(pg, 'pickBtn'), '(a) chips and Clear hidden, Make these my picks and Change paints shown');
// anything that saves the wheel while a temporary set shows (adding a match, a tick) is not written either
await pg.evaluate(() => { P.find(p => !p.mix && !p.on).on = true; sync(); });
ok(await saved(pg) === w0, '(a) sync() while on the temporary tab does not write pd-wheel');
// the account.js showOnWheel path (Compare here; also tutorials, Challenge, Plan, shopping list, favourites) replaces the one temporary tab
const cmp = async (pg, i) => { const ks = await pg.evaluate(i => { const [a, c] = P.filter(p => !p.mix).slice(i, i + 2); pdCompare(a, c); return [a.k, c.k].sort().join('\n'); }, i);
  await pg.click('#cmpW'); await pg.waitForTimeout(300); return ks; };
const tmpB = await cmp(pg, 3000);
ok(await onKeys(pg) === tmpB && (await text(pg, 'wtT')).includes('from Compare'), '(a) showOnWheel replaces the temporary tab');
ok(await saved(pg) === w0, '(a) pd-wheel unchanged after showOnWheel');

// flipping: My picks and the temporary tab swap back and forth, the temporary tab stays until ✕
await pg.click('#wtP'); await pg.waitForTimeout(150);
ok(await view(pg) === 'picks' && await onKeys(pg) === picks && await vis(pg, 'wtT'), 'flip: My picks shows the picks, temporary tab still there');
await pg.click('#wtTb'); await pg.waitForTimeout(150);
ok(await view(pg) === 'tmp' && await onKeys(pg) === tmpB && await saved(pg) === w0, 'flip: back on the temporary tab with the same paints, nothing saved');
// (b) ✕ puts the picks back exactly
await pg.click('#wtX');
ok(await view(pg) === 'picks' && await onKeys(pg) === picks, '(b) ✕: back on My picks with the same paints');
ok(await saved(pg) === w0 && !(await vis(pg, 'wtabs')), '(b) pd-wheel unchanged, tab strip hidden again');

// (c) Make these my picks
await pg.evaluate(() => pdShowSet(P.filter(p => !p.mix).slice(2000, 2010), {name: 'Autumn palette', from: 'Palettes'}));
await pg.click('#wKeep');
ok(await view(pg) === 'picks' && await onKeys(pg) === tmpA, '(c) Make these my picks: on My picks, showing the palette');
ok(await saved(pg) !== w0 && await savedKeys(pg) === tmpA, '(c) pd-wheel now holds the palette');

// (d) Clear, then Undo
await pg.click('#wClr');
if (await pg.evaluate(() => document.getElementById('clrDlg').open)) { await pg.click('#clrDlg button[value=ok]'); await pg.waitForTimeout(100); }// 5 or more paints: it asks first
ok(await onKeys(pg) === '' && await vis(pg, 'wNote'), '(d) Clear empties the wheel and shows the Undo note');
await pg.click('#wNoteB');
ok(await onKeys(pg) === tmpA && await savedKeys(pg) === tmpA, '(d) Undo restores the paints and the saved picks');

// (e) the old go-back controls are gone
ok(await pg.evaluate(() => !document.querySelector('#mineBtn,#phUndo,#useMine')), '(e) no #mineBtn, #phUndo or #useMine in the DOM');

// Labels button drives the hidden checkbox
await pg.click('#labB');
ok(await pg.evaluate(() => !document.getElementById('lab').checked && document.getElementById('labB').getAttribute('aria-pressed') === 'false'), 'Labels button turns labels off');
await pg.click('#labB');

// Change paints from a temporary tab goes back to the picks first
await pg.evaluate(() => pdShowSet(P.filter(p => !p.mix).slice(5000, 5004), {name: 'Your photo', from: 'a photo'}));
await pg.click('#pickBtn');
ok(await view(pg) === 'picks' && await onKeys(pg) === tmpA && await pg.evaluate(() => document.getElementById('pickDlg').open), 'Change paints on a temporary tab: back on My picks, pop-up open');
await pg.evaluate(() => document.getElementById('pickDlg').close());

// Reload opens on My picks
await pg.evaluate(() => pdShowSet(P.filter(p => !p.mix).slice(5000, 5004), {name: 'Your photo', from: 'a photo'}));
await pg.reload(); await pg.waitForFunction(() => { try { return P.length > 1000; } catch (e) { return false; } }); await pg.waitForTimeout(1200);
ok(await view(pg) === 'picks' && await onKeys(pg) === tmpA, 'reload: opens on My picks with the saved picks');

// Faked sign-in: a collection of 30 paints and an account save hook that counts PUTs.
await pg.evaluate(() => { window.PUTS = 0; onSelSave = () => window.PUTS++; OWN = new Set(P.filter(p => !p.mix).slice(100, 130).map(p => p.k)); boxes(); });
const coll = await pg.evaluate(() => [...OWN].sort().join('\n')), w1 = await saved(pg);
ok(await vis(pg, 'wtabs') && await vis(pg, 'wtC') && (await text(pg, 'wtCn')) === '30 paints', 'signed in: My collection tab shows with 30 paints');
await pg.click('#wtC');
ok(await view(pg) === 'coll' && await onKeys(pg) === coll, 'signed in (a): My collection tab shows the collection');
ok(await saved(pg) === w1 && await pg.evaluate(() => PUTS) === 0, 'signed in (a): pd-wheel unchanged, no account save');
const tmpC = await cmp(pg, 4000);
ok(await onKeys(pg) === tmpC && await saved(pg) === w1 && await pg.evaluate(() => PUTS) === 0, 'signed in (a): Compare from the collection tab, still nothing saved');
await pg.setViewportSize({width: 1366, height: 900}); await pg.evaluate(() => scrollTo(0, 0)); await pg.waitForTimeout(300);
await pg.screenshot({path: OUT + '/built-desktop.png'});
await pg.click('#wtX');
ok(await view(pg) === 'picks' && await onKeys(pg) === tmpA, 'signed in (b): ✕ goes back to My picks (not the collection), picks intact');
ok(await saved(pg) === w1 && await pg.evaluate(() => PUTS) === 0, 'signed in (b): still no write');
await pg.evaluate(() => pdShowSet(P.filter(p => !p.mix).slice(2100, 2105), {name: 'Cold steel', from: 'Palettes'}));
await pg.click('#wKeep'); await pg.waitForTimeout(100);
ok(await pg.evaluate(() => PUTS) === 1 && await savedKeys(pg) === await onKeys(pg), 'signed in (c): Make these my picks saves once, locally and to the account');
// Sign-in merge while on the collection tab: loadMe puts the picks back first (checked here by calling the same first step).
await pg.click('#wtC');
await pg.evaluate(() => { if (VIEW.kind !== 'picks') setView({kind: 'picks'}); });
ok(await savedKeys(pg) === await onKeys(pg), 'signed in: leaving the collection tab restores the saved picks');
// An empty collection explains instead of showing an empty wheel
await pg.evaluate(() => { OWN = new Set(); boxes(); });
await pg.click('#wtC');
ok(await view(pg) === 'picks' && await pg.evaluate(() => document.getElementById('addDlg').open), 'signed in, empty collection: My collection tab opens the explanation, picks stay');
await pg.evaluate(() => document.getElementById('addDlg').close());

// Phone screenshot: signed-in look with a temporary tab.
const ph = await open({width: 390, height: 844});
await ph.evaluate(() => { OWN = new Set(P.filter(p => !p.mix).slice(100, 130).map(p => p.k)); boxes(); pdShowSet(P.filter(p => !p.mix).slice(2000, 2010), {name: 'Autumn palette', from: 'Palettes'}); });
await ph.waitForTimeout(600); await ph.evaluate(() => scrollTo(0, 0)); await ph.waitForTimeout(300);
// Every control fits on screen (rows wrap, nothing needs a sideways swipe), in Colours and in Ramps mode.
const fits = () => ph.evaluate(() => { const W = innerWidth, els = [...document.querySelectorAll('#v-wheel .nmode .lrow > *, #v-wheel .nmode .lrow button, #v-wheel .nmode .lrow select')].filter(e => e.offsetParent);
  return {bad: els.filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > W + 1; }).map(e => e.id || e.textContent.trim().slice(0, 20)), scroll: [...document.querySelectorAll('#v-wheel .lrow')].some(r => r.scrollWidth > r.clientWidth + 1), page: document.documentElement.scrollWidth > W + 1}; });
let f = await fits();
ok(!f.bad.length && !f.scroll && !f.page, 'phone, Colours: every control on screen, no sideways scroll ' + JSON.stringify(f));
await ph.screenshot({path: OUT + '/built-phone.png'});
await ph.click('#mNmm'); await ph.waitForTimeout(400);
f = await fits();
ok(!f.bad.length && !f.scroll && !f.page, 'phone, Ramps: every control on screen, no sideways scroll ' + JSON.stringify(f));
await ph.evaluate(() => scrollTo(0, 0)); await ph.screenshot({path: OUT + '/built-phone-ramps.png', fullPage: false});
await ph.click('#mCol');

// Other pages load without errors.
for (const h of ['#/collection', '#/paints']) await open({width: 1366, height: 900}, h);

ok(errs.length === 0, '(f) zero page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
ok(cerrs.length === 0, 'no console errors on #/, #/collection, #/paints (the 404 from /api/me on a static server aside)' + (cerrs.length ? ': ' + cerrs.join(' | ') : ''));
console.log('(g) screenshots: ' + OUT + '/built-phone.png, ' + OUT + '/built-desktop.png');
await b.close();
console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
process.exit(fails.length ? 1 : 0);
