#!/usr/bin/env python3
"""Add Lifecolor (groups Ȳ Base Colours, ȳ Base Metallics, ȴ Federal
Standard UA series) from the Lifecolor catalogue 2019/2020 colour tables
(data/lifecolor/list.csv: names read off the tables, swatch = median of
each table's colour cell). Clears LC27/LC73/LC77 left out. UA names get
their FS number, since many share a plain name. Swatches are estimates.
"""
import csv, sys
src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/data/lifecolor/list.csv'
s = open('data.js', encoding='utf-8').read()
if '#Ȳ\n' in s:
    sys.exit('already added')
MET = {'LC24', 'LC25', 'LC26', 'LC74', 'LC75', 'LC76', 'LC78'}
B = {'Ȳ': [], 'ȳ': [], 'ȴ': []}
for r in csv.DictReader(open(src, encoding='utf-8')):
    c = r['code']
    if c.startswith('UA'):
        B['ȴ'].append(f"{r['name']} FS {r['fs']}|{c}|{r['hex']}")
    else:
        B['ȳ' if c in MET else 'Ȳ'].append(f"{r['name']}|{c}|{r['hex']}")
add = '\n'.join('#' + g + '\n' + '\n'.join(v) for g, v in B.items())
i = s.index('`;')
s = s[:i] + '\n' + add + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print({g: len(v) for g, v in B.items()})
