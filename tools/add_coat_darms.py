#!/usr/bin/env python3
"""Add Coat d'Arms (Black Hat Miniatures) as a new brand from the official
range poster (data/coat-darms/CDAPoster.pdf): groups ȼ Military, Ƚ Fantasy,
Ⱦ Metallics, ȿ Washes (Ink Wash + Super Wash), ɀ WWII. Swatch = median of the
middle of each printed swatch (whole swatch for the gradient metallics).
Left out: 139/140 varnishes, 141 Grey Primer. 155 Angel Green (printed black on the
poster) comes from the swatch image on the Coat d'Arms website instead.
The poster itself says colours are approximations; swatches are estimates.
"""
import csv, sys
src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/data/coat-darms/list.csv'
s = open('data.js', encoding='utf-8').read()
if '#ȼ\n' in s:
    sys.exit('already added')
G = {'mil': 'ȼ', 'fan': 'Ƚ', 'met': 'Ⱦ', 'wash': 'ȿ', 'wwii': 'ɀ'}
B = {g: [] for g in G.values()}
rows = sorted(csv.DictReader(open(src, encoding='utf-8')), key=lambda r: int(r['code']))
for r in rows:
    B[G[r['range']]].append(f"{r['name']}|{r['code']}|{r['hex']}")
add = '\n'.join('#' + g + '\n' + '\n'.join(v) for g, v in B.items())
i = s.index('`;')
s = s[:i] + '\n' + add + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print({g: len(v) for g, v in B.items()})
