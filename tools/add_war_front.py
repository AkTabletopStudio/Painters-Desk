"""Append Scale75 War Front (SW codes) to data.js as group 'Ƕ'.

Usage: python3 -I tools/add_war_front.py chart-a.png chart-b.png chart-c.png chart-d.png [--dry]
Needs Pillow.

Source: four Scale75 War Front swatch-grid charts (owner upload, 2026-11-30, saved in
/mnt/project-files/data/scale75-war-front/). Each chart is 6 x 4 flat squares with code + name printed under them.
Swatches are the median of each square (inset 20 px), so they are estimates of a digital chart, like other ranges.
Names are as printed, with two chart typos fixed ("Filed Grey 1" -> Field Grey 1, "Flight Vblue" -> Flight Blue).
Codes that appear on more than one chart sampled the same. The collection box back uses older/misaligned names; not used.
SW11 Camo Light Green is not on a chart: added by hand from the owner's bottle render (bottles-sw08-15.png, body median #79822c;
the render reads within ~dE 8 of the chart for SW08/SW10/SW13). SW16 Camo Grey (#7a6c5a) and SW17 Camo Red Brown (#8d5032) likewise from bottles-sw16-23.png (this render reads
darker than the chart for light colours, so treat them as rough). SW60 Ocean Blue (#152238) from bottles-sw56-61.png. All 64 SW codes are now in.
"""
import statistics as st, sys
from PIL import Image

CHARTS = [
    ['SW01 Olivgrün', 'SW02 Rotbraun', 'SW03 Rotbraun Primer', 'SW04 Dunkelgrau', 'SW05 Dunkelbraun', 'SW06 Gelbbraun',
     'SW07 Graugrün', 'SW09 Camo Dark Green', 'SW12 Camo Ochre Brown', 'SW13 Camo Grey Brown', 'SW14 Camo Highlights', 'SW15 Flat Black',
     'SW18 Camo Dark Brown', 'SW19 Camo Golden Brown', 'SW20 Camo Italian Green', 'SW22 Camo Top Lights', 'SW25 Rotbraun 44', 'SW27 Cremeweiss',
     'SW28 Braun', 'SW29 Grau', 'SW30 Green Ochre', 'SW31 Desert Yellow', 'SW32 Sand Yellow', 'SW33 Dark Earth'],
    ['SW34 Pale Earth', 'SW35 Olive Brown', 'SW36 Sahara Sand', 'SW38 Field Grey 1', 'SW40 Titanium Grey', 'SW41 Smoke Grey',
     'SW44 Russian Light Green', 'SW45 Russian Uniform', 'SW46 Panzer Grey', 'SW47 Panzer Yellow', 'SW48 American Olive', 'SW49 Ocean Grey',
     'SW50 US Medium Brown', 'SW51 US Dark Brown', 'SW52 US Green', 'SW53 Red Label', 'SW54 Yellow Code', 'SW55 Flight Blue',
     'SW56 Light Sky', 'SW57 Shadow Blue', 'SW58 White', 'SW59 Orange', 'SW61 Deep Ocean', 'SW63 Winter Grey'],
    ['SW01 Olivgrün', 'SW02 Rotbraun', 'SW08 Camo Medium Brown', 'SW10 Camo Medium Green', 'SW14 Camo Highlights', 'SW15 Flat Black',
     'SW18 Camo Dark Brown', 'SW20 Camo Italian Green', 'SW23 Camo Top Shadows', 'SW28 Braun', 'SW29 Grau', 'SW30 Green Ochre',
     'SW31 Desert Yellow', 'SW32 Sand Yellow', 'SW33 Dark Earth', 'SW37 Leaden Sky', 'SW39 Field Grey 2', 'SW40 Titanium Grey',
     'SW41 Smoke Grey', 'SW42 Slate Grey', 'SW45 Russian Uniform', 'SW50 US Medium Brown', 'SW51 US Dark Brown', 'SW52 US Green'],
    ['SW00 Dunkelgelb', 'SW03 Rotbraun Primer', 'SW04 Dunkelgrau', 'SW06 Gelbbraun', 'SW07 Graugrün', 'SW09 Camo Dark Green',
     'SW12 Camo Ochre Brown', 'SW13 Camo Grey Brown', 'SW21 Camo Yellow Sand', 'SW24 Dunkelgelb 44', 'SW25 Rotbraun 44', 'SW26 Olivgrün 44',
     'SW27 Cremeweiss', 'SW36 Sahara Sand', 'SW37 Leaden Sky', 'SW43 Russian Green', 'SW46 Panzer Grey', 'SW47 Panzer Yellow',
     'SW48 American Olive', 'SW49 Ocean Grey', 'SW57 Shadow Blue', 'SW58 White', 'SW62 Winter Shadow', 'SW63 Winter Grey'],
]

def spans(get, n):
    r, prev, s = [], False, 0
    for i in range(n):
        cur = sum(get(i)) < 700
        if cur and not prev: s = i
        if not cur and prev and i - s > 80: r.append((s, i))
        prev = cur
    return r

def sample(path, names):
    im = Image.open(path).convert('RGB'); px = im.load(); W, H = im.size
    best = None
    for c in range(6):          # use a column whose four squares are all dark enough to detect
        x = int(W * (c + 0.5) / 6)
        rows = spans(lambda y: px[x, y], H)
        if len(rows) == 4: best = rows; break
    rows = best; y = (rows[0][0] + rows[0][1]) // 2
    cols = spans(lambda x: px[x, y], W)
    assert len(rows) == 4 and len(cols) == 6, (path, rows, cols)
    out = {}
    for i, cn in enumerate(names):
        (x0, x1), (y0, y1) = cols[i % 6], rows[i // 6]
        ps = [px[a, b] for a in range(x0 + 20, x1 - 20, 3) for b in range(y0 + 20, y1 - 20, 3)]
        code, name = cn.split(' ', 1)
        out[code] = (name, '#%02x%02x%02x' % tuple(int(st.median(p[k] for p in ps)) for k in range(3)))
    return out

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    got = {}
    for path, names in zip(args, CHARTS):
        got.update(sample(path, names))
    rows = ['%s|%s|%s' % (got[c][0], c, got[c][1]) for c in sorted(got, key=lambda c: int(c[2:]))]
    block = '#Ƕ\n' + '\n'.join(rows)
    print(len(rows), 'paints')
    if '--dry' in sys.argv: print(block); return
    d = open('data.js', encoding='utf8').read()
    assert '#Ƕ\n' not in d
    i = d.index('`;')
    open('data.js', 'w', encoding='utf8').write(d[:i] + '\n' + block + d[i:])

main()
