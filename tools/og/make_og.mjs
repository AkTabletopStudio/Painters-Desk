// Re-renders the social link preview (og:image / twitter:image) from the live site data,
// so the paint, brand and theme numbers on it always match data.js, app.js and index.html.
//
//   node tools/og/make_og.mjs           render if anything changed, then point the tags at it
//   node tools/og/make_og.mjs --check   only report whether a re-render is needed (exit 1 if so)
//   node tools/og/make_og.mjs --force   render even if nothing changed
//
// The image gets a new name (icons/og-image-<hash>.jpg) whenever its inputs change, because
// Facebook, Discord, X and iMessage cache preview images by URL. The hash covers the counts,
// the wheel dots, this template and the Ink artwork it uses, so editing any of them re-renders.
// icons/og-image.json records what the current image shows; tools/check_counts.mjs reads it.
// Needs Playwright with Chromium (preinstalled in Claude sessions; the GitHub Action installs it).
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { paintRows, read, siteCounts } from '../site_counts.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const args = new Set(process.argv.slice(2));
const TEMPLATE = 'tools/og/og-card.html';
// Files the card loads; a change to any of them changes the picture.
const ASSETS = ['fonts/zen-old-mincho-700.woff2', 'fonts/rubik-400.woff2', 'fonts/rubik-700.woff2',
  'themes/ink-washi.svg', 'themes/ink-mountains.svg', 'themes/ink-shore.svg', 'themes/ink-line.svg', 'icons/themes/ink.svg'];
// Files whose image link is rewritten. index.html carries the home page tags, seo.js every Worker page.
const LINKED = ['index.html', 'worker/seo.js'];

const counts = siteCounts();

// Wheel dots: chromatic paints only (greys and near-blacks/whites would pile up in the middle),
// thinned evenly to about 1500 so the wheel stays readable. [hue 0-1, lightness, saturation, hex].
function dots() {
  const all = [];
  for (const { h } of paintRows()) {
    if (!/^#[0-9a-f]{6}$/i.test(h)) continue;
    const r = parseInt(h.slice(1, 3), 16) / 255, g = parseInt(h.slice(3, 5), 16) / 255, b = parseInt(h.slice(5, 7), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, L = (mx + mn) / 2;
    if (!d) continue;
    let H = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    H = ((H * 60 + 360) % 360) / 360;
    const S = d / (1 - Math.abs(2 * L - 1));
    if (S < 0.25 || L < 0.12 || L > 0.9) continue;
    all.push([+H.toFixed(4), +L.toFixed(4), +S.toFixed(4), h.toLowerCase()]);
  }
  const step = Math.max(1, all.length / 1500), out = [];
  for (let i = 0; i < all.length && out.length < 1500; i += step) out.push(all[Math.floor(i)]);
  return out;
}

const D = dots();
const fmt = n => n.toLocaleString('en');
const html = read(TEMPLATE).replace('__DOTS__', JSON.stringify(D))
  .replace('__PAINTS__', fmt(counts.paints)).replace('__BRANDS__', fmt(counts.brands)).replace('__THEMES__', fmt(counts.themes));
const hash = createHash('sha256').update(html);
for (const f of ASSETS) hash.update(readFileSync(join(ROOT, f)));
const id = hash.digest('hex').slice(0, 8), file = `og-image-${id}.jpg`;

let meta = null;
try { meta = JSON.parse(read('icons/og-image.json')) } catch { }
const linked = LINKED.every(f => read(f).includes('/icons/' + file));
const fresh = meta && meta.file === file && existsSync(join(ROOT, 'icons', file)) && linked;

if (args.has('--check')) {
  console.log(fresh ? `Share image is up to date (icons/${file}).` : `Share image needs a re-render (would be icons/${file}): run node tools/og/make_og.mjs`);
  process.exit(fresh ? 0 : 1);
}
if (fresh && !args.has('--force')) { console.log(`Share image is up to date (icons/${file}).`); process.exit(0) }

// Render: serve the repo over http (the card loads /fonts, /themes and /icons like the site does).
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const MIME = { '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.html': 'text/html', '.png': 'image/png' };
const srv = createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/__og.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(html) }
  const f = normalize(join(ROOT, u));
  if (!f.startsWith(ROOT) || !ASSETS.includes(u.slice(1))) { r.writeHead(404); return r.end() }
  r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f));
});
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(`http://127.0.0.1:${srv.address().port}/__og.html`);
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  const missing = await page.evaluate(() => ['Zen Old Mincho', 'Rubik'].filter(f => !document.fonts.check(`700 20px "${f}"`)));
  if (missing.length) throw new Error('fonts did not load: ' + missing.join(', '));
  await page.waitForTimeout(300);
  writeFileSync(join(ROOT, 'icons', file), await page.screenshot({ type: 'jpeg', quality: 88 }));
} finally { await browser.close(); srv.close() }

// Point the tags at the new image. Any older og-image-*.jpg link is replaced.
for (const f of LINKED) {
  const s = read(f), t = s.replace(/\/icons\/og-image-[\w-]+\.jpg/g, '/icons/' + file);
  if (!t.includes('/icons/' + file)) throw new Error(`${f}: no og-image link found to update`);
  if (t !== s) writeFileSync(join(ROOT, f), t);
}
// Keep the image it replaces (shares made in the last few days may still fetch it) and
// drop the one before that, if this script made it. Hand-made dated images are never deleted.
const prev = meta && meta.file !== file ? meta.file : meta?.previous ?? null;
if (meta?.previous && meta.previous !== prev && meta.previous !== file && /^og-image-[0-9a-f]{8}\.jpg$/.test(meta.previous)) {
  try { unlinkSync(join(ROOT, 'icons', meta.previous)) } catch { }
}
writeFileSync(join(ROOT, 'icons/og-image.json'), JSON.stringify({ file, ...counts, dots: D.length, previous: prev, made: new Date().toISOString().slice(0, 10) }, null, 2) + '\n');
console.log(`Rendered icons/${file}: ${fmt(counts.paints)} paints, ${counts.brands} brands, ${counts.themes} themes.`);
