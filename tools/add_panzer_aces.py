#!/usr/bin/env python3
"""Add Vallejo Panzer Aces 70.301-70.348 as group 'Ȥ'.

Colours: median of each chip in Vallejo's Panzer Aces chart image
(/mnt/project-files/data/vallejo/panzer-aces/, sample.py -> list.csv).
Names: Panzer Aces range listing (names.txt). Swatches are estimates.
"""
import csv, sys
src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/data/vallejo/panzer-aces/list.csv'
rows = list(csv.DictReader(open(src, encoding='utf-8')))
s = open('data.js', encoding='utf-8').read()
if '#Ȥ\n' in s:
    sys.exit('Panzer Aces already added')
block = '#Ȥ\n' + ''.join(f"{r['name']}|{r['code']}|{r['hex']}\n" for r in rows)
i = s.index('`;')
s = s[:i] + '\n' + block.rstrip('\n') + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print(len(rows), 'Panzer Aces paints added')
