// End-to-end check of gear reviews (brushes and tools) against a local site (npm run dev with DEV_LOGIN=1, DEV_SCAN=ok
// and ADMIN_EMAILS=admin@example.test in .dev.vars, migration 0034 applied). A painter reviews a listed brush through the
// form, suggests a missing tool and reviews it (hidden from others until approved), an admin approves one suggestion and
// merges another, and the /gear pages are checked. Screenshots go to the folder given.
// node tools/gear-check.mjs [base url] [screenshot folder]
import {chromium} from 'playwright';
import fs from 'node:fs';
const B = process.argv[2] || 'http://localhost:8787', OUT = process.argv[3] || '/tmp/gear-check';
fs.mkdirSync(OUT, {recursive: true});
const b = await chromium.launch({args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
const fails = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const errs = [];
async function as(name, vp = {width: 1280, height: 900}, email = '') {
  const ctx = await b.newContext({viewport: vp, deviceScaleFactor: vp.width < 500 ? 2 : 1});
  await ctx.addInitScript(() => { try { localStorage.setItem('pd-seen', '1'); localStorage.setItem('pd-look', 'ink'); localStorage.setItem('pd-gt', '1'); localStorage.setItem('pd-tips-off', '1'); localStorage.setItem('pd-start', 'later'); } catch (e) {} });
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  await pg.goto(B + '/api/auth/dev?name=' + encodeURIComponent(name) + (email ? '&email=' + encodeURIComponent(email) : '') + '&return=/');
  await pg.waitForFunction(() => typeof P !== 'undefined' && P.length > 1000, null, {timeout: 60000});
  return pg;
}
const api = (pg, u, m = 'GET', body) => pg.evaluate(([u, m, body]) => fetch('/api/' + u, {method: m, headers: {'content-type': 'application/json'}, body: body ? JSON.stringify(body) : undefined})
  .then(async r => ({status: r.status, d: await r.json().catch(() => ({}))})), [u, m, body]);
const photo = pg => pg.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 1100; const x = c.getContext('2d');
  x.fillStyle = '#e9e2d4'; x.fillRect(0, 0, 900, 1100); x.save(); x.translate(450, 550); x.rotate(-0.6); x.fillStyle = '#7a1f1f'; x.fillRect(-30, -420, 60, 560);
  x.fillStyle = '#c9c9c9'; x.fillRect(-26, 140, 52, 120); x.fillStyle = '#2a1a10'; x.beginPath(); x.moveTo(-24, 260); x.quadraticCurveTo(0, 420, 0, 470); x.quadraticCurveTo(0, 420, 24, 260); x.fill(); x.restore();
  return c.toDataURL('image/jpeg', .85).split(',')[1]; }).then(s => Buffer.from(s, 'base64'));

// 1. The gear list.
const A = await as('Ash Kolinsky');
const L = (await api(A, 'gear')).d;
ok(L.items.length >= 161 && L.cats.length === 10 && L.suggest === true, `gear list has ${L.items.length} items in 10 kinds and suggestions are on`);

// 2. Ash reviews a listed brush through the form, starting from the /gear page's button.
await A.goto(B + '/#/new/review?type=gear');
await A.waitForSelector('#rvGQ');
ok(await A.locator('[data-ty="gear"].on').count() === 1, 'Review your gear opens the form on "A brush or tool"');
ok(await A.locator('#rvUsedF').isHidden(), '"I used it for" is hidden for gear');
await A.click('[data-gc="brush"]');
await A.fill('#rvGQ', 'series 7 mini');
await A.click('#rvGR [data-gi="wn-series-7-miniature"]');
ok((await A.textContent('.rvpick')).includes('Series 7 Miniature'), 'picking a brush from the list shows it as picked');
ok(await A.locator('[data-tg="point"]').count() === 1 && await A.locator('[data-tg="quiet"]').count() === 0, 'brush tags include Holds its point, not compressor ones');
await A.click('#rvStars [data-st="5"]');
for (const [k, v] of [['quality', 5], ['ease', 4], ['lasts', 5], ['value', 3]]) await A.click(`.rvdots[data-a="${k}"] [data-v="${v}"]`);
await A.setInputFiles('#dPh input[type=file]', [{name: 'a.jpg', mimeType: 'image/jpeg', buffer: await photo(A)}]);
await A.waitForFunction(() => document.querySelectorAll('#dPh .dph').length === 1, null, {timeout: 30000});
await A.fill('#eTitle', 'Still a perfect point after a year');
await A.fill('#eBody', 'My main brush for layering and eyes. Short hair gives lots of control, though it holds less paint than the regular Series 7. Wash it with brush soap and it keeps its point.');
await A.click('[data-tg="point"]'); await A.click('[data-tg="worth"]'); await A.selectOption('#rvHad', 'long');
await A.screenshot({path: OUT + '/write-gear-desktop.png', fullPage: true});
await A.click('#eSave');
await A.waitForFunction(() => /^#\/recipe\/[\w-]+$/.test(location.hash) && document.querySelector('.rvcard'), null, {timeout: 20000});
ok((await A.textContent('.rvprod')).includes('Winsor & Newton · Brushes'), 'review shows the brand and kind');
ok(await A.locator('.rvmeters em').count() === 4, 'review shows the four gear detail ratings');
await A.screenshot({path: OUT + '/review-gear-desktop.png', fullPage: true});

// 3. One review per item; a made-up id is refused.
const dup = await api(A, 'recipes', 'POST', {kind: 'review', title: 'Again', meta: {rating: 3, gear: {id: 'wn-series-7-miniature'}}, visibility: 'public'});
ok(dup.status === 409, 'a second review of the same brush is refused (409)');
const bad = await api(A, 'recipes', 'POST', {kind: 'review', title: 'Nope', meta: {rating: 3, gear: {id: 'not-a-real-brush'}}, visibility: 'public'});
ok(bad.status === 400, 'an unknown gear id is refused (400)');

// 4. Ash suggests a missing tool through the form and reviews it.
await A.goto(B + '/#/new/review?type=gear');
await A.waitForSelector('#rvGQ');
await A.fill('#rvGQ', 'Painters Pal');
await A.click('#rvGS');
await A.fill('#rvGB', 'Hobby Tools Co');
await A.selectOption('#rvGK', 'handle');
await A.click('#rvGA');
await A.waitForSelector('.rvpick');
ok((await A.textContent('#rvP')).includes('shows only to you'), 'a suggested item says the review stays private until checked');
await A.click('#rvStars [data-st="4"]');
await A.fill('#eTitle', 'Comfy grip, magnets hold well');
await A.click('#eSave');
await A.waitForFunction(() => /^#\/recipe\/[\w-]+$/.test(location.hash) && document.querySelector('.rvcard'), null, {timeout: 20000});
const PEND = (await A.evaluate(() => location.hash)).split('/').pop();
const dupSug = await api(A, 'gear', 'POST', {n: 'painters pal', b: 'hobby tools co', c: 'handle'});
ok(dupSug.d.existing === true, 'suggesting the same item again returns the first one');
const sugId = dupSug.d.item.id;
// A second suggestion that duplicates a listed item under another name, to be merged.
const s2 = (await api(A, 'gear', 'POST', {n: 'RGG 360 handle', b: 'Redgrass', c: 'handle'})).d.item;
const r2 = await api(A, 'recipes', 'POST', {kind: 'review', title: 'Spins nicely', meta: {rating: 5, gear: {id: s2.id}}, visibility: 'public'});
ok(r2.status === 201 || r2.status === 200, 'a review of a pending suggestion saves');

// 5. Another painter can't see reviews of pending gear yet.
const C = await as('Cass Viewer');
const feedC = (await api(C, 'recipes?kind=review&type=gear&limit=50')).d.recipes.map(r => r.id);
ok(feedC.length === 1 && !feedC.includes(PEND), 'others see only the listed brush review, not the pending one');
ok((await api(C, 'recipes/' + PEND)).status === 404, 'a pending gear review looks missing to others');
const mine = (await api(A, 'recipes?scope=mine&kind=review&limit=50')).d.recipes.map(r => r.id);
ok(mine.includes(PEND), 'the author still sees it on their own list');
ok((await api(C, 'gear')).d.items.every(x => x.id !== sugId), "others don't get the pending item in the gear list");
ok((await api(C, 'gear', 'POST', {n: 'X', b: '', c: 'nope'})).status === 400, 'a suggestion needs a valid kind');
ok((await api(C, 'admin/gear')).status === 403, 'the admin gear list is admins only');

// 6. The admin approves one (renaming it) and merges the other into the listed RGG360.
const M = await as('Mod Admin', {width: 1280, height: 900}, 'admin@example.test');
await M.goto(B + '/#/admin');
await M.waitForSelector(`[data-gear="${sugId}"]`, {timeout: 20000});
ok(await M.locator('.mgear').count() === 2, 'moderation lists both gear suggestions');
await M.locator(`[data-gear="${sugId}"] [data-gf="n"]`).fill("Painter's Pal Handle");
await M.locator('.mgear').first().evaluate(e => e.previousElementSibling.previousElementSibling.scrollIntoView());
await M.screenshot({path: OUT + '/admin-gear.png'});
await M.click(`[data-gear="${sugId}"] [data-gok]`);
await M.waitForFunction(id => !document.querySelector(`[data-gear="${id}"]`), sugId, {timeout: 20000});
await M.selectOption(`[data-gear="${s2.id}"] [data-ginto]`, 'redgrass-rgg360');
await M.click(`[data-gear="${s2.id}"] [data-gmerge]`);
await M.waitForFunction(id => !document.querySelector(`[data-gear="${id}"]`), s2.id, {timeout: 20000});
const feed2 = (await api(C, 'recipes?kind=review&type=gear&limit=50')).d.recipes;
const appr = feed2.find(r => r.id === PEND);
ok(!!appr && appr.meta.gear.n === "Painter's Pal Handle", 'after approval the review is public with the new name');
ok(feed2.some(r => r.meta.gear.id === 'redgrass-rgg360'), 'the merged review moved onto the RGG360');

// 7. More reviews of the brush, then its page.
for (const [n, st] of [['Bea Layer', 4], ['Cole Glaze', 5]]) {
  const p = await as(n);
  await api(p, 'recipes', 'POST', {kind: 'review', title: st === 5 ? 'Best brush I own' : 'Great point, pricey', summary: 'Holds a fine point for eyes.', meta: {rating: st, tags: st === 5 ? ['point'] : ['point', 'pricey'], gear: {id: 'wn-series-7-miniature'}}, visibility: 'public'});
  await p.context().close();
}
const G = await as('Page Reader');
await G.goto(B + '/gear/wn-series-7-miniature');
const gp = await G.textContent('#reviews');
ok(gp.includes('4.7') && gp.includes('from 3 painters'), 'the brush page shows 4.7 from 3 painters');
ok(gp.includes('Holds its point · 3'), 'the brush page counts the Holds its point tag');
ok(!/noindex/.test(await G.content()), 'a reviewed gear page can be indexed');
await G.locator('#reviews').scrollIntoViewIfNeeded();
await G.screenshot({path: OUT + '/gear-page.png', fullPage: true});
await G.goto(B + '/gear/iwata-ninja-jet');
ok(/noindex/.test(await G.content()) && (await G.textContent('#reviews')).includes('No reviews'), 'an unreviewed gear page is noindex with an empty state');
ok((await G.goto(B + '/gear/' + s2.id)).status() === 404, 'a merged suggestion has no page');
await G.goto(B + '/gear');
const gi = await G.textContent('main, body');
ok(gi.includes('Series 7 Miniature') && gi.includes("Painter's Pal Handle") && gi.includes('Clippers & knives'), '/gear lists curated and approved items by kind');
await G.screenshot({path: OUT + '/gear-index.png', fullPage: true});
const sm = await (await G.goto(B + '/sitemap.xml')).text();
ok(sm.includes('/gear/wn-series-7-miniature') && !sm.includes('/gear/iwata-ninja-jet'), 'sitemap has reviewed gear pages only');

// 8. The Reviews feed: kind filter and See all for one item.
await G.goto(B + '/#/recipes/review?gear=wn-series-7-miniature');
await G.waitForSelector('#rlist .ctile');
ok(await G.locator('#rlist .ctile').count() === 3 && (await G.textContent('#rGearC')).includes('Series 7 Miniature'), 'See all reviews filters the feed to the brush');
await G.click('#rGearC');
await G.waitForSelector('#rType');
await G.selectOption('#rType', 'gear');
await G.waitForFunction(() => document.querySelectorAll('#rlist .ctile').length === 5);
ok(true, 'the Brushes & gear filter lists all 5 public gear reviews');
await G.screenshot({path: OUT + '/feed-gear-desktop.png'});
const Ph = await as('Phone Painter', {width: 390, height: 844});
await Ph.goto(B + '/#/recipes/review?type=gear');
await Ph.waitForSelector('#rlist .ctile');
await Ph.screenshot({path: OUT + '/feed-gear-phone.png'});
await Ph.goto(B + '/#/new/review?type=gear');
await Ph.waitForSelector('#rvGQ');
await Ph.screenshot({path: OUT + '/write-gear-phone.png', fullPage: true});

// 9. Paint reviews still work alongside.
const pk = await A.evaluate(() => P.find(p => p.n === 'Mephiston Red').k);
ok((await api(A, 'recipes', 'POST', {kind: 'review', title: 'Solid red', paints: [pk], meta: {rating: 4}, visibility: 'public'})).status === 201, 'a paint review still saves');
ok((await api(C, 'recipes?kind=review&type=paint')).d.recipes.length === 1, 'the Paints filter shows only the paint review');

ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
console.log(fails.length ? `${fails.length} failed` : `all passed · screenshots in ${OUT}`);
process.exit(fails.length ? 1 : 0);
