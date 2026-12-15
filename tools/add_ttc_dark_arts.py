"""Append Two Thin Coats Dark Arts (36001-36030) to data.js.

Usage: python3 -I tools/add_ttc_dark_arts.py <list.csv>   (run from the repo root)

Dark Arts is Duncan Rhodes' grimdark Two Thin Coats range (Kickstarter 2025, now sold singly and as a 30-paint set
TWC-TRA-35001). Names and SKUs come from the product pages of the official store (sarissa-precision.com).
Swatch = median RGB of the printed colour circle on each bottle label, in the store's own bottle photos
(36xxx_<Name>_Paint_Bottle_IMG.jpg, inks 36xxx_<Name>_IMG.jpg). Printed label colours: estimates.
The CSV (sku,name,kind,hex), the sampler and a check sheet are in the project files, data/ttc/dark-arts/.
Left out: 36023 (the third metallic, Ancient Brass per Tale of Painters): no photo on the store.
Groups: 'Ș' Dark Arts, 'ș' Dark Arts Metallics (MET_G), 'Ț' Dark Arts Inks (ink).
"""
import csv, sys

G = {'acrylic': 'Ș', 'metallic': 'ș', 'ink': 'Ț'}
rows = {g: [] for g in G.values()}
for r in csv.DictReader(open(sys.argv[1], encoding='utf-8')):
    rows[G[r['kind']]].append(f"{r['name']}|{r['sku']}|{r['hex'].lower()}")
s = open('data.js', encoding='utf-8').read()
assert '\n#Ș\n' not in s, 'already added'
i = s.index('`;')
s = s[:i].rstrip('\n') + '\n' + '\n'.join('#' + g + '\n' + '\n'.join(v) for g, v in rows.items()) + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print({g: len(v) for g, v in rows.items()})
