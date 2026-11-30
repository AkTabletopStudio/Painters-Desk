"""Append Turbo Dork's Overdrive expansion (20 paints) to data.js.

Usage: python3 tools/add_turbo_dork_overdrive.py <dir with overdrive-metallics-box-1.png ... overdrive-turboshifts-box-2.png>
Needs Pillow. Each image is Turbo Dork's 1100x1100 box promo: the right-hand column holds five 220px
panels, one per paint in box order, each a bottle on a background of the paint's colour (a vertical
gradient for TurboShifts). Swatches come from the background either side of the bottle, so they are estimates.
Like add_turbo_dork.py, pixels are split into two colour clusters and the larger one is kept, so a shift
paint shows its main colour, not a muddy average of both ends.
Groups: 'Ǩ' Overdrive Metallics, 'ǩ' Overdrive TurboShifts. Code = 'Box N'. Appended at the end of RAW so indices stay.
"""
import os, sys
from PIL import Image

BOXES = [
    ('overdrive-metallics-box-1.png', 'Ǩ', 'Box 1', ['Sunburst', 'Minty Fresh', 'Knight Night', 'New Game Plus', 'Violet Tendencies']),
    ('overdrive-metallics-box-2.png', 'Ǩ', 'Box 2', ['Sandstorm', 'Oxidaze', 'Lead Balloon', 'Gilty Pleasure', 'Krillionaire']),
    ('overdrive-turboshifts-box-1.png', 'ǩ', 'Box 1', ['Viridian Seas', 'Heatwave', 'Selkie', 'Draconic Tonic', 'Jabberwonky']),
    ('overdrive-turboshifts-box-2.png', 'ǩ', 'Box 2', ['Data Stream', 'Firewatch', 'Warm Wishes', 'Rockafire', 'Zero Chill']),
]

def cluster(px):
    a, b = min(px, key=sum), max(px, key=sum)
    for _ in range(12):
        A, B = [], []
        for p in px:
            (A if sum((p[i]-a[i])**2 for i in range(3)) <= sum((p[i]-b[i])**2 for i in range(3)) else B).append(p)
        if A: a = tuple(sum(p[i] for p in A)/len(A) for i in range(3))
        if B: b = tuple(sum(p[i] for p in B)/len(B) for i in range(3))
    return a if len(A) >= len(B) else b

def swatch(im, k):
    y0 = k*220
    px = []
    for x0, x1 in ((884, 930), (1050, 1096)):
        for y in range(y0+12, y0+208, 3):
            for x in range(x0, x1, 3):
                px.append(im.getpixel((x, y))[:3])
    return '#%02x%02x%02x' % tuple(round(v) for v in cluster(px))

def main(d):
    out = {}
    for f, g, code, names in BOXES:
        im = Image.open(os.path.join(d, f)).convert('RGB')
        for k, n in enumerate(names):
            out.setdefault(g, []).append('%s|%s|%s' % (n, code, swatch(im, k)))
    block = ''.join('\n#%s\n%s' % (g, '\n'.join(rows)) for g, rows in out.items())
    s = open('data.js', encoding='utf-8').read()
    i = s.index('`;')
    if '\n#Ǩ\n' in s[:i]:
        sys.exit('already added')
    open('data.js', 'w', encoding='utf-8').write(s[:i] + block + s[i:])
    print(block)

main(sys.argv[1])
