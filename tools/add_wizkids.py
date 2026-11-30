"""Vallejo WizKids Premium Paints (80.xxx, 8 ml).

Source: the swatch charts on Vallejo's product pages for the Basic Starter Case (80.260)
and Intermediate Case (80.261), which between them show 78 paints + 2 varnishes
(owner's copies in /mnt/project-files/data/wizkids/). Names from the cases' contents lists.
Swatches are the median of the middle of each brush stroke; washes are drawn as a
gradient, so they use the dense left end. Varnishes 80.510/80.520 are not added.

Usage: python3 -I tools/add_wizkids.py basic.png intermediate.png  (appends to data.js)
Groups: 'Ā' Premium Paints, 'ā' Metallics (MET_G), 'Ă' Inks (ink), 'ă' Washes (wash).
"""
import sys
from PIL import Image
import numpy as np

A = "001 101 034 097 007 003 099 008 013 014 106 141 140 153 040 037 056 042 154 061 033 032 030 146 095 023 021 143 047 048 054 142 051 204 206 203 200 205 207 201".split()
B = "130 055 150 100 041 066 131 132 057 043 059 044 133 060 045 035 031 134 067 136 135 024 102 019 052 049 144 050 053 155 015 085 086 087 088 089 090 092 510 520".split()
NAMES = dict(x.split(' ', 1) for x in """001 Dead White
101 Off-White
034 Bone White
097 Pale Yellow
007 Gold Yellow
003 Pale Flesh
099 Cadmium Skin
008 Orange Fire
013 Squid Pink
014 Warlord Purple
106 Scarlet Blood
141 Heavy Red
140 Heavy Skin Tone
153 Heavy Brown
040 Leather Brown
037 Filthy Brown
056 Glorious Gold
042 Parasite Brown
154 Heavy Sienna
061 Khaki
033 Livery Green
032 Scorpy Green
030 Goblin Green
146 Heavy Green
095 Glacier Blue
023 Electric Blue
021 Magic Blue
143 Heavy Blue
047 Wolf Grey
048 Sombre Grey
054 Gunmetal
142 Heavy Violet
051 Black
204 Flesh Wash
206 Red Wash
203 Umber Wash
200 Sepia Wash
205 Green Wash
207 Blue Wash
201 Black Wash
130 Rotten White
055 Polished Gold
150 Heavy Ochre
100 Rosy Flesh
041 Dwarf Skin
066 Tan
131 Rust
132 Fresh Blood
057 Bright Bronze
043 Beasty Brown
059 Hammered Copper
044 Dark Fleshtone
133 Dried Blood
060 Tinny Tin
045 Charred Brown
035 Dead Flesh
031 Camouflage Green
134 Vomit
067 Cayman Green
136 Dry Rust
135 Verdigris
024 Turquoise
102 Steel Grey
019 Night Blue
052 Silver
049 Stonewall Grey
144 Heavy Blue Grey
050 Cold Grey
053 Chainmail Silver
155 Heavy Charcoal
015 Hexed Lichen
085 Yellow Ink
086 Red Ink
087 Violet Ink
088 Blue Ink
089 Green Ink
090 Black Green Ink
092 Brown Ink""".split('\n'))
MET = {'052', '053', '054', '055', '056', '057', '059', '060'}

def grp(c):
    if c in MET: return 'ā'
    if c.startswith('08') or c in ('090', '092'): return 'Ă'
    if c.startswith('20'): return 'ă'
    return 'Ā'

def main():
    out = {}
    for f, codes in zip(sys.argv[1:3], (A, B)):
        im = np.array(Image.open(f).convert('RGB')).astype(int)
        for i, c in enumerate(codes):
            if c.startswith('5'): continue
            r, col = divmod(i, 10)
            cx, cy = int(69 + 73.6 * col), [336, 405, 474, 543][r]
            x0, x1 = (cx - 25, cx - 10) if c.startswith('20') else (cx - 14, cx + 14)
            m = np.median(im[cy - 6:cy + 6, x0:x1].reshape(-1, 3), 0).astype(int)
            out[c] = '#%02x%02x%02x' % tuple(m)
    lines = []
    for g in 'ĀāĂă':
        lines.append('#' + g)
        for c in sorted(out):
            if grp(c) == g:
                lines.append('%s|80.%s|%s' % (NAMES[c], c, out[c]))
    s = open('data.js', encoding='utf-8').read()
    i = s.index('`;')
    if '|80.001|' in s[:i]:
        sys.exit('already added')
    open('data.js', 'w', encoding='utf-8').write(s[:i] + '\n' + '\n'.join(lines) + s[i:])
    print(len(out), 'paints')

main()
