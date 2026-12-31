"""Cross-check site swatches against Stahly's hand-painted swatch guide (Tale of Painters, Patreon, V3.0, 2026).

Usage: python3 -I tools/stahly_crosscheck.py <stahly-guide.pdf> [report.csv]

The guide is a paid document the owner bought; it is not in the repo and its colours are never written to data.js
(owner 2026-12-31: use it to find swatches that may be off, not as a swatch source). Pages 4-31 are colour families
(Yellow ... Coloured Metallics). Each page is a grid of painted plasticard tiles; a row holds paints from 11 lines that
look alike (AK 3rd Gen, Pro Acryl + AMP, TTC + Dark Arts, Vallejo Game/Model/Metal Color, Citadel Base+Layer,
Warpaints Fanatic + John Blanche + Historical). Labels come from pdftotext -bbox; the tile centre sits 185 pt above
the label centre; the sample is the median of the middle 120 x 120 pt (clear of the opacity icon).
Each matched paint gets dE2000 to the site swatch, and a residual after removing that brand's median lightness
offset (each line's source on the site is lighter or darker as a whole). Flag = residual > 12, or hue off by more
than 25 degrees where both colours have chroma > 15. Metallic pages (28-31) are reported, never flagged.
A flag is a lead, not a fix: fix only from a maker source (chart, dossier, catalogue). Swatches are estimates.
"""
import csv, difflib, html, io, math, re, statistics as st, subprocess, sys
import numpy as np
from PIL import Image

PRE = {'AK': 'egjmvoyŤ', 'PA': 'MX1', 'AMP': 'M', 'TTC': 'HNOJq', 'DA': 'Șș', 'VGC': 'Vu', 'VMetC': 'ƈ', 'VMet': 'ƈ',
       'VMC': 'Z', 'GW': 'bl', 'WPF': 'A', 'WPH': 'Ħ', 'JB': 'C'}
BRAND = {'AK': 'egjmvoyŤKŹ', 'PA': 'MXWFT1E', 'AMP': 'MXWFT1E', 'TTC': 'HNOJqzrȘș', 'DA': 'Șș', 'VGC': 'Vuifxw',
         'VMetC': 'ƈYLZ', 'VMet': 'ƈYLZ', 'VMC': 'ZYL', 'GW': 'blsdtcp', 'WPF': 'ACĦŴS', 'WPH': 'ĦAŴ', 'JB': 'CA'}
LABEL = r'(WPF JB|VMetC|VMet|AMP|TTC|VGC|VMC|WPF|WPH|PA|DA|GW|AK|JB)\b'
METAL_PAGES = {28, 29, 30, 31}
DPI = 36


def lab(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
    x, y, z = np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]]) @ c / [.95047, 1, 1.08883]
    f = lambda t: t ** (1 / 3) if t > .008856 else 7.787 * t + 16 / 116
    return np.array([116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))])


def de2000(l1, l2):
    (L1, a1, b1), (L2, a2, b2) = l1, l2
    Cb = (math.hypot(a1, b1) + math.hypot(a2, b2)) / 2
    G = .5 * (1 - math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)))
    a1, a2 = a1 * (1 + G), a2 * (1 + G)
    C1, C2 = math.hypot(a1, b1), math.hypot(a2, b2)
    h1, h2 = math.degrees(math.atan2(b1, a1)) % 360, math.degrees(math.atan2(b2, a2)) % 360
    dh = 0 if C1 * C2 == 0 else (h2 - h1 + 180) % 360 - 180
    dH = 2 * math.sqrt(C1 * C2) * math.sin(math.radians(dh / 2))
    Lb, Cp = (L1 + L2) / 2, (C1 + C2) / 2
    hb = (h1 + h2) / 2 if abs(h1 - h2) <= 180 or C1 * C2 == 0 else (h1 + h2 + 360) / 2 if h1 + h2 < 360 else (h1 + h2 - 360) / 2
    T = 1 - .17 * math.cos(math.radians(hb - 30)) + .24 * math.cos(math.radians(2 * hb)) + .32 * math.cos(math.radians(3 * hb + 6)) - .2 * math.cos(math.radians(4 * hb - 63))
    SL, SC, SH = 1 + .015 * (Lb - 50) ** 2 / math.sqrt(20 + (Lb - 50) ** 2), 1 + .045 * Cp, 1 + .015 * Cp * T
    RT = -2 * math.sqrt(Cp ** 7 / (Cp ** 7 + 25 ** 7)) * math.sin(math.radians(60 * math.exp(-((hb - 275) / 25) ** 2)))
    return math.sqrt(((L2 - L1) / SL) ** 2 + ((C2 - C1) / SC) ** 2 + (dH / SH) ** 2 + RT * (C2 - C1) / SC * dH / SH)


def tiles(pdf):
    for page in range(4, 32):
        bbox = subprocess.run(['pdftotext', '-f', str(page), '-l', str(page), '-bbox-layout', pdf, '-'], capture_output=True, text=True).stdout
        labels = []
        for m in sorted(re.finditer(r'<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</line>', bbox, re.S),
                        key=lambda m: (float(m.group(2)), float(m.group(1)))):
            x0, y0, x1, y1 = map(float, m.groups()[:4])
            t = html.unescape(' '.join(re.findall(r'>([^<]*)</word>', m.group(5)))).strip()
            if y0 > 2550: continue
            if re.match(LABEL, t): labels.append([(x0 + x1) / 2, y0, y1, t]); continue
            up = [b for b in labels if abs(b[0] - (x0 + x1) / 2) < 60 and 0 < y0 - b[1] < 80]
            if up: up[-1][3] = (up[-1][3][:-1] if up[-1][3].endswith('-') else up[-1][3] + ' ') + t; up[-1][2] = y1
        png = subprocess.run(['pdftoppm', '-f', str(page), '-l', str(page), '-r', str(DPI), '-png', pdf], capture_output=True).stdout
        im = np.asarray(Image.open(io.BytesIO(png)).convert('RGB')).astype(float)
        s = DPI / 72
        for cx, y0, y1, t in labels:
            cy = (y0 + y1) / 2 - 185
            med = np.median(im[int((cy - 60) * s):int((cy + 60) * s), int((cx - 60) * s):int((cx + 60) * s)].reshape(-1, 3), 0)
            for one in re.split(r'\s(?=(?:WPF|VGC|GW|TTC|AK|VMC|PA|DA) [A-Z])(?<!/)', re.sub(r'\s+', ' ', t)):
                yield page, one, '#%02x%02x%02x' % tuple(int(round(v)) for v in med)


def site_paints():
    raw = open('data.js').read().split('const RAW=`')[1].split('`')[0]
    out, g = [], None
    for line in raw.split('\n'):
        if line.startswith('#') and len(line) == 2: g = line[1]; continue
        p = line.split('|')
        if len(p) >= 3 and re.match(r'#[0-9a-fA-F]{6}', p[2]): out.append((g, p[0], p[1], p[2][:7].lower()))
    return out


def key(s):
    s = s.lower().replace('‘', "'").replace('’', "'").replace('colour', 'color').replace('grey', 'gray').replace('ochre', 'ocher')
    return re.sub(r'[^a-z0-9]', '', s)


def match(paints, pre, nm):
    nm = nm[6:] if nm.startswith('/ WPH ') else nm
    alts = [nm, re.sub(r'\s*\(.*\)$', '', nm), *nm.split(' / '), nm.replace('Medium ', 'Mid ').replace('Alum.', 'Aluminium').replace('Matte', 'Matt'), nm.replace('-', ' ')]
    for groups in (PRE[pre], BRAND[pre]):
        hit = [p for a in alts for p in paints if p[0] in groups and key(p[1]) == key(a)]
        if hit: return hit[0]
    names = {key(p[1]): p for p in paints if p[0] in BRAND[pre]}
    close = difflib.get_close_matches(key(nm), list(names), n=1, cutoff=.88)
    return names[close[0]] if close and not (pre == 'AK' and 'Sea' in nm) else None


def main(pdf, out_csv=None):
    paints, rows, seen, missing = site_paints(), [], set(), []
    for page, label, hexs in tiles(pdf):
        m = re.match(LABEL + r'\s+(.*)', label)
        pre = 'JB' if m.group(1) == 'WPF JB' else m.group(1)
        p = match(paints, pre, m.group(2))
        if not p: missing.append(label); continue
        if p in seen: continue
        seen.add(p)
        ls, lp = lab(hexs), lab(p[3])
        rows.append(dict(page=page, label=label, pre=pre, group=p[0], name=p[1], code=p[2], site=p[3], guide=hexs, metal=page in METAL_PAGES,
                         dE=round(de2000(ls, lp), 1), dL=round(lp[0] - ls[0], 1), cs=math.hypot(*ls[1:]), cp=math.hypot(*lp[1:]),
                         dh=(math.degrees(math.atan2(lp[2], lp[1]) - math.atan2(ls[2], ls[1])) + 180) % 360 - 180, ls=ls, lp=lp))
    bias = {b: st.median([r['dL'] for r in rows if r['pre'] == b and not r['metal']] or [0]) for b in {r['pre'] for r in rows}}
    for r in rows:
        lp = r['lp'].copy(); lp[0] -= bias[r['pre']]
        r['resid'] = round(de2000(r['ls'], lp), 1)
        hue = abs(r['dh']) > 25 and min(r['cs'], r['cp']) > 15
        r['flag'] = '' if r['metal'] else ' '.join(f for f, on in (('hue', hue), ('far', r['resid'] > 12)) if on)
    rows.sort(key=lambda r: -r['resid'])
    print(f'{len(rows)} site paints matched, {len(missing)} guide labels with no site paint: {missing}')
    for b in sorted(bias):
        rs = [r['dE'] for r in rows if r['pre'] == b and not r['metal']]
        if rs: print(f'{b:5} n={len(rs):3} median dE {st.median(rs):4.1f}  site lighter by {bias[b]:+5.1f} L  flagged {sum(1 for r in rows if r["pre"] == b and r["flag"])}')
    for r in rows:
        if r['flag']: print(f"{r['flag']:8} resid {r['resid']:5} dE {r['dE']:5} dL {r['dL']:+6} {r['label']:30} {r['group']} {r['code']:9} site {r['site']}")
    if out_csv:
        keys = ['flag', 'resid', 'dE', 'dL', 'pre', 'label', 'group', 'name', 'code', 'site', 'guide', 'metal', 'page']
        with open(out_csv, 'w', newline='') as f:
            w = csv.DictWriter(f, keys, extrasaction='ignore'); w.writeheader(); w.writerows(rows)


if __name__ == '__main__':
    main(*sys.argv[1:])
