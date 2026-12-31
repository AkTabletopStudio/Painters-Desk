#!/usr/bin/env python3
"""Writes the SOCIALS table in account.js: the sites a painter can link on their profile, the hosts that mean that
site, and its icon. Icons come from the simple-icons npm package (CC0), one 24x24 path per brand, drawn in
currentColor by account.js. Rewrites only the lines between "// BEGIN SOCIALS" and "// END SOCIALS", so rerunning it
with the same package changes nothing.

  npm pack simple-icons && mkdir -p /tmp/si && tar xzf simple-icons-*.tgz -C /tmp/si
  python3 -I tools/social_icons.py /tmp/si/package    (run from the repo root)

To add a site, add a row to SITES (the slug is the file name in simple-icons' icons folder) and rerun."""
import json, re, sys
from pathlib import Path

# (simple-icons slug, name shown on the profile, hosts). A host also matches its subdomains (m.youtube.com).
PINTEREST = ['pinterest.com', 'pin.it'] + ['pinterest.' + c for c in (
    'co.uk', 'ca', 'com.au', 'de', 'fr', 'es', 'it', 'nz', 'ie', 'com.mx', 'jp', 'at', 'ch', 'se', 'dk', 'pt', 'cl', 'ph')]
SITES = [
    ('instagram', 'Instagram', ['instagram.com']),
    ('tiktok', 'TikTok', ['tiktok.com']),
    ('youtube', 'YouTube', ['youtube.com', 'youtu.be']),
    ('facebook', 'Facebook', ['facebook.com', 'fb.com']),
    ('x', 'X', ['x.com', 'twitter.com']),
    ('bluesky', 'Bluesky', ['bsky.app']),
    ('threads', 'Threads', ['threads.net', 'threads.com']),
    ('reddit', 'Reddit', ['reddit.com']),
    ('discord', 'Discord', ['discord.gg', 'discord.com']),
    ('twitch', 'Twitch', ['twitch.tv']),
    ('patreon', 'Patreon', ['patreon.com']),
    ('pinterest', 'Pinterest', PINTEREST),
    ('mastodon', 'Mastodon', ['mastodon.social', 'mstdn.social', 'mastodon.online']),
    ('etsy', 'Etsy', ['etsy.com']),
    ('kofi', 'Ko-fi', ['ko-fi.com']),
    ('tumblr', 'Tumblr', ['tumblr.com']),
    ('deviantart', 'DeviantArt', ['deviantart.com']),
    ('linktree', 'Linktree', ['linktr.ee']),
    ('kick', 'Kick', ['kick.com']),
    ('artstation', 'ArtStation', ['artstation.com']),
    ('printables', 'Printables', ['printables.com']),
    ('thingiverse', 'Thingiverse', ['thingiverse.com']),
]
TARGET = Path('account.js')
BEGIN, END = '// BEGIN SOCIALS', '// END SOCIALS'
# The downloaded files go into a JS string and an HTML attribute, so only path commands and numbers get through.
PATH_D = re.compile(r'^[MLHVCSQTAZmlhvcsqtaz0-9.,\s+\-eE]+$')
PLAIN = re.compile(r'^[\w .\-]+$')


def icon(folder, slug):
    svg = (folder / 'icons' / f'{slug}.svg').read_text()
    if 'viewBox="0 0 24 24"' not in svg:
        sys.exit(f'{slug}.svg: expected a 24x24 viewBox')
    paths = re.findall(r'<path d="([^"]*)"', svg)
    if len(paths) != 1 or not PATH_D.match(paths[0]):
        sys.exit(f'{slug}.svg: expected one plain <path d="...">')
    return paths[0]


def table(folder):
    version = json.loads((folder / 'package.json').read_text())['version']
    seen = set()
    rows = []
    for slug, name, hosts in SITES:
        for v in [slug, name, *hosts]:
            if not PLAIN.match(v):
                sys.exit(f'{v!r}: letters, digits, dots, dashes and spaces only')
        if seen & set(hosts):
            sys.exit(f'{slug}: host listed twice: {seen & set(hosts)}')
        seen |= set(hosts)
        hs = ','.join(f"'{h}'" for h in hosts)
        rows.append(f"{{id:'{slug}',name:'{name}',hosts:[{hs}],svg:'{icon(folder, slug)}'}},")
    return [f'{BEGIN}: written by tools/social_icons.py from simple-icons {version} (CC0). Rerun it, don\'t edit by hand.',
            'const SOCIALS=[', *rows, '];', END]


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    lines = TARGET.read_text().split('\n')
    starts = [i for i, l in enumerate(lines) if l.startswith(BEGIN)]
    ends = [i for i, l in enumerate(lines) if l == END]
    if len(starts) != 1 or len(ends) != 1 or ends[0] < starts[0]:
        sys.exit(f'{TARGET}: expected one "{BEGIN}" line followed by one "{END}" line')
    new = lines[:starts[0]] + table(Path(sys.argv[1])) + lines[ends[0] + 1:]
    if new == lines:
        print(f'{TARGET}: SOCIALS already up to date ({len(SITES)} sites)')
    else:
        TARGET.write_text('\n'.join(new))
        print(f'{TARGET}: wrote SOCIALS ({len(SITES)} sites)')


main()
