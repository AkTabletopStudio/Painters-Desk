#!/usr/bin/env python3
"""Add AK True Metal wax metallics (group ȸ, AK450-AK461, 12 paints).
Swatch = median of a fixed box in the upper-middle of the painted spoon in
AK's product photos (ak-interactive.com True Metal x12 page; check sheet
data/ak/true-metal/sample-check.png). Swatches are estimates.
"""
import csv, sys
src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/data/ak/true-metal/list.csv'
s = open('data.js', encoding='utf-8').read()
if '#ȸ\n' in s:
    sys.exit('already added')
rows = [f"{r['name']}|{r['code']}|{r['hex']}" for r in csv.DictReader(open(src, encoding='utf-8'))]
i = s.index('`;')
s = s[:i] + '\n#ȸ\n' + '\n'.join(rows) + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print(len(rows))
