// Reviews: a painter rates one catalogue paint or one boxed paint set. A review is stored as a post (recipes table,
// kind 'review'), so the Community feed, photos, comments, upvotes (shown as "Helpful"), saves, reports, profiles and
// notifications all work for it as they do for other posts. No table of its own.
//  - A paint review keeps its paint as the only key in `paints`. A set review keeps the set in meta.set ({n, b, c}: name,
//    brand, code, from SG_SETS in app.js) and an empty `paints`, so it doesn't count as using each paint in the set.
//  - meta: rating (1-5), aspects ({key: 1-5}, optional), tags (keys), used (keys), had (key). The keys come from REVIEW.
//  - Photos: the cover plus photo-only steps, up to REVIEW_PHOTOS, as on Showcase posts.
//  - One review per painter per paint or set: a second one is refused, so they edit the first.
// REVIEW is the one list of detail ratings, quick tags and choices. The app reads it from GET /api/reviews/spec, and the
// paint pages (seo.js) use it for their labels.

export const REVIEW_PHOTOS = 6;

export const REVIEW = {
  paint: {
    aspects: [['coverage', 'Coverage', 'How few coats it takes to cover'], ['flow', 'Flow', 'Goes on smoothly and levels out'],
      ['finish', 'Finish', 'Matt or gloss as promised, no chalky patches'], ['pot', 'Pot & dropper', "Seals well, doesn't dry out or clog"],
      ['value', 'Value', 'Price for what you get']],
    tags: [['cover', 'Good coverage', 1], ['smooth', 'Smooth flow', 1], ['shade', 'Shades itself', 1], ['true', 'True to its swatch', 1],
      ['light', 'Easy to highlight', 1], ['separates', 'Separates in the pot', 0], ['chalky', 'Chalky', 0], ['pools', 'Pools on flat areas', 0],
      ['dries', 'Dries out in the pot', 0], ['thick', 'Too thick', 0]],
  },
  set: {
    aspects: [['choice', 'Colour choice', 'Colours that work together and cover what you need'], ['quality', 'Paint quality', ''],
      ['extras', 'Extras', 'Brush, guide or model in the box'], ['value', 'Value', 'Price for what you get']],
    tags: [['range', 'Good colour range', 1], ['beginner', 'Good for beginners', 1], ['useful', 'Useful extras', 1],
      ['missing', 'Missing key colours', 0], ['brush', 'Poor brush', 0], ['alike', 'Colours too alike', 0]],
  },
  used: [['base', 'Base coat'], ['layer', 'Layering'], ['contrast', 'One coat / contrast'], ['glaze', 'Glazing'], ['wash', 'Wash'],
    ['drybrush', 'Drybrushing'], ['airbrush', 'Airbrush'], ['detail', 'Details']],
  had: [['new', 'Under a month'], ['mid', '1 to 6 months'], ['long', 'Over 6 months']],
  stars: ['', 'Poor', 'Not great', 'OK', 'Good', 'Excellent'],
};

const keys = a => a.map(x => x[0]);
const short = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';

// The meta a review keeps, from what the app sent. Throws a message for the painter when the rating or product is missing.
// paints: the cleaned paint keys the app sent.
export function reviewMeta(m, paints, fail) {
  const set = m.set && typeof m.set === 'object' ? { n: short(m.set.n, 120), b: short(m.set.b, 80), c: short(m.set.c, 40) } : null;
  const type = set && set.n ? 'set' : 'paint';
  if (type === 'paint' && paints.length !== 1) fail('Pick the paint you are reviewing');
  const rating = Math.round(Number(m.rating));
  if (!(rating >= 1 && rating <= 5)) fail('Give it a rating from 1 to 5 stars');
  const spec = REVIEW[type], aspects = {};
  for (const k of keys(spec.aspects)) { const v = Math.round(Number(m.aspects?.[k])); if (v >= 1 && v <= 5) aspects[k] = v; }
  const pick = (list, v, max) => (Array.isArray(v) ? keys(list).filter(k => v.includes(k)) : []).slice(0, max);
  return {
    meta: { rating, aspects, tags: pick(spec.tags, m.tags, 8), used: pick(REVIEW.used, m.used, 4), had: keys(REVIEW.had).includes(m.had) ? m.had : '', ...(type === 'set' ? { set } : {}) },
    paints: type === 'set' ? [] : paints,
  };
}

// SQL to find the painter's existing review of the same paint or set (?1 = user id, then the product).
export function sameProduct(meta, paints) {
  return meta.set ? ["json_extract(meta, '$.set.n') = ? AND json_extract(meta, '$.set.b') = ?", [meta.set.n, meta.set.b]]
    : ['paints = ?', [JSON.stringify(paints)]];
}

// Everything a paint page shows about its reviews: the average, the spread of stars, the detail averages, how often each
// quick tag was picked, photos, and the two most helpful reviews. Blocked painters, reported reviews and hidden photos are
// left out. Returns null when the database can't be read, so the page leaves the section out.
export async function paintReviews(env, key) {
  try {
    if (!env.DB || typeof key !== 'string' || !key || key.length > 120) return null;
    const rows = (await env.DB.prepare(`SELECT r.id, r.title, r.summary, r.cover, r.steps, r.meta, r.created_at, r.user_id, u.name AS author,
        (SELECT COUNT(*) FROM votes v WHERE v.recipe_id = r.id) AS votes,
        EXISTS (SELECT 1 FROM collection c WHERE c.user_id = r.user_id AND c.paint_key = ?1) AS owned
      FROM recipes r JOIN users u ON u.id = r.user_id
      WHERE r.kind = 'review' AND r.visibility = 'public' AND u.blocked = 0 AND r.paints = ?2
        AND NOT EXISTS (SELECT 1 FROM reports x WHERE x.kind = 'recipe' AND x.target_id = r.id AND x.status = 'open')
      ORDER BY votes DESC, r.created_at DESC LIMIT 500`).bind(key, JSON.stringify([key])).all()).results;
    const list = rows.map(r => {
      let meta = {}, steps = [];
      try { meta = JSON.parse(r.meta || '{}'); steps = JSON.parse(r.steps || '[]'); } catch { /* a broken row counts as unrated */ }
      return { id: r.id, title: r.title, summary: r.summary, created_at: r.created_at, author: r.author || 'a painter', author_id: r.user_id,
        votes: r.votes, owned: !!r.owned, rating: meta.rating || 0, aspects: meta.aspects || {}, tags: meta.tags || [],
        photos: [r.cover, ...steps.map(s => s.image)].filter(Boolean) };
    }).filter(r => r.rating);
    const ids = [...new Set(list.flatMap(r => r.photos))];
    const ok = new Set();
    for (let i = 0; i < ids.length; i += 90) {
      const part = ids.slice(i, i + 90);
      (await env.DB.prepare(`SELECT id FROM images WHERE hidden = 0 AND id IN (${part.map(() => '?').join(',')})`).bind(...part).all()).results.forEach(x => ok.add(x.id));
    }
    list.forEach(r => { r.photos = r.photos.filter(i => ok.has(i)); });
    const n = list.length, hist = [0, 0, 0, 0, 0], asp = {}, tags = {};
    for (const r of list) {
      hist[r.rating - 1]++;
      for (const [k, v] of Object.entries(r.aspects)) (asp[k] ||= []).push(v);
      for (const t of r.tags) tags[t] = (tags[t] || 0) + 1;
    }
    const avg = a => a.reduce((s, v) => s + v, 0) / a.length;
    return {
      n, avg: n ? avg(list.map(r => r.rating)) : 0, hist,
      aspects: REVIEW.paint.aspects.filter(([k]) => asp[k]).map(([k, label]) => ({ k, label, avg: avg(asp[k]), n: asp[k].length })),
      tags: REVIEW.paint.tags.filter(([k]) => tags[k]).map(([k, label, pro]) => ({ k, label, pro: !!pro, n: tags[k] })).sort((a, b) => b.n - a.n),
      photos: list.flatMap(r => r.photos.map(img => ({ img, post: r.id, title: r.title, author: r.author }))).slice(0, 12),
      top: list.slice(0, 2),
    };
  } catch (e) {
    console.error('paintReviews', e);
    return null;
  }
}
