// Checks that every hard-coded "N paints from B brands" on the site matches data.js.
// Run after adding paints:  node tools/check_counts.mjs
// The wheel counter (account.js wCount) and the /paints pages (worker/seo.js) count live,
// so only the static text in index.html and manifest.webmanifest needs this check.
// The share image (icons/og-image-*.jpg) is checked through icons/og-image.json, which
// tools/og/make_og.mjs writes. If it's stale, run:  node tools/og/make_og.mjs
// (a GitHub Action does this on every pull request that touches paints, brands or themes).
import { read, siteCounts } from './site_counts.mjs';
const { paints, brands, themes } = siteCounts();
const want = `${paints.toLocaleString('en')} paints from ${brands} brands`;
console.log('data.js:', want);

let bad = 0;
for (const f of ['index.html', 'manifest.webmanifest']) {
  const s = f === 'index.html' ? read(f).split('<section id="v-changelog"')[0] : read(f); // What's new keeps old figures
  for (const m of s.matchAll(/([\d,]+) (?:miniature )?paints from (\d+) brands/g)) {
    const ok = m[0].replace(' miniature', '') === want;
    if (!ok) { bad++; console.log(`${f}: "${m[0]}" should say "${want}"`) }
  }
}
let og = null;
try { og = JSON.parse(read('icons/og-image.json')) } catch { }
if (!og) { bad++; console.log('icons/og-image.json is missing: run node tools/og/make_og.mjs') }
else if (og.paints !== paints || og.brands !== brands || og.themes !== themes) {
  bad++; console.log(`share image says ${og.paints} paints / ${og.brands} brands / ${og.themes} themes, should be ${paints} / ${brands} / ${themes}: run node tools/og/make_og.mjs`);
}
for (const f of ['index.html', 'worker/seo.js']) {
  if (og && !read(f).includes('/icons/' + og.file)) { bad++; console.log(`${f} doesn't point at icons/${og.file}: run node tools/og/make_og.mjs`) }
}
console.log(bad ? `${bad} stale count(s)` : 'All counts match.');
process.exit(bad ? 1 : 0);
