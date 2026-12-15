#!/usr/bin/env python3
"""Add AK Xtreme Metal (group ȷ, 22 lacquer metallics AK472-AK488, AK669-674)
from AK's Xtreme Metal / Alclad equivalence sheet (data/ak/xtreme-metal/:
swatch = median of the middle of each rendered colour ball). AK471 Black Base
(primer) left out. Swatches are estimates.
"""
import csv, sys
src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/data/ak/xtreme-metal/list.csv'
s = open('data.js', encoding='utf-8').read()
if '#ȷ\n' in s:
    sys.exit('already added')
rows = [f"{r['name']}|{r['code']}|{r['hex']}" for r in csv.DictReader(open(src, encoding='utf-8'))]
i = s.index('`;')
s = s[:i] + '\n#ȷ\n' + '\n'.join(rows) + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print(len(rows))
