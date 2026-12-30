// Offline cache. Bump VERSION whenever any site file changes so installed apps update.
// import-aliases.js (450 KB, only used by the CSV import) isn't fetched up front: it is cached the first time an import needs it.
const VERSION='painters-desk-v683';
// The label and barcode readers in scan/ (about 15 MB, only used by Scan paints on My paints) keep their own cache, so a site update doesn't make phones download them again.
// The barcode list scan/barcodes.js changes with the site, so it lives in the versioned cache (and old copies are cleared from the scan cache).
const SCAN_CACHE='painters-desk-scan-1';
// Only the core app is fetched up front: pages, scripts, icons (cyber.svg is the page's built-in icon until the theme's loads), the base fonts
// and the default Japanese Ink theme's fonts and art.
// Other themes' fonts and art are cached by the fetch handler below the first time they are used.
const FILES=['./','./index.html','./app.js','./account.js','./privacy','./terms','./data.js','./palettes.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/apple-touch-icon.png','./icons/favicon-32.png','./icons/pot-192.png','./icons/pot-512.png','./icons/pot-32.png','./fonts/archivo-black.woff2','./fonts/rubik-400.woff2','./fonts/rubik-700.woff2','./fonts/zen-old-mincho-700.woff2','./themes/ink-mountains.svg','./themes/ink-shore.svg','./themes/ink-washi.svg','./themes/ink-line.svg','./icons/themes/ink.svg','./icons/themes/cyber.svg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>Promise.all(FILES.map(f=>c.add(f).catch(()=>{})))).then(()=>self.skipWaiting()))});
const SCAN_LIST=/\/scan\/barcodes\.js$/;
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION&&k!==SCAN_CACHE).map(k=>caches.delete(k))))
 .then(()=>caches.open(SCAN_CACHE)).then(c=>c.keys().then(rs=>Promise.all(rs.filter(r=>SCAN_LIST.test(new URL(r.url).pathname)).map(r=>c.delete(r))))).then(()=>self.clients.claim()))});
// API calls, sign-in redirects, the paint pages, guides and share links (/paints/..., /guides/..., /r/..., /w/..., community photos /photos/..., built fresh by the Worker) always go to the network, never the cache.
// A cached copy that came through a redirect (e.g. /privacy.html -> /privacy) can't answer a page load, so hand back a clean copy.
const clean=r=>r&&r.redirected?r.blob().then(b=>new Response(b,{status:r.status,statusText:r.statusText,headers:r.headers})):r;
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||/^\/(api\/|about$|paints(\/|$)|guides(\/|$)|r(\/|$)|w(\/|$)|photos\/|sitemap\.xml)/.test(new URL(e.request.url).pathname))return;
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(clean).then(hit=>hit||fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open((p=>/\/scan\//.test(p)&&!SCAN_LIST.test(p))(new URL(e.request.url).pathname)?SCAN_CACHE:VERSION).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match('./index.html'))))});
