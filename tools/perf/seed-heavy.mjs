// Fills a local database (npm run dev with DEV_LOGIN=1) with a heavy signed-in painter, like the site's real power users:
// ~470 owned paints, 60 on the shopping list, 80 backlog entries, 40 mixes, 12 custom paints, 30 recipes/tutorials,
// plus 4 other painters with 15 shared recipes each. Speed checks signed out never run the collection features
// (What can I paint?, Suggested paints, paint sets), which is where the Paints and Guides freezes were.
// node seed-heavy.mjs [base url]
import {chromium} from 'playwright';
const B = process.argv[2] || 'http://localhost:8787';
const b = await chromium.launch({args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
async function as(name, fn, arg) {
  const ctx = await b.newContext(); const pg = await ctx.newPage();
  await pg.goto(B + '/api/auth/dev?name=' + encodeURIComponent(name) + '&return=/');
  await pg.waitForFunction(() => typeof P !== 'undefined' && P.length > 1000, null, {timeout: 60000});
  console.log(name, JSON.stringify(await pg.evaluate(fn, arg)).slice(0, 200)); await ctx.close();
}
await as('Big Collector', async () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pick = n => { const o = new Set(); while (o.size < n) o.add(P[Math.floor(rnd() * P.length)].k); return [...o]; };
  const hex = () => '#' + Math.floor(rnd() * 0xffffff).toString(16).padStart(6, '0');
  const j = (u, m, body) => fetch('/api/' + u, {method: m, headers: {'content-type': 'application/json'}, body: JSON.stringify(body)}).then(r => r.status);
  // Whole ranges, like a real collector, then scattered paints.
  const own = new Set(); for (const g of [...new Set(P.map(p => p.g))].slice(0, 6)) P.filter(p => p.g === g).forEach(p => own.size < 450 && own.add(p.k));
  pick(150).forEach(k => own.add(k)); for (let i = 0; i < P.length && own.size < 470; i += 67) own.add(P[i].k);
  const out = {own: own.size, coll: await j('collection', 'PUT', {add: [...own]}), wants: await j('wants', 'PUT', {add: pick(60)})};
  for (let i = 0; i < 80; i++) await j('backlog', 'POST', {game: 'Warhammer 40,000', faction: ['Orks', 'Necrons', 'Space Marines', 'Tyranids'][i % 4], name: 'Unit ' + i, qty: 5 + i % 10, stages: {built: 2, primed: 1}, paints: pick(6)});
  for (let i = 0; i < 40; i++) { const k = pick(2); await j('mixes', 'POST', {name: 'Mix ' + i, hex: hex(), parts: [{k: k[0], parts: 1}, {k: k[1], parts: 2}]}); }
  for (let i = 0; i < 12; i++) await j('custom', 'POST', {name: 'Custom ' + i, hex: hex(), brand: 'Home brew'});
  for (let i = 0; i < 20; i++) await j('recipes', 'POST', {kind: 'recipe', title: 'My recipe ' + i, public: true, steps: pick(5).map((k, n) => ({title: 'Step ' + n, text: 'Thin coat', image: '', mix: [{k, parts: 1}]}))});
  for (let i = 0; i < 10; i++) await j('recipes', 'POST', {kind: 'tutorial', title: 'My tutorial ' + i, public: true, meta: {level: '', time: '2h', model: 'Marine'}, steps: Array.from({length: 8}, (_, n) => ({title: 'Step ' + n, text: 'Do the thing. '.repeat(20), image: '', mix: pick(2).map(k => ({k, parts: 1}))}))});
  return out;
});
for (const n of ['Alice Brush', 'Bob Wash', 'Cara Glaze', 'Dan Drybrush']) await as(n, async () => {
  const pick = n => Array.from({length: n}, () => P[Math.floor(Math.random() * P.length)].k);
  const j = (u, m, body) => fetch('/api/' + u, {method: m, headers: {'content-type': 'application/json'}, body: JSON.stringify(body)}).then(r => r.status);
  const own = await j('collection', 'PUT', {add: pick(200)});
  for (let i = 0; i < 15; i++) await j('recipes', 'POST', {kind: i % 3 ? 'recipe' : 'tutorial', title: 'Shared ' + i, public: true, meta: {level: '', time: '1h', model: 'Knight'}, steps: Array.from({length: 6}, (_, n) => ({title: 'S' + n, text: 'Layer it up. '.repeat(10), image: '', mix: pick(2).map(k => ({k, parts: 1}))}))});
  return {own};
});
await b.close();
