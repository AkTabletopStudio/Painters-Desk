"""Drop conversion-chart matches from MT in data.js, keeping only the rename links.

Chart ✓ matches were removed from the site (2026-12-21): the nearest swatch was closer than the chart pick in
2,798 of the 3,240 match rows that showed one. MT keeps the links that say a bottle was renamed, not that two
colours look alike: L (old Warpaints name -> Fanatic), w (Warpaints Historical -> Fanatic) and G (Gamemaster -> Fanatic).
Run from the repo root. Safe to run again.
"""
import json

KEEP = {'L', 'w', 'G'}
s = open('data.js', encoding='utf-8').read()
m0 = s.index('const MT=') + 9
m1 = s.index(';', m0)
mt = json.loads(s[m0:m1])
out = {}
for k, links in mt.items():
    kept = [l for l in links if l[1] in KEEP]
    if kept:
        out[k] = kept
print(f'{sum(map(len, mt.values()))} links on {len(mt)} paints -> {sum(map(len, out.values()))} links on {len(out)} paints')
s = s[:m0] + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + s[m1:]
open('data.js', 'w', encoding='utf-8').write(s)
