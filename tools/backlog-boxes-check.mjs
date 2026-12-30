// Checks backlog-boxes.js: every box has a game the Backlog knows, whole-number counts, no repeated name in a game and a line in
// tools/backlog-boxes-sources.txt. With a base url it also adds boxes through "Add a box" on a local site (npm run dev with
// DEV_LOGIN=1 in .dev.vars) and checks what lands in the backlog. Screenshots go to the folder given.
// node tools/backlog-boxes-check.mjs [base url] [screenshot folder]
import fs from 'node:fs';
const R = new URL('..', import.meta.url).pathname, fails = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const load = (f, k) => { const window = {}; new Function('window', fs.readFileSync(R + f, 'utf8'))(window); return window[k]; };
const boxes = load('backlog-boxes.js', 'BL_BOXES'), games = new Set(load('backlog-names.js', 'BL_NAMES').map(g => g[0]));
const src = fs.readFileSync(R + 'tools/backlog-boxes-sources.txt', 'utf8').split(/\n\s*\nLeft out\n/)[0];
const seen = new Set();
for (const b of boxes) {
  const k = b.g + '|' + b.n;
  if (!games.has(b.g)) ok(false, `${b.n}: game "${b.g}" is not in backlog-names.js`);
  if (seen.has(k)) ok(false, `${b.n}: listed twice in ${b.g}`); seen.add(k);
  if (!b.u.length || b.u.some(x => !x[0] || !Number.isInteger(x[1]) || x[1] < 1)) ok(false, `${b.n}: a unit has no name or a bad count`);
  if (b.u.some(x => x[2]) && !b.f) ok(false, `${b.n}: two-army box needs f like "A and B"`);
  if (!src.includes('\n' + b.n + '\t') && !src.startsWith(b.n + '\t')) ok(false, `${b.n}: no line in backlog-boxes-sources.txt`);
}
const per = {}; boxes.forEach(b => per[b.g] = (per[b.g] || 0) + 1);
ok(!fails.length, `${boxes.length} boxes: ${Object.entries(per).map(([g, n]) => g + ' ' + n).join(', ')}`);

const B = process.argv[2];
if (B) {
  const OUT = process.argv[3] || '/tmp/backlog-boxes-check';
  fs.mkdirSync(OUT, {recursive: true});
  const {chromium} = await import('playwright');
  const br = await chromium.launch({args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  for (const [vp, tag] of [[{width: 390, height: 844}, 'phone'], [{width: 1280, height: 900}, 'desktop']]) {
    const ctx = await br.newContext({viewport: vp, deviceScaleFactor: vp.width < 500 ? 2 : 1});
    await ctx.addInitScript(() => { try { for (const [k, v] of [['pd-seen', '1'], ['pd-look', 'ink'], ['pd-gt', '1'], ['pd-tips-off', '1'], ['pd-start', 'later']]) localStorage.setItem(k, v); } catch (e) {} });
    const pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(B + '/api/auth/dev?name=' + encodeURIComponent('Boxes ' + tag + ' ' + Date.now().toString(36)) + '&return=/');
    await pg.waitForFunction(() => typeof P !== 'undefined' && P.length > 1000, null, {timeout: 60000});
    await pg.goto(B + '/#/backlog');
    await pg.waitForSelector('#blBulk', {state: 'visible', timeout: 20000});
    await pg.click('#blBulk');
    await pg.waitForFunction(() => window.BL_BOXES && window.BL_BOXES.length > 150);
    const hits = async q => { await pg.fill('#biQ', q); return pg.$$eval('#biL [data-i] b', e => e.map(x => x.textContent)); };
    for (const [q, want] of [['heresy saturnine', 'The Horus Heresy: Saturnine'], ['hh prospero', 'The Horus Heresy: Burning of Prospero'], ['30k custodes support', 'Legio Custodes: Support Battle Group'],
      ['kt kasrkin', 'Kill Team: Kasrkin'], ['kill team hivestorm', 'Kill Team: Hivestorm'], ['tow dwarfen', 'Battalion: Dwarfen Mountain Holds'], ['old world core set', 'Warhammer: The Old World Core Set'], ['combat patrol orks', 'Combat Patrol: Orks'], ['starcraft zerg', 'StarCraft: Zerg Starter Set'], ['trench carcass', 'Trench Crusade: Carcass Front']])
      ok((await hits(q)).includes(want), `${tag}: "${q}" finds ${want}`);
    await hits('burning of prospero');
    await pg.click('#biL [data-i="0"]');
    await pg.waitForSelector('#biRows .bir');
    ok(await pg.inputValue('#biG') === 'The Horus Heresy', `${tag}: review shows the game`);
    const rows = await pg.$$eval('#biRows .bir', e => e.map(r => [r.querySelector('input[type=text]').value, +r.querySelector('input[type=number]').value, (r.querySelector('.bif') || {}).textContent || '']));
    ok(rows.length === 9 && rows.reduce((a, r) => a + r[1], 0) === 47 && rows.some(r => r[0] === 'Ahzek Ahriman' && r[2] === 'Thousand Sons'), `${tag}: Prospero review lists 9 units, 47 models, armies per unit`);
    await pg.screenshot({path: `${OUT}/${tag}-review.png`});
    await pg.click('#biAdd');
    await pg.waitForFunction(() => !document.querySelector('#blImp').open, null, {timeout: 15000});
    const got = await pg.evaluate(() => fetch('/api/backlog').then(r => r.json()));
    const items = got.items || [];
    ok(items.filter(x => x.game === 'The Horus Heresy').length === 9 && items.some(x => x.name === 'Geigor Fell-Hand' && x.faction === 'Space Wolves'), `${tag}: 9 Horus Heresy entries saved with their armies`);
    await pg.screenshot({path: `${OUT}/${tag}-backlog.png`, fullPage: false});
    ok(!errs.length, `${tag}: no page errors ${errs.join('; ')}`);
    await ctx.close();
  }
  await br.close();
}
process.exit(fails.length ? 1 : 0);
