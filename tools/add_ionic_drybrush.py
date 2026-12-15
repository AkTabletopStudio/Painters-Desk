#!/usr/bin/env python3
"""Add AMMO IONIC Smart Drybrush (group ȶ, IONIC-1395..1421, 27 paints).
Names/codes from migjimenez.com category 777; swatch = median of the middle
of the brush stroke in AMMO's 800x800 product photos (measured in the
browser, data/ammo/ionic-drybrush/list.csv). Metallics are typed by name.
Swatches are estimates.
"""
import csv, sys
src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/data/ammo/ionic-drybrush/list.csv'
s = open('data.js', encoding='utf-8').read()
if '#ȶ\n' in s:
    sys.exit('already added')
rows = [f"{r['name']}|{r['code']}|{r['hex']}" for r in csv.DictReader(open(src, encoding='utf-8'))]
i = s.index('`;')
s = s[:i] + '\n#ȶ\n' + '\n'.join(rows) + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print(len(rows))
