// ‹ Back and ← links (iPhone app report, 2026-12-30: the only way back from a paint page was the crumb to the whole brand, at the top).
// Brand page -> paint -> ‹ Back lands at the same place with the same ranges folded; a paint page opened on its own goes back to its
// range; app list -> detail -> ← link or browser back keeps the list's scroll, also when the list fills in after a slow fetch, and a
// touch while it loads stops the jump; app -> paint page -> ‹ Back returns to the app list. Each with and without the back-forward cache.
// Runs against a local site (npm run dev with DEV_LOGIN=1 in .dev.vars); seeds 40 public reviews. Screenshots go to the folder given.
// NODE_PATH=/opt/node-tools/node_modules node tools/back-button-check.mjs [base url] [screenshot folder]
import {chromium} from 'playwright';
import fs from 'node:fs';
const B = process.argv[2] || 'http://localhost:8787', OUT = process.argv[3] || '/tmp/back-button-check';
fs.mkdirSync(OUT, {recursive: true});
const fails = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const near = (a, b) => Math.abs(a - b) <= 50;
const VIEWS = [[{viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 2}, 'phone'], [{viewport: {width: 1280, height: 900}}, 'desktop']];
const PAINT = '/paints/citadel/karandras-green', RANGE = 'r-colour-contrast';
const seed = () => { for (const [k, v] of [['pd-seen', '1'], ['pd-gt', '1'], ['pd-tips-off', '1'], ['pd-start', 'later']]) localStorage.setItem(k, v); };
const errs = [], open = async (b, opts) => { const ctx = await b.newContext(opts); await ctx.addInitScript(seed); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message)); return pg; };
const y = pg => pg.evaluate(() => Math.round(scrollY));
const shown = (pg, v) => pg.waitForFunction(v => !document.getElementById('v-' + v).hidden, v);

{ const b = await chromium.launch(), pg = await open(b, {});
  await pg.goto(B + '/api/auth/dev?name=Back%20Seed%20' + Date.now().toString(36) + '&return=/');
  await pg.waitForFunction(() => typeof P !== 'undefined' && P.length > 1000, null, {timeout: 60000});
  const n = await pg.evaluate(() => Promise.all(P.filter(p => p.g !== 'B').slice(200, 240).map(p => fetch('/api/recipes', {method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({kind: 'review', title: 'Seed review ' + p.n, paints: [p.k], meta: {rating: 4}, visibility: 'public'})}).then(r => r.ok))).then(r => r.filter(Boolean).length));
  console.log(`seeded ${n} reviews`); await b.close(); }

for (const bf of [true, false]) {
  const b = await chromium.launch(bf ? {} : {args: ['--disable-back-forward-cache']});
  for (const [opts, tag] of VIEWS) {
    const T = `${tag}, bfcache ${bf ? 'on' : 'off'}`;
    let pg = await open(b, opts);
    await pg.goto(B + '/paints/citadel');
    await pg.click('#r-colour-base>summary'); await pg.click('#r-colour-layer>summary');
    const y0 = await pg.evaluate(([R, P]) => { const a = document.querySelector(`#${R} a[href="${P}"]`); scrollTo(0, a.getBoundingClientRect().top + scrollY - innerHeight / 2); return Math.round(scrollY); }, [RANGE, PAINT]);
    await pg.waitForTimeout(300);
    await Promise.all([pg.waitForURL(B + PAINT), pg.click(`#${RANGE} a[href="${PAINT}"]`)]);
    ok(await pg.evaluate(() => history.state?.pdd) === 1, `${T}: a paint opened from its brand page knows a page is behind it`);
    await Promise.all([pg.waitForURL(B + '/paints/citadel'), pg.click('nav.crumbs a.bk')]); await pg.waitForTimeout(700);
    const a = await pg.evaluate(() => ['r-colour-base', 'r-colour-layer', 'r-colour-contrast'].map(i => document.getElementById(i).open));
    let at = await y(pg); ok(near(at, y0), `${T}: ‹ Back lands on /paints/citadel at y ${at} (left at ${y0})`);
    ok(a.join() === 'false,false,true', `${T}: the ranges folded before are still folded (${a})`);
    await Promise.all([pg.waitForURL(B + PAINT), pg.goForward()]); await Promise.all([pg.waitForURL(B + '/paints/citadel'), pg.goBack()]); await pg.waitForTimeout(700);
    at = await y(pg); ok(near(at, y0), `${T}: browser back to the brand page at y ${at}`);
    await pg.context().close();

    pg = await open(b, opts);
    await pg.goto(B + PAINT);
    await Promise.all([pg.waitForURL(B + '/paints/citadel#' + RANGE), pg.click('nav.crumbs a.bk')]); await pg.waitForTimeout(700);
    const top = await pg.evaluate(R => Math.round(document.getElementById(R).getBoundingClientRect().top), RANGE);
    ok(top >= -5 && top < 200, `${T}: a paint page opened on its own goes back to its range (/paints/citadel#${RANGE}, ${top}px from the top)`);
    await pg.context().close();

    pg = await open(b, opts);
    await pg.route('**/api/recipes**', async r => { await new Promise(f => setTimeout(f, 900)); await r.continue(); });
    await pg.goto(B + '/#/recipes/review');
    await pg.waitForFunction(() => document.querySelectorAll('#v-recipes a[href^="#/recipe/"]').length >= 30, null, {timeout: 20000});
    const L = await pg.evaluate(() => { const as = [...document.querySelectorAll('#v-recipes a[href^="#/recipe/"]')], a = as[Math.floor(as.length * .75)]; scrollTo(0, a.getBoundingClientRect().top + scrollY - innerHeight / 2); return {y: Math.round(scrollY), href: a.getAttribute('href')}; });
    await pg.waitForTimeout(400);
    await pg.click(`#v-recipes a[href="${L.href}"]`); await pg.waitForSelector('#v-recipe a.bk');
    ok(await y(pg) === 0, `${T}: a review opens at the top`);
    await pg.click('#v-recipe a.bk'); await shown(pg, 'recipes');
    const h = await pg.evaluate(() => document.documentElement.scrollHeight);
    await pg.waitForFunction(y => Math.abs(scrollY - y) <= 50, L.y, {timeout: 5000}).catch(() => {});
    at = await y(pg); ok(near(at, L.y), `${T}: ← Reviews returns to y ${at} (left at ${L.y}; the list was ${h}px tall while loading)`);
    await pg.goForward(); await pg.waitForSelector('#v-recipe a.bk'); await pg.goBack();
    await pg.waitForFunction(y => Math.abs(scrollY - y) <= 50, L.y, {timeout: 5000}).catch(() => {});
    at = await y(pg); ok(near(at, L.y), `${T}: browser back returns to y ${at}`);
    await pg.goForward(); await pg.waitForSelector('#v-recipe a.bk'); await pg.goBack(); await pg.waitForTimeout(100);
    await pg.mouse.wheel(0, -50); await pg.waitForTimeout(2500);
    at = await y(pg); ok(!near(at, L.y), `${T}: scrolling while the list loads stops the jump (y ${at})`);
    await pg.unroute('**/api/recipes**');
    await pg.waitForFunction(n => document.querySelectorAll('#v-recipes a[href^="#/recipe/"]').length >= n, 30); await pg.evaluate(y => scrollTo(0, y), L.y); await pg.waitForTimeout(400);
    await Promise.all([pg.waitForURL(B + '/paints/citadel'), pg.evaluate(() => { location.href = '/paints/citadel'; })]);
    await Promise.all([pg.waitForURL(B + '/#/recipes/review'), pg.click('nav.crumbs a.bk')]); await shown(pg, 'recipes');
    await pg.waitForFunction(y => Math.abs(scrollY - y) <= 50, L.y, {timeout: 5000}).catch(() => {});
    at = await y(pg); ok(near(at, L.y), `${T}: ‹ Back from a paint page returns to the app list at y ${at}`);
    await pg.context().close();
  }
  await b.close();
}

{ const b = await chromium.launch();
  for (const u of ['/', PAINT, '/paints/citadel', '/guides/thinning-paints-and-wet-palettes']) { const pg = await open(b, {}); await pg.goto(B + u); await pg.waitForTimeout(1000); await pg.context().close(); }
  for (const look of ['ink', 'void']) for (const [opts, tag] of VIEWS) {
    const ctx = await b.newContext(opts); await ctx.addInitScript(l => localStorage.setItem('pd-look', l), look); const pg = await ctx.newPage();
    await pg.goto(B + PAINT); await pg.waitForTimeout(700);
    if (tag === 'phone') { const h = await pg.evaluate(() => Math.round(document.querySelector('nav.crumbs a.bk').getBoundingClientRect().height)); ok(h >= 40, `${look}: ‹ Back is ${h}px tall on a phone`); }
    await pg.screenshot({path: `${OUT}/paint-header-${look}-${tag}.png`, clip: {x: 0, y: 0, width: opts.viewport.width, height: tag === 'phone' ? 560 : 420}}); await ctx.close();
  }
  await b.close(); }
ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
console.log(fails.length ? `${fails.length} failed` : 'all passed', '· screenshots in', OUT);
process.exit(fails.length ? 1 : 0);
