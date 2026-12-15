#!/usr/bin/env python3
"""Add Mini Colour as a new brand: group Ʉ, 60 paints 004-063, names and
codes as printed on the bottle labels in Mini Colour's product photos
(data/minicolour/bottles-01..10.png). Swatch = median of a 41x5 px patch of
the bottle body just below the label. 001 Tar, 002 Soot, 003 Dove (black, black, white) from a shop listing
(data/minicolour/001-003-retailer.png): plain black and white blocks.
"Capuccino" is spelled as on the label. Swatches are estimates.
"""
import sys
src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/data/minicolour/list.psv'
s = open('data.js', encoding='utf-8').read()
if '#Ʉ\n' in s:
    sys.exit('already added')
rows = [l.split('|') for l in open(src, encoding='utf-8').read().split('\n') if l.strip()]
add = '#Ʉ\n' + '\n'.join(f'{n}|{c}|{h}' for c, n, h in rows)
i = s.index('`;')
s = s[:i] + '\n' + add + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print(len(rows))
