#!/usr/bin/env python3
"""Add Hataka Hobby (groups Ȱ colours, ȱ metallics) from Hataka's 2019
colour chart (data/hataka/list.csv, sampled by data/hataka/sample.py from
the chart's colour chips). Codes as the chart prints them: HTK-_nnn, where
the _ stands for the line letter. Swatches are estimates.
"""
import csv, sys
src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/data/hataka/list.csv'
s = open('data.js', encoding='utf-8').read()
if '#Ȱ\n' in s:
    sys.exit('already added')
op, met = [], []
for r in csv.DictReader(open(src, encoding='utf-8')):
    n = r['name'].replace('„', '"').replace('”', '"').replace('’', "'").strip()
    if '(Met)' in n:
        met.append(f"{n.replace('(Met)', '').strip()}|{r['code']}|{r['hex']}")
    else:
        op.append(f"{n}|{r['code']}|{r['hex']}")
add = '#Ȱ\n' + '\n'.join(op) + '\n#ȱ\n' + '\n'.join(met)
i = s.index('`;')
s = s[:i] + '\n' + add + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print(len(op), 'colours +', len(met), 'metallics')
