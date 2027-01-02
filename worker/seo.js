// Search-friendly paint pages: /paints (brands), /paints/<brand> (every paint in a brand, with a short guide to the brand),
// /paints/<brand>/<paint> (one paint and its closest matches in every other brand), /guides (conversion charts and
// technique guides built from the same data) and /sitemap.xml. Everyone, search engines included, gets the same page.
// They are rendered from the same data.js and app.js the colour wheel uses, read from the static assets,
// so new paints get a page as soon as they're added to data.js. Nothing here needs a build step.

import { TECH_TEXT } from './tech-guides.js';
import { ANATOMY, HAIR, SHAPES, JOBS, CARE, MISTAKES, PICKS } from './brush-guides.js';
import { CRAFT, CRAFT_DATE } from './craft-guides.js';
import { ARMY, ARMY_FAC, ARMY_SCHEMES } from './army-guides.js';
import { cardPNG, cardResponse } from './card.js';
import { paintPhotos, allPaintPhotos, paintSwatches } from './photos.js';
import { paintReviews, gearReviews, gearStats } from './reviews.js';
import { GEAR, GEAR_CATS, GEAR_CAT, GEAR_ID } from './gear.js';

const SITE = 'https://paintersdesk.com';
// The all-brands conversion chart (allChartPage): its address, the colour-match cut-off, the 'closer by colour' gap and the default columns.
const ALL_NEAR = 11, ALL_SLUG = 'conversion-chart';
const ALL_COLS = ['citadel', 'army-painter', 'vallejo', 'pro-acryl', 'ak-interactive', 'scale75'];
const BRAND_SLUG = { 'Citadel / Warhammer': 'citadel' };
// Renamed paints, [old 'brand/paint' slug, new one]. Only paths under /paints/ reach this.
const MOVED = [['army-painter/tidal-navy', 'army-painter/tidal-wave'], ['citadel/golfag-brown', 'citadel/golgfag-brown'],
  ['vallejo/72-060', 'vallejo/tinny-tin'], ['green-stuff-world/dead-flush', 'green-stuff-world/dead-flesh']];
const movedRe = a => new RegExp('/' + a + '(/|$)');

let DATA = null;
// Inspiration palettes from /palettes.js (the same file the Palettes page in the app uses).
let PALS = [];
// The site themes (Neon 1984, Grimdark, Forest, Dwarven and the eight added in Nov 2026) come from index.html, so these pages follow the look a visitor
// picked on the colour wheel. The look is applied in the browser from localStorage, so every visitor and search engine
// gets the same HTML.
const NAV0 = '<nav class="top"><a href="/">Colour wheel</a><a href="/paints">Paints</a><a href="/guides">Guides</a></nav>';
let THEME = { js: '', css: '', nav: NAV0, dlg: '', fabs: '' };

export function isSeoPath(p) {
  return p === '/sitemap.xml' || p === '/about' || p === '/privacy' || p === '/terms' || p === '/paints' || p.startsWith('/paints/') || p === '/guides' || p.startsWith('/guides/') || p === '/gear' || p.startsWith('/gear/');
}

export async function seo(request, env, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
  const D = await load(env, url);
  const p = url.pathname.replace(/\/+$/, '') || '/';
  let r;
  if (p === '/sitemap.xml') r = send(sitemap(D, await allPaintPhotos(env), await (async () => { const st = await gearStats(env); return (await gearItems(env)).map(g => g.id).filter(id => st.has(id)); })()), 'application/xml; charset=utf-8');
  else if (p === '/about') r = send(aboutPage(D));
  else if (p === '/privacy' || p === '/terms') r = send(legalPage(await legalSource(env, url, p), p));
  else if (p === '/paints') r = send(indexPage(D));
  else if (p === '/paints/search.json') return send(searchIndex(D), 'application/json; charset=utf-8');
  else if (p === '/guides/army-schemes.json') return send(armySchemes(D), 'application/json; charset=utf-8');
  else if (p === '/paints/search') {
    // The search box without JavaScript: one hit goes straight to the paint, otherwise a list of hits.
    const q = (url.searchParams.get('q') || '').slice(0, 80), hits = findPaints(searchList(D), q);
    if (hits.length === 1) return Response.redirect(url.origin + hits[0].u, 302);
    r = send(searchPage(D, q, hits));
  }
  else if (p === '/paints/find') {
    // The colour wheel links a selected paint here by its key (range|code|name); send it on to that paint's page.
    // With vs=<key> too (the app's Compare pop-up), it goes on to the two paints' side-by-side page.
    const byKey = k => { const [g, c, ...n] = (k || '').split('|'); return D.P.find(x => x.g === g && x.c === c && x.n === n.join('|')) };
    const paint = byKey(url.searchParams.get('k')), other = url.searchParams.has('vs') && byKey(url.searchParams.get('vs'));
    if (paint && paint.url && other && other.url && other !== paint) return Response.redirect(url.origin + vsUrl(paint, other), 302);
    return Response.redirect(url.origin + (paint && paint.url ? paint.url : '/paints'), 302);
  }
  else if (p === '/guides') r = send(guidesPage(D));
  else if (p === '/gear') r = send(gearIndexPage(await gearItems(env), await gearStats(env)));
  else if (p.startsWith('/gear/')) {
    const id = p.slice(6), g = GEAR_ID.test(id) && (await gearItems(env)).find(x => x.id === id);
    r = g ? send(gearPage(g, await gearReviews(env, g.id))) : send(notFound(), 'text/html; charset=utf-8', 404);
  }
  else if (p === `/guides/${ALL_SLUG}.json` || p === `/guides/${ALL_SLUG}.csv`) {
    // The all-brands chart as data (for its brand picker) or as a spreadsheet. Built once per Worker and kept in the edge cache.
    const f = url.searchParams.get('from') || 'citadel', from = brandBy(D, f), csv = p.endsWith('.csv');
    if (!from && !(csv && f === 'all')) return send('Unknown brand', 'text/plain; charset=utf-8', 404);
    const key = new Request(`${url.origin}${p}?from=${f}&n=${D.P.length}-${Object.keys(D.MT).length}`), cache = typeof caches !== 'undefined' ? caches.default : null;
    const hit = cache && await cache.match(key).catch(() => null);
    if (hit) return hit;
    const r2 = csv ? new Response(allChartCSV(D, from), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="painters-desk-conversion-chart-${f}.csv"`, 'cache-control': 'public, max-age=3600' } })
      : new Response(allChartJSON(D, from), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
    if (cache) await cache.put(key, r2.clone()).catch(() => {});
    return request.method === 'HEAD' ? new Response(null, r2) : r2;
  }
  else if (p === `/guides/${ALL_SLUG}`) r = send(allChartPage(D, GUIDES.find(g => g.all), url));
  else if (p === '/guides/palettes') r = send(palettesPage(D));
  else if (/^\/guides\/palettes\/[\w-]+\/card\.png$/.test(p)) {
    // The palette's share picture: its colours and name.
    const x = PALS.find(x => `/guides/palettes/${x.s}/card.png` === p);
    if (!x) return send('Not found', 'text/plain; charset=utf-8', 404);
    return cardResponse(request, () => cardPNG(palCard(x)), url.searchParams.get('v') === palVer(x));
  }
  else if (p.startsWith('/guides/palettes/')) {
    const x = PALS.find(x => '/guides/palettes/' + x.s === p);
    r = x ? send(palettePage(D, x)) : send(notFound(), 'text/html; charset=utf-8', 404);
  }
  else if (p.startsWith('/guides/')) {
    const g = GUIDES.find(x => '/guides/' + x.slug === p);
    r = g ? send(guideHTML(D, g)) : send(notFound(), 'text/html; charset=utf-8', 404);
  } else if (p === '/paints/colour-standards') r = send(standardsPage(D));
  else if (p.startsWith('/paints/colour-standards/')) {
    const st = standards(D).find(x => '/paints/colour-standards/' + x.slug === p);
    r = st ? send(standardPage(D, st)) : send(notFound(), 'text/html; charset=utf-8', 404);
  } else if (MOVED.some(([a]) => movedRe(a).test(p))) {
    // Renamed paints: old paint and compare-page addresses move to the new name for good.
    return Response.redirect(url.origin + MOVED.reduce((q, [a, b]) => q.replace(movedRe(a), '/' + b + '$1'), p), 301);
  } else if (/^\/paints\/[^/]+\/[^/]+(\/vs\/[^/]+\/[^/]+)?\/card\.png$/.test(p)) {
    // Share pictures for paint pages and comparison pages.
    const [, b, s, vs, b2, s2] = p.split('/').slice(1);
    const br = D.brands.find(x => x.slug === b), paint = br && br.bySlug.get(s);
    const br2 = vs === 'vs' && D.brands.find(x => x.slug === b2), other = br2 && br2.bySlug.get(s2);
    const card = paint && (vs === 'vs' ? other && other !== paint && vsCard(D, paint, other) : paintCard(D, paint));
    if (!card) return send('Not found', 'text/plain; charset=utf-8', 404);
    return cardResponse(request, () => cardPNG(card), url.searchParams.get('v') === cardVer(card));
  } else {
    const [, b, s, vs, b2, s2, extra] = p.split('/').slice(1);
    const br = D.brands.find(x => x.slug === b);
    const paint = br && s && br.bySlug.get(s);
    const br2 = vs === 'vs' && D.brands.find(x => x.slug === b2), other = br2 && s2 && br2.bySlug.get(s2);
    if (br && !s) r = send(brandPage(D, br));
    else if (paint && !vs && url.searchParams.has('look')) return send(JSON.stringify(paintLook(D, paint)), 'application/json; charset=utf-8');
    else if (paint && !vs) {
      const k = paint.g + '|' + paint.c + '|' + paint.n, [rs, ph, sw, rv] = await Promise.all([usedIn(env, paint), paintPhotos(env, k, 12), paintSwatches(env, k, 24), paintReviews(env, k)]);
      r = send(paintPage(D, paint, rs, ph, sw, rv));
    }
    else if (paint && other && !extra && paint !== other) {
      // One address per pair: the other order redirects, so search engines see a single page.
      const c = vsUrl(paint, other);
      if (c !== p) return Response.redirect(url.origin + c, 301);
      const html = comparePage(D, paint, other);
      r = send(vsKept(D, paint, other) ? html : html.replace('<meta name="description"', '<meta name="robots" content="noindex, follow"><meta name="description"'));
    }
    else r = send(notFound(), 'text/html; charset=utf-8', 404);
  }
  // Paths with a trailing slash get one address, so search engines don't index both.
  if (r.status === 200 && url.pathname !== p && p !== '/') return Response.redirect(url.origin + p, 301);
  return request.method === 'HEAD' ? new Response(null, r) : r;
}

function send(body, type = 'text/html; charset=utf-8', status = 200) {
  return new Response(body, { status, headers: { 'content-type': type, 'cache-control': 'public, max-age=0, must-revalidate' } });
}

/* ---------- data (parsed once per Worker instance) ---------- */

export async function load(env, url) {
  if (DATA) return DATA;
  const get = f => env.ASSETS.fetch(new Request(new URL(f, url.origin))).then(r => r.text());
  const [data, app, index, pals] = await Promise.all([get('/data.js'), get('/app.js'), get('/'), get('/palettes.js')]);
  try { PALS = parsePalettes(pals) } catch (e) { console.error(e); PALS = [] }
  DATA = parse(data, app);
  THEME = theme(index);
  return DATA;
}

// One catalogue paint by its key (range|code|name), or null. For the API (painted swatches).
export async function paintByKey(env, url, key) {
  const D = await load(env, url), [g, c, ...n] = String(key || '').split('|');
  return D.P.find(x => x.g === g && x.c === c && x.n === n.join('|')) || null;
}
// One catalogue paint by its page address (/paints/<brand>/<paint>), or null.
export async function paintByUrl(env, url, path) {
  const m = /^\/paints\/([^/]+\/[^/]+)$/.exec(String(path || ''));
  return m && bySlugPath(await load(env, url), m[1]) || null;
}

// The inline script that sets <html data-look> and the theme CSS block, with relative url()s made absolute.
// Exported for tools/check_seo.mjs.
export function theme(index) {
  try {
    const js = index.match(/<script>var l='ink'[\s\S]*?<\/script>/)[0];
    const a = index.indexOf('/* Top nav'), b = index.indexOf('</style>', a);
    if (a < 0 || b < 0) throw new Error('theme CSS not found');
    const css = index.slice(a, b).replace(/url\((?!["']?(?:data:|https?:|\/))(["']?)/g, 'url($1/');
    // The app's top nav and theme picker, so every page has the same buttons. Links in them are already absolute.
    const nav = index.match(/<nav class="top" id="nav">[\s\S]*?<\/nav>/)[0];
    const dlg = index.match(/<dialog class="pd th" id="thDlg"[\s\S]*?<\/dialog>/)[0].replace(/url\((?!["']?(?:data:|https?:|\/))/g, 'url(/');
    // The floating Chat and Feedback buttons and the feedback pop-up, so they stay on the paint and guide pages too.
    let fabs = '';
    try {
      const f = index.match(/<div class="fabs">[\s\S]*?<\/div>/)[0].replace(/(id="fbBtn")\s+hidden/, '$1');
      const fd = index.match(/<dialog class="pd fb" id="fbDlg"[\s\S]*?<\/dialog>/)[0];
      fabs = f + fd;
    } catch (e) { console.error(e) }
    return { js, css, nav, dlg, fabs };
  } catch (e) {
    console.error(e);
    return { js: '', css: '', nav: NAV0, dlg: '', fabs: '' };
  }
}

// Exported for tools/check_seo.mjs.
export function parse(data, app) {
  const raw = data.slice(data.indexOf('const RAW=`') + 11, data.indexOf('`;'));
  const mtLine = data.slice(data.indexOf('const MT=') + 9);
  const MT = JSON.parse(mtLine.slice(0, mtLine.indexOf(';\n') < 0 ? mtLine.lastIndexOf(';') : mtLine.indexOf(';\n')));
  // Range labels and brands come from app.js, so the pages always use the wheel's names.
  const glSrc = app.match(/const GL=\{(.*?)\};/)[1], GL = {};
  for (const m of glSrc.matchAll(/(?:'([^']*)'|"([^"]*)"|(\w+))\s*:\s*(?:'([^']*)'|"([^"]*)")/g)) GL[m[1] ?? m[2] ?? m[3]] = m[4] ?? m[5];
  const brSrc = app.match(/const BRANDS=(\[.*?\]\]\]);/)[1];
  const brands = [...brSrc.matchAll(/\['([^']+)',\[([^\]]*)\]\]/g)].map(m => ({
    name: m[1], groups: [...m[2].matchAll(/'([^']*)'/g)].map(x => x[1]), paints: [], bySlug: new Map(),
  }));
  const msrc = {};
  const ms = app.match(/const MSRC=\{(.*?)\};/);
  if (ms) for (const m of ms[1].matchAll(/(\w+):'([^']*)'/g)) msrc[m[1]] = m[2];
  const type = typeOf(app);
  const sgFix = [...(app.match(/const SG_FIX=(\[[\s\S]*?\]\]);/) || ['', ''])[1].matchAll(/\['(\w+)','([^']+)','(#[0-9a-f]{6})'\]/g)].map(m => ({ q: m[1], n: m[2], h: m[3], lab: hexLab(m[3]) }));
  // Technique names as the Ramps mode's Technique picker shows them.
  const tqFull = Object.fromEntries([...app.matchAll(/\n(\w+):\{name:'[^']*',full:'([^']*)'/g)].map(m => [m[1], m[2]]));
  const brOf = {};
  brands.forEach((b, bi) => { b.slug = BRAND_SLUG[b.name] || slug(b.name); b.groups.forEach(g => brOf[g] = bi) });

  const P = [];
  let g = 'M';
  raw.split('\n').forEach(l => {
    if (!l) return;
    if (l[0] === '#') { g = l[1]; return }
    const [n, c, h] = l.split('|');
    const p = { n, c, h, g, i: P.length, lab: hexLab(h), b: brOf[g] };
    p.t = type(p);
    p.ramp = p.t === 'op';
    P.push(p);
  });
  // Warpaints Legacy (old Warpaints names) take the paint type of the Fanatic paint that replaced them (MT source 'L').
  P.forEach(p => {
    const l = p.g === 'Ŵ' && (MT[p.i] || []).find(m => m[1] === 'L');
    if (l) { p.t = P[l[0]].t; p.ramp = P[l[0]].ramp; p.now = P[l[0]] }
  });
  // Warpaints Fanatic Flexible Triads (FT_N in app.js): the first 162 Fanatic paints in data.js, six per triad, dark to light.
  // Old Warpaints, Historical and Gamemaster names use the triad of the Fanatic paint their chart link points to.
  const ftN = JSON.parse(((app.match(/const FT_N=(\[.*?\]);/) || [])[1] || '[]').replace(/'/g, '"'));
  const ftA = P.filter(q => q.g === 'A');
  ftA.forEach((q, k) => { if (k < ftN.length * 6) { const b = k - k % 6; q.tri = { n: ftN[b / 6], s: k % 6 + 1, f: q, ps: ftA.slice(b, b + 6) } } });
  P.forEach(p => {
    if (p.g === 'A' || p.tri) return;
    const t = (MT[p.i] || []).find(m => /^[LwG]$/.test(m[1]) && P[m[0]].g === 'A' && P[m[0]].tri);
    if (t) p.tri = P[t[0]].tri;
  });
  // Paint slugs: the name, or name + code (then range) when a brand has two paints with the same name.
  // data.js only ever grows at the end, so the first paint with a name keeps the plain address.
  P.forEach(p => {
    if (p.g === 'B' || p.b === undefined) return;
    const br = brands[p.b];
    const tries = [slug(p.n), slug(p.n + ' ' + p.c), slug(p.n + ' ' + GL[p.g]), slug(p.n + ' ' + GL[p.g] + ' ' + p.c)];
    let s = tries.find(t => t && !br.bySlug.has(t));
    for (let k = 2; !s; k++) if (!br.bySlug.has(tries[0] + '-' + k)) s = tries[0] + '-' + k;
    p.slug = s;
    p.url = `/paints/${br.slug}/${s}`;
    br.bySlug.set(s, p);
    br.paints.push(p);
  });
  // Amazon Associates tag (AMZ_TAG in app.js). Empty = no Amazon links or notice on any page.
  const amzTag = (app.match(/const AMZ_TAG='([^']*)'/) || [])[1] || '';
  return { P, MT, GL, brands, msrc, sgFix, tqFull, amzTag };
}

// Paint types, the same rules as paintType() in app.js (metallic, pearl, contrast, wash, ink, fx, tech, else 'op' for
// opaque paints). The range and name lists are read from app.js so the two never drift apart.
function typeOf(app) {
  const list = re => [...(app.match(re) || ['', ''])[1].matchAll(/'([^']*)'/g)].map(m => m[1]);
  const metG = new Set(list(/const MET_G=new Set\((\[.*?\])\)/)), metK = new Set(list(/const MET_K=new Set\((\[.*?\])\)/));
  const metRx = new RegExp(app.match(/MET_RX=\/(.*?)\/i;/)[1], 'i');
  const ptG = {};
  for (const m of app.match(/const PT_G=\{(.*?)\};/)[1].matchAll(/(?:'([^']*)'|(\w+))\s*:\s*'([^']*)'/g)) ptG[m[1] ?? m[2]] = m[3];
  const isMet = p => metG.has(p.g) || metK.has(p.g + '|' + p.n) || /anodized|^candy /i.test(p.n) && p.g !== 'Û' && p.g !== 'Ə' || /\bmet(al|allic)?\b/i.test(p.n + ' ' + p.c) ||
    /gunmetal/i.test(p.n) || p.c === '70.877' || metRx.test(p.n) && !/yellow|green|brown|grey|oxide|drab|blue|wolf/i.test(p.n) && p.g !== '8' && p.g !== 'Ë' && p.g !== 'Ê' && p.g !== 'Ü' && p.g !== 'Ï' && p.g !== 'Ý' && p.g !== 'Ű' && p.g !== '{' && p.g !== 'Ŷ' && p.g !== 'Ÿ' && p.g !== 'Ź' && !'ƘƙƟƠơǴǹȤȦȧȨȪȭȲȴȼȽɀɁɄ'.includes(p.g);
  const isPearl = p => p.g === 'Ɲ' || p.g === 'Ǯ' || /\bpearl\b|iridescent|^interference /i.test(p.n) && !/skin/i.test(p.n) && p.g !== 'Ï' && p.g !== 'Ş';
  return p => isPearl(p) ? 'pearl' : isMet(p) ? 'met' : p.g === 'Ê' && /^fluorescent /i.test(p.n) ? 'fx' : / glaze$|^transparent /i.test(p.n) ? 'ink' : ptG[p.g] || (/speedpaint|contrast/i.test(p.c) ? 'con' : /\bwash$/i.test(p.c) || /\bwash\b|\bshade$/i.test(p.n) || (p.g === 'A' || p.g === 'Ħ') && / tone$/i.test(p.n) ? 'wash' :
    /\bink$/i.test(p.n) || / ink$/i.test(p.c) ? 'ink' : /fluo|^neon|effects$/i.test(p.n + '|' + p.c) ? 'fx' :
    /^matt .*primer$|varnish$|^(shading|blending|chipping) medium$/i.test(p.n) ? 'tech' : 'op');
}

const slug = t => String(t).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/['’]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function hexLab(h) {
  const f = v => { v = parseInt(v, 16) / 255; return v > .04045 ? Math.pow((v + .055) / 1.055, 2.4) : v / 12.92 };
  const r = f(h.slice(1, 3)), g = f(h.slice(3, 5)), b = f(h.slice(5, 7));
  const x = (.4124 * r + .3576 * g + .1805 * b) / .95047, y = .2126 * r + .7152 * g + .0722 * b, z = (.0193 * r + .1192 * g + .9505 * b) / 1.08883;
  const t = v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
  return [116 * t(y) - 16, 500 * (t(x) - t(y)), 200 * (t(y) - t(z))];
}
// Colour difference: CIEDE2000 (ΔE2000), the same formula as de00() in app.js. Tracks how different two colours look much better than
// the plain Lab distance (CIE76), which overstates gaps between saturated blues, greens and yellows.
function de00([L1, a1, b1], [L2, a2, b2]) {
  const R = Math.PI / 180, C7 = c => { const c7 = c ** 7; return Math.sqrt(c7 / (c7 + 6103515625)) };
  const Cb = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, G = .5 * (1 - C7(Cb)), A1 = (1 + G) * a1, A2 = (1 + G) * a2, c1 = Math.hypot(A1, b1), c2 = Math.hypot(A2, b2);
  const h1 = c1 ? (Math.atan2(b1, A1) / R + 360) % 360 : 0, h2 = c2 ? (Math.atan2(b2, A2) / R + 360) % 360 : 0;
  let dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; if (!c1 || !c2) dh = 0;
  const dL = L2 - L1, dC = c2 - c1, dH = 2 * Math.sqrt(c1 * c2) * Math.sin(dh * R / 2), Lb = (L1 + L2) / 2, cb = (c1 + c2) / 2;
  const hb = !c1 || !c2 ? h1 + h2 : Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : h1 + h2 < 360 ? (h1 + h2 + 360) / 2 : (h1 + h2 - 360) / 2;
  const T = 1 - .17 * Math.cos((hb - 30) * R) + .24 * Math.cos(2 * hb * R) + .32 * Math.cos((3 * hb + 6) * R) - .2 * Math.cos((4 * hb - 63) * R);
  const SL = 1 + .015 * (Lb - 50) ** 2 / Math.sqrt(20 + (Lb - 50) ** 2), SC = 1 + .045 * cb, SH = 1 + .015 * cb * T, RT = -2 * C7(cb) * Math.sin(60 * Math.exp(-(((hb - 275) / 25) ** 2)) * R);
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
}
const dE = (a, b) => de00(a.lab, b.lab);

// Same rule as matchData() in app.js: matches by swatch colour only. Short list (default): per other brand, the nearest paint of
// the same type within ΔE 9, same hue first for a tinted paint. all=true: the 3 nearest swatches per brand, no limit (shown folded
// under "Show all matches"). Same finish only in near (metallic and pearl paints match each other); xnear: the other finish, listed apart.
const isMetT = p => p.t === 'met' || p.t === 'pearl', M_NEAR = 9, tyG = t => t === 'ink' ? 'wash' : t;
// Hue check: a paint with a clear tint (Lab chroma 8+, the wheel's own rule; chromaOf/hueOf are defined further down) only gets a same-hue paint as its ≈ nearest match
// (hue within 30°, and not a grey). When no same-hue paint is close enough, the nearest is still shown, tagged 'different hue'.
export const hueOff = (p, q) => { if (chromaOf(p) < 8) return false; if (chromaOf(q) < 4) return true; const d = Math.abs(hueOf(p) - hueOf(q)); return Math.min(d, 360 - d) > 30 };
// The nearest candidate with p's hue, else the nearest of all; candidates are sorted by ΔE. Best match first: same hue, then ΔE.
const hueFirst = (p, a) => a.find(m => !hueOff(p, m.p)) || a[0];
const bestOf = (p, a) => [...a].sort((x, y) => hueOff(p, x.p) - hueOff(p, y.p) || x.d - y.d)[0];
export function matches(D, p, all = false) {
  const mt = isMetT(p), ty = tyG(p.t);
  return D.brands.map((br, bi) => {
    if (bi === p.b) return null;
    const pool = br.paints.filter(q => clearOf(q) === clearOf(p)).map(q => ({ p: q, d: dE(p, q) })).sort((a, b) => a.d - b.d);
    if (all) return { br, near: pool.filter(m => isMetT(m.p) === mt).slice(0, 3), xnear: pool.filter(m => isMetT(m.p) !== mt).slice(0, 1) };
    const pick = a => { const m = hueFirst(p, a.filter(m => m.d <= M_NEAR)); return m ? [m] : [] };
    return { br, near: pick(pool.filter(m => isMetT(m.p) === mt && (mt || tyG(m.p.t) === ty))), xnear: pick(pool.filter(m => isMetT(m.p) !== mt)) };
  }).filter(Boolean);
}
const mCount = md => md.reduce((a, o) => a + o.near.length + o.xnear.length, 0);

/* ---------- pages ---------- */

export const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paintUrl = p => p.url;
const label = p => p.n + (p.c ? ' (' + p.c + ')' : '');
// Match closeness scale, the same cut-offs as MQS in app.js.
const closeness = d => d < 1.5 ? 'perfect' : d < 4 ? 'very close' : d < 7 ? 'close' : d < 11 ? 'fair' : d < 15 ? 'loose' : d < 22 ? 'very loose' : 'poor';
const CLOSE_TXT = 'under 1.5 is a perfect match (you’d struggle to tell them apart), under 4 very close, under 7 close, under 11 fair, under 15 loose, under 22 very loose, and 22 or more a poor match';

const OG_IMAGE = SITE + '/icons/og-image-23e51a7e.jpg';
const SITE_LD = { '@type': 'WebSite', '@id': SITE + '/#site', name: 'The Painters Desk', url: SITE + '/', publisher: { '@id': SITE + '/#org' } };
const FB_PAGE = 'https://www.facebook.com/profile.php?id=61596527891779';
const ORG = { '@type': 'Organization', '@id': SITE + '/#org', name: 'AK Tabletop Studio', url: SITE + '/', logo: SITE + '/icons/icon-512.png', sameAs: [FB_PAGE] };

// Shopping list without leaving the page (paint pages, brand lists, the guide pop-up). Signed in: every "Add to shopping list"
// link (href .../#/?paint=<key>&want=1) toggles the paint in place, and each brand list row (li[data-k]) gets a ☆ button, so
// several paints can go on the list in one visit. Signed out (or no shopping list yet): nothing changes, the links still go to the app.
// Saves are batched like setWant() in account.js: PUT /api/wants {add, remove}.
const WANT_JS = `<div id="wsT" role="status" hidden></div>
<script>(function(){var d=document,W=null,L=0,P={add:{},remove:{}},T,TT,t=d.getElementById('wsT');
function key(a){var m=/[?&]paint=([^&]+)/.exec(a.hash||'');return m&&/[?&]want=1/.test(a.hash)&&decodeURIComponent(m[1])}
function nm(k){return k.split('|').slice(2).join('|')}
function load(){if(L)return;L=1;fetch('/api/wants',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(x){if(!x||x.unavailable||!x.paints)return;W={};x.paints.forEach(function(k){W[k]=1});mark()}).catch(function(){})}
function mark(r){if(!W){load();return}r=r||d;
 r.querySelectorAll('a[href*="want=1"]').forEach(function(a){var k=key(a);if(!k)return;a.textContent=W[k]?'★ On shopping list':'☆ Add to shopping list';a.setAttribute('role','button');a.setAttribute('aria-pressed',W[k]?'true':'false');a.title=W[k]?'Tap to take it off your shopping list':''});
 r.querySelectorAll('li[data-k]').forEach(function(li){var b=li.querySelector('button.st'),k=li.dataset.k,on=!!W[k];
  if(!b){b=d.createElement('button');b.type='button';b.className='st';li.insertBefore(b,li.firstChild);li.parentNode.classList.add('ws')}
  b.textContent=on?'★':'☆';b.setAttribute('aria-pressed',on?'true':'false');b.setAttribute('aria-label',(on?'Take '+nm(k)+' off':'Add '+nm(k)+' to')+' my shopping list');b.title=on?'On your shopping list (tap to take it off)':'Add to shopping list'});
 var h=d.getElementById('wsH');if(h)h.hidden=false}
window.pdWantMark=mark;
function toast(m){clearTimeout(TT);t.textContent=m;var a=d.createElement('a');a.href='/#/paints?shop=1';a.textContent='See list';t.appendChild(a);t.hidden=false;TT=setTimeout(function(){t.hidden=true},4000)}
function n(){return Object.keys(W).length}
function set(k,on){if(on)W[k]=1;else delete W[k];P[on?'add':'remove'][k]=1;delete P[on?'remove':'add'][k];mark();
 toast((on?'★ Added '+nm(k)+'.':'Took '+nm(k)+' off.')+' '+n()+' on your shopping list.');clearTimeout(T);T=setTimeout(send,400)}
function send(){var b={add:Object.keys(P.add),remove:Object.keys(P.remove)};P={add:{},remove:{}};if(!b.add.length&&!b.remove.length)return;
 fetch('/api/wants',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})
 .then(function(r){return r.json().then(function(x){if(!r.ok)throw x;return x})})
 .then(function(x){if(x.paints&&!Object.keys(P.add).length&&!Object.keys(P.remove).length){W={};x.paints.forEach(function(k){W[k]=1});mark()}})
 .catch(function(x){b.add.forEach(function(k){delete W[k]});b.remove.forEach(function(k){W[k]=1});mark();clearTimeout(TT);t.textContent=(x&&x.error)||'Couldn’t save your shopping list. Check your connection and try again.';t.hidden=false;TT=setTimeout(function(){t.hidden=true},6000)})}
d.addEventListener('click',function(e){if(!W||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;var x=e.target.closest&&e.target.closest('button.st,a[href*="want=1"]');if(!x)return;
 var k=x.tagName==='BUTTON'?x.parentNode.dataset.k:key(x);if(!k)return;e.preventDefault();set(k,!W[k])});
if(d.querySelector('li[data-k],a[href*="want=1"]'))load()})()</script>`;

// Paint pop-up on guide pages: tapping a paint opens this instead of leaving the guide, with a button to the full paint page.
// Paint links are /paints/<brand>/<paint>; ctrl/shift/middle clicks still open the page as normal.
const PL_DLG = `<dialog class="pd pl" id="plDlg" aria-labelledby="plT"><button class="plx" type="button" aria-label="Close">×</button><div id="plB"></div></dialog>
<script>(function(){var d=document,g=d.getElementById('plDlg'),B=d.getElementById('plB'),C={},n=0;if(!g||!g.showModal)return;
function e(t){return String(t).replace(/[&<>"']/g,function(c){return'&#'+c.charCodeAt(0)+';'})}
function show(u,x){B.innerHTML='<div class="plh"><span class="pls" style="background:'+e(x.h)+'"></span><div><h2 id="plT">'+e(x.n)+'</h2><p class="s">'+e(x.b)+' · '+e(x.r)+(x.c?' · '+e(x.c):'')+'</p></div></div>'
 +'<div class="row"><a class="btn pri" href="'+e(x.u)+'">View paint page</a><a class="btn" href="'+e(x.w)+'">Show on wheel</a><a class="btn" href="'+e(x.w)+'&amp;want=1" rel="nofollow">☆ Add to shopping list</a><a class="btn" href="'+e(x.u)+'#compare">⇄ Compare with…</a>'+(x.a?'<a class="btn amz" href="'+e(x.a)+'" target="_blank" rel="sponsored nofollow noopener" title="Paid link: we may earn from qualifying purchases">🛒 Buy on Amazon</a>':'')+'</div>'
 +(x.m.length?'<h3>Closest in other brands</h3><ul class="m">'+x.m.map(function(m){return'<li><i class="sw" style="background:'+e(m.h)+'"></i><span>'+'≈ '+'<a href="'+e(m.u)+'">'+e(m.n)+'</a> <a class="cmpx" href="'+e(x.u<m.u?x.u+'/vs/'+m.u.slice(8):m.u+'/vs/'+x.u.slice(8))+'" rel="nofollow" title="Compare side by side" aria-label="Compare '+e(x.n)+' with '+e(m.n)+' side by side">⇄</a><em>'+e(m.b)+' · ΔE '+m.d+', '+e(m.q)+'</em></span></li>'}).join('')+'</ul>':'')
 +'<p class="s">≈ = closest swatch colour. Swatch colours are estimates, so check the paint in person.</p>';
 window.pdWantMark&&pdWantMark(B);g.scrollTop=0;if(!g.open)g.showModal();g.querySelector('.plx').focus()}
function open(u){var k=++n;if(C[u])return show(u,C[u]);
 fetch(u+'?look=1').then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(x){C[u]=x;if(k===n)show(u,x)}).catch(function(){location.href=u})}
d.addEventListener('click',function(ev){if(ev.defaultPrevented||ev.button||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;
 var a=ev.target.closest&&ev.target.closest('a[href]');if(!a||a.target||a.origin!==location.origin)return;
 var q=a.pathname.split('/');if(q.length!==4||q[1]!=='paints'||!q[3]||a.pathname.indexOf('/paints/colour-standards/')===0||a.closest('#plDlg .row'))return;
 ev.preventDefault();open(a.pathname)});
g.querySelector('.plx').onclick=function(){g.close()};
g.addEventListener('click',function(ev){if(ev.target!==g)return;var r=g.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)g.close()});
g.addEventListener('close',function(){n++})})()</script>`;

// "Use my paints" on guide pages: a switch under the title that adds a Your paints row to each picks table and ramp grid
// (data-pool/-t/-r from mineAttrs), ✓ on every paint the painter owns, and the nearest owned paint after each paint named in
// the text. One POST /api/collection/fit (fitOwned) per page. On by default for signed-in painters; off is kept in pd-mine.
const MINE_JS = `<script>(function(){var d=document,blocks=d.querySelectorAll('table.pk[data-t],.grid[data-t]'),h1=d.querySelector('h1');
function inText(a){return !a.closest('table.cv,.grid[data-t],#plDlg,nav,footer,.mineI')}
var refs=[].filter.call(d.querySelectorAll('a.pr[href^="/paints/"],ul.m.sr a[href^="/paints/"]'),inText);
if(!h1||(!blocks.length&&!refs.length))return;
function e(t){return String(t).replace(/[&<>"']/g,function(c){return'&#'+c.charCodeAt(0)+';'})}
function pref(){try{return localStorage.getItem('pd-mine')!=='0'}catch(x){return true}}
function me(){try{return !!localStorage.getItem('pd-me')}catch(x){return false}}
var bar=d.createElement('section');bar.className='panel mineBar';bar.innerHTML='<label class="mineSw"><input type="checkbox" role="switch" id="mineOn"><span class="mineK" aria-hidden="true"></span><b>Use my paints</b></label><p class="s" id="mineS">Show the paints from your collection that come closest to the ones in this guide.</p>';
var at=h1.nextElementSibling&&/\\b(prose|hero)\\b/.test(h1.nextElementSibling.className)?h1.nextElementSibling:h1;at.after(bar);
var sw=d.getElementById('mineOn'),S=d.getElementById('mineS'),got=null,busy=false;
function clear(){d.querySelectorAll('.mineX').forEach(function(x){x.remove()});d.querySelectorAll('.mineO').forEach(function(x){x.classList.remove('mineO')})}
function cell(m,r){return m?'<a class="pr" href="'+e(m.u)+'"><i class="sw" style="background:'+e(m.h)+'"></i>'+e(m.n)+'</a><em>'+e(m.b)+' '+e(m.r)+' · ΔE '+m.d+', '+e(m.q)+'</em>':'<em>'+(r?'None of your paints fit':'–')+'</em>'}
function draw(x){clear();var own={};(x.own||[]).forEach(function(u){own[u]=1});
 [].forEach.call(blocks,function(b,i){var R=b.dataset.r.split('|'),W=(b.dataset.w||'').split(','),M=x.sets[i]||[];
  if(b.tagName==='TABLE'){var tr=d.createElement('tr');tr.className='mine mineX';tr.innerHTML='<td><b>★ Your paints</b></td>'+R.map(function(r,k){return'<td>'+cell(M[k],1)+'</td>'}).join('');b.tBodies[0].prepend(tr)}
  else{var c=d.createElement('div');c.className='br mine mineX';c.innerHTML='<h3>★ Your paints</h3><div class="chip">'+R.map(function(r,k){return'<i style="background:'+(M[k]?e(M[k].h):'transparent')+'"></i>'}).join('')+'</div><ol class="ramp">'+R.map(function(r,k){var m=M[k];
   return m?'<li><i class="sw" style="background:'+e(m.h)+'"></i><span><a href="'+e(m.u)+'">'+e(m.n)+'</a><em>'+e(r)+' · '+e(m.b)+' '+e(m.r)+' · ΔE '+m.d+', '+e(m.q)+(W[k]?' · 1:'+e(W[k])+' paint to water':'')+'</em></span></li>':'<li><i class="sw"></i><span>'+e(r)+'<em>None of your paints fit</em></span></li>'}).join('')+'</ol></div>';b.prepend(c)}
  b.querySelectorAll('a[href^="/paints/"]').forEach(function(a){if(own[a.getAttribute('href')]&&!a.closest('.mine'))a.classList.add('mineO')})});
 refs.forEach(function(a){var u=a.getAttribute('href'),m=x.paints[u],s=d.createElement('span');s.className='mineI mineX';
  if(own[u]){a.classList.add('mineO');return}if(!m)return;
  s.innerHTML=' → yours: <a class="pr" href="'+e(m.u)+'"><i class="sw" style="background:'+e(m.h)+'"></i>'+e(m.n)+'</a> <span class="mineQ">('+e(m.q)+(m.t?', a different kind of paint':'')+')</span>';a.after(s)});
 var N=x.n+' paint'+(x.n===1?'':'s')+' in your collection';
 if(!blocks.length&&!d.querySelector('.mineI,a.mineO')){S.textContent='None of the '+N+' is a stand-in for the paints in this guide.';return}
 S.innerHTML=(blocks.length?'Each table and ramp starts with <b>★ Your paints</b>: the closest fit from the '+N+'. ':'The closest of the '+N+' is shown after each paint. ')+'<span class="mineO">✓</span> marks paints you own. Swatch colours are estimates, so check against your real pots.'}
function note(h){clear();S.innerHTML=h}
function load(){if(got){draw(got);return}if(busy)return;busy=true;S.textContent='Finding your closest paints…';
 var sets=[].map.call(blocks,function(b){return{pool:b.dataset.pool,t:b.dataset.t.split(',')}}),paints=refs.map(function(a){return a.getAttribute('href')}).filter(function(u,i,A){return A.indexOf(u)===i});
 fetch('/api/collection/fit',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({sets:sets,paints:paints})})
 .then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(x){busy=false;if(!sw.checked)return;
  if(!x.user){note('<a href="/#/account">Sign in</a> and add the paints you own in <a href="/#/collection">My collection</a>, and this guide will show the closest of your own paints next to every pick.');return}
  if(!x.n){note('Add the paints you own in <a href="/#/collection">My collection</a> (tick them, scan them or add a whole set), and this guide will show the closest of your own paints next to every pick.');return}
  got=x;draw(x)}).catch(function(){busy=false;note('Couldn’t load your paints just now. Try again in a moment.')})}
sw.checked=pref()&&me();sw.onchange=function(){try{localStorage.setItem('pd-mine',sw.checked?'1':'0')}catch(x){}if(sw.checked)load();else{clear();S.textContent='Show the paints from your collection that come closest to the ones in this guide.'}};
if(sw.checked)load()})()</script>`;

// ld: extra schema.org objects for this page (the breadcrumb trail is always added). og: 'website' or 'article'.
// img: a share picture of this page's own (default: the site's), with imgAlt, and its size when it isn't 1200x630.
// Chat shows when the site has chat (as the app does); Feedback posts to /api/feedback like account.js.
const FAB_JS = `<script>(function(){var d=document,$=function(i){return d.getElementById(i)},C=$('chatN'),B=$('fbBtn'),D=$('fbDlg'),F=$('fbForm');
try{if((JSON.parse(localStorage.getItem('pd-me')||'null')||{}).chat&&C)C.hidden=false}catch(e){}
var me=null;fetch('/api/me').then(function(r){return r.json()}).then(function(r){me=r.user||null;if(C)C.hidden=!r.chat}).catch(function(){});
if(!B||!D||!F)return;var sent=false;
function tok(){try{return localStorage.getItem('pd-fbt')||''}catch(e){return ''}}
function newTok(){var t=tok();if(t)return t;var a=crypto.getRandomValues(new Uint8Array(24));t=btoa(String.fromCharCode.apply(null,a)).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');try{localStorage.setItem('pd-fbt',t)}catch(e){}return t}
function reset(){sent=false;F.reset();$('fbErr').textContent='';$('fbBody').hidden=false;$('fbSend').hidden=false;$('fbSend').disabled=false;$('fbNo').textContent='Cancel';var m=$('fbDone');if(m)m.remove()}
B.onclick=function(){if(sent)reset();if(me&&me.email&&!$('fbEmail').value)$('fbEmail').value=me.email;D.showModal();$('fbMsg').focus()};
$('fbNo').onclick=function(){D.close()};D.onclick=function(e){if(e.target===D)D.close()};
F.onsubmit=function(e){e.preventDefault();$('fbErr').textContent='';$('fbSend').disabled=true;if(!me)newTok();
 var h={'Content-Type':'application/json'},t=tok();if(t)h['X-Pd-Token']=t;var em=$('fbEmail').value.trim();
 fetch('/api/feedback',{method:'POST',credentials:'same-origin',headers:h,body:JSON.stringify({kind:F.fbKind.value,message:$('fbMsg').value,email:em,website:$('fbWeb').value,page:location.pathname})})
 .then(function(r){return r.json().catch(function(){return {}}).then(function(x){if(!r.ok)throw new Error(x.error||'Something went wrong ('+r.status+')');return x})})
 .then(function(x){sent=true;$('fbBody').hidden=true;$('fbSend').hidden=true;$('fbNo').textContent='Close';
  var p=d.createElement('p');p.className='ok';p.id='fbDone';p.textContent='Thanks! Your feedback has been sent.';
  if(x.conversation){var a=d.createElement('a');a.href='/#/inbox/'+encodeURIComponent(x.conversation);a.textContent='Messages';p.append(' Our reply will show in ',a,(me?'':' on this browser')+(em?', and by email':'')+'.')}
  $('fbT').after(p);$('fbNo').focus()})
 .catch(function(err){$('fbErr').textContent=err.message;$('fbSend').disabled=false})}})()</script>`;

// ‹ Back by the crumbs (a.bk), as in account.js: history.state.pdd counts this site's pages behind this one. With one behind,
// Back goes back to it; else it opens the link's own page. Leaving saves the folds and scroll, and coming back or reloading
// after the browser dropped the page (no back-forward cache) puts them back.
const BACK_JS = `<script>(function(){var d=document,H=history,K='pd-pg:'+location.pathname,s=H.state||{},n=performance.getEntriesByType&&performance.getEntriesByType('navigation')[0],v;
try{if(s.pdd==null)H.replaceState(Object.assign({},s,{pdd:d.referrer.indexOf(location.origin+'/')===0&&H.length>1?1:0}),'')}catch(e){}
d.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a.bk');if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!(H.state&&H.state.pdd>0))return;e.preventDefault();H.back()});
addEventListener('pagehide',function(){var o={};[].forEach.call(d.querySelectorAll('details[id]'),function(x){o[x.id]=x.open?1:0});try{sessionStorage.setItem(K,JSON.stringify({o:o,y:Math.round(scrollY)}))}catch(e){}});
try{v=n&&/^(back_forward|reload)$/.test(n.type)&&JSON.parse(sessionStorage.getItem(K))}catch(e){}if(!v)return;
for(var i in v.o){var x=d.getElementById(i);if(x&&x.tagName==='DETAILS')x.open=!!v.o[i]}
var end=Date.now()+2500;['pointerdown','wheel','keydown'].forEach(function(t){addEventListener(t,function(){end=0},{passive:true,once:true})});
setTimeout(function f(){if(!end)return;if(d.documentElement.scrollHeight-innerHeight>=v.y||Date.now()>end)scrollTo(0,v.y);else requestAnimationFrame(f)},0)})()</script>`;

// back: where ‹ Back goes when there is no page of this site behind this one (default: the crumb above this page).
export function page({ title, desc, path, crumbs, body, ld = [], og = 'website', q = '', img = OG_IMAGE, imgAlt = 'The Painters Desk: a colour wheel of miniature paints', imgSize = [1200, 630], back = crumbs.length > 1 ? crumbs[crumbs.length - 2][1] : '' }) {
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [{
      '@type': 'BreadcrumbList', '@id': SITE + path + '#crumbs',
      itemListElement: crumbs.map(([n, u], k) => ({ '@type': 'ListItem', position: k + 1, name: n, item: SITE + u })),
    }, SITE_LD, ORG, ...ld],
  };
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="${og}"><meta property="og:site_name" content="The Painters Desk">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${path}"><meta property="og:image" content="${esc(img)}">
${imgSize ? `<meta property="og:image:width" content="${imgSize[0]}"><meta property="og:image:height" content="${imgSize[1]}">` : ''}
<meta property="og:image:alt" content="${esc(imgAlt)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">
<link rel="icon" type="image/png" href="/icons/favicon-32.png"><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<meta name="theme-color" content="#fff4de">
${THEME.js}
<script>try{if(localStorage.getItem('pd-nofab'))document.documentElement.classList.add('nofab')}catch(e){}</script>
<script>/* Store apps (iPhone Capacitor, Android TWA) never show Amazon links. */(function(){try{var C=window.Capacitor;if(/^android-app:/.test(document.referrer||''))sessionStorage.setItem('pd-inapp','1');if(C&&C.isNativePlatform&&C.isNativePlatform()||sessionStorage.getItem('pd-inapp'))document.documentElement.classList.add('native')}catch(e){}})()</script>
<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>
<style>
@font-face{font-family:'Archivo Black';src:url(/fonts/archivo-black.woff2) format('woff2');font-display:swap}
@font-face{font-family:Rubik;src:url(/fonts/rubik-400.woff2) format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:Rubik;src:url(/fonts/rubik-700.woff2) format('woff2');font-weight:700;font-display:swap}
:root{--bg:#fff4de;--fg:#1b1b1b;--mut:#5c5444;--card:#fff;--ink:#1b1b1b;--line:#1b1b1b;--soft:#fff9ee;--yel:#ffd23f;--on-yel:#1b1b1b;--red:#f2545b;--org:#ff9f1c;--tea:#2ec4b6;--blu:#3a86ff;--pur:#8338ec;--sh:var(--ink);--hf:'Archivo Black',sans-serif}
@media (prefers-color-scheme:dark){:root:not([data-look]){--bg:#1d1a15;--fg:#f6eedd;--mut:#c2b69e;--card:#2b2720;--ink:#e9dcc0;--line:#e9dcc0;--soft:#24211b}}
*{box-sizing:border-box}
/* In the iPhone app the page runs under the status bar: keep everything below it (and clear of the notch sideways), with a strip of page colour behind the clock. */
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 Rubik,system-ui,-apple-system,Segoe UI,sans-serif;padding:0 max(16px,env(safe-area-inset-right,0px)) calc(24px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px))}
html{padding-top:env(safe-area-inset-top,0px);scroll-padding-top:env(safe-area-inset-top,0px);touch-action:manipulation}
html::after{content:"";position:fixed;top:0;left:0;right:0;height:env(safe-area-inset-top,0px);background:var(--bg);z-index:2147483000;pointer-events:none}
body::before{content:"";display:block;height:12px;margin:0 calc(-1 * max(16px,env(safe-area-inset-right,0px))) 14px calc(-1 * max(16px,env(safe-area-inset-left,0px)));background:linear-gradient(90deg,var(--red) 0 16.66%,var(--org) 0 33.33%,var(--yel) 0 50%,var(--tea) 0 66.66%,var(--blu) 0 83.33%,var(--pur) 0)}
.wrap{max-width:960px;margin:auto}.navw{max-width:1100px}@media (min-width:1000px){.navw{max-width:1440px}}
a{color:inherit}
.btn{display:inline-block;font:700 15px Rubik,sans-serif;background:var(--yel);color:var(--on-yel);border:3px solid var(--ink);border-radius:12px;padding:8px 14px;box-shadow:3px 3px 0 var(--sh);text-decoration:none}
nav.crumbs{display:flex;align-items:center;gap:10px;font-size:14px;color:var(--mut);margin:14px 0 0}
nav.crumbs a.bk{display:inline-flex;align-items:center;flex:none;min-height:30px;padding:0 13px 0 10px;border:3px solid var(--ink);border-radius:999px;background:var(--card);color:var(--fg);font-weight:700;text-decoration:none;box-shadow:2px 2px 0 var(--sh)}
nav.crumbs a.bk:hover,nav.crumbs a.bk:focus-visible{background:color-mix(in srgb,var(--yel) 35%,var(--card))}@media (pointer:coarse){nav.crumbs a.bk{min-height:40px;padding:0 16px 0 12px}}
:root[data-look=ink] nav.crumbs a.bk{border-width:1px;border-radius:2px;border-color:rgba(22,22,26,.55);box-shadow:0 2px 0 rgba(22,22,26,.85)}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
form.psch{position:relative;display:flex;gap:8px;margin:6px 0 0;max-width:640px}
form.psch input{flex:1;min-width:0;font:inherit;padding:10px 14px;border:3px solid var(--ink);border-radius:14px;background:linear-gradient(var(--card),var(--card)),var(--bg);color:var(--fg)}
:root[data-look=grim] :is(form.psch input,.psl){border-radius:3px}:root[data-look=dwarf] :is(form.psch input,.psl){border-radius:2px}
form.psch .btn{cursor:pointer}
form.cmpk{display:block;margin:0 0 12px}.cmpl{display:block;font-weight:600;margin:0 0 6px}.cmpr{position:relative;display:flex;width:100%}.cmpr>.sx{flex:1;min-width:0}.cmpr input{width:100%;box-sizing:border-box}.grid.cmpg form.cmpk{margin:0}.panel.cmpp{position:relative;z-index:21}
.psl{position:absolute;z-index:20;left:0;right:0;top:calc(100% + 6px);list-style:none;margin:0;padding:6px;background:linear-gradient(var(--card),var(--card)),var(--bg);border:3px solid var(--ink);border-radius:14px;box-shadow:5px 5px 0 var(--sh);max-height:min(60vh,440px);overflow-y:auto}
.psl a{display:flex;gap:10px;align-items:flex-start;padding:6px 8px;border-radius:10px;text-decoration:none}
.psl li[aria-selected=true] a,.psl a:hover{background:color-mix(in srgb,var(--yel) 35%,transparent)}
ul.m.sr{columns:2 300px}ul.m.sr li{break-inside:avoid}
.psl em{display:block;font-style:normal;font-size:13px;color:var(--mut)}.psl .none{padding:6px 8px;color:var(--mut)}
h1{font:400 clamp(28px,5vw,44px)/1.1 var(--hf);margin:10px 0}
h2{font:400 22px/1.2 var(--hf);margin:0 0 8px}
p.s{color:var(--mut);font-size:14px;margin:0 0 12px}
.panel{background:var(--card);border:3px solid var(--ink);border-radius:18px;padding:16px;margin:16px 0;box-shadow:5px 5px 0 var(--sh)}
.hero{display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.big{width:96px;height:96px;border-radius:50%;border:3px solid var(--ink);flex:none}
dl{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;margin:0}dt{color:var(--mut)}dd{margin:0}
.sec{margin:22px 0 4px}
.allm{margin:18px 0}.allm summary{cursor:pointer;font-weight:700}.allm .grid{margin-top:10px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.br h3{margin:0 0 6px;font-size:17px}
ul.m{list-style:none;margin:0;padding:0}
ul.m li{display:flex;gap:8px;align-items:flex-start;padding:4px 0}
i.sw{width:22px;height:22px;border-radius:50%;border:2px solid var(--ink);flex:none;margin-top:1px}
.m em{display:block;font-style:normal;font-size:13px;color:var(--mut)}
.ck{color:#2a9d5c;font-weight:700}
/* ⇄ next to a match: the two paints side by side (cmpA). Compare two paints pop-up (CMP2) on All paints and the conversion chart. */
.cmpx{display:inline-block;margin:0 0 0 2px;padding:0 7px;border:2px solid var(--ink);border-radius:999px;background:var(--card);color:var(--fg);font-weight:700;font-size:13px;line-height:18px;text-decoration:none;white-space:nowrap;vertical-align:1px}a.cmpx:hover,a.cmpx:focus-visible{background:var(--yel);color:var(--on-yel)}
p.pbtns{display:flex;flex-wrap:wrap;gap:10px}.cmp2b{margin:4px 0 14px}.cmp2b .btn{cursor:pointer}dialog.cmp2{width:min(480px,calc(100vw - 32px));min-height:min(440px,calc(100vh - 32px))}dialog.cmp2 input{font:inherit;padding:10px 14px;border:3px solid var(--ink);border-radius:14px;background:linear-gradient(var(--card),var(--card)),var(--bg);color:var(--fg)}.c2s{margin:12px 0}.c2s:first-of-type{position:relative;z-index:2}
.c2p{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0 0}.c2p em{font-style:normal;font-size:13px;color:var(--mut)}#cmp2Go{cursor:pointer}#cmp2Go[aria-disabled=true]{opacity:.5;cursor:not-allowed;box-shadow:none}
/* Painted swatches on paint pages (swatchesHTML) and the Add your swatch pop-up. */
.swl{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin:0 0 10px;padding:0;list-style:none}.swl li{margin:0}.swl figure{margin:0}
.swl a.swph{display:block;aspect-ratio:1;border:3px solid var(--ink);border-radius:12px;overflow:hidden;background:var(--card);box-shadow:3px 3px 0 var(--sh)}.swl img{display:block;width:100%;height:100%;object-fit:cover}
.swl figcaption{text-align:left;font-size:13px;line-height:1.3;margin-top:6px}.swl figcaption em{display:block;font-style:normal;color:var(--mut)}.swl .swn{overflow-wrap:anywhere}
.swpk{display:flex;align-items:center;gap:6px}.swpk i.sw{width:18px;height:18px;margin:0}.swact{margin-top:4px;font:inherit;font-size:12px;background:none;border:0;padding:0;color:var(--mut);text-decoration:underline;cursor:pointer}
dialog.swd{max-width:min(480px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto}dialog#swDlg label,dialog#swRp label{display:block;font-weight:700;font-size:14px;margin:0 0 12px}
dialog#swDlg input:not([type=file]),dialog#swDlg select,dialog#swRp input,dialog#swRp select{display:block;width:100%;box-sizing:border-box;margin-top:4px;font:inherit;padding:8px 12px;border:3px solid var(--ink);border-radius:12px;background:var(--card);color:var(--fg)}
dialog#swDlg input[type=file]{display:block;margin-top:6px;font:inherit;font-size:14px;max-width:100%}
.swcv{position:relative;margin:0 0 12px;line-height:0}.swcv canvas{width:100%;height:auto;border:3px solid var(--ink);border-radius:12px;cursor:crosshair;touch-action:manipulation}
#swDot{position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px #1b1b1b;pointer-events:none}
.swcmp{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;margin:0 0 12px;font-size:14px}.swcmp span{display:flex;align-items:center;gap:6px}.swcmp i.sw{margin:0}.swcmp em{font-style:normal;color:var(--mut);width:100%}
/* Reviews on paint pages (reviewsHTML). */
.gearic{display:grid;place-items:center;font-size:64px;background:var(--card,#fff)}
.rvs{display:grid;grid-template-columns:150px minmax(0,1fr) minmax(0,1fr);gap:14px 22px;align-items:start;margin:0 0 12px}.rvsc{text-align:center}.rvsc b{display:block;font:700 46px/1 var(--hf,inherit)}.rvsc em{display:block;font-style:normal;font-size:13px;color:var(--mut)}
.stars{color:#b98a35;letter-spacing:1px;white-space:nowrap}.stars span{color:color-mix(in srgb,var(--ink) 22%,transparent)}
.rvm{display:grid;grid-template-columns:auto minmax(40px,1fr) 2.4em;gap:4px 8px;align-items:center;font-size:13px;margin:0}.rvm i{display:block;height:7px;border-radius:9px;background:color-mix(in srgb,var(--ink) 12%,transparent);overflow:hidden}.rvm i b{display:block;height:100%;background:var(--ink)}.rvm em{font-style:normal;font-weight:700;text-align:right}
.rvt{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px;padding:0;list-style:none}.rvt li{font-size:13px;padding:2px 9px;border:1px solid color-mix(in srgb,var(--ink) 40%,transparent);border-radius:999px}.rvt .pro::before{content:"+ ";color:#3f6e64;font-weight:700}.rvt .con::before{content:"− ";color:#c0332a;font-weight:700}
.rvph{display:flex;gap:6px;overflow-x:auto;margin:0 0 10px;padding:0 0 4px;list-style:none}.rvph a{display:block;width:88px;height:88px;flex:none;border:2px solid var(--ink);border-radius:8px;overflow:hidden}.rvph img{width:100%;height:100%;object-fit:cover;display:block}
.rvl{list-style:none;margin:0 0 10px;padding:0}.rvl li{padding:10px 0;border-top:1px solid color-mix(in srgb,var(--ink) 20%,transparent)}.rvl b a{color:inherit}.rvl p{margin:2px 0 0;font-size:14px;color:var(--mut)}.rvl .own{font-size:12px;font-weight:700;color:#3f6e64;border:1px solid #3f6e64;border-radius:999px;padding:0 7px;margin-left:6px;white-space:nowrap}
@media (max-width:640px){.rvs{grid-template-columns:1fr}.rvsc{display:flex;gap:12px;align-items:center;text-align:left}}
/* Community photos on paint pages: one row that scrolls sideways, so the matches stay near the top. */
.ppstrip{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x proximity;padding:2px 2px 8px;margin:0;list-style:none}
.ppstrip li{flex:0 0 150px;scroll-snap-align:start;margin:0}
.ppstrip a.ppimg{display:block;aspect-ratio:4/5;border:3px solid var(--ink);border-radius:12px;overflow:hidden;background:var(--card);box-shadow:3px 3px 0 var(--sh)}
.ppstrip img{display:block;width:100%;height:100%;object-fit:cover}
.ppstrip figcaption{font-size:13px;line-height:1.3;margin-top:5px}.ppstrip figcaption b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ppstrip figcaption em{display:block;font-style:normal;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
ul.u li{display:block;padding:6px 0;border-top:1px solid color-mix(in srgb,var(--ink) 20%,transparent)}ul.u li:first-child{border-top:0}
ul.list.ws{list-style:none;padding-left:0}button.st{background:none;border:0;margin:0;padding:0 4px 0 0;min-width:30px;min-height:30px;font:400 20px/1 Rubik,sans-serif;color:var(--mut);cursor:pointer;vertical-align:middle}button.st[aria-pressed=true]{color:var(--fg)}
#wsT{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:60;background:var(--card);color:var(--fg);border:3px solid var(--ink);border-radius:14px;box-shadow:4px 4px 0 var(--sh);padding:10px 14px;font-size:15px;width:max-content;max-width:calc(100vw - 32px);box-sizing:border-box}#wsT a{font-weight:700;margin-left:8px;white-space:nowrap}@media(max-width:700px){#wsT{bottom:calc(76px + env(safe-area-inset-bottom))}}
ul.list{columns:3 220px;padding-left:18px}ul.list li{break-inside:avoid}ul.list li i.sw{display:inline-block;width:14px;height:14px;border-width:1.5px;vertical-align:-2px;margin:0 6px 0 0}ul.m.list{padding-left:0}ul.m.list li{display:block}
ul.gl{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:6px 20px}ul.gl li{display:block;padding:6px 0}ul.gl b{font-size:17px}ul.gl .chip{height:12px;margin:6px 0 4px;max-width:240px}.prose h3,.panel h3{font-size:17px;margin:4px 0 6px}
footer{font-size:12px;color:var(--mut);margin-top:24px}
.av{width:24px;height:24px;border-radius:50%;vertical-align:middle;margin-right:4px;border:2px solid var(--ink);box-sizing:border-box}img.av{object-fit:cover}
.av.ini{display:inline-flex;align-items:center;justify-content:center;background:var(--yel);color:var(--on-yel);font:400 12px/1 var(--hf)}
dialog.pd{background:var(--card);color:var(--fg);border:3px solid var(--ink);border-radius:20px;box-shadow:6px 6px 0 var(--sh);padding:20px;max-width:min(420px,calc(100vw - 32px));box-sizing:border-box}dialog.pd::backdrop{background:rgba(27,27,27,.45)}dialog.pd h2{font-family:var(--hf);font-weight:400;font-size:20px;margin:0 0 8px}dialog.pd p{margin:0 0 16px;color:var(--mut)}dialog.pd .row{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
.prose p,p.prose{margin:0 0 12px;max-width:720px}
.stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:12px 0}
.stats div{border:2px solid var(--ink);border-radius:12px;padding:8px 10px}.stats b{display:block;font:400 22px var(--hf)}
.tw{overflow-x:auto}@media (max-width:700px){.tw table.cv :is(th,td):first-child{position:sticky;left:0;z-index:1;background:linear-gradient(var(--card),var(--card)),var(--bg);box-shadow:2px 0 0 var(--ink)}}a.pr{white-space:nowrap}a.pr i.sw{display:inline-block;width:16px;height:16px;vertical-align:-3px;margin:0 4px 0 0}
.toc{columns:2 240px;margin:0 0 4px}.faq h3{margin:14px 0 4px}table.pk td{min-width:150px}table.pk a.pr{white-space:normal}table.pk th .sw{display:inline-block;vertical-align:-5px;margin-right:6px}
table.cv{border-collapse:collapse;width:100%;font-size:15px}
table.cv th{text-align:left;font-size:13px;color:var(--mut);padding:4px 6px}
table.cv td{padding:5px 6px;border-top:1px solid color-mix(in srgb,var(--ink) 20%,transparent);vertical-align:top}
table.cv td .sw{display:inline-block;vertical-align:-5px;margin-right:6px}
table.cv em{display:block;font-style:normal;font-size:12px;color:var(--mut)}
ol.ramp{list-style:none;margin:0;padding:0}
ol.ramp li{display:flex;gap:8px;align-items:flex-start;padding:4px 0}
ol.ramp em{display:block;font-style:normal;font-size:13px;color:var(--mut)}.mineBar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px}.mineBar p.s{margin:0;flex:1;min-width:240px}.mineSw{display:inline-flex;align-items:center;gap:10px;cursor:pointer;font-size:17px}.mineSw input{position:absolute;opacity:0;width:1px;height:1px}.mineK{width:46px;height:26px;border:3px solid var(--ink);border-radius:999px;background:var(--bg);position:relative;flex:none}.mineK::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--ink);transition:left .15s}.mineSw input:checked+.mineK{background:var(--tea,#0f7a6e)}.mineSw input:checked+.mineK::after{left:22px;background:#fff}.mineSw input:focus-visible+.mineK{outline:3px solid var(--blu,#2563eb);outline-offset:2px}tr.mine td{background:color-mix(in srgb,var(--tea,#0f7a6e) 14%,var(--card))!important;border-top:3px solid var(--ink)}tr.mine+tr td{border-top:3px solid var(--ink)}.br.mine{outline:3px solid var(--tea,#0f7a6e);outline-offset:4px;border-radius:6px}.mineO::after{content:' ✓';color:var(--tea,#0f7a6e);font-weight:700}span.mineO::after{content:''}span.mineO{color:var(--tea,#0f7a6e);font-weight:700}.mineI{font-size:.92em}.mineQ{color:var(--mut)}
.chip{display:flex;height:18px;border:2px solid var(--ink);border-radius:9px;overflow:hidden;margin:4px 0 10px}.chip i{flex:1}
.schs{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:16px;margin:12px 0}
.sch h3{margin:0 0 6px;font-size:17px}.sch svg{display:block;margin:0 auto 6px;color:var(--ink);max-width:100%;height:auto}.sch p{margin:0 0 8px;font-size:15px}
svg.wheel{width:100%;max-width:340px;height:auto;color:var(--ink);flex:none}
.prose h3{font-size:17px;margin:4px 0 6px}.prose ul,.prose ol{margin:0 0 12px;padding-left:22px;max-width:720px}.prose li{margin:0 0 6px}
figure{margin:0;flex:0 1 320px;text-align:center}svg.pic{width:100%;max-width:320px;height:auto;color:var(--ink);display:block;margin:0 auto 6px}svg.pic text{fill:var(--fg)}svg.chart{width:100%;max-width:520px;height:auto;color:var(--fg);flex:none}
ol.steps li{padding:8px 0;border-top:1px solid color-mix(in srgb,var(--ink) 20%,transparent)}ol.steps li:first-child{border-top:0}ol.steps em{font-size:15px;color:var(--fg);margin-top:2px}ol.steps .sw{width:30px;height:30px}.chip.tall{height:32px;border-radius:12px;max-width:520px}
dialog.pl{max-width:min(480px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;background:linear-gradient(var(--card),var(--card)),var(--bg)}
.plx{position:sticky;top:-10px;float:right;margin:-10px -10px 4px 8px;z-index:3;width:36px;height:36px;border-radius:50%;border:3px solid var(--ink);background:var(--card);color:var(--fg);font:700 20px/1 Rubik,sans-serif;cursor:pointer;box-shadow:2px 2px 0 var(--sh)}
.plh{display:flex;gap:14px;align-items:center;padding-right:36px}.plh h2{margin:0}dialog.pl .plh p{margin:4px 0 0}.pls{flex:none;width:64px;height:64px;border-radius:50%;border:3px solid var(--ink)}
dialog.pl .row{justify-content:flex-start;margin:14px 0 4px}dialog.pl h3{margin:14px 0 6px;font-size:16px}dialog.pl ul.m li{padding:4px 0}dialog.pl p.s{margin:8px 0 0;font-size:13px}.btn.pri{background:var(--yel)}
/* Brand pages: jump-to-range chips, folding ranges, floating Back to top */
.rjh{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin:0 0 10px}.rjh h2{margin:0}.rjh .s{margin:0}
.rgall{margin-left:auto;font:700 14px Rubik,sans-serif;background:var(--soft);color:var(--fg);border:2px solid var(--ink);border-radius:10px;padding:5px 10px;cursor:pointer}.rgall:hover{background:var(--yel);color:var(--on-yel)}
.rchips{display:flex;flex-wrap:wrap;gap:6px}.rchips a{display:inline-flex;align-items:center;gap:6px;text-decoration:none;font-size:14px;font-weight:700;border:2px solid var(--ink);border-radius:999px;padding:4px 10px 4px 5px;background:var(--soft);color:var(--fg)}
.rchips a:hover,.rchips a:focus-visible{background:var(--yel);color:var(--on-yel)}.rchips i.sw{width:16px;height:16px;border-width:1.5px;margin:0}.rchips .n{font-size:12px;font-weight:400;color:inherit;opacity:.75}
:root[data-look=grim] :is(.rchips a,.rgall,.totop,nav.crumbs a.bk){border-radius:3px}:root[data-look=dwarf] :is(.rchips a,.rgall,.totop,nav.crumbs a.bk){border-radius:2px}
details.rg{scroll-margin-top:calc(12px + env(safe-area-inset-top,0px))}details.rg>summary{display:flex;align-items:baseline;gap:10px;cursor:pointer;list-style:none;border-radius:8px}details.rg>summary::-webkit-details-marker{display:none}
details.rg>summary::before{content:"";flex:none;align-self:center;width:0;height:0;border:7px solid transparent;border-left:10px solid currentColor;border-right:0;transition:transform .15s;margin-right:2px}details.rg[open]>summary::before{transform:rotate(90deg)}
details.rg>summary h2{margin:0}details.rg>summary .s{margin:0 0 0 auto;white-space:nowrap}details.rg[open]>summary{margin-bottom:10px}details.rg>summary:focus-visible{outline:3px solid var(--blu);outline-offset:3px}
.totop{position:fixed;right:max(16px,env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:55;font:700 15px Rubik,sans-serif;background:var(--yel);color:var(--on-yel);border:3px solid var(--ink);border-radius:999px;padding:9px 15px;box-shadow:3px 3px 0 var(--sh);cursor:pointer}.totop[hidden]{display:none}
@media (max-width:700px){.totop{bottom:calc(80px + env(safe-area-inset-bottom,0px));padding:8px 13px}}@media (prefers-reduced-motion:reduce){details.rg>summary::before{transition:none}}
/* Floating Chat and Feedback buttons and the feedback pop-up, as in index.html. The Top button sits above them. */
.fabs{position:fixed;right:max(16px,env(safe-area-inset-right,0px));bottom:max(16px,env(safe-area-inset-bottom,0px));z-index:50;display:flex;gap:10px;align-items:center}.fbb{position:relative;text-decoration:none;font:inherit;font-weight:700;font-size:15px;padding:10px 16px;border:3px solid var(--ink);border-radius:999px;background:var(--yel);color:var(--on-yel);box-shadow:4px 4px 0 var(--sh);cursor:pointer;display:inline-flex;align-items:center;gap:7px}.fbb:hover{transform:translate(-1px,-1px);box-shadow:5px 5px 0 var(--sh)}.fbb:active{transform:translate(2px,2px);box-shadow:2px 2px 0 var(--sh)}.fbb[hidden]{display:none}
.fch .bdg{position:absolute;top:-8px;right:-8px;min-width:20px;height:20px;padding:0 5px;box-sizing:border-box;border-radius:999px;background:var(--red);color:#fff;border:2px solid var(--ink);font:700 12px/16px Rubik,sans-serif;text-align:center}.fch .bdg[hidden]{display:none}html.nofab .fabs{display:none}
dialog.pd.fb{max-width:min(480px,calc(100vw - 32px))}dialog.pd.fb textarea{min-height:120px;resize:vertical}.fbhp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.f{display:block;margin:12px 0}.f>span{display:block;font-size:14px;font-weight:700;color:var(--fg);margin-bottom:4px}.f .inp{width:100%;box-sizing:border-box;font:inherit;padding:10px 12px;border:3px solid var(--ink);border-radius:14px;background:var(--bg);color:var(--fg)}
.fbk{display:flex;gap:8px;flex-wrap:wrap;margin:4px 0 0}.fbk label{cursor:pointer}.fbk input{position:absolute;opacity:0;pointer-events:none}.fbk span{display:inline-block;padding:6px 14px;border:3px solid var(--ink);border-radius:999px;font-weight:700;font-size:14px;background:var(--bg)}.fbk input:checked+span{background:var(--yel);color:var(--on-yel);box-shadow:3px 3px 0 var(--sh)}.fbk input:focus-visible+span{outline:3px solid var(--blu);outline-offset:2px}
dialog.pd p.err{color:#c4161f;font-size:14px;font-weight:700;margin:0}dialog.pd p.err:empty{display:none}dialog.pd p.ok{color:#0f7a6e;font-size:14px;font-weight:700}dialog.pd .btn{cursor:pointer}
html:not(.nofab) .totop{bottom:calc(78px + env(safe-area-inset-bottom,0px))}@media (max-width:700px){.fabs{bottom:calc(84px + env(safe-area-inset-bottom,0px))}html:not(.nofab) .totop{bottom:calc(146px + env(safe-area-inset-bottom,0px))}}
html.native .amz{display:none!important}.legal h2{margin:20px 0 6px}.legal h2:first-child{margin-top:0}.legal p.s{margin:0 0 12px}
${THEME.css}</style></head>
<body><div class="wrap navw">${path === '/' || path === '/about' || path === '/privacy' || path === '/terms' || path.startsWith('/gear') || path.startsWith('/w') ? THEME.nav : THEME.nav.replace(`data-v="${path.startsWith('/guides') && path !== '/guides/' + ALL_SLUG ? 'guides' : 'list'}"`, '$& class="on"')}</div><div class="wrap">
${ptabs(path)}${path.startsWith('/paints') ? searchBox(path === '/paints/search' ? q : '') : ''}<nav class="crumbs">${back ? `<a class="bk" href="${esc(back)}">‹ Back</a>` : ''}<span>${crumbs.map(([n, u], k) => k === crumbs.length - 1 ? esc(n) : `<a href="${u}">${esc(n)}</a>`).join(' › ')}</span></nav>
${body}
<footer><p>© 2026 AK Tabletop Studio. Swatch colours are estimates and will differ from the real paints; cross-brand matches are close, never exact.
Matches are a nearest-colour calculation between those estimates.
The Painters Desk is unofficial and not affiliated with or endorsed by any paint brand. Paint names are trademarks of their owners.${DATA && DATA.amzTag ? `<span class="amz"> ${AMZ_NOTE}</span>` : ''}
<a href="/paints">All brands</a> · <a href="/guides">Guides</a> · <a href="/about">About</a> · <a href="/privacy">Privacy policy</a> · <a href="/terms">Site rules</a></p></footer>
</div>
${THEME.dlg}
${THEME.fabs}${THEME.fabs ? FAB_JS : ''}${BACK_JS}
${path.startsWith('/guides') ? PL_DLG + MINE_JS : ''}
${path.startsWith('/guides') || path.startsWith('/paints/') ? WANT_JS : ''}
<script>(function(){var d=document,h=d.documentElement,g=d.getElementById('thDlg'),os=g?g.querySelectorAll('.tho'):[];
function ic(){var l=h.dataset.look;d.querySelectorAll('img.pdi').forEach(function(m){m.src=l?'/icons/themes/'+l+'.svg':m.dataset.def})}ic();
var s=d.querySelector('nav.top .secs'),o=s&&s.querySelector('.on');if(o&&s.scrollWidth>s.clientWidth)s.scrollLeft=o.offsetLeft-s.offsetLeft-8;
function mark(){var l=h.dataset.look||'';os.forEach(function(o){o.setAttribute('aria-checked',o.dataset.look===l?'true':'false')})}
var b=d.getElementById('thBtn');if(b&&g){b.onclick=function(){mark();g.showModal()};d.getElementById('thOk').onclick=function(){g.close()};g.onclick=function(e){if(e.target===g)g.close()};
 os.forEach(function(o){o.onclick=function(){var v=o.dataset.look;if(v)h.dataset.look=v;else delete h.dataset.look;try{localStorage.setItem('pd-look',v)}catch(e){}mark();ic()}})}
var a=d.getElementById('acct');if(a)fetch('/api/me').then(function(r){return r.json()}).then(function(r){var u=r.user,e;if(!u)return;
 if(u.avatar){e=d.createElement('img');e.src=u.avatar;e.alt='';e.className='av'}else{e=d.createElement('span');e.className='av ini';e.textContent=(u.name||'?').trim().charAt(0).toUpperCase()}
 var n=d.createElement('span');n.className='an';n.textContent=u.name;a.title=u.name;a.textContent='';a.append(e,n)}).catch(function(){})})()</script>
<script>/* Clear (x) button on search boxes, as in app.js sxInit(). */
(function(){var V=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
document.querySelectorAll('input[type=search]').forEach(function(i){if(i.dataset.sx)return;i.dataset.sx=1;i.classList.add('sxi');
 var w=document.createElement('span'),b=document.createElement('button');w.className='sx';b.type='button';b.className='sxb';b.textContent='×';b.title='Clear';b.setAttribute('aria-label','Clear search');b.tabIndex=-1;
 i.parentNode.insertBefore(w,i);w.appendChild(i);w.appendChild(b);function sync(){b.hidden=!V.get.call(i)}sync();
 Object.defineProperty(i,'value',{configurable:true,get:function(){return V.get.call(this)},set:function(v){V.set.call(this,v);sync()}});
 i.addEventListener('input',sync);b.addEventListener('pointerdown',function(e){e.preventDefault()});
 b.onclick=function(){V.set.call(i,'');sync();i.dispatchEvent(new Event('input',{bubbles:true}));i.focus()}})})()</script>
</body></html>`;
}

// Public tutorials, recipes and palettes that use a paint (same match as /api/recipes?paint=), tutorials first, most upvoted first.
async function usedIn(env, p) {
  try {
    const key = JSON.stringify(p.g + '|' + p.c + '|' + p.n).replace(/[\\%_]/g, c => '\\' + c);
    return (await env.DB.prepare(
      `SELECT r.id, r.kind, r.title, r.summary, u.name AS author,
         (SELECT COUNT(*) FROM votes v WHERE v.recipe_id = r.id) AS votes
       FROM recipes r JOIN users u ON u.id = r.user_id
       WHERE r.visibility = 'public' AND u.blocked = 0 AND r.paints LIKE ? ESCAPE '\\'
       ORDER BY r.kind = 'tutorial' DESC, votes DESC, r.updated_at DESC LIMIT 12`
    ).bind(`%${key}%`).all()).results;
  } catch (e) {
    console.error(e);
    return null;
  }
}

const webPage = (path, name, description, type = 'WebPage', extra = {}) => ({
  '@type': type, '@id': SITE + path, url: SITE + path, name, description,
  isPartOf: { '@id': SITE + '/#site' }, breadcrumb: { '@id': SITE + path + '#crumbs' }, ...extra,
});

const KIND_LABEL = { tutorial: 'Tutorial', recipe: 'Recipe', palette: 'Palette', challenge: 'Challenge' };

function usedInHTML(p, rs) {
  if (!rs) return '';
  const li = r => `<li><a href="/#/recipe/${encodeURIComponent(r.id)}">${esc(r.title)}</a><em>${KIND_LABEL[r.kind] || 'Recipe'} by ${esc(r.author || 'a painter')}${r.votes ? ' · ' + r.votes + ' upvote' + (r.votes === 1 ? '' : 's') : ''}${r.summary ? ' · ' + esc(r.summary.length > 120 ? r.summary.slice(0, 117) + '…' : r.summary) : ''}</em></li>`;
  return `<section class="panel"><h2>Tutorials using ${esc(p.n)}</h2>` + (rs.length
    ? `<p class="s">Step-by-step tutorials, recipes and palettes shared by painters on The Painters Desk that use this paint.</p><ul class="m u">${rs.map(li).join('')}</ul>`
    : `<p class="s">No shared tutorials use ${esc(p.n)} yet. <a href="/#/new">Make the first one</a>.</p>`) + '</section>';
}

const PHOTO_KIND = { tutorial: 'Tutorial', desk: 'Showcase', challenge: 'Challenge', palette: 'Palette', recipe: 'Recipe' };
const photoAlt = (p, x) => `${p.n} on ${x.title}${x.step ? ', ' + x.step : ''}, painted by ${x.author}`;

// A sideways row of photos from public posts that use the paint (worker/photos.js), each linking to its post.
// Reviews of the paint (worker/reviews.js paintReviews): the average and spread of stars, the detail averages, the quick
// tags painters picked most, review photos and the two most helpful reviews, with Write a review and See all. rv is null
// when the database can't be read (the section is left out).
const starTxt = v => { const f = Math.round(v); return `<span class="stars" aria-label="${v.toFixed(1)} out of 5">${'★'.repeat(f)}<span>${'★'.repeat(5 - f)}</span></span>` };
function reviewsHTML(p, rv) {
  const k = encodeURIComponent(p.g + '|' + p.c + '|' + p.n);
  return reviewsBlock(p.n, rv, `paint=${k}`, 'coverage, flow, finish and the pot');
}
// The Reviews section of a paint or gear page. q: the app address part naming the product (paint=<key> or gear=<id>).
function reviewsBlock(name, rv, q, what) {
  if (!rv) return '';
  const p = { n: name }, bar = (l, w, v) => `<span>${l}</span><i><b style="width:${Math.round(w)}%"></b></i><em>${v}</em>`;
  const btns = `<p class="pbtns"><a class="btn" href="/#/new/review?${q}" rel="nofollow">＋ Write a review</a>${rv.n > 2 ? ` <a class="btn" href="/#/recipes/review?${q}">See all ${rv.n} reviews</a>` : ''}</p>`;
  if (!rv.n) return `<section class="panel" id="reviews"><h2>Reviews of ${esc(p.n)}</h2><p class="s">No reviews of ${esc(p.n)} yet. If you've used it, tell other painters how it went: ${what}.</p>${btns}</section>`;
  const top = x => `<li>${starTxt(x.rating)} <b><a href="/#/recipe/${encodeURIComponent(x.id)}">${esc(x.title)}</a></b>${x.owned ? '<span class="own">✓ Owns it</span>' : ''}${x.summary ? `<p>${esc(x.summary)}</p>` : ''}<p>by <a href="/#/u/${encodeURIComponent(x.author_id)}">${esc(x.author)}</a> · ${x.votes} found it helpful</p></li>`;
  return `<section class="panel" id="reviews"><h2>Reviews of ${esc(p.n)}</h2>
<div class="rvs"><div class="rvsc"><b>${rv.avg.toFixed(1)}</b><div>${starTxt(rv.avg)}<em>from ${rv.n} painter${rv.n === 1 ? '' : 's'}</em></div></div>
<div class="rvm">${[5, 4, 3, 2, 1].map(s => bar(s + '★', rv.hist[s - 1] / rv.n * 100, rv.hist[s - 1])).join('')}</div>
${rv.aspects.length ? `<div class="rvm">${rv.aspects.map(a => bar(esc(a.label), a.avg * 20, a.avg.toFixed(1))).join('')}</div>` : '<div></div>'}</div>
${rv.tags.length ? `<ul class="rvt" aria-label="What painters mention">${rv.tags.slice(0, 8).map(t => `<li class="${t.pro ? 'pro' : 'con'}">${esc(t.label)} · ${t.n}</li>`).join('')}</ul>` : ''}
${rv.photos.length ? `<ul class="rvph">${rv.photos.map(x => `<li><a href="/#/recipe/${encodeURIComponent(x.post)}"><img src="/photos/${x.img}/s" alt="${esc(`${p.n}, from the review "${x.title}" by ${x.author}`)}" loading="lazy" decoding="async"></a></li>`).join('')}</ul>` : ''}
<ul class="rvl">${rv.top.map(top).join('')}</ul>${btns}</section>`;
}

function photosHTML(p, ph) {
  if (!ph || !ph.length) return '';
  const li = x => `<li><figure><a class="ppimg" href="/#/recipe/${encodeURIComponent(x.post)}"><img src="/photos/${x.img}/s" alt="${esc(photoAlt(p, x))}" width="480" height="600" loading="lazy" decoding="async"></a>
<figcaption><b><a href="/#/recipe/${encodeURIComponent(x.post)}">${esc(x.title)}</a></b><em>${PHOTO_KIND[x.kind] || 'Post'}${x.step ? ': ' + esc(x.step) : ''} · by <a href="/#/u/${encodeURIComponent(x.author_id)}">${esc(x.author)}</a></em></figcaption></figure></li>`;
  return `<section class="panel"><h2>Painted with ${esc(p.n)}</h2><p class="s">Photos from painters on The Painters Desk: tutorial steps, Showcase models and challenge entries that use ${esc(p.n)}. Tap one to see how it was painted.</p><ul class="ppstrip">${ph.map(li).join('')}</ul></section>`;
}

function paintPage(D, p, rs, ph, sw, rv) {
  const br = D.brands[p.b], range = D.GL[p.g] || '', md = matches(D, p), mdAll = matches(D, p, true);
  const best = md.map(o => ({ br: o.br, m: bestOf(p, o.near) })).filter(o => o.m);
  const mt = isMetT(p), grid = (a, md0 = md) => { const g = md0.filter(o => o[a].length); return g.length ? `<div class="grid">${g.map(o => `<section class="panel br"><h2>${esc(o.br.name)}</h2><ul class="m">${o[a].map(item).join('')}</ul></section>`).join('')}</div>` : '' };
  const brandName = br.name.replace(' / Warhammer', '');
  // Titles use the words people search with ("<paint> equivalent", "<paint> alternative"); the description leads with the
  // closest matches in the most-searched brands first.
  const title = `${brandName} ${p.n} equivalent & alternatives`;
  const pick = [...best].sort((a, b) => popRank(a.br) - popRank(b.br)).slice(0, 4);
  const desc = `The closest matches to ${brandName} ${p.n}${p.c ? ' (' + p.c + ')' : ''}: ` +
    pick.map(o => `${short(o.br)} ${o.m.p.n}`).join(', ') +
    (best.length > pick.length ? `, plus matches in ${best.length - pick.length} more brands` : '') + '. Swatch colours are estimates.';
  const triHTML = q => { const t = q.tri, step = x => `<li><i class="sw" style="background:${x.h}"></i><span>${x === t.f ? '<b>' : ''}<a href="${paintUrl(x)}">${esc(x.n)}</a>${x === t.f ? '</b>' : ''}<em>Step ${t.ps.indexOf(x) + 1} of 6</em></span></li>`;
    return `<h2 class="sec">Flexible Triad: ${esc(t.n)}</h2><p>Army Painter sorts Warpaints Fanatic into 27 Flexible Triads of six paints from the same root colour, dark to light. ${t.f === q ? `${esc(q.n)} is step ${t.s} of 6` : `Army Painter names Warpaints Fanatic ${esc(t.f.n)} as the Fanatic version of ${esc(q.n)}. It is step ${t.s} of 6`} in the ${esc(t.n)} triad. Army Painter's guide paints with three at a time: the dark three (steps 1-3), the light three (steps 4-6), or steps 1, 3 and 6 for high contrast.</p><section class="panel br"><ul class="m">${t.ps.map(step).join('')}</ul></section>` };
  const item = m => `<li><i class="sw" style="background:${m.p.h}"></i><span>≈ <a href="${paintUrl(m.p)}">${esc(label(m.p))}</a>${cmpA(p, m.p)}<em>${esc(D.GL[m.p.g])} · ΔE ${m.d.toFixed(0)}, ${closeness(m.d)}${hueOff(p, m.p) ? ', different hue' : ''}</em></span></li>`;
  const xgrid = grid('xnear');
  const nAll = mCount(mdAll), allHTML = nAll > mCount(md) ? `<details class="allm" id="allm"><summary>Show all ${nAll} matches, including loose ones</summary><p class="s">The 3 nearest swatches to ${esc(p.n)}'s in every brand, however far.</p>${grid('near', mdAll)}${grid('xnear', mdAll) ? `<h3>${mt ? 'Non-metallic colours' : 'Metallic matches'}</h3>${grid('xnear', mdAll)}` : ''}</details>` : '';
  const body = `<h1>${esc(p.n)} equivalent and alternatives</h1>
<div class="panel hero"><div class="big" style="background:${p.h}" role="img" aria-label="Estimated swatch colour ${p.h}"></div>
<dl><dt>Brand</dt><dd><a href="/paints/${br.slug}">${esc(br.name)}</a></dd><dt>Range</dt><dd>${esc(range)}</dd>${p.c ? `<dt>Code</dt><dd>${esc(p.c)}</dd>` : ''}<dt>Type</dt><dd><a href="/guides/miniature-paint-types#${TYPE_SEC[p.t]}">${esc(TYPE_ONE[p.t])}</a></dd>${p.tri ? `<dt>Flexible Triad</dt><dd>${esc(p.tri.n)}, step ${p.tri.s} of 6</dd>` : ''}<dt>Swatch</dt><dd>${p.h} (estimate)</dd><dt><abbr title="Lightness, chroma (how vivid) and hue angle">OKLCH</abbr></dt><dd>${okTxt(p.h)}</dd></dl></div>
<p>Looking for a substitute for ${esc(brandName)} ${esc(p.n)}? These are the closest paints in each other brand on The Painters Desk.
≈ means it is the nearest swatch colour; <span class="cmpx">⇄</span> puts the two paints side by side.
ΔE is the colour difference between the two swatches: ${CLOSE_TXT}. Each brand shows its best match: the nearest paint of the same type within ΔE 9. For a tinted paint the nearest pick keeps its hue where it can; one marked different hue is only closest in lightness and strength. Swatches are estimates, so check the real paints before you commit.</p>
${p.tri ? triHTML(p) : ''}
${p.now ? `<p>${esc(p.n)} is an old Army Painter Warpaints colour. Army Painter's Warpaints Fanatic conversion chart lists <a href="${paintUrl(p.now)}">${esc(p.now.n)}</a> as its replacement in Warpaints Fanatic, a close match but not always exact. The swatch shown here is ${esc(p.now.n)}'s.</p>` : ''}
<p class="pbtns"><a class="btn" href="/#/?paint=${encodeURIComponent(p.g + '|' + p.c + '|' + p.n)}">See ${esc(p.n)} on the colour wheel</a> <a class="btn" href="/#/?paint=${encodeURIComponent(p.g + '|' + p.c + '|' + p.n)}&amp;own=1" rel="nofollow">＋ Add ${esc(p.n)} to my collection</a> <a class="btn" href="/#/?paint=${encodeURIComponent(p.g + '|' + p.c + '|' + p.n)}&amp;want=1" rel="nofollow">☆ Add to shopping list</a>${amzUrl(D, p) ? ` <a class="btn amz" href="${esc(amzUrl(D, p))}" target="_blank" rel="sponsored nofollow noopener">🛒 Buy ${esc(p.n)} on Amazon</a>` : ''}</p>
${amzUrl(D, p) ? `<p class="s amz">Paid link: ${AMZ_NOTE} Prices and stock are on Amazon.</p>` : ''}
${stdLinksHTML(D, p)}
${mineHTML(p)}
${swatchesHTML(p, sw)}
${photosHTML(p, ph)}
${mt ? `<h2 class="sec">Metallic matches</h2><p class="s">${esc(p.n)} is a metallic${p.t === 'pearl' ? ' (pearl)' : ''} paint, so these are metallic and pearl paints only.</p>` : ''}
${grid('near')}
${xgrid ? `<h2 class="sec">${mt ? 'Non-metallic colours' : 'Metallic matches'}</h2><p class="s">${mt
    ? `The nearest non-metallic paint in each brand to ${esc(p.n)}'s swatch, for non-metallic metal (NMM) or a matt alternative. A different finish, so not a straight swap.`
    : `The nearest metallic paint in each brand to ${esc(p.n)}'s colour. A different finish, so not a straight swap.`}</p>${xgrid}` : ''}
${allHTML}
${reviewsHTML(p, rv)}
${compareLinksHTML(D, p)}
${usedInHTML(p, rs)}`;
  return page({
    title, desc, path: paintUrl(p), body, img: `${SITE}${paintUrl(p)}/card.png?v=${cardVer(paintCard(D, p, best.map(o => o.m)))}`, imgAlt: `${brandName} ${p.n} swatch and its closest matches`,
    crumbs: [['Paints', '/paints'], [br.name, '/paints/' + br.slug], [p.n, paintUrl(p)]], back: `/paints/${br.slug}#${rangeIds(D, br).get(p.g)}`,
    ld: [webPage(paintUrl(p), title, desc, 'WebPage', { about: { '@type': 'Thing', name: `${brandName} ${p.n}`, description: `${range} paint${p.c ? ', code ' + p.c : ''}` },
      ...(ph && ph.length ? { image: ph.map(x => ({ '@type': 'ImageObject', contentUrl: `${SITE}/photos/${x.img}`, thumbnailUrl: `${SITE}/photos/${x.img}/s`,
        caption: photoAlt(p, x), creditText: x.author, creator: { '@type': 'Person', name: x.author } })) } : {}) })],
  });
}

// Share pictures (worker/card.js). A paint: its swatch, wide, then the closest match in up to 5 other brands.
// best: each brand's best match, as the paint page works it out (passed in so the page doesn't do it twice).
function paintCard(D, p, best = matches(D, p).map(o => bestOf(p, o.near)).filter(Boolean)) {
  const br = D.brands[p.b];
  best = [...best].sort((a, b) => a.d - b.d);
  const hs = [...new Set(best.map(m => m.p.h))].filter(h => h !== p.h).slice(0, 5);
  return { kind: `${short(br)} · ${D.GL[p.g] || ''}`, title: p.n, sub: (p.c && p.c !== p.n ? p.c + ' · ' : '') + (best.length ? `Closest matches in ${best.length} other brand${best.length === 1 ? '' : 's'}` : 'Paint page'),
    colours: [p.h, ...hs], lead: hs.length ? 2.5 : 1, note: 'Swatch colours are estimates' };
}
// Two paints compared: both swatches side by side.
function vsCard(D, a, b) {
  const A = D.brands[a.b], B = D.brands[b.b], d = dE(a, b);
  return { kind: 'Paint comparison', title: `${a.n} vs ${b.n}`, sub: `${A === B ? short(A) : short(A) + ' vs ' + short(B)} · ΔE ${d.toFixed(0)}, ${closeness(d)}`,
    colours: [a.h, b.h], note: 'Swatch colours are estimates' };
}
// The picture's version: changes with anything drawn on it, so link previews fetch the new one.
const cardVer = c => { let h = 0; for (const ch of JSON.stringify(c)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h.toString(36) };

// "Buy on Amazon": a tagged Amazon search for brand + range + name (+ the code where shops list it). Mirrors amzPaint() in app.js.
const AMZ_CODE = /^(?:\d{2}\.\d{3}|AK\d{3,}|RC\d{3,}|A\.MIG-\d+|ATOM-\d+|XF?-\d+|\d{5})$/;
export function amzUrl(D, p) {
  if (!D.amzTag || p.g === 'B' || p.b === undefined) return '';
  const q = [D.brands[p.b].name.split(' / ')[0], D.GL[p.g] || '', p.n, AMZ_CODE.test(p.c || '') ? p.c : ''].join(' ').replace(/\s+/g, ' ').trim();
  return 'https://www.amazon.com/s?k=' + encodeURIComponent(q) + '&tag=' + encodeURIComponent(D.amzTag);
}
export const AMZ_NOTE = 'As an Amazon Associate, The Painters Desk earns from qualifying purchases.';

// The paint pop-up on guide pages (/paints/<brand>/<paint>?look=1): the paint and its best match in up to 8 brands, the
// most-searched brands first, the same picks as the paint page.
function paintLook(D, p) {
  const br = D.brands[p.b];
  const best = matches(D, p).map(o => { const m = bestOf(p, o.near); return m && { br: o.br, m } }).filter(Boolean)
    .sort((a, b) => popRank(a.br) - popRank(b.br)).slice(0, 8);
  return { n: p.n, c: p.c || '', b: br.name, r: D.GL[p.g] || '', h: p.h, u: paintUrl(p), w: '/#/?paint=' + encodeURIComponent(p.g + '|' + p.c + '|' + p.n), a: amzUrl(D, p),
    m: best.map(x => ({ b: short(x.br), n: label(x.m.p), h: x.m.p.h, u: paintUrl(x.m.p), d: Math.round(x.m.d), q: closeness(x.m.d) })) };
}

/* ---------- "X vs Y" comparison pages: /paints/<brand>/<paint>/vs/<brand>/<paint> ---------- */

// The pair's address puts the two paints in a fixed order, so each pair has one page.
const vsUrl = (a, b) => a.url < b.url ? `${a.url}/vs/${b.url.slice(8)}` : `${b.url}/vs/${a.url.slice(8)}`;
// ⇄ after a match: a link to the two paints' side-by-side page. nofollow, since most pairs are noindex pages crawlers needn't walk.
const cmpA = (a, b) => a && b && a !== b && a.url && b.url ? ` <a class="cmpx" href="${vsUrl(a, b)}" rel="nofollow" title="Compare side by side" aria-label="Compare ${esc(a.n)} with ${esc(b.n)} side by side">⇄</a>` : '';
const hdS2 = (a, b) => (b - a + 540) % 360 - 180;
// Section of the paint types guide that explains each type (the paint page links its Type to it).
const TYPE_SEC = { op: 'base-paints', met: 'metallic-paints', pearl: 'pearl-and-iridescent-paints', con: 'contrast-and-speed-paints', wash: 'shades-and-washes', ink: 'inks-glazes-and-transparents', fx: 'fluorescent-paints', tech: 'technical-paints' };
const TYPE_ONE = { op: 'an opaque base/layer paint', met: 'a metallic', pearl: 'a pearl paint', con: 'a one-coat contrast-style paint', wash: 'a wash/shade', ink: 'an ink, glaze or transparent paint', fx: 'a fluorescent or effect paint', tech: 'a technical paint or medium' };

// The pairs the site links to and lists in the sitemap: for each paint, its nearest same-type paint in its own brand
// (people compare e.g. two Citadel shades) and its closest match in Citadel, Vallejo and Army Painter, when under ΔE 11.
// Pairs people search for as "X vs Y" (Search Console, Nov 2026) that the nearest-paint rule doesn't pick on its own.
const EXTRA_VS = [['citadel/carroburg-crimson', 'citadel/berserker-bloodshade'], ['citadel/pallid-wych-flesh', 'citadel/rakarth-flesh'],
  ['citadel/tesseract-glow', 'citadel/striking-scorpion-green'], ['pro-acryl/ivory', 'pro-acryl/bright-ivory'],
  ['citadel/nuln-oil', 'citadel/agrax-earthshade'], ['citadel/agrax-earthshade', 'citadel/reikland-fleshshade']];
const bySlugPath = (D, x) => { const [b, s] = x.split('/'), br = D.brands.find(y => y.slug === b); return br && br.bySlug.get(s) };
// Tone Pro tones (T1-T7 of one colour) are only compared with each other, so they don't crowd out plain paints.
const noTone = (D, p, bi) => p.g === 'p' ? undefined : D.brands[bi].groups.filter(g => g !== 'p');
// Comparison pages Google may index: the ones that had Google search impressions (Search Console, 24 Oct-18 Nov 2026)
// plus EXTRA_VS. On 12 Nov 2026 Google stopped ranking the site, nine days after ~13,000 generated comparison pages went
// into the sitemap, so every other pair is marked noindex and left out of the sitemap. Visitors still see and reach them all.
const KEEP_VS = new Set([
  '/paints/ak-interactive/imperial-blue/vs/citadel/macragge-blue', '/paints/ak-interactive/ral-8020-braun/vs/citadel/baneblade-brown',
  '/paints/ak-interactive/ultramarine/vs/citadel/macragge-blue', '/paints/ammo-by-mig/blood-red/vs/vallejo/scarlet-blood',
  '/paints/army-painter/algae-green/vs/army-painter/desolate-brown', '/paints/army-painter/blue-flux/vs/army-painter/shieldwall-blue',
  '/paints/army-painter/chimera-red/vs/citadel/word-bearers-red', '/paints/army-painter/greenskin-warpaints-air/vs/citadel/orruk-flesh',
  '/paints/army-painter/grim-black/vs/citadel/black-templar', '/paints/army-painter/grimdark-shadow/vs/citadel/agrax-earthshade',
  '/paints/army-painter/heavy-metal/vs/mr-hobby/burnt-iron-n-76', '/paints/army-painter/magecast-magenta/vs/citadel/genestealer-purple',
  '/paints/army-painter/matt-white/vs/tamiya/flat-white', '/paints/army-painter/olive-drab/vs/citadel/ogryn-camo',
  '/paints/army-painter/pale-sand/vs/pro-acryl/bright-ivory', '/paints/army-painter/runic-grey/vs/citadel/space-wolves-grey',
  '/paints/army-painter/sepia-tone/vs/citadel/agrax-earthshade', '/paints/army-painter/strong-tone/vs/citadel/agrax-earthshade',
  '/paints/army-painter/voodoo-shade/vs/citadel/mortarion-grime', '/paints/army-painter/warm-skin-shade/vs/citadel/reikland-fleshshade',
  '/paints/citadel/abaddon-black/vs/mr-hobby/black', '/paints/citadel/agrax-earthshade/vs/citadel/reikland-fleshshade',
  '/paints/citadel/astorath-red/vs/citadel/evil-sunz-scarlet-colour-air',
  '/paints/citadel/balthasar-gold-colour-air/vs/vallejo/arcane-gold-77-177-airbrush',
  '/paints/citadel/balthasar-gold-colour-air/vs/vallejo/imperial-gold-77-143-shade', '/paints/citadel/balthasar-gold/vs/vallejo/bronze',
  '/paints/citadel/berserker-bloodshade/vs/citadel/carroburg-crimson', '/paints/citadel/brass-scorpion/vs/reaper/tarnished-brass',
  '/paints/citadel/corvus-black-colour-air/vs/mr-hobby/black', '/paints/citadel/corvus-black/vs/mr-hobby/flat-black-h-12',
  '/paints/citadel/cygor-brown/vs/citadel/wyldwood', '/paints/citadel/dawnstone-colour-air/vs/vallejo/concrete',
  '/paints/citadel/dawnstone-colour-dry/vs/vallejo/concrete', '/paints/citadel/flash-gitz-yellow/vs/mr-hobby/yellow-h-4',
  '/paints/citadel/hawkshroud-yellow-t4/vs/citadel/yriel-yellow', '/paints/citadel/iron-hands-steel/vs/mr-hobby/burnt-iron',
  '/paints/citadel/kakophoni-purple/vs/two-thin-coats/spectral-purple', '/paints/citadel/khorne-red/vs/citadel/word-bearers-red',
  '/paints/citadel/khorne-red/vs/vallejo/nocturnal-red', '/paints/citadel/moot-green/vs/citadel/warpstone-glow',
  '/paints/citadel/phoenician-purple/vs/vallejo/magenta', '/paints/citadel/pink-horror/vs/two-thin-coats/cyber-pink',
  '/paints/citadel/screaming-skull/vs/vallejo/aged-white', '/paints/citadel/ulthuan-grey/vs/mr-hobby/light-gull-gray',
  '/paints/citadel/white-scar/vs/formula-p3/underbelly-blue', '/paints/citadel/wrack-white/vs/pro-acryl/bright-ivory',
  '/paints/formula-p3/morrow-white/vs/vallejo/dead-white', '/paints/kimera-kolors/phthalo-blue-gs/vs/kimera-kolors/phthalo-blue-rs',
  '/paints/mr-hobby/chocolate-brown/vs/mr-hobby/mahogany', '/paints/mr-hobby/metal-black/vs/vallejo/gunmetal',
  '/paints/pro-acryl/bright-ivory/vs/pro-acryl/heavy-warm-white', '/paints/pro-acryl/bright-ivory/vs/pro-acryl/ivory',
  '/paints/reaper/ruby-red/vs/vallejo/forged-red-77-125-base', '/paints/tamiya/royal-blue/vs/tamiya/sea-blue',
  '/paints/vallejo/grey-blue-70-943/vs/vallejo/pastel-blue',
  // Bing Webmaster Tools flagged these as important pages behind noindex (Dec 2026).
  '/paints/army-painter/thunderous-blue/vs/citadel/thunderhawk-blue', '/paints/citadel/leviathan-purple/vs/citadel/shyish-purple'
]);
const vsKept = (D, a, b) => KEEP_VS.has(vsUrl(a, b)) || EXTRA_VS.some(([x, y]) => { const u = bySlugPath(D, x), v = bySlugPath(D, y); return (u === a && v === b) || (u === b && v === a) });
// The indexable comparison pages for the sitemap: the EXTRA_VS pairs plus the kept addresses (searched pairs) that still
// point at two real paints.
function keptVsUrls(D) {
  // Built from the short kept lists only: working out every paint's pairs (vsPairs) takes seconds, too slow for a request.
  const out = new Set();
  EXTRA_VS.forEach(([x, y]) => { const a = bySlugPath(D, x), b = bySlugPath(D, y); if (a && b && a !== b) out.add(vsUrl(a, b)) });
  KEEP_VS.forEach(u => { const [x, y] = u.slice(8).split('/vs/'), a = bySlugPath(D, x), b = bySlugPath(D, y); if (a && b && a !== b && vsUrl(a, b) === u) out.add(u) });
  return [...out];
}
function vsOf(D, p) {
  if (!D.vsOf) D.vsOf = new Map();
  if (D.vsOf.has(p)) return D.vsOf.get(p);
  const mine = [];
  const own = D.brands[p.b].paints.filter(q => q !== p && q.n !== p.n && q.t === p.t && (q.g !== 'p' || p.g === 'p')).map(q => ({ p: q, d: dE(p, q) })).sort((a, b) => a.d - b.d)[0];
  if (own && own.d < 11) mine.push(own.p);
  ['citadel', 'vallejo', 'army-painter'].forEach(sl => {
    const bi = D.brands.findIndex(b => b.slug === sl);
    if (bi < 0 || bi === p.b) return;
    const m = bestIn(D, p, bi, noTone(D, p, bi));
    if (m && m.d < 11 && !mine.includes(m.p)) mine.push(m.p);
  });
  EXTRA_VS.forEach(([x, y]) => {
    const a = bySlugPath(D, x), b = bySlugPath(D, y), q = a === p ? b : b === p ? a : null;
    if (q && !mine.includes(q)) mine.push(q);
  });
  D.vsOf.set(p, mine);
  return mine;
}
function vsPairs(D) {
  if (D.vs) return D.vs;
  const seen = new Map();
  D.P.filter(p => p.url).forEach(p => vsOf(D, p).forEach(q => { const u = vsUrl(p, q); if (!seen.has(u)) seen.set(u, [p, q]) }));
  return D.vs = [...seen.values()];
}

function compareLinksHTML(D, p) {
  const qs = vsOf(D, p);
  return `<section class="panel cmpp" id="compare"><h2>Compare side by side</h2>${comparePicker(p, `Compare ${p.n} with any paint`)}${qs.length ? `<ul class="m">${qs.map(q => `<li><i class="sw" style="background:${q.h}"></i><span><a href="${vsUrl(p, q)}">${esc(p.n)} vs ${esc(q.n)}</a><em>${esc(short(D.brands[q.b]))} ${esc(D.GL[q.g])} · ΔE ${dE(p, q).toFixed(0)}, ${closeness(dE(p, q))}</em></span></li>`).join('')}</ul>` : ''}</section>${CMP_JS}`;
}

// "Compare with any paint" box: type a paint, pick it, and go to the side-by-side page of keep vs that paint. Uses the same
// search list and matching as the Find a paint box. Without JavaScript it is a plain search form.
let cmpN = 0;
function comparePicker(keep, lbl) {
  const id = 'cpq' + (++cmpN % 1000);
  return `<form class="psch cmpk" action="/paints/search" method="get" role="search" data-keep="${esc(keep.url)}">
<label for="${id}" class="cmpl">${esc(lbl)}</label><div class="cmpr">
<input id="${id}" name="q" type="search" placeholder="Type a paint name or code" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="${id}l" aria-autocomplete="list">
<ul id="${id}l" class="psl" role="listbox" hidden></ul></div></form>`;
}
const CMP_JS = `<script>(function(){var __name=function(f){return f};${findPaints.toString()}
var d=document,L=null,ld;
function load(){return ld||(ld=fetch('/paints/search.json').then(function(r){return r.json()}).then(function(x){L=x}).catch(function(){ld=null}))}
[].forEach.call(d.querySelectorAll('form.cmpk'),function(f){if(f.dataset.on)return;f.dataset.on=1;
 var q=f.querySelector('input'),ul=f.querySelector('ul'),keep=f.dataset.keep,hits=[],on=-1;
 function go(h){if(h.u===keep)return;location.href=keep+'/vs/'+h.u.slice(8)}
 function show(i){on=i;[].forEach.call(ul.children,function(li,k){li.setAttribute('aria-selected',k===on?'true':'false');if(k===on)li.scrollIntoView({block:'nearest'})});
  if(on>=0)q.setAttribute('aria-activedescendant',ul.id+on);else q.removeAttribute('aria-activedescendant')}
 function close(){ul.hidden=true;q.setAttribute('aria-expanded','false');show(-1)}
 function draw(){if(!L){load().then(draw);return}hits=findPaints(L,q.value,12).filter(function(h){return h.u!==keep});ul.textContent='';
  if(!q.value.trim()){close();return}
  if(!hits.length){var e=d.createElement('li');e.className='none';e.textContent='No paints match';ul.append(e)}
  hits.forEach(function(h,k){var li=d.createElement('li'),a=d.createElement('a'),i=d.createElement('i'),t=d.createElement('span'),em=d.createElement('em');
   li.id=ul.id+k;li.setAttribute('role','option');a.href=keep+'/vs/'+h.u.slice(8);a.tabIndex=-1;a.rel='nofollow';i.className='sw';i.style.background=h.h;t.textContent=h.n+(h.c?' ('+h.c+')':'');em.textContent=h.b+' · '+h.r;
   t.append(em);a.append(i,t);li.append(a);ul.append(li)});
  ul.hidden=false;q.setAttribute('aria-expanded','true');show(hits.length?0:-1)}
 q.addEventListener('focus',load);q.addEventListener('input',draw);
 q.addEventListener('keydown',function(e){if(ul.hidden&&e.key!=='ArrowDown')return;
  if(e.key==='ArrowDown'){e.preventDefault();if(ul.hidden)draw();else show(Math.min(on+1,hits.length-1))}
  else if(e.key==='ArrowUp'){e.preventDefault();show(Math.max(on-1,0))}
  else if(e.key==='Escape'){close()}});
 f.addEventListener('submit',function(e){if(hits[on]&&!ul.hidden){e.preventDefault();go(hits[on])}});
 d.addEventListener('click',function(e){if(!f.contains(e.target))close()})})})()</script>`;

// How b differs from a, in words: lighter/darker, brighter/more muted, warmer/cooler.
function diffWords(a, b) {
  const out = [], dL = b.lab[0] - a.lab[0], dC = chromaOf(b) - chromaOf(a);
  if (Math.abs(dL) >= 3) out.push(`${Math.abs(dL) >= 10 ? 'noticeably ' : 'a little '}${dL > 0 ? 'lighter' : 'darker'}`);
  if (Math.abs(dC) >= 4) out.push(`${Math.abs(dC) >= 12 ? 'much ' : ''}${dC > 0 ? 'more saturated' : 'more muted'}`);
  if (chromaOf(a) > 8 && chromaOf(b) > 8) {
    const toWarm = Math.abs(hdS2(hueOf(a), 60)) - Math.abs(hdS2(hueOf(b), 60));
    if (Math.abs(toWarm) >= 6) out.push(toWarm > 0 ? 'warmer' : 'cooler');
  }
  return out;
}

// "Closest in my collection" on paint pages: the browser asks GET /api/collection/closest (worker/index.js -> closestOwned) and
// fills this in for a signed-in painter; signed-out visitors and search engines never see it.
// Painted swatches (photos.js paintSwatches, migration 0033): painters' own photos of this paint brushed out, each with the
// colour they picked from it and how far that is from the site's estimate. Shown beside the estimate, never instead of it.
// sw: the list, or null when the table isn't there yet (the section is left out). The script adds the Add your swatch
// pop-up (photo, tap to pick the colour, primer, note), Remove on the painter's own swatch, and Report on the others.
const SW_BASE = { white: 'white primer', grey: 'grey primer', black: 'black primer' };
function swatchesHTML(p, sw) {
  if (!sw) return '';
  const li = x => { const d = dE(p, { lab: hexLab(x.hex) });
    return `<li data-sw="${esc(x.id)}" data-by="${esc(x.author_id)}"><figure><a class="swph" href="/photos/${esc(x.img)}" target="_blank" rel="noopener"><img src="/photos/${esc(x.img)}/s" alt="${esc(`${p.n} painted swatch by ${x.author}`)}" width="480" height="480" loading="lazy" decoding="async"></a>
<figcaption><span class="swpk"><i class="sw" style="background:${esc(x.hex)}"></i><b>${esc(x.hex)}</b></span><em>ΔE ${d.toFixed(0)} from the estimate, ${closeness(d)}</em><em>by <a href="/#/u/${encodeURIComponent(x.author_id)}">${esc(x.author)}</a>${SW_BASE[x.base] ? ' · over ' + SW_BASE[x.base] : ''}</em>${x.note ? `<em class="swn">“${esc(x.note)}”</em>` : ''}</figcaption></figure></li>` };
  return `<section class="panel" id="swatches"><h2>Painted swatches of ${esc(p.n)}</h2>
<p class="s">Real swatches painted and photographed by painters on The Painters Desk, with the colour each one picked from their photo. Light, camera and primer all change how a photo looks, so these sit beside the site's estimate (${p.h}) rather than replace it.</p>
${sw.length ? `<ul class="swl">${sw.map(li).join('')}</ul>` : `<p class="s">No painted swatches of ${esc(p.n)} yet. If you've painted it, add the first one.</p>`}
<p class="pbtns"><button class="btn" type="button" id="swAdd">＋ Add your swatch</button></p></section>
${swDialog(p)}<dialog class="pd" id="swRp" aria-labelledby="swRT"><form id="swRF" method="dialog"><h2 id="swRT">Report this swatch</h2><p>It stays hidden until we've looked at it.</p>
<label>Reason <select id="swRr"><option value="spam">Not this paint, or spam</option><option value="nudity">Nudity or sexual content</option><option value="violence">Violence or gore</option><option value="hate">Hate or harassment</option><option value="other">Something else</option></select></label>
<label>Details (optional) <input id="swRn" maxlength="300"></label><p class="err" id="swRe2"></p>
<div class="row"><button class="btn" type="button" data-swx>Cancel</button><button class="btn pri dan" type="submit">Send report</button></div></form></dialog>
<script>(function(){var d=document,$=function(i){return d.getElementById(i)},R=$('swRp'),rid='';
$('swRF').onsubmit=function(e){e.preventDefault();fetch('/api/reports',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'swatch',id:rid,reason:$('swRr').value,note:$('swRn').value})})
 .then(function(r){return r.json().catch(function(){return {}}).then(function(x){if(!r.ok)throw new Error(x.error||'Something went wrong');R.close();var li=d.querySelector('#swatches li[data-sw="'+rid+'"]');if(li)li.remove()})}).catch(function(err){$('swRe2').textContent=err.message})};
R.querySelector('[data-swx]').onclick=function(){R.close()};R.onclick=function(e){if(e.target===R)R.close()};
fetch('/api/swatches?paint=${encodeURIComponent(p.g + '|' + p.c + '|' + p.n)}',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(x){if(!x)return;
 x.swatches.forEach(function(s){if(s.mine)window.pdSwMine=true});
 d.querySelectorAll('#swatches li[data-sw]').forEach(function(li){var s=x.swatches.filter(function(s){return s.id===li.dataset.sw})[0],b=d.createElement('button');b.type='button';b.className='swact';
  if(s&&(s.mine||x.admin)){b.textContent=s.mine?'Remove mine':'Remove (admin)';b.onclick=function(){if(b.dataset.c){b.disabled=true;fetch('/api/swatches/'+encodeURIComponent(s.id),{method:'DELETE',credentials:'same-origin'}).then(function(r){if(!r.ok)throw 0;li.remove()}).catch(function(){b.disabled=false;b.textContent='Could not remove'})}else{b.dataset.c=1;b.textContent='Tap again to remove'}}}
  else{b.textContent='Report';b.onclick=function(){rid=li.dataset.sw;$('swRe2').textContent='';$('swRF').reset();R.showModal()}}
  li.querySelector('figcaption').append(b)})}).catch(function(){})})()</script>
`;
}

// The Add your swatch pop-up (#swDlg), opened by #swAdd. With p (a paint page) it is for that paint and the page reloads
// after adding. Without p (All paints) the painter searches for the paint first, and after each swatch the pop-up stays
// open with the photo cleared, so several can be added in a row. Sends the paint's page address; the API finds the paint.
function swDialog(p) {
  const pickHTML = p ? '' : `<div class="c2s"><label for="swQ" class="cmpl">Paint</label><div class="cmpr"><input id="swQ" type="search" placeholder="Type a paint name or code" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="swQl" aria-autocomplete="list"><ul id="swQl" class="psl" role="listbox" hidden></ul></div><p class="c2p" id="swP" hidden></p></div>`;
  return `<dialog class="pd swd" id="swDlg" aria-labelledby="swT"><form id="swF" method="dialog"><h2 id="swT">${p ? `Add your swatch of ${esc(p.n)}` : 'Upload a painted swatch'}</h2>
<div id="swIn" hidden><p>Sign in to add your painted swatches.</p><div class="row"><button class="btn" type="button" data-swx>Cancel</button><a class="btn pri" href="/#/account">Sign in</a></div></div>
<div id="swBody" hidden><p>${p ? `Paint a patch of ${esc(p.n)}` : 'Pick the paint, then add a photo of a patch of it'}, taken in daylight. Tap the painted part to pick its colour.</p>
<p class="ok" id="swOk" hidden></p>${pickHTML}
<label class="swfl">Photo <input type="file" id="swFile" accept="image/*"></label>
<div class="swcv" id="swCv" hidden><canvas id="swC" aria-label="Your photo. Tap the painted part to pick its colour."></canvas><i id="swDot"></i></div>
<div class="swcmp" id="swCmp" hidden><span><i class="sw" id="swMine"></i> Your colour <b id="swHex"></b></span><span><i class="sw" id="swEst"${p ? ` style="background:${p.h}"` : ''}></i> Site estimate <b id="swEstH">${p ? p.h : ''}</b></span><em>Tap another spot to pick again.</em></div>
<label>Painted over <select id="swBase"><option value="">Not saying</option><option value="white">White primer</option><option value="grey">Grey primer</option><option value="black">Black primer</option></select></label>
<label>Note (optional) <input id="swNote" maxlength="200" placeholder="e.g. two thin coats, matt varnish"></label>
<p class="s" id="swRe" hidden>This replaces the swatch you added before.</p>
<p class="err" id="swErr"></p>
<div class="row"><button class="btn" type="button" data-swx>${p ? 'Cancel' : 'Done'}</button><button class="btn pri" type="submit" id="swGo" disabled>Add swatch</button></div></div></form></dialog>
<script>(function(){var __name=function(f){return f};${p ? '' : findPaints.toString()}
var d=document,$=function(i){return d.getElementById(i)},D=$('swDlg'),U=${p ? JSON.stringify(p.url) : 'null'},me=null,img=null,hex='';if(!D)return;
function lin(v){v/=255;return v>.04045?Math.pow((v+.055)/1.055,2.4):v/12.92}function gam(v){v=v>.0031308?1.055*Math.pow(v,1/2.4)-.055:12.92*v;return Math.round(Math.max(0,Math.min(1,v))*255)}
D.querySelectorAll('[data-swx]').forEach(function(b){b.onclick=function(){D.close()}});D.onclick=function(e){if(e.target===D)D.close()};
fetch('/api/me',{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(r){me=r.user||null}).catch(function(){});
function ready(){$('swGo').disabled=!(img&&hex&&U)}
$('swAdd').onclick=function(){$('swIn').hidden=!!me;$('swBody').hidden=!me;$('swRe').hidden=!(U&&window.pdSwMine);$('swErr').textContent='';D.showModal()};
var C=$('swC'),X=C.getContext('2d'),full=d.createElement('canvas'),FX=full.getContext('2d',{willReadFrequently:true});
function pick(fx,fy){var r=Math.max(3,Math.round(Math.min(full.width,full.height)*.02)),x0=Math.max(0,Math.round(fx*full.width)-r),y0=Math.max(0,Math.round(fy*full.height)-r),w=Math.min(full.width-x0,2*r),h=Math.min(full.height-y0,2*r),px=FX.getImageData(x0,y0,w,h).data,s=[0,0,0],n=0;
 for(var i=0;i<px.length;i+=4){s[0]+=lin(px[i]);s[1]+=lin(px[i+1]);s[2]+=lin(px[i+2]);n++}
 hex='#'+s.map(function(v){return gam(v/n).toString(16).padStart(2,'0')}).join('');
 var dot=$('swDot');dot.style.left=fx*100+'%';dot.style.top=fy*100+'%';dot.style.background=hex;$('swMine').style.background=hex;$('swHex').textContent=hex;$('swCmp').hidden=false;ready()}
$('swFile').onchange=function(){var f=this.files[0];img=null;hex='';ready();$('swErr').textContent='';$('swOk').hidden=true;if(!f)return;
 createImageBitmap(f).then(function(b){var k=Math.min(1,1600/Math.max(b.width,b.height));full.width=Math.round(b.width*k);full.height=Math.round(b.height*k);FX.drawImage(b,0,0,full.width,full.height);
  var v=Math.min(1,640/full.width);C.width=Math.round(full.width*v);C.height=Math.round(full.height*v);X.drawImage(full,0,0,C.width,C.height);$('swCv').hidden=false;img=full;pick(.5,.5)})
 .catch(function(){$('swErr').textContent='That photo could not be opened. Try a JPEG or PNG.'})};
C.onclick=function(e){var r=C.getBoundingClientRect();pick(Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),Math.min(1,Math.max(0,(e.clientY-r.top)/r.height)))};
function post(u,b,t){return fetch(u,{method:'POST',credentials:'same-origin',headers:{'Content-Type':t||'application/json'},body:b}).then(function(r){return r.json().catch(function(){return {}}).then(function(x){if(!r.ok)throw new Error(x.error||'Something went wrong ('+r.status+')');return x})})}
${p ? '' : `var L=null,ld,Q=$('swQ'),ul=$('swQl'),P=$('swP'),hits=[],on=-1,name='';
function load(){return ld||(ld=fetch('/paints/search.json').then(function(r){return r.json()}).then(function(x){L=x}).catch(function(){ld=null}))}
function show(i){on=i;[].forEach.call(ul.children,function(li,j){li.setAttribute('aria-selected',j===on?'true':'false');if(j===on)li.scrollIntoView({block:'nearest'})});if(on>=0)Q.setAttribute('aria-activedescendant',ul.id+on);else Q.removeAttribute('aria-activedescendant')}
function close(){ul.hidden=true;Q.setAttribute('aria-expanded','false');show(-1)}
function choose(h){U=h.u;name=h.n;Q.value='';close();P.textContent='';var i=d.createElement('i'),b=d.createElement('b'),em=d.createElement('em');i.className='sw';i.style.background=h.h;b.textContent=h.n+(h.c?' ('+h.c+')':'');em.textContent=h.b+' · '+h.r;P.append(i,b,em);P.hidden=false;
 $('swEst').style.background=h.h;$('swEstH').textContent=h.h;$('swOk').hidden=true;ready();if(!img)$('swFile').focus()}
function draw(){if(!L){load().then(draw);return}hits=findPaints(L,Q.value,12);ul.textContent='';if(!Q.value.trim()){close();return}
 if(!hits.length){var x=d.createElement('li');x.className='none';x.textContent='No paints match';ul.append(x)}
 hits.forEach(function(h,j){var li=d.createElement('li'),a=d.createElement('a'),i=d.createElement('i'),t=d.createElement('span'),em=d.createElement('em');
  li.id=ul.id+j;li.setAttribute('role','option');a.href=h.u;a.tabIndex=-1;i.className='sw';i.style.background=h.h;t.textContent=h.n+(h.c?' ('+h.c+')':'');em.textContent=h.b+' · '+h.r;
  a.onclick=function(ev){ev.preventDefault();choose(h)};t.append(em);a.append(i,t);li.append(a);ul.append(li)});
 ul.hidden=false;Q.setAttribute('aria-expanded','true');show(hits.length?0:-1)}
Q.onfocus=load;Q.oninput=draw;
Q.onkeydown=function(e){if(ul.hidden)return;if(e.key==='ArrowDown'){e.preventDefault();show(Math.min(hits.length-1,on+1))}else if(e.key==='ArrowUp'){e.preventDefault();show(Math.max(0,on-1))}else if(e.key==='Enter'){e.preventDefault();if(hits[on])choose(hits[on])}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}};`}
$('swF').onsubmit=function(e){e.preventDefault();if(!img||!hex||!U)return;var g=$('swGo');g.disabled=true;g.textContent='Uploading…';$('swErr').textContent='';
 new Promise(function(ok){full.toBlob(ok,'image/jpeg',.85)}).then(function(b){return post('/api/images',b,'image/jpeg')})
 .then(function(x){return post('/api/swatches',JSON.stringify({url:U,image:x.id,hex:hex,base:$('swBase').value,note:$('swNote').value}))})
 .then(function(x){${p ? `location.hash='swatches';location.reload()` : `g.textContent='Add swatch';var o=$('swOk'),a=d.createElement('a');a.href=U+'#swatches';a.textContent=name;o.textContent=(x.replaced?'Replaced your swatch of ':'Added your swatch of ');o.append(a,'. Pick the next paint to add another.');o.hidden=false;
  U=null;img=null;hex='';P.hidden=true;$('swCv').hidden=true;$('swCmp').hidden=true;$('swFile').value='';$('swNote').value='';ready();Q.focus()`}})
 .catch(function(err){$('swErr').textContent=err.message;g.disabled=false;g.textContent='Add swatch'})}})()</script>`;
}

function mineHTML(p) {
  const key = JSON.stringify(p.g + '|' + p.c + '|' + p.n).replace(/</g, '\\u003c');
  return `<section class="panel" id="mine" hidden><h2>Closest in my collection</h2><div id="mineB"></div></section>
<script>(function(){var S=document.getElementById('mine'),B=document.getElementById('mineB');function e(t){return String(t).replace(/[&<>"']/g,function(c){return'&#'+c.charCodeAt(0)+';'})}
fetch('/api/collection/closest?k='+encodeURIComponent(${key}),{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(x){if(!x||!x.user)return;
 var h=x.own?'<p class="s"><b class="ck">✓</b> ${esc(p.n)} is in your collection.'+(x.mine.length?' These are the other paints you own that come nearest to it.':'')+'</p>':'';
 if(!x.n)h='<p class="s">Add the paints you own in <a href="/#/collection">My collection</a> and this shows which of them come nearest to ${esc(p.n)}, with a one-tap compare.</p>';
 else if(x.mine.length)h+=(x.own?'':'<p class="s">The paints you already own that come nearest to ${esc(p.n)}. Tap ⇄ Compare to see the two side by side.</p>')+'<ul class="m mine">'+x.mine.map(function(m){return'<li><i class="sw" style="background:'+e(m.h)+'"></i><span><a href="'+e(m.u)+'">'+e(m.n)+'</a> <a class="cmpx cmpt" href="'+e(m.vs)+'" rel="nofollow" aria-label="Compare ${esc(p.n)} with '+e(m.n)+' side by side">⇄ Compare</a><em>'+e(m.b)+' '+e(m.r)+' · ΔE '+m.d+', '+e(m.q)+(m.t?', a different kind of paint':'')+'</em></span></li>'}).join('')+'</ul><p class="s">Nearest by swatch colour from the '+x.n+' paint'+(x.n===1?'':'s')+' in your collection. Swatch colours are estimates.</p>';
 if(!h)return;B.innerHTML=h;S.hidden=false}).catch(function(){})})()</script>`;
}
// For GET /api/collection/closest: the 3 paints in keys (a painter's collection) nearest to the paint with this key, by the paint page's ΔE.
export async function closestOwned(env, url, key, keys) {
  const D = await load(env, url);
  const byKey = D.byKey || (D.byKey = new Map(D.P.filter(q => q.url).map(q => [q.g + '|' + q.c + '|' + q.n, q])));
  const p = byKey.get(key), own = [...new Set(keys)].map(k => byKey.get(k)).filter(Boolean);
  if (!p) return { n: own.length, own: false, mine: [] };
  const mine = own.filter(q => q !== p).map(q => ({ q, d: dE(p, q) })).sort((a, b) => a.d - b.d).slice(0, 3);
  return { n: own.length, own: own.includes(p), mine: mine.map(({ q, d }) => ({ n: label(q), b: short(D.brands[q.b]), r: D.GL[q.g] || '', h: q.h, u: q.url, vs: vsUrl(p, q),
    d: Math.round(d), q: closeness(d), t: isMetT(q) !== isMetT(p) || (q.t === 'wash') !== (p.t === 'wash') ? 1 : 0 })) };
}

// For POST /api/collection/fit ("Use my paints" on guides, MINE_JS): a painter's own paints in place of a guide's picks.
// sets: [{pool, t: [hex...]}] are the guide's tables and ramps; each gets the same fit as the brand rows (lightness-weighted,
// no repeats) over the owned paints of that pool. paints: [url...] are paint links in the text; each gets ✓ when owned, else
// the nearest owned paint of the same kind (metallic, wash, contrast, opaque) by ΔE, or of any kind when none of that kind is owned.
// sets and paints are capped (40 and 400) so one request stays small.
export async function fitOwned(env, url, keys, { sets = [], paints = [] } = {}) {
  const D = await load(env, url);
  const byKey = D.byKey || (D.byKey = new Map(D.P.filter(q => q.url).map(q => [q.g + '|' + q.c + '|' + q.n, q])));
  const byUrl = D.byUrl || (D.byUrl = new Map(D.P.filter(q => q.url).map(q => [q.url, q])));
  const own = [...new Set(keys)].map(k => byKey.get(k)).filter(Boolean), ownSet = new Set(own);
  const out = (q, d) => ({ n: label(q), b: short(D.brands[q.b]), r: D.GL[q.g] || '', h: q.h, u: q.url, d: Math.round(d), q: closeness(d) });
  const hexOk = h => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h);
  const S = (Array.isArray(sets) ? sets : []).slice(0, 40).map(x => {
    const [ok] = CRAFT_POOL[x && x.pool] || CRAFT_POOL.op, t = (x && Array.isArray(x.t) ? x.t : []).slice(0, 12);
    if (!t.every(hexOk)) return [];
    return fit(t.map(h => ({ t: hexLab(h) })), own.filter(ok)).map(s => s.p ? out(s.p, s.d) : null);
  });
  const kind = q => isMetT(q) ? 'met' : q.t === 'con' ? 'con' : tyG(q.t) === 'wash' ? 'wash' : q.t === 'tech' || q.t === 'fx' ? q.t : 'op';
  const P = {};
  (Array.isArray(paints) ? paints : []).slice(0, 400).forEach(u => {
    const p = typeof u === 'string' && byUrl.get(u);
    if (!p || P[u]) return;
    if (ownSet.has(p)) { P[u] = { o: 1 }; return }
    const near = pool => pool.map(q => ({ q, d: dE(p, q) })).sort((a, b) => a.d - b.d)[0];
    // Primers, varnishes, mediums and fluorescents only ever get one of their own kind.
    const k = kind(p), m = near(own.filter(q => kind(q) === k)) || (k === 'tech' || k === 'fx' ? null : near(own));
    if (m) P[u] = { ...out(m.q, m.d), vs: vsUrl(p, m.q), t: kind(m.q) !== k ? 1 : 0 };
  });
  return { n: own.length, own: own.map(q => q.url), sets: S, paints: P };
}

// "⇄ Compare two paints" button (All paints and the conversion chart): a pop-up with two paint pickers that goes to the pair's
// side-by-side page. Same search list and matching as the Find a paint box. The button stays hidden until the script runs.
const CMP2 = `<p class="cmp2b"><button class="btn" type="button" id="cmp2Btn" hidden>⇄ Compare two paints</button></p>
<dialog class="pd pl cmp2" id="cmp2Dlg" aria-labelledby="cmp2T"><button class="plx" type="button" aria-label="Close">×</button><h2 id="cmp2T">Compare two paints</h2>
<p class="s">Pick any two paints to see them side by side: both swatches, how close they are and how they differ. Swatch colours are estimates.</p>
${[0, 1].map(k => `<div class="c2s"><label for="c2q${k}" class="cmpl">${k ? 'Second' : 'First'} paint</label><div class="cmpr"><input id="c2q${k}" type="search" placeholder="Type a paint name or code" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="c2q${k}l" aria-autocomplete="list"><ul id="c2q${k}l" class="psl" role="listbox" hidden></ul></div><p class="c2p" id="c2p${k}" hidden></p></div>`).join('')}
<p class="err" id="cmp2E"></p><div class="row"><a class="btn pri" id="cmp2Go" aria-disabled="true">Compare side by side</a></div></dialog>`;
const CMP2_JS = `<script>(function(){var __name=function(f){return f};${findPaints.toString()}
var d=document,g=d.getElementById('cmp2Dlg'),btn=d.getElementById('cmp2Btn'),go=d.getElementById('cmp2Go'),E=d.getElementById('cmp2E'),L=null,ld,pick=[null,null];if(!g||!btn)return;
function load(){return ld||(ld=fetch('/paints/search.json').then(function(r){return r.json()}).then(function(x){L=x}).catch(function(){ld=null}))}
function url(){var a=pick[0],b=pick[1];return a&&b&&a.u!==b.u?(a.u<b.u?a.u+'/vs/'+b.u.slice(8):b.u+'/vs/'+a.u.slice(8)):''}
function sync(){var u=url();E.textContent=pick[0]&&pick[1]&&!u?'Pick two different paints.':'';if(u){go.href=u;go.removeAttribute('aria-disabled')}else{go.removeAttribute('href');go.setAttribute('aria-disabled','true')}}
[0,1].forEach(function(k){var q=d.getElementById('c2q'+k),ul=d.getElementById('c2q'+k+'l'),P=d.getElementById('c2p'+k),hits=[],on=-1;
 function show(i){on=i;[].forEach.call(ul.children,function(li,j){li.setAttribute('aria-selected',j===on?'true':'false');if(j===on)li.scrollIntoView({block:'nearest'})});
  if(on>=0)q.setAttribute('aria-activedescendant',ul.id+on);else q.removeAttribute('aria-activedescendant')}
 function close(){ul.hidden=true;q.setAttribute('aria-expanded','false');show(-1)}
 function choose(h){pick[k]=h;q.value='';close();P.textContent='';var i=d.createElement('i'),b=d.createElement('b'),em=d.createElement('em');i.className='sw';i.style.background=h.h;b.textContent=h.n+(h.c?' ('+h.c+')':'');em.textContent=h.b+' · '+h.r;P.append(i,b,em);P.hidden=false;sync();
  var n=d.getElementById('c2q'+(1-k));if(!pick[1-k])n.focus();else go.focus()}
 function draw(){if(!L){load().then(draw);return}hits=findPaints(L,q.value,12);ul.textContent='';if(!q.value.trim()){close();return}
  if(!hits.length){var x=d.createElement('li');x.className='none';x.textContent='No paints match';ul.append(x)}
  hits.forEach(function(h,j){var li=d.createElement('li'),a=d.createElement('a'),i=d.createElement('i'),t=d.createElement('span'),em=d.createElement('em');
   li.id=ul.id+j;li.setAttribute('role','option');a.href=h.u;a.tabIndex=-1;i.className='sw';i.style.background=h.h;t.textContent=h.n+(h.c?' ('+h.c+')':'');em.textContent=h.b+' · '+h.r;
   a.onclick=function(ev){ev.preventDefault();choose(h)};t.append(em);a.append(i,t);li.append(a);ul.append(li)});
  ul.hidden=false;q.setAttribute('aria-expanded','true');show(hits.length?0:-1)}
 q.addEventListener('focus',load);q.addEventListener('input',draw);
 q.addEventListener('keydown',function(ev){if(ev.key==='Enter'){ev.preventDefault();if(hits[on]&&!ul.hidden)choose(hits[on]);return}if(ul.hidden&&ev.key!=='ArrowDown')return;
  if(ev.key==='ArrowDown'){ev.preventDefault();if(ul.hidden)draw();else show(Math.min(on+1,hits.length-1))}
  else if(ev.key==='ArrowUp'){ev.preventDefault();show(Math.max(on-1,0))}
  else if(ev.key==='Escape'&&!ul.hidden){ev.preventDefault();ev.stopPropagation();close()}});
 g.addEventListener('click',function(ev){if(!q.parentNode.contains(ev.target))close()})});
btn.hidden=false;btn.onclick=function(){load();sync();g.showModal();d.getElementById('c2q'+(pick[0]?1:0)).focus()};
go.addEventListener('click',function(ev){if(!url())ev.preventDefault()});
g.querySelector('.plx').onclick=function(){g.close()};
g.addEventListener('click',function(ev){if(ev.target!==g)return;var r=g.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)g.close()})})()</script>`;

function comparePage(D, a, b) {
  const A = D.brands[a.b], B = D.brands[b.b], d = dE(a, b), same = A === B;
  const chart = (links(D).get(a.i) || []).find(([j]) => j === b.i);
  const words = diffWords(a, b), wordsB = diffWords(b, a);
  const who = p => `${short(D.brands[p.b])} ${p.n}`;
  const path = vsUrl(a, b);
  const title = same ? `${a.n} vs ${b.n} (${short(A)}): compared side by side` : `${a.n} vs ${b.n}: ${short(A)} vs ${short(B)} compared`;
  const verdict = d < 1.5 ? 'perfect: as near the same colour as our swatches can tell' : d < 4 ? 'very close: most people won’t see a difference side by side' : d < 7 ? 'close: similar, with a visible difference side by side' : d < 11 ? 'fair: the same colour family, but not a straight swap' : d < 15 ? 'loose: different enough that you should pick on purpose' : d < 22 ? 'very loose: only the same broad colour, expect an obvious difference' : 'poor: a clearly different colour, so not a substitute';
  const typeNote = a.t !== b.t ? ` They are different kinds of paint: ${esc(who(a))} is ${TYPE_ONE[a.t]} and ${esc(who(b))} is ${TYPE_ONE[b.t]}, so they won’t behave the same on the model even where the colour is close.` : '';
  const desc = `${who(a)} vs ${who(b)}: ΔE ${d.toFixed(0)} (${closeness(d)})${words.length ? `; ${b.n} is ${words.join(', ')}` : ''}${chart ? '; the same paint under another name' : ''}. Swatches side by side, plus closer alternatives. Swatch colours are estimates.`;
  const ans = `${closeness(d)[0].toUpperCase() + closeness(d).slice(1)} match (ΔE ${d.toFixed(0)}).` + (words.length ? ` ${b.n} is ${words.join(', ')} than ${a.n}.` : ` The swatches are almost the same.`) + (a.t !== b.t ? ' They are different kinds of paint.' : '');
  const side = p => `<div class="panel"><div class="big" style="background:${p.h};width:100%;height:140px;border-radius:12px" role="img" aria-label="Estimated swatch colour ${p.h}"></div>
<h2><a href="${p.url}">${esc(p.n)}</a></h2><dl><dt>Brand</dt><dd><a href="/paints/${D.brands[p.b].slug}">${esc(D.brands[p.b].name)}</a></dd><dt>Range</dt><dd>${esc(D.GL[p.g])}</dd>${p.c ? `<dt>Code</dt><dd>${esc(p.c)}</dd>` : ''}<dt>Type</dt><dd><a href="/guides/miniature-paint-types#${TYPE_SEC[p.t]}">${esc(TYPE_ONE[p.t])}</a></dd><dt>Swatch</dt><dd>${p.h} (estimate)</dd><dt><abbr title="Lightness, chroma (how vivid) and hue angle">OKLCH</abbr></dt><dd>${okTxt(p.h)}</dd></dl></div>`;
  const alts = (p, q) => {
    const bi = q.b, pool = D.brands[bi].paints.filter(x => x !== p && x !== q && isMetT(x) === isMetT(p) && (x.g !== 'p' || p.g === 'p')), sameT = pool.filter(x => x.t === p.t);
    const xs = (sameT.length ? sameT : pool).map(x => ({ p: x, d: dE(p, x) })).sort((u, v) => u.d - v.d).slice(0, 3);
    return xs.length ? `<section class="panel"><h2>Other ${esc(short(D.brands[bi]))} paints close to ${esc(p.n)}</h2><ul class="m">${xs.map(m => `<li><i class="sw" style="background:${m.p.h}"></i><span><a href="${vsUrl(p, m.p)}">${esc(p.n)} vs ${esc(label(m.p))}</a><em>${esc(D.GL[m.p.g])} · ΔE ${m.d.toFixed(0)}, ${closeness(m.d)}${m.d < d ? ' · closer than ' + esc(q.n) : ''}</em></span></li>`).join('')}</ul></section>` : '';
  };
  const body = `<h1>${esc(a.n)} vs ${esc(b.n)}</h1>
<div class="grid">${side(a)}${side(b)}</div>
<section class="panel cmpp"><h2>Compare with a different paint</h2><div class="grid cmpg">${comparePicker(b, `Swap ${a.n} for…`)}${comparePicker(a, `Swap ${b.n} for…`)}</div></section>${CMP_JS}
<section class="panel prose"><h2>How close are they?</h2>
<p><b>ΔE ${d.toFixed(1)}, ${verdict}.</b> ${words.length ? `${esc(b.n)} is ${words.join(', ')} than ${esc(a.n)}.` : 'Our swatches for the two are almost the same.'}${typeNote}</p>
${chart ? `<p>The ${esc(D.msrc[chart[1]])} says these are the same paint under two names.</p>` : ''}
<h3>Can I use ${esc(b.n)} instead of ${esc(a.n)}?</h3><p>${d < 4 ? 'Yes, for most jobs.' : d < 7 ? 'Usually, if you are not matching paint already on the model.' : d < 11 ? 'Only where an exact match doesn’t matter, such as a new unit or a highlight.' : 'Not as a straight swap; see the closer alternatives below.'} ${esc(ans)}</p>
<h3>Can I use ${esc(a.n)} instead of ${esc(b.n)}?</h3><p>The same difference applies the other way round${wordsB.length ? `: ${esc(a.n)} is ${wordsB.join(', ')}` : ''}.</p>
<p class="s">ΔE is the colour difference between our two swatch estimates: ${CLOSE_TXT}. Real paints also differ in finish, coverage and how they thin, so test before you commit.</p></section>
<p><a class="btn" href="/#/?paint=${encodeURIComponent(a.g + '|' + a.c + '|' + a.n)}">See ${esc(a.n)} on the colour wheel</a> <a class="btn" href="/#/?paint=${encodeURIComponent(b.g + '|' + b.c + '|' + b.n)}">See ${esc(b.n)} on the colour wheel</a></p>
${alts(a, b)}${alts(b, a)}
<p>All matches: <a href="${a.url}">${esc(a.n)} equivalents</a> · <a href="${b.url}">${esc(b.n)} equivalents</a></p>`;
  const faq = { '@type': 'FAQPage', '@id': SITE + path + '#faq', mainEntity: [
    { '@type': 'Question', name: `Can I use ${b.n} instead of ${a.n}?`, acceptedAnswer: { '@type': 'Answer', text: ans } },
    { '@type': 'Question', name: `What is the difference between ${a.n} and ${b.n}?`, acceptedAnswer: { '@type': 'Answer', text: `ΔE ${d.toFixed(0)} (${closeness(d)}).${words.length ? ` ${b.n} is ${words.join(', ')}.` : ''} Swatch colours are estimates.` } }] };
  return page({
    title, desc, path, body, img: `${SITE}${path}/card.png?v=${cardVer(vsCard(D, a, b))}`, imgAlt: `${who(a)} and ${who(b)} swatches side by side`,
    crumbs: [['Paints', '/paints'], [A.name, '/paints/' + A.slug], [a.n, a.url], [`vs ${b.n}`, path]],
    ld: [webPage(path, title, desc), faq],
  });
}

// For tools/check_seo.mjs: builds the standards pages and a spread of comparison pages, returns a summary line.
export function renderExtra(D) {
  const pairs = vsPairs(D), sts = standards(D);
  standardsPage(D); sts.forEach(st => standardPage(D, st));
  pairs.filter((x, i) => i % 50 === 0).forEach(([a, b]) => { if (!comparePage(D, a, b).includes('FAQPage')) throw new Error('Bad compare page') });
  return `${pairs.length} comparison pages (${pairs.filter(([a, b]) => vsKept(D, a, b)).length} indexable), ${sts.length} colour standards (${Object.keys(STD).map(k => k + ' ' + sts.filter(x => x.k === k).length).join(', ')})`;
}

/* ---------- colour standards: RAL, RLM and FS numbers named by the paint makers ---------- */

// Only numbers the maker prints in the paint's name or code count; nothing is guessed from colour.
const STD = { RAL: { len: [4], full: 'RAL', about: 'RAL is the German colour standard used for most German Army vehicle colours (Dunkelgelb, Olivgrün, Rotbraun and more).' },
  RLM: { len: [2], full: 'RLM', about: 'RLM numbers are the German Air Ministry colours used on Luftwaffe aircraft.' },
  FS: { len: [5], full: 'FS', about: 'FS (Federal Standard 595) numbers are the US colour standard used on American aircraft and vehicles.' } };
function standards(D) {
  if (D.std) return D.std;
  const by = new Map();
  D.P.filter(p => p.url).forEach(p => {
    for (const m of (p.n + ' ' + p.c).matchAll(/\b(RAL|RLM|FS)\s?(\d{2,5})(?!\d)/g)) {
      const [, k, n] = m;
      if (!STD[k].len.includes(n.length)) continue;
      const id = k + ' ' + n;
      if (!by.has(id)) by.set(id, { k, n, id, slug: (k + '-' + n).toLowerCase(), ps: [] });
      if (!by.get(id).ps.includes(p)) by.get(id).ps.push(p);
    }
  });
  const nameOf = p => p.n.replace(/\b(RAL|RLM|FS)\s?\d+[A-Z]?\b/g, '').replace(/N[ºo°]\s?\d+|\bopt\.?\s?\d|\bF9\b|\(Met\.\)|\(\s*\)|[\/()]/gi, ' ').replace(/\s+/g, ' ').trim();
  by.forEach(st => {
    const names = st.ps.map(nameOf).filter(Boolean).sort((a, b) => a.length - b.length);
    st.name = names[0] || '';
  });
  return D.std = [...by.values()].sort((a, b) => a.k.localeCompare(b.k) || a.n.localeCompare(b.n));
}

function stdLinksHTML(D, p) {
  const sts = standards(D).filter(st => st.ps.includes(p));
  return sts.length ? `<p>Colour standard: ${sts.map(st => `<a href="/paints/colour-standards/${st.slug}">${esc(st.id)}${st.name ? ' ' + esc(st.name) : ''}</a>`).join(', ')}</p>` : '';
}

function standardPage(D, st) {
  const ref = st.ps[0], path = '/paints/colour-standards/' + st.slug, nm = st.id + (st.name ? ' ' + st.name : '');
  const makers = [...new Set(st.ps.map(p => short(D.brands[p.b])))];
  // Plain opaque ranges only: Tone Pro tones and colour-shift paints aren't what a vehicle or aircraft gets painted with.
  const NOT_STD = ['p', 'D', 'I', 'Q'];
  const others = D.brands.map((B, bi) => ({ B, m: st.ps.some(p => p.b === bi) ? null : bestIn(D, ref, bi, B.groups.filter(g => !NOT_STD.includes(g))) })).filter(x => x.m).sort((x, y) => popRank(x.B) - popRank(y.B));
  const title = `${nm} paint: model paint matches`;
  const desc = `Paints for ${nm}: ${st.ps.slice(0, 3).map(p => `${short(D.brands[p.b])} ${p.n}${p.c ? ' (' + p.c + ')' : ''}`).join(', ')}, plus the nearest colours in ${others.slice(0, 3).map(x => short(x.B)).join(', ')} and more. Swatch colours are estimates.`;
  const li = (p, extra = '') => `<li><i class="sw" style="background:${p.h}"></i><span><a href="${p.url}">${esc(short(D.brands[p.b]))} ${esc(label(p))}</a><em>${esc(D.GL[p.g])}${extra}</em></span></li>`;
  const body = `<h1>${esc(nm)} paint</h1>
<div class="panel hero"><div class="big" style="background:${ref.h}" role="img" aria-label="Estimated swatch colour ${ref.h}"></div>
<dl><dt>Standard</dt><dd>${esc(st.k)}</dd><dt>Number</dt><dd>${esc(st.n)}</dd>${st.name ? `<dt>Name</dt><dd>${esc(st.name)}</dd>` : ''}<dt>Swatch</dt><dd>${ref.h} (estimate, from ${esc(short(D.brands[ref.b]))} ${esc(ref.n)})</dd></dl></div>
<p class="prose">${esc(STD[st.k].about)} Paint makers each mix their own version of a standard colour, and faded or weathered vehicles vary a lot, so expect some difference between brands.</p>
<section class="panel"><h2>Paints labelled ${esc(st.id)}</h2><p class="s">${esc(makers.join(' and '))} name${makers.length === 1 ? 's' : ''} these paints for ${esc(st.id)}.</p><ul class="m">${st.ps.map(p => li(p)).join('')}</ul></section>
${others.length ? `<section class="panel"><h2>Nearest colours in other brands</h2><p class="s">Brands that don't label a paint ${esc(st.id)}: the nearest swatch to ${esc(short(D.brands[ref.b]))} ${esc(ref.n)}. These are colour matches from our estimates, not the maker's own pairing.</p><ul class="m">${others.map(x => li(x.m.p, ` · ΔE ${x.m.d.toFixed(0)}, ${closeness(x.m.d)}`)).join('')}</ul></section>` : ''}
<p><a href="/paints/colour-standards">All RAL, RLM and FS colours</a></p>`;
  return page({ title, desc, path, body, crumbs: [['Paints', '/paints'], ['Colour standards', '/paints/colour-standards'], [st.id, path]], ld: [webPage(path, title, desc)] });
}

function standardsPage(D) {
  const all = standards(D), path = '/paints/colour-standards';
  const title = 'RAL, RLM and FS colours: matching model paints';
  const desc = `Find model paints by colour number: ${all.length} RAL, RLM and FS colours with the paints labelled for each and the nearest colours in other brands. Swatch colours are estimates.`;
  const body = `<h1>RAL, RLM and FS colour numbers</h1>
<p class="prose">Military colours go by a standard number: RAL for German Army vehicles, RLM for Luftwaffe aircraft and FS 595 for US aircraft and vehicles. Pick a number to see the paints whose makers label them with it, and the nearest colours in other brands.</p>
${Object.keys(STD).map(k => { const xs = all.filter(st => st.k === k); return xs.length ? `<section class="panel"><h2>${k}</h2><p class="s">${esc(STD[k].about)}</p><ul class="m">${xs.map(st => `<li><i class="sw" style="background:${st.ps[0].h}"></i><span><a href="/paints/colour-standards/${st.slug}">${esc(st.id)}${st.name ? ' ' + esc(st.name) : ''}</a><em>${st.ps.length} paint${st.ps.length === 1 ? '' : 's'}</em></span></li>`).join('')}</ul></section>` : '' }).join('')}`;
  return page({ title, desc, path, body, crumbs: [['Paints', '/paints'], ['Colour standards', path]], ld: [webPage(path, title, desc, 'CollectionPage')] });
}

/* ---------- paint search (the box at the top of every /paints page) ---------- */

// Every paint as [name, code, brand, range, swatch, address], fetched once by the search box from /paints/search.json.
function searchList(D) {
  if (D.search) return D.search;
  return D.search = D.brands.flatMap(b => b.paints.map(p => [p.n, p.c, short(b), D.GL[p.g] || '', p.h, p.url]));
}
// Army scheme colours for the app's "What can I paint?" and Plan for a project: each colour is [label, hex, kind, paint key]
// (the key only when the guide names a real paint, so owning that exact paint counts as having it).
function armySchemes(D) {
  if (D.armyJSON) return D.armyJSON;
  const out = ARMY_SCHEMES.map(a => ({ ...a, i: a.i.map(([l, t, k]) => {
    if (t[0] === '#') return [l, t, k];
    const p = bySlugPath(D, t); if (!p) throw new Error('Unknown paint in army scheme: ' + t);
    return [l, p.h, k, p.g + '|' + p.c + '|' + p.n];
  }) }));
  return (D.armyJSON = JSON.stringify(out));
}

function searchIndex(D) {
  return D.searchJSON || (D.searchJSON = JSON.stringify(searchList(D)));
}

// Shared by the Worker (no-JavaScript results page) and the browser (the drop-down): the browser gets this function's
// source, so both always agree. Wrangler's bundler wraps inner functions in __name(), so the page defines a stand-in __name. Every word typed must start a word of the paint's name, code, brand or range
// (or appear inside the name); names that start with what was typed come first.
function findPaints(L, q, max) {
  var norm = function (t) { return String(t).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’‘`]/g, '').replace(/[^a-z0-9.]+/g, ' ').trim() };
  // Other names people search a brand by: the company that makes it, or a common short form.
  var A = { 'Pro Acryl': 'monument hobbies', 'Citadel': 'games workshop gw warhammer', 'Army Painter': 'the army painter tap warpaints',
    'Vallejo': 'acrylicos vallejo', 'AK Interactive': 'ak', 'AMMO by Mig': 'mig jimenez', 'Mr. Hobby': 'gsi creos mr color mr hobby',
    'Formula P3': 'privateer press p3', 'Scale75': 'scale 75 scalecolor', 'Green Stuff World': 'gsw', 'Two Thin Coats': 'duncan rhodes ttc',
    'Turbo Dork': 'turbodork', 'Warcolours': 'war colours warcolors', 'Kimera Kolors': 'kimera', 'FolkArt': 'folk art plaid', 'Golden Maple': 'goldenmaple artgoldenmaple', 'NicPro': 'nic pro',
    'Golden': 'golden artist colors', 'Ultracryl': 'ultracryl ultra cryl ultracril', 'Mini Colour': 'mini color minicolour minicolor', 'Reaper': 'reaper miniatures', 'Nocturna Models': 'nocturna', 'Mission Models': 'mmp mission paints', 'Liquitex': 'liquitex professional basics', 'Wargames Foundry': 'foundry paint system', 'Humbrol': 'humbrol enamel acrylic hornby', 'Revell': 'revell aqua color email color', 'Hataka': 'hataka hobby red line blue line orange line', 'Lifecolor': 'life color lifecolour astromodel', 'Darkstar': 'darkstar molten metals darkstar mini', 'Coat d’Arms': 'coat d arms coat darms coat d\'arms black hat' };
  var w = norm(q), ws = w.split(' ').filter(Boolean), out = [];
  if (!ws.length) return out;
  for (var i = 0; i < L.length; i++) {
    var e = L[i], n = norm(e[0]), c = norm(e[1]), hay = ' ' + n + ' ' + c + ' ' + norm(e[2] + ' ' + e[3] + ' ' + (A[e[2]] || '')), ok = true;
    for (var k = 0; k < ws.length && ok; k++) ok = hay.indexOf(' ' + ws[k]) >= 0 || (ws[k].length > 2 && n.indexOf(ws[k]) >= 0);
    if (!ok) continue;
    var s = n === w || c === w ? 0 : n.indexOf(w) === 0 || c.indexOf(w) === 0 ? 1 : (' ' + n).indexOf(' ' + ws[0]) >= 0 ? 2 : 3;
    out.push({ s: s, n: e[0], c: e[1], b: e[2], r: e[3], h: e[4], u: e[5] });
  }
  out.sort(function (a, b) { return a.s - b.s || a.n.length - b.n.length || (a.n < b.n ? -1 : a.n > b.n ? 1 : 0) });
  return max ? out.slice(0, max) : out;
}

function searchBox(q) {
  return `<form class="psch" action="/paints/search" method="get" role="search">
<label for="psq" class="vh">Find a paint</label>
<input id="psq" name="q" type="search" value="${esc(q)}" placeholder="Find a paint: name or code, e.g. Mephiston Red" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="psl" aria-autocomplete="list">
<button class="btn" type="submit">Go</button>
<ul id="psl" class="psl" role="listbox" hidden></ul></form>
<script>(function(){var __name=function(f){return f};${findPaints.toString()}
var d=document,f=d.querySelector('form.psch'),q=d.getElementById('psq'),ul=d.getElementById('psl'),L=null,hits=[],on=-1,ld;
function load(){return ld||(ld=fetch('/paints/search.json').then(function(r){return r.json()}).then(function(x){L=x}).catch(function(){ld=null}))}
function show(i){on=i;[].forEach.call(ul.children,function(li,k){li.setAttribute('aria-selected',k===on?'true':'false');if(k===on)li.scrollIntoView({block:'nearest'})});
 if(on>=0)q.setAttribute('aria-activedescendant','ps'+on);else q.removeAttribute('aria-activedescendant')}
function close(){ul.hidden=true;q.setAttribute('aria-expanded','false');show(-1)}
function draw(){if(!L){load().then(draw);return}hits=findPaints(L,q.value,10);ul.textContent='';
 if(!q.value.trim()){close();return}
 if(!hits.length){var e=d.createElement('li');e.className='none';e.textContent='No paints match';ul.append(e)}
 hits.forEach(function(h,k){var li=d.createElement('li'),a=d.createElement('a'),i=d.createElement('i'),t=d.createElement('span'),em=d.createElement('em');
  li.id='ps'+k;li.setAttribute('role','option');a.href=h.u;a.tabIndex=-1;i.className='sw';i.style.background=h.h;t.textContent=h.n+(h.c?' ('+h.c+')':'');em.textContent=h.b+' · '+h.r;
  t.append(em);a.append(i,t);li.append(a);ul.append(li)});
 ul.hidden=false;q.setAttribute('aria-expanded','true');show(hits.length?0:-1)}
q.addEventListener('focus',load);q.addEventListener('input',draw);
q.addEventListener('keydown',function(e){if(ul.hidden&&e.key!=='ArrowDown')return;
 if(e.key==='ArrowDown'){e.preventDefault();if(ul.hidden)draw();else show(Math.min(on+1,hits.length-1))}
 else if(e.key==='ArrowUp'){e.preventDefault();show(Math.max(on-1,0))}
 else if(e.key==='Escape'){close()}});
f.addEventListener('submit',function(e){if(on>=0&&hits[on]&&!ul.hidden){e.preventDefault();location.href=hits[on].u}});
d.addEventListener('click',function(e){if(!f.contains(e.target))close()})})()</script>`;
}

function searchPage(D, q, hits) {
  const top = hits.slice(0, 100);
  const body = `<h1>${q.trim() ? `Paints matching “${esc(q)}”` : 'Find a paint'}</h1>
${q.trim() ? `<p class="s">${hits.length ? `${hits.length} paint${hits.length === 1 ? '' : 's'}${hits.length > top.length ? `, showing the first ${top.length}` : ''}.` : 'No paints match. Try part of the name, or the paint code.'}</p>` : '<p class="s">Type part of a paint name or its code.</p>'}
${top.length ? `<div class="panel"><ul class="m sr">${top.map(h => `<li><i class="sw" style="background:${h.h}"></i><span><a href="${h.u}">${esc(h.n + (h.c ? ' (' + h.c + ')' : ''))}</a><em>${esc(h.b + ' · ' + h.r)}</em></span></li>`).join('')}</ul></div>` : ''}`;
  return page({
    title: 'Find a paint', desc: 'Search miniature paints by name or code.', path: '/paints/search', q, body,
    crumbs: [['Paints', '/paints'], ['Search', '/paints/search']],
  }).replace('<meta name="description"', '<meta name="robots" content="noindex"><meta name="description"');
}

/* ---------- brand guides ---------- */

// A few lines about each brand. Plain, well-known facts only: anything about how the paints compare comes from the data below.
const BRAND_INFO = {
  'army-painter': 'The Army Painter is a Danish hobby company. Its Warpaints Fanatic range is a large set of dropper-bottle acrylics built around colour triads, Speedpaint is its one-coat range, painted over a light primer, Warpaints Historical is a WWII range of uniform, camo and skin colours, and Warpaints Legacy lists the old Warpaints names with the Fanatic paint that replaced each one.',
  citadel: 'Citadel is Games Workshop\'s paint range, made for Warhammer. Paints are sorted by job: Base paints cover in one coat, Layers build up highlights, Shades sink into recesses, Contrast paints shade and colour in a single coat, and Technical paints add textures and effects.',
  'pro-acryl': 'Pro Acryl is made by Monument Hobbies in the United States. It is a highly pigmented, matt acrylic in dropper bottles, with a Signature range of colours chosen by well-known painters and an Expert Acrylics line.',
  vallejo: 'Acrylicos Vallejo is a Spanish paint maker. Game Color is its range for fantasy and sci-fi miniatures, Model Color has the muted and historical colours, Model Air is thinned for airbrushes, Xpress Color is its one-coat range, Squidmar Color is the range made with painter Squidmar, with metallics, fluorescents and inks, Mecha Color is made for robots and scale models, Game Air and Premium Color are ready for the airbrush, Metal Color and Liquid Metal give real metal finishes, Wash FX adds weathering, and Hobby Paint comes in spray cans.',
  'ak-interactive': 'AK Interactive is a Spanish hobby company best known in scale modelling. Its 3rd Generation acrylics come in Standard, Intense, Pastel, Metallic and Ink types, plus AFV, Figure and Air series and the extra-strong Color Punch paints. Quick Gen is its quick-shade range, and Glow Precision Fluor is a set of enamel fluorescents for glowing details. Real Colors is its lacquer-based acrylic range for scale models, matched to real vehicle and aircraft colours. Xtreme Metal is its lacquer metallic range for airbrushing, and True Metal is a wax-based metallic you buff to a shine.',
  'two-thin-coats': 'Two Thin Coats is the paint range from Duncan Rhodes Painting Academy. Most colours come as triads of a shadow, a midtone and a highlight, so a full three-step ramp is ready to use.',
  'turbo-dork': 'Turbo Dork is an American brand that only makes metallic and colour-shift paints. TurboShift and ZeniShift paints change colour with the viewing angle and look best over the recommended basecoat.',
  tamiya: 'Tamiya is a Japanese model kit maker. Its XF (flat) and X (gloss) acrylics and its spray cans are made for scale models, but are popular for vehicles, terrain and airbrushing miniatures too.',
  scale75: 'Scale75 is a Spanish miniatures and paint company. Scalecolor is a very matt acrylic range, Fantasy & Games has brighter colours, Instant Colors is the one-coat range, Metal n\' Alchemy is its metallics, Prism Effect is a set of Chromaflair colour-shift paints and Drop & Paint is its ready-to-spray airbrush range.',
  'ammo-by-mig': 'AMMO by Mig Jimenez is a Spanish scale modelling company. ATOM is its acrylic range for brush and airbrush, with military and aircraft camouflage colours alongside brights, metallics and washable paints. IONIC Smart Colors is its high-coverage brush range for figures and tabletop games, Acrylic Colors for Figures is its uniform and skin range, Oilbrushers are oil paints in a tube with a brush in the cap, Dio Drybrush and IONIC Drybrush paints are made for drybrushing, Shaders are semi-transparent colours for shading and filters, and AMMO also sells Alclad II lacquer metallics for airbrushing.',
  'mr-hobby': 'Mr. Hobby is the hobby paint brand of GSI Creos in Japan. Mr. Color is its solvent-based acrylic lacquer, Aqueous Hobby Color the water-based acrylic and Acrysion the low-odour water-based range, all with large sets of aircraft, armour and ship colours.',
  reaper: 'Reaper Miniatures is an American miniatures company. Its Master Series Paints come in triads of a shadow, a midtone and a highlight, with skin, metallic, liner, clear and ink colours. The Bones paints (9401 to 9454) are its high-coverage range made for Bones plastic miniatures, and the Pathfinder Colors of Golarion range (89501 to 89556) is named after the Pathfinder setting.',
  'formula-p3': 'Formula P3 is the paint range Privateer Press made for its Warmachine and Hordes miniatures. Many colours are named after the factions they were made for, and the range includes metallics, inks and washes.',
  'kimera-kolors': 'Kimera Kolors is an Italian paint brand. Its Pure Pigments are single-pigment colours made for mixing, like an artist\'s palette, and its Signature sets are colours chosen by well-known miniature painters. Its Velvet inks are concentrated satin acrylic inks for glazes, washes and mixing.',
  'golden': 'Golden Artist Colors makes artist-grade acrylics in New York. Its Heavy Body paints are mostly single pigments, so they mix cleanly, and many miniature painters use them for wet blending and glazing alongside hobby paints. High Flow is the same pigments as a thin, ink-like acrylic for airbrushing, glazes and washes, with fluorescent, iridescent and interference colours too.',
  'nocturna-models': 'Nocturna Models is a Spanish fantasy miniatures company. Its N-Paint range comes in sets of eight: flesh, greys, reds, blues, greens and browns, each a ramp from shadow to highlight, plus metallic and ink sets.',
  warcolours: 'Warcolours is a miniature paint brand. Its Layer range is built as 18 hue families with 5 tones each, from lightest (1) to darkest (5), plus White and Black, so a ramp is just the next number down. Antithesis is its one-coat contrast range, and it also makes Onecoat basecoats, Glazes, Transparents, Inkredible inks, Metallics, Fluorescents, Gems, Pearlescents and SHADE gel washes, and Nostalgia \'88 and \'94 recreate the original 1988 and 1994 miniature paint colours, with Nostalgia Colours Rackham doing the same for the 100 Confrontation-era Rackham paints.',
  'gilded-goblin': 'Gilded Goblin is a small miniature paint maker. Its Complete Paint Collection has 18 water based acrylics in 18 ml dropper bottles: three core colours (Titanium White, Castle Gray, Void Black), four natural tones, five fantasy colours and the six-colour Arcane Expansion.',
  nicpro: 'NicPro makes budget acrylic Model Paint for miniatures and models in dropper bottles, sold in sets of 8 to 100 colours: matte colours, washes and shades, metallics, fluorescents and special effect colours such as Orange Rust and Fresh Blood. It also makes a Fast Contrast range. No paint codes are printed, so paints are listed by name.',
  'golden-maple': 'Golden Maple sells budget 20 ml acrylic miniature paints in boxed sets: an 18-colour Basic set, Face & Skin Tones, Metallics, one-coat Contrast paints, two 16-colour Game Color sets with metallics, and Gold and Silver non-metallic metal (NMM) Master Series sets. Every bottle carries a GM code.',
  meeden: 'MEEDEN makes water-based, ready-to-spray airbrush paints in 30 ml dropper bottles, sold as a 60-colour set with fluorescent and metallic colours. No paint codes are printed, so paints are listed by name.',
  liquitex: 'Liquitex made the first water-based artist acrylic in 1955. Its paints are artist-grade, mostly single-pigment colours with the pigments and lightfastness on every tube, so they mix cleanly. Listed here: Heavy Body and Soft Body Acrylic, Acrylic Gouache, Acrylic Ink, Acrylic Marker, Spray Paint, the student Basics and Basics Fluid ranges and the Bio-Based Heavy acrylics. Many miniature painters use Soft Body and the Inks for glazing and airbrushing.',
  'humbrol': 'Humbrol is a British model paint brand, owned by Hornby. Its numbered colours come in 14 ml enamel tinlets and 14 ml acrylic pots, in matt, gloss, satin and metallic finishes, with many military aircraft, armour and railway colours. Swatches use the HEX codes from Humbrol\'s own shade chart and are estimates.',
  'lifecolor': 'Lifecolor is an Italian acrylic paint maker for scale modellers. Its Base Colours (LC) cover matt, gloss and metallic basics, and its UA series matches Federal Standard 595 colours for aircraft and armour, so each UA paint here shows its FS number. Swatches are sampled from the colour tables in Lifecolor\'s own catalogue and are estimates.',
  'darkstar': 'Darkstar is a British paint maker known for Molten Metals, very smooth metallic paints for miniatures in silvers, steels, coppers, bronzes and many golds. It also makes Gemstone metallics in jewel colours and a small range of washes. Swatches are taken from the colour tiles on Darkstar\'s own colour chart and are estimates.',
  'mini-colour': 'Mini Colour is an acrylic paint range for miniatures in dropper bottles, numbered by colour family: reds, oranges, yellows, greens, blues, purples, magentas, browns and pastels, plus 001 Tar, 002 Soot and 003 Dove. The paints are satin, except 002 Soot, the only one with a strong matt finish. Swatches are taken from the bottles in Mini Colour product photos, so treat them as estimates.',
  'ultracryl': 'Ultracryl is a high-pigment acrylic range for miniatures. Many of its colours are made from a single pigment, and the range also has transparent versions of several colours, skin tones, greys, fluorescents and metallics. Swatches are taken from the Ultracryl palette chart, so treat them as estimates.',
  'coat-darms': 'Coat d’Arms paints, made for Black Hat Miniatures, carry on the classic early Citadel colours and add a large WWII and military range. The range is split into Military, Fantasy and WWII colours plus metallics, Ink Washes and Super Washes. Swatches are taken from the official Coat d’Arms range poster, which itself says the colours are approximations, so they are estimates.',
  'hataka': 'Hataka Hobby is a Polish paint maker. The same numbered colours come in several lines: Red Line (water-based acrylic for airbrush), Blue Line (acrylic for brush) and Orange Line (lacquer). The chart code HTK-_nnn has the line letter in place of the underscore. Most colours are military aircraft, armour, naval and railway shades. Swatches are sampled from Hataka\'s own 2019 colour chart and are estimates.',
  'revell': 'Revell is a German model kit maker. Its 88 colours come as Aqua Color (water-based acrylic, 361xx) and Email Color (enamel, 321xx), in gloss, silk matt, matt, metallic and clear, with many RAL, aircraft and armour colours. Swatches are sampled from Revell\'s own colour charts and are estimates.',
  'wargames-foundry': 'Wargames Foundry is a British miniatures company. Its Paint System comes in palettes of three matching 20 ml pots, a shade (A), a mid tone (B) and a light (C), so each number is a ready-made ramp. The range covers fantasy colours, horse and flesh tones, and many historical uniform and camouflage colours. Swatches come from Foundry\'s own palette images and are estimates.',
  'mission-models': 'Mission Models is an American hobby paint maker. Mission Paints are water-based acrylics made ready to airbrush, for plastic, resin, metal and 3D-printed parts. The range has a large set of military, aircraft and vehicle colours named after RAL, FS and RLM standards, plus primary colours, heavy equipment colours, pearls and iridescents, colour change paints, transparents, metallics, chrome and primers. A Polyurethane Mix Additive and a thinner are sold to go with them.',
  folkart: 'FolkArt (by Plaid) is a budget craft acrylic sold in 2oz bottles almost everywhere, and a favourite for terrain and basecoating on a budget. Listed here: the Matte and Multi-Surface ranges, Metallic, Color Shift, Perle pearls, Treasure Gold, Neon, Glossy and Flat, with Plaid item numbers.',
  'bear-cavalry': 'Bear Cavalry is an American miniature painting company. Its paints are named after battles, songs and history, and come in reds, oranges, yellows, greens, blues, purples, greys and browns.',
  'green-stuff-world': 'Green Stuff World is a Spanish hobby supplier. Alongside its standard acrylics it makes airbrush and flexible paints, fluorescent, colour-shift, dipping and acrylic ink paints, primers and sprays, and dry and liquid pigments.',
};
const TYPE_NAME = { op: 'opaque base and layer paints', met: 'metallics', pearl: 'pearls', con: 'one-coat contrast-style paints', wash: 'washes and shades', ink: 'inks, glazes and transparents', fx: 'fluorescents and effects', tech: 'technical paints, primers and mediums' };
const short = br => br.name.replace(' / Warhammer', '');
// Brands in the order people search for them, used to pick which matches go in a paint page's description.
const POP = ['citadel', 'vallejo', 'army-painter', 'pro-acryl', 'ak-interactive', 'two-thin-coats', 'reaper', 'formula-p3', 'kimera-kolors', 'golden', 'nocturna-models', 'bear-cavalry', 'scale75', 'tamiya', 'mr-hobby', 'ammo-by-mig', 'green-stuff-world', 'turbo-dork'];
const popRank = br => { const k = POP.indexOf(br.slug); return k < 0 ? POP.length : k; };
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0 };
const pct = (k, n) => n ? Math.round(100 * k / n) + '%' : '0%';
const hueOf = p => (Math.atan2(p.lab[2], p.lab[1]) * 180 / Math.PI + 360) % 360;
const chromaOf = p => Math.hypot(p.lab[1], p.lab[2]);

// Conversion-chart links in both directions (the charts list each pair once).
function links(D) {
  if (D.links) return D.links;
  const L = new Map(), add = (i, j, s) => { if (!L.has(i)) L.set(i, []); if (!L.get(i).some(x => x[0] === j)) L.get(i).push([j, s]) };
  Object.entries(D.MT).forEach(([i, ms]) => ms.forEach(([j, s]) => { add(+i, j, s); add(j, +i, s) }));
  return D.links = L;
}

// The match for p in brand bi: the nearest paint of the same type (shade for shade, metallic for metallic) when the brand
// has that type, else the nearest of any type.
// Varnishes, mediums and thinners are only ever matched with each other: a clear varnish isn't a stand-in for a crackle or blood effect.
const CLEAR = /\b(varnish|thinner|retarder|flow improver|(matt|matte|gloss|satin|glaze|glazing|airbrush|lahmian|contrast|wash|blending|texture|pouring|speedpaint|metallic|shading|chipping) medium)\b/i, clearOf = q => CLEAR.test(q.n);
function bestIn(D, p, bi, gs) {
  const all = D.brands[bi].paints.filter(q => (!gs || gs.includes(q.g)) && clearOf(q) === clearOf(p)), same = all.filter(q => q.t === p.t);
  return (same.length ? same : all).map(q => ({ p: q, d: dE(p, q) })).sort((a, b) => a.d - b.d)[0];
}

function compareHTML(D, br, other) {
  const ops = br.paints.filter(p => p.t === 'op'), theirs = other.paints.filter(p => p.t === 'op');
  if (!ops.length || !theirs.length) return '';
  const nearest = ops.map(p => { let m = null, md = 1e9; theirs.forEach(q => { const d = dE(p, q); if (d < md) { md = d; m = q } }); return { p, q: m, d: md } });
  const close = nearest.filter(x => x.d < 4).length, fair = nearest.filter(x => x.d < 7).length;
  // Examples: the closest pair in each of six hue slices, so the list isn't all greys.
  const ex = [];
  for (let k = 0; k < 6; k++) {
    const c = nearest.filter(x => chromaOf(x.p) > 18 && Math.floor(((hueOf(x.p) + 15) % 360) / 60) === k).sort((a, b) => a.d - b.d)[0];
    if (c) ex.push(c);
  }
  const conv = GUIDES.find(g => g.conv && g.conv[0] === br.slug && g.conv[1] === other.slug) || GUIDES.find(g => g.conv && g.conv[0] === other.slug && g.conv[1] === br.slug);
  const sw = p => `<i class="sw" style="background:${p.h}"></i>`;
  return `<section class="panel"><h2>How ${esc(short(br))} compares to ${esc(short(other))}</h2>
<div class="stats"><div><b>${pct(close, ops.length)}</b>of ${ops.length} opaque paints have a ${esc(short(other))} match under ΔE 4</div><div><b>${pct(fair, ops.length)}</b>have one under ΔE 7</div><div><b>${median(nearest.map(x => x.d)).toFixed(1)}</b>median ΔE to the nearest ${esc(short(other))} paint</div></div>
<p class="s">ΔE is the colour difference between two swatches (ΔE2000): ${CLOSE_TXT}. These figures compare our estimated swatches, so treat them as a guide, not a guarantee.</p>
${ex.length ? `<p>Some of the closest pairs:</p><ul class="m">${ex.map(x => `<li>${sw(x.p)}<span><a href="${x.p.url}">${esc(label(x.p))}</a> ≈ <a href="${x.q.url}">${esc(short(other))} ${esc(label(x.q))}</a><em>ΔE ${x.d.toFixed(0)}, ${closeness(x.d)}</em></span></li>`).join('')}</ul>` : ''}
${conv ? `<p><a class="btn" href="/guides/${conv.slug}">${esc(conv.title)}</a></p>` : ''}</section>`;
}

function brandGuide(D, br) {
  const counts = {};
  br.paints.forEach(p => counts[p.t] = (counts[p.t] || 0) + 1);
  const types = Object.keys(TYPE_NAME).filter(t => counts[t]).sort((a, b) => counts[b] - counts[a]).map(t => `${counts[t]} ${TYPE_NAME[t]}`);
  const ranges = br.groups.map(g => [D.GL[g], br.paints.filter(p => p.g === g).length]).filter(x => x[1]);
  const others = br.slug === 'citadel' ? ['vallejo', 'army-painter'] : ['citadel'];
  return `<section class="panel prose"><h2>About ${esc(short(br))} paints</h2>
${BRAND_INFO[br.slug] ? `<p>${esc(BRAND_INFO[br.slug])}</p>` : ''}
<p>The Painters Desk lists ${br.paints.length} ${esc(short(br))} paints in ${ranges.length} range${ranges.length === 1 ? '' : 's'} (${ranges.map(([n, k]) => `${esc(n)}: ${k}`).join(', ')}). By type that is ${types.join(', ')}.</p></section>
${others.map(o => D.brands.find(b => b.slug === o)).filter(Boolean).map(o => compareHTML(D, br, o)).join('')}`;
}

// Brand pages: ranges fold away (details.rg), the jump list opens a range before scrolling to it, Collapse all / Expand all,
// and a Back to top button that shows once the reader is a screen or so down the page.
const RANGE_JS = `<button type="button" id="toTop" class="totop" aria-label="Back to top" hidden><span aria-hidden="true">↑</span> Top</button>
<script>(function(){var d=document,rs=[].slice.call(d.querySelectorAll('details.rg')),all=d.getElementById('rgAll'),t=d.getElementById('toTop');
function lbl(){if(all)all.textContent=rs.some(function(r){return r.open})?'Collapse all':'Expand all'}
function go(h){var r=h&&h.length>1&&d.getElementById(decodeURIComponent(h.slice(1)));if(r&&r.tagName==='DETAILS'){r.open=true;lbl();return r}}
d.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('.rjump a[href^="#"]');if(!a)return;var r=go(a.getAttribute('href'));if(!r)return;e.preventDefault();
 r.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});try{history.replaceState(history.state,'',a.getAttribute('href'))}catch(_){}var s=r.querySelector('summary');if(s)s.focus({preventScroll:true})});
if(all)all.onclick=function(){var o=!rs.some(function(r){return r.open});rs.forEach(function(r){r.open=o});lbl()};
rs.forEach(function(r){r.addEventListener('toggle',lbl)});addEventListener('hashchange',function(){var r=go(location.hash);if(r)r.scrollIntoView({block:'start'})});
var r0=go(location.hash);if(r0)setTimeout(function(){r0.scrollIntoView({block:'start'})},0);
var raf=0;function sc(){raf=0;t.hidden=scrollY<Math.max(600,innerHeight*.9)}addEventListener('scroll',function(){if(!raf)raf=requestAnimationFrame(sc)},{passive:true});sc();
t.onclick=function(){scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}})()</script>`;

// Each range's fold id on its brand page (/paints/<brand>#r-<range>): the brand page and its paints' Back links use the same ids.
function rangeIds(D, br) {
  const ids = new Map(), used = new Set();
  br.groups.filter(g => br.paints.some(p => p.g === g)).forEach(g => { let id = 'r-' + (slug(D.GL[g]) || 'range'), k = 2; while (used.has(id)) id = id.replace(/-\d+$/, '') + '-' + k++; used.add(id); ids.set(g, id) });
  return ids;
}

function brandPage(D, br) {
  const ids = rangeIds(D, br);
  const groups = br.groups.map(g => ({ g, ps: br.paints.filter(p => p.g === g), id: ids.get(g) })).filter(x => x.ps.length);
  const guides = GUIDES.filter(g => g.conv && g.conv.includes(br.slug));
  const title = `${br.name} paint equivalents and conversion chart`;
  const desc = `Find the closest ${D.brands.filter(b => b !== br).slice(0, 4).map(short).join(', ')} and other matches for all ${br.paints.length} ${br.name} paints, and how the range compares. Swatch colours are estimates.`;
  const body = `<h1>${esc(br.name)} paint equivalents</h1>
<p>Every ${esc(br.name)} paint on The Painters Desk (${br.paints.length} in all). Pick one to see its closest matches in the other brands. Swatch colours are estimates.</p>
<p class="s" id="wsH" hidden>Tap ☆ next to any paint to put it on your shopping list, then carry on down the list. <a href="/#/paints?shop=1">See my shopping list</a></p>
${groups.length > 1 ? `<nav class="panel rjump" aria-label="Jump to a range"><div class="rjh"><h2>Jump to a range</h2><span class="s">${groups.length} ranges</span><button type="button" class="rgall" id="rgAll" aria-controls="${groups.map(x => x.id).join(' ')}">Collapse all</button></div><div class="rchips">${groups.map(x => `<a href="#${x.id}"><i class="sw" style="background:${x.ps[0].h}"></i>${esc(D.GL[x.g])} <span class="n">${x.ps.length}</span></a>`).join('')}</div></nav>` : ''}
${brandGuide(D, br)}
<section class="panel"><h2>Conversion charts</h2><ul class="m"><li><a href="/guides/${ALL_SLUG}?from=${br.slug}">${esc(short(br))} to every other brand</a></li>${guides.map(g => `<li><a href="/guides/${g.slug}">${esc(g.title)}</a></li>`).join('')}</ul></section>
${groups.map(x => `<details class="panel rg" id="${x.id}" open><summary><h2>${esc(D.GL[x.g])}</h2><span class="s">${x.ps.length} paint${x.ps.length === 1 ? '' : 's'}</span></summary><ul class="list">${x.ps.map(p => `<li data-k="${esc(p.g + '|' + p.c + '|' + p.n)}"><i class="sw" style="background:${p.h}"></i><a href="${paintUrl(p)}">${esc(label(p))}</a></li>`).join('')}</ul></details>`).join('')}
${RANGE_JS}`;
  return page({
    title, desc, path: '/paints/' + br.slug, body,
    crumbs: [['Paints', '/paints'], [br.name, '/paints/' + br.slug]],
    ld: [webPage('/paints/' + br.slug, title, desc, 'CollectionPage', {
      mainEntity: { '@type': 'ItemList', name: `${br.name} paints`, numberOfItems: br.paints.length, itemListElement: br.paints.map((p, k) => ({ '@type': 'ListItem', position: k + 1, url: SITE + p.url, name: p.n })) },
    })],
  });
}

/* Paints sub-tabs: /paints pages and the all-brands chart share the Paints nav button with My collection (app views #/paints and #/backlog, via #/collection). Same strip as PTABS in account.js. */
function ptabs(path) {
  const on = path === '/guides/' + ALL_SLUG ? 2 : path.startsWith('/paints') ? 0 : -1;
  if (on < 0) return '';
  const t = [['/paints', 'All paints'], ['/#/collection', 'My collection'], ['/guides/' + ALL_SLUG, 'Conversion chart']];
  return `<nav class="ctabs ptabs" aria-label="Paints">${t.map(([u, l], k) => `<a href="${u}"${k === on ? ' class="on" aria-current="page"' : ''}>${l}</a>`).join('')}</nav>\n`;
}

function indexPage(D) {
  const n = D.brands.reduce((a, b) => a + b.paints.length, 0).toLocaleString('en');
  const title = 'Miniature paint equivalents and conversion charts by brand';
  const desc = `Closest equivalents for ${n} miniature paints across Citadel, Vallejo, Army Painter, Pro Acryl, AK Interactive, Scale75 and more. Swatch colours are estimates.`;
  const body = `<h1>Miniature paint equivalents</h1>
<p>Find the closest match for any of ${n} miniature paints across ${D.brands.length} brands: Citadel, Vallejo, Army Painter, Pro Acryl, AK Interactive, Scale75 and more.
Each paint page lists the nearest swatch colours in every other brand. Swatch colours are estimates.</p>
<p class="cmp2b"><button class="btn" type="button" id="swAdd">＋ Upload a painted swatch</button></p>${swDialog(null)}
${CMP2}
<div class="grid">${D.brands.map(b => `<a class="panel" style="text-decoration:none" href="/paints/${b.slug}"><h2>${esc(b.name)}</h2><p class="s">${b.paints.length} paints</p></a>`).join('')}</div>${CMP2_JS}
<p>Want a whole range at once? See the <a href="/guides">conversion charts and paint guides</a>. Painting scale models? Find paints by <a href="/paints/colour-standards">RAL, RLM and FS colour number</a>.</p>`;
  return page({
    title, desc, path: '/paints', body, crumbs: [['Paints', '/paints']],
    ld: [webPage('/paints', title, desc, 'CollectionPage')],
  });
}

/* ---------- guides: conversion charts and technique paint lists ---------- */

// Hand-written questions for the guides built in this file (conversion charts, colour theory, brushes), one list per guide,
// never the same text on two pages. {paints} {brands} and each page's own counts ({a} {close} {pct}...) are filled in live.
const GUIDE_FAQ = {
  'citadel-to-vallejo': [
    ["Which Vallejo range is closest to Citadel?", "No single one. Game Color is Vallejo's fantasy and sci-fi range, but many of the nearest swatches come from Model Color, Xpress Color and Model Air, so this chart searches every Vallejo range and shows the closest paint of the same type. {close} of the {a} Citadel paints ({pct}) have a Vallejo match under ΔE 4."],
    ["Is there a Vallejo match for Citadel Contrast paints?", "Vallejo's one-coat range is Xpress Color, so Contrast paints are matched to it first. One-coat paints are translucent and dry differently over every primer, so expect these matches to be looser than for base and layer paints."],
    ["How are the Vallejo matches picked?", "By swatch colour: each Citadel paint gets the nearest Vallejo paint of the same type, worked out from our swatch estimates. Compare the real pots before you switch a whole army."],
  ],
  'citadel-to-army-painter': [
    ["What is the Army Painter version of Citadel Contrast?", "Speedpaint 2.0. Both are one-coat paints that shade and colour at once over a light primer, so Contrast paints are matched to Speedpaints rather than to opaque Warpaints."],
    ["Which Army Painter range replaces Citadel Base and Layer paints?", "Warpaints Fanatic, Army Painter's main opaque range, gives most of the matches, with Warpaints Air and the Historical range filling gaps. {close} of the {a} Citadel paints ({pct}) have an Army Painter match under ΔE 4."],
    ["Why not use Army Painter's own conversion chart?", "We checked published charts against our swatches and the nearest colour was usually closer than the chart's pick, so every match here is the nearest swatch colour of the same paint type."],
  ],
  'citadel-to-pro-acryl': [
    ["Why do fewer Citadel paints have a close Pro Acryl match?", "Pro Acryl has {b} paints on the site against Citadel's {a}, so there is less to choose from. {close} Citadel paints ({pct}) have a Pro Acryl match under ΔE 4; for the rest, take the nearest and adjust it with a glaze or a small mix."],
    ["What replaces a Citadel Shade in Pro Acryl?", "Pro Acryl's Washes range, with the Transparents for coloured glazes. Shades are matched only to other washes and shades, never to an opaque paint of the same colour."],
    ["Are these matches from a published chart?", "No. Every cell is the nearest Pro Acryl swatch of the same paint type, so check a pot in person before a big swap."],
  ],
  'citadel-to-ak-interactive': [
    ["Which AK Interactive range should I use instead of Citadel?", "For brush painting, AK's 3rd Generation acrylics give the most matches, followed by Quick Gen and Real Colors. {close} of the {a} Citadel paints ({pct}) have an AK match under ΔE 4."],
    ["How sure are the AK matches?", "Each is the nearest AK swatch of the same paint type, worked out from our estimates. AK's photos and printed charts vary, so it is worth checking against the real paint."],
  ],
  'citadel-to-scale75': [
    ["How are the Scale75 matches picked?", "By swatch colour: the nearest Scale75 paint of the same type, worked out from our estimates. {close} of the {a} Citadel paints ({pct}) have a Scale75 match under ΔE 4."],
    ["Which Scale75 range is closest to Citadel?", "Scalecolor and Fantasy & Games are Scale75's main brush ranges, but Drop & Paint and the Scalecolor Artist tubes come up often too. Check the range named under each match before you buy."],
  ],
  'vallejo-to-citadel': [
    ["Does every Vallejo paint have a Citadel equivalent?", "No. Vallejo has {a} paints on the site and Citadel {b}, so {close} Vallejo paints ({pct}) have a Citadel match under ΔE 4. Metal ranges such as True Metallic Metal and the colour-shift Shifters rarely have a close Citadel paint."],
    ["What is the Citadel match for a Vallejo Model Color or Model Air paint?", "Often a Tone Pro tone or a Layer paint, because Model Color and Model Air are full of muted military colours that sit between Citadel's brighter base and layer paints."],
    ["Are these the pairs from Vallejo's own chart?", "No. Each Vallejo paint gets the nearest Citadel swatch of the same type. Printed charts often pair paints that look quite different, so this chart goes by colour."],
  ],
  'army-painter-to-citadel': [
    ["What is the Citadel version of Speedpaint?", "Contrast. Speedpaints are matched to Contrast paints first, because both are one-coat paints that need a light primer underneath."],
    ["Are the old Warpaints names in this chart?", "Yes. The Warpaints Legacy rows list the older Army Painter names, so you can convert a pot you already own. {close} of the {a} Army Painter paints ({pct}) have a Citadel match under ΔE 4."],
    ["Do these pairs come from Army Painter's chart?", "No, they are by swatch colour. Army Painter's charts are used only to link old Warpaints, Historical and Gamemaster names to the Fanatic paint in the same bottle."],
  ],
  'pro-acryl-to-citadel': [
    ["Can I follow a Pro Acryl recipe with Citadel paints?", "For most opaque colours, yes: {close} of the {a} Pro Acryl paints ({pct}) have a Citadel match under ΔE 4. Metallics, primers and the weathering pigments are the hardest to swap, so keep those as they are if you can."],
    ["How is each Citadel pair chosen?", "It is the nearest Citadel swatch of the same paint type to the Pro Acryl swatch. Both are estimates, so line the pots up before you swap."],
  ],
  'citadel-to-two-thin-coats': [
    ["How do Two Thin Coats triads line up with Citadel?", "Two Thin Coats sells most colours as triads of a shadow, a midtone and a highlight. A Citadel Base paint often lands on a shadow and a Layer paint on a midtone or highlight, so one Citadel recipe can map onto two or three steps of the same triad."],
    ["Why isn't the Two Thin Coats comparison chart used?", "We checked its pairs against our swatches and the nearest colour was usually closer, so every match here is by swatch colour. {close} of the {a} Citadel paints ({pct}) have a Two Thin Coats swatch under ΔE 4."],
  ],
  'two-thin-coats-to-citadel': [
    ["Does Citadel have a paint for every step of a Two Thin Coats triad?", "Not always. {close} of the {a} Two Thin Coats paints ({pct}) have a Citadel match under ΔE 4. Tone Pro tones fill many of the gaps between Citadel's base and layer paints."],
    ["Should I trust the nearest colour?", "As a starting point. It is the nearest Citadel swatch to our Two Thin Coats estimate, so compare the two in person before you commit."],
  ],
  'ak-interactive-to-citadel': [
    ["Do AK Real Colors have Citadel equivalents?", "Only by colour. Real Colors are acrylic lacquers made for scale models, so a Citadel paint can match the hue but will brush, dry and wear differently."],
    ["How many AK paints have a close Citadel match?", "{close} of the {a} AK Interactive paints ({pct}) have one under ΔE 4. All are picked by swatch colour."],
  ],
  'tamiya-to-vallejo': [
    ["Why does this chart only use Vallejo Model Color and Model Air?", "They are the Vallejo ranges scale modellers use alongside Tamiya: Model Color for brushing, Model Air ready-thinned for the airbrush. {close} of the {a} Tamiya paints ({pct}) have a match under ΔE 4."],
    ["Can I match Tamiya TS spray colours with Vallejo?", "By colour, yes. TS and AS sprays are lacquer cans, so spray a Model Air match through an airbrush for the closest finish, and expect a slightly different sheen."],
    ["Are RAL and FS numbers used for these matches?", "No, the matches are by swatch colour. If you work to a colour standard, the colour standards pages under Paints list which paints are made to each RAL, RLM or FS number."],
  ],
  'liquitex-to-citadel': [
    ["Can I use Liquitex paints instead of Citadel on miniatures?", "Yes, many painters do, mostly Soft Body, Basics and Acrylic Ink thinned down. Heavy Body and Gouache need more water and a careful brush to keep detail. {close} of the {a} Liquitex paints ({pct}) have a Citadel match under ΔE 4."],
    ["What is the Citadel match for a Liquitex Acrylic Ink?", "Citadel makes no inks, so each Liquitex ink gets the nearest Citadel colour of any type, most often a Tone Pro tone or a Layer paint. That match is opaque where the ink is not, so thin it down or use a Contrast paint of the same colour for the same effect."],
    ["Why are there so many close matches?", "Liquitex has {a} colours across nine ranges, many of them the same pigment in a different body, so most Citadel colours sit near one of them. Every pair is picked by swatch colour, and swatches are estimates."],
  ],
  'green-stuff-world-to-citadel': [
    ["Which Green Stuff World paints have a Citadel equivalent?", "Most of the Acrylic Colors and Airbrush Paints do. {close} of the {a} Green Stuff World paints ({pct}) have a Citadel match under ΔE 4. Colour-shift, chrome, fluorescent and pigment ranges rarely have one, because Citadel makes few paints like them."],
    ["Is a Green Stuff World Dipping Ink the same as a Citadel Contrast paint?", "They do a similar job: one coat that colours and shades over a light primer. Dipping Inks are matched to Contrast paints first for that reason, but they flow and dry differently, so test one on a spare model."],
    ["How are the matches chosen?", "Each Green Stuff World paint gets the nearest Citadel swatch of the same paint type, so washes go to Shades and metallics to Citadel metallics."],
  ],
  'wargames-foundry-to-citadel': [
    ["How do Foundry's three-pot palettes line up with Citadel?", "Each Foundry number is a shade (A), mid tone (B) and light (C). The three pots often land on three different Citadel paints, so a Foundry palette can turn into a Citadel base, layer and highlight. {close} of the {a} Foundry paints ({pct}) have a Citadel match under ΔE 4."],
    ["Does Citadel cover Foundry's historical uniform colours?", "Partly. Citadel has few muted uniform and horse colours, so some Foundry paints land on a Tone Pro tone or a Layer paint, and some have no close match at all. Those rows say how far apart the colours are."],
  ],
  'coat-darms-to-citadel': [
    ["Are Coat d’Arms paints the old Citadel colours?", "Many of them carry on the colours of the early Citadel range, but Citadel has changed its paints since, so the nearest modern Citadel paint is not always the one with the old name. {close} of the {a} Coat d’Arms paints ({pct}) have a Citadel match under ΔE 4."],
    ["What about the Coat d’Arms WWII and Military colours?", "They are matched by colour like the rest, often to Tone Pro tones or muted Layer paints. Citadel makes few military colours, so expect looser matches in these two ranges."],
  ],
  'reaper-to-citadel': [
    ["Which Reaper range does this chart cover?", "All of them on the site: Master Series Paints, MSP HD, Bones, Pathfinder, the metallics and the Clears and Inks. {close} of the {a} Reaper paints ({pct}) have a Citadel match under ΔE 4."],
    ["Can I follow a Reaper triad with Citadel paints?", "Mostly. Reaper sells many colours as shadow, midtone and highlight triads, and each pot gets its own Citadel match, so a triad usually maps onto a Citadel base, layer and highlight. Check the ΔE on each row."],
  ],
  'humbrol-to-vallejo': [
    ["Why does this chart use Vallejo Model Color and Model Air?", "They are the Vallejo ranges made for scale models, so they suit Humbrol painters best: Model Color to brush, Model Air to airbrush. {close} of the {a} Humbrol paints ({pct}) have a match under ΔE 4."],
    ["Can I swap Humbrol enamels for Vallejo acrylics?", "By colour, yes. Humbrol makes both enamels and acrylics under the same numbers, and the Vallejo match is the same either way. Enamels dry slower and shinier, so add a matt varnish if the sheen matters."],
    ["Are Humbrol numbers matched by their name?", "No. Each Humbrol paint is matched by swatch colour to the nearest Model Color or Model Air paint of the same type."],
  ],
  'revell-to-vallejo': [
    ["Do Revell Aqua Color and Email Color get the same Vallejo match?", "Usually. Revell makes most colours in both, Aqua Color as acrylics and Email Color as enamels, and each row is matched on its own swatch. {close} of the {a} Revell paints ({pct}) have a Model Color or Model Air match under ΔE 4."],
    ["Which Vallejo range should I buy instead of Revell?", "Model Color for brush painting and Model Air for the airbrush. This chart only looks at those two, because they are the Vallejo ranges made for scale models like Revell's own kits."],
  ],
  'mission-models-to-vallejo': [
    ["What is the Vallejo version of Mission Models paint?", "Model Air is the nearest in use, a ready-thinned acrylic for the airbrush, with Model Color for brushing. {close} of the {a} Mission Models paints ({pct}) have a match in one of the two under ΔE 4."],
    ["Do Mission Models pearls and colour-change paints have a Vallejo match?", "Only by base colour. Model Color and Model Air have no pearls, so a pearl gets the nearest plain colour, and colour-change paints shift with the light. Treat those rows as a rough guide."],
  ],
  'ammo-by-mig-to-vallejo': [
    ["Which AMMO range has the most Vallejo matches?", "ATOM and the Acrylic Colors give the most, as both are general acrylics like Vallejo's own. {close} of the {a} AMMO paints ({pct}) have a Vallejo match under ΔE 4."],
    ["Are AMMO Oilbrushers and Shaders matched to Vallejo paints?", "Yes, by colour. Shaders are matched to Vallejo inks. Oilbrushers are oil paints, so they are matched to opaque Vallejo colours such as Model Color, and an acrylic will not blend on the model the way an oil does."],
    ["Does this chart cover every Vallejo range?", "Yes. Each AMMO paint gets the nearest swatch in any Vallejo range, so a match can come from Model Color, Game Color, Xpress Color or Model Air. The range is named under each match."],
  ],
  'mr-hobby-to-tamiya': [
    ["What is the Tamiya equivalent of Mr. Color?", "Tamiya's LP lacquers are the nearest kind, but this chart matches by colour across every Tamiya range, including XF and X acrylics and TS sprays. {close} of the {a} Mr. Hobby paints ({pct}) have a Tamiya match under ΔE 4."],
    ["Can I match Mr. Hobby's Gundam colours with Tamiya?", "By colour, yes. Gundam Color, Aqueous Gundam Color and Gundam Assemble Color are all in the chart, and each row names the Tamiya range of its match."],
    ["Are the Mr. Color numbers cross-referenced?", "No, every pair here is by swatch colour, not by a published number list. Swatches are estimates, so spray a test card before you paint a whole kit."],
  ],
  'tone-pro-conversion-chart': [    ["Is there another brand with a tone system like Tone Pro?", "No, so each tone is matched on its own. Of the {a} Tone Pro tones, {armypainter} have an Army Painter match under ΔE 4, {vallejo} Vallejo, {akinteractive} AK Interactive, {proacryl} Pro Acryl and {twothincoats} Two Thin Coats."],
    ["Will the match look the same on the model?", "Not quite. Tone Pro is translucent and the matches are opaque paints picked by swatch colour, so use them as a starting point and thin them into glazes if you want the same soft effect."],
  ],
  'conversion-chart': [
    ["How many paints does the conversion chart cover?", "All {paints} paints from {brands} brands on The Painters Desk. Each is matched by swatch colour to the nearest paint of the same type in every other brand."],
    ["Can I download the chart?", "Yes. Each brand has a CSV download, and there is one for every brand at once. They open in Excel, Google Sheets or Numbers, with each brand as a column."],
    ["Can I check two paints from the chart side by side?", "Yes. Tap a paint, then Compare with, and type the other paint: both swatches show next to each other with how close they are and whether the second is lighter, darker, warmer or more muted."],
    ["What does ΔE mean in the chart?", "ΔE is how far apart two swatch colours are. Under 1.5 is a perfect match, under 4 very close, under 7 close and under 11 fair. Swatches are estimates, so treat every match as close, never exact."],
  ],
  'colour-theory': [
    ["What is the complementary colour of red for painters?", "Green, on a painter's red, yellow and blue wheel. The other classic pairs are yellow and purple, and blue and orange. Screens use a different wheel, where red sits opposite cyan."],
    ["Why does The Painters Desk use a painter's wheel?", "Because it matches how painters learn and mix colour. If you prefer, the Wheel menu also has a Traditional (screen hue) wheel and an OKLab wheel, which spaces hues the way the eye sees them."],
    ["How many paints are on the colour wheel?", "The site has {paints} paints from {brands} brands. Coloured paints sit around the wheel by hue and lightness; greys, near-blacks and near-whites go in the Neutrals list under it."],
    ["Can I try a colour scheme with the paints I own?", "Yes. Tap a paint on the colour wheel and pick a scheme with the Scheme button, or spin the Theory wheel: both suggest the closest paint for each colour of the scheme, from your collection or from every brand."],
  ],
  'miniature-paint-brushes': [
    ["What size brush is best for 28mm miniatures?", "A size 1 or 2 round with a sharp point does most of the work, including much of the detail. Very small brushes dry out at the tip before you finish a line."],
    ["Should I buy kolinsky sable or synthetic brushes?", "Both. A kolinsky round holds more paint and keeps its point longer, so use it for layering and detail. Cheap synthetics are better for metallics, contrast paints, washes and anything that wears a brush out."],
    ["Why has my brush lost its point?", "Usually paint has dried up near the ferrule, or the brush was left standing in water. Rinse often, keep paint off the lower half of the hair, wash it with brush soap and reshape the point before it dries."],
  ],
  'best-brushes-for-miniature-painting': [
    ["What is the best brush for a beginner?", "One good round in size 1 or 2, kolinsky or a good synthetic blend, plus a few cheap synthetics and a drybrush. That covers every job in the first-kit list on this page."],
    ["Are expensive brushes worth it?", "For layering and fine detail, yes: they hold a point and a load of paint far longer. For drybrushing, metallics, glue and texture, a cheap brush is the better choice because those jobs wreck good hair."],
  ],
};
const GUIDE_DATE = '2026-10-25';
// o.bg limits the target brand to some ranges (e.g. Vallejo Model Color/Air for Tamiya), o.note adds a line to the intro.
// o.quick lists source paint codes for a Quick answers table at the top, one column per o.bg range.
const conv = (a, b, an, bn, o = {}) => ({ slug: `${a}-to-${b}`, conv: [a, b], title: `${an} to ${bn} conversion chart`, label: `${an} → ${bn}`, ...o });
const NEW_CONV = { published: '2026-12-21' };
const SCALE_VALLEJO = { ...NEW_CONV, bg: ['Z', 'Y'], note: 'Matches come from Vallejo Model Color and Model Air, the ranges made for scale models.' };
const GUIDES = [
  conv('citadel', 'vallejo', 'Citadel', 'Vallejo'),
  conv('citadel', 'army-painter', 'Citadel', 'Army Painter'),
  conv('citadel', 'pro-acryl', 'Citadel', 'Pro Acryl'),
  conv('citadel', 'ak-interactive', 'Citadel', 'AK Interactive'),
  conv('citadel', 'scale75', 'Citadel', 'Scale75'),
  conv('vallejo', 'citadel', 'Vallejo', 'Citadel'),
  conv('army-painter', 'citadel', 'Army Painter', 'Citadel'),
  conv('pro-acryl', 'citadel', 'Pro Acryl', 'Citadel'),
  conv('citadel', 'two-thin-coats', 'Citadel', 'Two Thin Coats'),
  conv('two-thin-coats', 'citadel', 'Two Thin Coats', 'Citadel'),
  conv('ak-interactive', 'citadel', 'AK Interactive', 'Citadel'),
  conv('tamiya', 'vallejo', 'Tamiya', 'Vallejo', { bg: ['Z', 'Y'], quick: ['XF-1', 'XF-2', 'XF-53', 'XF-60', 'XF-62', 'XF-64', 'XF-85', 'XF-88', 'AS-19'], note: 'Matches come from Vallejo Model Color and Model Air, the ranges scale modellers use alongside Tamiya.' }),
  conv('liquitex', 'citadel', 'Liquitex', 'Citadel', NEW_CONV),
  conv('green-stuff-world', 'citadel', 'Green Stuff World', 'Citadel', NEW_CONV),
  conv('wargames-foundry', 'citadel', 'Wargames Foundry', 'Citadel', NEW_CONV),
  conv('coat-darms', 'citadel', 'Coat d’Arms', 'Citadel', NEW_CONV),
  conv('reaper', 'citadel', 'Reaper', 'Citadel', NEW_CONV),
  conv('humbrol', 'vallejo', 'Humbrol', 'Vallejo', SCALE_VALLEJO),
  conv('revell', 'vallejo', 'Revell', 'Vallejo', SCALE_VALLEJO),
  conv('mission-models', 'vallejo', 'Mission Models', 'Vallejo', { ...NEW_CONV, bg: ['Z', 'Y'], note: 'Matches come from Vallejo Model Air and Model Color, the Vallejo ranges made for airbrushing and brushing scale models.' }),
  conv('ammo-by-mig', 'vallejo', 'AMMO by Mig', 'Vallejo', NEW_CONV),
  conv('mr-hobby', 'tamiya', 'Mr. Hobby', 'Tamiya', NEW_CONV),
  // Every paint against every other brand, one page with a brand picker (allChartPage).
  { slug: ALL_SLUG, page: allChartPage, all: 1, title: 'Miniature paint conversion chart for every brand', label: 'Every brand, every paint',
    blurb: 'Pick any brand and see the closest match for each paint in all the other brands, by swatch colour.' },
  // One Citadel range against several brands at once: conv has only the source brand, ag picks its ranges, to lists the targets.
  { slug: 'tone-pro-conversion-chart', conv: ['citadel'], ag: ['p'], to: ['army-painter', 'vallejo', 'ak-interactive', 'pro-acryl', 'two-thin-coats'],
    title: 'Citadel Tone Pro conversion chart', label: 'Tone Pro → other brands',
    note: 'Each Tone Pro colour comes as a set of tones from T1 (darkest) upwards, so every tone is matched on its own. The matches are by swatch colour, so they will not have the same translucent finish.' },
  // Technique guides, one per technique in the wheel's Ramps mode plus drybrushing; the words are in tech-guides.js.
  ...Object.entries(TECH_TEXT).map(([q, t]) => ({ ...t, q, published: ['zen', 'edge', 'glaze', 'dry'].includes(q) ? '2026-10-26' : GUIDE_DATE })),
  { slug: 'colour-theory', page: theoryPage, title: 'Colour theory for miniature painters', learn: true, label: 'Colour theory',
    blurb: 'Hue, value and saturation, colour schemes, and how the colour wheel picks complements and matches.' },
  { slug: 'miniature-paint-brushes', page: brushTypesPage, brush: 1, title: 'Brush types for miniature painting', label: 'Brush types',
    blurb: 'Hair, shapes and sizes, which brush for which job, and how to keep a point.' },
  { slug: 'best-brushes-for-miniature-painting', page: bestBrushesPage, brush: 2, title: 'The best brushes for miniature painting', label: 'The best brushes',
    blurb: 'Well-known brushes for each job, from cheap synthetics to kolinsky sable.' },
  // Painting basics (paint types, thinning, priming and varnishing, airbrushing, contrast paints, black and white, basing, weathering):
  // the words are in craft-guides.js, the page is craftPage.
  ...CRAFT.map(t => ({ ...t, page: craftPage })),
  // Army colour schemes (Space Marine chapters, Orks and xenos, Chaos legions): built in army-guides.js, same page.
  ...ARMY.map(t => ({ ...t, page: craftPage })),
];
GUIDES.forEach(g => { if (GUIDE_FAQ[g.slug]) g.faq = GUIDE_FAQ[g.slug] });

const brandBy = (D, s) => D.brands.find(b => b.slug === s);
const TECH_DATE = '2026-10-26', TECH_MOD = '2026-12-14';
const article = (path, title, desc, pub = GUIDE_DATE, mod = pub) => webPage(path, title, desc, 'Article', {
  headline: title, image: OG_IMAGE, datePublished: pub, dateModified: mod,
  author: { '@id': SITE + '/#org' }, publisher: { '@id': SITE + '/#org' }, mainEntityOfPage: SITE + path,
});

function convPage(D, g) {
  if (g.to) return multiConvPage(D, g);
  const A = brandBy(D, g.conv[0]), B = brandBy(D, g.conv[1]), bi = D.brands.indexOf(B);
  const groups = A.groups.map(x => ({ g: x, ps: A.paints.filter(p => p.g === x) })).filter(x => x.ps.length);
  const by = new Map(A.paints.map(p => [p, bestIn(D, p, bi, g.bg)]));
  const close = [...by.values()].filter(m => m && m.d < 4).length;
  const faq = faqOf(D, g, { a: A.paints.length.toLocaleString('en'), b: B.paints.length.toLocaleString('en'), close: String(close), pct: pct(close, A.paints.length) });
  const cell = (m, p) => m ? `<i class="sw" style="background:${m.p.h}"></i>≈ <a href="${m.p.url}">${esc(label(m.p))}</a>${cmpA(p, m.p)}<em>${esc(D.GL[m.p.g])} · ΔE ${m.d.toFixed(0)}, ${closeness(m.d)}</em>` : '–';
  const path = '/guides/' + g.slug;
  const title = g.title;
  const quick = (g.quick || []).map(c => A.paints.find(p => p.c === c) || (() => { throw new Error(`No ${short(A)} paint ${c} for the quick answers in ${g.slug}`) })());
  const desc = g.quick ? `${short(A)} to ${short(B)} conversion chart: quick answers for ${g.quick.slice(0, 5).join(', ')} and more, and the closest ${short(B)} match by colour for all ${A.paints.length} ${short(A)} paints. Swatch colours are estimates.`
    : `${short(A)} to ${short(B)} paint conversion chart: the closest ${short(B)} match by colour for all ${A.paints.length} ${short(A)} paints. Swatch colours are estimates.`;
  const body = `<h1>${esc(title)}</h1>
<div class="prose"><p>Every ${esc(short(A))} paint on The Painters Desk and its closest ${esc(short(B))} paint (≈): the nearest swatch colour of the same paint type (shade for shade, metallic for metallic), worked out from our swatch estimates.
ΔE is the colour difference between the two swatches: ${CLOSE_TXT}. Real paints differ in finish and coverage as well as colour, so check before you commit to a whole army.</p>
${g.note ? `<p>${esc(g.note)}</p>` : ''}<p>${close} of ${A.paints.length} paints (${pct(close, A.paints.length)}) have a ${esc(short(B))} match under ΔE 4. Tap <span class="cmpx">⇄</span> next to a match to see the two paints side by side. Tap any paint for its matches in every other brand. A pop-up shows its best match in up to eight brands, with <b>⇄ Compare with…</b> to put it next to any other paint and <b>☆ Add to shopping list</b>.</p></div>
${quick.length ? `<section class="panel" id="quick"><h2>Quick answers: popular ${esc(short(A))} codes</h2><p>These are the ${esc(short(A))} codes people ask about most. The full chart for every ${esc(short(A))} paint is below.</p><div class="tw"><table class="cv"><thead><tr><th>${esc(short(A))}</th>${g.bg.map(x => `<th>Nearest ${esc(short(B))} ${esc(D.GL[x])}</th>`).join('')}</tr></thead><tbody>${quick.map(p => `<tr><td><i class="sw" style="background:${p.h}"></i><a href="${p.url}">${esc(p.c + ' ' + p.n)}</a></td>${g.bg.map(x => `<td>${cell(bestIn(D, p, bi, [x]), p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>\n` : ''}${groups.map(x => `<section class="panel"><h2>${esc(short(A))} ${esc(D.GL[x.g])}</h2><div class="tw"><table class="cv"><thead><tr><th>${esc(short(A))}</th><th>Nearest ${esc(short(B))} colour</th></tr></thead><tbody>${x.ps.map(p => `<tr><td><i class="sw" style="background:${p.h}"></i><a href="${p.url}">${esc(label(p))}</a></td><td>${cell(by.get(p), p)}</td></tr>`).join('')}</tbody></table></div></section>`).join('')}
${faqHTML(faq)}
${guideLinks(g)}`;
  return page({ title, desc, path, body, og: 'article', crumbs: [['Guides', '/guides'], [title, path]], ld: [article(path, title, desc, g.published), ...faqLD(path, faq)] });
}

// A chart of one range against several brands: one column per brand, the nearest colour in each.
function multiConvPage(D, g) {
  const A = brandBy(D, g.conv[0]), Bs = g.to.map(s => brandBy(D, s)), ps = A.paints.filter(p => g.ag.includes(p.g));
  const rng = g.ag.map(x => D.GL[x]).join(' / ');
  const rows = ps.map(p => ({ p, m: Bs.map(B => bestIn(D, p, D.brands.indexOf(B))) }));
  const cell = (m, p) => m ? `<i class="sw" style="background:${m.p.h}"></i>≈ <a href="${m.p.url}">${esc(label(m.p))}</a>${cmpA(p, m.p)}<em>${esc(D.GL[m.p.g])} · ΔE ${m.d.toFixed(0)}, ${closeness(m.d)}</em>` : '–';
  const path = '/guides/' + g.slug, title = g.title;
  const faq = faqOf(D, g, { a: String(ps.length), ...Object.fromEntries(Bs.map((B, k) => [B.slug.replace(/-/g, ''), String(rows.filter(r => r.m[k] && r.m[k].d < 4).length)])) });
  const desc = `${short(A)} ${rng} conversion chart: the closest ${Bs.map(short).join(', ')} match by colour for all ${ps.length} ${rng} paints. Swatch colours are estimates.`;
  const body = `<h1>${esc(title)}</h1>
<div class="prose"><p>Every ${esc(short(A))} ${esc(rng)} paint on The Painters Desk and its closest match in ${Bs.map(B => esc(short(B))).join(', ')}. Each match (≈) is the nearest swatch colour of the same paint type, worked out from our swatch estimates.
ΔE is the colour difference between the two swatches: ${CLOSE_TXT}. Real paints differ in finish and coverage as well as colour, so check before you commit to a whole army.</p>
${g.note ? `<p>${esc(g.note)}</p>` : ''}<p>Tap <span class="cmpx">⇄</span> next to a match to see the two paints side by side. Tap any paint for its matches in every brand. A pop-up shows its best match in up to eight brands, with <b>⇄ Compare with…</b> to put it next to any other paint and <b>☆ Add to shopping list</b>.</p></div>
<section class="panel"><h2>${esc(short(A))} ${esc(rng)}</h2><div class="tw"><table class="cv"><thead><tr><th>${esc(rng)}</th>${Bs.map(B => `<th>${esc(short(B))}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><td><i class="sw" style="background:${r.p.h}"></i><a href="${r.p.url}">${esc(label(r.p))}</a></td>${r.m.map(m => `<td>${cell(m, r.p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
${faqHTML(faq)}
${guideLinks(g)}`;
  return page({ title, desc, path, body, og: 'article', crumbs: [['Guides', '/guides'], [title, path]], ld: [article(path, title, desc, '2026-11-03'), ...faqLD(path, faq)] });
}

/* ---------- one conversion chart for every paint: /guides/conversion-chart (+ .json and .csv) ---------- */

// Every paint gets one answer per other brand: the nearest same-type swatch under ΔE 11 (Fair or better), same hue first
// (see hueOff) when one is within the cut-off, else the nearest of any hue, tagged; otherwise the cell is left empty.
// Warpaints Legacy (old names) are never an answer, and Citadel Tone Pro only answers for other Tone Pro paints.
const allTarget = (p, q) => q.slug && q.g !== 'Ŵ' && (q.g !== 'p' || p.g === 'p') && clearOf(q) === clearOf(p);
function allPools(D) {
  if (D.allPools) return D.allPools;
  const byL = a => a.sort((x, y) => x.lab[0] - y.lab[0]);
  return D.allPools = D.brands.map(br => {
    const byT = {};
    br.paints.forEach(q => { if (q.g !== 'Ŵ') (byT[q.t] = byT[q.t] || []).push(q) });
    Object.values(byT).forEach(byL);
    return { all: byL(br.paints.filter(q => q.g !== 'Ŵ')), byT };
  });
}
// Nearest paint in a list sorted by lightness: walk out from p's lightness and stop once the lightness gap alone
// (ΔE2000 is at least |ΔL| / 1.75) is bigger than the best found, so most of the brand is never compared.
function allNearest(p, arr, keep = () => true) {
  const L = p.lab[0];
  let lo = 0, hi = arr.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m].lab[0] < L) lo = m + 1; else hi = m }
  let best = null, bd = 1e9, i = lo - 1, j = lo, any = false;
  const tryQ = q => { if (!allTarget(p, q) || !keep(q)) return; any = true; const d = dE(p, q); if (d < bd || d === bd && q.i < best.i) { bd = d; best = q } };
  while (i >= 0 || j < arr.length) {
    const di = i >= 0 ? (L - arr[i].lab[0]) / 1.75 : 1e9, dj = j < arr.length ? (arr[j].lab[0] - L) / 1.75 : 1e9;
    if (Math.min(di, dj) > bd) break; // equal swatches tie on data order, as the other charts do
    if (di <= dj) tryQ(arr[i--]); else tryQ(arr[j++]);
  }
  return any ? { q: best, d: bd } : null;
}
function allCell(D, p, bi) {
  const pool = allPools(D)[bi];
  const nr = keep => (pool.byT[p.t] && allNearest(p, pool.byT[p.t], keep)) || allNearest(p, pool.all, keep);
  const nh = nr(q => !hueOff(p, q)), n = nh && nh.d < ALL_NEAR ? nh : nr();
  return n && n.d < ALL_NEAR ? { p: n.q, d: n.d, off: hueOff(p, n.q) } : null;
}
// Rows for every paint of one brand: cells[bi] for each other brand (null for its own brand or no match). Cached per Worker.
function allRows(D, fi) {
  D.allRows = D.allRows || new Map();
  if (!D.allRows.has(fi)) D.allRows.set(fi, D.brands[fi].paints.map(p => ({ p, cells: D.brands.map((_, bi) => bi === fi ? null : allCell(D, p, bi)) })));
  return D.allRows.get(fi);
}
const allSw = p => `<i class="sw" style="background:${p.h}"></i>`;
function allCellHTML(D, m, rp) {
  if (!m) return '<td class="nm">–</td>';
  return `<td>${allSw(m.p)}≈ <a href="${m.p.url}">${esc(label(m.p))}</a>${cmpA(rp, m.p)}<em><span class="rn">${esc(D.GL[m.p.g])} · </span>ΔE ${m.d.toFixed(0)}, ${closeness(m.d)}${m.off ? ', different hue' : ''}</em></td>`;
}
function allChartPage(D, g, url) {
  const faq = faqOf(D, g, {});
  const q = url ? url.searchParams : new URLSearchParams();
  const from = brandBy(D, q.get('from') || 'citadel') || brandBy(D, 'citadel'), fi = D.brands.indexOf(from);
  let cols = (q.get('to') || '').split(',').map(s => brandBy(D, s)).filter(b => b && b !== from);
  if (!cols.length) cols = ALL_COLS.map(s => brandBy(D, s)).filter(b => b && b !== from).slice(0, 5);
  const ci = cols.map(b => D.brands.indexOf(b)), rows = allRows(D, fi), n = paintCount(D);
  const path = '/guides/' + g.slug, title = g.title;
  const desc = `One paint conversion chart for all ${n.toLocaleString('en')} miniature paints on The Painters Desk: pick a brand and see its closest match by colour in every other brand. Swatch colours are estimates.`;
  const groups = from.groups.map(x => ({ g: x, rs: rows.filter(r => r.p.g === x) })).filter(x => x.rs.length);
  const opt = (b, sel) => `<option value="${b.slug}"${sel ? ' selected' : ''}>${esc(b.name)}</option>`;
  const body = `<h1>${esc(title)}</h1>
${CMP2}
<div class="prose"><p>Every paint on The Painters Desk against every other brand, in one chart. Pick the brand you're converting from, then tick the brands you want to see. Each cell (≈) is the nearest swatch colour of the same paint type (shade for shade, metallic for metallic). For a tinted paint the pick keeps its hue (within 30°) where one is close enough; otherwise it is marked <b>different hue</b>, meaning it is only closest in lightness and strength. A – means nothing in that brand within ΔE ${ALL_NEAR}.</p>
<p>ΔE is the colour difference between the two swatches: ${CLOSE_TXT}. Swatch colours are estimates, so treat every match as close, never exact. Tap <span class="cmpx">⇄</span> next to a match to see the two paints side by side, or any paint for a pop-up with its matches, <b>⇄ Compare with…</b> any other paint and <b>☆ Add to shopping list</b>.</p></div>
${CMP2_JS}
<section class="panel" id="acc"><h2>Choose the chart</h2>
<form class="acf" method="get" action="${path}"><label>Convert from <select name="from" id="acFrom">${D.brands.map(b => opt(b, b === from)).join('')}</select></label>
<label class="acto">Compare to <select id="acTo">${D.brands.map(b => b === from ? '' : opt(b, b === cols[0])).join('')}</select></label>
<label>Range <select id="acRange"><option value="">All ranges</option>${groups.map(x => `<option value="${esc(x.g)}">${esc(D.GL[x.g])}</option>`).join('')}</select></label>
<label>Find a paint <input type="search" id="acQ" placeholder="e.g. Mephiston Red" autocomplete="off"></label>
<fieldset class="acb"><legend>Brands to show</legend>${D.brands.map(b => b === from ? '' : `<label><input type="checkbox" name="to" value="${b.slug}"${cols.includes(b) ? ' checked' : ''}> ${esc(short(b))}</label>`).join('')}</fieldset>
<noscript><button class="btn" type="submit">Show chart</button></noscript></form>
<p class="s"><a class="btn" id="acDl" href="${path}.csv?from=${from.slug}">Download ${esc(short(from))} chart (CSV)</a> <a class="btn" href="${path}.csv?from=all">Download every brand (CSV)</a> Spreadsheets open in Excel, Google Sheets or Numbers, with every brand as a column.</p></section>
<section class="panel"><h2 id="acH">${esc(short(from))} to ${cols.length} brands</h2><p class="s" id="acN">${rows.length} paints</p>
<div class="tw ac"><table class="cv"><thead id="acHead"><tr><th>${esc(short(from))}</th>${cols.map(b => `<th>${esc(short(b))}</th>`).join('')}</tr></thead>
<tbody id="acBody">${groups.map(x => `<tr class="rg"><th colspan="${cols.length + 1}">${esc(D.GL[x.g])}</th></tr>` + x.rs.map(r => `<tr><td>${allSw(r.p)}<a href="${r.p.url}">${esc(label(r.p))}</a></td>${ci.map(bi => allCellHTML(D, r.cells[bi], r.p)).join('')}</tr>`).join('')).join('')}</tbody></table></div></section>
<style>.acf{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:end}.acf>label{display:grid;gap:2px;font-size:13px;font-weight:700;color:var(--mut)}
.acf select,.acf input[type=search]{font:15px Rubik,sans-serif;padding:6px 8px;border:2px solid var(--ink);border-radius:8px;background:var(--card);color:var(--fg);min-width:0;max-width:100%}
.acb{border:0;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:6px;flex-basis:100%}.acb legend{font-size:13px;font-weight:700;color:var(--mut);padding:0 0 4px}
.acb label{display:flex;gap:5px;align-items:center;font-size:14px;padding:2px 10px;border:2px solid var(--ink);border-radius:999px;background:var(--card);cursor:pointer}
.tw.ac{max-height:75vh;overflow:auto}.ac table.cv{width:auto;min-width:100%}.ac table.cv td{min-width:170px;max-width:240px}.ac table.cv td:first-child{min-width:160px}
.ac thead th{position:sticky;top:0;background:var(--card);z-index:2}.ac tr.rg th{background:var(--soft);color:var(--fg);font-size:14px;padding:8px 6px}
.ac td.nm{color:var(--mut)}.acto{display:none!important}
/* Phones: one brand at a time from the Compare to picker, two columns that fit the screen, short cells. */
@media (max-width:700px){.acto{display:grid!important;flex:1 1 100%}.acb{display:none}.acf>label{flex:1 1 100%}.acf select,.acf input[type=search]{width:100%}
.tw.ac{max-height:none;overflow:visible}.ac table.cv{width:100%}.ac table.cv td,.ac table.cv td:first-child,.ac table.cv thead th{min-width:0;max-width:none;width:50%;overflow-wrap:anywhere}
.ac table.cv td em .rn{display:none}.ac table.cv tr>:nth-child(n+3){display:none}.ac table.cv td em{font-size:13px}}</style>
<script>(function(){var d=document,F=d.getElementById('acFrom'),R=d.getElementById('acRange'),Q=d.getElementById('acQ'),B=d.getElementById('acBody'),H=d.getElementById('acHead'),N=d.getElementById('acN'),T=d.getElementById('acH'),DL=d.getElementById('acDl'),X=null,cache={};
function e(t){return String(t).replace(/[&<>"']/g,function(c){return'&#'+c.charCodeAt(0)+';'})}
function cl(x){return x<1.5?'perfect':x<4?'very close':x<7?'close':x<11?'fair':x<15?'loose':x<22?'very loose':'poor'}
function sw(p){return'<i class="sw" style="background:'+p[2]+'"></i>'}
function lk(p){return'<a href="'+p[3]+'">'+e(p[0]+(p[1]?' ('+p[1]+')':''))+'</a>'}
function cx(r,p){return r[3]===p[3]?'':' <a class="cmpx" href="'+(r[3]<p[3]?r[3]+'/vs/'+p[3].slice(8):p[3]+'/vs/'+r[3].slice(8))+'" rel="nofollow" title="Compare side by side" aria-label="Compare '+e(r[0])+' with '+e(p[0])+' side by side">⇄</a>'}
function cell(c,r){if(!c)return'<td class="nm">–</td>';var p=X.p[c[0]];return'<td>'+sw(p)+'≈ '+lk(p)+cx(r,p)+'<em><span class="rn">'+e(p[4])+' · </span>ΔE '+Math.round(c[1])+', '+cl(c[1])+(c[2]?', different hue':'')+'</em></td>'}
var TO=d.getElementById('acTo'),PH=window.matchMedia('(max-width:700px)');
function cols(){if(PH.matches&&TO.value)return[TO.value];return[].map.call(d.querySelectorAll('.acb input:checked'),function(i){return i.value})}
function toOpts(x){var k=TO.value,c=d.querySelector('.acb input:checked');TO.innerHTML=x.b.map(function(b,i){return i===x.fi?'':'<option value="'+b+'">'+e(x.bn[i])+'</option>'}).join('');if(x.b.indexOf(k)>=0&&k!==x.b[x.fi])TO.value=k;else if(c)TO.value=c.value}
function draw(){if(!X)return;var cs=cols().map(function(s){return X.b.indexOf(s)}).filter(function(i){return i>=0}),r=R.value,q=Q.value.trim().toLowerCase(),n=0,g=null,out=[];
 H.innerHTML='<tr><th>'+e(X.name)+'</th>'+cs.map(function(i){return'<th>'+e(X.bn[i])+'</th>'}).join('')+'</tr>';
 X.rows.forEach(function(w){var p=X.p[w[0]];if(r&&w[1]!==r)return;if(q&&(p[0]+' '+p[1]).toLowerCase().indexOf(q)<0)return;n++;
  if(w[1]!==g){g=w[1];out.push('<tr class="rg"><th colspan="'+(cs.length+1)+'">'+e(X.gl[g])+'</th></tr>')}
  out.push('<tr><td>'+sw(p)+lk(p)+'</td>'+cs.map(function(i){return cell(w[2][i],p)}).join('')+'</tr>')});
 B.innerHTML=out.join('')||'<tr><td>No paints match that search.</td></tr>';N.textContent=n+' paints';T.textContent=X.name+' to '+(cs.length===1?X.bn[cs[0]]:cs.length+' brands')}
function load(s,first){if(cache[s]){X=cache[s];if(!first)draw();return}fetch('${path}.json?from='+encodeURIComponent(s)).then(function(r){return r.json()}).then(function(x){cache[s]=x;if(F.value===s){X=x;if(!first)draw()}}).catch(function(){N.textContent='The chart could not load. Check your connection and try again.'})}
F.addEventListener('change',function(){var s=F.value,keep=cols();DL.href='${path}.csv?from='+s;DL.textContent='Download '+F.options[F.selectedIndex].text.replace(' / Warhammer','')+' chart (CSV)';
 fetch('${path}.json?from='+encodeURIComponent(s)).then(function(r){return r.json()}).then(function(x){cache[s]=x;X=x;
  R.innerHTML='<option value="">All ranges</option>'+x.gs.map(function(g){return'<option value="'+e(g)+'">'+e(x.gl[g])+'</option>'}).join('');
  var fs=d.querySelector('.acb');fs.innerHTML='<legend>Brands to show</legend>'+x.b.map(function(b,i){if(i===x.fi)return'';var on=keep.indexOf(b)>=0||!keep.length&&i<6;return'<label><input type="checkbox" value="'+b+'"'+(on?' checked':'')+'> '+e(x.bn[i])+'</label>'}).join('');
  if(!d.querySelector('.acb input:checked')){var f=fs.querySelector('input');if(f)f.checked=true}toOpts(x);draw();try{history.replaceState(history.state,'','?from='+s)}catch(_){}})});
d.querySelector('.acb').addEventListener('change',function(){if(X)draw();else load(F.value)});
R.addEventListener('change',function(){X?draw():load(F.value)});TO.addEventListener('change',function(){X?draw():load(F.value)});
function relay(){X?draw():load(F.value)}if(PH.addEventListener)PH.addEventListener('change',relay);
Q.addEventListener('input',function(){X?draw():load(F.value)});
if(PH.matches){var h=H.rows[0].cells;if(h[1])T.textContent=h[0].textContent+' to '+h[1].textContent}load(F.value,true)})();</script>
${faqHTML(faq)}
${guideLinks(g)}`;
  const html = page({ title, desc, path, body, og: 'article', crumbs: [['Guides', '/guides'], [title, path]], ld: [article(path, title, desc, '2026-11-21'), ...faqLD(path, faq)] });
  return q.toString() ? html.replace('<meta name="description"', '<meta name="robots" content="noindex, follow"><meta name="description"') : html;
}
// The same chart as data for the page's brand picker: rows [paint, range, cells by brand], cells [paint, ΔE, 1 when it is a different hue].
function allChartJSON(D, from) {
  const fi = D.brands.indexOf(from), used = new Map(), id = p => { if (!used.has(p)) used.set(p, used.size); return used.get(p) };
  const rows = allRows(D, fi).map(r => [id(r.p), r.p.g, r.cells.map(c => c ? [id(c.p), +c.d.toFixed(1), c.off ? 1 : 0] : 0)]);
  const p = [...used.keys()].map(q => [q.n, q.c, q.h, q.url, D.GL[q.g]]);
  const gs = from.groups.filter(g => from.paints.some(q => q.g === g));
  return JSON.stringify({ fi, name: short(from), b: D.brands.map(b => b.slug), bn: D.brands.map(short), gs, gl: Object.fromEntries(gs.map(g => [g, D.GL[g]])), p, rows });
}
// Spreadsheet download: one row per paint, one column per other brand. from=all puts every brand in one sheet.
function allChartCSV(D, from) {
  const q = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  const txt = m => m ? '≈ ' + label(m.p) + ' · ΔE ' + m.d.toFixed(0) + ' ' + closeness(m.d) + (m.off ? ', different hue' : '') : '';
  const fis = from ? [D.brands.indexOf(from)] : D.brands.map((_, i) => i);
  const head = ['Brand', 'Range', 'Paint', 'Code', 'Swatch', ...D.brands.map(b => b.name)];
  const lines = [head.map(q).join(',')];
  fis.forEach(fi => allRows(D, fi).forEach(r => lines.push([D.brands[fi].name, D.GL[r.p.g], r.p.n, r.p.c, r.p.h, ...r.cells.map(txt)].map(v => q(String(v))).join(','))));
  return '﻿' + 'The Painters Desk conversion chart (paintersdesk.com/guides/conversion-chart). ≈ = nearest swatch colour of the same paint type. Swatch colours are estimates.\n' + lines.join('\n') + '\n';
}

// Technique ramps: the same targets as the Ramps mode on the wheel (TQ in app.js, 7 steps, no tint).
// tools/check_seo.mjs checks these against TQ, so change both together.
const lchOf = lab => [lab[0], Math.hypot(lab[1], lab[2]), (Math.atan2(lab[2], lab[1]) * 180 / Math.PI + 360) % 360];
const lab3 = (L, C, h) => [L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)];
const hdS = (a, b) => (b - a + 540) % 360 - 180;
function rampOf(lab, o) {
  const [L0, C0, h0] = lchOf(lab), out = [];
  o.dk.forEach((r, k) => { const t = k / o.dk.length; out.push({ r, t: lab3(o.Ld + (L0 - o.Ld) * t, o.sC(C0, t), o.sH(h0, t)) }) });
  out.push({ r: o.baseName || 'Base', t: lab, base: 1 });
  o.lt.forEach((r, k) => { const t = (k + 1) / (o.lt.length + 1); out.push({ r, t: lab3(L0 + (o.Lt - L0) * t, o.lC(C0, t), o.lH(h0, t)) }) });
  out.push({ r: o.top, t: lab3(o.topL, o.topC(C0), o.topH ? o.topH(h0) : o.lH(h0, 1)) });
  return out;
}
const DK = ['Deep shadow', 'Shadow', 'Dark mid'];
export const TECH = {
  nmm(lab) {
    const [, C0, h0] = lchOf(lab), warm = C0 > 12 && h0 > 20 && h0 < 110, sh = warm ? hdS(h0, 45) * .6 : 0, hl = warm ? hdS(h0, 95) * .5 : 0;
    return rampOf(lab, { dk: DK, lt: ['Highlight', 'Bright highlight'], Ld: 9, Lt: 96, top: 'Glint', topL: 98, topC: () => 3, topH: h => h,
      sC: (C, t) => C * (.3 + .6 * t), sH: (h, t) => h + sh * (1 - t), lC: (C, t) => C * (1 - .6 * t), lH: (h, t) => h + hl * t });
  },
  osl(lab) {
    return rampOf(lab, { dk: ['Unlit surface', 'Falloff', 'Glow edge'], lt: ['Bright glow', 'Hot core'], Ld: 16, Lt: 94, baseName: 'Glow', top: 'Light source', topL: 97, topC: () => 4,
      sC: (C, t) => Math.min(10, C * .25) + (C * 1.05 - Math.min(10, C * .25)) * t, sH: h => h, lC: (C, t) => C * (1 - .6 * t * t), lH: (h, t) => h + hdS(h, 95) * .25 * t });
  },
  gem(lab) {
    return rampOf(lab, { dk: DK, lt: ['Reflected light', 'Bright reflection'], Ld: 8, Lt: 86, top: 'Glint', topL: 98, topC: () => 2,
      sC: (C, t) => C * (.7 + .3 * t), sH: h => h, lC: (C, t) => C * (1 - .35 * t), lH: h => h });
  },
  skin(lab) {
    const sh = hdS(lchOf(lab)[2], 35) * .5;
    return rampOf(lab, { dk: DK, lt: ['Highlight', 'Bright highlight'], Ld: 18, Lt: 90, top: 'Top highlight', topL: 91, topC: C => C * .22,
      sC: (C, t) => C * (.85 + .15 * t), sH: (h, t) => h + sh * (1 - t), lC: (C, t) => C * (1 - .5 * t), lH: (h, t) => h + hdS(h, 80) * .4 * t });
  },
  zen(lab) {
    const L0 = lab[0];
    return rampOf(lab, { dk: ['Deep shadow', 'Shadow'], lt: ['Highlight 1', 'Highlight 2', 'Highlight 3'], Ld: Math.max(6, L0 * .35), Lt: 92, top: 'Top highlight', topL: Math.min(95, L0 + (95 - L0) * .85), topC: C => C * .35,
      sC: (C, t) => C * (.6 + .4 * t), sH: h => h, lC: (C, t) => C * (1 - .45 * t), lH: h => h });
  },
  edge(lab) {
    return rampOf(lab, { dk: [], lt: ['Edge 1', 'Edge 2'], Ld: 0, Lt: 90, top: 'Fine edge', topL: lab[0] + (96 - lab[0]) * .85, topC: C => C * .35,
      sC: C => C, sH: h => h, lC: (C, t) => C * (1 - .4 * t), lH: h => h });
  },
  glaze(lab) {
    const L0 = lab[0], w = [5, 4, 1, 3, 4, 5, 6];
    const out = rampOf(lab, { dk: ['Deep glaze', 'Shadow glaze'], lt: ['Glaze 1', 'Glaze 2', 'Glaze 3'], Ld: Math.max(8, L0 * .4), Lt: L0 + (90 - L0) * .85, top: 'Final glaze', topL: L0 + (90 - L0) * .85, topC: C => C * .5,
      sC: (C, t) => C * (.75 + .25 * t), sH: h => h, lC: (C, t) => C * (1 - .4 * t), lH: h => h });
    out.forEach((x, i) => x.w = w[i]);
    return out;
  },
  dry(lab) {
    const L0 = lab[0], warm = (h, t) => h + hdS(h, 85) * .15 * t;
    return rampOf(lab, { dk: [], lt: ['Drybrush 1', 'Drybrush 2'], Ld: 0, Lt: 82, baseName: 'Basecoat', top: 'Final dusting', topL: L0 + (92 - L0) * .8, topC: C => C * .33,
      sC: C => C, sH: h => h, lC: (C, t) => C * (1 - .45 * t), lH: warm, topH: h => warm(h, 1) });
  },
};
// Guide ramps: every technique guide now has a Ramps technique, so these are the same as TECH.
const RAMPS = TECH;
// OKLCH notation of a hex swatch (lightness %, chroma, hue angle), as the app shows it (okTxt in app.js).
const okTxt = hex => {
  const n = parseInt(hex.slice(1), 16), l = [n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92 });
  const L = Math.cbrt(.4122214708 * l[0] + .5363325363 * l[1] + .0514459929 * l[2]), M = Math.cbrt(.2119034982 * l[0] + .6806995451 * l[1] + .1073969566 * l[2]), S = Math.cbrt(.0883024619 * l[0] + .2817188376 * l[1] + .6299787005 * l[2]);
  const ol = .2104542553 * L + .793617785 * M - .0040720468 * S, a = 1.9779984951 * L - 2.428592205 * M + .4505937099 * S, b = .0259040371 * L + .7827717662 * M - .808675766 * S, C = Math.hypot(a, b);
  return `oklch(${(ol * 100).toFixed(1)}% ${C.toFixed(3)} ${C < .002 ? 'none' : ((Math.atan2(b, a) * 180 / Math.PI + 360) % 360).toFixed(1)})`;
};
const labHex = ([L, A, B]) => {
  const fy = (L + 16) / 116, iv = t => t ** 3 > .008856 ? t ** 3 : (t - 16 / 116) / 7.787, X = iv(fy + A / 500) * .95047, Y = iv(fy), Z = iv(fy - B / 200) * 1.08883;
  const s = v => { v = v > .0031308 ? 1.055 * v ** (1 / 2.4) - .055 : 12.92 * v; return Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0') };
  return '#' + s(3.2406 * X - 1.5372 * Y - .4986 * Z) + s(-.9689 * X + 1.8758 * Y + .0415 * Z) + s(.0557 * X - .204 * Y + 1.057 * Z);
};
// Nearest opaque paint for each step (lightness weighted, no repeats), as the wheel's Ramps mode does.
function fit(T, pool) {
  const used = new Set(), w = (a, c) => Math.hypot(1.6 * (a[0] - c[0]), a[1] - c[1], a[2] - c[2]);
  return T.map(x => {
    let m = null, md = 1e9;
    pool.forEach(q => { if (used.has(q)) return; const d = w(q.lab, x.t); if (d < md) { md = d; m = q } });
    if (m) used.add(m);
    return { ...x, p: m, d: m ? de00(m.lab, x.t) : 99 };
  });
}

// A small picture of the ramp on a shape that suits the technique, like rampPrev() on the wheel. cs: step colours, darkest first.
function rampPic(q, cs, id) {
  const stops = (a, n = a.length) => a.map((c, i) => `<stop offset="${(i / Math.max(1, n - 1)).toFixed(3)}" stop-color="${c}"/>`).join('');
  const down = [...cs].reverse(), lin = `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops(down)}</linearGradient>`;
  const svg = (h, a, s) => `<svg class="pic" viewBox="0 0 300 ${h}" role="img" aria-label="${a}">${s}</svg>`;
  if (q === 'nmm') return svg(90, 'The ramp on a sword blade', `<defs>${lin}</defs><rect x="6" y="38" width="44" height="14" rx="3" fill="#5a3a1a" stroke="currentColor" stroke-width="2.5"/><rect x="48" y="20" width="12" height="50" rx="3" fill="url(#${id})" stroke="currentColor" stroke-width="2.5"/><path d="M60 26 L262 26 L294 45 L262 64 L60 64 Z" fill="url(#${id})" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>`);
  if (q === 'osl') return svg(120, 'The ramp as light spreading from a source', `<defs><radialGradient id="${id}" cx=".5" cy=".5" r=".5">${stops(down)}</radialGradient></defs><rect x="4" y="4" width="292" height="112" rx="14" fill="${cs[0]}" stroke="currentColor" stroke-width="3"/><ellipse cx="150" cy="60" rx="120" ry="54" fill="url(#${id})"/><circle cx="150" cy="60" r="7" fill="${cs[cs.length - 1]}" stroke="currentColor" stroke-width="2"/>`);
  if (q === 'gem') return svg(110, 'The ramp on a round gem', `<defs><linearGradient id="${id}" x1=".2" y1="0" x2=".8" y2="1">${stops(cs.slice(0, -1))}</linearGradient></defs><circle cx="150" cy="55" r="46" fill="#7a6a4a" stroke="currentColor" stroke-width="3"/><circle cx="150" cy="55" r="38" fill="url(#${id})" stroke="currentColor" stroke-width="3"/><circle cx="137" cy="40" r="5" fill="${cs[cs.length - 1]}"/>`);
  if (q === 'edge') {
    // An armour plate: the base, edge highlights along its top edges and fine dots on the corners.
    const top = 'M10 40 L32 16 L268 16 L290 40', e = cs.length > 3 ? cs.slice(1, -1) : [cs[1]];
    return svg(100, 'Edge highlights on an armour plate', `<defs><clipPath id="${id}"><path d="${top} L290 88 L10 88 Z"/></clipPath></defs><path d="${top} L290 88 L10 88 Z" fill="${cs[0]}"/><g clip-path="url(#${id})" fill="none" stroke-linejoin="round">${e.map((c, i) => `<path d="${i ? 'M32 16 L268 16' : top}" stroke="${c}" stroke-width="${i ? 7 : 16}"/>`).join('')}</g><circle cx="33" cy="18" r="3" fill="${cs[cs.length - 1]}"/><circle cx="267" cy="18" r="3" fill="${cs[cs.length - 1]}"/><path d="${top} L290 88 L10 88 Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>`);
  }
  if (q === 'dry') {
    // Rocks: the basecoat, then each drybrush layer catching less of the top of each rock.
    const rocks = [[50, 66, 42, 30], [128, 58, 40, 40], [206, 70, 36, 26], [262, 62, 30, 34]];
    return svg(110, 'Drybrush layers on rocks', `<defs>${rocks.map(([x, y, rx, ry], i) => `<clipPath id="${id}${i}"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/></clipPath>`).join('')}</defs>
<rect x="4" y="80" width="292" height="26" rx="6" fill="${cs[0]}" stroke="currentColor" stroke-width="3"/>${rocks.map(([x, y, rx, ry], i) => `<g clip-path="url(#${id}${i})">${cs.map((c, k) => `<ellipse cx="${x - k * rx * .12}" cy="${y - k * ry * .42}" rx="${rx}" ry="${ry}" fill="${c}"/>`).join('')}</g><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="currentColor" stroke-width="3"/>`).join('')}`);
  }
  const w = 292 / cs.length;
  return svg(60, 'The ramp as stepped bands', down.map((c, i) => `<rect x="${(4 + i * w).toFixed(1)}" y="6" width="${(w + .5).toFixed(1)}" height="48" fill="${c}"/>`).join('') + '<rect x="4" y="6" width="292" height="48" rx="6" fill="none" stroke="currentColor" stroke-width="3"/>');
}

// Lightness (bars, in the step's colour) and saturation (dashed line) of each step, darkest first.
function rampChart(T) {
  const W = 520, H = 220, x0 = 34, y0 = 186, bw = (W - x0 - 10) / T.length, y = v => y0 - v * 1.6;
  const lc = T.map(s => lchOf(s.t));
  const bars = T.map((s, i) => `<rect x="${(x0 + i * bw + 4).toFixed(1)}" y="${y(lc[i][0]).toFixed(1)}" width="${(bw - 8).toFixed(1)}" height="${(lc[i][0] * 1.6).toFixed(1)}" fill="${labHex(s.t)}" stroke="currentColor" stroke-width="2"><title>${esc(s.r)}: lightness ${Math.round(lc[i][0])}</title></rect>
<text x="${(x0 + (i + .5) * bw).toFixed(1)}" y="${y0 + 18}" text-anchor="middle">${i + 1}</text>`).join('');
  const pts = lc.map((c, i) => `${(x0 + (i + .5) * bw).toFixed(1)},${y(Math.min(100, c[1])).toFixed(1)}`);
  const grid = [0, 25, 50, 75, 100].map(v => `<line x1="${x0}" x2="${W - 6}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" opacity=".15"/><text x="${x0 - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Lightness and saturation of each step" fill="currentColor" font-size="12">${grid}${bars}
<polyline points="${pts.join(' ')}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="6 4"/>${pts.map(p => { const [a, b] = p.split(','); return `<circle cx="${a}" cy="${b}" r="4" fill="var(--card)" stroke="currentColor" stroke-width="2"/>` }).join('')}</svg>`;
}

// Example colours for a technique guide: its own bases, or the fixed bases the Suggested paints panel uses (SG_FIX in app.js).
const guideBases = (D, g) => g.bases ? g.bases.map(([n, h]) => ({ n, h, lab: hexLab(h) })) : D.sgFix.filter(b => b.q === g.q);
const guideBase = (D, g) => guideBases(D, g)[0];

function techPage(D, g) {
  const faq = faqOf(D, g, { pool: D.P.filter(p => p.ramp).length.toLocaleString('en'), rampbrands: String(D.brands.filter(br => br.paints.filter(p => p.ramp).length >= 40).length) });
  const bases = guideBases(D, g);
  const brands = D.brands.map(br => ({ br, pool: br.paints.filter(p => p.ramp) })).filter(x => x.pool.length >= 40);
  const grade = closeness;
  const ex = bases[0], T0 = RAMPS[g.q](ex.lab), ex0 = lchOf(ex.lab), onWheel = !!TECH[g.q];
  const water = s => s.w ? ` · 1:${s.w} paint to water` : '';
  const sections = bases.map(b => {
    const T = RAMPS[g.q](b.lab);
    const res = brands.map(x => ({ ...x, R: fit(T, x.pool) })).map(x => ({ ...x, avg: x.R.reduce((a, s) => a + s.d, 0) / x.R.length }));
    const top = [...res].sort((a, b) => a.avg - b.avg)[0];
    return `<section class="panel"><h2>${esc(b.n)}</h2>
<p class="s">Target ramp (darkest to lightest):</p><div class="chip">${T.map(x => `<i style="background:${labHex(x.t)}" title="${esc(x.r)}"></i>`).join('')}</div>
<p>Closest fit overall: <b>${esc(top.br.name)}</b> (average ΔE ${top.avg.toFixed(1)} per step).</p>
<div class="grid"${mineAttrs('op', T.map(x => labHex(x.t)), T.map(x => x.r), T.map(x => x.w))}>${res.map(x => `<div class="br"><h3><a href="/paints/${x.br.slug}">${esc(x.br.name)}</a></h3><div class="chip">${x.R.map(s => `<i style="background:${s.p ? s.p.h : 'transparent'}"></i>`).join('')}</div><ol class="ramp">${x.R.map(s => s.p ? `<li><i class="sw" style="background:${s.p.h}"></i><span><a href="${s.p.url}">${esc(label(s.p))}</a><em>${esc(s.r)} · ${esc(D.GL[s.p.g])} · ΔE ${s.d.toFixed(0)}, ${grade(s.d)}${water(s)}</em></span></li>` : '').join('')}</ol></div>`).join('')}</div></section>`;
  });
  const path = '/guides/' + g.slug, title = g.title, wheel = `/#/?ramp=${g.q}`;
  const shift = c => c[1] < 4 || ex0[1] < 4 ? '–' : (d => Math.abs(d) < 1 ? '0°' : (d > 0 ? '+' : '−') + Math.abs(d) + '°')(Math.round(hdS(ex0[2], c[2])));
  const steps = T0.map((s, i) => `<li><i class="sw" style="background:${labHex(s.t)}"></i><span><b>${i + 1}. ${esc(s.r)}</b>${s.w ? ` <span class="s">(1:${s.w} paint to water)</span>` : ''}<em>${g.steps[s.r]}</em></span></li>`).join('');
  const table = `<div class="tw"><table class="cv"><thead><tr><th>#</th><th>Step</th><th>Lightness</th><th>Saturation</th><th>Hue shift</th></tr></thead><tbody>${T0.map((s, i) => { const c = lchOf(s.t); return `<tr><td>${i + 1}</td><td><i class="sw" style="background:${labHex(s.t)}"></i>${esc(s.r)}</td><td>${Math.round(c[0])}</td><td>${Math.round(c[1])}</td><td>${shift(c)}</td></tr>` }).join('')}</tbody></table></div>`;
  const body = `<h1>${esc(title)}</h1>
<div class="panel hero"><div class="prose" style="flex:1;min-width:260px">${g.intro.map(p => `<p>${p}</p>`).join('')}
<p>${onWheel ? `<a class="btn" href="${wheel}">Build this ramp on the colour wheel</a>` : `<a class="btn" href="#paints">The best paints in every brand</a>`}</p></div>
<figure>${rampPic(g.q, T0.map(s => labHex(s.t)), 'pic0')}<figcaption class="s">${esc(ex.n)}: the target ramp from this guide.</figcaption></figure></div>

<section class="panel prose"><h2>What you need</h2><ul>${g.need.map(x => `<li>${x}</li>`).join('')}</ul></section>

<section class="panel"><h2>Step by step</h2>
<p class="prose">These are the ${T0.length} steps ${onWheel ? 'the Ramps mode uses for' : 'of'} ${esc(g.name)}, darkest first, with the target colour of each step for the ${esc(ex.n.toLowerCase())}. ${g.stepNote || `Thin each paint to the consistency of milk${g.q === 'glaze' ? ' (or thinner, as given)' : ''} and let each layer dry before the next.`} The <a href="#paints">paint lists below</a> give the closest real paint in each brand.</p>
<ol class="ramp steps">${steps}</ol></section>

<section class="panel"><h2>The colour behind the ramp</h2>
<div class="prose">${g.colour.map(p => `<p>${p}</p>`).join('')}</div>
<div class="hero">${rampChart(T0)}<p class="s" style="flex:1;min-width:200px">Bars: the lightness of each step of the ${esc(ex.n.toLowerCase())} ramp, from 0 (black) to 100 (white), in the step's own colour. Dashed line: its saturation (CIELAB chroma). Numbers match the steps above and the table below.</p></div>
${table}
<p class="s">Lightness and saturation are CIELAB values; hue shift is how far each step's hue turns from the base, in CIELAB degrees (– where a step is too grey to have a hue).</p></section>

<section class="panel prose"><h2>${onWheel ? 'How the Ramps mode builds it' : 'How we built the ramp'}</h2>
${g.wheel.map(p => `<p>${p}</p>`).join('')}
<p>${onWheel ? 'Every technique then picks' : 'The paint lists below then pick'} real paints the same way${onWheel ? '' : ' as the Ramps mode'}: for each step it finds the nearest paint among the ones shown on the wheel, by ΔE with lightness counted 1.6 times as much as colour (value contrast is what sells a ramp), and never uses the same paint twice. Only opaque paints are used: no metallics, washes, contrast paints, inks, glazes, primers or fluorescents. Each step is graded by ΔE2000 from Perfect (under 1.5) through Very close (under 4), Close (under 7) and Fair (under 11) to Loose and beyond.</p>
${onWheel ? `<h3>Using it on the wheel</h3>
<ol><li>Open <a href="/">the colour wheel</a> and pick <b>Ramps</b> above the wheel, then <b>${esc(D.tqFull[g.q] || g.short)}</b> under Technique (or <a href="${wheel}">open it straight in this mode</a>).</li>
<li>Choose ${g.q === 'edge' ? '2 or 3 edges' : g.q === 'dry' ? '2 or 3 drybrush layers' : '5 or 7 steps'}${g.q === 'edge' || g.q === 'dry' ? '' : '; 5 steps leaves out some of the in-between steps for a quicker ramp'}.</li>
<li>Tap ${g.q === 'osl' ? 'the colour of the light' : g.q === 'dry' ? 'your basecoat' : 'your base colour'} on the wheel, or in the neutrals list under it. If it's a metallic or effect paint, the ramp starts from the nearest opaque paint instead.</li>
<li>The ramp picks from the paints on the wheel. Use <b>Change paints</b> to choose the brands and ranges, open the <b>My collection</b> tab, or tick <b>Matches from my paints only</b> once your collection is set up, to build the ramp from the paints you own.</li>
<li>Check the preview under the ramp, which shows it on an example object, and tap ↻ on a step to try the next nearest paint.</li>
<li>Tap <b>Save as recipe</b> to keep the ramp, with the step notes above, in your recipes.</li></ol>` : `<h3>Finding your own colours on the wheel</h3>
<p>Until there is a ${esc(g.short)} technique, <a href="/#/?ramp=edge">Ramps mode with Edge highlights</a> and 3 edges builds a similar light ramp from any base colour: tap your ${g.q === 'dry' ? 'basecoat' : 'base colour'} and use the edges as your ${g.q === 'dry' ? 'drybrush layers' : 'lighter steps'}. Use <b>Change paints</b> to choose the brands, or tick <b>Matches from my paints only</b> to build it from the paints you own.</p>`}</section>

<section class="panel prose"><h2>Common mistakes</h2><ul>${g.mistakes.map(x => `<li>${x}</li>`).join('')}</ul></section>

<section class="panel prose" id="paints"><h2>The best paints for ${esc(g.name)}, brand by brand</h2>
<p>Each ramp below is built the way the Ramps mode builds one: ${onWheel ? 'the same target colours' : 'the target colours above'}, then the nearest opaque paint in each brand for each step. ΔE says how far each paint is from its target: very close is under 4, close under 7, fair under 11. Swatch colours are estimates, so test the ramp on a spare model first. ${onWheel ? 'On the wheel you can build the same ramp from any paint, or only from the paints you own.' : ''}</p></section>
${sections.join('')}
${faqHTML(faq)}
${guideLinks(g)}`;
  const desc = g.desc + ' Swatch colours are estimates.';
  const howTo = { '@type': 'HowTo', name: title, description: desc, step: T0.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.r, text: g.steps[s.r].replace(/<[^>]+>/g, '') })) };
  return page({ title, desc, path, body, og: 'article', crumbs: [['Guides', '/guides'], [title, path]], ld: [article(path, title, desc, g.published || TECH_DATE, TECH_MOD), howTo, ...faqLD(path, faq)] });
}

/* ---------- colour theory guide ---------- */

const guideHTML = (D, g) => g.page ? g.page(D, g) : g.conv ? convPage(D, g) : techPage(D, g);
const THEORY_DATE = '2026-11-19';
const THEORY_MOD = '2026-12-14';

// Hue, saturation and lightness of a swatch, worked out the same way as the wheel in app.js (HSL from the hex colour).
function hslOf(h) {
  const r = parseInt(h.slice(1, 3), 16) / 255, g = parseInt(h.slice(3, 5), 16) / 255, b = parseInt(h.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, L = (mx + mn) / 2;
  let H = 0;
  if (d) { H = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; H = (H * 60 + 360) % 360 }
  return { H, S: d ? d / (1 - Math.abs(2 * L - 1)) : 0, L };
}
const hueD = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d };
// Same test as app.js for non-metallic paints: Lab chroma 6.5+, and Lab lightness between 3 and 98.
const onWheel = p => Math.hypot(p.lab[1], p.lab[2]) >= 6.5 && p.lab[0] > 3 && p.lab[0] < 98;
// Point on a wheel of radius r around (c, c), 0 degrees at the top and going clockwise, as on the site.
const pol = (c, r, deg) => [c + r * Math.cos((deg - 90) * Math.PI / 180), c + r * Math.sin((deg - 90) * Math.PI / 180)].map(v => +v.toFixed(1));

// A hue ring with spokes and dots at the given angles: the little diagrams for each colour scheme.
// Painter's (RYB) wheel angle from a screen (HSL) hue and back, the same mapping as rybH()/hslH() in app.js.
const RYB_K = [[0, 0], [30, 60], [60, 120], [120, 180], [180, 210], [240, 240], [280, 300], [320, 330], [360, 360]];
const rybMap = (h, i, j) => { h = (h % 360 + 360) % 360; for (let k = 1; k < RYB_K.length; k++) { const a = RYB_K[k - 1][i], b = RYB_K[k][i]; if (h <= b) { const x = RYB_K[k - 1][j], y = RYB_K[k][j]; return x + (h - a) / (b - a) * (y - x) } } return h };
const rybH = h => rybMap(h, 0, 1), hslH = w => Math.round(rybMap(w, 1, 0));
function hueRing(c, R, w) {
  const seg = [];
  for (let a = 0; a < 360; a += 10) {
    const [x1, y1] = pol(c, R, a - 5.2), [x2, y2] = pol(c, R, a + 5.2), [x3, y3] = pol(c, R - w, a + 5.2), [x4, y4] = pol(c, R - w, a - 5.2);
    seg.push(`<path d="M${x1} ${y1}A${R} ${R} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${R - w} ${R - w} 0 0 0 ${x4} ${y4}Z" fill="hsl(${hslH(a)} 75% 52%)"/>`);
  }
  return seg.join('');
}
function ringSVG(angles, size = 150) {
  const c = size / 2, R = c - 12, seg = [hueRing(c, R, 14)];
  const dots = angles.map(a => { const [x, y] = pol(c, R - 7, a); return `<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" stroke="currentColor" stroke-width="2"/><circle cx="${x}" cy="${y}" r="8" fill="hsl(${hslH(a)} 75% 52%)" stroke="currentColor" stroke-width="3"/>` });
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-hidden="true">${seg.join('')}${dots.join('')}</svg>`;
}

function theoryPage(D, g) {
  const faq = faqOf(D, g);
  const cit = D.brands.find(b => b.slug === 'citadel');
  // Opaque Citadel paints on the wheel, leaving out Air (the same colours again, thinned) and any repeated names.
  const seen = new Set();
  const pool = cit.paints.filter(p => p.t === 'op' && !/\bair\b/i.test(D.GL[p.g]) && !seen.has(p.n) && seen.add(p.n)).map(p => { const x = hslOf(p.h); return { p, lab: p.lab, ...x, H: rybH(x.H) } }).filter(onWheel);
  // The opaque Citadel paint closest to a hue, preferring mid-tone, fairly saturated paints so the examples read clearly.
  const near = (h, used) => pool.filter(x => !used.has(x.p)).map(x => ({ x, k: hueD(x.H, h) * 1.5 + Math.abs(x.L - .42) * 60 + Math.max(0, .45 - x.S) * 80 }))
    .sort((a, b) => a.k - b.k)[0]?.x;
  const chips = (hs) => { const used = new Set(); return hs.map(h => near(h, used)).filter(Boolean).map(x => { used.add(x.p); return x }) };
  const chipList = xs => `<ul class="m">${xs.map(x => `<li><i class="sw" style="background:${x.p.h}"></i><span><a href="${x.p.url}">${esc(x.p.n)}</a><em>${esc(D.GL[x.p.g])} · hue ${Math.round(x.H)}°</em></span></li>`).join('')}</ul>`;

  // Worked example: Macragge Blue, with complements and neighbours picked by the wheel's rules from Citadel's opaque paints.
  const ex = pool.find(x => x.p.n === 'Macragge Blue') || pool[0];
  const th = (ex.H + 180) % 360, rest = pool.filter(x => x !== ex);
  const comp = rest.filter(x => hueD(x.H, th) <= 22).sort((a, b) => hueD(a.H, th) - hueD(b.H, th)).slice(0, 6);
  const ana = rest.filter(x => hueD(x.H, ex.H) <= 25).sort((a, b) => hueD(a.H, ex.H) - hueD(b.H, ex.H)).slice(0, 6);
  const srt = [...pool].sort((a, b) => a.L - b.L);
  srt.forEach((x, i) => x.rk = i / Math.max(1, srt.length - 1));
  const W = 340, c = W / 2, hit = new Map([[ex, 'ex'], ...comp.map(x => [x, 'co']), ...ana.map(x => [x, 'an'])]);
  const dots = [...pool].sort((a, b) => (hit.has(a) ? 1 : 0) - (hit.has(b) ? 1 : 0)).map(x => {
    const [px, py] = pol(c, 34 + (.55 * x.rk + .45 * Math.min(1, Math.max(0, (x.L - .1) / .85))) * 112, x.H), k = hit.get(x);
    return `<circle cx="${px}" cy="${py}" r="${k ? 8 : 5}" fill="${x.p.h}" stroke="currentColor" stroke-width="${k === 'ex' ? 4 : k ? 2.5 : 1}"${k ? '' : ' opacity=".55"'}><title>${esc(x.p.n)}</title></circle>`;
  });
  const [ax, ay] = pol(c, 158, ex.H), [bx, by] = pol(c, 158, th);
  const wheel = `<svg class="wheel" viewBox="0 0 ${W} ${W}" role="img" aria-label="Citadel's opaque paints on a colour wheel, with Macragge Blue, its complements and its neighbours outlined">
${hueRing(c, 168, 6)}<circle cx="${c}" cy="${c}" r="24" fill="none" stroke="currentColor" stroke-width="1" opacity=".4"/>
<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 5"/>${dots.join('')}</svg>`;

  const schemes = [
    ['Complementary', [ex.H, th], 'Two hues opposite each other. The strongest contrast you can get from colour alone: blue armour with orange or brass trim, a green cloak with a red gem. Use one as the main colour and the other in small amounts so it draws the eye.'],
    ['Analogous', [ex.H - 30, ex.H, ex.H + 30], 'Neighbouring hues. Calm and natural, and the easiest way to make a model look unified. Neighbours are also good for shading and highlighting: shift a little along the wheel as you go darker or lighter.'],
    ['Split complementary', [ex.H, th - 30, th + 30], 'One hue plus the two on either side of its complement. Almost as lively as a complementary scheme but easier to balance, a good default for a squad or a character.'],
    ['Triadic', [ex.H, ex.H + 120, ex.H + 240], 'Three hues evenly spaced. Bright and busy, so let one colour lead, use the second for large details and the third only for spot colour.'],
  ].map(([n, hs, t]) => { hs = hs.map(h => (h + 360) % 360); return `<div class="sch"><h3>${n}</h3>${ringSVG(hs)}<p>${t}</p><p class="s">Citadel paints at these hues:</p>${chipList(chips(hs))}</div>` });

  const path = '/guides/' + g.slug, title = g.title;
  const desc = 'Colour theory for miniature painters: hue, value and saturation, the colour wheel, complementary, analogous, split complementary and triadic schemes, warm and cool, and how The Painters Desk colour wheel places paints and picks complements and matches.';
  const body = `<h1>Colour theory for miniature painters</h1>
<div class="prose"><p>Colour theory is a handful of ideas about how colours relate to each other: which ones contrast, which ones sit together quietly, and how to make a model read clearly from across the table. This guide covers the basics, then explains how <a href="/">the colour wheel on The Painters Desk</a> puts those ideas to work on real paints, and where it bends the textbook rules.</p></div>

<section class="panel prose"><h2>Hue, value and saturation</h2>
<p>Every colour can be described three ways. <b>Hue</b> is the colour family: red, orange, blue and so on, the thing that goes around a colour wheel. <b>Value</b> (or lightness) is how light or dark it is. <b>Saturation</b> (or chroma) is how intense it is, from a vivid pure colour down to a dull grey.</p>
<p>Of the three, value matters most on a miniature. A model is small and usually seen from arm's length, so it is the contrast between light and dark that shows its shape. Squint at a model, or take a black and white photo of it. If the parts blur into one grey, they need more value contrast, whatever their hues. Saturation comes next: keep the strongest colour for the thing you want people to look at, and let the rest be a little duller.</p>
<div class="chip tall" title="The same hue at different values">${[15, 30, 45, 60, 75, 88].map(L => `<i style="background:${labHex(lab3(L, 40, 270))}"></i>`).join('')}</div>
<div class="chip tall" title="The same hue at different saturations">${[0, 10, 20, 32, 46, 60].map(C => `<i style="background:${labHex(lab3(50, C, 40))}"></i>`).join('')}</div>
<p class="s">Top: one hue, dark to light (value). Bottom: one hue, grey to intense (saturation).</p></section>

<section class="panel prose"><h2>The colour wheel</h2>
<p>A colour wheel arranges hues in a circle, so every colour sits between its neighbours and opposite its <b>complement</b>. Painters traditionally learn a red, yellow and blue wheel (RYB), where red sits opposite green, yellow opposite purple and blue opposite orange. Screens use a red, green and blue wheel of light (RGB), which spaces the hues differently. There, red sits opposite a blue-green, and yellow opposite a deep blue. The Painters Desk wheel uses the painter's RYB wheel by default. The <b>Wheel</b> menu above it can switch to a <b>Traditional</b> (screen hue) wheel or an <b>OKLab</b> wheel, which spaces hues by how different they look to the eye, so complements and schemes land on visually balanced colours (on it, yellow sits opposite blue-violet and blue opposite orange).</p>
<p>Neither is "correct". Both are models, and real paints are made from pigments that don't follow either one exactly. Mixing two complements together dulls them toward a brown or grey, which is why a thin glaze of the complement is a classic way to knock back a colour that is too bright, and why you get mud when complements mix by accident on a wet model.</p>
<p><b>Warm and cool.</b> Reds, oranges and yellows feel warm and seem to come forward; blues, greens and violets feel cool and seem to sit back. Many painters shift the hue as well as the value along a ramp: cooler or more purple in the shadows, warmer or more yellow in the highlights. It makes a ramp look lit, rather than just darker and lighter.</p></section>

<section class="panel"><h2>Colour schemes</h2>
<p class="prose">These are the classic ways to pick colours for a model or an army, with the Citadel paints nearest each hue as an example. The angles here are the same hue angles the colour wheel uses.</p>
<div class="schs">${schemes.join('')}</div>
<p class="prose">Two more worth knowing: a <b>monochrome</b> scheme uses one hue at many values (it suits a single-colour army that still reads well), and a <b>neutral plus accent</b> scheme puts one strong colour against blacks, greys, browns and metals, which is how most grimdark armies are painted. For bigger projects there are also four-colour schemes: a <b>rectangle</b> (two complementary pairs 60° apart) and a <b>square</b> (four hues evenly spaced), which suit a whole warband or diorama better than one figure.</p>
<p class="prose">On the colour wheel, the <b>Scheme</b> button shows any of these for the paint you tap. It marks a hue band for each colour and suggests a paint for each role, with a rough 60/30/10 split in the centre disc. The <a href="/guides/choosing-a-colour-scheme">choosing a colour scheme</a> guide goes through picking one step by step.</p></section>

<section class="panel"><h2>How The Painters Desk uses the colour wheel</h2>
<div class="hero">${wheel}<div class="prose" style="flex:1;min-width:260px">
<p>This is a small version of the site's wheel showing only Citadel's opaque paints, without the push-apart, so some dots overlap. <b>${esc(ex.p.n)}</b> has the thick outline; its complements (across the dashed line) and its neighbours have thinner outlines.</p>
<p><b>Around the wheel: the paint's own hue.</b> Each paint sits at the hue of its swatch colour on a painter's RYB wheel, with red at the top and the hues running clockwise through orange, yellow, green, blue and purple. The swatch's screen hue is stretched round the reds, oranges and yellows and squeezed through the greens and blues, so red sits opposite green, yellow opposite purple and blue opposite orange, as painters expect. Pick Traditional or OKLab in the Wheel menu and the paints, complements, neighbours and schemes all move to that wheel instead.</p>
<p><b>Centre to rim: lightness.</b> Dark paints sit near the centre and light ones near the rim. The distance mixes each paint's lightness with its rank among the paints you're showing, so a crowd of mid tones still spreads out.</p>
<p><b>Push-apart.</b> Hundreds of paints share some hues, so the dots are nudged apart until none overlap and then pulled gently back toward their true spot. A dot can end up a few degrees from its exact hue, but complements and neighbours are always worked out from the exact hues.</p>
<p><b>Neutrals.</b> Paints with very little saturation, and near-blacks and near-whites, have no meaningful hue, so they go in the Neutrals, greys &amp; whites list under the wheel instead.</p>
</div></div>
<div class="prose">
<p><b>Complements and neighbours.</b> Tap a paint and the wheel picks up to six <b>complements</b>. These are the paints, from the ones you're showing, whose hue is within 22° of the exact opposite, closest first. It also picks up to six <b>neighbours</b> (analogous colours) within 25° of the paint's own hue. Both are chosen mainly by hue (muted paints also get muted partners, and paints of the same kind come first), so they can be lighter or darker than your paint: pick the value you need for the job, dark ones for shading and light ones for highlights. With ${esc(ex.p.n)} and all of Citadel's opaque paints, that gives:</p>
<div class="grid"><div><h3>Complements</h3>${comp.length ? chipList(comp) : '<p class="s">None within 22°.</p>'}</div><div><h3>Neighbours</h3>${ana.length ? chipList(ana) : '<p class="s">None within 25°.</p>'}</div></div>
<p><b>The centre disc.</b> The disc in the middle of the wheel blends from the complements, through your paint, out to its neighbours. Each side runs from dark to light and the two sides meet where their shades match, so you can see how the colours would grade into each other on a model.</p>
<p><b>Ramps and Blends.</b> Ramps mode turns colour theory into steps: for <a href="/guides/best-paints-for-nmm">non-metallic metal</a>, <a href="/guides/best-paints-for-osl">object source lighting</a>, <a href="/guides/best-paints-for-gems">gems</a>, <a href="/guides/best-paints-for-skin-tones">skin</a>, <a href="/guides/zenithal-highlighting">zenithal</a> and <a href="/guides/edge-highlighting">edge highlights</a>, <a href="/guides/glazing">glazes</a>, <a href="/guides/drybrushing">drybrushing</a> and underpainting it sets a target colour for each step (shifting hue and saturation as well as lightness, as described above), finds the nearest opaque paint for each one and previews the ramp on an object such as a sword, face or gem. Blends mode starts from two paints you tap and fills the steps between them. Each technique has its own step-by-step guide with example ramps.</p>
<p><b>More colour tools.</b> Next to the Scheme button, the 🎡 <b>Theory wheel</b> is a classic 12-slice wheel with shade, pure and tint rings: pick a scheme, spin the dial, and each mark lists the closest paints from your collection or from every brand. 🎲 <b>Challenge</b> deals a random palette from your paints that still follows a colour harmony, and <b>From a photo</b> picks the main colours out of any picture. When you tap a paint you don't own, <b>Mix it from your paints</b> suggests two- and three-paint mixes from your collection (see <a href="/guides/mixing-miniature-paints">mixing your own colours</a>), and Warpaints Fanatic paints show which of Army Painter's Flexible Triads they belong to, with the step from dark to light.</p>
<p><b>Matches between brands.</b> When you tap a paint, its matches in other brands (≈) are the nearest swatch colours, measured as ΔE2000 (CIEDE2000): the colour difference formula built to match how different two colours look to the eye, more evenly than the plain CIELAB distance (ΔE76), which overstates gaps between strong blues, greens and yellows. ${CLOSE_TXT[0].toUpperCase() + CLOSE_TXT.slice(1)}. Unlike complements, matches use lightness and saturation as well as hue. A match that is only close in lightness and strength is marked <b>different hue</b>. To put any two paints side by side, tap <b>⇄ Compare</b> in a paint's pop-up and type the other one. You get both swatches, how close they are and whether the second is lighter, darker, warmer or more muted.</p>
<p><b>Swatches are estimates.</b> Every swatch is an estimate taken from manufacturer charts, swatch photos and comparison charts, and every screen shows colour a little differently. Finish (matt, satin, metallic), coverage and how a paint dries change how it looks too. Use the wheel to narrow down your choices, then check the real paints before you commit to a whole army.</p>
<p><a class="btn" href="/">Try it on the colour wheel</a></p>
</div></section>
${faqHTML(faq)}
${guideLinks(g)}`;
  const ld = webPage(path, title, desc, 'Article', {
    headline: title, image: OG_IMAGE, datePublished: THEORY_DATE, dateModified: THEORY_MOD,
    author: { '@id': SITE + '/#org' }, publisher: { '@id': SITE + '/#org' }, mainEntityOfPage: SITE + path,
  });
  return page({ title, desc, path, body, og: 'article', crumbs: [['Guides', '/guides'], [title, path]], ld: [ld, ...faqLD(path, faq)] });
}

/* ---------- brush guides: the words are in brush-guides.js ---------- */

const BRUSH_DATE = '2026-10-26';
const brushLD = (path, title, desc) => article(path, title, desc, BRUSH_DATE);
const row = cells => `<tr>${cells.map((c, i) => i ? `<td>${c}</td>` : `<td><b>${c}</b></td>`).join('')}</tr>`;
const table = (head, rows) => `<div class="tw"><table class="cv"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row).join('')}</tbody></table></div>`;

// A round brush lying on its side, hair to the left, with the parts labelled.
function brushSVG() {
  const lab = (x, t, up) => `<line x1="${x}" y1="${up ? 52 : 88}" x2="${x}" y2="${up ? 26 : 112}" stroke="currentColor" stroke-width="1.5"/><text x="${x}" y="${up ? 18 : 128}" text-anchor="middle" font-size="13" fill="currentColor">${t}</text>`;
  return `<svg class="pic" viewBox="0 0 340 140" role="img" aria-label="A round brush with its tip, belly, heel, ferrule and handle labelled">
<path d="M12 70 C40 66 70 52 104 52 L118 54 L118 86 L104 88 C70 88 40 74 12 70 Z" fill="#b5652a" stroke="currentColor" stroke-width="2.5"/>
<rect x="118" y="54" width="62" height="32" rx="3" fill="#c9ccd1" stroke="currentColor" stroke-width="2.5"/><path d="M172 54v32" stroke="currentColor" stroke-width="1.5"/>
<path d="M180 58 L330 64 Q336 70 330 76 L180 82 Z" fill="#7a1f2b" stroke="currentColor" stroke-width="2.5"/>
${lab(22, 'Tip', 1)}${lab(72, 'Belly', 0)}${lab(110, 'Heel', 1)}${lab(150, 'Ferrule', 0)}${lab(260, 'Handle', 1)}</svg>`;
}

function brushTypesPage(D, g) {
  const faq = faqOf(D, g);
  const path = '/guides/' + g.slug, title = g.title;
  const desc = 'Brush types for miniature painting: the parts of a brush, kolinsky sable vs synthetic hair, round, detail, flat, drybrush and wash shapes, what brush sizes mean, which brush to use for each job, and how to care for your brushes.';
  const job = ([j, b, w, l]) => [l ? `<a href="${l}">${j}</a>` : j, b, w];
  const body = `<h1>${esc(title)}</h1>
<div class="prose"><p>You can paint a whole army with two or three brushes, as long as they are the right ones. This guide explains what a brush is made of, the different hairs and shapes, what the sizes mean, and which brush to reach for at each stage of a model. If you just want names, see <a href="/guides/best-brushes-for-miniature-painting">the best brushes for miniature painting</a>.</p></div>

<section class="panel"><h2>The parts of a brush</h2>
<div class="hero"><figure>${brushSVG()}</figure><div class="prose" style="flex:1;min-width:260px"><dl>${ANATOMY.map(([n, t]) => `<dt><b>${n}</b></dt><dd>${t}</dd>`).join('')}</dl></div></div>
<div class="prose"><p style="margin-top:12px">For miniatures, <b>the point is everything</b>. A brush with a fine, single point can paint a hairline and a whole cloak, depending on how much of the hair you press down. A brush that splits into two points or curls at the tip can't do either well, whatever its size.</p></div></section>

<section class="panel"><h2>Hair: sable, synthetic or a blend</h2>
${table(['Hair', 'What it is like', 'Best for'], HAIR)}
<div class="prose"><p style="margin-top:12px">Most painters end up with both, one or two good kolinsky rounds for layering and detail, and a handful of cheap synthetics for everything that is hard on a brush. If you would rather not use animal hair, a good synthetic blend round is a perfectly good main brush; replace it more often.</p></div></section>

<section class="panel"><h2>Shapes</h2>
${table(['Shape', 'Looks like', 'Use it for'], SHAPES)}</section>

<section class="panel prose"><h2>What the sizes mean</h2>
<p>Round brushes are numbered from very small (000, also written 3/0, and smaller still) through 0, 1 and 2 up to large sizes like 8 or 12. There is <b>no shared standard</b>. A size 1 from one maker can be noticeably bigger or smaller than another's, and the length of the hair matters as much as the width. Some makers publish the real size; Rosemary &amp; Co, for example, give their Series 33 size 1 as 1.7 mm across and 11.8 mm long.</p>
<p>For 28 to 32 mm models, a <b>size 1 or 2 round</b> with a sharp point does most of the work, including much of the detail. Smaller brushes hold less paint, so the tip dries out before you finish a line; that is why experienced painters often do eyes with a size 1 rather than a 000. Bigger models, busts and vehicles want bigger brushes.</p></section>

<section class="panel"><h2>Which brush for which job</h2>
${table(['Job', 'Brush', 'Why'], JOBS.map(job))}
<p class="s" style="margin-top:8px">Linked jobs have their own step-by-step guide, with the best paints for each step.</p></section>

<section class="panel prose"><h2>Looking after your brushes</h2><ul>${CARE.map(x => `<li>${x}</li>`).join('')}</ul></section>

<section class="panel prose"><h2>Common mistakes</h2><ul>${MISTAKES.map(x => `<li>${x}</li>`).join('')}</ul></section>
${faqHTML(faq)}
${guideLinks(g)}`;
  return page({ title, desc, path, body, og: 'article', crumbs: [['Guides', '/guides'], [title, path]], ld: [brushLD(path, title, desc), ...faqLD(path, faq)] });
}

function bestBrushesPage(D, g) {
  const faq = faqOf(D, g);
  const path = '/guides/' + g.slug, title = g.title;
  const desc = 'The best brushes for miniature painting, by job: everyday synthetics, kolinsky sable rounds such as Winsor & Newton Series 7, Raphaël 8404, Rosemary & Co Series 33 and Artis Opus Series S, detail brushes, drybrushes and wash brushes.';
  const sec = x => `<section class="panel" id="${slug(x.h)}"><h2>${x.h}</h2><p class="s">${x.s}</p>
<ul class="m u">${x.rows.map(([n, h, t, l, src]) => `<li><b>${n}</b><em>${h} · ${l}</em>${t}${src ? ` <a href="${src}" rel="nofollow noopener" target="_blank">Source</a>` : ''}</li>`).join('')}</ul></section>`;
  const body = `<h1>${esc(title)}</h1>
<div class="prose"><p>There is no single best brush. There is a best brush for each job, and a good kit is a mix of cheap and expensive. Below are well-known brushes that miniature painters use, grouped by job. For what the hair types and shapes mean, see <a href="/guides/miniature-paint-brushes">brush types for miniature painting</a>.</p>
<p><b>How we picked.</b> We only list brushes whose hair, sizes or purpose we could check on the maker's page or a stockist's listing, linked as the source. Price levels compare the brushes with each other; we don't give prices, because they change and differ by country. The Painters Desk doesn't sell brushes and earns nothing from these links. Brush names are trademarks of their makers.</p>
<p>Want to know what other painters think of a brush? <a href="/gear">Brushes and gear</a> has star ratings and reviews from painters on this site.</p></div>

<section class="panel prose"><h2>A good first kit</h2><ol>
<li><b>One kolinsky or good synthetic-blend round, size 1 or 2,</b> for layering, highlights and detail. Look after it.</li>
<li><b>Two or three cheap synthetic rounds,</b> small to large, for basecoats, washes, contrast paints and metallics.</li>
<li><b>A drybrush.</b></li>
<li><b>An old brush</b> for glue, varnish and texture.</li></ol>
<p>Add a second good round, a bigger one for large models, or a detail brush, when you find yourself missing it.</p></section>
${PICKS.map(sec).join('\n')}
<section class="panel prose"><h2>Before you buy</h2><ul>
<li>Sizes aren't standard between makers, so compare the hair length and width where the maker lists them, not just the number.</li>
<li>Even good brushes vary. If a new kolinsky won't come to a point when wet, most shops will swap it.</li>
<li>A good brush lasts far longer with care: see <a href="/guides/miniature-paint-brushes">looking after your brushes</a>.</li></ul></section>
${faqHTML(faq)}
${guideLinks(g)}`;
  return page({ title, desc, path, body, og: 'article', crumbs: [['Guides', '/guides'], [title, path]], ld: [brushLD(path, title, desc), ...faqLD(path, faq)] });
}

/* ---------- painting basics guides: the words are in craft-guides.js ---------- */

// [[brand/paint-slug]] in the guide text becomes a link to that paint with its swatch. An unknown paint fails the build check.
function paintRef(D, k) {
  const p = bySlugPath(D, k);
  if (!p) throw new Error('Unknown paint in guide text: ' + k);
  return `<a class="pr" href="${p.url}"><i class="sw" style="background:${p.h}"></i>${esc(p.n)}</a>`;
}
const refs = (D, t) => t.replace(/\[\[([^\]]+)\]\]/g, (_, k) => paintRef(D, k));
const CRAFT_POOL = { op: [p => p.ramp, 40], con: [p => p.t === 'con', 10], met: [p => p.t === 'met', 6], wash: [p => p.t === 'wash', 8] };

// The nearest paint in each brand for each target colour, as a table (brands down, targets across). Opaque picks use the
// same lightness-weighted fit as the ramps, without repeats; contrast, metallic and wash picks only look at paints of that type.
// A target can be a hex or a paint ('citadel/macragge-blue'), which uses that paint's swatch, so the box paint is the target.
// data-pool/-t/-r on a guide's picks table or ramp grid: what MINE_JS ("Use my paints") sends to /api/collection/fit.
const mineAttrs = (pool, hexes, names, w) => ` data-pool="${pool}" data-t="${hexes.join(',')}" data-r="${esc(names.join('|'))}"${w && w.some(Boolean) ? ` data-w="${w.map(x => x || '').join(',')}"` : ''}`;
function picksTable(D, { steps, pool = 'op' }) {
  const [ok, min] = CRAFT_POOL[pool], grade = closeness;
  const paintOf = h => { if (h[0] === '#') return null; const p = bySlugPath(D, h); if (!p) throw new Error('Unknown paint in guide picks: ' + h); return p };
  const T = steps.map(([r, h0, rx]) => { const own = paintOf(h0), h = own ? own.h : h0; return { r, t: hexLab(h), h, rx, own } });
  // A step whose target is a paint takes that paint in its own brand's row (so the row shows the recipe's paint, not a
  // same-colour twin from another range). A step with a name pattern (a black base should be a paint called black) takes
  // the nearest such paint when one is within ΔE 11. Both happen before the other steps are fitted.
  const fitNamed = pool => {
    const pre = T.map(x => x.own && pool.includes(x.own) ? { ...x, p: x.own, d: 0 } : x.rx ? pool.filter(q => x.rx.test(q.n)).map(q => ({ ...x, p: q, d: dE({ lab: x.t }, q) })).sort((a, b) => a.d - b.d)[0] : null).map(m => m && m.d < 11 ? m : null);
    const rest = fit(T.filter((x, i) => !pre[i]), pool.filter(q => !pre.some(m => m && m.p === q)));
    return T.map((x, i) => pre[i] || rest.shift());
  };
  const rows = D.brands.map(br => ({ br, pool: br.paints.filter(ok) })).filter(x => x.pool.length >= min).sort((a, b) => popRank(a.br) - popRank(b.br))
    .map(x => [`<a href="/paints/${x.br.slug}">${esc(short(x.br))}</a>`, ...fitNamed(x.pool).map(s => !s.p ? '–' : s.d > 20 ? `<em>No close match</em>` :
      `<a class="pr" href="${s.p.url}"><i class="sw" style="background:${s.p.h}"></i>${esc(s.p.n)}</a><em>${esc(D.GL[s.p.g])} · ΔE ${s.d.toFixed(0)}, ${grade(s.d)}</em>`)]);
  return `<div class="tw"><table class="cv pk"${mineAttrs(pool, T.map(x => x.h), T.map(x => x.r))}><thead><tr><th>Brand</th>${T.map(x => `<th><i class="sw" style="background:${x.h}"></i>${esc(x.r)}</th>`).join('')}</tr></thead><tbody>${rows.map(row).join('')}</tbody></table></div>
<p class="s" style="margin-top:8px">Target colours along the top; under each, the closest paint in that brand by swatch colour (ΔE under 4 is very close, under 7 close, under 11 fair). Swatch colours are estimates, so check against the real pots.</p>`;
}

// Ranges of one kind (airbrush or contrast-style) with how many paints each has on the site.
function rangesTable(D, kind) {
  const rows = [];
  D.brands.slice().sort((a, b) => popRank(a) - popRank(b)).forEach(br => br.groups.forEach(g => {
    const ps = br.paints.filter(p => p.g === g), n = kind === 'air' ? (/\bAir\b/.test(D.GL[g]) ? ps.length : 0) : ps.filter(p => p.t === 'con').length;
    if (n >= 10) rows.push([`<a href="/paints/${br.slug}">${esc(short(br))}</a>`, esc(D.GL[g]), String(n)]);
  }));
  return table(['Brand', 'Range', kind === 'air' ? 'Paints on the site' : 'Colours on the site'], rows);
}

// Ranges with at least 3 paints of one type (wash, con, ink, met, fx...), most first, capped at 14 rows.
function typeRanges(D, t) {
  const rows = [];
  D.brands.forEach(br => br.groups.forEach(g => { const n = br.paints.filter(p => p.g === g && p.t === t).length; if (n >= 3) rows.push([n, br, g]) }));
  rows.sort((a, b) => b[0] - a[0] || popRank(a[1]) - popRank(b[1]));
  return table(['Brand', 'Range', 'Paints of this type'], rows.slice(0, 14).map(([n, br, g]) => [`<a href="/paints/${br.slug}">${esc(short(br))}</a>`, esc(D.GL[g]), String(n)]));
}
// The overview table of paint types, with how many paints of each type are on the site.
function typeTable(D, rows) {
  const c = {}; D.P.forEach(p => { if (p.url) c[p.t] = (c[p.t] || 0) + 1 });
  return table(['Type', 'What it is', 'On the site'], rows.map(([t, n, a, w]) => [`<a href="#${a}">${esc(n)}</a>`, w, (c[t] || 0).toLocaleString('en-GB')]));
}

function craftBlock(D, b) {
  const t = x => refs(D, x);
  if (typeof b === 'string') return `<p>${t(b)}</p>`;
  if (b.h3) return `<h3>${t(b.h3)}</h3>`;
  if (b.ul) return `<ul>${b.ul.map(x => `<li>${t(x)}</li>`).join('')}</ul>`;
  if (b.ol) return `<ol>${b.ol.map(x => `<li>${t(x)}</li>`).join('')}</ol>`;
  if (b.table) return table(b.table[0], b.table[1].map(r => r.map(t)));
  if (b.picks) return picksTable(D, b.picks);
  if (b.ranges) return rangesTable(D, b.ranges);
  if (b.types) return typeRanges(D, b.types);
  if (b.typeTable) return typeTable(D, b.typeTable);
  if (b.paints) return `<ul class="m sr">${b.paints.map(k => { const p = bySlugPath(D, k); if (!p) throw new Error('Unknown paint in guide: ' + k);
    return `<li><i class="sw" style="background:${p.h}"></i><span><a href="${p.url}">${esc(p.n)}</a><em>${esc(short(D.brands[p.b]))} · ${esc(D.GL[p.g])}</em></span></li>` }).join('')}</ul>`;
  throw new Error('Unknown guide block');
}

// Paints with their own page: every paint except the list-only basing textures (the count the rest of the site shows).
const paintCount = D => D.paintCount || (D.paintCount = D.P.filter(p => p.url).length);
// Questions panel + FAQPage data for a guide. faq is a list of [question, answer] in plain text, hand-written per guide.
// {paints} and {brands} (and a page's own tokens in x) are filled with live counts, so the numbers never go stale.
function faqOf(D, g, x = {}) {
  if (!g.faq) return null;
  const v = { paints: paintCount(D).toLocaleString('en'), brands: String(D.brands.length), ...x };
  return g.faq.map(qa => qa.map(t => t.replace(/\{(\w+)\}/g, (m, k) => { if (!(k in v)) throw new Error(`Unknown count ${m} in the questions of ${g.slug}`); return v[k] })));
}
const faqToc = f => f ? '<li><a href="#questions">Questions</a></li>' : '';
const faqHTML = f => f ? `<section class="panel prose faq" id="questions"><h2>Questions</h2>${f.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}</section>` : '';
const faqLD = (path, f) => f ? [{ '@type': 'FAQPage', '@id': SITE + path + '#questions', mainEntity: f.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] : [];

function craftPage(D, g) {
  const path = '/guides/' + g.slug, title = g.title, desc = g.desc, faq = faqOf(D, g);
  const secs = g.sections.map(x => `<section class="panel prose" id="${slug(x.h)}"><h2>${esc(x.h)}</h2>${x.body.map(b => craftBlock(D, b)).join('\n')}</section>`).join('\n');
  const body = `<h1>${esc(title)}</h1>
<div class="prose">${g.intro.map(p => `<p>${refs(D, p)}</p>`).join('')}</div>
<section class="panel prose"><h2>On this page</h2><ul class="toc">${g.sections.map(x => `<li><a href="#${slug(x.h)}">${esc(x.h)}</a></li>`).join('')}${faqToc(faq)}</ul></section>
${secs}
${faqHTML(faq)}
${guideLinks(g)}`;
  const ld = [article(path, title, desc, g.date || CRAFT_DATE, g.mod || g.date || CRAFT_DATE), ...faqLD(path, faq)];
  return page({ title, desc, path, body, og: 'article', crumbs: [['Guides', '/guides'], [title, path]], ld });
}

// Exported for tools/check_seo.mjs: builds every guide page and the brand guides, returns how many guides there are.
export function renderGuides(D) {
  GUIDES.forEach(g => {
    const html = guideHTML(D, g);
    if (!html.includes('<table') && !html.includes('class="ramp"') && !html.includes('class="wheel"') && !html.includes('class="m u"')) throw new Error('Empty guide: ' + g.slug);
    if (g.conv && g.conv.some(s => !brandBy(D, s))) throw new Error('Unknown brand in ' + g.slug);
  });
  D.brands.forEach(b => brandPage(D, b));
  return GUIDES.length;
}

// The guides in the order the /guides list shows them: colour theory, painting basics, brushes (the tools before the
// techniques that use them), techniques from easiest to hardest, more techniques and materials, colours, schemes and your
// collection, then conversion charts (from Citadel, then to Citadel).
// Inspiration palettes live in the Palettes tab of Tutorials & Community, so they are not listed with the guides.
const guideOrder = () => [...GUIDES.filter(g => g.learn), ...GUIDES.filter(g => g.basic).sort((a, b) => a.basic - b.basic),
  ...GUIDES.filter(g => g.brush).sort((a, b) => a.brush - b.brush), ...GUIDES.filter(g => g.q).sort((a, b) => a.level - b.level),
  ...GUIDES.filter(g => g.more).sort((a, b) => a.more - b.more), ...GUIDES.filter(g => g.col).sort((a, b) => a.col - b.col),
  ...GUIDES.filter(g => g.army).sort((a, b) => ARMY_FAC.findIndex(f => f[0] === a.fac) - ARMY_FAC.findIndex(f => f[0] === b.fac) || a.army - b.army), ...GUIDES.filter(g => g.all), ...GUIDES.filter(g => g.conv)];

function guideLinks(cur) {
  const li = g => `<li><a href="/guides/${g.slug}">${esc(g.label)}</a></li>`;
  return `<section class="panel"><h2>More guides</h2><ul class="m list">${guideOrder().filter(g => g !== cur).map(li).join('')}</ul></section>`;
}

function guidesPage(D) {
  const n = paintCount(D).toLocaleString('en'), faq = faqOf(D, { slug: 'guides', faq: HUB_FAQ });
  const title = 'Miniature painting guides and paint conversion charts';
  const desc = 'Colour theory for miniature painters, how to thin paints, prime, varnish, layer, airbrush, use contrast paints, paint black and white, red and yellow, base and weather models, brush types and the best brushes for miniatures, step-by-step guides to drybrushing, edge highlighting, zenithal highlights, glazing, skin, gems, OSL and NMM with the best paints for each, wet blending, metallics, bone, leather, wood and cloth, Gundam Assemble mecha, choosing a colour scheme, first paints to buy, replacing a discontinued paint, mixing colours, military colours, colour schemes for Space Marine chapters, Orks, xenos and Chaos legions, and conversion charts between Citadel, Vallejo, Army Painter, Pro Acryl, AK, Two Thin Coats, Scale75 and Tamiya, plus a Tone Pro chart, built from ' + n + ' paints. Swatch colours are estimates.';
  const card = g => `<li><a href="/guides/${g.slug}"><b>${esc(g.label)}</b></a>${g.q ? `<span class="chip">${RAMPS[g.q](guideBase(D, g).lab).map(x => `<i style="background:${labHex(x.t)}"></i>`).join('')}</span>` : ''}<em>${esc(g.blurb)}</em></li>`;
  const charts = (k, h) => `<div><h3>${h}</h3><ul class="m">${GUIDES.filter(g => g.conv && g.conv[k] === 'citadel').map(g => `<li><a href="/guides/${g.slug}">${esc(g.label)}</a></li>`).join('')}</ul></div>`;
  const body = `<h1>Paint guides</h1>
<p class="prose">Guides to colour, painting basics, brushes, techniques and materials, colour schemes and your collection, army colour schemes, and conversion charts between brands, built from the ${n} paints on The Painters Desk. Every match here uses the same swatch estimates as the colour wheel, so treat matches as close, never exact.</p>
<section class="panel"><h2>Start here</h2><ul class="m gl">${GUIDES.filter(g => g.learn).map(card).join('')}</ul></section>
<section class="panel"><h2>Painting basics</h2><p class="s">The groundwork every model needs: what each paint type is, thinning, priming and varnishing, layering, airbrushing, contrast paints, black and white, red and yellow, bases and weathering.</p><ul class="m gl">${guideOrder().filter(g => g.basic).map(card).join('')}</ul></section>
<section class="panel"><h2>Brushes</h2><p class="s">What to paint with: brush types, and the brushes worth buying for each job.</p><ul class="m gl">${guideOrder().filter(g => g.brush).map(card).join('')}</ul></section>
<section class="panel"><h2>Painting techniques</h2><p class="s">Easiest first. Each guide goes step by step, explains the colour behind the ramp and lists the best paints in every brand.</p><ul class="m gl">${guideOrder().filter(g => g.q).map(card).join('')}</ul></section>
<section class="panel"><h2>More techniques and materials</h2><p class="s">Wet blending, metallic paints, how to paint bone, leather, wood and cloth, and Gundam Assemble mecha, with the closest paints in every brand.</p><ul class="m gl">${guideOrder().filter(g => g.more).map(card).join('')}</ul></section>
<section class="panel"><h2>Colours, schemes and your collection</h2><p class="s">Choosing a colour scheme, the first paints to buy, replacing a paint you can't get, mixing your own colours, and military colour standards.</p><ul class="m gl">${guideOrder().filter(g => g.col).map(card).join('')}</ul></section>
<section class="panel"><h2>Army colour schemes</h2><p class="s">The colour theory behind well-known armies, with the box (studio) scheme step by step and the closest paints in every brand. Unofficial fan guides.</p>${ARMY_FAC.map(([f, h]) => `<h3>${esc(h)}</h3><ul class="m gl">${guideOrder().filter(g => g.army && g.fac === f).map(card).join('')}</ul>`).join('')}</section>
<section class="panel"><h2>Conversion charts</h2><p class="s">Every paint in one brand with its closest match in another.</p><p><a class="btn" href="/guides/${ALL_SLUG}">One chart for every brand</a> Pick any brand and see its closest match in all the others, or download it as a spreadsheet.</p><div class="grid">${charts(0, 'From Citadel')}${charts(1, 'To Citadel')}<div><h3>Other charts</h3><ul class="m">${GUIDES.filter(g => g.conv && !g.conv.slice(0, 2).includes('citadel')).map(g => `<li><a href="/guides/${g.slug}">${esc(g.label)}</a></li>`).join('')}</ul></div></div></section>
<p>Looking for one paint? <a href="/paints">Browse every brand</a>.${PALS.length ? ` Looking for a colour scheme? <a href="/#/recipes/palette">Browse the ${PALS.length} inspiration palettes</a> in Tutorials &amp; Community.` : ''}</p>
${faqHTML(faq)}`;
  return page({ title, desc, path: '/guides', body, crumbs: [['Guides', '/guides']], ld: [webPage('/guides', title, desc, 'CollectionPage'), ...faqLD('/guides', faq)] });
}

// Questions on the /guides page itself.
const HUB_FAQ = [
  ["Are the guides free?", "Yes. Every guide and conversion chart is free to read, with no account needed."],
  ["Where do the paint picks in the guides come from?", "From the {paints} paints across {brands} brands on The Painters Desk, picked by swatch colour. Swatch colours are estimates, so test before you commit."],
  ["Which guide should I read first?", "Colour theory and paint types explained, then thinning paints. After that, pick a technique: drybrushing and edge highlighting are the easiest."],
  ["Can I check a guide's colours against the paints I own?", "Yes. Each army colour scheme guide links to Plan for a project, which shows the paint you own, a close one, a mix or what to buy for every colour, and What can I paint? on My collection lists the army schemes and palettes your paints already cover."],
];

/* ---------- /about: who makes the site and how the colours and matches are worked out ---------- */

// The privacy policy and site rules. Their words live in privacy.html and terms.html (kept as plain pages so they
// still read without the Worker); here they get the site's look, top nav and footer like every other page.
async function legalSource(env, url, p) {
  const r = await env.ASSETS.fetch(new Request(new URL(p, url.origin)));
  return r.ok ? r.text() : '';
}
function legalPage(src, path) {
  const title = ((src.match(/<title>([^<]*)<\/title>/) || [])[1] || 'The Painters Desk').replace(/&middot;|·/g, '·');
  const a = src.indexOf('<h1>'), b = src.lastIndexOf('</div></body>');
  let inner = a >= 0 && b > a ? src.slice(a, b) : '<h1>Not available</h1><p>This page could not be loaded. Please try again.</p>';
  const h1 = (inner.match(/<h1>[\s\S]*?<\/h1>/) || [''])[0];
  inner = inner.slice(h1.length);
  const first = (inner.match(/<p>([\s\S]*?)<\/p>/) || [, ''])[1].replace(/<[^>]+>/g, '');
  const name = title.split(' · ')[0];
  return page({ title, desc: first.slice(0, 300), path, crumbs: [['The Painters Desk', '/'], [name, path]],
    body: `${h1}\n<section class="panel prose legal">${inner}</section>` });
}

function aboutPage(D) {
  const n = D.brands.reduce((a, b) => a + b.paints.length, 0).toLocaleString('en'), nb = D.brands.length;
  const title = 'About The Painters Desk';
  const desc = `Who makes The Painters Desk, where its ${n} paint swatches and cross-brand matches come from, and how accurate they are.`;
  const body = `<style>.agal{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:8px 0 14px;max-width:720px}@media (max-width:560px){.agal{grid-template-columns:repeat(2,1fr)}}.agal figure{margin:0}.agal img{width:100%;height:auto;aspect-ratio:3/4;object-fit:cover;border:3px solid var(--ink);border-radius:10px;display:block;box-sizing:border-box}.agal figcaption{font-size:13px;color:var(--mut);margin-top:4px;line-height:1.35}</style>
<h1>About The Painters Desk</h1>
<section class="panel prose">
<p>The Painters Desk is a free colour wheel and paint finder for miniature painters. It puts ${n} hobby paints from ${nb} brands on one wheel, so you can find a paint's closest match in another brand, pick colours that work together, and plan highlight ramps from the paints you own.</p>
<h2>Who makes it</h2>
<p>The site is made and run by AK Tabletop Studio, which is me: one painter and gamer. The AK stands for Alaska, where I was born and raised (so no connection to AK Interactive).</p>
<p>I started playing tabletop games in the 90s, when I got hold of my first Games Workshop miniatures from Rogue Trader, then moved on to Warhammer 40,000. The Black Templars vs Dark Eldar box set started my Black Templars army and my painting journey.</p>
<p>I took a long break from the hobby, from 4th edition to 9th. In that time I played Magic: The Gathering, D&amp;D, the One Piece and Gundam card games, countless other card games and plenty of video games. Now I'm back in full force, painting, playing Warhammer with friends and enjoying the community again.</p>
<p>On my desk at the moment: Dark Angels, Imperial Knights, Tyranids and Necrons for 40K, with a dabble in other Space Marine chapters, and Stormcast Eternals, Sons of Behemat and Soulblight Gravelords for Age of Sigmar.</p>
<p>The Painters Desk started in October 2026 because, coming back to painting, I kept asking the question every painter asks when a pot runs out: what is the closest paint I can buy? New brands, guides and tools are added most weeks; the <a href="/#/changelog">What's new</a> page lists every change.</p>
<p>The site is independent. It is not owned by, paid by or affiliated with any paint brand, and no brand pays to appear on it or to be listed as a match.</p>
<h2>From my painting desk</h2>
<p>Some of what I've painted since coming back, mostly Dark Angels, plus the Red Terror, which is still on the desk. The pile of shame is big, so there's always more on the way.</p>
<div class="agal"><figure><img src="/images/about/dark-angels-army.jpg" alt="My Dark Angels army, with Imperial Knights behind" loading="lazy" width="300" height="400"><figcaption>Dark Angels army</figcaption></figure><figure><img src="/images/about/belial.jpg" alt="Belial, Grand Master of the Deathwing" loading="lazy" width="300" height="400"><figcaption>Belial</figcaption></figure><figure><img src="/images/about/deathwing-knights.jpg" alt="Deathwing Knights" loading="lazy" width="300" height="400"><figcaption>Deathwing Knights</figcaption></figure><figure><img src="/images/about/azrael.jpg" alt="Azrael, Supreme Grand Master of the Dark Angels" loading="lazy" width="300" height="400"><figcaption>Azrael</figcaption></figure><figure><img src="/images/about/phobos-librarian.jpg" alt="Phobos Librarian" loading="lazy" width="300" height="400"><figcaption>Phobos Librarian</figcaption></figure><figure><img src="/images/about/emperors-champion.jpg" alt="Emperor's Champion in Dark Angels green" loading="lazy" width="300" height="400"><figcaption>Emperor's (Lion's?) Champion</figcaption></figure><figure><img src="/images/about/inceptor.jpg" alt="Inceptor on jump-pack smoke trails" loading="lazy" width="300" height="400"><figcaption>Inceptor</figcaption></figure><figure><img src="/images/about/mouse-knight.jpg" alt="Mouse knight from Dragon Trappers Lodge" loading="lazy" width="300" height="400"><figcaption>Dragon Trappers Lodge mouse knight</figcaption></figure><figure><img src="/images/about/red-terror.jpg" alt="The Red Terror, a Tyranid still in progress" loading="lazy" width="300" height="400"><figcaption>The Red Terror (in progress)</figcaption></figure></div>
<h2>Where the colours come from</h2>
<p>Every swatch is an estimate. Paint looks different on a screen than in the pot, and different again over a white or black primer, so treat a swatch as a guide, not a promise. Swatches are sampled from the best source available for each range, in this order:</p>
<ul>
<li>the maker's own colour charts and equivalence tables,</li>
<li>photos of hand-painted swatch cards,</li>
<li>photo databases of airbrushed bottle caps (many Vallejo Game Color swatches and some Pro Acryl and AK 3rd Gen swatches come from Antinea's databases).</li>
</ul>
<p>A colour is never replaced from a source that can't be checked. If you think a swatch is wrong, tell us with the Feedback button on any page of the site.</p>
<h2>How matches are found</h2>
<p>Each paint page lists its closest paints in every other brand. We used to put the pairs from published conversion charts first, but when we checked them against our swatches the nearest colour was usually closer, so every match is now found by colour difference (CIEDE2000, the standard measure of how different two colours look), comparing only paints of the same kind, so a metallic is matched with metallics and a wash with washes. Matches are close, never exact. Army Painter's own charts are still used for one job: linking old Warpaints, Historical and Gamemaster names to the Warpaints Fanatic paint that replaced them.</p>
<p>The <a href="/guides/colour-theory">colour theory guide</a> explains how the wheel places paints and picks complementary and neighbouring colours.</p>
<h2>Contact</h2>
<p>Use the Feedback button on any page of the site to report a wrong colour, ask for a brand, or say hello; every message is read. You can also find us on <a href="${FB_PAGE}" rel="noopener">Facebook</a>.</p>
<p class="s">Paint names are trademarks of their owners. See the <a href="/privacy">privacy policy</a> and <a href="/terms">site rules</a>.</p>
</section>`;
  return page({
    title, desc, path: '/about', crumbs: [['Home', '/'], ['About', '/about']], body,
    ld: [{ '@type': 'AboutPage', '@id': SITE + '/about#page', image: SITE + '/images/about/dark-angels-army.jpg', url: SITE + '/about', name: title, description: desc, about: { '@id': SITE + '/#site' }, publisher: { '@id': SITE + '/#org' } }],
  });
}

function notFound() {
  return page({
    title: 'Paint not found', desc: 'That paint page does not exist.', path: '/paints',
    crumbs: [['Paints', '/paints']],
    body: '<h1>Paint not found</h1><p>We could not find that paint. <a href="/paints">Browse all brands</a>.</p>',
  }).replace('<meta name="description"', '<meta name="robots" content="noindex"><meta name="description"');
}

// Any other address that doesn't exist (an old link or a typo): a themed page with the way back, still sent as a 404.
export async function pageNotFound(request, env, url) {
  try { await load(env, url) } catch (e) { console.error(e) }
  const body = page({
    title: 'Page not found | The Painters Desk', desc: 'That page does not exist.', path: '/',
    crumbs: [['Home', '/']],
    body: `<section class="panel"><h1>Page not found</h1><p>There's nothing at <b>${esc(url.pathname.slice(0, 120))}</b>. The link may be old, or the address may have a typo.</p>
<p><a class="btn" href="/">Open the colour wheel</a> <a class="btn" href="/paints">Browse paints</a> <a class="btn" href="/guides">Painting guides</a></p></section>`,
  }).replace('<meta name="description"', '<meta name="robots" content="noindex"><meta name="description"');
  const r = send(body, 'text/html; charset=utf-8', 404);
  r.headers.set('cache-control', 'no-store');
  return request.method === 'HEAD' ? new Response(null, r) : r;
}

// ph: paint key -> its community photos (worker/photos.js), listed as image entries on that paint's page.
/* ---------- gear (worker/gear.js) ---------- */
// The gear painters can review: the curated list plus suggestions an admin approved (table gear, migration 0034).
async function gearItems(env) {
  let extra = [];
  try { extra = (await env.DB.prepare("SELECT id, name AS n, brand AS b, cat AS c FROM gear WHERE status = 'ok'").all()).results; } catch { /* before migration 0034 */ }
  return [...GEAR, ...extra];
}
const gearName = g => (g.b ? g.b + ' ' : '') + g.n;
// /gear: every item by kind, with its stars when it has reviews. Items with reviews come first in each kind.
function gearIndexPage(items, stats) {
  const title = 'Miniature painting brushes, airbrushes and tools: painter reviews';
  const desc = 'Star ratings and reviews from miniature painters of brushes, drybrushes, airbrushes, compressors, wet palettes, painting handles, clippers and hobby knives.';
  const li = g => { const st = stats.get(g.id); return `<li><a href="/gear/${g.id}"><b>${esc(g.n)}</b></a><em>${esc(g.b)}${st ? ` · ${starTxt(st.avg)} ${st.avg.toFixed(1)} from ${st.n}` : ''}</em></li>` };
  const cat = ([k, t, i]) => { const list = items.filter(g => g.c === k).sort((a, b) => (stats.get(b.id)?.n || 0) - (stats.get(a.id)?.n || 0) || gearName(a).localeCompare(gearName(b)));
    return list.length ? `<section class="panel"><h2>${i} ${esc(t)}</h2><ul class="m">${list.map(li).join('')}</ul></section>` : '' };
  const body = `<h1>Brushes and gear</h1><p>What miniature painters think of the brushes and tools they use. Tap an item to read its reviews or write your own. Not listed? Suggest it when you write a review, and it's added once checked.</p>
<p class="pbtns"><a class="btn" href="/#/new/review?type=gear" rel="nofollow">＋ Review your gear</a> <a class="btn" href="/#/recipes/review?type=gear">All gear reviews</a> <a class="btn" href="/guides/best-brushes-for-miniature-painting">Best brushes guide</a></p>
<div class="grid">${GEAR_CATS.map(cat).join('')}</div>`;
  return page({ title, desc, path: '/gear', body, crumbs: [['Gear', '/gear']], ld: [webPage('/gear', title, desc, 'CollectionPage')] });
}
// /gear/<id>: one item and its reviews. Search engines only get it once someone has reviewed it.
function gearPage(g, rv) {
  const C = GEAR_CAT.get(g.c) || GEAR_CAT.get('other'), name = gearName(g), path = '/gear/' + g.id;
  const title = `${name} review: ratings from miniature painters`;
  const desc = rv && rv.n ? `${name} is rated ${rv.avg.toFixed(1)} out of 5 by ${rv.n} miniature painter${rv.n === 1 ? '' : 's'} on The Painters Desk. Read what they say about it.`
    : `Reviews of the ${name} from miniature painters on The Painters Desk.`;
  const what = { brush: 'how it holds a point, how long it lasted and what you used it for', drybrush: 'how soft it is and how it lasts', airbrush: 'spray, cleaning and clogging', compressor: 'noise, pressure and reliability', cutter: 'how clean it cuts and how long it stays sharp' }[g.c] || 'how well it works and whether it lasted';
  const body = `<h1>${esc(name)}</h1><div class="panel hero"><div class="big gearic" aria-hidden="true">${C.i}</div><dl><dt>Brand</dt><dd>${esc(g.b || 'Not given')}</dd><dt>Kind</dt><dd><a href="/gear">${esc(C.t)}</a></dd>${g.s ? `<dt>Sizes</dt><dd>${g.s.map(esc).join(', ')}</dd>` : ''}</dl></div>
${reviewsBlock(name, rv, `gear=${encodeURIComponent(g.id)}`, what)}
<p><a class="bk" href="/gear">← All brushes and gear</a></p>`;
  const html = page({ title, desc, path, body, crumbs: [['Gear', '/gear'], [name, path]], ld: [webPage(path, title, desc)] });
  return rv && rv.n ? html : html.replace('<meta name="description"', '<meta name="robots" content="noindex, follow"><meta name="description"');
}

// gear: ids of gear with reviews (their pages are noindex until then).
function sitemap(D, ph = new Map(), gear = []) {
  const u = ['/', '/about', '/paints', '/guides', '/gear', ...gear.filter(id => GEAR_ID.test(id)).map(id => '/gear/' + id), ...GUIDES.map(g => '/guides/' + g.slug), ...(PALS.length ? ['/guides/palettes', ...PALS.map(x => '/guides/palettes/' + x.s)] : []), ...D.brands.map(b => '/paints/' + b.slug), ...D.brands.flatMap(b => b.paints.map(paintUrl)),
    '/paints/colour-standards', ...standards(D).map(x => '/paints/colour-standards/' + x.slug), ...keptVsUrls(D)];
  const imgs = new Map();
  for (const b of D.brands) for (const q of b.paints) { const a = ph.get(q.g + '|' + q.c + '|' + q.n); if (a) imgs.set(paintUrl(q), a); }
  const im = x => (imgs.get(x) || []).map(i => `<image:image><image:loc>${SITE}/photos/${i.img}</image:loc></image:image>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
    u.map(x => `<url><loc>${SITE}${esc(x)}</loc>${im(x)}</url>`).join('\n') + '\n</urlset>\n';
}

/* ---------- inspiration palettes: /guides/palettes and /guides/palettes/<slug> ---------- */

// palettes.js is "const PALETTES=" followed by plain JSON (Workers can't eval). Exported for tools/check_seo.mjs.
export function parsePalettes(src) {
  const a = src.indexOf('const PALETTES=') + 15, b = src.lastIndexOf(';');
  const xs = JSON.parse(src.slice(a, b));
  xs.forEach(x => x.c.forEach(c => { c.lab = hexLab(c.h) }));
  return xs;
}
export function renderPalettes(D, pals) {
  PALS = pals;
  if (!palettesPage(D).includes('class="chip')) throw new Error('Empty palettes page');
  pals.forEach(x => { if (!palettePage(D, x).includes('<table')) throw new Error('Empty palette page: ' + x.s) });
  return pals.length;
}
const PAL_DATE = '2026-11-08';
const PAL_BRANDS = ['citadel', 'army-painter', 'vallejo', 'pro-acryl', 'ak-interactive', 'two-thin-coats', 'scale75'];
const palChip = (x, tall) => `<span class="chip${tall ? ' tall' : ''}">${x.c.map(c => `<i style="background:${c.h}" title="${esc(c.r + ': ' + c.u)}"></i>`).join('')}</span>`;
// The nearest paint of the same finish (metallic for a metal colour, opaque otherwise) in one brand.
function palNear(D, br, c) {
  let best = null;
  for (const p of br.paints) {
    if (c.m ? p.t !== 'met' : p.t !== 'op') continue;
    const d = dE(c, p);
    if (!best || d < best.d) best = { p, d };
  }
  return best;
}

function palettesPage(D) {
  const title = 'Colour schemes for miniatures: themed paint palettes';
  const desc = `${PALS.length} original colour schemes for miniatures and wargaming armies, from sci-fi and grimdark to fantasy and bright, each matched to the closest Citadel, Army Painter, Vallejo, Pro Acryl, AK, Two Thin Coats and Scale75 paints. Swatch colours are estimates.`;
  const tags = [...new Set(PALS.flatMap(x => x.t))];
  const body = `<h1>Colour schemes for miniatures</h1>
<div class="prose"><p>Stuck on a colour scheme? These ${PALS.length} palettes are our own ideas, made for The Painters Desk. Each one has five or six colours with a job each (main colour, second colour, accent, metal, skin or base) and the closest paint in every major brand.</p>
<p>Open any palette in the <a href="/#/recipes/palette">Palettes tab</a> under Tutorials &amp; Community to match it to the paints you own, show it on the wheel or build blends from it. Swatch colours are estimates, so check the real paints first.</p></div>
${tags.map(t => `<section class="panel"><h2>${esc(t)}</h2><ul class="m gl">${PALS.filter(x => x.t[0] === t).map(x => `<li><a href="/guides/palettes/${x.s}"><b>${esc(x.n)}</b></a>${palChip(x)}<em>${esc(x.b)}</em></li>`).join('')}</ul></section>`).filter(h => h.includes('<li>')).join('\n')}
${guideLinks(null)}`;
  return page({ title, desc, path: '/guides/palettes', body, crumbs: [['Guides', '/guides'], ['Colour palettes', '/guides/palettes']], ld: [webPage('/guides/palettes', title, desc, 'CollectionPage')] });
}

function palettePage(D, x) {
  const path = '/guides/palettes/' + x.s, title = `${x.n} colour scheme for miniatures`;
  const Bs = PAL_BRANDS.map(s => brandBy(D, s)).filter(Boolean);
  const desc = `${x.n}: ${x.b} The closest ${Bs.map(short).join(', ')} paints for each colour. Swatch colours are estimates.`;
  const cell = m => m ? `<i class="sw" style="background:${m.p.h}"></i><a href="${m.p.url}">${esc(label(m.p))}</a><em>${esc(D.GL[m.p.g])} · ΔE ${m.d.toFixed(0)}</em>` : '–';
  const others = PALS.filter(y => y !== x && y.t.some(t => x.t.includes(t))).slice(0, 6);
  const body = `<h1>${esc(title)}</h1>
${palChip(x, true)}
<div class="prose"><p>${esc(x.b)}</p><p><b>Tip:</b> ${esc(x.tip)}</p>
<p>Below is each colour in the scheme with the closest paint in every major brand. Metal colours are matched to metallic paints, the rest to opaque paints. ΔE is how far the paint is from the target colour: ${CLOSE_TXT}. These are worked out from swatch estimates, so check the real paints before you start.</p>
<p><a class="btn" href="/#/palettes/${x.s}">Match it to my paints</a></p></div>
<section class="panel"><h2>The colours</h2><ul class="m">${x.c.map(c => `<li><i class="sw" style="background:${c.h}"></i><span><b>${esc(c.r)}</b>: ${esc(c.u)}${c.m ? ' (metallic)' : ''}</span></li>`).join('')}</ul></section>
<section class="panel"><h2>Paints for ${esc(x.n)} in every brand</h2><div class="tw"><table class="cv pk"><thead><tr><th>Colour</th>${Bs.map(B => `<th>${esc(short(B))}</th>`).join('')}</tr></thead><tbody>${x.c.map(c => `<tr><td><i class="sw" style="background:${c.h}"></i><b>${esc(c.r)}</b><em>${esc(c.u)}</em></td>${Bs.map(B => `<td>${cell(palNear(D, B, c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
${others.length ? `<section class="panel"><h2>Similar palettes</h2><ul class="m gl">${others.map(y => `<li><a href="/guides/palettes/${y.s}"><b>${esc(y.n)}</b></a>${palChip(y)}<em>${esc(y.b)}</em></li>`).join('')}</ul><p><a href="/guides/palettes">All ${PALS.length} palettes</a></p></section>` : ''}
${guideLinks(null)}`;
  return page({ title, desc, path, body, og: 'article', crumbs: [['Guides', '/guides'], ['Colour palettes', '/guides/palettes'], [x.n, path]], ld: [article(path, title, desc, PAL_DATE)],
    img: `${SITE}${path}/card.png?v=${palVer(x)}`, imgAlt: `${x.n} palette colours` });
}

// Share picture for an inspiration palette (worker/card.js). The version changes when its name or colours do.
const palCard = x => ({ kind: 'Palette', title: x.n + ' colour scheme', author: '', colours: x.c.map(c => c.h), note: x.c.length + ' colours' });
const palVer = x => { let h = 0; for (const ch of x.n + x.c.map(c => c.h).join('')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h.toString(36) };
