"""Vallejo The Shifters (77.001-77.018, 17 ml colour-shift airbrush metallics).

Source: the swatch ovals printed on the three set boxes, 77.090 Magic Dust, 77.091 Space Dust
and 77.092 Galaxy Dust (owner's copies in /mnt/project-files/data/shifters/). Names are from
the sets' contents lists. These paints shift colour with the angle, so a swatch is only the
average of the lower half of each oval (below the printed code), not either end of the shift.

Usage: python3 -I tools/add_shifters.py magic.png space.png galaxy.png  (appends to data.js)
Group 'Ą' The Shifters (MET_G).
"""
import sys
from PIL import Image
import numpy as np

BOXES = [
    "001 Violet/Old Copper|006 Gold/Pale Blue|007 Pearl/Violet|011 Old Silver/Violet|012 Silver/Pink|015 Gold Yellow/Burnt Orange",
    "003 Orange/Violet|004 Electric Blue/Intense Violet|005 Green/Blue Violet|013 Bright Gold/Brown|014 Old Gold/Grey Violet|016 Red/Gold",
    "002 Light Violet/Green|008 Green Gold/Cold Blue|009 Turquoise/Violet|010 Emerald Green/Mauve|017 Green/Silver Blue|018 Dark Green/Tin",
]

def sample(img, i):
    a = np.asarray(Image.open(img).convert('RGB')).astype(float)
    cx = 282 + 70 * i
    p = a[600:618, cx - 20:cx + 21].reshape(-1, 3)
    p = p[(p.max(1) < 245) & (p.sum(1) > 60)]  # drop the white code text and the black box
    return '#%02x%02x%02x' % tuple(int(round(v)) for v in np.median(p, 0))

rows = {}
for img, box in zip(sys.argv[1:4], BOXES):
    for i, e in enumerate(box.split('|')):
        code, name = e.split(' ', 1)
        rows[code] = '%s|77.%s|%s' % (name, code, sample(img, i))

block = '#Ą\n' + '\n'.join(rows[k] for k in sorted(rows)) + '\n'
s = open('data.js', encoding='utf-8').read()
assert '\n#Ą\n' not in s, 'already added'
i = s.index('`;')
s = s[:i].rstrip('\n') + '\n' + block.rstrip('\n') + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print(block)
