// The Painters Desk API: accounts (OAuth sign-in), paint collections, recipes/tutorials and comments.
// Static files are served from the assets binding; only /api/* and the paint pages and guides (/paints, /guides, /sitemap.xml, see seo.js) run through this Worker.
import { isSeoPath, seo, pageNotFound, closestOwned, fitOwned, paintByKey, paintByUrl } from './seo.js';
import { isSharePath, share } from './share.js';
import { isWishPath, wishlist, wishToken } from './wishlist.js';
import { isPhotoPath, servePhoto, paintPhotos, paintSwatches, SWATCH_BASES } from './photos.js';
import { REVIEW, REVIEW_PHOTOS, reviewMeta, sameProduct } from './reviews.js';
import { GEAR, GEAR_BY_ID, GEAR_CAT, GEAR_CATS, GEAR_ID, SUGGESTED } from './gear.js';

const SESSION_COOKIE = 'pd_session';
const OAUTH_COOKIE = 'pd_oauth';
const SESSION_DAYS = 30;

// OAuth providers. A provider shows on the sign-in screen only when its client ID and secret are set.
const PROVIDERS = {
  google: {
    label: 'Google',
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile',
    extra: { prompt: 'select_account' },
    id: env => env.GOOGLE_CLIENT_ID, secret: env => env.GOOGLE_CLIENT_SECRET,
    async profile(token) {
      const u = await getJSON('https://openidconnect.googleapis.com/v1/userinfo', token);
      return { id: u.sub, name: u.name || u.email, email: u.email_verified ? u.email : null, avatar: u.picture || null };
    },
  },
  discord: {
    label: 'Discord',
    authorize: 'https://discord.com/oauth2/authorize',
    token: 'https://discord.com/api/oauth2/token',
    scope: 'identify email',
    id: env => env.DISCORD_CLIENT_ID, secret: env => env.DISCORD_CLIENT_SECRET,
    async profile(token) {
      const u = await getJSON('https://discord.com/api/users/@me', token);
      return {
        id: u.id, name: u.global_name || u.username, email: u.verified ? u.email : null,
        avatar: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=64` : null,
      };
    },
  },
  github: {
    label: 'GitHub',
    authorize: 'https://github.com/login/oauth/authorize',
    token: 'https://github.com/login/oauth/access_token',
    scope: 'read:user user:email',
    id: env => env.GITHUB_CLIENT_ID, secret: env => env.GITHUB_CLIENT_SECRET,
    async profile(token) {
      const u = await getJSON('https://api.github.com/user', token);
      const emails = await getJSON('https://api.github.com/user/emails', token).catch(() => []);
      const primary = Array.isArray(emails) && emails.find(e => e.primary && e.verified);
      return { id: String(u.id), name: u.name || u.login, email: primary ? primary.email : null, avatar: u.avatar_url || null };
    },
  },
  // Sign in with Apple (required by the App Store because the app offers other social sign-ins). Apple posts the
  // result back as a form (form_post), its client secret is a short-lived JWT signed with the .p8 key, and the
  // profile comes from the signed id_token. The name is only sent on the very first sign-in, in the form's 'user' field.
  apple: {
    label: 'Apple',
    authorize: 'https://appleid.apple.com/auth/authorize',
    token: 'https://appleid.apple.com/auth/token',
    scope: 'name email',
    extra: { response_mode: 'form_post' },
    formPost: true,
    id: env => env.APPLE_CLIENT_ID,
    secret: env => env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY ? 'jwt' : null,
    clientSecret: appleClientSecret,
    async profile(token, tok, env, form) {
      const c = await verifyAppleIdToken(env, tok.id_token);
      let name = null;
      try { const n = JSON.parse(form.get('user') || '{}').name || {}; name = [n.firstName, n.lastName].filter(Boolean).join(' ').trim() || null; } catch {}
      const email = c.email && (c.email_verified === true || c.email_verified === 'true') ? c.email : null;
      return { id: c.sub, name: name || (email ? email.split('@')[0] : 'Painter'), email, avatar: null, refresh: tok.refresh_token || null };
    },
  },
};

// Security headers on every response (pages, files, API, redirects). The CSP is report-only for now: the page has inline
// scripts and handlers, so it allows those and only reports anything else in the browser console until it is switched on.
// Also set for static files in _headers; keep the two in step.
const SECURITY = {
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=(self), payment=(), usb=(), interest-cohort=()',
  'Content-Security-Policy-Report-Only': [
    "default-src 'self'", "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:", "font-src 'self' data:", "connect-src 'self'", "media-src 'self' blob:",
    'frame-src https://www.youtube-nocookie.com https://player.vimeo.com', "worker-src 'self'", "manifest-src 'self'",
    "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'",
  ].join('; '),
};

export default {
  async fetch(request, env, ctx) {
    const r = await handle(request, env, ctx);
    // A chat WebSocket upgrade must go back untouched.
    if (r.status === 101 || r.webSocket) return r;
    const out = new Response(r.body, r);
    for (const [k, v] of Object.entries(SECURITY)) if (!out.headers.has(k)) out.headers.set(k, v);
    // The workers.dev address (and preview builds) serve the same pages as paintersdesk.com: keep them out of search results.
    if (new URL(request.url).hostname !== 'paintersdesk.com') out.headers.set('x-robots-tag', 'noindex');
    return out;
  },
  // Weekly digest of unread notifications (Mondays, see triggers.crons in wrangler.jsonc).
  async scheduled(event, env, ctx) {
    ctx.waitUntil(sendDigests(env).catch(e => console.error('Digest run failed', e)));
  },
};

async function handle(request, env, ctx) {
  const url = new URL(request.url);
  // One address for the whole site, so sign-in redirect URLs and the session cookie always match.
  if (url.hostname.startsWith('www.')) {
    url.hostname = url.hostname.slice(4);
    // Browsers that saved the site offline on www keep serving their cached copy and never see the redirect,
    // and they refuse a redirected service worker update. Give them a worker that clears that copy and
    // sends open tabs to the bare domain.
    if (url.pathname === '/sw.js') return new Response(wwwRetireWorker(url.origin), {
      headers: { 'content-type': 'text/javascript', 'cache-control': 'no-store' },
    });
    return Response.redirect(url.toString(), 301);
  }
  if (url.pathname === '/.well-known/assetlinks.json') return assetLinks(env);
  if (isSeoPath(url.pathname)) {
    const r = await seo(request, env, url);
    if (r.status !== 200 || request.method !== 'GET' || url.pathname === '/sitemap.xml') return r;
    // Serving a page only counts as '[served]' (or a bot). A person is counted when the page's own script
    // reports back through /api/hit (PEOPLE_JS), which crawlers that only fetch the HTML never do.
    ctx?.waitUntil(countVisit(request, env, url.pathname, null, url, true));
    if (!/text\/html/.test(r.headers.get('content-type') || '')) return r;
    const js = await peopleJs(request, env);
    return new HTMLRewriter().on('body', { element: e => e.append(js, { html: true }) }).transform(r);
  }
  // Community photos used in public posts (paint pages and the app show them; search engines may fetch them).
  if (isPhotoPath(url.pathname)) return servePhoto(request, env, url);
  if (isSharePath(url.pathname)) {
    const r = await share(request, env, url);
    // Shared-link visits are counted together (with where they came from), not one row per item.
    if (r.status === 200 && request.method === 'GET' && !url.pathname.endsWith('.png')) ctx?.waitUntil(countVisit(request, env, '/r', request.headers.get('Referer'), url));
    return r;
  }
  if (isWishPath(url.pathname)) {
    const r = await wishlist(request, env, url, () => hasSchema(env, 'wishlist_links'));
    // Counted only as '[served]', like the paint pages, so the token never reaches the visit counts.
    if (r.status === 200 && request.method === 'GET') ctx?.waitUntil(countVisit(request, env, '/w', null, url, true));
    return r;
  }
  if (!url.pathname.startsWith('/api/')) {
    const a = await env.ASSETS.fetch(request);
    // A missing page or file gets the site's own "page not found" page (still a 404) instead of an empty body.
    if (a.status === 404 && (request.method === 'GET' || request.method === 'HEAD')) return pageNotFound(request, env, url);
    return a;
  }
  try {
    // Writes must come from this site's own pages (blocks cross-site form posts using the session cookie).
    // The unsubscribe link is the exception: mail apps post to it directly, and its token is the proof.
    // Apple's sign-in posts its result from appleid.apple.com; the state cookie check is the proof there.
    if (request.method !== 'GET' && request.method !== 'HEAD' && url.pathname !== '/api/unsubscribe' && url.pathname !== '/api/auth/callback/apple') {
      const origin = request.headers.get('Origin');
      if (origin !== url.origin) return json({ error: 'Bad origin' }, 403);
    }
    return await route(request, env, url);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Server error' }, 500);
  }
}

async function route(request, env, url) {
  const m = request.method, p = url.pathname;
  let r;
  if (p === '/api/me' && m === 'GET') return me(request, env, url);
  if (p === '/api/me' && m === 'DELETE') return deleteAccount(request, env);
  if (p === '/api/me/profile' && m === 'PUT') return saveProfile(request, env);
  if (p === '/api/me/password' && m === 'PUT') return setPassword(request, env);
  if ((r = p.match(/^\/api\/users\/([\w-]+)$/)) && m === 'GET') return getProfile(request, env, r[1]);
  if (p === '/api/painters' && m === 'GET') return listPainters(request, env, url);
  if (p === '/api/people' && m === 'GET') return listPeople(request, env, url);
  if (p === '/api/me/findable' && m === 'PUT') return setFindable(request, env);
  if ((r = p.match(/^\/api\/follows\/([\w-]+)$/)) && m === 'PUT') return setFollow(request, env, r[1]);
  if ((r = p.match(/^\/api\/painters\/([\w-]+)\/message$/)) && m === 'POST') return messagePainter(request, env, url, r[1]);
  if (p === '/api/me/commission' && m === 'GET') return getCommission(request, env);
  if (p === '/api/me/commission' && m === 'PUT') return saveCommission(request, env);
  if (p === '/api/auth/register' && m === 'POST') return register(request, env, url);
  if (p === '/api/auth/password' && m === 'POST') return passwordLogin(request, env, url);
  if (p === '/api/auth/forgot' && m === 'POST') return forgotPassword(request, env, url);
  if (p === '/api/auth/reset' && m === 'POST') return resetPassword(request, env, url);
  if (p === '/api/auth/verify' && m === 'GET') return verifyEmail(env, url);
  if (p === '/api/me/verify-email' && m === 'POST') return resendVerify(request, env, url);
  if ((r = p.match(/^\/api\/auth\/login\/(\w+)$/)) && m === 'GET') return oauthStart(request, env, url, r[1]);
  if ((r = p.match(/^\/api\/auth\/callback\/(\w+)$/)) && (m === 'GET' || m === 'POST')) return oauthCallback(request, env, url, r[1]);
  if (p === '/api/auth/app' && m === 'GET') return appSignIn(request, env, url);
  if (p === '/api/auth/link-token' && m === 'POST') return linkToken(request, env);
  if (p === '/api/auth/dev' && m === 'GET') return devLogin(request, env, url);
  if (p === '/api/auth/logout' && m === 'POST') return logout(request, env, url);
  if (p === '/api/me/wheel' && m === 'GET') return getWheel(request, env);
  if (p === '/api/me/wheel' && m === 'PUT') return putWheel(request, env);
  if (p === '/api/collection' && m === 'GET') return getCollection(request, env);
  if (p === '/api/collection' && m === 'PUT') return putCollection(request, env);
  if (p === '/api/collection/closest' && m === 'GET') return closestMine(request, env, url);
  if (p === '/api/collection/fit' && m === 'POST') return fitMine(request, env, url);
  if (p === '/api/collection/backups' && m === 'GET') return listBackups(request, env);
  if (p === '/api/collection/restore' && m === 'POST') return restoreBackup(request, env);
  if (p === '/api/notes' && m === 'GET') return getNotes(request, env);
  if (p === '/api/notes/seen' && m === 'POST') return seenNotes(request, env);
  if (p === '/api/notes/prefs' && m === 'PUT') return noteprefs(request, env);
  if (p === '/api/me/wishlist' && m === 'GET') return getWishlist(request, env);
  if (p === '/api/me/wishlist' && m === 'PUT') return putWishlist(request, env);
  if (p === '/api/me/wishlist/new' && m === 'POST') return newWishlist(request, env);
  if (p === '/api/wants' && m === 'GET') return getWants(request, env);
  if (p === '/api/wants' && m === 'PUT') return putWants(request, env);
  if (p === '/api/backlog' && m === 'GET') return getBacklog(request, env);
  if (p === '/api/backlog' && m === 'POST') return saveBacklog(request, env, null);
  if (p === '/api/backlog/bulk' && m === 'POST') return addBacklogBulk(request, env);
  if ((r = p.match(/^\/api\/backlog\/([\w-]+)$/))) {
    if (m === 'PUT') return saveBacklog(request, env, r[1]);
    if (m === 'DELETE') return deleteBacklog(request, env, r[1]);
  }
  if (p === '/api/me/gear' && m === 'GET') return getMyGear(request, env);
  if ((r = p.match(/^\/api\/me\/gear\/([\w-]+)$/)) && (m === 'PUT' || m === 'DELETE')) return setMyGear(request, env, r[1], m === 'PUT');
  if (p === '/api/custom' && m === 'GET') return getCustom(request, env);
  if (p === '/api/custom' && m === 'POST') return saveCustom(request, env, null);
  if ((r = p.match(/^\/api\/custom\/([\w-]+)$/))) {
    if (m === 'PUT') return saveCustom(request, env, r[1]);
    if (m === 'DELETE') return deleteCustom(request, env, r[1]);
  }
  if ((r = p.match(/^\/api\/custom\/([\w-]+)\/suggest$/)) && m === 'POST') return suggestCustom(request, env, url, r[1]);
  if (p === '/api/mixes' && m === 'GET') return getMixes(request, env);
  if (p === '/api/mixes' && m === 'POST') return addMix(request, env);
  if ((r = p.match(/^\/api\/mixes\/([\w-]+)$/)) && m === 'DELETE') return deleteMix(request, env, r[1]);
  if (p === '/api/recipes' && m === 'GET') return listRecipes(request, env, url);
  if (p === '/api/recipes' && m === 'POST') return saveRecipe(request, env, null);
  if ((r = p.match(/^\/api\/recipes\/([\w-]+)$/))) {
    if (m === 'GET') return getRecipe(request, env, r[1]);
    if (m === 'PUT') return saveRecipe(request, env, r[1]);
    if (m === 'DELETE') return deleteRecipe(request, env, r[1]);
  }
  if ((r = p.match(/^\/api\/recipes\/([\w-]+)\/comments$/)) && m === 'POST') return addComment(request, env, r[1]);
  if ((r = p.match(/^\/api\/recipes\/([\w-]+)\/view$/)) && m === 'POST') return addView(request, env, r[1]);
  if ((r = p.match(/^\/api\/recipes\/([\w-]+)\/vote$/)) && m === 'PUT') return setVote(request, env, r[1]);
  if ((r = p.match(/^\/api\/recipes\/([\w-]+)\/save$/)) && m === 'PUT') return setSave(request, env, r[1]);
  if ((r = p.match(/^\/api\/comments\/([\w-]+)$/)) && m === 'DELETE') return deleteComment(request, env, r[1]);
  if (p === '/api/feedback' && m === 'POST') return sendFeedback(request, env, url);
  if (p === '/api/inbox' && m === 'GET') return inbox(request, env, url);
  if (p === '/api/inbox/unread' && m === 'GET') return unreadCount(request, env);
  if (p === '/api/inbox/claim' && m === 'POST') return claimInbox(request, env);
  if ((r = p.match(/^\/api\/conversations\/with\/([\w-]+)$/))) {
    if (m === 'GET') return conversationWith(request, env, r[1]);
    if (m === 'POST') return messageUser(request, env, url, r[1]);
  }
  if ((r = p.match(/^\/api\/conversations\/([\w-]+)$/))) {
    if (m === 'GET') return getConversation(request, env, url, r[1]);
    if (m === 'POST') return replyConversation(request, env, url, r[1]);
    if (m === 'PUT') return updateConversation(request, env, url, r[1]);
  }
  if (p === '/api/blocks' && m === 'GET') return listBlocks(request, env);
  if ((r = p.match(/^\/api\/blocks\/([\w-]+)$/)) && m === 'PUT') return setBlock(request, env, r[1]);
  if (p === '/api/me/messages' && m === 'PUT') return setMessagePrefs(request, env);
  if (p.startsWith('/api/forum') && !forumOpen(env, await currentUser(request, env))) return json({ error: 'Not found' }, 404);
  if (p === '/api/forum' && m === 'GET') return forumHome(request, env);
  if (p === '/api/forum/threads' && m === 'GET') return listThreads(request, env, url);
  if (p === '/api/forum/threads' && m === 'POST') return createThread(request, env);
  if (p === '/api/forum/search' && m === 'GET') return searchForum(request, env, url);
  if (p === '/api/forum/updates' && m === 'GET') return forumUpdates(request, env);
  if (p === '/api/forum/updates' && m === 'POST') return readForumUpdates(request, env);
  if (p === '/api/me/forum' && m === 'PUT') return setForumPrefs(request, env);
  if ((r = p.match(/^\/api\/forum\/threads\/([\w-]+)$/))) {
    if (m === 'GET') return getThread(request, env, r[1]);
    if (m === 'PUT') return updateThread(request, env, r[1]);
    if (m === 'DELETE') return deleteThread(request, env, r[1]);
  }
  if ((r = p.match(/^\/api\/forum\/threads\/([\w-]+)\/posts$/)) && m === 'POST') return addPost(request, env, url, r[1]);
  if ((r = p.match(/^\/api\/forum\/threads\/([\w-]+)\/follow$/)) && m === 'PUT') return followThread(request, env, r[1]);
  if ((r = p.match(/^\/api\/forum\/posts\/([\w-]+)$/))) {
    if (m === 'PUT') return updatePost(request, env, r[1]);
    if (m === 'DELETE') return deletePost(request, env, r[1]);
  }
  if ((r = p.match(/^\/api\/forum\/posts\/([\w-]+)\/vote$/)) && m === 'PUT') return votePost(request, env, r[1]);
  if (p === '/api/forum/categories' && m === 'POST') return addCategory(request, env, url);
  if ((r = p.match(/^\/api\/forum\/categories\/([\w-]+)$/))) {
    if (m === 'PUT') return updateCategory(request, env, r[1]);
    if (m === 'DELETE') return deleteCategory(request, env, r[1]);
  }
  if (p === '/api/chat' && m === 'GET') return chatHome(request, env);
  if (p === '/api/chat/rooms' && m === 'POST') return chatAddRoom(request, env);
  if (p === '/api/chat/mentions' && m === 'GET') return chatMentions(request, env);
  if (p === '/api/chat/mentions' && m === 'POST') return readChatMentions(request, env);
  if ((r = p.match(/^\/api\/chat\/rooms\/([\w-]+)$/)) && m === 'PUT') return chatEditRoom(request, env, r[1]);
  if (p === '/api/chat/ws' && m === 'GET') return chatSocket(request, env, url);
  if ((r = p.match(/^\/api\/chat\/rooms\/([\w-]+)\/read$/)) && m === 'PUT') return chatRead(request, env, r[1]);
  if ((r = p.match(/^\/api\/chat\/rooms\/([\w-]+)\/messages$/))) {
    if (m === 'GET') return chatMessages(request, env, url, r[1]);
    if (m === 'POST') return chatSend(request, env, r[1]);
  }
  if ((r = p.match(/^\/api\/chat\/messages\/([\w-]+)$/))) {
    if (m === 'PUT') return chatUpdate(request, env, r[1]);
    if (m === 'DELETE') return chatDelete(request, env, r[1]);
  }
  if ((r = p.match(/^\/api\/chat\/messages\/([\w-]+)\/react$/)) && m === 'PUT') return chatReact(request, env, r[1]);
  if ((r = p.match(/^\/api\/chat\/mutes\/([\w-]+)$/)) && m === 'PUT') return chatMute(request, env, r[1]);
  if (p === '/api/hit' && m === 'POST') return hit(request, env, url);
  if (p === '/api/me/updates' && m === 'PUT') return setUpdates(request, env);
  if (p === '/api/unsubscribe' && (m === 'GET' || m === 'POST')) return unsubscribe(request, env, url);
  if (p === '/api/admin/announce' && m === 'GET') return announceInfo(request, env);
  if (p === '/api/admin/announce' && m === 'POST') return announce(request, env, url);
  if (p === '/api/images' && m === 'POST') return uploadImage(request, env);
  if ((r = p.match(/^\/api\/images\/([\w-]+)$/)) && m === 'GET') return getImage(request, env, r[1]);
  if (p === '/api/paint-photos' && m === 'GET') return json({ photos: (await paintPhotos(env, url.searchParams.get('paint') || '', 24)) || [] });
  if (p === '/api/reviews/spec' && m === 'GET') return json({ spec: REVIEW, photos: REVIEW_PHOTOS });
  if (p === '/api/gear' && m === 'GET') return listGear(request, env);
  if (p === '/api/gear' && m === 'POST') return suggestGear(request, env);
  if (p === '/api/admin/gear' && m === 'GET') return adminGear(request, env);
  if ((r = p.match(/^\/api\/admin\/gear\/([\w-]+)$/)) && m === 'PUT') return adminGearAct(request, env, r[1]);
  if (p === '/api/swatches' && m === 'GET') return getSwatches(request, env, url);
  if (p === '/api/swatches' && m === 'POST') return addSwatch(request, env, url);
  if ((r = p.match(/^\/api\/swatches\/([\w-]+)$/)) && m === 'DELETE') return deleteSwatch(request, env, r[1]);
  if (p === '/api/reports' && m === 'POST') return addReport(request, env, url);
  if (p === '/api/admin/moderation' && m === 'GET') return moderation(request, env);
  if ((r = p.match(/^\/api\/admin\/images\/([\w-]+)$/))) {
    if (m === 'PUT') return hideImage(request, env, r[1]);
    if (m === 'DELETE') return adminDeleteImage(request, env, r[1]);
  }
  if ((r = p.match(/^\/api\/admin\/users\/([\w-]+)$/)) && m === 'PUT') return blockUser(request, env, r[1]);
  if ((r = p.match(/^\/api\/admin\/reports\/([\w-]+)$/)) && m === 'PUT') return resolveReport(request, env, r[1]);
  return json({ error: 'Not found' }, 404);
}

/* ---------- helpers ---------- */

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const now = () => Date.now();
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });

async function getJSON(u, token) {
  const r = await fetch(u, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': 'painters-desk' } });
  if (!r.ok) throw new Error(`Profile request failed: ${r.status}`);
  return r.json();
}

function cookies(request) {
  const out = {};
  (request.headers.get('Cookie') || '').split(';').forEach(c => {
    const i = c.indexOf('=');
    if (i > 0) out[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim());
  });
  return out;
}

function setCookie(url, name, value, { maxAge, path = '/', sameSite = 'Lax' } = {}) {
  const https = url.protocol === 'https:';
  // SameSite=None (only over https) lets the cookie ride on a cross-site form post, which is how Apple returns.
  const ss = sameSite === 'None' && https ? 'None' : 'Lax';
  return `${name}=${encodeURIComponent(value)}; Path=${path}; HttpOnly; SameSite=${ss}; Max-Age=${maxAge}${https ? '; Secure' : ''}`;
}

function randomToken(bytes = 32) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sha256(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const adminEmails = env => (env.ADMIN_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);

// A user's picture: their uploaded icon if they chose one (and an admin hasn't hidden it), else the picture from
// their sign-in service. Blocked accounts show no picture at all.
const AVATAR = `CASE WHEN u.blocked = 1 THEN NULL
  WHEN u.avatar_image != '' AND NOT EXISTS (SELECT 1 FROM images i WHERE i.id = u.avatar_image AND i.hidden = 1) THEN '/api/images/' || u.avatar_image
  ELSE u.avatar END`;

// Requests that bundle several replies (GET /api/me?boot=1) look the signed-in user up once and share it.
const BOOT_USER = new WeakMap();
async function currentUser(request, env) {
  if (BOOT_USER.has(request)) return BOOT_USER.get(request);
  const token = cookies(request)[SESSION_COOKIE];
  if (!token) return null;
  // dm/dm_mail (message settings) come with migration 0015.
  // forum_mail comes with migration 0018.
  const msg = await hasMessages(env), fnd = await hasFindable(env), frm = await hasForum(env), seen = await hasSchema(env, 'users.last_seen'), nts = await hasNotes(env);
  const row = await env.DB.prepare(
    `SELECT u.id, u.name, u.email, u.email_verified, ${AVATAR} AS avatar, u.avatar AS provider_avatar, u.avatar_image, u.bio, u.link, u.favourites, u.updates, u.updates_asked, u.blocked, u.created_at${msg ? ', u.dm, u.dm_mail' : ''}${fnd ? ', u.findable' : ''}${frm ? ', u.forum_mail' : ''}${seen ? ', u.last_seen' : ''}${nts ? ', u.notes_seen, u.notes_off, u.digest' : ''}
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`
  ).bind(await sha256(token), now()).first();
  if (!row) return null;
  if (seen) {
    // Returning users for the daily report (migration 0027): the first signed-in request of each UTC day stamps
    // last_seen and counts one more day seen, so this writes at most once a day per account.
    const t = now(), today = t - t % 86400000;
    if (!(row.last_seen >= today)) {
      try { await env.DB.prepare('UPDATE users SET last_seen = ?, seen_days = seen_days + 1 WHERE id = ? AND (last_seen IS NULL OR last_seen < ?)').bind(t, row.id, today).run(); }
      catch (e) { console.error('last_seen update failed', e); }
      // The visit before this one, for the "New since your last visit" note. Only the first request of the day
      // (the page's /api/me?boot=1) sees it; the page keeps it for the rest of the day.
      if (row.last_seen) row.prev_seen = row.last_seen;
    }
    delete row.last_seen;
  }
  // Only a verified email can grant admin rights, so typing someone's address at sign-up gains nothing.
  row.admin = !!row.email && !!row.email_verified && adminEmails(env).includes(row.email.toLowerCase());
  row.email_verified = !!row.email_verified;
  row.updates = !!row.updates;
  row.updates_asked = !!row.updates_asked;
  row.blocked = !!row.blocked;
  if (msg) { row.dm = !!row.dm; row.dm_mail = !!row.dm_mail; }
  if (fnd) row.findable = !!row.findable;
  if (nts) { row.digest = !!row.digest; row.notes_off = row.notes_off ? row.notes_off.split(',') : []; }
  if (frm) row.forum_mail = !!row.forum_mail;
  row.favourites = JSON.parse(row.favourites || '[]');
  return withLinks(row);
}

async function requireUser(request, env) {
  const u = await currentUser(request, env);
  if (!u) throw new HttpError(401, 'Please sign in');
  return u;
}

async function body(request) {
  try { return await request.json(); } catch { throw new HttpError(400, 'Expected JSON'); }
}

function str(v, max, field, { required = false } = {}) {
  const s = typeof v === 'string' ? v.trim() : '';
  if (required && !s) throw new HttpError(400, `${field} is required`);
  if (s.length > max) throw new HttpError(400, `${field} is too long (max ${max} characters)`);
  return s;
}

function paintKeys(v, max) {
  if (!Array.isArray(v)) return [];
  const keys = [...new Set(v.filter(k => typeof k === 'string' && k.length > 0 && k.length <= 120))];
  if (keys.length > max) throw new HttpError(400, `Too many paints (max ${max})`);
  return keys;
}

// Only allow a return path on this site, so sign-in can't be used to bounce visitors elsewhere.
// Browsers read a backslash as a slash, so '/\evil.example' counts as another site and is refused too.
const safeReturn = r => {
  if (typeof r !== 'string' || !r.startsWith('/') || /[\\\s]/.test(r)) return '/';
  try {
    const u = new URL(r, 'https://same.invalid');
    return u.origin === 'https://same.invalid' ? r : '/';
  } catch { return '/'; }
};

/* ---------- accounts ---------- */

async function me(request, env, url) {
  const user = await currentUser(request, env);
  const providers = Object.entries(PROVIDERS).filter(([, p]) => p.id(env) && p.secret(env)).map(([k, p]) => ({ id: k, label: p.label }));
  // ?boot=1 (the site's first call on every page load): a signed-in user also gets their collection, wheel, mixes,
  // shopping list, chat rooms and blocked painters in this one reply, each looked up side by side. The page used to
  // ask for these one request after another, and every request is a trip to the database.
  let boot = null;
  if (user && url?.searchParams.get('boot') === '1') {
    BOOT_USER.set(request, Promise.resolve(user));
    const part = f => f(request, env).then(r => r.ok ? r.json() : null).catch(() => null);
    boot = Promise.all([part(getCollection), part(getWheel), part(getMixes), part(getWants), part(chatHome), part(listBlocks), part(getCustom), noteCount(env, user).catch(() => null)])
      .then(([collection, wheel, mixes, wants, chat, blocks, custom, notes]) => ({ collection, wheel, mixes, wants, chat, blocks, custom, notes }));
  }
  let logins = [];
  if (user) logins = (await env.DB.prepare('SELECT provider FROM identities WHERE user_id = ?').bind(user.id).all()).results.map(r => r.provider);
  // messages: the Messages pages work (migration 0015).
  // forum: the Forum pages work (migration 0018). chat: the Chat page works (migration 0019).
  // forum is off for everyone, admins included, until FORUM_OPEN is set to 1 (paused 2026-10-31, hidden from admins too 2026-11-19).
  // msgPhotos: photos can be sent in Messages (migration 0023).
  const notes = await hasNotes(env), messages = await hasMessages(env), msgPhotos = messages && await hasMsgPhotos(env), cmPhotos = await hasCmPhotos(env), follows = await hasFollows(env), forum = await hasForum(env) && forumOpen(env, user), chat = await hasChat(env);
  // Email + password sign-up is always available; logins includes 'email' once a password is set.
  // mail: confirmation and password-reset emails can be sent.
  return json({ user, logins, providers, passwords: true, mail: mailReady(env), notes, messages, msgPhotos, cmPhotos, follows, forum, chat, devLogin: devOn(env, url), autoDev: devOn(env, url) && env.PREVIEW === '1', ...(boot ? { boot: await boot } : {}) });
}

async function sessionCookie(env, url, userId) {
  const token = randomToken();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), userId, now() + SESSION_DAYS * 864e5).run();
  return setCookie(url, SESSION_COOKIE, token, { maxAge: SESSION_DAYS * 86400 });
}

async function startSession(env, url, userId, returnTo) {
  const headers = new Headers({ Location: safeReturn(returnTo) });
  headers.append('Set-Cookie', await sessionCookie(env, url, userId));
  headers.append('Set-Cookie', setCookie(url, OAUTH_COOKIE, '', { maxAge: 0, path: '/api/auth' }));
  return new Response(null, { status: 302, headers });
}

// Find or create the account for an external login. First sign-in creates the account automatically;
// a new login method joins an existing account when signed in already, or when the verified email matches.
async function upsertIdentity(env, request, provider, prof, linkId = null) {
  const ident = await env.DB.prepare('SELECT user_id FROM identities WHERE provider = ? AND provider_id = ?').bind(provider, prof.id).first();
  if (ident) {
    await env.DB.prepare('UPDATE users SET avatar = COALESCE(?, avatar) WHERE id = ?').bind(prof.avatar, ident.user_id).run();
    return ident.user_id;
  }
  const t = now(), stmts = [];
  const signedIn = linkId ? { id: linkId } : await currentUser(request, env);
  let userId = signedIn?.id;
  if (!userId && prof.email) {
    const byEmail = await env.DB.prepare('SELECT id, email_verified FROM users WHERE email = ? COLLATE NOCASE').bind(prof.email).first();
    userId = byEmail?.id;
    // The account's email was typed in at sign-up and never confirmed, so whoever set its password may not own
    // that address. The verified owner gets the account: the old password and its sessions are removed,
    // and they can set a new password from the account page.
    if (byEmail && !byEmail.email_verified) stmts.push(
      env.DB.prepare('DELETE FROM passwords WHERE user_id = ?').bind(userId),
      env.DB.prepare("DELETE FROM identities WHERE user_id = ? AND provider = 'email'").bind(userId),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
    );
  }
  // A sign-in service confirming the account's own email marks it verified.
  if (userId && prof.email) stmts.push(env.DB.prepare('UPDATE users SET email_verified = 1 WHERE id = ? AND email = ? COLLATE NOCASE').bind(userId, prof.email));
  if (!userId) {
    userId = crypto.randomUUID();
    stmts.push(env.DB.prepare('INSERT INTO users (id, name, email, avatar, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(userId, (prof.name || 'Painter').slice(0, 60), prof.email, prof.avatar, t));
  }
  stmts.push(env.DB.prepare('INSERT INTO identities (provider, provider_id, user_id, email, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(provider, prof.id, userId, prof.email, t));
  await env.DB.batch(stmts);
  return userId;
}

async function oauthStart(request, env, url, name) {
  const p = PROVIDERS[name];
  if (!p || !p.id(env) || !p.secret(env)) throw new HttpError(404, 'Unknown sign-in method');
  const state = randomToken(16);
  const q = new URLSearchParams({
    client_id: p.id(env), redirect_uri: `${url.origin}/api/auth/callback/${name}`,
    response_type: 'code', scope: p.scope, state, ...(p.extra || {}),
  });
  const ret = safeReturn(url.searchParams.get('return'));
  // The iPhone app signs in through a system browser sheet, which has its own cookies, so it passes a PKCE-style
  // challenge (app=) and, when adding a sign-in to an account, a one-time link token from /api/auth/link-token.
  const app = url.searchParams.get('app') || '';
  if (app && !/^[\w-]{43}$/.test(app)) throw new HttpError(400, 'Bad app sign-in request');
  let linkId = url.searchParams.get('link') ? await takeToken(env, url.searchParams.get('link'), 'linkreq') : null;
  // Apple returns by a cross-site form post that carries no session cookie, so the signed-in account is remembered
  // against this state instead (never in the cookie, which the browser could change).
  if (!linkId && (app || p.formPost)) linkId = (await currentUser(request, env))?.id || null;
  if (linkId) await putToken(env, state, linkId, 'link', '', 600);
  return new Response(null, {
    status: 302,
    headers: {
      Location: `${p.authorize}?${q}`,
      'Set-Cookie': setCookie(url, OAUTH_COOKIE, `${state}|${name}|${ret}|${app}`, { maxAge: 600, path: '/api/auth', sameSite: p.formPost ? 'None' : 'Lax' }),
    },
  });
}

async function oauthCallback(request, env, url, name) {
  const p = PROVIDERS[name];
  if (!p || !p.id(env)) throw new HttpError(404, 'Unknown sign-in method');
  const form = request.method === 'POST' ? await request.formData().catch(() => new FormData()) : null;
  const param = k => (form ? form.get(k) : url.searchParams.get(k)) || '';
  const [state, prov, ret, app] = (cookies(request)[OAUTH_COOKIE] || '').split('|');
  if (param('error')) return Response.redirect(`${url.origin}/#/account?error=cancelled`, 302);
  if (!state || state !== param('state') || prov !== name) throw new HttpError(400, 'Sign-in expired, please try again');
  const tr = await fetch(p.token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({
      client_id: p.id(env), client_secret: p.clientSecret ? await p.clientSecret(env) : p.secret(env), code: param('code'),
      grant_type: 'authorization_code', redirect_uri: `${url.origin}/api/auth/callback/${name}`,
    }),
  });
  const tok = await tr.json().catch(() => ({}));
  if (!tok.access_token) throw new HttpError(400, 'Sign-in failed, please try again');
  const prof = await p.profile(tok.access_token, tok, env, form);
  const linkId = await takeToken(env, state, 'link');
  const userId = await upsertIdentity(env, request, name, prof, linkId);
  if (prof.refresh) await env.DB.prepare('UPDATE identities SET refresh_token = ? WHERE provider = ? AND provider_id = ?')
    .bind(prof.refresh, name, prof.id).run().catch(e => console.error('refresh_token not saved', e.message));
  if (!app) return startSession(env, url, userId, ret);
  // iPhone app: hand a one-time code back to the app, which swaps it (with its verifier) in its own web view.
  const code = randomToken();
  await putToken(env, code, userId, 'app', app, 120);
  const back = new URLSearchParams({ code, return: ret || '/' });
  return new Response(null, { status: 302, headers: {
    Location: `${APP_SCHEME}://auth?${back}`,
    'Set-Cookie': setCookie(url, OAUTH_COOKIE, '', { maxAge: 0, path: '/api/auth' }),
  } });
}

/* ---------- iPhone app sign-in hand-off ---------- */
const APP_SCHEME = 'paintersdesk';

// One-time tokens live in email_tokens (only a hash is stored); 'email' holds the app's PKCE challenge for 'app' codes.
async function putToken(env, token, userId, kind, extra, seconds) {
  const t = now();
  await env.DB.prepare('INSERT INTO email_tokens (token_hash, user_id, kind, email, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(await sha256(token), userId, kind, extra, t + seconds * 1000, t).run();
}
async function takeToken(env, token, kind, check) {
  if (!token) return null;
  const h = await sha256(String(token));
  const row = await env.DB.prepare('SELECT user_id, email, expires_at FROM email_tokens WHERE token_hash = ? AND kind = ?').bind(h, kind).first();
  if (!row) return null;
  await env.DB.prepare('DELETE FROM email_tokens WHERE token_hash = ?').bind(h).run();
  if (row.expires_at < now()) return null;
  if (check && !(await check(row.email))) return null;
  return row.user_id;
}

// Signed in inside the app and adding another sign-in: the browser sheet can't see the app's session, so the app
// asks for a short-lived token that names this account and passes it to /api/auth/login/<name>?link=.
async function linkToken(request, env) {
  const u = await requireUser(request, env);
  const token = randomToken();
  await putToken(env, token, u.id, 'linkreq', '', 300);
  return json({ token });
}

// The app opens /api/auth/app?code=…&verifier=… in its web view; the code only works with the verifier whose
// SHA-256 the app sent at the start, so another app that grabs the paintersdesk:// link can't use it.
async function appSignIn(request, env, url) {
  const verifier = url.searchParams.get('verifier') || '';
  const userId = await takeToken(env, url.searchParams.get('code'), 'app', async challenge => {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    return b64url(d) === challenge;
  });
  if (!userId) return Response.redirect(`${url.origin}/#/account?error=expired`, 302);
  return startSession(env, url, userId, url.searchParams.get('return'));
}

const b64url = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));

/* ---------- Sign in with Apple ---------- */
// Secrets (Worker runtime Variables and Secrets): APPLE_CLIENT_ID = the Services ID, APPLE_TEAM_ID, APPLE_KEY_ID and
// APPLE_PRIVATE_KEY = the whole .p8 file. The client secret is an ES256 JWT that Apple accepts for up to 6 months; we make a fresh 5-minute one.
async function appleClientSecret(env) {
  const pem = String(env.APPLE_PRIVATE_KEY).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), c => c.charCodeAt(0)), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = o => b64url(new TextEncoder().encode(JSON.stringify(o)));
  const iat = Math.floor(Date.now() / 1000);
  const head = `${enc({ alg: 'ES256', kid: env.APPLE_KEY_ID })}.${enc({ iss: env.APPLE_TEAM_ID, iat, exp: iat + 300, aud: 'https://appleid.apple.com', sub: env.APPLE_CLIENT_ID })}`;
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(head));
  return `${head}.${b64url(sig)}`;
}

// Checks the id_token's signature against Apple's published keys, and that it is for this site and still current.
async function verifyAppleIdToken(env, idToken) {
  const [h, b, s] = String(idToken || '').split('.');
  if (!s) throw new HttpError(400, 'Sign-in failed, please try again');
  const head = JSON.parse(new TextDecoder().decode(unb64url(h)));
  const claims = JSON.parse(new TextDecoder().decode(unb64url(b)));
  const keys = (await (await fetch('https://appleid.apple.com/auth/keys')).json()).keys || [];
  const jwk = keys.find(k => k.kid === head.kid);
  if (!jwk || head.alg !== 'RS256') throw new HttpError(400, 'Sign-in failed, please try again');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64url(s), new TextEncoder().encode(`${h}.${b}`));
  if (!ok || claims.iss !== 'https://appleid.apple.com' || claims.aud !== env.APPLE_CLIENT_ID || claims.exp * 1000 < Date.now())
    throw new HttpError(400, 'Sign-in failed, please try again');
  return claims;
}

// Apple requires apps to revoke their Sign in with Apple tokens when the account is deleted.
async function revokeApple(env, userId) {
  if (!PROVIDERS.apple.secret(env)) return;
  let rows = [];
  try { rows = (await env.DB.prepare("SELECT refresh_token FROM identities WHERE user_id = ? AND provider = 'apple' AND refresh_token IS NOT NULL").bind(userId).all()).results; } catch { return; }
  for (const r of rows) {
    await fetch('https://appleid.apple.com/auth/revoke', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: env.APPLE_CLIENT_ID, client_secret: await appleClientSecret(env), token: r.refresh_token, token_type_hint: 'refresh_token' }),
    }).catch(e => console.error('Apple revoke failed', e.message));
  }
}

// Local development only: sign in as a named test user without any OAuth keys. Enabled by DEV_LOGIN=1 in .dev.vars.
// &email=… acts like a sign-in service that verified that email, to try account linking.
// Dev sign-in: local testing (DEV_LOGIN=1 in .dev.vars) and PR test sites (previews.vars in wrangler.jsonc, with
// PREVIEW=1 signing visitors in on their own as a shared test account). Never on the live site, even if the
// variable were set there by mistake: the live host names are refused here.
const LIVE_HOST = /(^|\.)paintersdesk\.com$|^painters-desk\.aktabletopstudio\.workers\.dev$/i;
const devOn = (env, url) => env.DEV_LOGIN === '1' && !LIVE_HOST.test(url.hostname);
async function devLogin(request, env, url) {
  if (!devOn(env, url)) throw new HttpError(404, 'Not found');
  const name = str(url.searchParams.get('name') || 'Test Painter', 60, 'Name');
  const userId = await upsertIdentity(env, request, 'dev', { id: name.toLowerCase(), name, email: url.searchParams.get('email') || null, avatar: null });
  return startSession(env, url, userId, url.searchParams.get('return'));
}

async function logout(request, env, url) {
  const token = cookies(request)[SESSION_COOKIE];
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  return json({ ok: true }, 200, { 'Set-Cookie': setCookie(url, SESSION_COOKIE, '', { maxAge: 0 }) });
}

/* ---------- email + password accounts ---------- */

// PBKDF2 via Web Crypto at 100,000 rounds, the most Workers allow (about 20 ms of CPU, fine on the Workers Paid plan).
// The count is stored with each hash, and a sign-in re-hashes older passwords at the current count.
const PBKDF2_ITER = 100000;
const MAX_FAILED = 10, LOCK_MINUTES = 15;
const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function pbkdf2(password, salt, iter) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2-sha256$${PBKDF2_ITER}$${b64(salt)}$${b64(await pbkdf2(password, salt, PBKDF2_ITER))}`;
}

async function checkPassword(password, stored) {
  const [, iter, salt, hash] = stored.split('$');
  const got = await pbkdf2(password, unb64(salt), +iter), want = unb64(hash);
  let diff = got.length ^ want.length;
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i];
  return diff === 0;
}

function cleanEmail(v) {
  const e = str(v, 200, 'Email', { required: true }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new HttpError(400, 'Please enter a valid email address');
  return e;
}

function cleanPassword(v) {
  const pw = typeof v === 'string' ? v : '';
  if (pw.length < 8) throw new HttpError(400, 'Password must be at least 8 characters');
  if (pw.length > 200) throw new HttpError(400, 'Password is too long (max 200 characters)');
  return pw;
}

function cleanName(v) {
  const n = str(v, 40, 'Display name', { required: true }).replace(/\s+/g, ' ');
  if (n.length < 2) throw new HttpError(400, 'Display name must be at least 2 characters');
  return n;
}

const emailTaken = (env, email, exceptId = '') =>
  env.DB.prepare('SELECT 1 FROM users WHERE email = ? COLLATE NOCASE AND id != ?').bind(email, exceptId).first();

// Create an account with email + password. There is no confirmation email yet, so the email stays unverified
// until a sign-in service such as Google confirms it.
async function register(request, env, url) {
  const b = await body(request);
  const email = cleanEmail(b.email), password = cleanPassword(b.password), name = cleanName(b.name);
  if (await emailTaken(env, email)) throw new HttpError(409, 'An account already uses this email. Sign in instead; if you used Google, sign in with it and add a password from your account page.');
  const userId = crypto.randomUUID(), t = now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO users (id, name, email, avatar, created_at, email_verified, updates, updates_asked, unsub) VALUES (?, ?, ?, NULL, ?, 0, ?, ?, ?)')
      .bind(userId, name, email, t, b.updates === true ? 1 : 0, b.updates === true ? 1 : 0, randomToken()),
    env.DB.prepare("INSERT INTO identities (provider, provider_id, user_id, email, created_at) VALUES ('email', ?, ?, ?, ?)").bind(email, userId, email, t),
    env.DB.prepare('INSERT INTO passwords (user_id, hash, updated_at) VALUES (?, ?, ?)').bind(userId, await hashPassword(password), t),
  ]);
  const sent = await sendVerify(env, url, userId, email).then(() => true, e => (console.error(e), false));
  return json({ ok: true, verifySent: sent }, 201, { 'Set-Cookie': await sessionCookie(env, url, userId) });
}

async function passwordLogin(request, env, url) {
  const b = await body(request);
  const email = cleanEmail(b.email), password = typeof b.password === 'string' ? b.password.slice(0, 200) : '';
  const row = await env.DB.prepare(
    "SELECT p.user_id, p.hash, p.failed, p.locked_until FROM identities i JOIN passwords p ON p.user_id = i.user_id WHERE i.provider = 'email' AND i.provider_id = ?"
  ).bind(email).first();
  if (row && row.locked_until > now()) throw new HttpError(429, `Too many wrong passwords. Please try again in ${LOCK_MINUTES} minutes.`);
  // Hash even when there is no such account, so the response time doesn't reveal which emails exist.
  const ok = row ? await checkPassword(password, row.hash) : (await hashPassword(password), false);
  if (!ok) {
    if (row) {
      const failed = row.failed + 1, lock = failed >= MAX_FAILED;
      await env.DB.prepare('UPDATE passwords SET failed = ?, locked_until = ? WHERE user_id = ?')
        .bind(lock ? 0 : failed, lock ? now() + LOCK_MINUTES * 60000 : 0, row.user_id).run();
    }
    throw new HttpError(401, 'Wrong email or password');
  }
  if (+row.hash.split('$')[1] !== PBKDF2_ITER)
    await env.DB.prepare('UPDATE passwords SET hash = ?, failed = 0 WHERE user_id = ?').bind(await hashPassword(password), row.user_id).run();
  else if (row.failed) await env.DB.prepare('UPDATE passwords SET failed = 0 WHERE user_id = ?').bind(row.user_id).run();
  return json({ ok: true }, 200, { 'Set-Cookie': await sessionCookie(env, url, row.user_id) });
}

// Add a password to an account (e.g. one made with Google), or change it. Changing needs the current password.
// Accounts with no email on file give one here.
async function setPassword(request, env) {
  const u = await requireUser(request, env), b = await body(request);
  const password = cleanPassword(b.password), t = now();
  const old = await env.DB.prepare('SELECT hash FROM passwords WHERE user_id = ?').bind(u.id).first();
  if (old && !(await checkPassword(typeof b.current === 'string' ? b.current : '', old.hash))) throw new HttpError(400, 'Current password is wrong');
  const stmts = [env.DB.prepare('INSERT INTO passwords (user_id, hash, updated_at) VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET hash = excluded.hash, failed = 0, locked_until = 0, updated_at = excluded.updated_at')
    .bind(u.id, await hashPassword(password), t)];
  let email = u.email?.toLowerCase();
  let newEmail = false;
  if (!email) {
    email = cleanEmail(b.email);
    if (await emailTaken(env, email, u.id)) throw new HttpError(409, 'Another account already uses this email');
    stmts.push(env.DB.prepare('UPDATE users SET email = ?, email_verified = 0 WHERE id = ?').bind(email, u.id));
    newEmail = true;
  }
  if (await env.DB.prepare("SELECT 1 FROM identities WHERE provider = 'email' AND provider_id = ? AND user_id != ?").bind(email, u.id).first())
    throw new HttpError(409, 'Another account already uses this email');
  stmts.push(env.DB.prepare("DELETE FROM identities WHERE user_id = ? AND provider = 'email'").bind(u.id),
    env.DB.prepare("INSERT INTO identities (provider, provider_id, user_id, email, created_at) VALUES ('email', ?, ?, ?, ?)").bind(email, u.id, email, t));
  await env.DB.batch(stmts);
  if (newEmail) await sendVerify(env, new URL(request.url), u.id, email).catch(e => console.error(e));
  return json({ ok: true });
}

/* ---------- emails: confirm address, reset password ---------- */

// Sent from MAIL_FROM through Cloudflare Email Sending when the Worker has an EMAIL send_email binding
// (Workers Paid plan), else through Resend (resend.com) with the RESEND_API_KEY secret.
// With DEV_LOGIN=1 and neither, emails are printed to the wrangler dev console instead.
const mailReady = env => !!((env.EMAIL || env.RESEND_API_KEY) && env.MAIL_FROM) || env.DEV_LOGIN === '1';
const VERIFY_HOURS = 48, RESET_MINUTES = 60, RESEND_WAIT = 60000;

// Emails use the site's default Japanese Ink look: washi-paper page, cream card with a thin ink edge and a red band,
// brush-serif title, ink-black button. Tables and inline styles only, since many mail apps ignore <style> and web fonts.
const MAIL_INK = '#16161a', MAIL_RED = '#c0332a', MAIL_MUT = '#5d564a', MAIL_LINK = `color:${MAIL_RED}`;
const MAIL_HEAD = "'Zen Old Mincho',Georgia,'Times New Roman',serif", MAIL_BODY = "Rubik,'Segoe UI',Helvetica,Arial,sans-serif";
const mailButton = (link, label) => `<a href="${link}" style="display:inline-block;background:${MAIL_INK};color:#fbf8f0;font-family:${MAIL_HEAD};font-weight:700;font-size:16px;text-decoration:none;padding:11px 20px;border:1px solid ${MAIL_INK};border-radius:2px;box-shadow:0 2px 0 rgba(22,22,26,.85)">${label}</a>`;
function mailShell(origin, inner, foot = '') {
  return `<!doctype html><html><head><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head><body style="margin:0;padding:0;background:#f2ebdb">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f2ebdb" style="background:#f2ebdb"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 0 16px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:12px"><img src="${origin}/icons/email-ink.png" width="48" height="48" alt="" style="display:block"></td>
<td style="font-family:${MAIL_HEAD};font-weight:700;font-size:24px;color:${MAIL_INK};border-bottom:3px solid ${MAIL_INK};padding-bottom:4px">The Painters Desk</td></tr></table></td></tr>
<tr><td bgcolor="#fbf8f0" style="background:#fbf8f0;border:1px solid #2e2e32;border-radius:2px;box-shadow:0 1px 0 rgba(22,22,26,.5),0 14px 30px -12px rgba(22,22,26,.28);overflow:hidden">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td height="4" style="height:4px;line-height:4px;font-size:0;background:${MAIL_RED}">&nbsp;</td></tr></table>
<div style="padding:20px 24px 24px;font-family:${MAIL_BODY};font-size:16px;line-height:1.55;color:${MAIL_INK}">${inner}</div></td></tr>
<tr><td style="padding:18px 6px 0;font-family:${MAIL_BODY};font-size:12px;line-height:1.5;color:${MAIL_MUT}">${foot}${foot ? '<br>' : ''}© AK Tabletop Studio · <a href="${origin}" style="${MAIL_LINK}">paintersdesk.com</a></td></tr>
</table></td></tr></table></body></html>`;
}

async function sendMail(env, to, subject, text, link, button, replyTo = '') {
  const html = mailShell(new URL(link).origin, `${text.split('\n\n').map(p => `<p style="margin:0 0 14px">${htmlEsc(p)}</p>`).join('')}
<p style="margin:20px 0 16px">${mailButton(link, button)}</p>
<p style="margin:0;color:${MAIL_MUT};font-size:13px;word-break:break-all">Or copy this link: <a href="${link}" style="${MAIL_LINK}">${link}</a></p>`);
  if (env.EMAIL && env.MAIL_FROM) {
    try { await env.EMAIL.send({ from: env.MAIL_FROM, to, subject, text: `${text}\n\n${button}: ${link}`, html, ...(replyTo ? { replyTo } : {}) }); }
    catch (e) { console.error('Email Sending error', e); throw new HttpError(502, "Couldn't send the email, please try again later"); }
    return;
  }
  if (!env.RESEND_API_KEY) {
    if (env.DEV_LOGIN !== '1') throw new HttpError(503, 'Email is not set up on this server yet');
    console.log(`[dev email] to ${to}: ${subject}\n${link}`);
    return;
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text: `${text}\n\n${button}: ${link}`, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  if (!r.ok) {
    console.error('Resend error', r.status, await r.text().catch(() => ''));
    throw new HttpError(502, "Couldn't send the email, please try again later");
  }
}

// Make a one-time link token, replacing any earlier one of the same kind. Returns null if one was made under a minute ago.
async function newToken(env, userId, kind, email, ms) {
  const last = await env.DB.prepare('SELECT MAX(created_at) AS t FROM email_tokens WHERE user_id = ? AND kind = ?').bind(userId, kind).first();
  if (last?.t && now() - last.t < RESEND_WAIT) return null;
  const token = randomToken(), t = now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM email_tokens WHERE user_id = ? AND kind = ?').bind(userId, kind),
    env.DB.prepare('INSERT INTO email_tokens (token_hash, user_id, kind, email, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(await sha256(token), userId, kind, email, t + ms, t),
  ]);
  return token;
}

async function sendVerify(env, url, userId, email) {
  if (!mailReady(env)) return false;
  const token = await newToken(env, userId, 'verify', email, VERIFY_HOURS * 3600000);
  if (!token) throw new HttpError(429, 'We just sent one. Please wait a minute before asking again.');
  await sendMail(env, email, 'Confirm your email for The Painters Desk',
    `Welcome to The Painters Desk! Please confirm this is your email address.\n\nThe link works for ${VERIFY_HOURS} hours. If you didn't create an account, you can ignore this email.`,
    `${url.origin}/api/auth/verify?t=${token}`, 'Confirm my email');
  return true;
}

async function resendVerify(request, env, url) {
  const u = await requireUser(request, env);
  if (!u.email) throw new HttpError(400, 'There is no email on your account');
  if (u.email_verified) return json({ ok: true, already: true });
  if (!mailReady(env)) throw new HttpError(503, 'Email is not set up on this server yet');
  await sendVerify(env, url, u.id, u.email.toLowerCase());
  return json({ ok: true });
}

async function useToken(env, token, kind) {
  if (typeof token !== 'string' || !token || token.length > 100) return null;
  const row = await env.DB.prepare('SELECT user_id, email, expires_at FROM email_tokens WHERE token_hash = ? AND kind = ?').bind(await sha256(token), kind).first();
  if (!row || row.expires_at < now()) return null;
  return row;
}

// The link in the confirmation email. Opens the account page with a message either way.
async function verifyEmail(env, url) {
  const row = await useToken(env, url.searchParams.get('t'), 'verify');
  if (!row) return Response.redirect(`${url.origin}/#/account?verify=expired`, 302);
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET email_verified = 1 WHERE id = ? AND email = ? COLLATE NOCASE').bind(row.user_id, row.email),
    env.DB.prepare("DELETE FROM email_tokens WHERE user_id = ? AND kind = 'verify'").bind(row.user_id),
  ]);
  return Response.redirect(`${url.origin}/#/account?verify=done`, 302);
}

// Always answers the same way, so it can't be used to find out which emails have accounts.
async function forgotPassword(request, env, url) {
  const email = cleanEmail((await body(request)).email);
  if (!mailReady(env)) throw new HttpError(503, 'Password reset emails are not set up yet');
  const u = await env.DB.prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE').bind(email).first();
  if (u) {
    const token = await newToken(env, u.id, 'reset', email, RESET_MINUTES * 60000);
    if (token) await sendMail(env, email, 'Reset your Painters Desk password',
      `Someone asked to reset the password for your Painters Desk account. If it was you, choose a new password with the button below.\n\nThe link works for ${RESET_MINUTES} minutes and only once. If you didn't ask for this, you can ignore this email and your password stays the same.`,
      `${url.origin}/#/reset/${token}`, 'Choose a new password');
  }
  return json({ ok: true });
}

// Opening the reset link proves the person owns the email, so this also confirms it.
// Every other session is signed out.
async function resetPassword(request, env, url) {
  const b = await body(request);
  const row = await useToken(env, b.token, 'reset');
  if (!row) throw new HttpError(400, 'This reset link has expired or was already used. Please ask for a new one.');
  const password = cleanPassword(b.password), t = now();
  const stmts = [
    env.DB.prepare("DELETE FROM email_tokens WHERE user_id = ? AND kind = 'reset'").bind(row.user_id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(row.user_id),
    env.DB.prepare('INSERT INTO passwords (user_id, hash, updated_at) VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET hash = excluded.hash, failed = 0, locked_until = 0, updated_at = excluded.updated_at')
      .bind(row.user_id, await hashPassword(password), t),
    env.DB.prepare('UPDATE users SET email_verified = 1 WHERE id = ? AND email = ? COLLATE NOCASE').bind(row.user_id, row.email),
  ];
  if (!(await env.DB.prepare("SELECT 1 FROM identities WHERE provider = 'email' AND provider_id = ? AND user_id != ?").bind(row.email, row.user_id).first()))
    stmts.push(env.DB.prepare("DELETE FROM identities WHERE user_id = ? AND provider = 'email'").bind(row.user_id),
      env.DB.prepare("INSERT INTO identities (provider, provider_id, user_id, email, created_at) VALUES ('email', ?, ?, ?, ?)").bind(row.email, row.user_id, row.email, t));
  await env.DB.batch(stmts);
  return json({ ok: true }, 200, { 'Set-Cookie': await sessionCookie(env, url, row.user_id) });
}

/* ---------- profiles ---------- */

// users.link holds a painter's social links, one per line, so an older single link is a one-item list.
// Replies carry them as links; link stays the first one for pages cached from before the list.
const PROFILE_LINKS = 8;
function cleanLinks(v) {
  const links = [...new Set(v.map(l => str(l, 300, 'Link')).filter(Boolean))];
  if (links.length > PROFILE_LINKS) throw new HttpError(400, `Up to ${PROFILE_LINKS} links`);
  for (const l of links) if (!/^https?:\/\/\S+$/i.test(l)) throw new HttpError(400, 'Each link must be a web address starting with http:// or https://');
  return links;
}
// Older saves checked only the start of the link, so every line is checked again before it becomes a link.
const withLinks = row => { row.links = (row.link || '').split('\n').filter(l => /^https?:\/\//i.test(l)); row.link = row.links[0] || ''; return row; };

async function saveProfile(request, env) {
  const u = await requireUser(request, env), b = await body(request);
  // A page cached from before the list sends one link.
  const name = cleanName(b.name), bio = str(b.bio, 500, 'About you'), links = cleanLinks(Array.isArray(b.links) ? b.links : [b.link]);
  const favourites = paintKeys(b.favourites, 24);
  // icon: an uploaded image id, '' to go back to the sign-in picture, or left out to keep the current one.
  let icon = u.avatar_image;
  if (typeof b.icon === 'string' && b.icon !== icon) {
    if (b.icon && !IMAGE_ID.test(b.icon)) throw new HttpError(400, 'Bad icon');
    if (b.icon && u.blocked) throw new HttpError(403, 'This account has been blocked from adding pictures');
    if (b.icon) await checkImagesOwned(env, u, [b.icon]);
    icon = b.icon;
  }
  await env.DB.prepare('UPDATE users SET name = ?, bio = ?, link = ?, favourites = ?, avatar_image = ? WHERE id = ?')
    .bind(name, bio, links.join('\n'), JSON.stringify(favourites), icon, u.id).run();
  if (u.avatar_image && u.avatar_image !== icon) await deleteImages(env, [u.avatar_image]);
  return json({ user: await currentUser(request, env) });
}

// Anyone can see a profile: icon, name, bio, links, favourite paints and public recipes & tutorials. Never the email.
async function getProfile(request, env, id) {
  const p = await env.DB.prepare(`SELECT u.id, u.name, ${AVATAR} AS avatar, u.bio, u.link, u.favourites, u.blocked, u.created_at FROM users u WHERE u.id = ?`).bind(id).first();
  if (!p) throw new HttpError(404, 'Painter not found');
  // A blocked account's profile shows only its name.
  if (p.blocked) { p.bio = ''; p.link = ''; p.favourites = '[]'; }
  withLinks(p);
  const blocked = !!p.blocked;
  delete p.blocked;
  p.favourites = JSON.parse(p.favourites || '[]');
  const rows = (await env.DB.prepare(
    `SELECT r.*, u.name AS author_name, ${AVATAR} AS author_avatar,
       (SELECT COUNT(*) FROM comments c WHERE c.recipe_id = r.id) AS comment_count,
       (SELECT COUNT(*) FROM votes v WHERE v.recipe_id = r.id) AS vote_count
     FROM recipes r JOIN users u ON u.id = r.user_id WHERE r.user_id = ? AND r.visibility = 'public' AND r.kind != 'desk' ORDER BY r.updated_at DESC LIMIT 100`
  ).bind(id).all()).results;
  // Showcase: their models, newest first (the profile shows a page; the Community tab has the rest).
  const desk = blocked ? [] : (await env.DB.prepare(
    `SELECT r.*, u.name AS author_name, ${AVATAR} AS author_avatar,
       (SELECT COUNT(*) FROM comments c WHERE c.recipe_id = r.id) AS comment_count,
       (SELECT COUNT(*) FROM votes v WHERE v.recipe_id = r.id) AS vote_count
     FROM recipes r JOIN users u ON u.id = r.user_id WHERE r.user_id = ? AND r.visibility = 'public' AND r.kind = 'desk' ORDER BY r.created_at DESC LIMIT 61`
  ).bind(id).all()).results;
  const commission = blocked ? null : await commissionFor(env, id);
  // canMessage: shows the Message button. The checks that depend on who is asking happen when they open it.
  p.canMessage = !blocked && await hasMessages(env) && !!(await env.DB.prepare('SELECT dm FROM users WHERE id = ?').bind(id).first()).dm;
  p.follows = blocked ? null : await followInfo(env, id, await currentUser(request, env));
  return json({ profile: p, recipes: rows.map(listItem), desk: desk.slice(0, 60).map(listItem), deskMore: desk.length > 60, commission });
}

async function deleteAccount(request, env) {
  const u = await requireUser(request, env);
  await revokeApple(env, u.id);
  const imgs = (await env.DB.prepare('SELECT id FROM images WHERE user_id = ?').bind(u.id).all()).results.map(i => i.id);
  await deleteImages(env, imgs);
  const cmImgs = await commentImages(env, 'recipe_id IN (SELECT id FROM recipes WHERE user_id = ?)', [u.id]);
  try { await env.DB.prepare('DELETE FROM wants WHERE user_id = ?').bind(u.id).run(); } catch (e) { if (!noWants(e)) throw e; }
  // Child rows go first so this works whether or not D1 enforces the foreign keys.
  await env.DB.batch([
    env.DB.prepare('DELETE FROM comments WHERE user_id = ? OR recipe_id IN (SELECT id FROM recipes WHERE user_id = ?)').bind(u.id, u.id),
    env.DB.prepare('DELETE FROM votes WHERE user_id = ? OR recipe_id IN (SELECT id FROM recipes WHERE user_id = ?)').bind(u.id, u.id),
    env.DB.prepare('DELETE FROM saves WHERE user_id = ? OR recipe_id IN (SELECT id FROM recipes WHERE user_id = ?)').bind(u.id, u.id),
    env.DB.prepare('DELETE FROM recipes WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM collection WHERE user_id = ?').bind(u.id),
    ...(await hasSchema(env, 'collection_backups') ? [env.DB.prepare('DELETE FROM collection_backups WHERE user_id = ?').bind(u.id)] : []),
    ...(await hasSchema(env, 'backlog') ? [env.DB.prepare('DELETE FROM backlog WHERE user_id = ?').bind(u.id)] : []),
    ...(await hasSchema(env, 'wishlist_links') ? [env.DB.prepare('DELETE FROM wishlist_links WHERE user_id = ?').bind(u.id)] : []),
    ...(await hasSchema(env, 'my_gear') ? [env.DB.prepare('DELETE FROM my_gear WHERE user_id = ?').bind(u.id)] : []),
    ...(await hasSchema(env, 'custom_paints') ? [env.DB.prepare('DELETE FROM custom_paints WHERE user_id = ?').bind(u.id)] : []),
    ...(await hasSchema(env, 'paint_swatches') ? [env.DB.prepare('DELETE FROM paint_swatches WHERE user_id = ?').bind(u.id)] : []),
    ...(await hasCommissions(env) ? [
      env.DB.prepare('DELETE FROM commissions WHERE user_id = ?').bind(u.id),
      env.DB.prepare('DELETE FROM commission_messages WHERE painter_id = ? OR sender_id = ?').bind(u.id, u.id),
    ] : []),
    ...(await hasMessages(env) ? [
      env.DB.prepare('DELETE FROM messages WHERE conversation_id IN (SELECT id FROM conversations WHERE a_id = ?1 OR b_id = ?1)').bind(u.id),
      env.DB.prepare('DELETE FROM conversations WHERE a_id = ?1 OR b_id = ?1').bind(u.id),
      env.DB.prepare('DELETE FROM user_blocks WHERE user_id = ?1 OR blocked_id = ?1').bind(u.id),
    ] : []),
    ...(await hasFollows(env) ? [env.DB.prepare('DELETE FROM follows WHERE user_id = ?1 OR followed_id = ?1').bind(u.id)] : []),
    // Forum: replies go. Threads nobody else replied to go entirely; the others keep their replies, with the opening post deleted.
    ...(await hasForum(env) ? [
      env.DB.prepare('DELETE FROM forum_votes WHERE user_id = ?1 OR post_id IN (SELECT id FROM forum_posts WHERE user_id = ?1)').bind(u.id),
      env.DB.prepare('DELETE FROM forum_follows WHERE user_id = ?1').bind(u.id),
      env.DB.prepare('DELETE FROM forum_posts WHERE user_id = ?1 AND first = 0').bind(u.id),
      env.DB.prepare('DELETE FROM forum_follows WHERE thread_id IN (SELECT t.id FROM forum_threads t WHERE t.user_id = ?1 AND NOT EXISTS (SELECT 1 FROM forum_posts p WHERE p.thread_id = t.id AND p.first = 0))').bind(u.id),
      env.DB.prepare('DELETE FROM forum_posts WHERE first = 1 AND thread_id IN (SELECT t.id FROM forum_threads t WHERE t.user_id = ?1 AND NOT EXISTS (SELECT 1 FROM forum_posts p WHERE p.thread_id = t.id AND p.first = 0))').bind(u.id),
      env.DB.prepare('DELETE FROM forum_threads WHERE user_id = ?1 AND NOT EXISTS (SELECT 1 FROM forum_posts p WHERE p.thread_id = forum_threads.id)').bind(u.id),
      env.DB.prepare("UPDATE forum_posts SET user_id = NULL, deleted = 1, body = '', images = '[]', paints = '[]', recipes = '[]' WHERE user_id = ?1").bind(u.id),
      env.DB.prepare('UPDATE forum_threads SET user_id = NULL WHERE user_id = ?1').bind(u.id),
      env.DB.prepare('UPDATE forum_categories SET suggested_by = NULL WHERE suggested_by = ?1').bind(u.id),
      // Threads left with nothing but deleted posts go too.
      env.DB.prepare('DELETE FROM forum_follows WHERE thread_id IN (SELECT t.id FROM forum_threads t WHERE NOT EXISTS (SELECT 1 FROM forum_posts p WHERE p.thread_id = t.id AND p.deleted = 0))'),
      env.DB.prepare('DELETE FROM forum_posts WHERE thread_id IN (SELECT t.id FROM forum_threads t WHERE NOT EXISTS (SELECT 1 FROM forum_posts p WHERE p.thread_id = t.id AND p.deleted = 0))'),
      env.DB.prepare('DELETE FROM forum_threads WHERE NOT EXISTS (SELECT 1 FROM forum_posts p WHERE p.thread_id = forum_threads.id)'),
    ] : []),
    // Chat: their messages go, with the reactions and mentions on them.
    ...(await hasChat(env) ? [
      env.DB.prepare('DELETE FROM chat_reactions WHERE user_id = ?1 OR message_id IN (SELECT id FROM chat_messages WHERE user_id = ?1)').bind(u.id),
      env.DB.prepare('DELETE FROM chat_mentions WHERE user_id = ?1 OR message_id IN (SELECT id FROM chat_messages WHERE user_id = ?1)').bind(u.id),
      env.DB.prepare('DELETE FROM chat_messages WHERE user_id = ?1').bind(u.id),
      env.DB.prepare('DELETE FROM chat_reads WHERE user_id = ?1').bind(u.id),
      env.DB.prepare('DELETE FROM chat_mutes WHERE user_id = ?1').bind(u.id),
    ] : []),
    env.DB.prepare('DELETE FROM images WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM passwords WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM email_tokens WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM identities WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(u.id),
  ]);
  await dropUnusedImages(env, cmImgs);
  return json({ ok: true }, 200, { 'Set-Cookie': setCookie(new URL(request.url), SESSION_COOKIE, '', { maxAge: 0 }) });
}

/* ---------- paint collection ---------- */

// "Closest in my collection" on paint pages (seo.js mineHTML/closestOwned): the signed-in painter's owned paints nearest to one paint.
// Signed out gets { user: false } rather than a 401, so paint pages don't log an error for every visitor.
async function closestMine(request, env, url) {
  const u = await currentUser(request, env);
  if (!u) return json({ user: false });
  const rows = (await env.DB.prepare('SELECT paint_key FROM collection WHERE user_id = ?').bind(u.id).all()).results;
  return json({ user: true, ...await closestOwned(env, url, url.searchParams.get('k') || '', rows.map(r => r.paint_key)) });
}

// "Use my paints" on guide pages (seo.js MINE_JS/fitOwned): the guide's picks and paint links redone from the painter's collection.
async function fitMine(request, env, url) {
  const u = await currentUser(request, env);
  if (!u) return json({ user: false });
  const b = await body(request);
  const rows = (await env.DB.prepare('SELECT paint_key FROM collection WHERE user_id = ?').bind(u.id).all()).results;
  return json({ user: true, ...await fitOwned(env, url, rows.map(r => r.paint_key), b || {}) });
}

async function getCollection(request, env) {
  const u = await requireUser(request, env);
  if (!await hasCollDetails(env)) {
    const rows = (await env.DB.prepare('SELECT paint_key FROM collection WHERE user_id = ?').bind(u.id).all()).results;
    return json({ paints: rows.map(r => r.paint_key), details: null });
  }
  const rows = (await env.DB.prepare('SELECT paint_key, qty, sku, color FROM collection WHERE user_id = ?').bind(u.id).all()).results;
  // details only lists paints with something beyond the defaults (1 pot, no SKU or colour), to keep the reply small.
  const details = {};
  for (const r of rows) if (r.qty !== 1 || r.sku || r.color) details[r.paint_key] = { q: r.qty, s: r.sku || '', c: r.color || '' };
  return json({ paints: rows.map(r => r.paint_key), details });
}

// Pots, SKU and colour per paint (migration 0024). Until it is applied the site hides the count and imports keys only.
// Which optional tables and columns exist (each arrives with a migration). One database query answers every
// check at once, instead of one query per feature on the first request a fresh Worker handles. Something still
// missing is looked up again after a minute, so an applied migration takes effect without a redeploy.
let schemaP = null, schemaAt = 0;
const loadSchema = env => {
  schemaAt = Date.now();
  return schemaP = env.DB.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'
    UNION ALL SELECT t.name || '.' || c.name FROM sqlite_master t, pragma_table_info(t.name) c
      WHERE t.type = 'table' AND t.name IN ('users', 'collection', 'messages', 'comments', 'my_gear')`).all()
    .then(r => new Set(r.results.map(x => x.name)), e => { schemaP = null; throw e; });
};
async function hasSchema(env, key) {
  if ((await (schemaP || loadSchema(env))).has(key)) return true;
  return Date.now() - schemaAt > 60000 ? (await loadSchema(env)).has(key) : false;
}

let collDetailsReady = false;
async function hasCollDetails(env) {
  if (!collDetailsReady) collDetailsReady = await hasSchema(env, 'collection.qty');
  return collDetailsReady;
}
function collDetails(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return [];
  return Object.entries(v).slice(0, 3000).flatMap(([k, d]) => {
    if (!paintKeys([k], 1).length || !d || typeof d !== 'object') return [];
    const q = Math.round(Number(d.q));
    return [[k, Number.isFinite(q) ? Math.min(999, Math.max(1, q)) : 1, String(d.s || '').trim().slice(0, 40) || null, /^#[0-9a-f]{6}$/i.test(String(d.c || '').trim()) ? String(d.c).trim().toLowerCase() : null]];
  });
}

async function putCollection(request, env) {
  const u = await requireUser(request, env);
  const b = await body(request);
  const add = paintKeys(b.add, 3000), remove = paintKeys(b.remove, 3000), t = now();
  const det = await hasCollDetails(env) ? collDetails(b.details) : [];
  if (remove.length) {
    // Safety net: a save that would empty (or nearly empty) a collection of SAFE_MIN+ paints is refused unless the
    // painter confirmed it (sure), so a glitch or a stale empty list in another tab can't wipe a real collection.
    const have = (await env.DB.prepare('SELECT COUNT(*) AS n FROM collection WHERE user_id = ?').bind(u.id).first()).n;
    const left = Math.max(0, have - remove.length + add.length);
    if (have >= SAFE_MIN && left < have / 5 && b.sure !== true) {
      return json({ error: `Not saved: this would remove ${have - left} of your ${have} paints.`, code: 'big_remove', have, left }, 409);
    }
  }
  if (add.length || remove.length || det.length) await backupCollection(env, u.id, t);
  const stmts = [
    ...add.map(k => env.DB.prepare('INSERT OR IGNORE INTO collection (user_id, paint_key, added_at) VALUES (?, ?, ?)').bind(u.id, k, t)),
    ...remove.map(k => env.DB.prepare('DELETE FROM collection WHERE user_id = ? AND paint_key = ?').bind(u.id, k)),
    ...det.map(([k, q, s, c]) => env.DB.prepare('UPDATE collection SET qty = ?, sku = ?, color = ? WHERE user_id = ? AND paint_key = ?').bind(q, s, c, u.id, k)),
  ];
  for (let i = 0; i < stmts.length; i += 100) await env.DB.batch(stmts.slice(i, i + 100));
  // Paints just added to the collection come off the shopping list (skipped until migration 0022 adds the table).
  if (add.length) try { for (let i = 0; i < add.length; i += 100) await env.DB.batch(add.slice(i, i + 100).map(k => env.DB.prepare('DELETE FROM wants WHERE user_id = ? AND paint_key = ?').bind(u.id, k))); } catch (e) { if (!noWants(e)) throw e; }
  return getCollection(request, env);
}

// ---------- collection backups (migration 0027) ----------
// Before a painter's first change of each UTC day, the collection as it stood is copied to collection_backups,
// so My paints can put back how it looked on an earlier day. BACKUP_DAYS copies are kept per painter.
const SAFE_MIN = 20, BACKUP_DAYS = 14, BACKED = new Set();
async function backupCollection(env, uid, t) {
  const day = new Date(t).toISOString().slice(0, 10), key = uid + '|' + day;
  if (BACKED.has(key) || !await hasSchema(env, 'collection_backups')) return;
  try {
    const det = await hasCollDetails(env);
    const r = await env.DB.prepare(`INSERT OR IGNORE INTO collection_backups (user_id, day, n, paints, created_at)
      SELECT ?, ?, COUNT(*), json_group_array(json_array(paint_key, ${det ? 'qty, sku, color' : '1, NULL, NULL'})), ? FROM collection WHERE user_id = ? HAVING COUNT(*) > 0`)
      .bind(uid, day, t, uid).run();
    if (r.meta?.changes) await env.DB.prepare(`DELETE FROM collection_backups WHERE user_id = ? AND day NOT IN
      (SELECT day FROM collection_backups WHERE user_id = ? ORDER BY day DESC LIMIT ${BACKUP_DAYS})`).bind(uid, uid).run();
    // Nothing to copy yet (an empty collection): try again on the next save, so today's first real list is kept.
    else if (!await env.DB.prepare('SELECT 1 FROM collection_backups WHERE user_id = ? AND day = ?').bind(uid, day).first()) return;
    if (BACKED.size > 5000) BACKED.clear();
    BACKED.add(key);
  } catch (e) {
    // A failed backup must never block the save itself.
    console.error('Collection backup failed', e);
  }
}

async function listBackups(request, env) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'collection_backups')) return json({ backups: null });
  const rows = (await env.DB.prepare('SELECT day, n, created_at FROM collection_backups WHERE user_id = ? ORDER BY day DESC').bind(u.id).all()).results;
  return json({ backups: rows });
}

// Puts the collection back to a backup: paints in the backup come back (with their pots, SKU and colour),
// paints added since are taken off. Today's backup is made first, so a restore can itself be undone tomorrow
// (and today's copy still holds how the collection looked before today's first change).
async function restoreBackup(request, env) {
  const u = await requireUser(request, env);
  const b = await body(request);
  const day = typeof b.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.day) ? b.day : null;
  if (!day || !await hasSchema(env, 'collection_backups')) throw new HttpError(400, 'Pick a backup to restore');
  const row = await env.DB.prepare('SELECT n FROM collection_backups WHERE user_id = ? AND day = ?').bind(u.id, day).first();
  if (!row) throw new HttpError(404, 'That backup has gone (only the last ' + BACKUP_DAYS + ' days are kept)');
  const t = now(), det = await hasCollDetails(env);
  await backupCollection(env, u.id, t);
  // One batch is one transaction, so the collection is never left half-restored.
  await env.DB.batch([
    env.DB.prepare('DELETE FROM collection WHERE user_id = ?').bind(u.id),
    env.DB.prepare(`INSERT OR IGNORE INTO collection (user_id, paint_key, added_at${det ? ', qty, sku, color' : ''})
      SELECT ?, json_extract(value, '$[0]'), ?${det ? ", MIN(999, MAX(1, COALESCE(json_extract(value, '$[1]'), 1))), json_extract(value, '$[2]'), json_extract(value, '$[3]')" : ''}
      FROM json_each((SELECT paints FROM collection_backups WHERE user_id = ? AND day = ?)) WHERE json_extract(value, '$[0]') IS NOT NULL`).bind(u.id, t, u.id, day),
  ]);
  return getCollection(request, env);
}

/* ---------- shopping list ---------- */

// Until migration 0022 is applied the table is missing; the site then hides the shopping list.
const noWants = e => /no such table: wants/i.test(String(e && e.message));

async function getWants(request, env) {
  const u = await requireUser(request, env);
  try {
    const rows = (await env.DB.prepare('SELECT paint_key FROM wants WHERE user_id = ? ORDER BY added_at').bind(u.id).all()).results;
    return json({ paints: rows.map(r => r.paint_key) });
  } catch (e) {
    if (noWants(e)) return json({ paints: [], unavailable: true });
    throw e;
  }
}

async function putWants(request, env) {
  const u = await requireUser(request, env);
  const b = await body(request);
  const add = paintKeys(b.add, 500), remove = paintKeys(b.remove, 500), t = now();
  try {
    if (add.length) {
      const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM wants WHERE user_id = ?').bind(u.id).first();
      if (n && n.n + add.length > 500) throw new HttpError(400, 'Your shopping list can hold up to 500 paints');
    }
    const stmts = [
      ...add.map(k => env.DB.prepare('INSERT OR IGNORE INTO wants (user_id, paint_key, added_at) VALUES (?, ?, ?)').bind(u.id, k, t)),
      ...remove.map(k => env.DB.prepare('DELETE FROM wants WHERE user_id = ? AND paint_key = ?').bind(u.id, k)),
    ];
    for (let i = 0; i < stmts.length; i += 100) await env.DB.batch(stmts.slice(i, i + 100));
  } catch (e) {
    if (noWants(e)) return json({ paints: [], unavailable: true });
    throw e;
  }
  return getWants(request, env);
}

/* ---------- saved mixes ---------- */

// Until migration 0020 is applied the table is missing; the site then hides the mix buttons.
/* ---------- backlog ("pile of shame", migration 0028) ---------- */
// Each item is one kit or unit the painter owns: free-text game/faction/name, how many models, and how many of
// them sit at each stage. Until the migration is applied, GET says unavailable and the page explains it.
const BL_STAGES = ['unbuilt', 'built', 'primed', 'painted', 'based'], BL_MAX = 2000, BL_BULK = 200;
const blText = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n) || null;
function blRow(r) {
  let stages = {}, paints = [];
  try { stages = JSON.parse(r.stages); } catch {}
  try { paints = JSON.parse(r.paints || '[]'); } catch {}
  return { id: r.id, game: r.game || '', faction: r.faction || '', name: r.name, qty: r.qty, stages, notes: r.notes || '', recipe: r.recipe || '', paints, photo: r.photo || '', created_at: r.created_at, updated_at: r.updated_at };
}
function blItem(b) {
  const name = blText(b.name, 120);
  if (!name) throw new HttpError(400, 'Give the model or unit a name');
  const qty = Math.round(Number(b.qty));
  if (!(qty >= 1 && qty <= 999)) throw new HttpError(400, 'How many models: 1 to 999');
  // Stage counts are clamped to whole numbers and made to add up to qty: anything left over is unbuilt.
  const st = {}; let left = qty;
  for (const k of BL_STAGES.slice(1)) { const n = Math.max(0, Math.min(left, Math.round(Number(b.stages && b.stages[k]) || 0))); st[k] = n; left -= n; }
  st.unbuilt = left;
  const stages = Object.fromEntries(BL_STAGES.map(k => [k, st[k]]));
  const recipe = /^[\w-]{1,64}$/.test(String(b.recipe || '')) ? String(b.recipe) : null;
  const photo = IMAGE_ID.test(String(b.photo || '')) ? String(b.photo) : null;
  return { game: blText(b.game, 80), faction: blText(b.faction, 80), name, qty, stages: JSON.stringify(stages), notes: String(b.notes || '').trim().slice(0, 2000) || null, recipe, paints: JSON.stringify(paintKeys(b.paints, 40)), photo };
}
async function getBacklog(request, env) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'backlog')) return json({ items: [], unavailable: true });
  const rows = (await env.DB.prepare('SELECT * FROM backlog WHERE user_id = ? ORDER BY created_at').bind(u.id).all()).results;
  return json({ items: rows.map(blRow) });
}
const blInsert = (env, u, id, x, t) => env.DB.prepare('INSERT INTO backlog (id, user_id, game, faction, name, qty, stages, notes, recipe, paints, photo, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  .bind(id, u.id, x.game, x.faction, x.name, x.qty, x.stages, x.notes, x.recipe, x.paints, x.photo, t, t);
// Add a box or army list: all the entries go in together or not at all. No photos here.
async function addBacklogBulk(request, env) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'backlog')) throw new HttpError(503, 'The backlog isn\'t switched on yet');
  const list = (await body(request))?.items;
  if (!Array.isArray(list) || !list.length || list.length > BL_BULK) throw new HttpError(400, `Add 1 to ${BL_BULK} entries at a time`);
  const t = now(), items = list.map(b => ({ ...blItem(b || {}), photo: null, id: crypto.randomUUID() }));
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM backlog WHERE user_id = ?').bind(u.id).first();
  if (n.n + items.length > BL_MAX) throw new HttpError(400, `Your backlog can hold up to ${BL_MAX} entries, and you have ${n.n}`);
  await env.DB.batch(items.map(x => blInsert(env, u, x.id, x, t)));
  return json({ items: items.map(x => blRow({ ...x, created_at: t, updated_at: t })) });
}
async function saveBacklog(request, env, id) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'backlog')) throw new HttpError(503, 'The backlog isn\'t switched on yet');
  const b = await body(request), x = blItem(b), t = now();
  let old = null;
  if (id) {
    old = await env.DB.prepare('SELECT photo FROM backlog WHERE id = ? AND user_id = ?').bind(id, u.id).first();
    if (!old) throw new HttpError(404, 'Not found');
  }
  if (x.photo && x.photo !== old?.photo) await checkImagesOwned(env, u, [x.photo]);
  if (id) {
    await env.DB.prepare('UPDATE backlog SET game = ?, faction = ?, name = ?, qty = ?, stages = ?, notes = ?, recipe = ?, paints = ?, photo = ?, updated_at = ? WHERE id = ? AND user_id = ?')
      .bind(x.game, x.faction, x.name, x.qty, x.stages, x.notes, x.recipe, x.paints, x.photo, t, id, u.id).run();
    if (old.photo && old.photo !== x.photo) await dropUnusedImages(env, [old.photo]);
  } else {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM backlog WHERE user_id = ?').bind(u.id).first();
    if (n && n.n >= BL_MAX) throw new HttpError(400, `Your backlog can hold up to ${BL_MAX} entries`);
    id = crypto.randomUUID();
    await blInsert(env, u, id, x, t).run();
  }
  return json({ item: blRow(await env.DB.prepare('SELECT * FROM backlog WHERE id = ?').bind(id).first()) });
}
async function deleteBacklog(request, env, id) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'backlog')) throw new HttpError(503, 'The backlog isn\'t switched on yet');
  const row = await env.DB.prepare('SELECT photo FROM backlog WHERE id = ? AND user_id = ?').bind(id, u.id).first();
  await env.DB.prepare('DELETE FROM backlog WHERE id = ? AND user_id = ?').bind(id, u.id).run();
  if (row?.photo) await dropUnusedImages(env, [row.photo]);
  return json({ ok: true });
}

/* ---------- shareable wishlist link (migration 0037) ---------- */
// One private read-only link per painter (/w/<token>, worker/wishlist.js) showing their shopping list and models still
// to paint. Off by default; switching it off keeps the token, so switching back on brings the same link back.
// A new link replaces the token, so anyone with the old one sees "isn't shared".
const wlOut = r => ({ on: !!(r && r.enabled), token: r ? r.token : null });
async function getWishlist(request, env) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'wishlist_links')) return json({ unavailable: true });
  return json(wlOut(await env.DB.prepare('SELECT token, enabled FROM wishlist_links WHERE user_id = ?').bind(u.id).first()));
}
async function putWishlist(request, env) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'wishlist_links')) throw new HttpError(503, 'Wishlist links aren\'t switched on yet');
  const on = (await body(request)).on ? 1 : 0;
  await env.DB.prepare('INSERT INTO wishlist_links (user_id, token, enabled, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET enabled = excluded.enabled')
    .bind(u.id, wishToken(), on, now()).run();
  return getWishlist(request, env);
}
async function newWishlist(request, env) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'wishlist_links')) throw new HttpError(503, 'Wishlist links aren\'t switched on yet');
  await env.DB.prepare('INSERT INTO wishlist_links (user_id, token, enabled, created_at) VALUES (?, ?, 1, ?) ON CONFLICT(user_id) DO UPDATE SET token = excluded.token, enabled = 1, created_at = excluded.created_at')
    .bind(u.id, wishToken(), now()).run();
  return getWishlist(request, env);
}

/* ---------- custom paints (migration 0029) ---------- */
// A painter's own paints that aren't in the catalogue. Private: only the owner reads them, and they never touch data.js.
// The colour is the painter's own estimate. Until the migration is applied, GET says unavailable and the site hides the feature.
const CU_TYPES = ['op', 'met', 'pearl', 'con', 'wash', 'ink', 'fx', 'tech'], CU_MAX = 300;
const CU_TYPE_LABEL = { op: 'Opaque (base / layer)', met: 'Metallic', pearl: 'Pearl', con: 'Contrast / speedpaint', wash: 'Wash / shade', ink: 'Ink / glaze', fx: 'Fluorescent / effect', tech: 'Technical / medium' };
// Names show on the wheel and in lists, so markup characters are dropped.
const cuText = (v, n) => String(v ?? '').replace(/[<>"'`\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const cuRow = r => ({ id: r.id, name: r.name, brand: r.brand || '', type: r.type, hex: r.hex, photo: r.photo || '', notes: r.notes || '', suggested_at: r.suggested_at || null, created_at: r.created_at, updated_at: r.updated_at });
async function getCustom(request, env) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'custom_paints')) return json({ paints: [], unavailable: true });
  const rows = (await env.DB.prepare('SELECT * FROM custom_paints WHERE user_id = ? ORDER BY created_at').bind(u.id).all()).results;
  return json({ paints: rows.map(cuRow) });
}
async function saveCustom(request, env, id) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'custom_paints')) throw new HttpError(503, 'Custom paints aren\'t switched on yet');
  const b = await body(request);
  const name = cuText(b.name, 60), brand = cuText(b.brand, 60) || null, hex = String(b.hex || '').trim().toLowerCase();
  const type = CU_TYPES.includes(b.type) ? b.type : 'op', notes = String(b.notes || '').trim().slice(0, 1000) || null;
  const photo = IMAGE_ID.test(String(b.photo || '')) ? String(b.photo) : null;
  if (!name) throw new HttpError(400, 'Give the paint a name');
  if (!/^#[0-9a-f]{6}$/.test(hex)) throw new HttpError(400, 'Colour must be a hex code like #4a7a2c');
  const t = now();
  let old = null;
  if (id) {
    old = await env.DB.prepare('SELECT photo FROM custom_paints WHERE id = ? AND user_id = ?').bind(id, u.id).first();
    if (!old) throw new HttpError(404, 'Not found');
  }
  if (photo && photo !== old?.photo) await checkImagesOwned(env, u, [photo]);
  if (id) {
    await env.DB.prepare('UPDATE custom_paints SET name = ?, brand = ?, type = ?, hex = ?, photo = ?, notes = ?, updated_at = ? WHERE id = ? AND user_id = ?')
      .bind(name, brand, type, hex, photo, notes, t, id, u.id).run();
    if (old.photo && old.photo !== photo) await dropUnusedImages(env, [old.photo]);
  } else {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM custom_paints WHERE user_id = ?').bind(u.id).first();
    if (n && n.n >= CU_MAX) throw new HttpError(400, `You can add up to ${CU_MAX} custom paints`);
    id = crypto.randomUUID();
    await env.DB.prepare('INSERT INTO custom_paints (id, user_id, name, brand, type, hex, photo, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, u.id, name, brand, type, hex, photo, notes, t, t).run();
  }
  return json({ paint: cuRow(await env.DB.prepare('SELECT * FROM custom_paints WHERE id = ?').bind(id).first()) });
}
async function deleteCustom(request, env, id) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'custom_paints')) throw new HttpError(503, 'Custom paints aren\'t switched on yet');
  const row = await env.DB.prepare('SELECT photo FROM custom_paints WHERE id = ? AND user_id = ?').bind(id, u.id).first();
  await env.DB.prepare('DELETE FROM custom_paints WHERE id = ? AND user_id = ?').bind(id, u.id).run();
  if (row?.photo) await dropUnusedImages(env, [row.photo]);
  return json({ ok: true });
}
// Suggest for the main list: goes to the team like feedback (kind 'paint', admin inbox + email), written from the saved paint
// so the details match what the painter sees. Nothing is added to the catalogue: the team checks a verifiable source first.
async function suggestCustom(request, env, url, id) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'custom_paints')) throw new HttpError(503, 'Custom paints aren\'t switched on yet');
  const r = await env.DB.prepare('SELECT * FROM custom_paints WHERE id = ? AND user_id = ?').bind(id, u.id).first();
  if (!r) throw new HttpError(404, 'Not found');
  if (r.suggested_at) throw new HttpError(400, 'You already suggested this paint');
  const b = await body(request), note = String(b.note || '').trim().slice(0, 1000);
  const message = ['Please add this paint to the main list.', `Name: ${r.name}`, `Brand / range: ${r.brand || '(not given)'}`, `Type: ${CU_TYPE_LABEL[r.type] || r.type}`,
    `Colour (their own estimate): ${r.hex}`, r.photo ? `Photo: ${url.origin}/api/images/${r.photo}` : 'Photo: none', note ? `\nNote: ${note}` : ''].filter(Boolean).join('\n');
  const h = new Headers(request.headers); h.delete('content-length'); h.set('content-type', 'application/json');
  const res = await sendFeedback(new Request(request.url, { method: 'POST', headers: h, body: JSON.stringify({ kind: 'paint', message, page: '/#/paints' }) }), env, url);
  await env.DB.prepare('UPDATE custom_paints SET suggested_at = ? WHERE id = ? AND user_id = ?').bind(now(), id, u.id).run();
  return json({ ok: true, conversation: (await res.json()).conversation || null });
}

// Painted swatches (migration 0033): painters add their own photo of a catalogue paint brushed out, with the colour they
// picked from it. They show on the paint's page (seo.js swatchesHTML, photos.js paintSwatches) next to the site's estimate,
// which they never change. One per painter per paint (a new one replaces the old), SWATCHES_PER_DAY a day.
const SWATCHES_PER_DAY = 30;
async function getSwatches(request, env, url) {
  const list = await paintSwatches(env, url.searchParams.get('paint') || '', 60);
  if (list === null) return json({ swatches: [], unavailable: true });
  const u = await currentUser(request, env);
  return json({ swatches: list.map(x => ({ ...x, mine: !!u && x.author_id === u.id })), user: !!u, admin: !!u?.admin });
}
async function addSwatch(request, env, url) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'paint_swatches')) throw new HttpError(503, "Painted swatches aren't switched on yet");
  if (u.blocked) throw new HttpError(403, 'This account has been blocked from sharing');
  // The paint by its page address (url, as the pop-ups send) or its key (paint).
  const b = await body(request), q = typeof b.url === 'string' && b.url.length <= 200 ? await paintByUrl(env, url, b.url)
    : typeof b.paint === 'string' && b.paint.length <= 120 ? await paintByKey(env, url, b.paint) : null;
  if (!q) throw new HttpError(400, 'Pick a paint from the list');
  const key = q.g + '|' + q.c + '|' + q.n;
  const image = IMAGE_ID.test(String(b.image || '')) ? String(b.image) : '';
  if (!image) throw new HttpError(400, 'Add a photo of your swatch');
  const hex = String(b.hex || '').trim().toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(hex)) throw new HttpError(400, 'Tap your photo to pick the colour');
  await checkImagesOwned(env, u, [image]);
  const base = SWATCH_BASES[b.base] ? b.base : '', note = cuText(b.note, 200), t = now();
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM paint_swatches WHERE user_id = ? AND created_at > ?').bind(u.id, t - 86400000).first();
  if (n.n >= SWATCHES_PER_DAY) throw new HttpError(429, "You've added a lot of swatches today, please try again tomorrow");
  const old = await env.DB.prepare('SELECT id, image FROM paint_swatches WHERE user_id = ? AND paint_key = ?').bind(u.id, key).first();
  const id = old ? old.id : crypto.randomUUID();
  if (old) await env.DB.prepare('UPDATE paint_swatches SET image = ?, hex = ?, base = ?, note = ?, created_at = ? WHERE id = ?').bind(image, hex, base, note, t, id).run();
  else await env.DB.prepare('INSERT INTO paint_swatches (id, user_id, paint_key, image, hex, base, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, u.id, key, image, hex, base, note, t).run();
  if (old && old.image !== image) await dropUnusedImages(env, [old.image]);
  return json({ ok: true, id, replaced: !!old }, old ? 200 : 201);
}
// The painter who added it, or an admin, removes a swatch. Its open reports are closed with it.
async function deleteSwatch(request, env, id) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'paint_swatches')) throw new HttpError(503, "Painted swatches aren't switched on yet");
  const row = await env.DB.prepare('SELECT user_id, image FROM paint_swatches WHERE id = ?').bind(id).first();
  if (!row || (row.user_id !== u.id && !u.admin)) throw new HttpError(404, 'Swatch not found');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM paint_swatches WHERE id = ?').bind(id),
    env.DB.prepare("UPDATE reports SET status = 'done', resolved_at = ? WHERE kind = 'swatch' AND target_id = ? AND status = 'open'").bind(now(), id),
  ]);
  await dropUnusedImages(env, [row.image]);
  return json({ ok: true });
}

const noMixes = e => /no such table: mixes/i.test(String(e && e.message));

async function getMixes(request, env) {
  const u = await requireUser(request, env);
  try {
    const rows = (await env.DB.prepare('SELECT id, name, parts, hex, created_at FROM mixes WHERE user_id = ? ORDER BY created_at').bind(u.id).all()).results;
    return json({ mixes: rows.map(r => { let parts = []; try { parts = JSON.parse(r.parts); } catch {} return { id: r.id, name: r.name, parts, hex: r.hex, created_at: r.created_at }; }) });
  } catch (e) {
    if (noMixes(e)) return json({ mixes: [], unavailable: true });
    throw e;
  }
}

async function addMix(request, env) {
  const u = await requireUser(request, env);
  const b = await body(request);
  const name = String(b.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const hex = String(b.hex || '').toLowerCase();
  if (!name) throw new HttpError(400, 'Give the mix a name');
  if (!/^#[0-9a-f]{6}$/.test(hex)) throw new HttpError(400, 'Bad colour');
  if (!Array.isArray(b.parts) || b.parts.length < 2 || b.parts.length > 4) throw new HttpError(400, 'A mix needs 2 to 4 paints');
  const parts = b.parts.map(x => ({ k: x && x.k, parts: Math.round(Number(x && x.parts)) }));
  if (parts.some(x => typeof x.k !== 'string' || !x.k || x.k.length > 120 || !(x.parts >= 1 && x.parts <= 20))) throw new HttpError(400, 'Bad mix parts');
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM mixes WHERE user_id = ?').bind(u.id).first();
  if (n && n.n >= 200) throw new HttpError(400, 'You can save up to 200 mixes');
  const id = crypto.randomUUID(), t = now();
  await env.DB.prepare('INSERT INTO mixes (id, user_id, name, parts, hex, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, u.id, name, JSON.stringify(parts), hex, t).run();
  return json({ mix: { id, name, parts, hex, created_at: t } });
}

async function deleteMix(request, env, id) {
  const u = await requireUser(request, env);
  await env.DB.prepare('DELETE FROM mixes WHERE id = ? AND user_id = ?').bind(id, u.id).run();
  return json({ ok: true });
}

/* ---------- last wheel selection ---------- */

// Until migration 0006 is applied the column is missing; report that instead of failing.
const noWheelColumn = e => /no such column: wheel/i.test(String(e && e.message));

async function getWheel(request, env) {
  const u = await requireUser(request, env);
  try {
    const r = await env.DB.prepare('SELECT wheel FROM users WHERE id = ?').bind(u.id).first();
    let wheel = null;
    try { wheel = r && r.wheel ? JSON.parse(r.wheel) : null; } catch { wheel = null; }
    return json({ wheel });
  } catch (e) {
    if (noWheelColumn(e)) return json({ wheel: null, unavailable: true });
    throw e;
  }
}

async function putWheel(request, env) {
  const u = await requireUser(request, env);
  const b = await body(request);
  const t = Number(b.t);
  if (!Number.isFinite(t) || t <= 0) throw new HttpError(400, 'Missing time');
  const g = Array.isArray(b.g) ? [...new Set(b.g.filter(x => typeof x === 'string' && x.length === 1))].slice(0, 100) : [];
  const wheel = { t: Math.min(t, Date.now() + 60000), g, k: paintKeys(b.k, 3000) };
  try {
    await env.DB.prepare('UPDATE users SET wheel = ? WHERE id = ?').bind(JSON.stringify(wheel), u.id).run();
    return json({ wheel });
  } catch (e) {
    if (noWheelColumn(e)) return json({ wheel: null, unavailable: true });
    throw e;
  }
}

/* ---------- recipes & tutorials ---------- */

// A review's badge: the reviewer has that paint ticked in My collection, or that gear ticked in My gear (once migration 0035
// is applied). Worked out when read, so it can't go stale.
const owned = async env => `(r.kind = 'review' AND (EXISTS (SELECT 1 FROM collection oc WHERE oc.user_id = r.user_id AND oc.paint_key = json_extract(r.paints, '$[0]'))${
  await hasSchema(env, 'my_gear') ? " OR EXISTS (SELECT 1 FROM my_gear og WHERE og.user_id = r.user_id AND og.gear_id = json_extract(r.meta, '$.gear.id'))" : ''})) AS owned`;
const recipeOut = r => ({
  id: r.id, kind: r.kind, title: r.title, summary: r.summary, body: r.body, link: r.link,
  paints: JSON.parse(r.paints || '[]'), steps: JSON.parse(r.steps || '[]'), cover: r.cover || '', meta: JSON.parse(r.meta || '{}'), visibility: r.visibility, created_at: r.created_at, updated_at: r.updated_at,
  author: { id: r.user_id, name: r.author_name, avatar: r.author_avatar }, comments: r.comment_count ?? undefined,
  views: r.views || 0, votes: r.vote_count || 0, voted: !!r.voted, saved: !!r.saved, ...(r.kind === 'review' ? { owned: !!r.owned } : {}),
});

/* ---------- gear (worker/gear.js) ---------- */
// The SQL condition that keeps reviews of suggested gear out of sight until an admin approves the gear. Curated gear,
// paints and sets always pass. Before migration 0034 there are no suggestions, so no suggested gear can pass.
async function gearShown(env) {
  const g = "json_extract(r.meta, '$.gear.id')";
  return await hasSchema(env, 'gear')
    ? `(${g} IS NULL OR ${g} NOT LIKE 'u-%' OR EXISTS (SELECT 1 FROM gear gs WHERE gs.id = ${g} AND gs.status = 'ok'))`
    : `(${g} IS NULL OR ${g} NOT LIKE 'u-%')`;
}
const gearOut = x => ({ id: x.id, n: x.name, b: x.brand, c: x.cat, ...(x.status === 'pending' ? { pending: true } : {}) });
// One item a painter may review: curated, approved, or their own pending suggestion (an admin may use any pending one).
async function findGear(env, id, u) {
  if (typeof id !== 'string' || !GEAR_ID.test(id)) return null;
  if (!SUGGESTED(id)) return GEAR_BY_ID.get(id) || null;
  if (!await hasSchema(env, 'gear')) return null;
  const x = await env.DB.prepare("SELECT * FROM gear WHERE id = ? AND (status = 'ok' OR (status = 'pending' AND (user_id = ? OR ?)))").bind(id, u?.id || '', u?.admin ? 1 : 0).first();
  return x ? gearOut(x) : null;
}
// Everything on the gear list: curated, approved suggestions, and the viewer's own pending ones.
// suggest: whether "Not listed? Suggest it" works yet (migration 0034 applied).
async function gearList(env, uid = '') {
  const suggest = await hasSchema(env, 'gear');
  const extra = suggest ? (await env.DB.prepare("SELECT * FROM gear WHERE status = 'ok' OR (status = 'pending' AND user_id = ?) ORDER BY brand, name").bind(uid).all()).results.map(gearOut) : [];
  return { cats: GEAR_CATS, items: [...GEAR, ...extra], suggest };
}
async function listGear(request, env) {
  const u = await currentUser(request, env);
  return json(await gearList(env, u?.id || ''));
}
// "Not listed? Suggest it": a new pending item the painter can review straight away. If the same name and brand is
// already listed (or they suggested it before), that item comes back instead of a copy.
async function suggestGear(request, env) {
  const u = await requireUser(request, env), b = await body(request);
  if (!await hasSchema(env, 'gear')) throw new HttpError(503, 'Suggesting gear is not switched on yet');
  if (u.blocked) throw new HttpError(403, 'This account can\'t suggest gear');
  const n = str(b.n, 100, 'Name', { required: true }), br = str(b.b, 60, 'Brand'), c = GEAR_CAT.has(b.c) ? b.c : null;
  if (!c) throw new HttpError(400, 'Pick what kind of gear it is');
  const same = x => x.n.toLowerCase() === n.toLowerCase() && x.b.toLowerCase() === br.toLowerCase();
  const { items } = await gearList(env, u.id), hit = items.find(same);
  if (hit) return json({ item: hit, existing: true });
  const pending = (await env.DB.prepare("SELECT COUNT(*) AS n FROM gear WHERE user_id = ? AND status = 'pending'").bind(u.id).first()).n;
  if (pending >= 10) throw new HttpError(429, 'You have 10 suggestions waiting for approval. Please wait for those first.');
  const id = 'u-' + crypto.randomUUID().slice(0, 13);
  await env.DB.prepare('INSERT INTO gear (id, name, brand, cat, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, n, br, c, u.id, now()).run();
  return json({ item: { id, n, b: br, c, pending: true } }, 201);
}
// Admin: pending suggestions with who sent them and how many reviews wait on each.
async function adminGear(request, env) {
  await requireAdmin(request, env);
  if (!await hasSchema(env, 'gear')) return json({ pending: [], items: GEAR, suggest: false });
  const pending = (await env.DB.prepare(`SELECT g.*, u.name AS user_name,
      (SELECT COUNT(*) FROM recipes r WHERE r.kind = 'review' AND json_extract(r.meta, '$.gear.id') = g.id) AS reviews
    FROM gear g LEFT JOIN users u ON u.id = g.user_id WHERE g.status = 'pending' ORDER BY g.created_at`).all()).results
    .map(x => ({ ...gearOut(x), user: x.user_id ? { id: x.user_id, name: x.user_name || '(deleted account)' } : null, reviews: x.reviews, created_at: x.created_at }));
  return json({ pending, items: (await gearList(env)).items, suggest: true });
}
// Admin: approve (optionally fixing the name, brand or kind), refuse, or merge into another listed item. Renames and
// merges rewrite the copy each review keeps in meta.gear.
async function adminGearAct(request, env, id) {
  await requireAdmin(request, env);
  const b = await body(request);
  if (!await hasSchema(env, 'gear')) throw new HttpError(503, 'Gear suggestions are not switched on yet');
  const x = await env.DB.prepare('SELECT * FROM gear WHERE id = ?').bind(id).first();
  if (!x) throw new HttpError(404, 'Suggestion not found');
  const setCopy = (from, g) => env.DB.prepare(`UPDATE recipes SET meta = json_set(meta, '$.gear', json(?)) WHERE kind = 'review' AND json_extract(meta, '$.gear.id') = ?`)
    .bind(JSON.stringify({ id: g.id, n: g.n, b: g.b, c: g.c }), from);
  if (b.action === 'ok') {
    const n = str(b.n ?? x.name, 100, 'Name', { required: true }), br = str(b.b ?? x.brand, 60, 'Brand'), c = GEAR_CAT.has(b.c) ? b.c : x.cat;
    await env.DB.batch([env.DB.prepare("UPDATE gear SET name = ?, brand = ?, cat = ?, status = 'ok' WHERE id = ?").bind(n, br, c, id), setCopy(id, { id, n, b: br, c })]);
  } else if (b.action === 'merge') {
    const into = await findGear(env, b.into, { admin: true });
    if (!into || into.pending || into.id === id) throw new HttpError(400, 'Pick a listed item to merge into');
    await env.DB.batch([setCopy(id, into), env.DB.prepare("UPDATE gear SET status = 'no', merged_into = ? WHERE id = ?").bind(into.id, id),
      ...(await hasSchema(env, 'my_gear') ? [env.DB.prepare('UPDATE OR IGNORE my_gear SET gear_id = ? WHERE gear_id = ?').bind(into.id, id), env.DB.prepare('DELETE FROM my_gear WHERE gear_id = ?').bind(id)] : [])]);
  } else if (b.action === 'no') {
    await env.DB.prepare("UPDATE gear SET status = 'no' WHERE id = ?").bind(id).run();
  } else throw new HttpError(400, 'Unknown action');
  return json({ ok: true });
}

/* ---------- my gear (migrations 0035, 0036) ---------- */
// The gear a painter owns: ids from the gear list, plus which of an item's sizes or models they own (0036). Until 0035 is
// applied, GET says unavailable and the page explains it; until 0036, sized is false and sizes aren't offered.
async function getMyGear(request, env) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'my_gear')) return json({ ids: [], unavailable: true });
  const sized = await hasSchema(env, 'my_gear.sizes');
  const rows = (await env.DB.prepare(`SELECT gear_id${sized ? ', sizes' : ''} FROM my_gear WHERE user_id = ? ORDER BY added_at`).bind(u.id).all()).results;
  const sizes = {};
  if (sized) for (const x of rows) { const v = JSON.parse(x.sizes || '[]'); if (v.length) sizes[x.gear_id] = v; }
  return json({ ids: rows.map(x => x.gear_id), sizes, sized });
}
// Own (PUT) or drop (DELETE) one item. A PUT body of { sizes: [...] } sets exactly which of its sizes are owned; a PUT with
// no body keeps any sizes already saved. Both converge, so a retried or repeated request ends in the same state.
async function setMyGear(request, env, id, on) {
  const u = await requireUser(request, env);
  if (!await hasSchema(env, 'my_gear')) throw new HttpError(503, 'My gear isn\'t switched on yet');
  if (!GEAR_ID.test(id)) throw new HttpError(400, 'That gear isn\'t on the list');
  if (!on) {
    await env.DB.prepare('DELETE FROM my_gear WHERE user_id = ? AND gear_id = ?').bind(u.id, id).run();
    return json({ ok: true, id, on });
  }
  const g = (await gearList(env, u.id)).items.find(x => x.id === id);
  if (!g) throw new HttpError(400, 'That gear isn\'t on the list');
  const t = await request.text();
  let b = {};
  try { if (t) b = JSON.parse(t); } catch { throw new HttpError(400, 'Expected JSON'); }
  if (b.sizes !== undefined && await hasSchema(env, 'my_gear.sizes')) {
    if (!Array.isArray(b.sizes) || b.sizes.some(x => !(g.s || []).includes(x))) throw new HttpError(400, `Pick sizes from the ${g.n} list`);
    const sizes = JSON.stringify((g.s || []).filter(x => b.sizes.includes(x)));
    await env.DB.prepare('INSERT INTO my_gear (user_id, gear_id, added_at, sizes) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, gear_id) DO UPDATE SET sizes = excluded.sizes')
      .bind(u.id, id, now(), sizes).run();
    return json({ ok: true, id, on, sizes: JSON.parse(sizes) });
  }
  await env.DB.prepare('INSERT OR IGNORE INTO my_gear (user_id, gear_id, added_at) VALUES (?, ?, ?)').bind(u.id, id, now()).run();
  return json({ ok: true, id, on });
}

async function listRecipes(request, env, url) {
  const scope = ['mine', 'saved', 'following'].includes(url.searchParams.get('scope')) ? url.searchParams.get('scope') : 'public';
  const q = str(url.searchParams.get('q') || '', 100, 'Search');
  const where = [], args = [];
  let from = 'recipes r', order = 'r.updated_at DESC';
  if (scope === 'mine') { where.push('r.user_id = ?'); args.push((await requireUser(request, env)).id); }
  else if (scope === 'saved') {
    // Newest saves first. A saved recipe its author has since made private drops out of the list.
    const uid = (await requireUser(request, env)).id;
    from = 'saves s JOIN recipes r ON r.id = s.recipe_id'; order = 's.created_at DESC';
    where.push("s.user_id = ? AND (r.visibility = 'public' OR r.user_id = ?)"); args.push(uid, uid);
  }
  else if (scope === 'following') {
    // Public work by the painters you follow, newest first.
    const uid = (await requireUser(request, env)).id;
    if (!await hasFollows(env)) return json({ recipes: [] });
    where.push("r.visibility = 'public' AND r.user_id IN (SELECT followed_id FROM follows WHERE user_id = ?)"); args.push(uid);
  }
  else where.push("r.visibility = 'public'");
  if (q) { where.push('(r.title LIKE ? OR r.summary LIKE ?)'); args.push(`%${q}%`, `%${q}%`); }
  const kind = url.searchParams.get('kind');
  if (KINDS.includes(kind)) { where.push('r.kind = ?'); args.push(kind); }
  // Recipes that use one paint (the wheel's "Recipes using this paint"). Keys are stored as a JSON array, so match the quoted key.
  const paint = url.searchParams.get('paint');
  if (kind === 'review') {
    // Reviews of one piece of gear (its page's "See all"), or of one kind of product.
    const gear = url.searchParams.get('gear'), type = url.searchParams.get('type');
    if (gear && GEAR_ID.test(gear)) { where.push("json_extract(r.meta, '$.gear.id') = ?"); args.push(gear); }
    if (type === 'gear') where.push("json_extract(r.meta, '$.gear.id') IS NOT NULL");
    else if (type === 'set') where.push("json_extract(r.meta, '$.set.n') IS NOT NULL");
    else if (type === 'paint') where.push("r.paints != '[]'");
  }
  // Reviews of gear that's still waiting for approval show only on their author's own list.
  if (scope !== 'mine') where.push(await gearShown(env));
  if (paint && paint.length <= 120) { where.push("r.paints LIKE ? ESCAPE '\\'"); args.push(`%${JSON.stringify(paint).replace(/[\\%_]/g, c => '\\' + c)}%`); }
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit')) || 100));
  // Showcase scrolls on and on: newest posts first (an edit doesn't bring one back to the top), a page at a time.
  const offset = Math.min(100000, Math.max(0, parseInt(url.searchParams.get('offset')) || 0));
  // sort=new: the Community feed, newest posts first (an edit doesn't bring one back to the top).
  if ((kind === 'desk' || url.searchParams.get('sort') === 'new') && scope !== 'saved') order = 'r.created_at DESC';
  // Reviews also sort by most helpful (upvotes) and by their star rating.
  const sort = { top: 'vote_count DESC, r.created_at DESC', high: "json_extract(r.meta, '$.rating') DESC, vote_count DESC", low: "json_extract(r.meta, '$.rating') ASC, vote_count DESC" }[url.searchParams.get('sort')];
  if (sort && scope !== 'saved') order = sort;
  const rows = (await env.DB.prepare(
    `SELECT r.*, u.name AS author_name, ${AVATAR} AS author_avatar,
       (SELECT COUNT(*) FROM comments c WHERE c.recipe_id = r.id) AS comment_count,
       (SELECT COUNT(*) FROM votes v WHERE v.recipe_id = r.id) AS vote_count, ${await owned(env)}
     FROM ${from} JOIN users u ON u.id = r.user_id WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ${limit + 1} OFFSET ${offset}`
  ).bind(...args).all()).results;
  return json({ recipes: rows.slice(0, limit).map(r => ({ ...listItem(r), saved: scope === 'saved' })), more: rows.length > limit });
}

// The list only needs a picture: the main photo, else the last step photo (usually the finished model).
// Recipe and palette cards show their layers (a palette's colours) as a colour strip instead, so they keep each one's mix.
function listItem(r) {
  const o = recipeOut(r);
  if (o.kind === 'review') o.photos = (o.cover ? 1 : 0) + o.steps.length;
  o.cover = o.cover || [...o.steps].reverse().find(s => s.image)?.image || '';
  if (o.kind === 'desk') o.photos = 1 + o.steps.length;
  else if (o.kind !== 'tutorial' && o.kind !== 'review') o.layers = o.steps.map(s => s.mix);
  o.steps = o.steps.length; o.saved = false; delete o.body;
  return o;
}

// Recipes a tutorial's steps point at, as far as this viewer may see them (public, or their own).
async function linkedRecipes(env, steps, viewer) {
  const ids = [...new Set(steps.map(s => s.recipe).filter(Boolean))];
  if (!ids.length) return {};
  const rows = (await env.DB.prepare(
    `SELECT r.id, r.title, r.steps, r.paints, r.user_id, u.name AS author_name FROM recipes r JOIN users u ON u.id = r.user_id
     WHERE r.kind = 'recipe' AND r.id IN (${ids.map(() => '?').join(',')}) AND (r.visibility = 'public' OR r.user_id = ?)`
  ).bind(...ids, viewer || '').all()).results;
  return Object.fromEntries(rows.map(r => [r.id, {
    id: r.id, title: r.title, paints: JSON.parse(r.paints || '[]'), author: { id: r.user_id, name: r.author_name },
    layers: JSON.parse(r.steps || '[]').map(s => ({ title: s.title, mix: s.mix })),
  }]));
}

async function loadRecipe(env, id, viewer = null) {
  return env.DB.prepare(
    `SELECT r.*, u.name AS author_name, ${AVATAR} AS author_avatar,
       (SELECT COUNT(*) FROM votes v WHERE v.recipe_id = r.id) AS vote_count,
       EXISTS (SELECT 1 FROM votes v WHERE v.recipe_id = r.id AND v.user_id = ?1) AS voted,
       EXISTS (SELECT 1 FROM saves s WHERE s.recipe_id = r.id AND s.user_id = ?1) AS saved, ${await owned(env)}
     FROM recipes r JOIN users u ON u.id = r.user_id WHERE r.id = ?2`
  ).bind(viewer || '', id).first();
}

async function getRecipe(request, env, id) {
  const u = await currentUser(request, env), r = await loadRecipe(env, id, u?.id);
  // Private recipes look missing to everyone but their owner.
  if (!r || (r.visibility !== 'public' && r.user_id !== u?.id)) throw new HttpError(404, 'Recipe not found');
  if (r.kind === 'review' && r.user_id !== u?.id && !u?.admin && !await env.DB.prepare(`SELECT 1 FROM recipes r WHERE r.id = ? AND ${await gearShown(env)}`).bind(id).first())
    throw new HttpError(404, 'Recipe not found');
  let comments = [];
  if (r.visibility === 'public') {
    comments = (await env.DB.prepare(
      `SELECT c.id, c.body, ${await hasCmPhotos(env) ? 'c.images' : "'[]' AS images"}, c.created_at, c.user_id, u.name, ${AVATAR} AS avatar FROM comments c JOIN users u ON u.id = c.user_id WHERE c.recipe_id = ? AND u.blocked = 0 ORDER BY c.created_at`
    ).bind(id).all()).results.map(c => ({ id: c.id, body: c.body, images: JSON.parse(c.images), created_at: c.created_at, author: { id: c.user_id, name: c.name, avatar: c.avatar } }));
  }
  const out = recipeOut(r);
  const linked = out.kind === 'tutorial' ? await linkedRecipes(env, out.steps, u?.id) : {};
  // A recipe lists the public tutorials that use it in a step.
  const usedIn = out.kind === 'recipe' ? (await env.DB.prepare(
    `SELECT id, title FROM recipes WHERE kind = 'tutorial' AND visibility = 'public' AND steps LIKE ? ORDER BY updated_at DESC LIMIT 20`
  ).bind(`%"recipe":"${id}"%`).all()).results : [];
  return json({ recipe: out, comments, linked, usedIn, ...(out.kind === 'review' ? { spec: REVIEW } : {}) });
}

const IMAGE_ID = /^[0-9a-f-]{36}$/, RECIPE_ID = /^[\w-]{1,64}$/;
const LEVELS = ['beginner', 'intermediate', 'advanced'];
// 'palette': paints matched to a photo's colours, stored like a recipe (one step per colour, no recipe links or video).
// 'challenge': a random palette challenge entry: the palette the painter was given (one step per paint) and a photo of the finished model.
// 'desk': Showcase, a model a painter wants to show: 1 to DESK_PHOTOS photos (the first is the cover, the rest are
// photo-only steps), with optional title, model, description and tagged paints (the paints list).
// 'review': a painter's rating of one paint or paint set (worker/reviews.js), with optional photos like a Showcase post.
const KINDS = ['recipe', 'tutorial', 'palette', 'challenge', 'desk', 'review'];
const DESK_PHOTOS = 6, DESK_PAINTS = 40;
const CHAL_SCHEMES = ['comp', 'split', 'ana', 'triad', 'rect', 'square'];

// Validate the steps and make sure every photo they use was uploaded by this user.
function cleanSteps(raw) {
  if (!Array.isArray(raw)) return [];
  if (raw.length > 30) throw new HttpError(400, 'Too many steps (max 30)');
  const steps = raw.map((s, i) => {
    const mix = (Array.isArray(s?.mix) ? s.mix : []).filter(m => typeof m?.k === 'string' && m.k && m.k.length <= 120)
      .map(m => ({ k: m.k, parts: Math.min(20, Math.max(1, Math.round(Number(m.parts) || 1))) }));
    if (mix.length > 8) throw new HttpError(400, `Step ${i + 1} has too many paints (max 8)`);
    const image = typeof s?.image === 'string' && IMAGE_ID.test(s.image) ? s.image : '';
    const recipe = typeof s?.recipe === 'string' && RECIPE_ID.test(s.recipe) ? s.recipe : '';
    return { title: str(s?.title, 80, `Step ${i + 1} name`), text: str(s?.text, 4000, `Step ${i + 1} details`), image, mix, recipe };
  }).filter(s => s.title || s.text || s.image || s.mix.length || s.recipe);
  return steps;
}

async function checkImagesOwned(env, u, ids) {
  for (const id of ids) {
    const row = await env.DB.prepare('SELECT user_id FROM images WHERE id = ?').bind(id).first();
    if (!row || row.user_id !== u.id) throw new HttpError(400, 'A photo is missing, please upload it again');
  }
}

const recipeImages = r => new Set([r.cover, ...r.steps.map(s => s.image)].filter(Boolean));

async function deleteImages(env, ids) {
  ids = [...ids];
  if (!ids.length) return;
  if (env.IMAGES) await env.IMAGES.delete(ids.flatMap(id => [`img/${id}`, `thumb/${id}`]));
  await env.DB.batch(ids.map(id => env.DB.prepare('DELETE FROM images WHERE id = ?').bind(id)));
}

async function saveRecipe(request, env, id) {
  const u = await requireUser(request, env), b = await body(request);
  const kind = KINDS.includes(b.kind) ? b.kind : 'recipe';
  const steps = cleanSteps(b.steps);
  // Only tutorial steps can use a recipe, and only one this user can see. Its paints count as the tutorial's paints.
  let linkedPaints = [];
  if (kind === 'tutorial') {
    const linked = await linkedRecipes(env, steps, u.id);
    steps.forEach(s => { if (s.recipe && !linked[s.recipe]) s.recipe = ''; });
    linkedPaints = Object.values(linked).flatMap(l => l.paints);
  } else steps.forEach(s => { s.recipe = ''; });
  const m = b.meta && typeof b.meta === 'object' ? b.meta : {};
  const meta = kind === 'tutorial' ? {
    level: LEVELS.includes(m.level) ? m.level : '', time: str(m.time, 40, 'Time'), model: str(m.model, 120, 'Model'),
  } : kind === 'challenge' ? { scheme: CHAL_SCHEMES.includes(m.scheme) ? m.scheme : '', model: str(m.model, 120, 'Model') }
    : kind === 'desk' ? { model: str(m.model, 120, 'Model') } : {};
  let review = null;
  if (kind === 'review') {
    const gid = m.gear && typeof m.gear === 'object' ? m.gear.id : null, gear = gid ? await findGear(env, gid, u) : null;
    if (gid && !gear) throw new HttpError(400, "That gear isn't on the list any more. Pick it again.");
    review = reviewMeta(m, paintKeys(Array.isArray(b.paints) ? b.paints : [], 1), msg => { throw new HttpError(400, msg); }, gear);
    Object.assign(meta, review.meta);
  }
  const cover = typeof b.cover === 'string' && IMAGE_ID.test(b.cover) ? b.cover : '';
  if (kind === 'review') {
    // Photos are optional; any after the first are photo-only steps.
    const extra = steps.filter(s => s.image && s.image !== cover).map(s => ({ title: '', text: '', image: s.image, mix: [], recipe: '' }));
    if (extra.length + (cover ? 1 : 0) > REVIEW_PHOTOS) throw new HttpError(400, `Up to ${REVIEW_PHOTOS} photos per review`);
    steps.splice(0, steps.length, ...extra);
  }
  if (kind === 'desk') {
    if (!cover) throw new HttpError(400, 'Add a photo of your model');
    // Extra photos only: no step names, text or paints.
    const extra = steps.filter(s => s.image && s.image !== cover).map(s => ({ title: '', text: '', image: s.image, mix: [], recipe: '' }));
    if (extra.length > DESK_PHOTOS - 1) throw new HttpError(400, `Up to ${DESK_PHOTOS} photos per post`);
    steps.splice(0, steps.length, ...extra);
    // Nothing has to be filled in but the photo, so an empty title becomes the model name, else "<name>'s model".
    if (!str(b.title, 120, 'Title')) b.title = meta.model || `${u.name}'s model`.slice(0, 120);
  }
  if (kind === 'challenge') {
    if (!cover) throw new HttpError(400, 'Add a photo of your finished model');
    if (!steps.length || steps.length > 12) throw new HttpError(400, 'A challenge palette has 1 to 12 paints');
    steps.forEach(s => { s.text = ''; s.image = ''; s.mix = s.mix.slice(0, 1); });
  }
  // "paints" is every paint in the steps plus any extras listed separately; it drives list swatches and the wheel button.
  // Water can be part of a step's mix (to show a thinning ratio) but isn't a paint, so it's left out here.
  const paints = review ? review.paints : paintKeys([...steps.flatMap(s => s.mix.map(m => m.k)), ...(Array.isArray(b.paints) ? b.paints : [])].filter(k => k !== 'water'), kind === 'desk' ? DESK_PAINTS : 60);
  // One review per painter per paint or set: a second one is refused, so they edit the first.
  if (review) {
    const [w, args] = sameProduct(review.meta, paints);
    const dup = await env.DB.prepare(`SELECT id FROM recipes WHERE user_id = ? AND kind = 'review' AND id != ? AND ${w}`).bind(u.id, id || '', ...args).first();
    if (dup) throw new HttpError(409, "You've already reviewed this. Open your review from your profile to edit it.");
  }
  for (const k of linkedPaints) if (paints.length < 60 && !paints.includes(k)) paints.push(k);
  const rec = {
    kind,
    meta: JSON.stringify(meta),
    title: str(b.title, 120, 'Title', { required: true }),
    summary: str(b.summary, 300, 'Summary'),
    body: str(b.body, 20000, 'Notes'),
    link: str(b.link, 500, 'Video link'),
    paints: JSON.stringify(paints),
    steps: JSON.stringify(steps),
    cover,
    // A blocked account can keep notes for itself but can't share anything.
    visibility: b.visibility === 'public' && !u.blocked ? 'public' : 'private',
  };
  if (rec.link && !/^https?:\/\//i.test(rec.link)) throw new HttpError(400, 'Link must start with http:// or https://');
  const used = recipeImages({ cover, steps });
  const t = now(), isNew = !id;
  let removed = [];
  if (id) {
    const old = await env.DB.prepare('SELECT user_id, cover, steps FROM recipes WHERE id = ?').bind(id).first();
    if (!old || old.user_id !== u.id) throw new HttpError(404, 'Recipe not found');
    const before = recipeImages({ cover: old.cover, steps: JSON.parse(old.steps || '[]') });
    await checkImagesOwned(env, u, [...used].filter(i => !before.has(i)));
    removed = [...before].filter(i => !used.has(i));
    await env.DB.prepare('UPDATE recipes SET kind=?, title=?, summary=?, body=?, link=?, paints=?, steps=?, cover=?, meta=?, visibility=?, updated_at=? WHERE id=?')
      .bind(rec.kind, rec.title, rec.summary, rec.body, rec.link, rec.paints, rec.steps, rec.cover, rec.meta, rec.visibility, t, id).run();
  } else {
    await checkImagesOwned(env, u, [...used]);
    id = crypto.randomUUID();
    await env.DB.prepare('INSERT INTO recipes (id, user_id, kind, title, summary, body, link, paints, steps, cover, meta, visibility, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, u.id, rec.kind, rec.title, rec.summary, rec.body, rec.link, rec.paints, rec.steps, rec.cover, rec.meta, rec.visibility, t, t).run();
  }
  await deleteImages(env, removed);
  return json({ recipe: recipeOut(await loadRecipe(env, id, u.id)) }, isNew ? 201 : 200);
}

async function deleteRecipe(request, env, id) {
  const u = await requireUser(request, env);
  const r = await env.DB.prepare('SELECT user_id, cover, steps FROM recipes WHERE id = ?').bind(id).first();
  if (!r || (r.user_id !== u.id && !u.admin)) throw new HttpError(404, 'Recipe not found');
  const cmImgs = await commentImages(env, 'recipe_id = ?', [id]);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM comments WHERE recipe_id = ?').bind(id),
    env.DB.prepare('DELETE FROM votes WHERE recipe_id = ?').bind(id),
    env.DB.prepare('DELETE FROM saves WHERE recipe_id = ?').bind(id),
    env.DB.prepare('DELETE FROM recipes WHERE id = ?').bind(id),
  ]);
  await deleteImages(env, recipeImages({ cover: r.cover, steps: JSON.parse(r.steps || '[]') }));
  await dropUnusedImages(env, cmImgs);
  return json({ ok: true });
}

/* ---------- photos ---------- */

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE = 5 * 1024 * 1024;

// The page shrinks photos before upload; the raw image bytes are the request body.
// Before a photo is stored: the account must not be blocked, a typed-in email must be confirmed, at most
// UPLOADS_PER_HOUR an hour, and the automatic check (scanImage) must not refuse it.
const UPLOADS_PER_HOUR = 30;

async function uploadImage(request, env) {
  const u = await requireUser(request, env);
  if (!env.IMAGES) throw new HttpError(503, 'Photo storage is not set up yet');
  if (u.blocked) throw new HttpError(403, 'This account has been blocked from uploading photos');
  if (u.email && !u.email_verified) throw new HttpError(403, 'Please confirm your email before uploading photos. You can send the confirmation email from your account page.');
  const type = (request.headers.get('Content-Type') || '').split(';')[0].trim();
  if (!IMAGE_TYPES.includes(type)) throw new HttpError(400, 'Photos must be JPEG, PNG or WebP');
  const data = await request.arrayBuffer();
  if (!data.byteLength) throw new HttpError(400, 'Empty photo');
  if (data.byteLength > MAX_IMAGE) throw new HttpError(413, 'Photo is too large (max 5 MB)');
  const t = now();
  const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM images WHERE user_id = ? AND created_at > ?').bind(u.id, t - 3600000).first();
  if (c.n >= UPLOADS_PER_HOUR) throw new HttpError(429, "You've uploaded a lot of photos this hour, please try again later");
  const scan = await scanImage(env, data, type);
  if (scan.refused) {
    // The photo isn't kept; the attempt is logged for the admin page so repeat tries stand out.
    await env.DB.prepare("INSERT INTO reports (id, kind, target_id, reason, note, reporter_id, created_at) VALUES (?, 'upload', ?, 'auto', ?, NULL, ?)")
      .bind(crypto.randomUUID(), u.id, scan.reason, t).run();
    throw new HttpError(422, "This photo can't be uploaded because it looks like it breaks the site rules. If you think that's a mistake, tell us with the Feedback button.");
  }
  const id = crypto.randomUUID();
  await env.IMAGES.put(`img/${id}`, data, { httpMetadata: { contentType: type } });
  await env.DB.prepare('INSERT INTO images (id, user_id, content_type, size, scan, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, u.id, type, data.byteLength, scan.result, t).run();
  return json({ id, url: `/api/images/${id}` }, 201);
}

// The automatic check: a Workers AI vision model (binding AI) looks at each photo before it is stored.
// If the model can't be reached the photo is kept but marked 'unchecked', so it stands out on the admin page.
const SCAN_MODEL = '@cf/meta/llama-4-scout-17b-16e-instruct';
const SCAN_PROMPT = `You check photos uploaded to a miniature painting website, where people share photos of painted tabletop miniatures and models, paints, palettes, artwork and their painting desk.
Decide if this photo breaks the site rules.
Not allowed: nudity or sexual content (photos or artwork); real gore, injuries or violence against people or animals; hate symbols shown to promote hate; illegal drugs; anything sexual or harmful involving children.
Allowed: painted miniatures and models even when they show monsters, skulls, blood effects, gore or battle scenes; fantasy and sci-fi artwork without nudity; everyday photos of people, pets, places and things.
Answer with JSON only, either {"allowed": true} or {"allowed": false, "reason": "<a few words>"}.`;

function toBase64(buf) {
  const a = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000));
  return btoa(s);
}

async function scanImage(env, data, type) {
  // Local development (npm run dev runs without Workers AI): DEV_SCAN=ok|refuse|unchecked in .dev.vars fakes the answer.
  if (env.DEV_LOGIN === '1' && env.DEV_SCAN) return env.DEV_SCAN === 'refuse' ? { refused: true, reason: 'dev test' } : { result: env.DEV_SCAN };
  if (!env.AI) return { result: 'unchecked' };
  try {
    const r = await env.AI.run(SCAN_MODEL, {
      messages: [{ role: 'user', content: [
        { type: 'text', text: SCAN_PROMPT },
        { type: 'image_url', image_url: { url: `data:${type};base64,${toBase64(data)}` } },
      ] }],
      max_tokens: 60, temperature: 0,
    });
    let v = r?.response;
    if (typeof v === 'string') { const m = v.match(/\{[^{}]*\}/); v = m ? JSON.parse(m[0]) : null; }
    if (v && v.allowed === true) return { result: 'ok' };
    if (v && v.allowed === false) return { refused: true, reason: String(v.reason || 'breaks the site rules').slice(0, 200) };
    console.error('Photo check gave no answer', JSON.stringify(r).slice(0, 300));
  } catch (e) { console.error('Photo check failed', e); }
  return { result: 'unchecked' };
}

// Photo IDs are random, so a private tutorial's photos can only be found by someone who has the link.
// A photo an admin hid looks missing to everyone but admins. Browsers keep a copy but check back on every view
// (a quick "not modified" answer when nothing changed), so a hidden or deleted photo stops showing straight away.
async function getImage(request, env, id) {
  if (!env.IMAGES || !IMAGE_ID.test(id)) return json({ error: 'Not found' }, 404);
  const row = await env.DB.prepare('SELECT hidden FROM images WHERE id = ?').bind(id).first();
  if (!row) return json({ error: 'Not found' }, 404);
  if (row.hidden && !(await currentUser(request, env))?.admin) return json({ error: 'Not found' }, 404);
  const obj = await env.IMAGES.get(`img/${id}`, { onlyIf: request.headers });
  if (!obj) return json({ error: 'Not found' }, 404);
  const type = obj.httpMetadata?.contentType;
  const headers = {
    'Content-Type': IMAGE_TYPES.includes(type) ? type : 'application/octet-stream',
    'Cache-Control': row.hidden ? 'private, no-store' : 'no-cache',
    ETag: obj.httpEtag,
    'X-Content-Type-Options': 'nosniff',
  };
  if (!('body' in obj)) return new Response(null, { status: 304, headers });
  return new Response(obj.body, { headers });
}

/* ---------- reports & moderation ---------- */

// The Report button on public recipes, tutorials, palettes and profiles. Anyone can report, signed in or not;
// each sender (by IP) can send REPORTS_PER_HOUR an hour. Reports are emailed to FEEDBACK_TO (else the first ADMIN_EMAILS).
const REPORT_REASONS = { nudity: 'Nudity or sexual content', violence: 'Violence or gore', hate: 'Hate or harassment', spam: 'Spam or scam', other: 'Something else' };
const REPORTS_PER_HOUR = 10;

async function addReport(request, env, url) {
  const b = await body(request);
  if (b.website) return json({ ok: true });
  const kind = ['user', 'message', 'forum', 'chat', 'swatch'].includes(b.kind) ? b.kind : 'recipe';
  const target = typeof b.id === 'string' && RECIPE_ID.test(b.id) ? b.id : '';
  const reason = REPORT_REASONS[b.reason] ? b.reason : 'other';
  const note = str(b.note, 1000, 'Details');
  const u = await currentUser(request, env), t = now();
  let row;
  if (kind === 'message') {
    // Only someone who received a private message can report it, and that lets moderators read that one message.
    if (!u || !await hasMessages(env)) throw new HttpError(404, 'Message not found');
    const m = await env.DB.prepare("SELECT m.side, c.a_id, c.b_id, c.kind, c.a_token, u.name FROM messages m JOIN conversations c ON c.id = m.conversation_id LEFT JOIN users u ON u.id = m.user_id WHERE m.id = ? AND c.kind = 'direct'").bind(target).first();
    const side = m && sideOf(m, u, '');
    if (!side || side === m.side) throw new HttpError(404, 'Message not found');
    row = { name: m.name || '(deleted account)' };
  } else if (kind === 'forum') {
    // A forum post (the opening post or a reply), by its id.
    row = await hasForum(env) && await env.DB.prepare('SELECT t.id AS thread_id, t.title AS name FROM forum_posts p JOIN forum_threads t ON t.id = p.thread_id WHERE p.id = ? AND p.deleted = 0').bind(target).first();
    if (!row) throw new HttpError(404, 'Post not found');
  } else if (kind === 'chat') {
    // A chat message, by its id. Only members can see chat, so only members can report it.
    row = u && await hasChat(env) && await env.DB.prepare('SELECT r.id AS room_id, r.name, m.id FROM chat_messages m JOIN chat_rooms r ON r.id = m.room_id WHERE m.id = ?').bind(target).first();
    if (!row) throw new HttpError(404, 'Message not found');
  } else if (kind === 'swatch') {
    // A painted swatch on a paint page (migration 0033): an open report hides it until an admin deals with it.
    const s = await hasSchema(env, 'paint_swatches') && await env.DB.prepare('SELECT paint_key FROM paint_swatches WHERE id = ?').bind(target).first();
    const paint = s && await paintByKey(env, url, s.paint_key);
    if (!paint) throw new HttpError(404, 'Swatch not found');
    row = { name: paint.n, url: paint.url };
  } else row = kind === 'recipe'
    ? await env.DB.prepare("SELECT title AS name FROM recipes WHERE id = ? AND visibility = 'public'").bind(target).first()
    : await env.DB.prepare('SELECT name FROM users WHERE id = ?').bind(target).first();
  if (!row) throw new HttpError(404, kind === 'recipe' ? 'Recipe not found' : 'Painter not found');
  const ip = await sha256('report:' + (request.headers.get('CF-Connecting-IP') || ''));
  const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE ip_hash = ? AND created_at > ?').bind(ip, t - 3600000).first();
  if (c.n >= REPORTS_PER_HOUR) throw new HttpError(429, "Thanks! You've sent a lot of reports this hour, please try again later");
  await env.DB.prepare('INSERT INTO reports (id, kind, target_id, reason, note, reporter_id, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), kind, target, reason, note, u?.id || null, ip, t).run();
  const to = env.FEEDBACK_TO || adminEmails(env)[0];
  if (to) {
    const what = kind === 'recipe' ? `"${row.name}" (${url.origin}/#/recipe/${target})` : kind === 'forum' ? `a forum post in "${row.name}" (${url.origin}/#/forum/t/${row.thread_id})` : kind === 'chat' ? `a chat message in #${row.name} (${url.origin}/#/chat/${row.room_id}?m=${target})` : kind === 'swatch' ? `a painted swatch of ${row.name} (${url.origin}${row.url}#swatches)` : kind === 'message' ? `a private message from ${row.name}` : `the profile of ${row.name} (${url.origin}/#/u/${target})`;
    try {
      await sendMail(env, to, `[Painters Desk] Report: ${REPORT_REASONS[reason]}`,
        `Someone reported ${what}.\n\nReason: ${REPORT_REASONS[reason]}\n\n${note ? 'Details: ' + note + '\n\n' : ''}Reported by: ${u ? u.name : 'someone not signed in'}`,
        `${url.origin}/#/admin`, 'Open moderation');
    } catch (e) { console.error('Report email failed', e); }
  }
  return json({ ok: true });
}

// Every photo a recipe uses: its cover and step photos.
const usedImages = r => [r.cover, ...JSON.parse(r.steps || '[]').map(s => s.image)].filter(Boolean);

// The admin page: open reports (newest first) and the most recent photos, each with where it is used.
async function moderation(request, env) {
  await requireAdmin(request, env);
  const users = new Map((await env.DB.prepare('SELECT id, name, email, email_verified, avatar_image, blocked, created_at FROM users').all()).results.map(x => [x.id, x]));
  const recipes = (await env.DB.prepare('SELECT id, user_id, title, kind, visibility, cover, steps FROM recipes').all()).results;
  const usedIn = new Map(), add = (img, where) => { if (!usedIn.has(img)) usedIn.set(img, []); usedIn.get(img).push(where); };
  for (const r of recipes) for (const img of new Set(usedImages(r))) add(img, { type: 'recipe', id: r.id, title: r.title, kind: r.kind, visibility: r.visibility });
  for (const x of users.values()) if (x.avatar_image) add(x.avatar_image, { type: 'icon', id: x.id });
  if (await hasCommissions(env)) for (const c of (await env.DB.prepare('SELECT user_id, photos FROM commissions').all()).results)
    for (const img of JSON.parse(c.photos || '[]')) add(img, { type: 'portfolio', id: c.user_id });
  const forum = await hasForum(env);
  if (forum) for (const p of (await env.DB.prepare("SELECT p.thread_id, p.images, t.title FROM forum_posts p JOIN forum_threads t ON t.id = p.thread_id WHERE p.images != '[]'").all()).results)
    for (const img of JSON.parse(p.images)) add(img, { type: 'forum', id: p.thread_id, title: p.title });
  const chat = await hasChat(env);
  if (chat) for (const m of (await env.DB.prepare("SELECT m.id, m.room_id, m.images, r.name FROM chat_messages m JOIN chat_rooms r ON r.id = m.room_id WHERE m.images != '[]'").all()).results)
    for (const img of JSON.parse(m.images)) add(img, { type: 'chat', id: m.room_id, msg: m.id, title: m.name });
  if (await hasMsgPhotos(env)) for (const m of (await env.DB.prepare("SELECT m.id, m.images, c.id AS conv, c.kind FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE m.images != '[]'").all()).results)
    for (const img of JSON.parse(m.images)) add(img, { type: 'message', id: m.conv, kind: m.kind });
  if (await hasCmPhotos(env)) for (const c of (await env.DB.prepare("SELECT c.recipe_id, c.images, r.title FROM comments c JOIN recipes r ON r.id = c.recipe_id WHERE c.images != '[]'").all()).results)
    for (const img of JSON.parse(c.images)) add(img, { type: 'comment', id: c.recipe_id, title: c.title });
  if (await hasSchema(env, 'backlog')) for (const b of (await env.DB.prepare('SELECT user_id, name, photo FROM backlog WHERE photo IS NOT NULL').all()).results)
    add(b.photo, { type: 'backlog', id: b.user_id, title: b.name });
  if (await hasSchema(env, 'custom_paints')) for (const c of (await env.DB.prepare('SELECT user_id, name, photo FROM custom_paints WHERE photo IS NOT NULL').all()).results)
    add(c.photo, { type: 'custom', id: c.user_id, title: c.name });
  const swatchPaint = async k => { const x = await paintByKey(env, new URL(request.url), k); return x ? { name: x.n, url: x.url } : { name: k.split('|').slice(2).join('|'), url: '' }; };
  if (await hasSchema(env, 'paint_swatches')) for (const x of (await env.DB.prepare('SELECT user_id, paint_key, image FROM paint_swatches').all()).results) {
    const sp = await swatchPaint(x.paint_key);
    add(x.image, { type: 'swatch', id: sp.url, title: sp.name });
  }
  const person = id => { const x = users.get(id); return x ? { id: x.id, name: x.name, blocked: !!x.blocked, unconfirmed: !!x.email && !x.email_verified, created_at: x.created_at } : { id, name: '(deleted account)', blocked: false }; };
  const imgRow = i => ({ id: i.id, hidden: !!i.hidden, scan: i.scan, size: i.size, created_at: i.created_at, user: person(i.user_id), used: usedIn.get(i.id) || [] });
  const images = (await env.DB.prepare('SELECT * FROM images ORDER BY created_at DESC LIMIT 60').all()).results.map(imgRow);
  const rows = (await env.DB.prepare("SELECT * FROM reports WHERE status = 'open' ORDER BY created_at DESC LIMIT 100").all()).results;
  const imgById = async ids => ids.length ? (await env.DB.prepare(`SELECT * FROM images WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results.map(imgRow) : [];
  const reports = [];
  for (const r of rows) {
    const o = { id: r.id, kind: r.kind, reason: r.reason, label: REPORT_REASONS[r.reason] || 'Refused at upload', note: r.note, created_at: r.created_at, reporter: r.reporter_id ? person(r.reporter_id) : null };
    if (r.kind === 'recipe') {
      const rec = recipes.find(x => x.id === r.target_id);
      o.target = rec ? { id: rec.id, title: rec.title, kind: rec.kind, visibility: rec.visibility } : null;
      o.user = rec ? person(rec.user_id) : null;
      o.images = rec ? await imgById([...new Set(usedImages(rec))]) : [];
    } else if (r.kind === 'message') {
      const m = await env.DB.prepare(`SELECT user_id, body, ${await hasMsgPhotos(env) ? 'images' : "'[]' AS images"}, created_at FROM messages WHERE id = ?`).bind(r.target_id).first();
      o.message = m ? { body: m.body, created_at: m.created_at } : null;
      o.user = m?.user_id ? person(m.user_id) : null;
      o.images = m ? await imgById(JSON.parse(m.images || '[]')) : [];
    } else if (r.kind === 'forum') {
      const p = forum && await env.DB.prepare('SELECT p.id, p.user_id, p.body, p.images, p.first, p.hidden, p.deleted, p.created_at, t.id AS thread_id, t.title FROM forum_posts p JOIN forum_threads t ON t.id = p.thread_id WHERE p.id = ?').bind(r.target_id).first();
      o.post = p && !p.deleted ? { id: p.id, body: p.body, first: !!p.first, hidden: !!p.hidden, created_at: p.created_at, thread: { id: p.thread_id, title: p.title } } : null;
      o.user = p?.user_id ? person(p.user_id) : null;
      o.images = o.post ? await imgById(JSON.parse(p.images || '[]')) : [];
    } else if (r.kind === 'chat') {
      const m = chat && await env.DB.prepare('SELECT m.id, m.user_id, m.body, m.images, m.hidden, m.created_at, r.id AS room_id, r.name FROM chat_messages m JOIN chat_rooms r ON r.id = m.room_id WHERE m.id = ?').bind(r.target_id).first();
      o.chat = m ? { id: m.id, body: m.body, hidden: !!m.hidden, created_at: m.created_at, room: { id: m.room_id, name: m.name } } : null;
      o.user = m?.user_id ? person(m.user_id) : null;
      if (o.user && chat) o.user.muted = (await env.DB.prepare('SELECT until FROM chat_mutes WHERE user_id = ? AND until > ?').bind(m.user_id, now()).first())?.until || null;
      o.images = m ? await imgById(JSON.parse(m.images || '[]')) : [];
    } else if (r.kind === 'swatch') {
      const x = await hasSchema(env, 'paint_swatches') && await env.DB.prepare('SELECT * FROM paint_swatches WHERE id = ?').bind(r.target_id).first();
      o.swatch = x ? { id: x.id, hex: x.hex, note: x.note, paint: await swatchPaint(x.paint_key) } : null;
      o.user = x ? person(x.user_id) : null;
      o.images = x ? await imgById([x.image]) : [];
    } else {
      o.user = person(r.target_id);
      const icon = r.kind === 'user' && users.get(r.target_id)?.avatar_image;
      o.images = icon ? await imgById([icon]) : [];
    }
    reports.push(o);
  }
  return json({ reports, images });
}

// Hide a photo (it stops loading for everyone but admins) or show it again: { hidden: true | false }.
async function hideImage(request, env, id) {
  await requireAdmin(request, env);
  const b = await body(request);
  const r = await env.DB.prepare('UPDATE images SET hidden = ? WHERE id = ?').bind(b.hidden === false ? 0 : 1, id).run();
  if (!r.meta.changes) throw new HttpError(404, 'Photo not found');
  return json({ ok: true, hidden: b.hidden !== false });
}

// Delete a photo for good, and take it out of every recipe and profile that used it.
async function adminDeleteImage(request, env, id) {
  await requireAdmin(request, env);
  if (!IMAGE_ID.test(id)) throw new HttpError(404, 'Photo not found');
  const rows = (await env.DB.prepare('SELECT id, cover, steps FROM recipes WHERE cover = ? OR steps LIKE ?').bind(id, `%"${id}"%`).all()).results;
  const stmts = rows.map(r => env.DB.prepare('UPDATE recipes SET cover = ?, steps = ? WHERE id = ?').bind(
    r.cover === id ? '' : r.cover, JSON.stringify(JSON.parse(r.steps || '[]').map(s => (s.image === id ? { ...s, image: '' } : s))), r.id));
  stmts.push(env.DB.prepare("UPDATE users SET avatar_image = '' WHERE avatar_image = ?").bind(id));
  if (await hasForum(env)) for (const p of (await env.DB.prepare('SELECT id, images FROM forum_posts WHERE images LIKE ?').bind(`%"${id}"%`).all()).results)
    stmts.push(env.DB.prepare('UPDATE forum_posts SET images = ? WHERE id = ?').bind(JSON.stringify(JSON.parse(p.images).filter(i => i !== id)), p.id));
  if (await hasChat(env)) for (const m of (await env.DB.prepare('SELECT id, images FROM chat_messages WHERE images LIKE ?').bind(`%"${id}"%`).all()).results)
    stmts.push(env.DB.prepare('UPDATE chat_messages SET images = ? WHERE id = ?').bind(JSON.stringify(JSON.parse(m.images).filter(i => i !== id)), m.id));
  if (await hasMsgPhotos(env)) for (const m of (await env.DB.prepare('SELECT id, images FROM messages WHERE images LIKE ?').bind(`%"${id}"%`).all()).results)
    stmts.push(env.DB.prepare('UPDATE messages SET images = ? WHERE id = ?').bind(JSON.stringify(JSON.parse(m.images).filter(i => i !== id)), m.id));
  if (await hasCmPhotos(env)) for (const c of (await env.DB.prepare('SELECT id, images FROM comments WHERE images LIKE ?').bind(`%"${id}"%`).all()).results)
    stmts.push(env.DB.prepare('UPDATE comments SET images = ? WHERE id = ?').bind(JSON.stringify(JSON.parse(c.images).filter(i => i !== id)), c.id));
  // A painted swatch is its photo, so the swatch goes with it.
  if (await hasSchema(env, 'paint_swatches')) stmts.push(env.DB.prepare('DELETE FROM paint_swatches WHERE image = ?').bind(id));
  await env.DB.batch(stmts);
  await deleteImages(env, [id]);
  return json({ ok: true });
}

// Block an account or unblock it: { blocked: true | false }. Blocking makes all its recipes private and hides its
// picture, profile text and comments; it can no longer upload, comment or share. Unblocking doesn't make anything public again.
async function blockUser(request, env, id) {
  const admin = await requireAdmin(request, env), b = await body(request);
  if (id === admin.id) throw new HttpError(400, "You can't block yourself");
  const on = b.blocked !== false, stmts = [env.DB.prepare('UPDATE users SET blocked = ? WHERE id = ?').bind(on ? 1 : 0, id)];
  if (on) stmts.push(env.DB.prepare("UPDATE recipes SET visibility = 'private' WHERE user_id = ?").bind(id));
  const r = await env.DB.batch(stmts);
  if (!r[0].meta.changes) throw new HttpError(404, 'Painter not found');
  return json({ ok: true, blocked: on });
}

// Mark a report as dealt with ({ status: 'done' }) or reopen it ({ status: 'open' }).
async function resolveReport(request, env, id) {
  await requireAdmin(request, env);
  const b = await body(request), done = b.status !== 'open';
  const r = await env.DB.prepare('UPDATE reports SET status = ?, resolved_at = ? WHERE id = ?').bind(done ? 'done' : 'open', done ? now() : null, id).run();
  if (!r.meta.changes) throw new HttpError(404, 'Report not found');
  return json({ ok: true });
}

/* ---------- comments (public recipes, signed-in users) ---------- */

// A comment holds up to CM_PHOTOS photos once migration 0032 adds comments.images; until then comments are text only.
const CM_PHOTOS = 4, COMMENT_GAP = 10000;
let cmPhotosReady = false;
async function hasCmPhotos(env) {
  if (!cmPhotosReady) cmPhotosReady = await hasSchema(env, 'comments.images');
  return cmPhotosReady;
}
// The photo ids on the comments that match a WHERE clause, to tidy away once those comments are deleted.
async function commentImages(env, where, args) {
  if (!await hasCmPhotos(env)) return [];
  return (await env.DB.prepare(`SELECT images FROM comments WHERE images != '[]' AND ${where}`).bind(...args).all()).results.flatMap(c => JSON.parse(c.images));
}

async function addComment(request, env, recipeId) {
  const u = await requireUser(request, env), b = await body(request);
  if (u.blocked) throw new HttpError(403, 'This account has been blocked from commenting');
  const pics = await hasCmPhotos(env), text = str(b.body, 2000, 'Comment');
  const images = pics ? [...new Set((Array.isArray(b.images) ? b.images : []).filter(i => typeof i === 'string' && IMAGE_ID.test(i)))] : [];
  if (images.length > CM_PHOTOS) throw new HttpError(400, `Too many photos (max ${CM_PHOTOS})`);
  if (!text && !images.length) throw new HttpError(400, pics ? 'Write a comment or add a photo' : 'Comment is required');
  await checkImagesOwned(env, u, images);
  const r = await env.DB.prepare('SELECT visibility FROM recipes WHERE id = ?').bind(recipeId).first();
  if (!r || r.visibility !== 'public') throw new HttpError(404, 'Recipe not found');
  // The gap check and the insert are one statement, so two quick posts can't both slip past it.
  const id = crypto.randomUUID(), t = now();
  const ins = await env.DB.prepare(`INSERT INTO comments (id, recipe_id, user_id, body, ${pics ? 'images, ' : ''}created_at)
    SELECT ?1, ?2, ?3, ?4, ${pics ? '?6, ' : ''}?5 WHERE NOT EXISTS (SELECT 1 FROM comments WHERE user_id = ?3 AND created_at > ?5 - ${COMMENT_GAP})`)
    .bind(id, recipeId, u.id, text, t, ...(pics ? [JSON.stringify(images)] : [])).run();
  if (!ins.meta.changes) throw new HttpError(429, 'Please wait a few seconds before commenting again');
  return json({ comment: { id, body: text, images, created_at: t, author: { id: u.id, name: u.name, avatar: u.avatar } } }, 201);
}

// A comment can be removed by its author, by the recipe's owner, or by an admin.
async function deleteComment(request, env, id) {
  const u = await requireUser(request, env);
  const c = await env.DB.prepare(`SELECT c.user_id, r.user_id AS owner, ${await hasCmPhotos(env) ? 'c.images' : "'[]' AS images"} FROM comments c JOIN recipes r ON r.id = c.recipe_id WHERE c.id = ?`).bind(id).first();
  if (!c || (c.user_id !== u.id && c.owner !== u.id && !u.admin)) throw new HttpError(404, 'Comment not found');
  await env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(id).run();
  await dropUnusedImages(env, JSON.parse(c.images));
  return json({ ok: true });
}

/* ---------- views, upvotes & saves (public recipes) ---------- */

// The page sends this once per browser session per recipe. The author's own visits don't count.
async function addView(request, env, recipeId) {
  const u = await currentUser(request, env);
  await env.DB.prepare("UPDATE recipes SET views = views + 1 WHERE id = ? AND visibility = 'public' AND user_id != ?")
    .bind(recipeId, u?.id || '').run();
  return json({ ok: true });
}

// One upvote per signed-in user; { on: false } takes it back. Authors can't upvote their own.
async function setVote(request, env, recipeId) {
  const u = await requireUser(request, env), b = await body(request);
  const r = await env.DB.prepare('SELECT user_id, visibility FROM recipes WHERE id = ?').bind(recipeId).first();
  if (!r || r.visibility !== 'public') throw new HttpError(404, 'Recipe not found');
  if (r.user_id === u.id) throw new HttpError(400, "You can't upvote your own");
  if (b.on === false) await env.DB.prepare('DELETE FROM votes WHERE recipe_id = ? AND user_id = ?').bind(recipeId, u.id).run();
  else await env.DB.prepare('INSERT OR IGNORE INTO votes (recipe_id, user_id, created_at) VALUES (?, ?, ?)').bind(recipeId, u.id, now()).run();
  const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM votes WHERE recipe_id = ?').bind(recipeId).first();
  return json({ votes: c.n, voted: b.on !== false });
}

// Save a public recipe to your "Saved" list; { on: false } removes it.
// Saving also upvotes it (except your own); unsaving leaves the upvote alone.
async function setSave(request, env, recipeId) {
  const u = await requireUser(request, env), b = await body(request);
  if (b.on === false) await env.DB.prepare('DELETE FROM saves WHERE recipe_id = ? AND user_id = ?').bind(recipeId, u.id).run();
  else {
    const r = await env.DB.prepare('SELECT user_id, visibility FROM recipes WHERE id = ?').bind(recipeId).first();
    if (!r || r.visibility !== 'public') throw new HttpError(404, 'Recipe not found');
    const t = now(), stmts = [env.DB.prepare('INSERT OR IGNORE INTO saves (recipe_id, user_id, created_at) VALUES (?, ?, ?)').bind(recipeId, u.id, t)];
    if (r.user_id !== u.id) stmts.push(env.DB.prepare('INSERT OR IGNORE INTO votes (recipe_id, user_id, created_at) VALUES (?, ?, ?)').bind(recipeId, u.id, t));
    await env.DB.batch(stmts);
  }
  const v = await loadRecipe(env, recipeId, u.id);
  return json({ saved: b.on !== false, votes: v?.vote_count || 0, voted: !!v?.voted });
}

/* ---------- commission painters ---------- */

// A painter can add a commission listing to their profile: a pitch, styles, a price guide, turnaround, up to
// COMMISSION_PHOTOS portfolio photos and COMMISSION_LINKS links. Listed painters show in the Commission painters list.
// The contact form emails the painter with Reply-To set to the sender, so neither email is shown on the site.
const COMMISSION_PHOTOS = 12, COMMISSION_LINKS = 4, MESSAGES_PER_HOUR = 5, MESSAGES_PER_DAY = 20;
let commissionsReady = false;
// The tables come with migration 0013. Until it is applied, listings are simply missing instead of breaking profiles.
async function hasCommissions(env) {
  if (!commissionsReady) commissionsReady = await hasSchema(env, 'commissions');
  return commissionsReady;
}
async function needCommissions(env) {
  if (!await hasCommissions(env)) throw new HttpError(503, 'Commission listings are not set up on this server yet');
}

// Hidden photos are left out for everyone, so a moderator hiding one doesn't leave a broken picture in the gallery.
async function visiblePhotos(env, ids) {
  if (!ids.length) return [];
  const hidden = new Set((await env.DB.prepare(`SELECT id FROM images WHERE hidden = 1 AND id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results.map(r => r.id));
  return ids.filter(id => !hidden.has(id));
}

const commissionOut = (c, photos, contact) => ({
  open: !!c.open, pitch: c.pitch, styles: c.styles, price: c.price, turnaround: c.turnaround,
  links: JSON.parse(c.links || '[]'), photos, contact, updated_at: c.updated_at,
});

// The form only shows when the painter turned it on, their email is confirmed and the site can send email.
const canContact = (env, c) => !!c.contact && !!c.email && !!c.email_verified && mailReady(env);

// The listing shown on a public profile, or null when the painter isn't listed.
async function commissionFor(env, id) {
  if (!await hasCommissions(env)) return null;
  const c = await env.DB.prepare('SELECT c.*, u.email, u.email_verified FROM commissions c JOIN users u ON u.id = c.user_id WHERE c.user_id = ? AND c.listed = 1').bind(id).first();
  if (!c) return null;
  return commissionOut(c, await visiblePhotos(env, JSON.parse(c.photos || '[]')), canContact(env, c));
}

// GET /api/painters?open=1&q=: listed painters, the ones taking work first, then the most recently updated.
async function listPainters(request, env, url) {
  if (!await hasCommissions(env)) return json({ painters: [] });
  const q = (url.searchParams.get('q') || '').trim().slice(0, 100).replace(/[%_]/g, ''), open = url.searchParams.get('open') === '1';
  const where = ['c.listed = 1', 'u.blocked = 0'], args = [];
  if (open) where.push('c.open = 1');
  if (q) { where.push('(u.name LIKE ? OR c.pitch LIKE ? OR c.styles LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const rows = (await env.DB.prepare(
    `SELECT c.*, u.id AS uid, u.name, ${AVATAR} AS avatar, u.email, u.email_verified,
       (SELECT COUNT(*) FROM recipes r WHERE r.user_id = u.id AND r.visibility = 'public' AND r.kind = 'tutorial') AS tutorials
     FROM commissions c JOIN users u ON u.id = c.user_id WHERE ${where.join(' AND ')} ORDER BY c.open DESC, c.updated_at DESC LIMIT 100`
  ).bind(...args).all()).results;
  const shown = new Set(await visiblePhotos(env, rows.flatMap(r => JSON.parse(r.photos || '[]'))));
  return json({
    painters: rows.map(r => ({
      id: r.uid, name: r.name, avatar: r.avatar, tutorials: r.tutorials,
      ...commissionOut(r, JSON.parse(r.photos || '[]').filter(id => shown.has(id)), canContact(env, r)),
    })),
  });
}

// The signed-in painter's own listing, for the account page (also when it isn't listed).
async function getCommission(request, env) {
  const u = await requireUser(request, env);
  if (!await hasCommissions(env)) return json({ commission: null, unavailable: true });
  const c = await env.DB.prepare('SELECT * FROM commissions WHERE user_id = ?').bind(u.id).first();
  return json({
    commission: c ? { listed: !!c.listed, ...commissionOut(c, JSON.parse(c.photos || '[]'), !!c.contact) } : null,
    // Why the contact form wouldn't show yet, if it wouldn't.
    contactIssue: !mailReady(env) ? 'mail' : !u.email ? 'noemail' : !u.email_verified ? 'unconfirmed' : '',
  });
}

async function saveCommission(request, env) {
  const u = await requireUser(request, env), b = await body(request);
  await needCommissions(env);
  const listed = !!b.listed;
  if (listed && u.blocked) throw new HttpError(403, 'This account has been blocked from sharing publicly');
  const pitch = str(b.pitch, 1500, 'About your commissions'), styles = str(b.styles, 200, 'Styles'),
    price = str(b.price, 200, 'Prices'), turnaround = str(b.turnaround, 100, 'Turnaround');
  const links = [...new Set((Array.isArray(b.links) ? b.links : []).map(l => str(l, 300, 'Link')).filter(Boolean))];
  if (links.length > COMMISSION_LINKS) throw new HttpError(400, `Up to ${COMMISSION_LINKS} links`);
  for (const l of links) if (!/^https?:\/\/[^\s/]+\.\S+$/i.test(l)) throw new HttpError(400, 'Each link must be a web address starting with https://');
  const photos = [...new Set((Array.isArray(b.photos) ? b.photos : []).filter(id => typeof id === 'string'))];
  if (photos.length > COMMISSION_PHOTOS) throw new HttpError(400, `Up to ${COMMISSION_PHOTOS} photos`);
  if (photos.some(id => !IMAGE_ID.test(id))) throw new HttpError(400, 'Bad photo');
  await checkImagesOwned(env, u, photos);
  if (listed && !photos.length) throw new HttpError(400, 'Add at least one photo of your work to be listed');
  if (listed && !pitch) throw new HttpError(400, 'Write a few words about your commissions to be listed');
  const old = await env.DB.prepare('SELECT photos FROM commissions WHERE user_id = ?').bind(u.id).first(), t = now();
  await env.DB.prepare(`INSERT INTO commissions (user_id, listed, open, pitch, styles, price, turnaround, links, photos, contact, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET listed = excluded.listed, open = excluded.open, pitch = excluded.pitch, styles = excluded.styles,
      price = excluded.price, turnaround = excluded.turnaround, links = excluded.links, photos = excluded.photos, contact = excluded.contact, updated_at = excluded.updated_at`)
    .bind(u.id, listed ? 1 : 0, b.open === false ? 0 : 1, pitch, styles, price, turnaround, JSON.stringify(links), JSON.stringify(photos), b.contact === false ? 0 : 1, t, t).run();
  // Photos taken out of the portfolio are deleted, unless the painter also uses them as their icon or in a recipe.
  const gone = JSON.parse(old?.photos || '[]').filter(id => !photos.includes(id) && id !== u.avatar_image);
  if (gone.length) {
    const used = new Set((await env.DB.prepare('SELECT cover, steps FROM recipes WHERE user_id = ?').bind(u.id).all()).results.flatMap(usedImages));
    await deleteImages(env, gone.filter(id => !used.has(id)));
  }
  return getCommission(request, env);
}

// POST /api/painters/:id/message { message, website }: the contact form. The sender must be signed in with a
// confirmed email (it becomes the Reply-To, so it has to be theirs), and can send MESSAGES_PER_HOUR an hour.
async function messagePainter(request, env, url, id) {
  const u = await requireUser(request, env), b = await body(request);
  if (b.website) return json({ ok: true });
  await needCommissions(env);
  if (u.blocked) throw new HttpError(403, 'This account has been blocked from sending messages');
  if (!u.email || !u.email_verified) throw new HttpError(403, 'Please confirm your email first, so the painter can reply to you. You can send the confirmation email from your account page.');
  if (id === u.id) throw new HttpError(400, "You can't message yourself");
  const message = str(b.message, 3000, 'Message', { required: true });
  if (message.length < 20) throw new HttpError(400, 'Please say a little more about what you would like painted');
  const c = await env.DB.prepare('SELECT c.*, u.email, u.email_verified, u.blocked FROM commissions c JOIN users u ON u.id = c.user_id WHERE c.user_id = ? AND c.listed = 1').bind(id).first();
  if (!c || c.blocked) throw new HttpError(404, 'Painter not found');
  if (!canContact(env, c)) throw new HttpError(400, "This painter isn't taking messages through the site. Try the links on their profile.");
  const t = now();
  const n = await env.DB.prepare('SELECT COALESCE(SUM(created_at > ?), 0) AS hour, COUNT(*) AS day FROM commission_messages WHERE sender_id = ? AND created_at > ?').bind(t - 3600000, u.id, t - 86400000).first();
  if (n.hour >= MESSAGES_PER_HOUR || n.day >= MESSAGES_PER_DAY) throw new HttpError(429, "You've sent a lot of messages recently, please try again later");
  await sendMail(env, c.email, `Commission enquiry from ${u.name} on The Painters Desk`,
    `${u.name} sent you a message from your commission listing on The Painters Desk.\n\n${message}\n\nReply to this email to answer them: your reply goes straight to their email address, and they will see yours. If this message breaks the site rules, use Report on their profile.`,
    `${url.origin}/#/u/${u.id}`, 'See their profile', u.email);
  await env.DB.prepare('INSERT INTO commission_messages (id, painter_id, sender_id, message, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), id, u.id, message, t).run();
  return json({ ok: true });
}

/* ---------- following ---------- */

// The table comes with migration 0017. Until it is applied the Follow button and the Following lists are hidden.
// A painter can follow FOLLOWS_PER_DAY painters a day, so following can't be used to spam people's follower counts.
const FOLLOWS_PER_DAY = 100;
let followsReady = false;
async function hasFollows(env) {
  if (!followsReady) followsReady = await hasSchema(env, 'follows');
  return followsReady;
}

// Follower counts for a profile, and whether the viewer follows them.
async function followInfo(env, id, viewer) {
  if (!await hasFollows(env)) return null;
  const r = await env.DB.prepare('SELECT (SELECT COUNT(*) FROM follows WHERE followed_id = ?1) AS followers, (SELECT COUNT(*) FROM follows WHERE user_id = ?1) AS following, (SELECT COUNT(*) FROM follows WHERE user_id = ?2 AND followed_id = ?1) AS mine').bind(id, viewer?.id || '').first();
  return { followers: r.followers, following: r.following, followed: !!r.mine };
}

// PUT /api/follows/:id { on }: follow or unfollow a painter.
async function setFollow(request, env, id) {
  const u = await requireUser(request, env), b = await body(request);
  if (!await hasFollows(env)) throw new HttpError(503, 'Following is not set up on this server yet');
  if (b.on === false) await env.DB.prepare('DELETE FROM follows WHERE user_id = ? AND followed_id = ?').bind(u.id, id).run();
  else {
    if (id === u.id) throw new HttpError(400, "You can't follow yourself");
    const o = await env.DB.prepare('SELECT name, blocked FROM users WHERE id = ?').bind(id).first();
    if (!o || o.blocked) throw new HttpError(404, 'Painter not found');
    // Someone who blocked you (or whom you blocked) can't be followed. It reads like any other refusal.
    if (await hasMessages(env) && await env.DB.prepare('SELECT 1 FROM user_blocks WHERE (user_id = ?1 AND blocked_id = ?2) OR (user_id = ?2 AND blocked_id = ?1)').bind(u.id, id).first())
      throw new HttpError(403, `You can't follow ${o.name}.`);
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM follows WHERE user_id = ? AND created_at > ?').bind(u.id, now() - 86400000).first();
    if (n.n >= FOLLOWS_PER_DAY) throw new HttpError(429, "You've followed a lot of painters today, please try again tomorrow");
    await env.DB.prepare('INSERT OR IGNORE INTO follows (user_id, followed_id, created_at) VALUES (?, ?, ?)').bind(u.id, id, now()).run();
  }
  return json(await followInfo(env, id, u));
}

/* ---------- the Painters list ---------- */

// The column comes with migration 0016. Until it is applied everyone is listed and the setting to hide is missing.
let findableReady = false;
async function hasFindable(env) {
  if (!findableReady) findableReady = await hasSchema(env, 'users.findable');
  return findableReady;
}

// GET /api/people?q=&sort=active|new&offset=: painters to find and message, PEOPLE_PAGE at a time. Blocked accounts,
// sign-ups that never confirmed their email, and people who turned the list off are left out.
// rel=following|followers (signed in): only the painters you follow, or who follow you, including ones not in the list.
// active: the most public recipes, tutorials and palettes first, then the most recently active.
const PEOPLE_PAGE = 48;
async function listPeople(request, env, url) {
  const q = (url.searchParams.get('q') || '').trim().slice(0, 60).replace(/[%_]/g, '');
  const sort = url.searchParams.get('sort') === 'new' ? 'new' : 'active';
  const offset = Math.max(0, Math.min(5000, parseInt(url.searchParams.get('offset'), 10) || 0));
  const where = ['u.blocked = 0', "(u.email IS NULL OR u.email = '' OR u.email_verified = 1)"], args = [];
  const rel = ['following', 'followers'].includes(url.searchParams.get('rel')) ? url.searchParams.get('rel') : '';
  if (rel) {
    const me = await requireUser(request, env);
    if (!await hasFollows(env)) return json({ people: [], more: false });
    where.push(rel === 'following' ? 'u.id IN (SELECT followed_id FROM follows WHERE user_id = ?)' : 'u.id IN (SELECT user_id FROM follows WHERE followed_id = ?)');
    args.push(me.id);
  } else if (await hasFindable(env)) where.push('u.findable = 1');
  if (q) { where.push('u.name LIKE ?'); args.push(`%${q}%`); }
  const listed = await hasCommissions(env) ? '(SELECT c.listed FROM commissions c WHERE c.user_id = u.id)' : '0';
  const rows = (await env.DB.prepare(
    `SELECT u.id, u.name, ${AVATAR} AS avatar, u.bio, u.created_at, ${listed} AS commissions,
       SUM(r.kind = 'tutorial') AS tutorials, SUM(r.kind = 'recipe') AS recipes, SUM(r.kind = 'palette') AS palettes,
       COUNT(r.id) AS works, MAX(r.updated_at) AS active_at
     FROM users u LEFT JOIN recipes r ON r.user_id = u.id AND r.visibility = 'public'
     WHERE ${where.join(' AND ')} GROUP BY u.id
     ORDER BY ${sort === 'new' ? 'u.created_at DESC' : 'works DESC, COALESCE(active_at, u.created_at) DESC'} LIMIT ? OFFSET ?`
  ).bind(...args, PEOPLE_PAGE + 1, offset).all()).results;
  return json({
    people: rows.slice(0, PEOPLE_PAGE).map(p => ({
      id: p.id, name: p.name, avatar: p.avatar, bio: (p.bio || '').slice(0, 160), created_at: p.created_at,
      tutorials: p.tutorials || 0, recipes: p.recipes || 0, palettes: p.palettes || 0, commissions: !!p.commissions,
    })),
    more: rows.length > PEOPLE_PAGE,
  });
}

// PUT /api/me/findable { on }: show me in the Painters list and its search, or not.
async function setFindable(request, env) {
  const u = await requireUser(request, env), b = await body(request);
  if (!await hasFindable(env)) throw new HttpError(503, 'This setting is not available on this server yet');
  await env.DB.prepare('UPDATE users SET findable = ? WHERE id = ?').bind(b.on === false ? 0 : 1, u.id).run();
  return json({ user: await currentUser(request, env) });
}

/* ---------- messages: feedback replies and messages between painters ---------- */

// Conversations live in migration 0015 (see it for what each column means). Until it is applied, Feedback still
// works as before and the Messages pages stay hidden.
// MSG_MAX characters a message. Painters can send DM_PER_HOUR / DM_PER_DAY messages and start NEW_CHATS_PER_DAY
// conversations a day, and only UNANSWERED messages to someone who hasn't replied yet, so nobody can be flooded.
// Anonymous feedback senders can write ANON_PER_HOUR follow-ups an hour (by IP).
const MSG_MAX = 2000, MSG_PHOTOS = 4, DM_PER_HOUR = 30, DM_PER_DAY = 200, NEW_CHATS_PER_DAY = 10, UNANSWERED = 3, ANON_PER_HOUR = 10;
const TEAM = { id: null, name: 'The Painters Desk team', avatar: '/icons/icon-192.png', team: true };
let messagesReady = false;
async function hasMessages(env) {
  if (!messagesReady) messagesReady = await hasSchema(env, 'conversations');
  return messagesReady;
}
// Photos in messages (migration 0023 adds messages.images). Until it is applied, messages are text only.
let msgPhotosReady = false;
async function hasMsgPhotos(env) {
  if (!msgPhotosReady) msgPhotosReady = await hasSchema(env, 'messages.images');
  return msgPhotosReady;
}
async function needMessages(env) {
  if (!await hasMessages(env)) throw new HttpError(503, 'Messages are not set up on this server yet');
}

// Someone who sends feedback without signing in gets a random token kept in their browser (sent as X-Pd-Token),
// so the replies can find their way back to them. Only its hash is stored.
async function anonToken(request) {
  const t = request.headers.get('X-Pd-Token') || '';
  return /^[\w-]{32,100}$/.test(t) ? sha256('fbtoken:' + t) : '';
}

// Which side of a conversation the viewer is on ('a', 'b' or null). Admins are side b of every feedback conversation.
// `team` is set when an admin opens feedback from the team view (?team=1): they act as the team even on feedback
// they sent themselves, so they can read, answer and mark it dealt with.
function sideOf(c, u, token, team) {
  if (team && c.kind === 'feedback' && u?.admin) return 'b';
  if (u && c.a_id === u.id) return 'a';
  if (!c.a_id && token && c.a_token === token) return 'a';
  if (c.kind === 'direct' && u && c.b_id === u.id) return 'b';
  if (c.kind === 'feedback' && u?.admin) return 'b';
  return null;
}

// The picture SQL for a users table joined under another name.
const avatarAs = alias => AVATAR.replace(/\bu\./g, alias + '.');
const CONV_SELECT = `SELECT c.*, f.kind AS fb_kind, f.page AS fb_page, f.email AS fb_email,
  ua.name AS a_name, ${avatarAs('ua')} AS a_avatar, ua.blocked AS a_blocked, ub.name AS b_name, ${avatarAs('ub')} AS b_avatar, ub.blocked AS b_blocked,
  (SELECT body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_body,
  (SELECT side FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_side
  FROM conversations c LEFT JOIN feedback f ON f.id = c.feedback_id LEFT JOIN users ua ON ua.id = c.a_id LEFT JOIN users ub ON ub.id = c.b_id`;

const personOf = (c, s) => c[s + '_id']
  ? (c[s + '_name'] != null ? { id: c[s + '_id'], name: c[s + '_name'], avatar: c[s + '_avatar'], blocked: !!c[s + '_blocked'] } : { id: c[s + '_id'], name: '(deleted account)', avatar: null, gone: true })
  : null;

// A conversation as the viewer on `side` sees it. The team sees who sent feedback (and the email they gave);
// the sender only ever sees "The Painters Desk team", never which admin answered.
function convOut(c, side) {
  const other = side === 'a' ? 'b' : 'a';
  let who;
  if (c.kind === 'feedback') who = side === 'a' ? TEAM : personOf(c, 'a') || { id: null, name: 'Someone not signed in', avatar: null, anon: true };
  else who = personOf(c, other);
  const out = {
    id: c.id, kind: c.kind, other: who, status: c.status, updated_at: c.updated_at,
    last: c.last_body == null ? null : { body: c.last_body.slice(0, 140) || '📷 Photo', mine: c.last_side === side },
    unread: c[other + '_last'] > c[side + '_read'],
  };
  if (c.kind === 'feedback') {
    out.feedback = { kind: FEEDBACK_KINDS[c.fb_kind] || 'Feedback', page: side === 'b' ? c.fb_page || '' : '' };
    if (side === 'b') { out.feedback.email = c.fb_email || ''; out.feedback.onSite = !!(c.a_id || c.a_token); }
  }
  return out;
}

// GET /api/inbox: the viewer's conversations, newest first. ?team=1 (admins): every feedback conversation, open ones first.
async function inbox(request, env, url) {
  if (!await hasMessages(env)) return json({ conversations: [], unavailable: true });
  const u = await currentUser(request, env), token = await anonToken(request);
  if (url.searchParams.get('team') === '1') {
    if (!u?.admin) throw new HttpError(403, 'Admins only');
    const rows = (await env.DB.prepare(`${CONV_SELECT} WHERE c.kind = 'feedback' ORDER BY c.status = 'open' DESC, c.updated_at DESC LIMIT 200`).all()).results;
    return json({ conversations: rows.map(c => convOut(c, 'b')) });
  }
  if (!u && !token) return json({ conversations: [] });
  const rows = (await env.DB.prepare(`${CONV_SELECT} WHERE (c.a_id = ?1 AND c.a_hidden = 0) OR (c.kind = 'direct' AND c.b_id = ?1 AND c.b_hidden = 0)
    OR (c.a_id IS NULL AND ?2 != '' AND c.a_token = ?2 AND c.a_hidden = 0) ORDER BY c.updated_at DESC LIMIT 200`).bind(u?.id || '', token).all()).results;
  return json({ conversations: rows.map(c => convOut(c, sideOf(c, u, token))) });
}

// GET /api/inbox/unread: how many conversations have something new, for the badge on Messages (and, for admins,
// how many open feedback conversations are waiting on the team, how many followed forum threads have new replies,
// and how many chat messages @mention the viewer that they haven't seen).
async function unreadCount(request, env) {
  if (!await hasMessages(env)) return json({ n: 0, team: 0, unavailable: true });
  const u = await currentUser(request, env), token = await anonToken(request);
  if (!u && !token) return json({ n: 0, team: 0 });
  const r = await env.DB.prepare(`SELECT COUNT(*) AS n FROM conversations WHERE (a_id = ?1 AND a_hidden = 0 AND b_last > a_read)
    OR (kind = 'direct' AND b_id = ?1 AND b_hidden = 0 AND a_last > b_read) OR (a_id IS NULL AND ?2 != '' AND a_token = ?2 AND b_last > a_read)`).bind(u?.id || '', token).first();
  const team = u?.admin ? (await env.DB.prepare("SELECT COUNT(*) AS n FROM conversations WHERE kind = 'feedback' AND status = 'open' AND a_last > b_read").first()).n : 0;
  const forum = u && forumOpen(env, u) && await hasForum(env) ? (await env.DB.prepare(`SELECT COUNT(*) AS n FROM forum_follows f JOIN forum_threads t ON t.id = f.thread_id
    WHERE f.user_id = ? AND t.last_at > f.read_at`).bind(u.id).first()).n : 0;
  const chat = u && await hasChat(env) ? (await env.DB.prepare(`SELECT COUNT(*) AS n FROM chat_mentions n JOIN chat_messages m ON m.id = n.message_id
    LEFT JOIN users u ON u.id = m.user_id WHERE n.user_id = ? AND n.read = 0 AND ${CHAT_SHOWN}`).bind(u.id).first()).n : 0;
  return json({ n: r.n, team, forum, chat });
}

// Whether u can message painter id, and if not, why. Returns { other, why } (why is '' when they can).
async function directCheck(env, u, id) {
  const o = await env.DB.prepare(`SELECT u.id, u.name, ${AVATAR} AS avatar, u.blocked, u.dm FROM users u WHERE u.id = ?`).bind(id).first();
  if (!o) throw new HttpError(404, 'Painter not found');
  const other = { id: o.id, name: o.name, avatar: o.avatar };
  if (o.id === u.id) return { other, why: "You can't message yourself" };
  if (u.blocked) return { other, why: 'This account has been blocked from sending messages' };
  if (u.email && !u.email_verified) return { other, why: 'Please confirm your email first. You can send the confirmation email from your account page.' };
  if (o.blocked) return { other, why: `${o.name} can't get messages right now.` };
  const blocks = (await env.DB.prepare('SELECT user_id FROM user_blocks WHERE (user_id = ?1 AND blocked_id = ?2) OR (user_id = ?2 AND blocked_id = ?1)').bind(u.id, o.id).all()).results;
  if (blocks.some(b => b.user_id === u.id)) return { other, why: `You've blocked ${o.name}. Unblock them to send a message.`, blockedByMe: true };
  // Being blocked reads the same as having messages turned off, so nobody learns that they were blocked.
  if (blocks.length) return { other, why: `${o.name} isn't taking messages right now.` };
  return { other, why: '', dm: !!o.dm };
}

const pairOf = (x, y) => (x < y ? `${x}|${y}` : `${y}|${x}`);

async function loadConversation(env, id) {
  const c = await env.DB.prepare(`${CONV_SELECT} WHERE c.id = ?`).bind(id).first();
  if (!c) throw new HttpError(404, 'Conversation not found');
  return c;
}

// Can this side write in this conversation? Returns '' or the reason they can't.
async function replyIssue(env, c, side, u) {
  if (c.kind === 'feedback') {
    if (side === 'b' && !c.a_id && !c.a_token && !c.fb_email) return "This was sent without signing in or an email, before replies on the site existed, so a reply can't reach them.";
    if (side === 'b' && c.a_id && c.a_name == null) return 'This person has deleted their account.';
    return '';
  }
  const otherId = c[(side === 'a' ? 'b' : 'a') + '_id'];
  const r = await directCheck(env, u, otherId).catch(e => ({ why: e.status === 404 ? 'This painter has deleted their account.' : e.message }));
  return r.why;
}

// GET /api/conversations/:id: the messages (newest 300), and marks the conversation read for the viewer.
async function getConversation(request, env, url, id) {
  await needMessages(env);
  const u = await currentUser(request, env), token = await anonToken(request);
  const c = await loadConversation(env, id), side = sideOf(c, u, token, url.searchParams.get('team') === '1');
  if (!side) throw new HttpError(404, 'Conversation not found');
  const pics = await hasMsgPhotos(env);
  const rows = (await env.DB.prepare(`SELECT id, side, body, ${pics ? 'images' : "'[]' AS images"}, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 300`).bind(id).all()).results.reverse();
  await env.DB.prepare(`UPDATE conversations SET ${side}_read = ? WHERE id = ?`).bind(now(), id).run();
  const why = await replyIssue(env, c, side, u);
  let blockedByMe = false;
  if (c.kind === 'direct') blockedByMe = !!(await env.DB.prepare('SELECT 1 FROM user_blocks WHERE user_id = ? AND blocked_id = ?').bind(u.id, c[(side === 'a' ? 'b' : 'a') + '_id']).first());
  const out = convOut(c, side);
  out.unread = false;
  return json({ conversation: out, side, why, blockedByMe, photos: pics, messages: rows.map(m => ({ id: m.id, mine: m.side === side, body: m.body, images: JSON.parse(m.images || '[]'), created_at: m.created_at })) });
}

// Add a message from `side`, after the limits for that kind of sender, then email the other side if they want that.
async function addMessage(request, env, url, c, side, u, b) {
  const t = now(), other = side === 'a' ? 'b' : 'a';
  const images = await messagePhotos(env, u, b);
  const text = str(b.message, MSG_MAX, 'Message', { required: !images.length });
  const why = await replyIssue(env, c, side, u);
  if (why) throw new HttpError(403, why);
  let ip = '';
  if (!u) {
    ip = await sha256('feedback:' + (request.headers.get('CF-Connecting-IP') || ''));
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM messages WHERE ip_hash = ? AND created_at > ?').bind(ip, t - 3600000).first();
    if (n.n >= ANON_PER_HOUR) throw new HttpError(429, "You've sent a lot of messages this hour, please try again later");
  } else if (!(c.kind === 'feedback' && side === 'b')) {
    const n = await env.DB.prepare('SELECT COALESCE(SUM(created_at > ?), 0) AS hour, COUNT(*) AS day FROM messages WHERE user_id = ? AND created_at > ?').bind(t - 3600000, u.id, t - 86400000).first();
    if (n.hour >= DM_PER_HOUR || n.day >= DM_PER_DAY) throw new HttpError(429, "You've sent a lot of messages recently, please try again later");
  }
  if (c.kind === 'direct' && !c[other + '_last']) {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM messages WHERE conversation_id = ? AND side = ?').bind(c.id, side).first();
    if (n.n >= UNANSWERED) throw new HttpError(429, `Please wait for ${c[other + '_name']} to reply before sending more.`);
  }
  // A feedback sender writing again reopens it for the team.
  const status = c.kind === 'feedback' && side === 'a' ? 'open' : c.status;
  await env.DB.batch([
    images.length
      ? env.DB.prepare('INSERT INTO messages (id, conversation_id, side, user_id, body, images, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(crypto.randomUUID(), c.id, side, u.id, text, JSON.stringify(images), ip, t)
      : env.DB.prepare('INSERT INTO messages (id, conversation_id, side, user_id, body, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(crypto.randomUUID(), c.id, side, u?.id || null, text, ip, t),
    env.DB.prepare(`UPDATE conversations SET ${side}_last = ?1, ${side}_read = ?1, ${side}_hidden = 0, ${other}_hidden = 0, status = ?2, updated_at = ?1 WHERE id = ?3`).bind(t, status, c.id),
  ]);
  await notify(env, url, c, side, u, text, images, t);
  return json({ ok: true, id: c.id });
}

// The photos sent with a message: up to MSG_PHOTOS, uploaded by this (signed-in) sender. Uploading already needs an
// account in good standing with a confirmed email, and every photo goes through the automatic check (uploadImage).
async function messagePhotos(env, u, b) {
  const images = [...new Set((Array.isArray(b.images) ? b.images : []).filter(i => typeof i === 'string' && IMAGE_ID.test(i)))];
  if (!images.length) return images;
  if (!u) throw new HttpError(403, 'Sign in to send photos');
  if (!await hasMsgPhotos(env)) throw new HttpError(503, "Photos in messages aren't switched on yet");
  if (u.blocked) throw new HttpError(403, 'This account has been blocked from sending photos');
  if (images.length > MSG_PHOTOS) throw new HttpError(400, `Too many photos (max ${MSG_PHOTOS})`);
  await checkImagesOwned(env, u, images);
  return images;
}

// Emails about new messages. To keep inboxes quiet, someone gets one email per conversation until they open it again
// (except a reply to an anonymous feedback sender, which can only reach them by email, so each reply is sent).
async function notify(env, url, c, side, u, text, images, t) {
  if (!mailReady(env)) return;
  const other = side === 'a' ? 'b' : 'a', link = `${url.origin}/#/inbox/${c.id}`;
  const fresh = c[other + '_mailed'] <= c[other + '_read'];
  const n = images.length, said = (text || '') + (n ? `${text ? '\n\n' : ''}(${n === 1 ? 'a photo, see it' : n + ' photos, see them'} on the site)` : '');
  let to = '', subject, body, button = 'Read it', always = false;
  if (c.kind === 'feedback' && side === 'a') {
    to = env.FEEDBACK_TO || adminEmails(env)[0];
    subject = `[Painters Desk] Reply to feedback from ${u ? u.name : 'someone not signed in'}`;
    body = `${u ? u.name : 'Someone who isn\'t signed in'} answered on their feedback:\n\n${said}`;
    button = 'Reply on the site';
  } else {
    const r = c[other + '_id'] ? await env.DB.prepare('SELECT name, email, email_verified, dm_mail FROM users WHERE id = ?').bind(c[other + '_id']).first() : null;
    if (r && r.dm_mail && r.email && r.email_verified) to = r.email;
    if (c.kind === 'feedback') {
      subject = 'The Painters Desk team replied to your feedback';
      if (to) body = `Hi ${r.name},\n\nWe replied to the feedback you sent. Open your messages on The Painters Desk to read it and answer.\n\nYou can turn these emails off on your account page.`;
      else if (c.fb_email && (!r || !r.email_verified)) {
        // They gave this address for a reply, so the reply itself goes in the email.
        to = c.fb_email; always = true;
        // Photo links go in too, since this email may be the only way the reply reaches them.
        const links = images.map(id => `${url.origin}/api/images/${id}`).join('\n');
        body = `Thanks for your feedback. Here is our reply:\n\n${text}${n ? `${text ? '\n\n' : ''}${n === 1 ? 'Photo' : 'Photos'}:\n${links}` : ''}\n\nYou can also answer on the site, in Messages, from the browser you sent your feedback with.`;
        button = 'Open The Painters Desk';
      }
    } else {
      subject = `${u.name} sent you a message on The Painters Desk`;
      body = `${u.name} sent you a message. Open your messages on The Painters Desk to read it and reply.\n\nYou can turn these emails off, stop people starting conversations with you, or block someone, on your account page and in the conversation.`;
    }
  }
  if (!to || (!fresh && !always)) return;
  try {
    await sendMail(env, to, subject, body, link, button);
    await env.DB.prepare(`UPDATE conversations SET ${other}_mailed = ? WHERE id = ?`).bind(t, c.id).run();
  } catch (e) { console.error('Message email failed', e); }
}

// POST /api/conversations/:id { message }: reply in a conversation.
async function replyConversation(request, env, url, id) {
  await needMessages(env);
  const b = await body(request);
  if (b.website) return json({ ok: true });
  const u = await currentUser(request, env), token = await anonToken(request);
  const c = await loadConversation(env, id), side = sideOf(c, u, token, url.searchParams.get('team') === '1');
  if (!side) throw new HttpError(404, 'Conversation not found');
  return addMessage(request, env, url, c, side, u, b);
}

// PUT /api/conversations/:id { hidden: true } deletes it from the viewer's inbox (until a new message comes);
// { status: 'done' | 'open' } marks feedback as dealt with (team only).
async function updateConversation(request, env, url, id) {
  await needMessages(env);
  const b = await body(request), u = await currentUser(request, env), token = await anonToken(request);
  const c = await loadConversation(env, id), side = sideOf(c, u, token, url.searchParams.get('team') === '1');
  if (!side) throw new HttpError(404, 'Conversation not found');
  if (b.status !== undefined) {
    if (c.kind !== 'feedback' || side !== 'b') throw new HttpError(403, 'Admins only');
    await env.DB.prepare('UPDATE conversations SET status = ? WHERE id = ?').bind(b.status === 'open' ? 'open' : 'done', id).run();
  }
  if (b.hidden !== undefined && !(c.kind === 'feedback' && side === 'b'))
    await env.DB.prepare(`UPDATE conversations SET ${side}_hidden = ? WHERE id = ?`).bind(b.hidden ? 1 : 0, id).run();
  return json({ ok: true });
}

// GET /api/conversations/with/:userId: the conversation with that painter if there is one, and whether a message can be sent.
async function conversationWith(request, env, id) {
  await needMessages(env);
  const u = await requireUser(request, env), r = await directCheck(env, u, id);
  const c = await env.DB.prepare('SELECT id FROM conversations WHERE pair = ?').bind(pairOf(u.id, id)).first();
  const why = r.why || (!c && !r.dm ? `${r.other.name} isn't taking new messages right now.` : '');
  return json({ id: c?.id || null, other: r.other, why, blockedByMe: !!r.blockedByMe });
}

// POST /api/conversations/with/:userId { message }: message a painter, starting the conversation if needed.
async function messageUser(request, env, url, id) {
  await needMessages(env);
  const u = await requireUser(request, env), b = await body(request);
  if (b.website) return json({ ok: true });
  const pair = pairOf(u.id, id);
  let c = await env.DB.prepare('SELECT id FROM conversations WHERE pair = ?').bind(pair).first();
  if (!c) {
    const r = await directCheck(env, u, id);
    if (r.why) throw new HttpError(403, r.why);
    if (!r.dm) throw new HttpError(403, `${r.other.name} isn't taking new messages right now.`);
    str(b.message, MSG_MAX, 'Message', { required: true });
    const t = now();
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM conversations WHERE kind = 'direct' AND a_id = ? AND created_at > ?").bind(u.id, t - 86400000).first();
    if (n.n >= NEW_CHATS_PER_DAY) throw new HttpError(429, "You've started a lot of conversations today, please try again tomorrow");
    await env.DB.prepare("INSERT OR IGNORE INTO conversations (id, kind, a_id, b_id, pair, created_at, updated_at) VALUES (?, 'direct', ?, ?, ?, ?, ?)")
      .bind(crypto.randomUUID(), u.id, id, pair, t, t).run();
    c = await env.DB.prepare('SELECT id FROM conversations WHERE pair = ?').bind(pair).first();
  }
  const full = await loadConversation(env, c.id);
  return addMessage(request, env, url, full, sideOf(full, u, ''), u, b);
}

// GET /api/blocks: the painters the user blocked. PUT /api/blocks/:id { blocked }: block or unblock one.
async function listBlocks(request, env) {
  const u = await requireUser(request, env);
  if (!await hasMessages(env)) return json({ blocks: [] });
  const rows = (await env.DB.prepare(`SELECT u.id, u.name, ${AVATAR} AS avatar FROM user_blocks b JOIN users u ON u.id = b.blocked_id WHERE b.user_id = ? ORDER BY b.created_at DESC`).bind(u.id).all()).results;
  return json({ blocks: rows });
}
async function setBlock(request, env, id) {
  await needMessages(env);
  const u = await requireUser(request, env), b = await body(request);
  if (id === u.id) throw new HttpError(400, "You can't block yourself");
  if (!await env.DB.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first()) throw new HttpError(404, 'Painter not found');
  if (b.blocked === false) await env.DB.prepare('DELETE FROM user_blocks WHERE user_id = ? AND blocked_id = ?').bind(u.id, id).run();
  else {
    await env.DB.prepare('INSERT OR IGNORE INTO user_blocks (user_id, blocked_id, created_at) VALUES (?, ?, ?)').bind(u.id, id, now()).run();
    // Blocking someone also ends following either way.
    if (await hasFollows(env)) await env.DB.prepare('DELETE FROM follows WHERE (user_id = ?1 AND followed_id = ?2) OR (user_id = ?2 AND followed_id = ?1)').bind(u.id, id).run();
  }
  return json({ ok: true, blocked: b.blocked !== false });
}

// PUT /api/me/messages { dm, dm_mail }: whether painters can start conversations with me, and whether I get emails about messages.
async function setMessagePrefs(request, env) {
  await needMessages(env);
  const u = await requireUser(request, env), b = await body(request);
  await env.DB.prepare('UPDATE users SET dm = ?, dm_mail = ? WHERE id = ?').bind(b.dm === false ? 0 : 1, b.dm_mail === false ? 0 : 1, u.id).run();
  return json({ user: await currentUser(request, env) });
}

// POST /api/inbox/claim: after signing in, feedback sent from this browser while signed out moves to the account.
async function claimInbox(request, env) {
  const u = await requireUser(request, env), token = await anonToken(request);
  if (!token || !await hasMessages(env)) return json({ ok: true, moved: 0 });
  const ids = (await env.DB.prepare("SELECT id, feedback_id FROM conversations WHERE a_id IS NULL AND a_token = ? AND kind = 'feedback'").bind(token).all()).results;
  if (ids.length) await env.DB.batch(ids.flatMap(c => [
    env.DB.prepare("UPDATE conversations SET a_id = ?, a_token = '' WHERE id = ?").bind(u.id, c.id),
    env.DB.prepare("UPDATE messages SET user_id = ? WHERE conversation_id = ? AND side = 'a'").bind(u.id, c.id),
    env.DB.prepare('UPDATE feedback SET user_id = ? WHERE id = ?').bind(u.id, c.feedback_id),
  ]));
  return json({ ok: true, moved: ids.length });
}

/* ---------- forum ---------- */

// Categories, threads and posts live in migration 0018 (see it for what each column means). Until it is applied the
// Forum page says it isn't open yet.
// A post is up to POST_MAX characters with FORUM_PHOTOS photos, FORUM_PAINTS paints and FORUM_RECIPES public recipes.
// Members can start THREADS_PER_HOUR / THREADS_PER_DAY threads and write POSTS_PER_HOUR / POSTS_PER_DAY posts,
// POST_GAP apart, and suggest SUGGESTIONS_PER_DAY categories. A reply emails at most FORUM_MAILS followers.
const POST_MAX = 8000, TITLE_MAX = 120, FORUM_PHOTOS = 6, FORUM_PAINTS = 12, FORUM_RECIPES = 3;
const THREADS_PER_HOUR = 5, THREADS_PER_DAY = 20, POSTS_PER_HOUR = 30, POSTS_PER_DAY = 200, POST_GAP = 10000, SUGGESTIONS_PER_DAY = 3;
const THREAD_PAGE = 30, THREAD_POSTS = 500, FORUM_MAILS = 50;
let forumReady = false;
async function hasForum(env) {
  if (!forumReady) forumReady = await hasSchema(env, 'forum_threads');
  return forumReady;
}
// The forum is paused for everyone, admins included (owner asked 2026-11-19), until the FORUM_OPEN variable is set to 1. Its data stays as it is.
const forumOpen = (env, u) => env.FORUM_OPEN === '1';
async function needForum(env) {
  if (!await hasForum(env)) throw new HttpError(503, 'The forum is not open on this server yet');
}

// Blocked accounts and sign-ups that never confirmed their email can read but not write.
function forumWriter(u) {
  if (u.blocked) throw new HttpError(403, 'This account has been blocked from posting');
  if (u.email && !u.email_verified) throw new HttpError(403, 'Please confirm your email first. You can send the confirmation email from your account page.');
}

async function forumLimits(env, u, newThread) {
  const t = now();
  const n = await env.DB.prepare(`SELECT COALESCE(SUM(created_at > ?1), 0) AS hour, COUNT(*) AS day, MAX(created_at) AS last,
    COALESCE(SUM(first = 1 AND created_at > ?1), 0) AS th_hour, COALESCE(SUM(first = 1), 0) AS th_day
    FROM forum_posts WHERE user_id = ?2 AND created_at > ?3`).bind(t - 3600000, u.id, t - 86400000).first();
  if (n.last && t - n.last < POST_GAP) throw new HttpError(429, 'Please wait a few seconds before posting again');
  if (newThread && (n.th_hour >= THREADS_PER_HOUR || n.th_day >= THREADS_PER_DAY)) throw new HttpError(429, "You've started a lot of threads recently, please try again later");
  if (n.hour >= POSTS_PER_HOUR || n.day >= POSTS_PER_DAY) throw new HttpError(429, "You've posted a lot recently, please try again later");
}

// A post's text, photos (uploaded by this user), paints and tagged recipes (public ones only).
async function cleanPost(env, u, b) {
  const text = str(b.body, POST_MAX, 'Post');
  const images = [...new Set((Array.isArray(b.images) ? b.images : []).filter(i => typeof i === 'string' && IMAGE_ID.test(i)))];
  if (images.length > FORUM_PHOTOS) throw new HttpError(400, `Too many photos (max ${FORUM_PHOTOS})`);
  if (!text && !images.length) throw new HttpError(400, 'Write something or add a photo');
  await checkImagesOwned(env, u, images);
  const paints = paintKeys(b.paints, FORUM_PAINTS);
  const recipes = [...new Set((Array.isArray(b.recipes) ? b.recipes : []).filter(i => typeof i === 'string' && RECIPE_ID.test(i)))];
  if (recipes.length > FORUM_RECIPES) throw new HttpError(400, `Too many recipes (max ${FORUM_RECIPES})`);
  if (recipes.length) {
    const ok = (await env.DB.prepare(`SELECT id FROM recipes WHERE visibility = 'public' AND id IN (${recipes.map(() => '?').join(',')})`).bind(...recipes).all()).results;
    if (ok.length !== recipes.length) throw new HttpError(400, 'A recipe you tagged is no longer public');
  }
  return { text, images, paints, recipes };
}

// Delete photos no recipe, profile, portfolio, chat message or other post still uses (a photo can be reused across them).
async function dropUnusedImages(env, ids) {
  const cm = await hasCommissions(env), ch = await hasChat(env), mp = await hasMsgPhotos(env), cp = await hasCmPhotos(env), bl = await hasSchema(env, 'backlog'), cu = await hasSchema(env, 'custom_paints'), sw = await hasSchema(env, 'paint_swatches'), gone = [];
  // One EXISTS per place a photo can be used, joined with OR: D1 refuses a compound SELECT (UNION ALL) with this many terms.
  const where = ['SELECT 1 FROM recipes WHERE cover = ?1 OR steps LIKE ?2', 'SELECT 1 FROM users WHERE avatar_image = ?1', 'SELECT 1 FROM forum_posts WHERE images LIKE ?2',
    cm && 'SELECT 1 FROM commissions WHERE photos LIKE ?2', ch && 'SELECT 1 FROM chat_messages WHERE images LIKE ?2', mp && 'SELECT 1 FROM messages WHERE images LIKE ?2',
    cp && 'SELECT 1 FROM comments WHERE images LIKE ?2', bl && 'SELECT 1 FROM backlog WHERE photo = ?1', cu && 'SELECT 1 FROM custom_paints WHERE photo = ?1',
    sw && 'SELECT 1 FROM paint_swatches WHERE image = ?1'].filter(Boolean).map(q => `EXISTS (${q})`).join(' OR ');
  for (const id of new Set(ids)) {
    const used = (await env.DB.prepare(`SELECT ${where} AS used`).bind(id, `%"${id}"%`).first())?.used;
    if (!used) gone.push(id);
  }
  await deleteImages(env, gone);
}

// The painters the viewer blocked: their posts are folded away for the viewer.
async function myBlocks(env, u) {
  if (!u || !await hasMessages(env)) return new Set();
  return new Set((await env.DB.prepare('SELECT blocked_id FROM user_blocks WHERE user_id = ?').bind(u.id).all()).results.map(r => r.blocked_id));
}

// Tagged recipes as cards: title, kind, author, and a colour strip (recipes and palettes) or photo (tutorials).
async function taggedRecipes(env, ids) {
  ids = [...new Set(ids)];
  if (!ids.length) return {};
  const rows = (await env.DB.prepare(`SELECT r.id, r.kind, r.title, r.cover, r.steps, u.name AS author_name FROM recipes r JOIN users u ON u.id = r.user_id
    WHERE r.visibility = 'public' AND r.id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results;
  return Object.fromEntries(rows.map(r => {
    const steps = JSON.parse(r.steps || '[]');
    return [r.id, { id: r.id, kind: r.kind, title: r.title, author: r.author_name, layers: r.kind === 'tutorial' ? [] : steps.map(s => s.mix),
      cover: r.cover || [...steps].reverse().find(s => s.image)?.image || '' }];
  }));
}

const FORUM_POST_SELECT = `SELECT p.*, u.name AS author_name, ${AVATAR} AS author_avatar, u.blocked AS author_blocked,
  (SELECT COUNT(*) FROM forum_votes v WHERE v.post_id = p.id) AS votes,
  EXISTS (SELECT 1 FROM forum_votes v WHERE v.post_id = p.id AND v.user_id = ?1) AS voted
  FROM forum_posts p LEFT JOIN users u ON u.id = p.user_id`;

// A post as the viewer sees it. Removed posts (by a moderator, or from a blocked account) keep their place but lose
// their content, except for admins, who see what was removed.
function postOut(p, recipes, viewer, blocks) {
  const removed = !!(p.hidden || p.author_blocked);
  const out = {
    id: p.id, first: !!p.first, created_at: p.created_at, edited_at: p.edited_at || null, votes: p.votes || 0, voted: !!p.voted,
    mine: !!viewer && p.user_id === viewer.id,
    author: p.user_id && p.author_name != null ? { id: p.user_id, name: p.author_name, avatar: p.author_avatar } : { id: null, name: '(deleted account)', avatar: null },
    body: '', images: [], paints: [], recipes: [],
  };
  if (p.deleted) out.deleted = true;
  else if (removed && !viewer?.admin) out.removed = true;
  else {
    if (removed) { out.hiddenByMod = !!p.hidden; out.authorBlocked = !!p.author_blocked; }
    if (blocks.has(p.user_id)) out.blockedByMe = true;
    out.body = p.body; out.images = JSON.parse(p.images || '[]'); out.paints = JSON.parse(p.paints || '[]');
    out.recipes = JSON.parse(p.recipes || '[]').map(id => recipes[id]).filter(Boolean);
  }
  return out;
}

// Threads with their category, author, reply and upvote counts, the first photo of the opening post, and who wrote last.
// ?1 is the viewer's id (for whether they follow it and have read the newest reply).
const THREAD_SELECT = `SELECT t.*, c.name AS category_name, u.name AS author_name, ${AVATAR} AS author_avatar,
  (SELECT COUNT(*) FROM forum_posts p WHERE p.thread_id = t.id AND p.first = 0 AND p.deleted = 0 AND p.hidden = 0) AS replies,
  (SELECT COUNT(*) FROM forum_votes v JOIN forum_posts p ON p.id = v.post_id WHERE p.thread_id = t.id AND p.first = 1) AS votes,
  (SELECT json_extract(p.images, '$[0]') FROM forum_posts p WHERE p.thread_id = t.id AND p.first = 1 AND p.deleted = 0 AND p.hidden = 0) AS photo,
  (SELECT lu.name FROM forum_posts p JOIN users lu ON lu.id = p.user_id WHERE p.thread_id = t.id AND p.deleted = 0 AND p.hidden = 0 AND lu.blocked = 0 ORDER BY p.created_at DESC LIMIT 1) AS last_name,
  (SELECT f.read_at FROM forum_follows f WHERE f.thread_id = t.id AND f.user_id = ?1) AS my_read
  FROM forum_threads t JOIN forum_categories c ON c.id = t.category_id LEFT JOIN users u ON u.id = t.user_id`;
// A thread whose opening post a moderator removed, or whose author is blocked, drops out of lists (admins still see it).
const THREAD_SHOWN = `COALESCE(u.blocked, 0) = 0 AND NOT EXISTS (SELECT 1 FROM forum_posts p WHERE p.thread_id = t.id AND p.first = 1 AND p.hidden = 1)`;

const threadOut = t => ({
  id: t.id, title: t.title, category: { id: t.category_id, name: t.category_name }, pinned: !!t.pinned, locked: !!t.locked,
  author: t.user_id && t.author_name != null ? { id: t.user_id, name: t.author_name, avatar: t.author_avatar } : { id: null, name: '(deleted account)', avatar: null },
  replies: t.replies || 0, votes: t.votes || 0, photo: t.photo || '', last_at: t.last_at, last_name: t.last_name || '', created_at: t.created_at,
  following: t.my_read != null, unread: t.my_read != null && t.last_at > t.my_read,
});

const catOut = c => ({ id: c.id, name: c.name, description: c.description, sort: c.sort, threads: c.threads || 0, last_at: c.last_at || null });

// GET /api/forum: the categories (with thread counts), the most active threads, and for admins the suggested categories.
async function forumHome(request, env) {
  if (!await hasForum(env)) return json({ unavailable: true, categories: [], threads: [] });
  const u = await currentUser(request, env);
  const cats = (await env.DB.prepare(`SELECT c.*, (SELECT COUNT(*) FROM forum_threads t WHERE t.category_id = c.id) AS threads,
    (SELECT MAX(last_at) FROM forum_threads t WHERE t.category_id = c.id) AS last_at FROM forum_categories c WHERE c.status = 'live' ORDER BY c.sort, c.name`).all()).results;
  const threads = (await env.DB.prepare(`${THREAD_SELECT} WHERE ${THREAD_SHOWN} ORDER BY t.last_at DESC LIMIT 10`).bind(u?.id || '').all()).results;
  const out = { categories: cats.map(catOut), threads: threads.map(threadOut) };
  if (u?.admin) out.pending = (await env.DB.prepare(`SELECT c.*, s.name AS by_name FROM forum_categories c LEFT JOIN users s ON s.id = c.suggested_by
    WHERE c.status = 'pending' ORDER BY c.created_at`).all()).results.map(c => ({ ...catOut(c), by: c.suggested_by ? { id: c.suggested_by, name: c.by_name || '(deleted account)' } : null }));
  return json(out);
}

// GET /api/forum/threads?c=&sort=active|new|top&offset=: a category's threads (pinned ones first), THREAD_PAGE at a time.
// Without c: threads from every category. following=1 (signed in): only threads the viewer follows.
async function listThreads(request, env, url) {
  await needForum(env);
  const u = await currentUser(request, env), c = url.searchParams.get('c') || '';
  const sort = ['new', 'top'].includes(url.searchParams.get('sort')) ? url.searchParams.get('sort') : 'active';
  const offset = Math.max(0, Math.min(5000, parseInt(url.searchParams.get('offset'), 10) || 0));
  const where = [u?.admin ? '1 = 1' : THREAD_SHOWN], args = [u?.id || ''];
  let cat = null;
  if (c) {
    cat = await env.DB.prepare("SELECT * FROM forum_categories WHERE id = ? AND status = 'live'").bind(c).first();
    if (!cat) throw new HttpError(404, 'Category not found');
    where.push('t.category_id = ?'); args.push(c);
  }
  if (url.searchParams.get('following') === '1') {
    if (!u) throw new HttpError(401, 'Please sign in');
    where.push('t.id IN (SELECT thread_id FROM forum_follows WHERE user_id = ?1)');
  }
  const order = sort === 'new' ? 't.created_at DESC' : sort === 'top' ? 'votes DESC, t.last_at DESC' : 't.last_at DESC';
  const rows = (await env.DB.prepare(`${THREAD_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${c ? 't.pinned DESC, ' : ''}${order} LIMIT ? OFFSET ?`)
    .bind(...args, THREAD_PAGE + 1, offset).all()).results;
  return json({ category: cat && catOut(cat), threads: rows.slice(0, THREAD_PAGE).map(threadOut), more: rows.length > THREAD_PAGE });
}

// GET /api/forum/search?q=&c=: threads whose title or any visible post matches, newest activity first, with the matching text.
async function searchForum(request, env, url) {
  await needForum(env);
  const u = await currentUser(request, env);
  const q = (url.searchParams.get('q') || '').trim().slice(0, 80).replace(/[%_]/g, '');
  if (q.length < 2) return json({ threads: [] });
  const like = `%${q}%`, where = [u?.admin ? '1 = 1' : THREAD_SHOWN], args = [u?.id || '', like];
  where.push(`(t.title LIKE ?2 OR EXISTS (SELECT 1 FROM forum_posts p JOIN users pu ON pu.id = p.user_id WHERE p.thread_id = t.id AND p.deleted = 0 AND p.hidden = 0 AND pu.blocked = 0 AND p.body LIKE ?2))`);
  const c = url.searchParams.get('c');
  if (c) { where.push('t.category_id = ?3'); args.push(c); }
  const rows = (await env.DB.prepare(`${THREAD_SELECT.replace(' FROM forum_threads t', `,
    (SELECT p.body FROM forum_posts p JOIN users pu ON pu.id = p.user_id WHERE p.thread_id = t.id AND p.deleted = 0 AND p.hidden = 0 AND pu.blocked = 0 AND p.body LIKE ?2 ORDER BY p.created_at LIMIT 1) AS hit
    FROM forum_threads t`)} WHERE ${where.join(' AND ')} ORDER BY t.last_at DESC LIMIT 50`).bind(...args).all()).results;
  // A short piece of the matching post, centred on the first match.
  const snip = s => {
    if (!s) return '';
    const i = s.toLowerCase().indexOf(q.toLowerCase()), a = Math.max(0, i - 60);
    return (a ? '…' : '') + s.slice(a, a + 180).replace(/\s+/g, ' ') + (a + 180 < s.length ? '…' : '');
  };
  return json({ threads: rows.map(t => ({ ...threadOut(t), hit: snip(t.hit) })) });
}

async function loadThread(env, id, viewer) {
  const t = await env.DB.prepare(`${THREAD_SELECT} WHERE t.id = ?2`).bind(viewer?.id || '', id).first();
  if (!t) throw new HttpError(404, 'Thread not found');
  const first = await env.DB.prepare('SELECT p.hidden, u.blocked FROM forum_posts p LEFT JOIN users u ON u.id = p.user_id WHERE p.thread_id = ? AND p.first = 1').bind(id).first();
  // Like a removed recipe, a thread a moderator took down looks missing to everyone but admins.
  if (!viewer?.admin && first && (first.hidden || first.blocked)) throw new HttpError(404, 'Thread not found');
  return t;
}

// Why the viewer can't reply here ('' when they can).
function replyBlocker(t, u) {
  if (!u) return 'signin';
  if (u.blocked) return 'This account has been blocked from posting.';
  if (u.email && !u.email_verified) return 'Please confirm your email before posting. You can send the confirmation email from your account page.';
  if (t.locked && !u.admin) return 'This thread is locked, so it takes no new replies.';
  return '';
}

// GET /api/forum/threads/:id: the thread and its posts, oldest first. Opening it marks it read for a follower.
async function getThread(request, env, id) {
  await needForum(env);
  const u = await currentUser(request, env), t = await loadThread(env, id, u);
  const rows = (await env.DB.prepare(`${FORUM_POST_SELECT} WHERE p.thread_id = ?2 ORDER BY p.first DESC, p.created_at LIMIT ${THREAD_POSTS}`).bind(u?.id || '', id).all()).results;
  const recipes = await taggedRecipes(env, rows.flatMap(p => (p.deleted ? [] : JSON.parse(p.recipes || '[]'))));
  const blocks = await myBlocks(env, u);
  let follow = null;
  if (u) {
    const f = await env.DB.prepare('SELECT mail FROM forum_follows WHERE thread_id = ? AND user_id = ?').bind(id, u.id).first();
    if (f) { follow = { mail: !!f.mail }; await env.DB.prepare('UPDATE forum_follows SET read_at = ? WHERE thread_id = ? AND user_id = ?').bind(now(), id, u.id).run(); }
  }
  const out = threadOut(t);
  out.unread = false;
  return json({ thread: out, posts: rows.map(p => postOut(p, recipes, u, blocks)), follow, why: replyBlocker(t, u), mail: mailReady(env) });
}

// POST /api/forum/threads { category, title, body, images, paints, recipes }: start a thread. The author follows it.
async function createThread(request, env) {
  await needForum(env);
  const u = await requireUser(request, env), b = await body(request);
  forumWriter(u);
  if (b.website) return json({ ok: true });
  const cat = await env.DB.prepare("SELECT id FROM forum_categories WHERE id = ? AND status = 'live'").bind(String(b.category || '')).first();
  if (!cat) throw new HttpError(400, 'Please pick a category');
  const title = str(b.title, TITLE_MAX, 'Title', { required: true });
  const p = await cleanPost(env, u, b);
  await forumLimits(env, u, true);
  const id = crypto.randomUUID(), t = now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO forum_threads (id, category_id, user_id, title, last_at, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, cat.id, u.id, title, t, t),
    env.DB.prepare('INSERT INTO forum_posts (id, thread_id, user_id, first, body, images, paints, recipes, created_at) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), id, u.id, p.text, JSON.stringify(p.images), JSON.stringify(p.paints), JSON.stringify(p.recipes), t),
    env.DB.prepare('INSERT INTO forum_follows (thread_id, user_id, mail, read_at, created_at) VALUES (?, ?, 1, ?, ?)').bind(id, u.id, t, t),
  ]);
  return json({ id }, 201);
}

// PUT /api/forum/threads/:id: the author (or an admin) can change the { title, category }; admins can also set { pinned, locked }.
async function updateThread(request, env, id) {
  await needForum(env);
  const u = await requireUser(request, env), b = await body(request), t = await loadThread(env, id, u);
  const own = t.user_id === u.id;
  if (!own && !u.admin) throw new HttpError(403, 'Only the person who started this thread can change it');
  if (own && !u.admin) forumWriter(u);
  const sets = [], args = [];
  if (b.title !== undefined) { sets.push('title = ?'); args.push(str(b.title, TITLE_MAX, 'Title', { required: true })); }
  if (b.category !== undefined) {
    if (!await env.DB.prepare("SELECT 1 FROM forum_categories WHERE id = ? AND status = 'live'").bind(String(b.category)).first()) throw new HttpError(400, 'Please pick a category');
    sets.push('category_id = ?'); args.push(String(b.category));
  }
  for (const k of ['pinned', 'locked']) if (b[k] !== undefined) {
    if (!u.admin) throw new HttpError(403, 'Admins only');
    sets.push(`${k} = ?`); args.push(b[k] ? 1 : 0);
  }
  if (sets.length) await env.DB.prepare(`UPDATE forum_threads SET ${sets.join(', ')} WHERE id = ?`).bind(...args, id).run();
  return json({ ok: true });
}

// Delete a whole thread: its posts, upvotes, follows and the photos nothing else uses.
async function removeThread(env, id) {
  const imgs = (await env.DB.prepare('SELECT images FROM forum_posts WHERE thread_id = ?').bind(id).all()).results.flatMap(p => JSON.parse(p.images || '[]'));
  await env.DB.batch([
    env.DB.prepare('DELETE FROM forum_votes WHERE post_id IN (SELECT id FROM forum_posts WHERE thread_id = ?)').bind(id),
    env.DB.prepare('DELETE FROM forum_posts WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM forum_follows WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM forum_threads WHERE id = ?').bind(id),
  ]);
  await dropUnusedImages(env, imgs);
}

// DELETE /api/forum/threads/:id: admins can delete any thread; the author only one nobody has replied to yet.
async function deleteThread(request, env, id) {
  await needForum(env);
  const u = await requireUser(request, env), t = await loadThread(env, id, u);
  if (!u.admin) {
    if (t.user_id !== u.id) throw new HttpError(403, 'Only the person who started this thread can delete it');
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM forum_posts WHERE thread_id = ? AND first = 0').bind(id).first();
    if (n.n) throw new HttpError(400, "Others have replied, so the thread stays. You can delete your opening post instead.");
  }
  await removeThread(env, id);
  return json({ ok: true });
}

// POST /api/forum/threads/:id/posts { body, images, paints, recipes }: reply. The writer follows the thread from then on,
// and the other followers hear about it (in Messages, and by email if they want that).
async function addPost(request, env, url, id) {
  await needForum(env);
  const u = await requireUser(request, env), b = await body(request);
  if (b.website) return json({ ok: true });
  const t = await loadThread(env, id, u), why = replyBlocker(t, u);
  if (why) throw new HttpError(403, why);
  const p = await cleanPost(env, u, b);
  await forumLimits(env, u, false);
  const pid = crypto.randomUUID(), tm = now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO forum_posts (id, thread_id, user_id, body, images, paints, recipes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(pid, id, u.id, p.text, JSON.stringify(p.images), JSON.stringify(p.paints), JSON.stringify(p.recipes), tm),
    env.DB.prepare('UPDATE forum_threads SET last_at = ? WHERE id = ?').bind(tm, id),
    env.DB.prepare('INSERT INTO forum_follows (thread_id, user_id, mail, read_at, created_at) VALUES (?1, ?2, 1, ?3, ?3) ON CONFLICT (thread_id, user_id) DO UPDATE SET read_at = ?3').bind(id, u.id, tm),
  ]);
  await notifyFollowers(env, url, t, u, tm);
  return json({ id: pid }, 201);
}

// One email per thread until the follower opens it again, only to confirmed emails, never to someone who blocked the writer.
async function notifyFollowers(env, url, t, u, tm) {
  if (!mailReady(env)) return;
  const notBlocked = await hasMessages(env) ? 'AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE b.user_id = f.user_id AND b.blocked_id = ?2)' : '';
  const rows = (await env.DB.prepare(`SELECT f.user_id, u.name, u.email FROM forum_follows f JOIN users u ON u.id = f.user_id
    WHERE f.thread_id = ?1 AND f.user_id != ?2 AND f.mail = 1 AND f.mailed_at <= f.read_at AND u.forum_mail = 1 AND u.blocked = 0
      AND u.email IS NOT NULL AND u.email != '' AND u.email_verified = 1 ${notBlocked} LIMIT ${FORUM_MAILS}`).bind(t.id, u.id).all()).results;
  for (const r of rows) {
    try {
      await sendMail(env, r.email, `New reply in "${t.title}"`,
        `Hi ${r.name},\n\n${u.name} replied in a forum thread you follow on The Painters Desk:\n\n"${t.title}"\n\nYou won't get another email about this thread until you've opened it.\n\nTo stop these emails, press Following on the thread, or turn off forum emails on your account page.`,
        `${url.origin}/#/forum/t/${t.id}`, 'Read the reply');
      await env.DB.prepare('UPDATE forum_follows SET mailed_at = ? WHERE thread_id = ? AND user_id = ?').bind(tm, t.id, r.user_id).run();
    } catch (e) { console.error('Forum email failed', e); }
  }
}

async function loadPost(env, id) {
  const p = await env.DB.prepare('SELECT p.*, t.locked, t.user_id AS thread_user FROM forum_posts p JOIN forum_threads t ON t.id = p.thread_id WHERE p.id = ?').bind(id).first();
  if (!p) throw new HttpError(404, 'Post not found');
  return p;
}

// PUT /api/forum/posts/:id: the author edits { body, images, paints, recipes }; an admin removes or restores it with { hidden }.
async function updatePost(request, env, id) {
  await needForum(env);
  const u = await requireUser(request, env), b = await body(request), p = await loadPost(env, id);
  if (b.hidden !== undefined) {
    if (!u.admin) throw new HttpError(403, 'Admins only');
    await env.DB.prepare('UPDATE forum_posts SET hidden = ? WHERE id = ?').bind(b.hidden ? 1 : 0, id).run();
    return json({ ok: true, hidden: !!b.hidden });
  }
  if (p.user_id !== u.id || p.deleted) throw new HttpError(403, 'You can only edit your own posts');
  forumWriter(u);
  if (p.locked && !u.admin) throw new HttpError(403, 'This thread is locked');
  const c = await cleanPost(env, u, b), old = JSON.parse(p.images || '[]');
  await env.DB.prepare('UPDATE forum_posts SET body = ?, images = ?, paints = ?, recipes = ?, edited_at = ? WHERE id = ?')
    .bind(c.text, JSON.stringify(c.images), JSON.stringify(c.paints), JSON.stringify(c.recipes), now(), id).run();
  await dropUnusedImages(env, old.filter(i => !c.images.includes(i)));
  return json({ ok: true });
}

// DELETE /api/forum/posts/:id (author or admin). A reply goes for good. An opening post with replies under it is
// emptied and marked deleted so the thread stays readable; without replies the whole thread goes.
async function deletePost(request, env, id) {
  await needForum(env);
  const u = await requireUser(request, env), p = await loadPost(env, id);
  if (p.user_id !== u.id && !u.admin) throw new HttpError(403, 'You can only delete your own posts');
  const imgs = JSON.parse(p.images || '[]');
  if (p.first) {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM forum_posts WHERE thread_id = ? AND first = 0').bind(p.thread_id).first();
    if (!n.n) { await removeThread(env, p.thread_id); return json({ ok: true, thread: 'deleted' }); }
    await env.DB.batch([
      env.DB.prepare("UPDATE forum_posts SET deleted = 1, body = '', images = '[]', paints = '[]', recipes = '[]' WHERE id = ?").bind(id),
      env.DB.prepare('DELETE FROM forum_votes WHERE post_id = ?').bind(id),
    ]);
  } else {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM forum_votes WHERE post_id = ?').bind(id),
      env.DB.prepare('DELETE FROM forum_posts WHERE id = ?').bind(id),
    ]);
    // The last reply under a deleted opening post takes the thread with it.
    if (!await env.DB.prepare('SELECT 1 FROM forum_posts WHERE thread_id = ? AND deleted = 0').bind(p.thread_id).first()) {
      await removeThread(env, p.thread_id);
      await dropUnusedImages(env, imgs);
      return json({ ok: true, thread: 'deleted' });
    }
  }
  await dropUnusedImages(env, imgs);
  return json({ ok: true });
}

// PUT /api/forum/posts/:id/vote { on }: upvote a post (not your own), or take it back.
async function votePost(request, env, id) {
  await needForum(env);
  const u = await requireUser(request, env), b = await body(request), p = await loadPost(env, id);
  if (b.on === false) await env.DB.prepare('DELETE FROM forum_votes WHERE post_id = ? AND user_id = ?').bind(id, u.id).run();
  else {
    if (p.deleted || p.hidden) throw new HttpError(404, 'Post not found');
    if (p.user_id === u.id) throw new HttpError(400, "You can't upvote your own");
    await env.DB.prepare('INSERT OR IGNORE INTO forum_votes (post_id, user_id, created_at) VALUES (?, ?, ?)').bind(id, u.id, now()).run();
  }
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM forum_votes WHERE post_id = ?').bind(id).first();
  return json({ votes: n.n, voted: b.on !== false });
}

// PUT /api/forum/threads/:id/follow { on, mail }: follow a thread (new replies show in Messages; mail: also by email) or stop.
async function followThread(request, env, id) {
  await needForum(env);
  const u = await requireUser(request, env), b = await body(request);
  await loadThread(env, id, u);
  if (b.on === false) await env.DB.prepare('DELETE FROM forum_follows WHERE thread_id = ? AND user_id = ?').bind(id, u.id).run();
  else await env.DB.prepare('INSERT INTO forum_follows (thread_id, user_id, mail, read_at, created_at) VALUES (?1, ?2, ?3, ?4, ?4) ON CONFLICT (thread_id, user_id) DO UPDATE SET mail = ?3, read_at = ?4')
    .bind(id, u.id, b.mail === false ? 0 : 1, now()).run();
  return json({ follow: b.on === false ? null : { mail: b.mail !== false } });
}

// GET /api/forum/updates: followed threads with replies the viewer hasn't read, for Messages. POST marks them all read.
async function forumUpdates(request, env) {
  const u = await requireUser(request, env);
  if (!await hasForum(env)) return json({ threads: [] });
  const rows = (await env.DB.prepare(`${THREAD_SELECT} WHERE ${THREAD_SHOWN} AND t.id IN (SELECT f.thread_id FROM forum_follows f WHERE f.user_id = ?1 AND f.read_at < t.last_at)
    ORDER BY t.last_at DESC LIMIT 50`).bind(u.id).all()).results;
  return json({ threads: rows.map(threadOut) });
}
async function readForumUpdates(request, env) {
  const u = await requireUser(request, env);
  await needForum(env);
  await env.DB.prepare('UPDATE forum_follows SET read_at = ? WHERE user_id = ?').bind(now(), u.id).run();
  return json({ ok: true });
}

// PUT /api/me/forum { forum_mail }: email me about new replies in threads I follow.
async function setForumPrefs(request, env) {
  await needForum(env);
  const u = await requireUser(request, env), b = await body(request);
  await env.DB.prepare('UPDATE users SET forum_mail = ? WHERE id = ?').bind(b.forum_mail === false ? 0 : 1, u.id).run();
  return json({ user: await currentUser(request, env) });
}

const slug = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

// POST /api/forum/categories { name, description }: admins add a category; members suggest one, which waits for an admin.
async function addCategory(request, env, url) {
  await needForum(env);
  const u = await requireUser(request, env), b = await body(request);
  if (b.website) return json({ ok: true });
  const name = str(b.name, 50, 'Name', { required: true }), description = str(b.description, 200, 'Description'), t = now();
  if (await env.DB.prepare('SELECT 1 FROM forum_categories WHERE lower(name) = lower(?)').bind(name).first())
    throw new HttpError(400, 'There is already a category with that name (or one waiting for approval)');
  if (!u.admin) {
    forumWriter(u);
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM forum_categories WHERE suggested_by = ? AND created_at > ?').bind(u.id, t - 86400000).first();
    if (n.n >= SUGGESTIONS_PER_DAY) throw new HttpError(429, "You've suggested a few categories today, please try again tomorrow");
  }
  let id = slug(name) || 'category';
  if (await env.DB.prepare('SELECT 1 FROM forum_categories WHERE id = ?').bind(id).first()) id += '-' + crypto.randomUUID().slice(0, 4);
  const max = await env.DB.prepare('SELECT MAX(sort) AS m FROM forum_categories').first();
  await env.DB.prepare('INSERT INTO forum_categories (id, name, description, sort, status, suggested_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id, name, description, (max.m || 0) + 10, u.admin ? 'live' : 'pending', u.admin ? null : u.id, t).run();
  const to = !u.admin && (env.FEEDBACK_TO || adminEmails(env)[0]);
  if (to) {
    try {
      await sendMail(env, to, `[Painters Desk] Forum category suggested: ${name}`,
        `${u.name} suggested a new forum category.\n\nName: ${name}\n${description ? 'Description: ' + description + '\n' : ''}\nApprove or decline it on the forum page.`,
        `${url.origin}/#/forum`, 'Open the forum');
    } catch (e) { console.error('Suggestion email failed', e); }
  }
  return json({ id, status: u.admin ? 'live' : 'pending' }, 201);
}

// PUT /api/forum/categories/:id { name, description, sort, status: 'live' } (admins): edit, reorder or approve a category.
async function updateCategory(request, env, id) {
  await needForum(env);
  await requireAdmin(request, env);
  const b = await body(request), sets = [], args = [];
  if (b.name !== undefined) { sets.push('name = ?'); args.push(str(b.name, 50, 'Name', { required: true })); }
  if (b.description !== undefined) { sets.push('description = ?'); args.push(str(b.description, 200, 'Description')); }
  if (b.sort !== undefined) { sets.push('sort = ?'); args.push(Math.max(0, Math.min(100000, parseInt(b.sort, 10) || 0))); }
  if (b.status === 'live') sets.push("status = 'live'");
  if (!sets.length) return json({ ok: true });
  const r = await env.DB.prepare(`UPDATE forum_categories SET ${sets.join(', ')} WHERE id = ?`).bind(...args, id).run();
  if (!r.meta.changes) throw new HttpError(404, 'Category not found');
  return json({ ok: true });
}

// DELETE /api/forum/categories/:id (admins): decline a suggestion, or remove a category with no threads in it.
async function deleteCategory(request, env, id) {
  await needForum(env);
  await requireAdmin(request, env);
  if (await env.DB.prepare('SELECT 1 FROM forum_threads WHERE category_id = ?').bind(id).first())
    throw new HttpError(400, 'Move or delete the threads in this category first');
  const r = await env.DB.prepare('DELETE FROM forum_categories WHERE id = ?').bind(id).run();
  if (!r.meta.changes) throw new HttpError(404, 'Category not found');
  return json({ ok: true });
}

/* ---------- feedback ---------- */

// The Feedback button on every page. Saved to D1 and emailed to FEEDBACK_TO (else the first ADMIN_EMAILS address).
// A hidden "website" field catches form-filling bots; each sender (by IP) can post 5 an hour.
const FEEDBACK_KINDS = { bug: 'Bug', suggestion: 'Suggestion', paint: 'Paint suggestion', other: 'Other' }, FEEDBACK_PER_HOUR = 5;

// ---------- visit counts ----------
// Anonymous counts for the owner's daily report: page views and referring sites per UTC hour, and unique
// visitors per day as a salted hash (see migrations/0012_traffic.sql). The app's own views (#/recipes etc.)
// are reported by the page itself through /api/hit; the paint pages and guides are counted here as they're served.
const BOT_UA = /bot|crawl|spider|slurp|preview|fetch|monitor|headless|lighthouse|curl|wget|python|axios|node-fetch/i;
// Crawlers that pretend to be a browser are counted as '[crawler]' instead of as people. Tell-tales: a cloud or
// hosting network (people browse from home and mobile networks), a browser that isn't what its User-Agent says,
// or, for the paint pages and guides, a page load without the headers every current browser sends.
const CLOUD_ASN = new Set([16509, 14618, 8987, 396982, 15169, 19527, 8075, 14061, 24940, 213230, 16276, 35540, 63949,
  45102, 37963, 132203, 45090, 31898, 136907, 55990, 51167, 20473, 60781, 12876, 9009, 212238, 62240, 40021, 36352, 46606]);
// Hosting networks by name, for the ones not in CLOUD_ASN. Cloudflare, Akamai and Fastly are left out on purpose:
// iCloud Private Relay (real Safari users) comes through them.
const CLOUD_ORG = /hosting|data ?cent(er|re)|datacamp|\bvps\b|server|colocation|hetzner|\bovh|digitalocean|linode|vultr|choopa|contabo|leaseweb|m247|scaleway|kamatera|zenlayer|hostinger|ionos|alibaba|aliyun|tencent|huawei cloud|oracle|amazon|\baws\b|google cloud|azure/i;
// Chromium-based browsers that may not send client hints (Android WebView in-app browsers, iOS Chrome/Edge on WebKit, ...).
const CH_EXEMPT = /; wv\)|SamsungBrowser|YaBrowser|UCBrowser|MiuiBrowser|HeyTapBrowser|Electron|Puffin|Silk|CriOS|EdgiOS|DuckDuckGo|FBAN|FBAV|Instagram|Snapchat|Pinterest|Line\/|GSA\//;
const CH_PLATFORM = { Windows: /Windows/, macOS: /Macintosh|Mac OS X/, 'Chrome OS': /CrOS/, Android: /Android|Linux/, Linux: /Linux|X11/ };
// Every request a real Chrome or Edge (90+) makes over https carries Sec-CH-UA, never naming HeadlessChrome, and its
// Sec-CH-UA-Platform agrees with the User-Agent. Automation that only swaps the User-Agent gets these wrong.
function fakeBrowser(h, ua) {
  const ch = h.get('Sec-CH-UA');
  if (ch && /headless/i.test(ch)) return 'headless';
  const m = /Chrome\/(\d+)/.exec(ua);
  if (!m || +m[1] < 90 || CH_EXEMPT.test(ua)) return '';
  if (!ch) return 'no-hints';
  const want = CH_PLATFORM[(h.get('Sec-CH-UA-Platform') || '').replace(/"/g, '')];
  return want && !want.test(ua) ? 'platform' : '';
}
// kind: 'nav' = a page load served by the Worker, 'beacon' = a paint page or guide reporting back from the
// browser (a real browser's fetch() always carries Sec-Fetch-Site: same-origin and Sec-Fetch-Mode: cors),
// 'app' = an app view from account.js. Returns why it looks like a crawler, or '' for a person.
function isCrawler(request, kind) {
  const h = request.headers;
  if (CLOUD_ASN.has(request.cf?.asn) || CLOUD_ORG.test(request.cf?.asOrganization || '')) return 'cloud';
  const fake = fakeBrowser(h, h.get('User-Agent') || '');
  if (fake) return fake;
  if (kind === 'beacon') return h.get('Sec-Fetch-Site') !== 'same-origin' || !h.get('Accept-Language')
    || (h.get('Sec-Fetch-Mode') && h.get('Sec-Fetch-Mode') !== 'cors') ? 'beacon-headers' : '';
  return kind === 'nav' && (!h.get('Accept-Language') || h.get('Sec-Fetch-Mode') !== 'navigate') ? 'nav-headers' : '';
}

// The visitor's network, loosely (IPv4 /16, IPv6 /48), so a phone hopping addresses inside its carrier still matches.
function ipNet(request) {
  const ip = request.headers.get('CF-Connecting-IP') || '';
  return ip.includes(':') ? ip.split(':').slice(0, 3).join(':') : ip.split('.').slice(0, 2).join('.');
}

// Daily salts (traffic_salt keeps today and the two days before), cached per Worker instance.
const SALTS = new Map();
async function daySalt(env, day, make) {
  if (SALTS.has(day)) return SALTS.get(day);
  if (make) await env.DB.prepare('INSERT OR IGNORE INTO traffic_salt (day, salt) VALUES (?, ?)').bind(day, crypto.randomUUID()).run();
  const row = await env.DB.prepare('SELECT salt FROM traffic_salt WHERE day = ?').bind(day).first();
  if (row) { if (SALTS.size > 5) SALTS.clear(); SALTS.set(day, row.salt); }
  return row?.salt || null;
}

// A ticket handed out with each paint page or guide: when it was served, to which network, and whether that page
// load already looked like a crawler. The page's report-back must bring it, so a person is only counted for a
// page load that passed the checks, from the same network, and a report can't be made without loading the page.
async function navTicket(request, env) {
  try {
    const t = now(), why = isCrawler(request, 'nav') || BOT_UA.test(request.headers.get('User-Agent') || '') && 'ua' || '';
    const salt = await daySalt(env, new Date(t).toISOString().slice(0, 10), true);
    if (!salt) return '';
    const base = t.toString(36) + '.' + why;
    return base + '.' + (await sha256(salt + '|ticket|' + base + '|' + ipNet(request))).slice(0, 20);
  } catch (e) { return ''; }
}
// What's wrong with a report-back's ticket: '' = fine, null = too old to check (counted on the other checks alone).
async function ticketProblem(request, env, k) {
  const m = typeof k === 'string' && /^([0-9a-z]{6,12})\.([\w-]{0,20})\.([0-9a-f]{20})$/.exec(k);
  if (!m) return 'no-ticket';
  const t = parseInt(m[1], 36);
  if (!(t <= now() + 60000)) return 'bad-ticket';
  if (now() - t > 36 * 3600000) return null;
  const salt = await daySalt(env, new Date(t).toISOString().slice(0, 10), false);
  if (!salt) return null;
  const base = m[1] + '.' + m[2];
  // A page load that looked like a crawler can't be rescued by its report-back.
  if (m[2]) return 'nav-' + m[2];
  // The network changed since the page loaded (a phone moving from Wi-Fi to mobile data): still a person, but noted.
  return (await sha256(salt + '|' + 'ticket|' + base + '|' + ipNet(request))).slice(0, 20) !== m[3] ? 'ip-changed' : '';
}

// Added to every paint page and guide. It reports the visit once the page is on screen in a real browser
// (not one driven by automation) and the reader either does something (scroll, tap, key) or stays 4 seconds.
// Pages fetched without running scripts, or closed straight away, stay '[served]' only. It also sends the
// page's ticket and a few signs of a headless browser: no window frame (o), no languages (l), a window exactly
// the size of the screen without being full screen (s); plus how it fired (i = did something, v = stayed).
const PEOPLE_JS_A = `<script>(function(){var n=navigator,d=document,w=window,done=0,tm=0,K='`;
const PEOPLE_JS_B = `';if(n.webdriver||!w.fetch)return;
function go(e){if(done||d.visibilityState!=='visible')return;done=1;clearTimeout(tm);E.forEach(function(e){removeEventListener(e,go,true)});
 var s=w.screen||{},f=(!w.outerWidth&&!w.outerHeight?'o':'')+(n.languages&&!n.languages.length?'l':'')
 +(w.innerWidth===s.width&&w.innerHeight===s.height&&!d.fullscreenElement&&!(w.matchMedia&&matchMedia('(display-mode: fullscreen)').matches)?'s':'');
 fetch('/api/hit',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({p:location.pathname,r:d.referrer,k:K,f:f,g:e?'i':'v',z:w.innerWidth+'x'+w.innerHeight})}).catch(function(){})}
var E=['scroll','pointerdown','keydown','touchstart'];E.forEach(function(e){addEventListener(e,go,{capture:true,passive:true})});
function wait(){clearTimeout(tm);if(d.visibilityState==='visible')tm=setTimeout(function(){go()},4000)}wait();d.addEventListener('visibilitychange',wait)})()</script>`;
async function peopleJs(request, env) {
  return PEOPLE_JS_A + (await navTicket(request, env)) + PEOPLE_JS_B;
}

async function hit(request, env, url) {
  const b = await body(request);
  const p = typeof b.p === 'string' ? b.p : '';
  // App views (#/recipes) come from account.js route(); paint pages and guides from PEOPLE_JS.
  const path = /^#\/[\w-]{0,40}(\/[\w-]{1,40})?$/.test(p) ? p
    : p.length <= 300 && /^\/[\w\-./%~]*$/.test(p) && isSeoPath(p) && p !== '/sitemap.xml' ? p : null;
  if (!path) throw new HttpError(400, 'Bad page');
  await countVisit(request, env, path, typeof b.r === 'string' ? b.r : null, url, false, b);
  return new Response(null, { status: 204 });
}

// Reasons a real person could occasionally trigger (window the size of the screen, missing browser hints, odd headers).
const SOFT_WHY = /^(nav-)?(headless-s|no-hints|platform|beacon-headers|nav-headers)$/;
const VIEW_SQL = 'INSERT INTO page_views (hour, path, views) VALUES (?, ?, 1) ON CONFLICT (hour, path) DO UPDATE SET views = views + 1';
const LANG_SQL = 'INSERT INTO page_views (hour, path, views) SELECT ?, ?, 1 WHERE NOT EXISTS (SELECT 1 FROM visitors WHERE id = ?) ON CONFLICT (hour, path) DO UPDATE SET views = views + 1';
// 'es' from 'es-MX,es;q=0.9,en;q=0.8'; '?' when the header is missing or odd.
const firstLang = request => (/^\s*([a-z]{2,3})\b/i.exec(request.headers.get('Accept-Language') || '')?.[1] || '?').toLowerCase();
// served = a paint page or guide as the Worker sends it: counted only as '[served]' (or a bot), never as a person.
// Other page loads (shared links) still count as people when they pass the 'nav' crawler check.
// b = a report-back's body (ticket k, headless signs f, how it fired g, window size z).
// Report-backs turned away are counted as '[crawler]' plus one '[why] <reason>' row, so the daily report can show
// which check caught them. Comparison-page visits that pass get a '[fp] ...' row (network, country, how it fired,
// came from, window size; no address) while we make sure the check is tight enough. Each visitor's first visit of the day also adds one '[lang] xx' row (browser language). All '[...]' rows are not people.
async function countVisit(request, env, path, referrer, url, served = false, b = null) {
  try {
    const ua = request.headers.get('User-Agent') || '';
    const t = now(), iso = new Date(t).toISOString(), hour = iso.slice(0, 13), day = iso.slice(0, 10);
    const kind = served || path === '/r' ? 'nav' : path.startsWith('#') ? 'app' : 'beacon';
    let why = !ua || BOT_UA.test(ua) ? 'ua' : isCrawler(request, kind);
    if (!why && kind === 'beacon') {
      const f = typeof b?.f === 'string' ? b.f.replace(/[^ols]/g, '').slice(0, 3) : '';
      why = f ? 'headless-' + f : (await ticketProblem(request, env, b?.k)) || '';
    }
    // Soft signs a real person can show now and then. They still count as people when the visitor is signed in to
    // an account (bots don't have one), and a network change always counts; each is noted in a '[kept] <reason>' row.
    let kept = '';
    if (why === 'ip-changed' || SOFT_WHY.test(why) && await currentUser(request, env).catch(() => null)) { kept = why; why = ''; }
    if (why) {
      const q = [env.DB.prepare(VIEW_SQL).bind(hour, why === 'ua' ? '[bots]' : '[crawler]')];
      if (why !== 'ua' && kind !== 'nav') q.push(env.DB.prepare(VIEW_SQL).bind(hour, '[why] ' + why));
      await env.DB.batch(q);
      return;
    }
    if (served) {
      await env.DB.prepare(VIEW_SQL).bind(hour, '[served]').run();
      return;
    }
    const salt = await daySalt(env, day, true);
    if (!SALTS.has('swept:' + day)) {
      // A new day: forget old salts and visitor rows so nothing links back to an older day.
      SALTS.set('swept:' + day, 1);
      const old = new Date(t - 2 * 86400000).toISOString().slice(0, 10);
      await env.DB.batch([
        env.DB.prepare('DELETE FROM traffic_salt WHERE day < ?').bind(old),
        env.DB.prepare('DELETE FROM visitors WHERE day < ?').bind(old),
      ]);
    }
    const id = await sha256(salt + '|' + (request.headers.get('CF-Connecting-IP') || '') + '|' + ua);
    const q = [
      env.DB.prepare(VIEW_SQL).bind(hour, path),
      // Once per visitor per day (before the visitors row exists): their browser's first language, as '[lang] xx'.
      env.DB.prepare(LANG_SQL).bind(hour, '[lang] ' + firstLang(request), id),
      env.DB.prepare('INSERT INTO visitors (id, day, last) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET last = excluded.last').bind(id, day, t),
    ];
    let host = '';
    try { host = referrer ? new URL(referrer).hostname.replace(/^www\./, '') : ''; } catch (e) {}
    if (host && host !== url.hostname && host.length <= 100) {
      q.push(env.DB.prepare('INSERT INTO referrers (hour, host, n) VALUES (?, ?, 1) ON CONFLICT (hour, host) DO UPDATE SET n = n + 1').bind(hour, host));
    }
    if (kept) q.push(env.DB.prepare(VIEW_SQL).bind(hour, '[kept] ' + kept));
    if (kind === 'beacon' && path.includes('/vs/')) {
      const z = typeof b?.z === 'string' && /^\d{2,5}x\d{2,5}$/.test(b.z) ? b.z : '?';
      const fp = ['[fp]', 'AS' + (request.cf?.asn || '?'), request.cf?.country || '?', b?.g === 'i' ? 'did' : 'stayed',
        host === url.hostname ? 'site' : host || 'direct', z].join(' ');
      q.push(env.DB.prepare(VIEW_SQL).bind(hour, fp.slice(0, 120)));
    }
    await env.DB.batch(q);
  } catch (e) {
    // Counting must never break a page (the tables may not exist until migration 0012 is applied).
    console.error('Visit count failed', e);
  }
}

async function sendFeedback(request, env, url) {
  const b = await body(request);
  if (b.website) return json({ ok: true });
  const kind = FEEDBACK_KINDS[b.kind] ? b.kind : 'other';
  const message = str(b.message, 4000, 'Message', { required: true });
  const email = b.email ? cleanEmail(b.email) : '';
  const page = str(b.page, 200, 'Page');
  const u = await currentUser(request, env);
  const ip = await sha256('feedback:' + (request.headers.get('CF-Connecting-IP') || ''));
  const t = now(), id = crypto.randomUUID();
  let saved = true, conv = null;
  try {
    const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM feedback WHERE ip_hash = ? AND created_at > ?').bind(ip, t - 3600000).first();
    if (c.n >= FEEDBACK_PER_HOUR) throw new HttpError(429, "Thanks! You've sent a lot of feedback this hour, please try again later");
    await env.DB.prepare('INSERT INTO feedback (id, kind, message, email, user_id, page, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, kind, message, email, u?.id || null, page, ip, t).run();
    // It also starts a conversation, so the team can reply on the site (the conversation shares the feedback's id).
    if (await hasMessages(env)) {
      const token = u ? '' : await anonToken(request);
      await env.DB.batch([
        env.DB.prepare("INSERT INTO conversations (id, kind, a_id, a_token, feedback_id, a_last, a_read, created_at, updated_at) VALUES (?1, 'feedback', ?2, ?3, ?1, ?4, ?4, ?4, ?4)").bind(id, u?.id || null, token, t),
        env.DB.prepare("INSERT INTO messages (id, conversation_id, side, user_id, body, ip_hash, created_at) VALUES (?1, ?1, 'a', ?2, ?3, '', ?4)").bind(id, u?.id || null, message, t),
      ]);
      conv = id;
    }
  } catch (e) {
    if (e instanceof HttpError) throw e;
    // The feedback table may not exist yet (migration 0007 not applied); the email still goes out.
    console.error('Feedback save failed', e);
    saved = false;
  }
  const to = env.FEEDBACK_TO || adminEmails(env)[0];
  let mailed = false;
  if (to && env.MAIL_FROM && (env.EMAIL || env.RESEND_API_KEY)) {
    const who = u ? `${u.name} (signed in${u.email ? ', ' + u.email : ''})` : 'Not signed in';
    const reply = conv ? `${url.origin}/#/inbox/${conv}` : '';
    const text = `${FEEDBACK_KINDS[kind]} from ${who}\nReply to: ${email || 'no email given'}\nPage: ${page || '/'}\n\n${message}${reply ? '\n\nReply on the site: ' + reply : ''}`;
    const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#1b1b1b;max-width:560px">
<p style="font-size:20px;font-weight:700;margin:0 0 12px">The Painters Desk: ${FEEDBACK_KINDS[kind]}</p>
<p style="color:#666;font-size:13px;margin:0 0 12px">${htmlEsc(who)}<br>Reply to: ${htmlEsc(email || 'no email given')}<br>Page: ${htmlEsc(page || '/')}</p>
<p style="white-space:pre-wrap;border:3px solid #1b1b1b;border-radius:14px;padding:12px">${htmlEsc(message)}</p>
${reply ? `<p><a href="${reply}" style="font-weight:700">Reply on the site</a> (they'll see it in Messages${u ? '' : ' on the browser they sent it from'})</p>` : ''}</div>`;
    const subject = `[Painters Desk] ${FEEDBACK_KINDS[kind]}: ${message.replace(/\s+/g, ' ').slice(0, 60)}`;
    try {
      if (env.EMAIL) await env.EMAIL.send({ from: env.MAIL_FROM, to, subject, text, html, ...(email ? { replyTo: email } : {}) });
      else {
        const r = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text, html, ...(email ? { reply_to: email } : {}) }),
        });
        if (!r.ok) throw new Error('Resend ' + r.status);
      }
      mailed = true;
    } catch (e) { console.error('Feedback email failed', e); }
  } else if (env.DEV_LOGIN === '1') {
    console.log(`[dev feedback] ${kind} from ${email || 'anonymous'}: ${message}`);
    mailed = true;
  }
  if (!saved && !mailed) throw new HttpError(503, "Sorry, feedback couldn't be sent right now. Please try again later");
  return json({ ok: true, conversation: conv });
}

/* ---------- notifications (the bell) ---------- */

// Worked out when asked from what's already stored (migration 0031 only adds the read marker and settings), so a deleted
// comment or post drops out on its own. Kinds: comment (on your post), reply (on a post you commented on), vote and save
// (on your post), follow (someone followed you), post (a new public post by a painter you follow). Last NOTE_DAYS days only.
// Blocked accounts and painters either side has blocked never show.
const NOTE_DAYS = 30, NOTE_KINDS = ['comment', 'reply', 'vote', 'follow', 'post'];
let notesReady = false;
async function hasNotes(env) {
  if (!notesReady) notesReady = await hasSchema(env, 'users.notes_seen');
  return notesReady;
}

async function noteRows(env, u, since) {
  const off = new Set(u.notes_off || []), q = [], fol = await hasFollows(env);
  const R = "r.id AS rid, r.title, r.kind AS rkind";
  if (!off.has('comment')) q.push(`SELECT 'comment' AS k, c.created_at AS t, c.user_id AS a, ${R}, substr(c.body, 1, 140) AS x FROM comments c JOIN recipes r ON r.id = c.recipe_id WHERE r.user_id = ?1 AND c.user_id != ?1 AND c.created_at > ?2`);
  if (!off.has('reply')) q.push(`SELECT 'reply' AS k, c.created_at AS t, c.user_id AS a, ${R}, substr(c.body, 1, 140) AS x FROM comments c JOIN recipes r ON r.id = c.recipe_id WHERE r.user_id != ?1 AND c.user_id != ?1 AND c.created_at > ?2 AND r.visibility = 'public'
    AND EXISTS (SELECT 1 FROM comments m WHERE m.user_id = ?1 AND m.recipe_id = c.recipe_id AND m.created_at < c.created_at)`);
  if (!off.has('vote')) q.push(`SELECT 'vote' AS k, v.created_at AS t, v.user_id AS a, ${R}, NULL AS x FROM votes v JOIN recipes r ON r.id = v.recipe_id WHERE r.user_id = ?1 AND v.user_id != ?1 AND v.created_at > ?2`,
    `SELECT 'save' AS k, s.created_at AS t, s.user_id AS a, ${R}, NULL AS x FROM saves s JOIN recipes r ON r.id = s.recipe_id WHERE r.user_id = ?1 AND s.user_id != ?1 AND s.created_at > ?2`);
  if (fol && !off.has('follow')) q.push(`SELECT 'follow' AS k, f.created_at AS t, f.user_id AS a, NULL AS rid, NULL AS title, NULL AS rkind, NULL AS x FROM follows f WHERE f.followed_id = ?1 AND f.created_at > ?2`);
  if (fol && !off.has('post')) q.push(`SELECT 'post' AS k, r.created_at AS t, r.user_id AS a, ${R}, substr(r.summary, 1, 140) AS x FROM recipes r JOIN follows f ON f.followed_id = r.user_id AND f.user_id = ?1 WHERE r.visibility = 'public' AND r.created_at > ?2 AND r.created_at > f.created_at`);
  if (!q.length) return [];
  // D1 caps how many SELECTs one UNION can join, so each kind is its own statement, all sent in one batch.
  const blk = await hasMessages(env) ? 'AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.user_id = ?1 AND b.blocked_id = n.a) OR (b.user_id = n.a AND b.blocked_id = ?1))' : '';
  const res = await env.DB.batch(q.map(x => env.DB.prepare(`SELECT n.*, u.name, ${AVATAR} AS avatar FROM (${x}) n JOIN users u ON u.id = n.a
    WHERE u.blocked = 0 ${blk} ORDER BY n.t DESC LIMIT 200`).bind(u.id, since)));
  return res.flatMap(r => r.results).sort((a, b) => b.t - a.t).slice(0, 300);
}

// Upvotes and saves on the same post group into one line ("Ana and 3 others upvoted"); a save also upvotes, so a
// painter who did both counts once, as a save. Everything else is one line each.
function noteGroups(rows, seen) {
  const out = [], by = new Map();
  for (const r of rows) {
    const who = { id: r.a, name: r.name, avatar: r.avatar };
    if (r.k === 'vote' || r.k === 'save') {
      let g = by.get(r.rid);
      if (!g) { g = { k: 'vote', t: r.t, rid: r.rid, title: r.title, rkind: r.rkind, who: [], saves: 0, ids: new Set() }; by.set(r.rid, g); out.push(g); }
      if (r.k === 'save') { g.saves++; if (!g.ids.has(r.a)) { g.ids.add(r.a); g.who.push(who); } }
      else if (!g.ids.has(r.a)) { g.ids.add(r.a); g.who.push(who); }
      continue;
    }
    out.push({ k: r.k, t: r.t, rid: r.rid || null, title: r.title || null, rkind: r.rkind || null, x: r.x || null, who: [who] });
  }
  return out.map(g => { delete g.ids; g.unread = g.t > seen; return g; }).slice(0, 60);
}

async function noteCount(env, u) {
  if (!await hasNotes(env)) return null;
  const seen = u.notes_seen || 0;
  return noteGroups(await noteRows(env, u, Math.max(seen, now() - NOTE_DAYS * 864e5)), seen).length;
}

async function getNotes(request, env) {
  const u = await requireUser(request, env);
  if (!await hasNotes(env)) return json({ unavailable: true });
  const seen = u.notes_seen || 0, notes = noteGroups(await noteRows(env, u, now() - NOTE_DAYS * 864e5), seen);
  return json({ notes, unread: notes.filter(n => n.unread).length, seen, off: u.notes_off, digest: u.digest, kinds: NOTE_KINDS, mail: mailReady(env) && !!u.email && u.email_verified });
}

async function seenNotes(request, env) {
  const u = await requireUser(request, env);
  if (!await hasNotes(env)) return json({ unavailable: true });
  await env.DB.prepare('UPDATE users SET notes_seen = ? WHERE id = ?').bind(now(), u.id).run();
  return json({ ok: true });
}

async function noteprefs(request, env) {
  const u = await requireUser(request, env), b = await body(request);
  if (!await hasNotes(env)) throw new HttpError(503, 'Notifications are not set up on this server yet');
  const off = Array.isArray(b.off) ? NOTE_KINDS.filter(k => b.off.includes(k)) : u.notes_off;
  const digest = typeof b.digest === 'boolean' ? b.digest : u.digest;
  if (digest && !(u.email && u.email_verified)) throw new HttpError(400, 'Confirm your email first to get the weekly email');
  await env.DB.prepare("UPDATE users SET notes_off = ?, digest = ?, unsub = CASE WHEN unsub = '' THEN ? ELSE unsub END WHERE id = ?")
    .bind(off.join(','), digest ? 1 : 0, randomToken(), u.id).run();
  return json({ off, digest });
}

// One line per notification for the weekly email and its plain-text copy.
const NOTE_POST = { tutorial: 'tutorial', recipe: 'recipe', palette: 'palette', challenge: 'challenge', desk: 'Showcase post', review: 'review' };
function noteLine(n) {
  const w = n.who, who = w.length > 2 ? `${w[0].name} and ${w.length - 1} others` : w.map(x => x.name).join(' and ');
  const what = `your ${NOTE_POST[n.rkind] || 'post'} "${n.title}"`;
  if (n.k === 'comment') return `${who} commented on ${what}`;
  if (n.k === 'reply') return `${who} also commented on "${n.title}"`;
  if (n.k === 'vote') return `${who} ${n.saves ? 'saved or upvoted' : 'upvoted'} ${what}`;
  if (n.k === 'follow') return `${who} started following you`;
  return `${who} posted a new ${NOTE_POST[n.rkind] || 'post'}: "${n.title}"`;
}

// Mondays: everyone who asked for the weekly email and has unread notifications from the past week gets one email.
// A run sends at most DIGEST_MAX; anyone left over (digest_at still old) goes out on the next run.
const DIGEST_MAX = 300, SITE = 'https://paintersdesk.com';
async function sendDigests(env) {
  if (!await hasNotes(env) || !mailReady(env)) return;
  const week = now() - 7 * 864e5;
  const users = (await env.DB.prepare(`SELECT id, name, email, unsub, notes_seen, notes_off FROM users WHERE digest = 1 AND blocked = 0 AND email_verified = 1
    AND email IS NOT NULL AND email != '' AND unsub != '' AND digest_at < ? LIMIT ?`).bind(now() - 6 * 864e5, DIGEST_MAX).all()).results;
  let sent = 0;
  for (const r of users) {
    const u = { id: r.id, notes_off: r.notes_off ? r.notes_off.split(',') : [] }, seen = r.notes_seen || 0;
    const notes = noteGroups(await noteRows(env, u, Math.max(seen, week)), seen);
    await env.DB.prepare('UPDATE users SET digest_at = ? WHERE id = ?').bind(now(), r.id).run();
    if (!notes.length) continue;
    const link = `${SITE}/api/unsubscribe?u=${encodeURIComponent(r.id)}&t=${encodeURIComponent(r.unsub)}&w=digest`, open = `${SITE}/#/notes`;
    const lines = notes.slice(0, 10).map(noteLine), more = notes.length > 10 ? `And ${notes.length - 10} more.` : '';
    const intro = `Hi ${r.name}, here's what happened on The Painters Desk this week:`;
    const foot = "You're getting this because you turned on the weekly notifications email.";
    const html = mailShell(SITE, `<p style="margin:0 0 14px">${htmlEsc(intro)}</p><ul style="margin:0 0 14px;padding-left:22px">${lines.map(l => `<li style="margin:0 0 8px">${htmlEsc(l)}</li>`).join('')}</ul>${more ? `<p style="margin:0 0 14px">${more}</p>` : ''}
<p style="margin:20px 0 0">${mailButton(open, 'See them on the site')}</p>`, `${foot} <a href="${link}" style="${MAIL_LINK}">Unsubscribe</a>`);
    const msg = { from: env.MAIL_FROM, subject: `${notes.length} new on The Painters Desk this week`, html,
      text: `${intro}\n\n${lines.map(l => '- ' + l).join('\n')}${more ? '\n' + more : ''}\n\nSee them: ${open}\n\n--\n${foot}\nUnsubscribe: ${link}`,
      headers: { 'List-Unsubscribe': `<${link}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } };
    try {
      if (env.EMAIL && env.MAIL_FROM) await env.EMAIL.send({ ...msg, to: r.email });
      else if (env.RESEND_API_KEY) {
        const res = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...msg, to: [r.email] }) });
        if (!res.ok) throw new Error('Resend ' + res.status);
      } else console.log(`[dev digest] to ${r.email}: ${msg.subject}\n${msg.text}`);
      sent++;
    } catch (e) { console.error('Digest email failed', e); }
  }
  console.log(`Digest run: ${sent} sent of ${users.length} checked`);
}

/* ---------- update emails (new features) ---------- */

// Opt in or out. Answering either way counts as having been asked, so the site stops asking.
async function setUpdates(request, env) {
  const u = await requireUser(request, env), b = await body(request);
  await env.DB.prepare("UPDATE users SET updates = ?, updates_asked = 1, unsub = CASE WHEN unsub = '' THEN ? ELSE unsub END WHERE id = ?")
    .bind(b.on === true ? 1 : 0, randomToken(), u.id).run();
  return json({ user: await currentUser(request, env) });
}

// The link at the bottom of every update email. GET shows a button (so link scanners in mail apps don't unsubscribe
// people); POST unsubscribes, from that button or from a mail app's one-click unsubscribe (List-Unsubscribe-Post).
async function unsubscribe(request, env, url) {
  const id = url.searchParams.get('u') || '', token = url.searchParams.get('t') || '';
  const row = id && token ? await env.DB.prepare("SELECT id FROM users WHERE id = ? AND unsub = ? AND unsub != ''").bind(id, token).first() : null;
  if (!row) return page('Link not recognised', '<p>This unsubscribe link has expired or is incomplete. You can turn update emails off from your <a href="/#/account">account page</a>.</p>', 404);
  // w=digest: the weekly notifications email has its own unsubscribe, which leaves update emails alone.
  if (url.searchParams.get('w') === 'digest' && await hasNotes(env)) {
    if (request.method === 'GET') return page('Unsubscribe', `<p>Stop getting the weekly email of your notifications from The Painters Desk?</p>
<form method="post"><button type="submit">Unsubscribe</button></form>`);
    await env.DB.prepare('UPDATE users SET digest = 0 WHERE id = ?').bind(row.id).run();
    return page('Unsubscribed', '<p>Done. No more weekly notification emails. The bell on the site still shows them, and you can turn the email back on under Settings on the <a href="/#/notes">Notifications page</a>.</p>');
  }
  if (request.method === 'GET') return page('Unsubscribe', `<p>Stop getting emails about new features on The Painters Desk?</p>
<form method="post"><button type="submit">Unsubscribe</button></form>`);
  await env.DB.prepare('UPDATE users SET updates = 0, updates_asked = 1 WHERE id = ?').bind(row.id).run();
  return page('Unsubscribed', '<p>Done. You won\'t get emails about new features any more. You can turn them back on from your <a href="/#/account">account page</a>. Emails about your account, like password resets, still come when you ask for them.</p>');
}

function page(title, inner, status = 200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${htmlEsc(title)} · The Painters Desk</title>
<style>@font-face{font-family:'Zen Old Mincho';src:url(/fonts/zen-old-mincho-700.woff2) format('woff2');font-weight:700}@font-face{font-family:Rubik;src:url(/fonts/rubik-400.woff2) format('woff2')}
body{font-family:Rubik,system-ui,sans-serif;background:url(/themes/ink-washi.svg) 0 0/420px,#f2ebdb;color:#16161a;margin:0;padding:40px 16px;line-height:1.5}
main{max-width:480px;margin:auto;background:#fbf8f0;border:1px solid rgba(22,22,26,.82);border-top:4px solid #c0332a;border-radius:2px;box-shadow:0 1px 0 rgba(22,22,26,.5),0 14px 30px -12px rgba(22,22,26,.28);padding:20px 24px}
h1{font-family:'Zen Old Mincho',Georgia,serif;font-weight:700;font-size:24px;margin:0 0 8px;color:#16161a}h1::before{content:"";display:inline-block;width:.34em;height:.34em;margin-right:.3em;vertical-align:.18em;background:#c0332a;border-radius:1px;transform:rotate(-3deg)}a{color:#c0332a}
button{font-family:'Zen Old Mincho',Georgia,serif;font-weight:700;font-size:16px;background:#16161a;color:#fbf8f0;border:1px solid #16161a;border-radius:2px;box-shadow:0 2px 0 rgba(22,22,26,.85);padding:10px 18px;cursor:pointer}</style></head>
<body><main><h1>${htmlEsc(title)}</h1>${inner}</main></body></html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

async function requireAdmin(request, env) {
  const u = await requireUser(request, env);
  if (!u.admin) throw new HttpError(403, 'Admins only');
  return u;
}

const updateRecipients = env => env.DB.prepare(
  "SELECT id, name, email, unsub FROM users WHERE updates = 1 AND email_verified = 1 AND email IS NOT NULL AND email != '' AND unsub != ''");

async function announceInfo(request, env) {
  await requireAdmin(request, env);
  const n = (await updateRecipients(env).all()).results.length;
  const sent = (await env.DB.prepare('SELECT subject, recipients, created_at FROM announcements ORDER BY created_at DESC LIMIT 5').all()).results;
  return json({ recipients: n, sent, mail: mailReady(env) });
}

// Plain text with blank lines between paragraphs, "- " lines for a list and **bold**. {name} becomes the reader's name.
function updateHTML(text) {
  const inline = s => htmlEsc(s).replace(/\*\*(.+?)\*\*/g, `<b style="color:${MAIL_INK}">$1</b>`).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" style="${MAIL_LINK}">${u}</a>`);
  return text.split(/\n\s*\n/).map(b => {
    const lines = b.trim().split('\n');
    if (lines.every(l => /^\s*- /.test(l))) return `<ul style="margin:0 0 14px;padding-left:22px">${lines.map(l => `<li style="margin:0 0 8px">${inline(l.replace(/^\s*- /, ''))}</li>`).join('')}</ul>`;
    return `<p style="margin:0 0 14px">${lines.map(inline).join('<br>')}</p>`;
  }).join('');
}

// Send an update email: to the admin only as a test, or to everyone who opted in with a confirmed email.
async function announce(request, env, url) {
  const u = await requireAdmin(request, env), b = await body(request);
  const subject = str(b.subject, 150, 'Subject', { required: true }), text = str(b.text, 10000, 'Message', { required: true });
  if (!(env.MAIL_FROM && (env.EMAIL || env.RESEND_API_KEY)) && env.DEV_LOGIN !== '1') throw new HttpError(503, 'Email is not set up on this server yet');
  let rows;
  if (b.test === true) {
    if (!u.email || !u.email_verified) throw new HttpError(400, 'Confirm your own email first');
    await env.DB.prepare("UPDATE users SET unsub = ? WHERE id = ? AND unsub = ''").bind(randomToken(), u.id).run();
    rows = [await env.DB.prepare('SELECT id, name, email, unsub FROM users WHERE id = ?').bind(u.id).first()];
  } else {
    const dup = await env.DB.prepare('SELECT 1 FROM announcements WHERE subject = ? AND created_at > ?').bind(subject, now() - 864e5).first();
    if (dup) throw new HttpError(409, 'An email with this subject already went out in the last 24 hours');
    rows = (await updateRecipients(env).all()).results;
    if (!rows.length) throw new HttpError(400, 'Nobody has opted in to update emails yet');
  }
  let sent = 0, failed = 0;
  for (const r of rows) {
    const link = `${url.origin}/api/unsubscribe?u=${encodeURIComponent(r.id)}&t=${encodeURIComponent(r.unsub)}`;
    const mine = text.replace(/\{name\}/g, r.name);
    const foot = "You're getting this because you asked for emails about new features on The Painters Desk.";
    const html = mailShell(url.origin, `${updateHTML(mine)}<p style="margin:22px 0 0">${mailButton(url.origin, 'Open The Painters Desk')}</p>`,
      `${foot} <a href="${link}" style="${MAIL_LINK}">Unsubscribe</a>`);
    const msg = { from: env.MAIL_FROM, subject: (b.test === true ? '[Test] ' : '') + subject, text: `${mine.replace(/\*\*(.+?)\*\*/g, '$1')}\n\n--\n${foot}\nUnsubscribe: ${link}`, html,
      headers: { 'List-Unsubscribe': `<${link}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } };
    try {
      if (env.EMAIL && env.MAIL_FROM) await env.EMAIL.send({ ...msg, to: r.email });
      else if (env.RESEND_API_KEY) {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...msg, to: [r.email] }),
        });
        if (!res.ok) throw new Error('Resend ' + res.status);
      } else console.log(`[dev update email] to ${r.email}: ${msg.subject}\n${msg.text}`);
      sent++;
    } catch (e) { console.error('Update email failed', e); failed++; }
  }
  if (b.test !== true && sent) await env.DB.prepare('INSERT INTO announcements (id, subject, body, sent_by, recipients, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), subject, text, u.id, sent, now()).run();
  return json({ sent, failed });
}

const htmlEsc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function wwwRetireWorker(target) {
  return `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) {
    const u = new URL(c.url);
    c.navigate(${JSON.stringify(target)} + u.pathname + u.search + u.hash);
  }
})()));
`;
}

/* ---------- live chat ---------- */

// Rooms, messages, reactions, mentions and mutes live in migration 0019 (see it for what each column means). Until it is
// applied the chat popup says it isn't open yet. One ChatRoom Durable Object (the CHAT binding, named 'site') holds a
// WebSocket from every signed-in page that is open, so it knows who is online and can pass on new messages in any
// room: the Worker saves every change in D1 first, then hands it over. Without the binding (or while the connection
// is down) the open popup fetches new messages every few seconds instead.
// A message is up to CHAT_MAX characters with CHAT_PHOTOS photos, CHAT_PAINTS paints and CHAT_MENTIONS @mentions.
// Members write at most CHAT_PER_MINUTE / CHAT_PER_HOUR / CHAT_PER_DAY messages, CHAT_GAP apart (or the room's slow mode).
const CHAT_MAX = 1000, CHAT_PHOTOS = 4, CHAT_PAINTS = 6, CHAT_MENTIONS = 5, CHAT_PAGE = 50;
const CHAT_GAP = 2000, CHAT_PER_MINUTE = 15, CHAT_PER_HOUR = 200, CHAT_PER_DAY = 1000, CHAT_PINS = 20;
const CHAT_EMOJI = ['👍', '❤️', '😂', '😮', '🔥', '🎨', '👏', '😍', '🙌', '🎉', '💯', '👀'];
let chatReady = false;
async function hasChat(env) {
  if (!chatReady) chatReady = await hasSchema(env, 'chat_messages');
  return chatReady;
}
async function needChat(env) {
  if (!await hasChat(env)) throw new HttpError(503, 'Chat is not open on this server yet');
}

// Chat is for members: signed-out visitors see a sign-in prompt.
async function chatUser(request, env) {
  await needChat(env);
  return requireUser(request, env);
}

// Why the viewer can't write in chat right now ('' when they can).
// mute is the viewer's mute row when the caller already looked it up (null for none).
async function chatBlocker(env, u, room, mute) {
  if (u.blocked) return 'This account has been blocked from posting.';
  if (u.email && !u.email_verified) return 'Please confirm your email before chatting. You can send the confirmation email from your account page.';
  if (room?.archived) return 'This room is archived, so it takes no new messages.';
  const m = mute !== undefined ? mute : await env.DB.prepare('SELECT until FROM chat_mutes WHERE user_id = ? AND until > ?').bind(u.id, now()).first();
  if (m) return `You're muted in chat until ${new Date(m.until).toISOString().slice(0, 16).replace('T', ' ')} UTC.`;
  return '';
}

async function loadRoom(env, id) {
  const r = await env.DB.prepare('SELECT * FROM chat_rooms WHERE id = ?').bind(id).first();
  if (!r) throw new HttpError(404, 'Room not found');
  return r;
}
const roomOut = r => ({ id: r.id, name: r.name, topic: r.topic, sort: r.sort, slow: r.slow, archived: !!r.archived });

// Hand an event about a room to every signed-in page. Saving already happened, so a failure here only delays it
// until their page next catches up.
const chatHub = env => env.CHAT.get(env.CHAT.idFromName('site'));
async function chatBroadcast(env, roomId, event) {
  if (!env.CHAT) return;
  try {
    await chatHub(env).fetch('https://chat/broadcast', { method: 'POST', body: JSON.stringify({ ...event, room: roomId }) });
  } catch (e) { console.error('Chat broadcast failed', e); }
}

// A message with its author, the message it replies to, the painters it mentions and its reactions.
// Removed messages (by a moderator, or from a blocked account) are left out for everyone but admins.
const CHAT_SELECT = `SELECT m.*, u.name AS author_name, ${AVATAR} AS author_avatar, u.blocked AS author_blocked,
  r.body AS reply_body, r.hidden AS reply_hidden, ru.name AS reply_name, ru.blocked AS reply_blocked,
  (SELECT json_group_array(json_array(x.emoji, x.user_id)) FROM chat_reactions x WHERE x.message_id = m.id) AS reacts
  FROM chat_messages m LEFT JOIN users u ON u.id = m.user_id LEFT JOIN chat_messages r ON r.id = m.reply_to LEFT JOIN users ru ON ru.id = r.user_id`;
const CHAT_SHOWN = 'm.hidden = 0 AND COALESCE(u.blocked, 0) = 0';

async function chatOut(env, rows) {
  const ids = [...new Set(rows.flatMap(m => JSON.parse(m.mentions || '[]')))];
  const names = ids.length ? new Map((await env.DB.prepare(`SELECT id, name FROM users WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results.map(x => [x.id, x.name])) : new Map();
  return rows.map(m => {
    const reactions = {};
    for (const [e, uid] of JSON.parse(m.reacts || '[]')) (reactions[e] ||= []).push(uid);
    const out = {
      id: m.id, room: m.room_id, body: m.body, images: JSON.parse(m.images || '[]'), paints: JSON.parse(m.paints || '[]'),
      mentions: JSON.parse(m.mentions || '[]').filter(id => names.has(id)).map(id => ({ id, name: names.get(id) })),
      reactions, pinned: !!m.pinned, created_at: m.created_at, edited_at: m.edited_at || null,
      author: m.user_id && m.author_name != null ? { id: m.user_id, name: m.author_name, avatar: m.author_avatar } : { id: null, name: '(deleted account)', avatar: null },
      reply: m.reply_to ? (m.reply_body != null && !m.reply_hidden && !m.reply_blocked ? { id: m.reply_to, name: m.reply_name || '(deleted account)', body: m.reply_body.slice(0, 140) } : { id: m.reply_to, gone: true }) : null,
    };
    if (m.hidden) out.hiddenByMod = true;
    if (m.author_blocked) out.authorBlocked = true;
    return out;
  });
}
async function chatOne(env, id) {
  const row = await env.DB.prepare(`${CHAT_SELECT} WHERE m.id = ?`).bind(id).first();
  return row && (await chatOut(env, [row]))[0];
}

// GET /api/chat: the rooms (unread and mention counts for the viewer), and for admins the archived ones too.
async function chatHome(request, env) {
  if (!await hasChat(env)) return json({ unavailable: true, rooms: [] });
  const u = await requireUser(request, env);
  const [res, why] = await Promise.all([env.DB.prepare(`SELECT r.*,
    (SELECT MAX(m.created_at) FROM chat_messages m WHERE m.room_id = r.id AND m.hidden = 0) AS last_at,
    (SELECT read_at FROM chat_reads x WHERE x.room_id = r.id AND x.user_id = ?1) AS read_at,
    (SELECT COUNT(*) FROM chat_mentions n WHERE n.room_id = r.id AND n.user_id = ?1 AND n.read = 0) AS mentions
    FROM chat_rooms r ${u.admin ? '' : 'WHERE r.archived = 0'} ORDER BY r.archived, r.sort, r.name`).bind(u.id).all(), chatBlocker(env, u, null)]);
  const rows = res.results;
  return json({
    rooms: rows.map(r => ({ ...roomOut(r), unread: !!r.last_at && r.last_at > (r.read_at || 0), mentions: r.mentions })),
    why, emoji: CHAT_EMOJI, live: !!env.CHAT,
  });
}

// GET /api/chat/rooms/:id/messages?before=&after=: CHAT_PAGE messages, oldest first. before (a time) pages back through
// older ones; after catches up on what arrived since. Also the pinned messages and why the viewer can't write, if so.
async function chatMessages(request, env, url, id) {
  // The viewer and the room together, then the messages, pins and mute check in one trip to the database: opening a
  // room used to wait on each query in turn, which made switching rooms slow.
  const [u, room] = await Promise.all([chatUser(request, env), loadRoom(env, id)]);
  if (room.archived && !u.admin) throw new HttpError(404, 'Room not found');
  const before = parseInt(url.searchParams.get('before'), 10) || 0, after = parseInt(url.searchParams.get('after'), 10) || 0;
  const shown = u.admin ? '1 = 1' : CHAT_SHOWN, full = !before && !after;
  const q = [after
    ? env.DB.prepare(`${CHAT_SELECT} WHERE m.room_id = ? AND ${shown} AND m.created_at >= ? ORDER BY m.created_at LIMIT 200`).bind(id, after)
    : env.DB.prepare(`${CHAT_SELECT} WHERE m.room_id = ? AND ${shown}${before ? ' AND m.created_at < ?' : ''} ORDER BY m.created_at DESC LIMIT ${CHAT_PAGE + 1}`).bind(...(before ? [id, before] : [id]))];
  if (full) q.push(
    env.DB.prepare(`${CHAT_SELECT} WHERE m.room_id = ? AND m.pinned = 1 AND ${CHAT_SHOWN} ORDER BY m.created_at DESC LIMIT ${CHAT_PINS}`).bind(id),
    env.DB.prepare('SELECT until FROM chat_mutes WHERE user_id = ? AND until > ?').bind(u.id, now()));
  const res = (await env.DB.batch(q)).map(r => r.results);
  let rows = after ? res[0] : res[0].reverse();
  const more = !after && rows.length > CHAT_PAGE;
  if (more) rows = rows.slice(1);
  const pins = full ? res[1] : [], all = await chatOut(env, [...rows, ...pins]);
  const out = { room: roomOut(room), messages: all.slice(0, rows.length), more };
  if (full) {
    out.pins = all.slice(rows.length);
    out.why = await chatBlocker(env, u, room, res[2][0] || null);
  }
  return json(out);
}

// PUT /api/chat/rooms/:id/read: the viewer has the room open, so it isn't unread and its mentions are seen.
async function chatRead(request, env, id) {
  const u = await chatUser(request, env), t = now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO chat_reads (room_id, user_id, read_at) VALUES (?1, ?2, ?3) ON CONFLICT (room_id, user_id) DO UPDATE SET read_at = ?3').bind(id, u.id, t),
    env.DB.prepare('UPDATE chat_mentions SET read = 1 WHERE room_id = ? AND user_id = ? AND read = 0').bind(id, u.id),
  ]);
  return json({ ok: true });
}

async function chatLimits(env, u, room) {
  if (u.admin) return;
  const t = now();
  const n = await env.DB.prepare(`SELECT COALESCE(SUM(created_at > ?1), 0) AS minute, COALESCE(SUM(created_at > ?2), 0) AS hour, COUNT(*) AS day,
    MAX(created_at) AS last, MAX(CASE WHEN room_id = ?4 THEN created_at END) AS last_here
    FROM chat_messages WHERE user_id = ?3 AND created_at > ?5`).bind(t - 60000, t - 3600000, u.id, room.id, t - 86400000).first();
  if (room.slow && n.last_here && t - n.last_here < room.slow * 1000)
    throw new HttpError(429, `Slow mode is on here: one message every ${room.slow} seconds. Try again in ${Math.ceil((room.slow * 1000 - (t - n.last_here)) / 1000)} s.`);
  if (n.last && t - n.last < CHAT_GAP) throw new HttpError(429, 'Please wait a moment before sending another message');
  if (n.minute >= CHAT_PER_MINUTE || n.hour >= CHAT_PER_HOUR || n.day >= CHAT_PER_DAY) throw new HttpError(429, "You've sent a lot of messages recently, please slow down");
}

// A message's text, photos (uploaded by this user), paints and mentions (painters whose @name is in the text).
async function cleanChat(env, u, b) {
  const text = str(b.body, CHAT_MAX, 'Message');
  const images = [...new Set((Array.isArray(b.images) ? b.images : []).filter(i => typeof i === 'string' && IMAGE_ID.test(i)))];
  if (images.length > CHAT_PHOTOS) throw new HttpError(400, `Too many photos (max ${CHAT_PHOTOS})`);
  if (!text && !images.length) throw new HttpError(400, 'Write something or add a photo');
  await checkImagesOwned(env, u, images);
  const paints = paintKeys(b.paints, CHAT_PAINTS);
  let ids = [...new Set((Array.isArray(b.mentions) ? b.mentions : []).filter(i => typeof i === 'string' && RECIPE_ID.test(i) && i !== u.id))].slice(0, CHAT_MENTIONS);
  if (ids.length) {
    const rows = (await env.DB.prepare(`SELECT id, name FROM users WHERE blocked = 0 AND id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results;
    ids = rows.filter(r => text.includes('@' + r.name)).map(r => r.id);
  }
  return { text, images, paints, mentions: ids };
}

// The painters newly mentioned in a message hear about it in Messages, unless they blocked the writer.
async function chatMention(env, u, room, id, ids, t) {
  if (!ids.length) return;
  const blocked = await hasMessages(env) ? new Set((await env.DB.prepare(`SELECT user_id FROM user_blocks WHERE blocked_id = ? AND user_id IN (${ids.map(() => '?').join(',')})`).bind(u.id, ...ids).all()).results.map(r => r.user_id)) : new Set();
  const to = ids.filter(i => !blocked.has(i));
  if (to.length) await env.DB.batch(to.map(i => env.DB.prepare('INSERT OR IGNORE INTO chat_mentions (message_id, user_id, room_id, created_at) VALUES (?, ?, ?, ?)').bind(id, i, room.id, t)));
}

// POST /api/chat/rooms/:id/messages { body, images, paints, mentions, reply_to }: send a message.
async function chatSend(request, env, id) {
  const u = await chatUser(request, env), b = await body(request), room = await loadRoom(env, id);
  if (b.website) return json({ ok: true });
  const why = await chatBlocker(env, u, room);
  if (why) throw new HttpError(403, why);
  const c = await cleanChat(env, u, b);
  let reply = null;
  if (b.reply_to) {
    reply = await env.DB.prepare('SELECT id FROM chat_messages WHERE id = ? AND room_id = ? AND hidden = 0').bind(String(b.reply_to), id).first();
    if (!reply) throw new HttpError(400, 'The message you replied to is gone');
  }
  await chatLimits(env, u, room);
  const mid = crypto.randomUUID(), t = now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO chat_messages (id, room_id, user_id, body, reply_to, images, paints, mentions, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(mid, id, u.id, c.text, reply?.id || null, JSON.stringify(c.images), JSON.stringify(c.paints), JSON.stringify(c.mentions), t),
    env.DB.prepare('INSERT INTO chat_reads (room_id, user_id, read_at) VALUES (?1, ?2, ?3) ON CONFLICT (room_id, user_id) DO UPDATE SET read_at = ?3').bind(id, u.id, t),
  ]);
  await chatMention(env, u, room, mid, c.mentions, t);
  const m = await chatOne(env, mid);
  await chatBroadcast(env, id, { type: 'msg', m });
  return json({ message: m }, 201);
}

async function loadChatMsg(env, id) {
  const m = await env.DB.prepare('SELECT m.*, r.archived FROM chat_messages m JOIN chat_rooms r ON r.id = m.room_id WHERE m.id = ?').bind(id).first();
  if (!m) throw new HttpError(404, 'Message not found');
  return m;
}

// PUT /api/chat/messages/:id: the author edits { body, images, paints, mentions }; admins { pinned } or { hidden }.
async function chatUpdate(request, env, id) {
  const u = await chatUser(request, env), b = await body(request), m = await loadChatMsg(env, id);
  if (b.pinned !== undefined || b.hidden !== undefined) {
    if (!u.admin) throw new HttpError(403, 'Admins only');
    if (b.pinned !== undefined) await env.DB.prepare('UPDATE chat_messages SET pinned = ? WHERE id = ?').bind(b.pinned ? 1 : 0, id).run();
    if (b.hidden !== undefined) await env.DB.prepare('UPDATE chat_messages SET hidden = ? WHERE id = ?').bind(b.hidden ? 1 : 0, id).run();
    const out = await chatOne(env, id);
    // A removed message disappears from everyone's screen; a restored one comes back in place.
    await chatBroadcast(env, m.room_id, b.hidden ? { type: 'delete', id } : { type: 'update', m: out });
    return json({ message: out });
  }
  if (m.user_id !== u.id) throw new HttpError(403, 'You can only edit your own messages');
  const why = await chatBlocker(env, u, { archived: m.archived });
  if (why) throw new HttpError(403, why);
  const c = await cleanChat(env, u, b), old = JSON.parse(m.images || '[]'), before = new Set(JSON.parse(m.mentions || '[]'));
  await env.DB.prepare('UPDATE chat_messages SET body = ?, images = ?, paints = ?, mentions = ?, edited_at = ? WHERE id = ?')
    .bind(c.text, JSON.stringify(c.images), JSON.stringify(c.paints), JSON.stringify(c.mentions), now(), id).run();
  await chatMention(env, u, { id: m.room_id }, id, c.mentions.filter(i => !before.has(i)), now());
  await dropUnusedImages(env, old.filter(i => !c.images.includes(i)));
  const out = await chatOne(env, id);
  if (!m.hidden) await chatBroadcast(env, m.room_id, { type: 'update', m: out });
  return json({ message: out });
}

// DELETE /api/chat/messages/:id (author or admin): gone for good, with its reactions and mentions.
async function chatDelete(request, env, id) {
  const u = await chatUser(request, env), m = await loadChatMsg(env, id);
  if (m.user_id !== u.id && !u.admin) throw new HttpError(403, 'You can only delete your own messages');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM chat_reactions WHERE message_id = ?').bind(id),
    env.DB.prepare('DELETE FROM chat_mentions WHERE message_id = ?').bind(id),
    env.DB.prepare('DELETE FROM chat_messages WHERE id = ?').bind(id),
  ]);
  await dropUnusedImages(env, JSON.parse(m.images || '[]'));
  await chatBroadcast(env, m.room_id, { type: 'delete', id });
  return json({ ok: true });
}

// PUT /api/chat/messages/:id/react { emoji, on }: add or take back one of the CHAT_EMOJI reactions.
async function chatReact(request, env, id) {
  const u = await chatUser(request, env), b = await body(request), m = await loadChatMsg(env, id);
  if (!CHAT_EMOJI.includes(b.emoji)) throw new HttpError(400, 'Pick one of the reactions');
  if (m.hidden) throw new HttpError(404, 'Message not found');
  if (b.on === false) await env.DB.prepare('DELETE FROM chat_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?').bind(id, u.id, b.emoji).run();
  else {
    if (u.blocked) throw new HttpError(403, 'This account has been blocked from posting');
    await env.DB.prepare('INSERT OR IGNORE INTO chat_reactions (message_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?)').bind(id, u.id, b.emoji, now()).run();
  }
  const reactions = {};
  for (const r of (await env.DB.prepare('SELECT emoji, user_id FROM chat_reactions WHERE message_id = ? ORDER BY created_at').bind(id).all()).results) (reactions[r.emoji] ||= []).push(r.user_id);
  await chatBroadcast(env, m.room_id, { type: 'react', id, reactions });
  return json({ reactions });
}

// GET /api/chat/mentions: unread @mentions of the viewer, for Messages. POST marks them all read.
async function chatMentions(request, env) {
  const u = await requireUser(request, env);
  if (!await hasChat(env)) return json({ mentions: [] });
  const rows = (await env.DB.prepare(`${CHAT_SELECT} JOIN chat_mentions n ON n.message_id = m.id WHERE n.user_id = ? AND n.read = 0 AND ${CHAT_SHOWN} ORDER BY m.created_at DESC LIMIT 30`).bind(u.id).all()).results;
  const rooms = new Map((await env.DB.prepare('SELECT id, name FROM chat_rooms').all()).results.map(r => [r.id, r.name]));
  return json({ mentions: (await chatOut(env, rows)).map(m => ({ ...m, room_name: rooms.get(m.room) || m.room })) });
}
async function readChatMentions(request, env) {
  const u = await requireUser(request, env);
  await needChat(env);
  await env.DB.prepare('UPDATE chat_mentions SET read = 1 WHERE user_id = ?').bind(u.id).run();
  return json({ ok: true });
}

// GET /api/chat/ws: the live connection every signed-in page keeps open. The browser sends its session cookie with it;
// the Worker checks it and tells the hub who connected (the hub is only reachable through here).
async function chatSocket(request, env, url) {
  if (request.headers.get('Upgrade') !== 'websocket') throw new HttpError(426, 'Expected a WebSocket');
  // Browsers send Origin with WebSockets but other sites' pages can open them too, so only this site's own pages may.
  if (request.headers.get('Origin') !== url.origin) return json({ error: 'Bad origin' }, 403);
  if (!env.CHAT) throw new HttpError(503, 'Live chat is not set up on this server');
  const u = await chatUser(request, env);
  const h = new Headers(request.headers);
  h.set('X-Chat-User', JSON.stringify({ id: u.id, name: u.name, avatar: u.avatar || null }));
  return chatHub(env).fetch(new Request('https://chat/ws', { headers: h }));
}

// Admins: POST /api/chat/rooms { name, topic } adds a room; PUT /api/chat/rooms/:id { name, topic, sort, slow, archived } edits one.
const roomName = v => str(v, 30, 'Name', { required: true }).toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_-]/gu, '').replace(/-+/g, '-');
async function chatAddRoom(request, env) {
  await needChat(env);
  await requireAdmin(request, env);
  const b = await body(request), name = roomName(b.name), topic = str(b.topic, 120, 'Topic');
  if (!name) throw new HttpError(400, 'Name is required');
  if (await env.DB.prepare('SELECT 1 FROM chat_rooms WHERE lower(name) = lower(?)').bind(name).first()) throw new HttpError(400, 'There is already a room with that name');
  let id = slug(name) || 'room';
  if (await env.DB.prepare('SELECT 1 FROM chat_rooms WHERE id = ?').bind(id).first()) id += '-' + crypto.randomUUID().slice(0, 4);
  const max = await env.DB.prepare('SELECT MAX(sort) AS m FROM chat_rooms').first();
  await env.DB.prepare('INSERT INTO chat_rooms (id, name, topic, sort, created_at) VALUES (?, ?, ?, ?, ?)').bind(id, name, topic, (max.m || 0) + 10, now()).run();
  return json({ room: roomOut(await loadRoom(env, id)) }, 201);
}
async function chatEditRoom(request, env, id) {
  await needChat(env);
  await requireAdmin(request, env);
  const b = await body(request);
  await loadRoom(env, id);
  const sets = [], args = [];
  if (b.name !== undefined) {
    const name = roomName(b.name);
    if (!name) throw new HttpError(400, 'Name is required');
    if (await env.DB.prepare('SELECT 1 FROM chat_rooms WHERE lower(name) = lower(?) AND id != ?').bind(name, id).first()) throw new HttpError(400, 'There is already a room with that name');
    sets.push('name = ?'); args.push(name);
  }
  if (b.topic !== undefined) { sets.push('topic = ?'); args.push(str(b.topic, 120, 'Topic')); }
  if (b.sort !== undefined) { sets.push('sort = ?'); args.push(Math.max(0, Math.min(9999, parseInt(b.sort, 10) || 0))); }
  if (b.slow !== undefined) { sets.push('slow = ?'); args.push(Math.max(0, Math.min(3600, parseInt(b.slow, 10) || 0))); }
  if (b.archived !== undefined) { sets.push('archived = ?'); args.push(b.archived ? 1 : 0); }
  if (sets.length) await env.DB.prepare(`UPDATE chat_rooms SET ${sets.join(', ')} WHERE id = ?`).bind(...args, id).run();
  const room = roomOut(await loadRoom(env, id));
  await chatBroadcast(env, id, { type: 'room', room });
  return json({ room });
}

// Admins: PUT /api/chat/mutes/:userId { hours } mutes a painter in every room for that long (0 lifts it).
async function chatMute(request, env, id) {
  await needChat(env);
  const admin = await requireAdmin(request, env), b = await body(request);
  if (id === admin.id) throw new HttpError(400, "You can't mute yourself");
  if (!await env.DB.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first()) throw new HttpError(404, 'Painter not found');
  const hours = Math.max(0, Math.min(24 * 365, Number(b.hours) || 0));
  if (!hours) await env.DB.prepare('DELETE FROM chat_mutes WHERE user_id = ?').bind(id).run();
  else await env.DB.prepare('INSERT INTO chat_mutes (user_id, until, by_id, created_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (user_id) DO UPDATE SET until = ?2, by_id = ?3, created_at = ?4')
    .bind(id, now() + hours * 3600000, admin.id, now()).run();
  return json({ ok: true, until: hours ? now() + hours * 3600000 : null });
}

// The live side of chat. It keeps no data of its own: it holds a connection from every signed-in page (asleep between
// events, thanks to WebSocket hibernation), keeps the list of who is online, and passes on what the Worker hands it.
// A page says 'active' or 'idle' as its visitor comes and goes. Everyone with a page open is listed: active if any of
// their pages is active, away otherwise (active first). Changes to the list are sent at most every PRESENCE_WAIT, so
// a burst of page loads makes one update.
// (The class is still called ChatRoom because the deployed Durable Object kept that name.)
const PRESENCE_WAIT = 2000;
export class ChatRoom {
  constructor(ctx) {
    this.ctx = ctx;
    // Pages ping every so often to keep the connection open; the answer doesn't need to wake the hub.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/broadcast') {
      this.send(await request.text());
      return new Response('ok');
    }
    const user = JSON.parse(request.headers.get('X-Chat-User') || 'null');
    if (!user) return new Response('No user', { status: 400 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ ...user, active: true });
    // The new page gets the list straight away; everyone else with the next update.
    server.send(JSON.stringify({ type: 'presence', users: this.online() }));
    await this.changed();
    return new Response(null, { status: 101, webSocket: client });
  }
  send(text) {
    for (const ws of this.ctx.getWebSockets()) try { ws.send(text); } catch (e) {}
  }
  // Everyone with the site open, once each however many tabs they have; active if any of their pages is.
  online(skip) {
    const seen = new Map();
    for (const ws of this.ctx.getWebSockets()) if (ws !== skip) {
      const u = ws.deserializeAttachment();
      if (!u?.id) continue;
      const was = seen.get(u.id);
      if (!was) seen.set(u.id, { id: u.id, name: u.name, avatar: u.avatar, active: !!u.active });
      else if (u.active) was.active = true;
    }
    return [...seen.values()].sort((a, b) => b.active - a.active);
  }
  async changed() {
    if (await this.ctx.storage.getAlarm() == null) await this.ctx.storage.setAlarm(Date.now() + PRESENCE_WAIT);
  }
  alarm() { this.send(JSON.stringify({ type: 'presence', users: this.online() })); }
  async webSocketMessage(ws, msg) {
    if (msg !== 'active' && msg !== 'idle') return;
    const u = ws.deserializeAttachment();
    if (!u || u.active === (msg === 'active')) return;
    ws.serializeAttachment({ ...u, active: msg === 'active' });
    await this.changed();
  }
  async webSocketClose(ws) {
    try { ws.close(1000); } catch (e) {}
    await this.changed();
  }
  async webSocketError() { await this.changed(); }
}

// Digital Asset Links: proves the Android app (a Trusted Web Activity) belongs to this site, so it opens
// full screen with no browser bar. The signing-key fingerprints come from the ANDROID_CERT_SHA256 runtime
// variable (comma separated: the Play App Signing key and the upload key), so a new key needs no deploy.
// With the variable unset the list is empty and the app would show a browser bar, which is harmless.
const ANDROID_PACKAGE = 'com.aktabletopstudio.paintersdesk';
function assetLinks(env) {
  const fps = String(env.ANDROID_CERT_SHA256 || '').split(',').map(s => s.trim().toUpperCase())
    .filter(s => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  const body = fps.length ? [{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: ANDROID_PACKAGE, sha256_cert_fingerprints: fps },
  }] : [];
  return new Response(JSON.stringify(body, null, 2), {
    headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' },
  });
}
