// End-to-end check of paint reviews against a local site (npm run dev, DEV_LOGIN=1 and DEV_SCAN=ok in .dev.vars).
// One painter writes a review through the form (stars, details, two photos, tags), then the API rules are checked
// (one review per paint, a rating is needed), three more painters add reviews and a helpful vote, and screenshots are
// taken of the Reviews feed, the review, the form and the paint page's Reviews section.
// node tools/reviews-check.mjs [base url] [screenshot folder]
import {chromium} from 'playwright';
import fs from 'node:fs';
const B = process.argv[2] || 'http://localhost:8787', OUT = process.argv[3] || '/tmp/reviews-check';
fs.mkdirSync(OUT, {recursive: true});
const b = await chromium.launch({args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
const fails = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const errs = [];
async function as(name, vp = {width: 1280, height: 900}) {
  const ctx = await b.newContext({viewport: vp, deviceScaleFactor: vp.width < 500 ? 2 : 1});
  await ctx.addInitScript(() => { try { localStorage.setItem('pd-seen', '1'); localStorage.setItem('pd-look', 'ink'); localStorage.setItem('pd-gt', '1'); localStorage.setItem('pd-tips-off', '1'); localStorage.setItem('pd-start', 'later'); } catch (e) {} });
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  await pg.goto(B + '/api/auth/dev?name=' + encodeURIComponent(name) + '&return=/');
  await pg.waitForFunction(() => typeof P !== 'undefined' && P.length > 1000, null, {timeout: 60000});
  return pg;
}
// A made-up swatch card photo, drawn in the page and returned as JPEG bytes.
const photo = (pg, hex, bg) => pg.evaluate(([hex, bg]) => { const c = document.createElement('canvas'); c.width = 900; c.height = 1100; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 900, 1100); x.fillStyle = '#f5f1e8'; x.fillRect(120, 200, 660, 700); x.fillStyle = '#111'; x.fillRect(160, 320, 280, 300);
  x.fillStyle = hex; x.beginPath(); x.moveTo(150, 420); x.lineTo(760, 380); x.lineTo(760, 520); x.lineTo(150, 560); x.fill(); x.beginPath(); x.arc(450, 770, 70, 0, 7); x.fill();
  return c.toDataURL('image/jpeg', .85).split(',')[1]; }, [hex, bg]).then(s => Buffer.from(s, 'base64'));
const api = (pg, u, m = 'GET', body) => pg.evaluate(([u, m, body]) => fetch('/api/' + u, {method: m, headers: {'content-type': 'application/json'}, body: body ? JSON.stringify(body) : undefined})
  .then(async r => ({status: r.status, d: await r.json().catch(() => ({}))})), [u, m, body]);
const upload = (pg, buf) => pg.evaluate(b64 => fetch('/api/images', {method: 'POST', headers: {'content-type': 'image/jpeg'}, body: Uint8Array.from(atob(b64), c => c.charCodeAt(0))}).then(r => r.json()).then(d => d.id), buf.toString('base64'));

// 1. Mira owns Mephiston Red and reviews it through the form.
const A = await as('Mira Brushwell');
const KEY = await A.evaluate(() => P.find(p => p.n === 'Mephiston Red' && /Base/.test(GL[p.g])).k);
const HEX = await A.evaluate(k => P.find(p => p.k === k).h, KEY);
await api(A, 'collection', 'PUT', {add: [KEY]});
await A.goto(B + '/#/new/review?paint=' + encodeURIComponent(KEY));
await A.waitForSelector('.rvpick');
ok(await A.textContent('.rvpick b') === 'Mephiston Red', 'form opens with the paint from the link picked');
await A.click('#eSave');
ok(/rating/i.test(await A.textContent('#eErr')), 'posting without stars asks for a rating');
await A.click('#rvStars [data-st="5"]');
ok((await A.textContent('#rvStarL')).includes('Excellent'), 'five stars reads Excellent');
for (const [k, v] of [['coverage', 5], ['flow', 5], ['finish', 4], ['pot', 4], ['value', 4]]) await A.click(`.rvdots[data-a="${k}"] [data-v="${v}"]`);
await A.setInputFiles('#dPh input[type=file]', [{name: 'a.jpg', mimeType: 'image/jpeg', buffer: await photo(A, HEX, '#5a4b3c')}, {name: 'b.jpg', mimeType: 'image/jpeg', buffer: await photo(A, HEX, '#28282f')}]);
await A.waitForFunction(() => document.querySelectorAll('#dPh .dph').length === 2, null, {timeout: 30000});
await A.fill('#eTitle', 'Covers grey in two thin coats');
await A.fill('#eBody', 'Two thin coats over grey primer on a Blood Angels test model, no chalky patches in the recesses.\n\nIt dries fast, so keep a wet palette going. Highlights cleanly with a touch of white.');
await A.click('[data-tg="cover"]'); await A.click('[data-tg="smooth"]'); await A.click('[data-tg="dries"]');
await A.click('[data-us="base"]'); await A.click('[data-us="layer"]'); await A.selectOption('#rvHad', 'long');
await A.screenshot({path: OUT + '/write-desktop.png', fullPage: true});
await A.click('#eSave');
await A.waitForFunction(() => /^#\/recipe\/[\w-]+$/.test(location.hash) && document.querySelector('.rvcard'), null, {timeout: 20000});
const RID = (await A.evaluate(() => location.hash)).split('/').pop();
ok((await A.textContent('.rvline')).includes('In their collection'), 'review shows the In their collection badge');
ok(await A.locator('.rvmeters em').count() === 5, 'review shows all five detail ratings');
ok(await A.locator('.rvgal img').count() === 2, 'review shows both photos');
await A.screenshot({path: OUT + '/review-desktop.png', fullPage: true});

// 2. API rules.
const dup = await api(A, 'recipes', 'POST', {kind: 'review', title: 'Again', paints: [KEY], meta: {rating: 3}, visibility: 'public'});
ok(dup.status === 409, `a second review of the same paint is refused (${dup.status})`);
const nr = await api(A, 'recipes', 'POST', {kind: 'review', title: 'No stars', paints: [await A.evaluate(() => P[5].k)], meta: {}, visibility: 'public'});
ok(nr.status === 400, `a review with no rating is refused (${nr.status})`);
const np = await api(A, 'recipes', 'POST', {kind: 'review', title: 'No paint', paints: [], meta: {rating: 4}, visibility: 'public'});
ok(np.status === 400, `a review with no paint or set is refused (${np.status})`);
const ed = await api(A, 'recipes/' + RID, 'PUT', {...(await api(A, 'recipes/' + RID)).d.recipe, kind: 'review', meta: {...(await api(A, 'recipes/' + RID)).d.recipe.meta}});
ok(ed.status === 200, `editing your own review is allowed (${ed.status})`);

// 3. Three more painters review it (and a set), and one marks Mira's review helpful.
const others = [['Dex Kettle', 4, 'Strong red, slightly dark', ['cover', 'light'], {coverage: 4, flow: 4, finish: 5, pot: 3, value: 4}],
  ['Ash Tinder', 3, 'Great paint, flip lid let me down', ['cover', 'dries'], {coverage: 5, pot: 1, value: 3}],
  ['Odette Varn', 4, 'My go-to base red', ['smooth'], {}]];
for (const [n, rating, title, tags, aspects] of others) {
  const pg = await as(n);
  const img = await upload(pg, await photo(pg, HEX, '#3a3036'));
  const r = await api(pg, 'recipes', 'POST', {kind: 'review', title, summary: title + '.', body: title + '.', paints: [KEY], cover: img, meta: {rating, tags, aspects, used: ['base']}, visibility: 'public'});
  ok(r.status === 201, `${n} posts a review (${r.status})`);
  if (n === 'Dex Kettle') ok((await api(pg, `recipes/${RID}/vote`, 'PUT', {on: true})).d.votes === 1, 'a helpful vote counts');
  if (n === 'Odette Varn') {
    const set = await pg.evaluate(() => { const s = SG_SETS.find(x => sgSetPaints(x).length > 5); return {n: s.n, b: s.b, c: s.c || ''}; });
    const sr = await api(pg, 'recipes', 'POST', {kind: 'review', title: 'Good starter set', paints: [], meta: {rating: 4, set, aspects: {choice: 4, value: 5}, tags: ['beginner']}, visibility: 'public'});
    ok(sr.status === 201 && !sr.d.recipe.paints.length, `a paint set review is saved without paints (${sr.status})`);
  }
  await pg.context().close();
}
const hi = (await api(A, 'recipes?kind=review&sort=high&limit=10')).d.recipes.map(r => r.meta.rating);
ok(hi.join() === [...hi].sort((a, b) => b - a).join(), 'Highest rated sorts by stars: ' + hi.join(','));
const top = (await api(A, 'recipes?kind=review&sort=top&limit=10')).d.recipes;
ok(top[0].id === RID, 'Most helpful puts the voted review first');

// 4. Screens: the feed (desktop and phone), the paint page, the form and the review on a phone.
await A.goto(B + '/#/recipes/review'); await A.waitForSelector('.k-review');
ok(await A.locator('.k-review').count() >= 5, 'the Reviews chip lists the reviews as tiles');
await A.screenshot({path: OUT + '/feed-desktop.png', fullPage: true});
const pageUrl = await A.evaluate(async k => (await fetch('/paints/find?k=' + encodeURIComponent(k))).url, KEY);
await A.goto(pageUrl); await A.waitForSelector('#reviews');
const sec = await A.textContent('#reviews');
ok(/4\.0/.test(sec) && /from 4 painters/.test(sec), 'the paint page shows 4.0 from 4 painters (5, 4, 3, 4)');
ok(/Good coverage · 3/.test(sec), 'the paint page counts the quick tags');
ok(!(await A.textContent('body')).includes('Painted with Mephiston Red') || !(await A.locator('.ppstrip img').count()), "review photos aren't repeated in Painted with");
await A.locator('.rvph').scrollIntoViewIfNeeded(); await A.waitForTimeout(800); await A.locator('#reviews').screenshot({path: OUT + '/paint-page-reviews.png'});
await A.goto(B + '/#/recipes/review?paint=' + encodeURIComponent(KEY)); await A.waitForSelector('#rPaintC');
ok((await A.textContent('#rPaintC')).includes('Reviews of Mephiston Red'), "See all reviews filters the feed to the paint");
const M = await as('Mira Brushwell', {width: 390, height: 844});
for (const [h, f] of [['#/recipes/review', 'feed-phone'], ['#/recipe/' + RID, 'review-phone'], ['#/new/review', 'write-phone']]) {
  await M.goto(B + '/' + h); await M.waitForTimeout(1500); await M.screenshot({path: `${OUT}/${f}.png`, fullPage: true});
}
await M.goto(pageUrl); await M.waitForSelector('#reviews'); await M.locator('#reviews').screenshot({path: OUT + '/paint-page-reviews-phone.png'});
ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
console.log(fails.length ? `${fails.length} failed` : 'all passed', '· screenshots in', OUT);
process.exit(fails.length ? 1 : 0);
