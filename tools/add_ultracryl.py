#!/usr/bin/env python3
"""Add Ultracryl as a new brand from the Ultracryl "Palette" chart
(data/ultracryl/palette.png): groups Ɂ Colours (56), ɂ Fluo (8), Ƀ Metallics (8).
Swatch = median of the middle of each printed circle (whole circle, minus the
white centre dot, for the metallics). Names as printed ("Fluo Chatreuse",
"Platinium"). No codes (the chart shows pigments, not product codes).
Swatches are estimates.
"""
import csv, sys
src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/data/ultracryl/list.csv'
s = open('data.js', encoding='utf-8').read()
if '#Ɂ\n' in s:
    sys.exit('already added')
G = {'pal': 'Ɂ', 'fluo': 'ɂ', 'met': 'Ƀ'}
B = {g: [] for g in G.values()}
for r in csv.DictReader(open(src, encoding='utf-8')):
    B[G[r['group']]].append(f"{r['name']}||{r['hex']}")
add = '\n'.join('#' + g + '\n' + '\n'.join(v) for g, v in B.items())
i = s.index('`;')
s = s[:i] + '\n' + add + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print({g: len(v) for g, v in B.items()})
