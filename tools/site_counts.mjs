// Paint, brand and theme counts straight from the site files, shared by
// tools/check_counts.mjs and tools/og/make_og.mjs so the two can never disagree.
import { readFileSync } from 'node:fs';
const root = new URL('..', import.meta.url);
export const read = f => readFileSync(new URL(f, root), 'utf8');

// data.js rows as {g, n, c, h}; Pro Acryl basing textures (group B) are listed but aren't paints.
export function paintRows() {
  const raw = read('data.js').split('const RAW=`')[1].split('`')[0];
  let g = 'M'; const rows = [];
  for (const l of raw.split('\n')) {
    if (!l) continue;
    if (l[0] === '#') { g = l[1]; continue }
    if (g === 'B') continue;
    const [n, c, h] = l.split('|');
    rows.push({ g, n, c, h });
  }
  return rows;
}

export function siteCounts() {
  const rows = paintRows(), used = new Set(rows.map(r => r.g));
  const brands = [...read('app.js').match(/const BRANDS=(\[.*?\]\]\]);/)[1].matchAll(/\['([^']+)',\[([^\]]*)\]\]/g)]
    .filter(m => [...m[2].matchAll(/'([^']*)'/g)].some(x => used.has(x[1]))).length;
  // Each look in the Theme dialog is one <button class="tho" data-look="...">.
  const themes = new Set([...read('index.html').matchAll(/class="tho"[^>]*data-look="([^"]*)"/g)].map(m => m[1])).size;
  return { paints: rows.length, brands, themes };
}
