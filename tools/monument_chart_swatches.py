"""Set the 13 Pro Acryl swatches that came from the 2026-11-10 swatch card photos to Monument's own colours.

Usage: python3 -I tools/monument_chart_swatches.py <Swatch-List.png> [--apply]

Source: Monument Hobbies "Our Paint Colors" page (monumenthobbies.com/pages/color-brochure), image Swatch-List.png:
one flat colour circle per paint with its name and code printed on it. Each circle is found on the dark background,
and its colour is the most common colour in a ring between the printed label and the outline (the ring skips the
big S/M/W letters drawn on some circles). 1-Step circles are gradients, so their value is the ring's middle tone.
The circle order below was read off the image by eye. Swatches are estimates.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

# circle index in reading order -> (data.js group, name, code)
PAINTS = {
    9: ('M', 'Purple', '010'), 27: ('M', 'Burnt Orange', '037'), 46: ('M', 'Yellow Green', '065'),
    54: ('M', 'Warm Flesh', '073'), 56: ('M', 'Neutral Grey', '075'), 81: ('M', 'Dark Ivory', 'S07'),
    82: ('M', 'Dark Warm Flesh', 'S08'), 84: ('M', 'Dark Magenta', 'S10'), 88: ('M', 'Petroleum Brown', 'S14'),
    102: ('M', 'Caramel Brown', 'S28'), 112: ('M', 'Orange Oxide', 'S38'), 129: ('M', 'Burnt Umber', 'AMP-018'),
    174: ('1', 'Warm Brown', '510'),
}


def circles(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(int)
    m = ndimage.binary_fill_holes(np.abs(a - a[5, 5]).sum(2) > 40)
    lab, _ = ndimage.label(m)
    out = []
    for sl in ndimage.find_objects(lab):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if not (80 < w < 130 and 80 < h < 130 and abs(w - h) < 12):
            continue
        cy, cx, r = (sl[0].start + sl[0].stop) / 2, (sl[1].start + sl[1].stop) / 2, min(w, h) / 2
        yy, xx = np.mgrid[sl[0], sl[1]]
        d = np.hypot(yy - cy, xx - cx)
        px = a[sl][(d > r * 0.62) & (d < r * 0.88)]
        q = px // 12
        keys, inv, cnt = np.unique(q[:, 0] * 10000 + q[:, 1] * 100 + q[:, 2], return_inverse=True, return_counts=True)
        top = px[inv == cnt.argmax()]
        out.append((round(cy), round(cx), '#%02x%02x%02x' % tuple(int(v) for v in np.median(top, 0))))
    out.sort(key=lambda t: (t[0] // 40, t[1]))
    return out


def main(path, apply=False):
    c = circles(path)
    want = {PAINTS[i]: c[i][2] for i in PAINTS}
    s = open('data.js', encoding='utf-8').read()
    a0, b0 = s.index('`') + 1, s.index('`;')
    lines = s[a0:b0].split('\n')
    g, n = None, 0
    for i, l in enumerate(lines):
        if l.startswith('#'):
            g = l[1:]
            continue
        p = l.split('|')
        k = (g, p[0], p[1]) if len(p) >= 3 else None
        if k in want:
            print('|'.join((g, p[0], p[1], p[2], want[k])))
            if apply and p[2].lower() != want[k]:
                p[2] = want[k]
                lines[i] = '|'.join(p)
                n += 1
    if apply:
        open('data.js', 'w', encoding='utf-8').write(s[:a0] + '\n'.join(lines) + s[b0:])
        print(n, 'Pro Acryl swatches set from Monument\'s swatch list')


if __name__ == '__main__':
    main(sys.argv[1], '--apply' in sys.argv[2:])
