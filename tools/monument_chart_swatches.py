"""Check Pro Acryl swatches against Monument's own swatch list, and set them from it.

Usage: python3 -I tools/monument_chart_swatches.py <Swatch-List.png> [--apply]

Source: Monument Hobbies "Our Paint Colors" page (monumenthobbies.com/pages/color-brochure), image Swatch-List.png:
one flat colour circle per paint with its name and code printed on it. Each circle is found on the dark background,
and its colour is the most common colour in a ring between the printed label and the outline (the ring skips the
big S/M letters drawn on some circles). The code order below was read off the image by eye; the site names on
matching codes agree with the printed names. Swatches are estimates.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

PA_GROUPS = set('MWFTX1EPGB')
# Code printed on each circle, in reading order (read off the image by eye). Metallics (025-033) are listed so the
# order holds but never applied; circles after the 1-Step section (primers, washes, textures, pigments) are skipped.
CODES = (['%03d' % n for n in list(range(1, 25)) + [34, 35, 36] + list(range(37, 46)) + list(range(54, 64))
          + list(range(65, 76))]
         + ['%03d' % n for n in range(25, 34)]
         + ['%03d' % n for n in range(46, 54)] + ['064']
         + ['S%02d' % n for n in list(range(1, 43)) + [49]]
         + ['AMP-%03d' % n for n in (2, 4, 5, 6, 7, 8, 9, 11, 12, 13, 17, 18, 20, 21, 22, 10, 23, 24)]
         + ['F%02d' % n for n in range(1, 7)]
         + ['E%03d' % n for n in range(1, 23)]
         + [str(n) for n in (507, 506, 505, 504, 503, 502, 501, 500, 508)] + [str(n) for n in range(509, 536)])
# Applied only to flat circles: Standard/Signature/AMP (M), Fluorescents (F) and Expert (E). Washes (W) and
# Transparents (T) carry a big letter that hides the colour, and 1-Step (1) circles are gradients: report only.
APPLY_GROUPS = set('MFE')
METALLIC = {'%03d' % n for n in range(25, 34)} | {'S24', 'S42', 'AMP-010'}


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


def lab(h):
    rgb = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    xyz = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    f = [t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116 for t in xyz]
    return 116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])


def de(a, b):
    return round(sum((x - y) ** 2 for x, y in zip(lab(a), lab(b))) ** 0.5, 1)


def main(path, apply=False):
    c = circles(path)
    chart = {code: c[i][2] for i, code in enumerate(CODES)}
    s = open('data.js', encoding='utf-8').read()
    a0, b0 = s.index('`') + 1, s.index('`;')
    lines = s[a0:b0].split('\n')
    g, n, seen = None, 0, set()
    print('group|name|code|site|Monument|dE')
    for i, l in enumerate(lines):
        if l.startswith('#'):
            g = l[1:]
            continue
        p = l.split('|')
        if g not in PA_GROUPS or len(p) < 3 or p[1] not in chart:
            continue
        seen.add(p[1])
        d = de(p[2].lower(), chart[p[1]])
        print('|'.join((g, p[0], p[1], p[2].lower(), chart[p[1]], str(d))) + ('' if g in APPLY_GROUPS and p[1] not in METALLIC else ' (report only)'))
        if apply and g in APPLY_GROUPS and p[1] not in METALLIC and p[2].lower() != chart[p[1]]:
            p[2] = chart[p[1]]
            lines[i] = '|'.join(p)
            n += 1
    print('not on the site:', ' '.join(k for k in CODES if k not in seen))
    if apply:
        open('data.js', 'w', encoding='utf-8').write(s[:a0] + '\n'.join(lines) + s[b0:])
        print(n, 'Pro Acryl swatches set from Monument\'s swatch list')


if __name__ == '__main__':
    main(sys.argv[1], '--apply' in sys.argv[2:])
