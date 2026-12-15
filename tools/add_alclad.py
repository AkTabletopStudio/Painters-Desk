#!/usr/bin/env python3
"""Add Alclad II Lacquer metallics sold by AMMO (group ȵ, A.MIG-8203..8218)
from AMMO's metallic products leaflet (data/ammo/alclad/list.csv: swatch =
median of the middle of each painted oval on page 2). Left out: 8200
thinner, 8201 Aluminium + 8202 Duraluminium (bottle only, no oval), 8210/8211
primers, 8212 varnish. Swatches are estimates.
"""
import csv, sys
src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/data/ammo/alclad/list.csv'
s = open('data.js', encoding='utf-8').read()
if '#ȵ\n' in s:
    sys.exit('already added')
rows = [f"{r['name']}|{r['code']}|{r['hex']}" for r in csv.DictReader(open(src, encoding='utf-8'))]
i = s.index('`;')
s = s[:i] + '\n#ȵ\n' + '\n'.join(rows) + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print(len(rows))
