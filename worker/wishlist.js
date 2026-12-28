// Shareable wishlist links: /w/<token> (migration 0037).
// A painter can switch on a private, read-only page that shows their shopping list and the models in their backlog
// that still need painting, to send to family or friends (gift lists). The token is the only key: the page is never
// listed, linked or indexed, and switching the link off or making a new one stops the old address at once.
// The page shows the painter's display name, paint names and model names only: no email, notes, photos or counts of
// what they own.

import { load, page, esc, amzUrl, AMZ_NOTE } from './seo.js';

export const WL_TOKEN = /^[A-Za-z0-9_-]{22}$/;
export const isWishPath = p => p === '/w' || p.startsWith('/w/');

// 16 random bytes as URL-safe base64 (22 characters, 128 bits).
export function wishToken() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const HEAD = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow' };

export async function wishlist(request, env, url, hasTable) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
  const m = url.pathname.match(/^\/w\/([A-Za-z0-9_-]+)\/?$/);
  const D = await load(env, url);
  let u = null;
  if (m && WL_TOKEN.test(m[1]) && await hasTable()) {
    u = await env.DB.prepare(
      `SELECT u.id, u.name FROM wishlist_links w JOIN users u ON u.id = w.user_id
       WHERE w.token = ? AND w.enabled = 1 AND u.blocked = 0`
    ).bind(m[1]).first();
  }
  let html, status = 200;
  if (!u) { html = offPage(); status = 404; }
  else {
    const [wants, models] = await Promise.all([
      env.DB.prepare('SELECT paint_key FROM wants WHERE user_id = ? ORDER BY added_at').bind(u.id).all().then(r => r.results, () => []),
      env.DB.prepare('SELECT game, faction, name, qty, stages FROM backlog WHERE user_id = ? ORDER BY created_at').bind(u.id).all().then(r => r.results, () => []),
    ]);
    html = wishPage(D, u.name, m[1], wants.map(r => r.paint_key), models);
  }
  return new Response(request.method === 'HEAD' ? null : html, { status, headers: HEAD });
}

// Models still to paint: entries where fewer than all of the models are painted or based.
export function toPaint(rows) {
  return rows.flatMap(r => {
    let st = {};
    try { st = JSON.parse(r.stages) || {}; } catch {}
    const done = (+st.painted || 0) + (+st.based || 0), left = Math.max(0, (+r.qty || 1) - done);
    return left ? [{ game: r.game || '', faction: r.faction || '', name: r.name, qty: +r.qty || 1, left }] : [];
  });
}

function wishPage(D, name, token, keys, rows) {
  const by = new Map(D.P.map(p => [p.g + '|' + p.c + '|' + p.n, p]));
  const paints = [...new Set(keys)].map(k => by.get(k)).filter(p => p && p.b !== undefined);
  const brands = new Map();
  paints.forEach(p => { const b = D.brands[p.b].name; if (!brands.has(b)) brands.set(b, []); brands.get(b).push(p); });
  const models = toPaint(rows);
  const games = new Map();
  models.forEach(x => { const g = x.game || 'Other models'; if (!games.has(g)) games.set(g, []); games.get(g).push(x); });
  const who = esc(name || 'A painter'), amz = paints.some(p => amzUrl(D, p));

  const paintHTML = paints.length ? [...brands].map(([b, ps]) => `<div class="br"><h3>${esc(b)}</h3><ul class="m">${ps.map(p => {
    const a = amzUrl(D, p);
    return `<li><i class="sw" style="background:${p.h}"></i><span><a href="${p.url}" target="_blank" rel="noopener">${esc(p.n)}</a><em>${esc(D.GL[p.g] || '')}${p.c ? ' · ' + esc(p.c) : ''}</em>${a ? `<a class="amz wla" href="${esc(a)}" target="_blank" rel="sponsored nofollow noopener">🛒 Amazon</a>` : ''}</span></li>`;
  }).join('')}</ul></div>`).join('') : '';
  const modelHTML = models.length ? [...games].map(([g, xs]) => `<div class="br"><h3>${esc(g)}</h3><ul class="m">${xs.map(x =>
    `<li><span><b>${esc(x.name)}</b><em>${[x.faction && esc(x.faction), x.qty > 1 ? (x.left < x.qty ? `${x.left} of ${x.qty} still to paint` : `${x.qty} models`) : ''].filter(Boolean).join(' · ')}</em></span></li>`).join('')}</ul></div>`).join('') : '';

  const body = `<h1>${who}’s painting wishlist</h1>
<p class="s">Paints ${who} would like and models waiting to be painted, shared from The Painters Desk. Swatch colours are estimates.</p>
<section class="panel"><h2>Paints wanted <span class="s">(${paints.length})</span></h2>
${paintHTML ? `<div class="grid">${paintHTML}</div>` : '<p class="s">The shopping list is empty right now.</p>'}
${amz ? `<p class="s amz">🛒 Amazon searches Amazon for that paint. Paid link: ${AMZ_NOTE}</p>` : ''}</section>
<section class="panel"><h2>Models to paint <span class="s">(${models.reduce((a, x) => a + x.left, 0)})</span></h2>
${modelHTML ? `<div class="grid">${modelHTML}</div>` : '<p class="s">No models waiting right now.</p>'}</section>
<p class="s">This page updates as the list changes. Only people with this link can see it.</p>
<p><a class="btn" href="/">What is The Painters Desk?</a></p>
<style>.wla{display:inline-block;margin-top:2px;font-size:13px}</style>`;
  return noindex(page({
    title: `${name || 'A painter'}’s painting wishlist`, desc: 'A painting wishlist shared from The Painters Desk.', path: '/w/' + token, body,
    crumbs: [['Wishlist', '/w/' + token]],
  }));
}

// Switched off, replaced by a new link, or never there: the same page every time, so a guessed token learns nothing.
function offPage() {
  return noindex(page({
    title: 'Wishlist not shared', desc: 'This wishlist link is switched off.', path: '/w',
    crumbs: [['Wishlist', '/w']],
    body: '<h1>This wishlist isn’t shared</h1><p>The link has been switched off or replaced with a new one. Ask the painter who sent it for their current link.</p><p><a class="btn pri" href="/">Open The Painters Desk</a></p>',
  }));
}

const noindex = h => h.replace('<meta name="description"', '<meta name="robots" content="noindex, nofollow"><meta name="referrer" content="no-referrer"><meta name="description"');
