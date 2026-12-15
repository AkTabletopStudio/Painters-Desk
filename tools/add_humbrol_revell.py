#!/usr/bin/env python3
"""Add Humbrol (groups Ȧ Matt, ȧ Gloss, Ȩ Satin, ȩ Metallic) and Revell
(Aqua Color Ȫ/ȫ metallic/Ȭ clear, Email Color ȭ/Ȯ metallic/ȯ clear) to data.js.

Humbrol: official HEX codes from Humbrol's Shade Chart V1.0 (Dec 2022),
names/finishes from its tiles (data/humbrol/list.csv). Varnishes and
Metalcote (no HEX) left out.
Revell: swatch blobs sampled from Revell's Aqua Color and Email Color
charts (data/revell/*.csv via sample.py). Clear varnishes 101/102 left out.
Swatches are estimates.
"""
import csv, sys
D = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/data'
s = open('data.js', encoding='utf-8').read()
if '#Ȧ\n' in s:
    sys.exit('already added')
G = {'Matt': 'Ȧ', 'Gloss': 'ȧ', 'Satin': 'Ȩ', 'Metallic': 'ȩ'}
blocks = {g: [] for g in 'ȦȧȨȩȪȫȬȭȮȯ'}
for r in csv.DictReader(open(f'{D}/humbrol/list.csv', encoding='utf-8')):
    blocks[G[r['finish']]].append(f"{r['name']}|{r['number']}|{r['hex']}")
for fn, (op, met, clr) in (('aqua-color', 'ȪȫȬ'), ('email-color', 'ȭȮȯ')):
    for r in csv.DictReader(open(f'{D}/revell/{fn}.csv', encoding='utf-8')):
        if r['code'][2:] in ('101', '102'):
            continue
        g = met if r['finish'] == 'metallic' else clr if r['finish'] == 'clear' else op
        blocks[g].append(f"{r['name']}|{r['code']}|{r['hex']}")
add = ''.join('#' + g + '\n' + ''.join(l + '\n' for l in rows) for g, rows in blocks.items() if rows)
i = s.index('`;')
s = s[:i] + '\n' + add.rstrip('\n') + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print({g: len(v) for g, v in blocks.items()}, sum(map(len, blocks.values())))
