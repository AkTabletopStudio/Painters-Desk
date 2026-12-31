// Social links on public profiles, in a real browser against a local site (npm run dev with DEV_LOGIN=1, and
// DEV_SCAN=ok so the commission photo uploads, in .dev.vars). A painter types four links on the account page (one
// without https://), sees each row's icon follow what they type, saves, gets the worker's error for a bad link in the
// same message line, and opens their profile: one round icon button per link, then the same icons on their
// commission listing's links. A second painter saves the way a page cached from before the list does (one link)
// and gets one icon. Screenshots of the profile and the account page, desktop 1280 and phone 390, in Japanese Ink.
// node tools/profile-socials-check.mjs [base url] [screenshot folder]
import {chromium, devices} from 'playwright';
import fs from 'node:fs';
const B = process.argv[2] || 'http://localhost:8787', OUT = (process.argv[3] || '/tmp/profile-socials-check').replace(/\/?$/, '/');
fs.mkdirSync(OUT, {recursive: true});
const b = await chromium.launch();
const fails = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const errs = [], RUN = Date.now().toString(36);
const LINKS = [
  ['instagram.com/inkandbrush.minis', 'Instagram', 'https://instagram.com/inkandbrush.minis'],
  ['https://youtu.be/dQw4w9WgXcQ', 'YouTube', 'https://youtu.be/dQw4w9WgXcQ'],
  ['https://twitter.com/inkandbrush', 'X', 'https://twitter.com/inkandbrush'],
  ['https://inkandbrush-minis.example/gallery', 'Website', 'https://inkandbrush-minis.example/gallery'],
];
const LOOK = () => { try { for (const [k, v] of [['pd-seen', '1'], ['pd-look', 'ink'], ['pd-gt', '1'], ['pd-tips-off', '1'], ['pd-start', 'later'], ['pd-nofab', '1']]) localStorage.setItem(k, v); } catch (e) {} };

async function page(ctx, tag) {
  await ctx.addInitScript(LOOK);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(tag + ': ' + e.message));
  return pg;
}
const iconTitles = pg => pg.$$eval('#pLinks .slic', a => a.map(s => s.title));
const inputs = pg => pg.$$eval('#pLinks input', a => a.map(i => i.value));

// Painter one: types the links on the account page.
const desk = await b.newContext({viewport: {width: 1280, height: 900}});
let pg = await page(desk, 'desktop');
await pg.goto(B + '/api/auth/dev?name=' + encodeURIComponent('Ink and Brush ' + RUN) + '&return=/');
await pg.goto(B + '/#/account');
await pg.waitForSelector('#pLinks input');
ok((await inputs(pg)).join() === '', 'a painter with no links sees one empty row');
for (const [i, [typed, name]] of LINKS.entries()) {
  const box = pg.locator('#pLinks input').nth(i);
  if (i) {
    await pg.click('#pLinks [data-add]');
    ok(await box.evaluate(n => n === document.activeElement), `"+ Add a link" puts the cursor in new row ${i + 1}`);
  }
  await box.pressSequentially(typed, {delay: 2});
  ok((await iconTitles(pg))[i] === name, `row ${i + 1} shows the ${name} icon as it is typed`);
}
for (let i = 4; i < 8; i++) await pg.click('#pLinks [data-add]');
ok(!(await pg.$('#pLinks [data-add]')), 'no "+ Add a link" once there are 8 rows');
for (let i = 7; i >= 4; i--) await pg.locator('#pLinks .slrow button').nth(i).click();
ok((await pg.$$('#pLinks .slrow')).length === 4 && (await inputs(pg)).join('\n') === LINKS.map(l => l[0]).join('\n'), 'removing the four empty rows keeps the four links');
await pg.locator('#pLinks .slrow').first().screenshot({path: OUT + 'account-row-desktop.png'});

await pg.click('#pLinks [data-add]');
await pg.locator('#pLinks input').nth(4).fill('mailto:me@example.com');
await pg.click('#pSave');
await pg.waitForFunction(() => document.getElementById('pMsg').className === 'err', null, {timeout: 10000});
ok(/http/.test(await pg.textContent('#pMsg')), `a bad link shows the worker's error: "${await pg.textContent('#pMsg')}"`);
await pg.locator('#pLinks .slrow button').nth(4).click();
await pg.click('#pSave');
await pg.waitForFunction(() => document.getElementById('pMsg').textContent === 'Saved.', null, {timeout: 10000});
ok((await inputs(pg)).join('\n') === LINKS.map(l => l[2]).join('\n'), 'saved links come back with https:// added to the typed domain');
const me = await pg.evaluate(() => fetch('/api/me').then(r => r.json()).then(d => d.user));
ok(JSON.stringify(me.links) === JSON.stringify(LINKS.map(l => l[2])) && me.link === LINKS[0][2], '/api/me sends links, with link as the first one');
await pg.locator('.panel', {has: pg.locator('#pLinks')}).screenshot({path: OUT + 'account-desktop.png'});

// A listed commission listing with two links, to see their icons too.
const photo = await pg.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = c.height = 400;
  const g = c.getContext('2d'); g.fillStyle = '#c0332a'; g.fillRect(0, 0, 400, 400); g.fillStyle = '#16161a'; g.fillRect(100, 100, 200, 200);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg'));
  return fetch('/api/images', {method: 'POST', headers: {'Content-Type': 'image/jpeg'}, body: blob}).then(r => r.json()).then(d => d.id);
});
const cm = await pg.evaluate(p => fetch('/api/me/commission', {method: 'PUT', headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({listed: true, open: true, pitch: 'Tabletop to display quality.', styles: '', price: '', turnaround: '', links: ['https://www.etsy.com/shop/inkandbrush', 'https://ko-fi.com/inkandbrush'], photos: [p], contact: false})}).then(r => r.status), photo);
ok(cm === 200, 'commission listing saved');

await pg.click('a[href^="#/u/"]');
await pg.waitForSelector('.socl .soc');
const socs = await pg.$$eval('.socl .soc', a => a.map(n => {
  const r = n.getBoundingClientRect();
  return {href: n.getAttribute('href'), label: n.getAttribute('aria-label'), title: n.title, target: n.target, rel: n.rel, w: r.width, h: r.height, svgHidden: n.querySelector('svg')?.getAttribute('aria-hidden')};
}));
ok(socs.length === 4, `${socs.length} icon buttons on the profile`);
socs.forEach((s, i) => {
  const want = `${LINKS[i][1]}: ${LINKS[i][2].replace(/^https?:\/\/(www\.)?/, '')}`;
  ok(s.href === LINKS[i][2] && s.label === want && s.title === want, `button ${i + 1}: "${s.label}"`);
  ok(s.target === '_blank' && s.rel === 'noopener nofollow ugc' && s.svgHidden === 'true', `button ${i + 1} opens a new tab with rel noopener nofollow ugc, icon hidden from screen readers`);
  ok(s.w >= 40 && s.h >= 40, `button ${i + 1} is ${s.w}x${s.h}px`);
});
const cmIcons = await pg.$$eval('.cmp a.btn[target=_blank]', a => a.map(n => [!!n.querySelector('svg.si'), n.textContent.trim()]));
ok(cmIcons.length === 2 && cmIcons.every(c => c[0]), `commission links have icons: ${cmIcons.map(c => c[1]).join(', ')}`);
const profileURL = pg.url();
// The icon buttons in every theme (Paint Pot is no data-look), for a look at contrast.
fs.mkdirSync(OUT + 'themes', {recursive: true});
for (const look of ['', 'cyber', 'grim', 'forest', 'dwarf', 'abyss', 'arcane', 'frost', 'infernal', 'bench', 'ink', 'desert', 'lab', 'steam', 'egypt', 'void', 'classic', 'classicd']) {
  await pg.evaluate(l => { if (l) document.documentElement.dataset.look = l; else delete document.documentElement.dataset.look; }, look);
  await pg.waitForTimeout(150);
  await pg.locator('.socl').screenshot({path: `${OUT}themes/${look || 'paintpot'}.png`});
}
await pg.evaluate(() => { document.documentElement.dataset.look = 'ink'; });
await pg.screenshot({path: OUT + 'profile-desktop.png'});
await pg.screenshot({path: OUT + 'profile-desktop-full.png', fullPage: true});
await pg.hover('.socl .soc');
await pg.waitForTimeout(200);
await pg.locator('.prof').screenshot({path: OUT + 'profile-desktop-hover.png'});

// The same painter on a phone.
const phone = await b.newContext({...devices['iPhone 13'], storageState: await desk.storageState()});
const ph = await page(phone, 'phone');
await ph.goto(profileURL);
await ph.waitForSelector('.socl .soc');
const pw = await ph.$$eval('.socl .soc', a => a.map(n => n.getBoundingClientRect().width));
ok(ph.viewportSize().width === 390 && pw.length === 4 && pw.every(w => w >= 40), `phone 390px: 4 buttons, ${pw[0]}px wide`);
await ph.screenshot({path: OUT + 'profile-phone.png'});
await ph.screenshot({path: OUT + 'profile-phone-full.png', fullPage: true});
await ph.goto(B + '/#/account');
await ph.waitForSelector('#pLinks input');
await ph.locator('.panel', {has: ph.locator('#pLinks')}).screenshot({path: OUT + 'account-phone.png'});

// Painter two saves the way an older cached page does: one link, no links field.
const old = await b.newContext({viewport: {width: 1280, height: 900}});
const op = await page(old, 'old');
await op.goto(B + '/api/auth/dev?name=' + encodeURIComponent('Old Page ' + RUN) + '&return=/');
const st = await op.evaluate(async () => {
  const {user} = await fetch('/api/me').then(r => r.json());
  return fetch('/api/me/profile', {method: 'PUT', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({name: user.name, bio: '', link: 'https://www.instagram.com/oldpage', favourites: []})}).then(r => r.json());
});
ok(JSON.stringify(st.user.links) === '["https://www.instagram.com/oldpage"]' && st.user.link === 'https://www.instagram.com/oldpage', 'an old-page save of one link reads back as a one-item list');
await op.goto(B + '/#/u/' + st.user.id);
await op.waitForSelector('.socl .soc');
const one = await op.$$eval('.socl .soc', a => a.map(n => n.getAttribute('aria-label')));
ok(one.length === 1 && one[0] === 'Instagram: instagram.com/oldpage', `old single link shows one icon: "${one[0]}"`);
await op.locator('.prof').screenshot({path: OUT + 'profile-old-single-link.png'});

ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
console.log(`\nscreenshots in ${OUT}`);
console.log(fails.length ? `${fails.length} failed` : 'all passed');
process.exit(fails.length ? 1 : 0);
