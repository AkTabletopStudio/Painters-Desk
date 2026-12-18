"""Append the Green Stuff World ranges missing from the site to data.js (214 paints, 2026-12-18).

Usage: python3 -I tools/add_gsw_dec2026.py <sampled.csv>   (run from the repo root)

Source list: GSW's 'PAINT LIST COMPLETE DEC 2026 + SPRAYS' xlsx, sent by Green Stuff World. Names and codes (GSW SKUs)
from that list. Swatches from GSW's own product images (cdn.greenstuffworld.com), sampled by tools/sample_gsw_dec2026.py
(mostly the flat colour block printed beside the bottle or the cloud beside a spray can; its docstring lists each mode).
All swatches are estimates of a product photo. CSV and check sheet: project files data/gsw/dec-2026/.
Groups: 'Ʌ' Airbrush Paints, 'Ɇ' Airbrush Fluor, 'ɇ' Flexible Paints, 'Ɉ' Chrome & Metal Color,
'ɉ' Chameleon & Chrome Sprays, 'Ɋ' Primers & Sprays, 'ɋ' Liquid Pigments, 'Ɍ' Pigments (dry, incl. fluor and glow),
'ɍ' Pure Metal Pigments.
Chameleon sprays: 'Chameleon <X>' is the same paint as GSW's Colorshift bottle <X>, so where group '+' has a paint
named <X> its hex is used instead of the sampled one, keeping one colour per paint.
Left out: panel liners, patinas and flexible metallics (no colour block in the photo); Maxx Darth; textures, effects,
mediums, varnishes, cleaners, glues, UV resin, resin dyes, markers, sets; 60/240 ml size duplicates of paints already listed.
"""
import csv, sys

GROUPS = 'ɅɆɇɈɉɊɋɌɍ'
s = open('data.js', encoding='utf-8').read()
assert '\n#Ʌ\n' not in s, 'already added'
i = s.index('`;')
plus, g = {}, None
for line in s[:i].split('\n'):
    if line.startswith('#'):
        g = line[1:]
    elif g == '+':
        n, _, h = line.split('|')[:3]
        plus[n] = h
blk = {g: [] for g in GROUPS}
for r in csv.DictReader(open(sys.argv[1], encoding='utf-8')):
    h = r['hex']
    if r['group'] == 'ɉ' and r['name'].startswith('Chameleon ') and r['name'][10:] in plus:
        h = plus[r['name'][10:]]
        print(f"{r['name']}: {r['hex']} -> {h} (Colorshift)")
    blk[r['group']].append(f"{r['name']}|{r['code']}|{h}")
s = s[:i].rstrip('\n') + '\n' + '\n'.join('#' + g + '\n' + '\n'.join(v) for g, v in blk.items()) + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print({g: len(v) for g, v in blk.items()}, sum(map(len, blk.values())))
