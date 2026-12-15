"""Append Tamiya LP lacquers and Green Stuff World Dry Brush paints to data.js.

Usage: python3 -I tools/add_lp_gsw_drybrush.py <tamiya-lp.csv> <gsw-dry-brush.csv>   (run from the repo root)

Tamiya LP (2026-12-15): names from Tamiya's product pages (tamiya.com/english/products/82101-82185, LP-1 to LP-85).
Swatch = median of the middle of Tamiya's own lid-colour chip image (82xxx_1.jpg). Left out: LP-9 Clear,
LP-10 thinner, LP-22 Flat Base, LP-23 Flat Clear, LP-24 Semi-Gloss Clear, LP-49 Pearl Clear.
Groups 'ȟ' LP Lacquer, 'Ƞ' LP Lacquer Metallic (incl. mica), 'ȡ' LP Lacquer Clear (clear colours and Smoke).
Green Stuff World Dry Brush (codes 4088-4107): names and swatches from GSW's own product images (cdn.greenstuffworld.com),
swatch = median of the flat colour block printed beside the bottle. Groups 'Ȣ' Dry Brush, 'ȣ' Dry Brush Metallic.
CSVs, samplers and check sheets: project files data/tamiya/lp/ and data/gsw/dry-brush/. All swatches are estimates.
"""
import csv, sys

blk = {g: [] for g in 'ȟȠȡȢȣ'}
for r in csv.DictReader(open(sys.argv[1], encoding='utf-8')):
    blk[{'metallic': 'Ƞ', 'clear': 'ȡ'}.get(r['kind'], 'ȟ')].append(f"{r['name']}|{r['code']}|{r['hex']}")
for r in csv.DictReader(open(sys.argv[2], encoding='utf-8')):
    blk['ȣ' if r['kind'] == 'metallic' else 'Ȣ'].append(f"{r['name']}|{r['code']}|{r['hex']}")
s = open('data.js', encoding='utf-8').read()
assert '\n#ȟ\n' not in s, 'already added'
i = s.index('`;')
s = s[:i].rstrip('\n') + '\n' + '\n'.join('#' + g + '\n' + '\n'.join(v) for g, v in blk.items()) + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print({g: len(v) for g, v in blk.items()})
