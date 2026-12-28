"""Add the original Warpaints colours that Warpaints Legacy is missing to the end of data.js RAW (group 'Ŵ').

Usage: python3 -I tools/add_ap_legacy_more.py <miniature-paints@22791a6/Army_Painter.md>

add_ap_legacy.py only took old names from Army Painter's Fanatic conversion chart, and these 11 aren't on it (a scan of
Dungeon Grey WP1418 matched Reaper's Dungeon Grey, 2026-12-28). Names and WP codes are from the Paint Commons and
Arcturus5404/miniature-paints lists (MIT, Rick Fleuren). Swatches are Arcturus's hex, which has no per-paint source:
estimates only, the owner chose them on 2026-12-28 because there is no official chart for discontinued Warpaints.
They have no Fanatic twin, so no 'L' link. Run once; it refuses to add a paint that is already in the group.
"""
import sys

NAMES = ['Castle Grey', 'Crypt Wraith', 'Cultist Robe', 'Dark Stone', 'Dry Rust', 'Dungeon Grey', 'Field Grey',
         'Filthy Cape', 'Glistening Blood', 'Mouldy Clothes', 'Wet Mud']


def main(md):
    arc = {}
    for line in open(md, encoding='utf-8'):
        f = [x.strip() for x in line.split('|')]
        if len(f) > 7 and f[3] == 'Warpaints' and f[2].startswith('WP'):
            arc[f[1]] = (f[2], f[7].split('`')[-2].lower())
    s = open('data.js', encoding='utf-8').read()
    a0, b0 = s.index('const RAW=`') + len('const RAW=`'), s.index('`;')
    raw, g, have = s[a0:b0], None, set()
    for line in raw.split('\n'):
        if line.startswith('#'):
            g = line[1:]
        elif g == 'Ŵ':
            have.add(line.split('|')[0])
    rows = []
    for n in NAMES:
        if n in have:
            sys.exit(n + ' already in Warpaints Legacy')
        c, h = arc[n]
        if len(h) != 7 or h[0] != '#':
            sys.exit(f'{n}: bad hex {h}')
        rows.append(f'{n}|{c}|{h}')
    open('data.js', 'w', encoding='utf-8').write(s[:b0] + '\n#Ŵ\n' + '\n'.join(rows) + s[b0:])
    print(len(rows), 'added:', ', '.join(rows))


if __name__ == '__main__':
    main(*sys.argv[1:])
