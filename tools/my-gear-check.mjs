// End-to-end check of My collection > Gear against a local site (npm run dev with DEV_LOGIN=1, DEV_SCAN=ok and
// ADMIN_EMAILS=admin@example.test in .dev.vars, migrations 0001-0036 applied). A painter ticks and unticks gear, picks which
// sizes of a brush they own, taps fast on a slow connection, reviews gear they own (the review shows the owned badge), and an admin merges a
// suggestion they own. With --off (run against a local database without table my_gear, after restarting npm run dev)
// it checks the page says the feature is switching on. Screenshots go to the folder given.
// node tools/my-gear-check.mjs [base url] [screenshot folder] [--off]
import {chromium} from 'playwright';
import fs from 'node:fs';
const args = process.argv.slice(2).filter(a => a !== '--off'), OFF = process.argv.includes('--off');
const B = args[0] || 'http://localhost:8787', OUT = args[1] || '/tmp/my-gear-check';
fs.mkdirSync(OUT, {recursive: true});
const b = await chromium.launch({args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
const fails = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const errs = [], RUN = Date.now().toString(36);
async function as(name, vp = {width: 1280, height: 900}, email = '') {
  const ctx = await b.newContext({viewport: vp, deviceScaleFactor: vp.width < 500 ? 2 : 1});
  await ctx.addInitScript(() => { try { localStorage.setItem('pd-seen', '1'); localStorage.setItem('pd-look', 'ink'); localStorage.setItem('pd-gt', '1'); localStorage.setItem('pd-tips-off', '1'); localStorage.setItem('pd-start', 'later'); } catch (e) {} });
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  await pg.goto(B + '/api/auth/dev?name=' + encodeURIComponent(name + ' ' + RUN) + (email ? '&email=' + encodeURIComponent(email) : '') + '&return=/');
  await pg.waitForFunction(() => typeof P !== 'undefined' && P.length > 1000, null, {timeout: 60000});
  return pg;
}
const api = (pg, u, m = 'GET', body) => pg.evaluate(([u, m, body]) => fetch('/api/' + u, {method: m, headers: {'content-type': 'application/json'}, body: body ? JSON.stringify(body) : undefined})
  .then(async r => ({status: r.status, d: await r.json().catch(() => ({}))})), [u, m, body]);
const owned = async pg => (await api(pg, 'me/gear')).d.ids || [];
const until = async (f, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 200)); } return false; };
const row = id => `#mgL [data-mg="${id}"]`;
const ticked = (pg, id) => pg.getAttribute(row(id), 'aria-pressed').then(v => v === 'true');

if (OFF) {
  // Before migration 0035: reads say unavailable, writes 503, the page explains.
  for (const [vp, tag] of [[{width: 390, height: 844}, 'phone'], [{width: 1280, height: 900}, 'desktop']]) {
    const pg = await as('Off ' + tag, vp);
    const g = await api(pg, 'me/gear');
    ok(g.status === 200 && g.d.unavailable === true && g.d.ids.length === 0, `${tag}: GET /api/me/gear says unavailable`);
    ok((await api(pg, 'me/gear/wn-series-7-miniature', 'PUT')).status === 503, `${tag}: ticking is refused with 503`);
    await pg.goto(B + '/#/mygear');
    await pg.waitForSelector('#v-mygear .colh');
    await pg.waitForFunction(() => /switch on shortly/.test(document.querySelector('#v-mygear').textContent), null, {timeout: 15000});
    ok(true, `${tag}: the Gear tab says it will switch on shortly`);
    const rv = await api(pg, 'recipes?kind=review&type=gear&limit=5'), r1 = rv.d.recipes?.[0];
    ok(rv.status === 200 && (!r1 || (await api(pg, 'recipes/' + r1.id)).status === 200), `${tag}: gear reviews still load without the table`);
    await pg.screenshot({path: `${OUT}/my-gear-off-${tag}.png`});
  }
} else {
  // 1. The toggle: Gear is the third side and #/collection comes back to it.
  const A = await as('Gear Owner');
  await A.goto(B + '/#/paints');
  await A.waitForSelector('.coltg');
  ok((await A.locator('.coltg .btn').allTextContents()).join('|') === 'Paints|Models|Gear', 'My collection toggle reads Paints | Models | Gear');
  await A.click('.coltg >> text=Gear');
  await A.waitForSelector('#mgL [data-mg]');
  ok(await A.evaluate(() => location.hash) === '#/mygear' && await A.evaluate(() => localStorage.getItem('pd-col')) === 'gear', 'Gear opens #/mygear and is remembered');
  ok(await A.locator('#nav a.on[data-v="list"]').count() === 1, 'the Paints nav button stays highlighted');
  await A.goto(B + '/#/wheel'); await A.goto(B + '/#/collection');
  await A.waitForFunction(() => location.hash === '#/mygear');
  ok(true, '#/collection goes back to Gear');
  await A.waitForSelector('#mgL [data-mg]');
  const L = (await api(A, 'gear')).d.items;
  ok(await A.locator('#mgL [data-mg]').count() === L.length, `every item on the gear list (${L.length}) has a tick row`);
  ok((await A.textContent('#mgOwn')).includes('Nothing here yet'), 'with nothing ticked, Your gear invites adding');

  // 2. Tick two, reload, still ticked; untick one.
  const T1 = 'wn-series-7-miniature', T2 = 'redgrass-rgg360';
  await A.click(row(T1)); await A.click(row(T2));
  ok(await ticked(A, T1) && await ticked(A, T2), 'ticks show at once');
  ok(await until(async () => (await owned(A)).length === 2), 'both ticks saved');
  await A.reload(); await A.waitForSelector('#mgL [data-mg]');
  ok(await ticked(A, T1) && await ticked(A, T2), 'after a reload both are still ticked');
  const own = await A.textContent('#mgOwn');
  ok(own.includes('2 items') && own.includes('Series 7 Miniature') && own.includes('Brushes') && own.includes('Painting handles'), 'Your gear lists both, by kind');
  ok(await A.locator(`#mgOwn a[href="/gear/${T1}"]`).count() === 1 && await A.locator(`#mgOwn a[href="#/new/review?gear=${T1}"]`).count() === 1, 'each owned item links to its page and to Review');
  await A.click(row(T2));
  ok(await until(async () => { const o = await owned(A); return o.length === 1 && o[0] === T1; }), 'unticking removes it on the server');
  ok(!(await A.textContent('#mgOwn')).includes('RGG'), 'and from Your gear');

  // 2b. Sizes: an owned brush with a size list asks which ones; picks save in the list's order and survive a reload.
  const sz = async id => (await api(A, 'me/gear')).d.sizes?.[id] || [];
  const chip = z => `#mgOwn [data-mgs="${T1}"] [data-sz="${z}"]`;
  const G1 = L.find(x => x.id === T1);
  ok((await api(A, 'me/gear')).d.sized === true && G1.s?.length > 3, `the gear list gives ${T1} ${G1.s?.length} sizes and sizes are on`);
  ok(await A.locator(`#mgOwn [data-mgs="${T1}"] .mgsb`).count() === G1.s.length && (await A.textContent(`#mgOwn [data-mgs="${T1}"]`)).includes('Which do you have?'), 'Your gear shows a button per size and asks which');
  ok(await A.locator(`#mgOwn [data-mgs="${T2}"]`).count() === 0, 'an item with no size list shows no size buttons');
  await A.click(chip('1')); await A.click(chip('0'));
  ok(await until(async () => JSON.stringify(await sz(T1)) === '["0","1"]'), 'tapping 1 then 0 saves ["0","1"], in the list\'s order');
  await A.reload(); await A.waitForSelector('#mgL [data-mg]');
  ok(await A.getAttribute(chip('0'), 'aria-pressed') === 'true' && await A.getAttribute(chip('1'), 'aria-pressed') === 'true' && await A.getAttribute(chip('2'), 'aria-pressed') === 'false', 'after a reload 0 and 1 show picked, 2 doesn\'t');
  ok(!(await A.textContent(`#mgOwn [data-mgs="${T1}"]`)).includes('Which do you have?'), 'and it stops asking which');
  await A.click(chip('1'));
  ok(await until(async () => JSON.stringify(await sz(T1)) === '["0"]'), 'tapping 1 again drops it');
  ok((await api(A, 'me/gear/' + T1, 'PUT', {sizes: ['7/0']})).status === 400 && JSON.stringify(await sz(T1)) === '["0"]', 'a size not on the list is refused (400) and nothing changes');
  ok((await api(A, 'me/gear/' + T1, 'PUT')).status === 200 && JSON.stringify(await sz(T1)) === '["0"]', 'a PUT with no body keeps the sizes');
  ok((await api(A, 'me/gear/' + T2, 'PUT', {sizes: ['0']})).status === 400, 'sizes on an item with no size list are refused (400)');
  let m = 0, open = 0, peak = 0;
  await A.route('**/api/me/gear/**', async r => { const d = [700, 20, 300][m++ % 3]; open++; peak = Math.max(peak, open); await new Promise(x => setTimeout(x, d)); await r.continue(); open--; });
  for (const z of ['2', '3', '2', '000', '3']) await A.click(chip(z));
  ok(await until(async () => open === 0 && JSON.stringify(await sz(T1)) === '["000","0"]', 20000), 'fast size taps on a slow connection end as ["000","0"]');
  ok(peak === 1, 'one size save per item is in flight at a time');
  await A.unroute('**/api/me/gear/**');
  await A.fill('#mgQ', 'ps-289');
  ok(await A.isVisible(row('mr-hobby-procon-boy')) && await A.locator('#mgL .mgr:not([hidden])').count() < 5, 'search finds an item by one of its models (PS-289)');
  await A.fill('#mgQ', '');
  await A.screenshot({path: OUT + '/my-gear-sizes-desktop.png'});
  await A.click(row(T1));
  ok(await until(async () => !(await owned(A)).includes(T1)), 'unticking the brush removes it');
  await A.click(row(T1));
  ok(await until(async () => (await owned(A)).includes(T1)) && (await sz(T1)).length === 0, 'ticking it again starts with no sizes');

  // 3. Search hides rows without rebuilding them.
  const first = await A.$(row(T1));
  await A.fill('#mgQ', 'series 7');
  const vis = await A.locator('#mgL .mgr:not([hidden])').count();
  ok(vis >= 1 && vis < 10 && await A.isVisible(row(T1)), `search "series 7" narrows to ${vis} rows`);
  ok(await first.evaluate(e => e.isConnected), 'search keeps the same row elements');
  await A.fill('#mgQ', 'zzzz nothing');
  ok(await A.isVisible('#mgNone'), 'no match says Nothing matches');
  await A.fill('#mgQ', '');
  ok(await A.locator('#mgL .mgr:not([hidden])').count() === L.length, 'clearing the search shows everything again');

  // 4. Rapid taps on a slow, out-of-order connection end in the last state asked for.
  const R = 'iwata-ninja-jet';
  let n = 0, busy = 0, most = 0;
  await A.route('**/api/me/gear/**', async r => { const d = [900, 50, 400, 10, 300][n++ % 5]; busy++; most = Math.max(most, busy); await new Promise(x => setTimeout(x, d)); await r.continue(); busy--; });
  const idle = () => new Promise(r => setTimeout(r, 1500)).then(() => busy === 0);
  for (let i = 0; i < 5; i++) await A.click(row(R));
  ok(await ticked(A, R), 'after 5 fast taps the row shows ticked');
  ok(await until(async () => await idle() && (await owned(A)).includes(R)), 'the server ends ticked (5 taps)');
  for (let i = 0; i < 3; i++) await A.click(row(R));
  ok(await until(async () => await idle() && !(await owned(A)).includes(R)), 'the server ends unticked after 3 more taps');
  ok(most === 1, 'only one save per item is in flight at a time');
  ok(!await ticked(A, R), 'and the row still shows unticked');
  await A.unroute('**/api/me/gear/**');

  // 5. A failed save puts the tick back and says why.
  await A.route('**/api/me/gear/**', r => r.fulfill({status: 500, contentType: 'application/json', body: '{"error":"Server error"}'}));
  await A.click(row(R));
  await A.waitForFunction(() => document.querySelector('#mgErr').textContent.length > 0);
  ok(!await ticked(A, R) && (await A.textContent('#mgErr')).includes('Server error'), 'a failed save unticks the row and shows the error');
  await A.unroute('**/api/me/gear/**');
  ok((await api(A, 'me/gear/not-on-the-list', 'PUT')).status === 400, 'an id not on the gear list is refused (400)');
  ok((await api(A, 'me/gear/' + T1, 'PUT')).status === 200 && (await owned(A)).length === 1, 'ticking twice is harmless');
  ok((await api(A, 'me/gear/' + T2, 'DELETE')).status === 200, 'unticking something not owned is harmless');
  const X = await A.context().request.put(B + '/api/me/gear/' + T2, {headers: {Origin: 'https://evil.example'}});
  ok(X.status() === 403, 'a write from another site is refused (403)');
  const anon = await (await b.newContext()).request.get(B + '/api/me/gear');
  ok(anon.status() === 401, 'signed out, GET /api/me/gear needs sign-in');

  // 6. Screenshots of the Gear tab.
  await A.click(row(L.find(x => x.c === 'cutter').id));
  await A.click(row(L.find(x => x.c === 'airbrush').id));
  await until(async () => (await owned(A)).length === 3);
  await A.reload(); await A.waitForSelector('#mgL [data-mg]');
  await A.evaluate(() => scrollTo(0, 0));
  await A.screenshot({path: OUT + '/my-gear-desktop.png'});
  await A.screenshot({path: OUT + '/my-gear-desktop-full.png', fullPage: true});
  const Ph = await as('Gear Phone', {width: 390, height: 844});
  await api(Ph, 'me/gear/' + T1, 'PUT'); await api(Ph, 'me/gear/' + L.find(x => x.c === 'palette').id, 'PUT');
  await Ph.goto(B + '/#/mygear'); await Ph.waitForSelector('#mgL [data-mg]');
  ok(await Ph.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll at 390px');
  await Ph.screenshot({path: OUT + '/my-gear-phone.png'});
  await Ph.screenshot({path: OUT + '/my-gear-phone-full.png', fullPage: true});
  await Ph.fill('#mgQ', 'brush');
  await Ph.screenshot({path: OUT + '/my-gear-phone-search.png'});
  await Ph.goto(B + '/#/paints'); await Ph.waitForSelector('.coltg');
  await Ph.screenshot({path: OUT + '/my-gear-phone-toggle.png', clip: {x: 0, y: 0, width: 390, height: 300}});

  // 7. A gear review by someone who owns it shows the badge; by someone who doesn't, no badge.
  const rv = await api(A, 'recipes', 'POST', {kind: 'review', title: 'My go-to detail brush', summary: 'Keeps its point.', meta: {rating: 5, gear: {id: T1}}, visibility: 'public'});
  ok(rv.status === 201, 'the owner reviews the brush');
  const N = await as('Gear Borrower');
  const rv2 = await api(N, 'recipes', 'POST', {kind: 'review', title: 'Tried a friend\'s', meta: {rating: 4, gear: {id: T1}}, visibility: 'public'});
  const V = await as('Gear Reader');
  const one = id => api(V, 'recipes/' + id).then(r => r.d.recipe);
  ok((await one(rv.d.recipe.id)).owned === true && (await one(rv2.d.recipe.id)).owned === false, 'owned is true only for the reviewer who has it ticked');
  const feed = (await api(V, 'recipes?kind=review&gear=' + T1 + '&limit=50')).d.recipes;
  ok(feed.find(r => r.id === rv.d.recipe.id)?.owned === true && feed.find(r => r.id === rv2.d.recipe.id)?.owned === false, 'the reviews feed agrees');
  await V.goto(B + '/#/recipe/' + rv.d.recipe.id);
  await V.waitForSelector('.rvcard');
  ok((await V.textContent('.rvcard')).includes('✓ In their collection'), 'the review page shows ✓ In their collection');
  await V.screenshot({path: OUT + '/my-gear-owned-badge.png'});
  await V.goto(B + '/#/recipe/' + rv2.d.recipe.id);
  await V.waitForSelector('.rvcard');
  ok(!(await V.textContent('.rvcard')).includes('In their collection'), 'a review by someone who doesn\'t own it has no badge');
  await A.goto(B + '/#/new/review?gear=redgrass-rgg360'); await A.waitForSelector('.rvpick');
  ok(!(await A.textContent('.rvpick')).includes('In your collection'), 'the review form shows no badge for gear you don\'t own');
  await A.goto(B + '/#/mygear'); await A.waitForSelector('#mgL [data-mg]');
  await A.click(row(T2)); await until(async () => (await owned(A)).includes(T2));
  await A.goto(B + '/#/new/review?gear=redgrass-rgg360'); await A.waitForSelector('.rvpick');
  ok((await A.textContent('.rvpick')).includes('In your collection'), 'and ✓ In your collection once it is ticked');

  // 8. Merging a suggestion moves who owns it.
  const S = await as('Gear Suggester');
  const s1 = (await api(S, 'gear', 'POST', {n: 'Wet Palette Deluxe ' + RUN, b: 'Testco', c: 'palette'})).d.item;
  const s2 = (await api(S, 'gear', 'POST', {n: 'Handle Thing ' + RUN, b: 'Testco', c: 'handle'})).d.item;
  ok((await api(S, 'me/gear/' + s1.id, 'PUT')).status === 200 && (await api(S, 'me/gear/' + s2.id, 'PUT')).status === 200, 'a painter can tick their own pending suggestions');
  await api(S, 'me/gear/' + T2, 'PUT');
  await S.goto(B + '/#/mygear'); await S.waitForSelector('#mgL [data-mg]');
  ok((await S.textContent('#mgOwn')).includes('Wet Palette Deluxe'), 'a pending suggestion shows in Your gear');
  ok((await api(V, 'me/gear/' + s1.id, 'PUT')).status === 400, 'someone else can\'t tick another painter\'s pending suggestion');
  const M = await as('Gear Admin', {width: 1280, height: 900}, 'admin@example.test');
  const into = L.find(x => x.c === 'palette').id;
  ok((await api(M, 'admin/gear/' + s1.id, 'PUT', {action: 'merge', into})).status === 200, 'admin merges suggestion 1 into a listed palette');
  ok((await api(M, 'admin/gear/' + s2.id, 'PUT', {action: 'merge', into: T2})).status === 200, 'admin merges suggestion 2 into an item the painter already owns');
  const after = await owned(S);
  ok(after.includes(into) && !after.includes(s1.id), 'ownership moved onto the listed palette');
  ok(!after.includes(s2.id) && after.filter(x => x === T2).length === 1, 'owning both leaves one row, no copy');

  // 9. Deleting the account clears its gear.
  const Dl = await as('Gear Leaver');
  await api(Dl, 'me/gear/' + T1, 'PUT');
  ok((await api(Dl, 'me', 'DELETE')).status === 200, 'account with gear deletes cleanly');
}

ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
console.log(fails.length ? `${fails.length} failed` : `all passed · screenshots in ${OUT}`);
process.exit(fails.length ? 1 : 0);
