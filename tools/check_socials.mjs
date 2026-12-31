// Profile social links: which icon a link gets (account.js socialOf), how a typed link is fixed up before saving
// (fixLink), and how the worker keeps the list in the one users.link column (cleanLinks on save, withLinks on the
// way out). Runs the real code: each declaration is cut out of its file and evaluated here, since neither file can be
// imported outside its page or Worker.  node tools/check_socials.mjs   (from the repo root)
import fs from 'node:fs';

// A top-level declaration from its first line to the line where its brackets close.
function decl(src, name) {
  const lines = src.split('\n'), i = lines.findIndex(l => new RegExp(`^(const|function|class) ${name}\\b`).test(l));
  if (i < 0) throw new Error(`${name} not found`);
  for (let j = i, depth = 0; j < lines.length; j++) {
    depth += (lines[j].match(/[{[(]/g) || []).length - (lines[j].match(/[}\])]/g) || []).length;
    if (depth === 0) return lines.slice(i, j + 1).join('\n');
  }
  throw new Error(`${name} never closes`);
}
const fails = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };

const acc = fs.readFileSync('account.js', 'utf8');
const front = new Function(['SOCIALS', 'WEBSITE', 'socialOf', 'fixLink'].map(n => decl(acc, n)).join('\n') + '\nreturn {SOCIALS, WEBSITE, socialOf, fixLink};')();
const {SOCIALS, socialOf, fixLink} = front;

ok(SOCIALS.length === 22, `${SOCIALS.length} sites in SOCIALS`);
ok(new Set(SOCIALS.map(s => s.id)).size === SOCIALS.length, 'site ids are unique');
const hosts = SOCIALS.flatMap(s => s.hosts);
ok(new Set(hosts).size === hosts.length, 'no host belongs to two sites');
for (const s of [...SOCIALS, front.WEBSITE]) ok(/^[MLHVCSQTAZmlhvcsqtaz0-9.,\s+\-eE]+$/.test(s.svg) && s.svg.length > 20, `${s.name} icon is one plain path`);

for (const [url, id] of [
  ['https://www.instagram.com/someone', 'instagram'],
  ['https://instagram.com/someone/', 'instagram'],
  ['https://youtu.be/dQw4w9WgXcQ', 'youtube'],
  ['https://m.youtube.com/@someone', 'youtube'],
  ['https://twitter.com/someone', 'x'],
  ['https://mobile.twitter.com/someone', 'x'],
  ['https://x.com/someone', 'x'],
  ['https://someone.tumblr.com', 'tumblr'],
  ['https://pin.it/abc', 'pinterest'],
  ['https://www.pinterest.co.uk/someone', 'pinterest'],
  ['https://discord.gg/abc', 'discord'],
  ['https://ko-fi.com/someone', 'kofi'],
  ['https://bsky.app/profile/someone.bsky.social', 'bluesky'],
  ['https://www.threads.com/@someone', 'threads'],
  ['https://example.com/my-shop', 'web'],
  ['https://notinstagram.com/x', 'web'],
  ['https://instagram.com.example.net/x', 'web'],
  ['https://example.com/?u=instagram.com', 'web'],
  ['not a link', 'web'],
  ['', 'web'],
]) ok(socialOf(url).id === id, `socialOf(${JSON.stringify(url)}) is ${socialOf(url).name}`);

for (const [typed, want] of [
  ['instagram.com/me', 'https://instagram.com/me'],
  ['  www.youtube.com/@me ', 'https://www.youtube.com/@me'],
  ['example.co.uk', 'https://example.co.uk'],
  ['https://x.com/me', 'https://x.com/me'],
  ['http://example.com', 'http://example.com'],
  ['mailto:me@example.com', 'mailto:me@example.com'],
  ['@me', '@me'],
  ['my site', 'my site'],
  ['   ', ''],
]) ok(fixLink(typed) === want, `fixLink(${JSON.stringify(typed)}) is ${JSON.stringify(fixLink(typed))}`);

const wk = fs.readFileSync('worker/index.js', 'utf8');
const back = new Function(['HttpError', 'str', 'PROFILE_LINKS', 'cleanLinks', 'withLinks'].map(n => decl(wk, n)).join('\n') + '\nreturn {cleanLinks, withLinks};')();
const {cleanLinks, withLinks} = back;
const refuses = v => { try { cleanLinks(v); return ''; } catch (e) { return e.status === 400 ? e.message : 'not a 400: ' + e.message; } };
// What a save stores, read back the way /api/me and /api/users/<id> send it.
const roundTrip = v => withLinks({link: cleanLinks(v).join('\n')});

const four = ['https://www.instagram.com/me', 'https://youtu.be/abc', 'https://twitter.com/me', 'https://example.com'];
let r = roundTrip(four);
ok(JSON.stringify(r.links) === JSON.stringify(four) && r.link === four[0], 'four links come back in order, link is the first');
r = roundTrip(['  https://a.example/x ', '', 'https://a.example/x', 7, null, 'https://b.example']);
ok(JSON.stringify(r.links) === '["https://a.example/x","https://b.example"]', 'trimmed, blanks and non-text dropped, repeats removed');
r = roundTrip([]);
ok(r.links.length === 0 && r.link === '', 'no links: links [] and link ""');
r = roundTrip([undefined]);
ok(r.links.length === 0 && r.link === '', 'an old page with no link field saves no links');
r = withLinks({link: 'https://www.instagram.com/old'});
ok(JSON.stringify(r.links) === '["https://www.instagram.com/old"]' && r.link === 'https://www.instagram.com/old', 'an old single link reads as a one-item list');
r = withLinks({link: null});
ok(r.links.length === 0 && r.link === '', 'a null link reads as no links');
r = withLinks({link: 'https://ok.example\njavascript:alert(1)'});
ok(JSON.stringify(r.links) === '["https://ok.example"]', 'a line that is not http(s) never comes back as a link');
ok(/Up to 8/.test(refuses(Array.from({length: 9}, (_, i) => `https://e${i}.example`))), 'nine links are refused');
ok(!refuses(Array.from({length: 8}, (_, i) => `https://e${i}.example`)), 'eight links are fine');
ok(/too long/.test(refuses(['https://e.example/' + 'a'.repeat(300)])), 'a link over 300 characters is refused');
ok(/http/.test(refuses(['instagram.com/me'])), 'a link without http(s):// is refused');
ok(/http/.test(refuses(['javascript:alert(1)'])), 'a javascript: link is refused');
ok(/http/.test(refuses(['https://a.example\nhttps://b.example'])), 'a link with a line break inside is refused');
ok(/http/.test(refuses(['https://a.example b'])), 'a link with a space inside is refused');

console.log(fails.length ? `\n${fails.length} failed` : '\nall passed');
process.exit(fails.length ? 1 : 0);
