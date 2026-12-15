#!/usr/bin/env python3
"""Add Darkstar Molten Metals as a new brand: groups ȹ Molten Metals (27),
Ⱥ Gemstones (8), Ȼ Washes (4). Names and swatches from Darkstar's own colour
chart page (darkstarmini.co.uk/colour-charts): swatch = median of the flat
colour (most common shade) of each 300x300 tile, leaving out the drawn shine
and the label. No codes (Darkstar's site shows none). Swatches are estimates.
"""
import csv, sys
src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/data/darkstar/list.csv'
s = open('data.js', encoding='utf-8').read()
if '#ȹ\n' in s:
    sys.exit('already added')
G = {'Molten_Metals': 'ȹ', 'Gemstone': 'Ⱥ', 'Washes': 'Ȼ'}
B = {g: [] for g in G.values()}
for r in csv.DictReader(open(src, encoding='utf-8')):
    B[G[r['group']]].append(f"{r['name']}||{r['hex']}")
add = '\n'.join('#' + g + '\n' + '\n'.join(v) for g, v in B.items())
i = s.index('`;')
s = s[:i] + '\n' + add + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print({g: len(v) for g, v in B.items()})
