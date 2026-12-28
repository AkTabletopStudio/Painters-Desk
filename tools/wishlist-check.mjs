// End-to-end check of the shareable wishlist link against a local site (npm run dev with DEV_LOGIN=1 in .dev.vars,
// migrations 0001-0037 applied). A painter fills a shopping list and backlog, switches the link on, a signed-out visitor
// opens it, the painter makes a new link (old one stops), switches it off (link stops), and back on (same link).
// Screenshots go to the folder given.
// NODE_PATH=/opt/node-tools/node_modules node tools/wishlist-check.mjs [base url] [screenshot folder]
import {chromium} from 'playwright';
import fs from 'node:fs';
const B = process.argv[2] || 'http://localhost:8787', OUT = process.argv[3] || '/tmp/wishlist-check';
fs.mkdirSync(OUT, {recursive: true});
const b = await chromium.launch({args: ['--no-sandbox']});
const fails = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const errs = [], RUN = Date.now().toString(36);
async function ctxOf(vp) {
  const ctx = await b.newContext({viewport: vp, deviceScaleFactor: vp.width < 500 ? 2 : 1});
  await ctx.addInitScript(() => { try { for (const [k, v] of [['pd-seen', '1'], ['pd-look', 'ink'], ['pd-gt', '1'], ['pd-tips-off', '1'], ['pd-start', 'later'], ['pd-shopd', '1']]) localStorage.setItem(k, v); } catch (e) {} });
  return ctx;
}
const api = (pg, u, m = 'GET', body) => pg.evaluate(([u, m, body]) => fetch('/api/' + u, {method: m, headers: {'content-type': 'application/json'}, body: body ? JSON.stringify(body) : undefined})
  .then(async r => ({status: r.status, d: await r.json().catch(() => ({}))})), [u, m, body]);

for (const [vp, tag] of [[{width: 1280, height: 900}, 'desktop'], [{width: 390, height: 844}, 'phone']]) {
  const ctx = await ctxOf(vp), pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(tag + ': ' + e.message));
  await pg.goto(B + '/api/auth/dev?name=' + encodeURIComponent('Wish ' + tag + ' ' + RUN) + '&return=/');
  await pg.waitForFunction(() => typeof P !== 'undefined' && P.length > 1000, null, {timeout: 60000});
  const keys = await pg.evaluate(() => P.filter(p => p.g === 'A').slice(0, 3).map(p => p.g + '|' + p.c + '|' + p.n));
  ok((await api(pg, 'wants', 'PUT', {add: keys, remove: []})).status === 200, `${tag}: shopping list filled`);
  await api(pg, 'backlog', 'POST', {game: 'Warhammer 40,000', faction: 'Orks', name: 'Boyz', qty: 10, stages: {painted: 4}, notes: 'SECRET NOTE'});
  await api(pg, 'backlog', 'POST', {game: 'Warhammer 40,000', name: 'Finished Dread', qty: 1, stages: {based: 1}});
  ok((await api(pg, 'me/wishlist')).d.on === false, `${tag}: link starts off`);

  await pg.goto(B + '/#/paints');
  await pg.waitForSelector('#shopd .wlsh:not([hidden]) .wlOn', {timeout: 20000});
  await pg.click('#shopd .wlOn');
  await pg.waitForSelector('#shopd .wlUrl', {timeout: 10000});
  const url1 = await pg.inputValue('#shopd .wlUrl');
  ok(/\/w\/[A-Za-z0-9_-]{22}$/.test(url1), `${tag}: switching on shows a link (${url1.replace(/\/w\/.*/, '/w/…')})`);
  await pg.locator('#shopd .wlsh').scrollIntoViewIfNeeded();
  await pg.screenshot({path: `${OUT}/${tag}-share-box.png`});

  // A visitor who isn't signed in.
  const v = await (await ctxOf(vp)).newPage();
  // They have used the site before, so its offline cache (sw.js) is running: it must not keep a copy of the wishlist.
  await v.goto(B + '/');
  await v.waitForFunction(() => navigator.serviceWorker.controller, null, {timeout: 60000});
  let r = await v.goto(url1);
  ok(r.status() === 200, `${tag}: visitor gets 200`);
  const txt = await v.textContent('body');
  ok(txt.includes('painting wishlist') && keys.every(k => txt.includes(k.split('|')[2])), `${tag}: page lists the shopping list paints`);
  ok(txt.includes('Boyz') && txt.includes('6 of 10 still to paint'), `${tag}: page lists Boyz with 6 of 10 left`);
  ok(!txt.includes('Finished Dread'), `${tag}: finished models are left out`);
  ok(!txt.includes('SECRET NOTE'), `${tag}: backlog notes are not shown`);
  ok(/noindex/.test(await v.getAttribute('meta[name=robots]', 'content')), `${tag}: page is noindex`);
  ok(/no-store/.test(r.headers()['cache-control'] || ''), `${tag}: page is not cached`);
  await v.screenshot({path: `${OUT}/${tag}-wishlist-page.png`, fullPage: true});

  // Make a new link: two taps, old link stops.
  await pg.click('#shopd .wlNew');
  await pg.click('#shopd .wlNew');
  await pg.waitForFunction(u => { const i = document.querySelector('#shopd .wlUrl'); return i && i.value !== u }, url1, {timeout: 10000});
  const url2 = await pg.inputValue('#shopd .wlUrl');
  ok((await v.goto(url1)).status() === 404, `${tag}: old link stops after a new one`);
  ok((await v.goto(url2)).status() === 200, `${tag}: new link works`);

  // Off, then on again: same link.
  await pg.click('#shopd .wlOn');
  await pg.waitForFunction(() => !document.querySelector('#shopd .wlUrl'), null, {timeout: 10000});
  r = await v.goto(url2);
  ok(r.status() === 404 && /isn’t shared/.test(await v.textContent('body')), `${tag}: switched-off link shows "isn't shared"`);
  await pg.click('#shopd .wlOn');
  await pg.waitForSelector('#shopd .wlUrl');
  ok(await pg.inputValue('#shopd .wlUrl') === url2, `${tag}: switching back on keeps the same link`);
  ok((await v.goto(url2)).status() === 200, `${tag}: link works again`);
  ok((await v.goto(B + '/w/not-a-real-token-xxxxx')).status() === 404, `${tag}: a made-up token gets 404`);

  // The same box on the backlog.
  await pg.goto(B + '/#/backlog');
  await pg.waitForSelector('#v-backlog .wlsh:not([hidden]) .wlUrl', {timeout: 20000});
  ok(await pg.inputValue('#v-backlog .wlUrl') === url2, `${tag}: backlog shows the same link`);
  await pg.locator('#v-backlog .wlsh').scrollIntoViewIfNeeded();
  await pg.screenshot({path: `${OUT}/${tag}-backlog-box.png`});
  await ctx.close();
}

// Signing out and in as someone else without a page load: the second painter must not see the first one's link.
{
  const ctx = await ctxOf({width: 1280, height: 900}), pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push('two accounts: ' + e.message));
  await pg.addInitScript(() => sessionStorage.setItem('pd-noauto', '1'));
  const join = async who => {
    await pg.evaluate(() => { location.hash = '#/account' });
    await pg.click('#v-account [data-m=up]');
    await pg.fill('#aName', who); await pg.fill('#aEmail', `${who}-${RUN}@example.com`); await pg.fill('#aPw', 'test-password-1');
    await pg.click('#aGo');
    await pg.waitForSelector('#out', {timeout: 20000});
    await pg.evaluate(() => { location.hash = '#/paints' });
    await pg.waitForSelector('#shopd .wlsh:not([hidden]) .wlOn', {timeout: 20000});
  };
  await pg.goto(B + '/#/account');
  await join('first');
  await pg.click('#shopd .wlOn');
  await pg.waitForSelector('#shopd .wlUrl');
  await pg.evaluate(() => { location.hash = '#/account' });
  await pg.click('#out');
  await pg.waitForFunction(() => document.getElementById('acct').textContent === 'Sign in' && location.hash === '#/');
  await join('second');
  ok(!await pg.isChecked('#shopd .wlOn') && !await pg.$('#shopd .wlUrl'), 'a second painter on the same page does not see the first one\'s link');
  await ctx.close();
}
ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
console.log(fails.length ? `${fails.length} failed` : 'all passed');
process.exit(fails.length ? 1 : 0);
