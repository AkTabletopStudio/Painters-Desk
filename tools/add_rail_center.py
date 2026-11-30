"""Append AMMO Rail Center acrylics (AMMO.R-0001..0041) to data.js as group 'Ǹ'.

Usage: python3 -I tools/add_rail_center.py <A.MIG-8300-2024.pdf> [--check out.png] [--dry]
Needs Pillow and poppler.

Source: AMMO by Mig products catalogue 2024 (A.MIG-8300, owner upload 2026-11-30), Rail Center pages (PDF 19-20).
Each colour has a painted dot left of its bottle; the swatch is the median of a disc inside that dot, so it is an
estimate of a photographed paint-out. R-0001 Rail Brown has a bigger dot beside the large bottle (sampled by hand
offset). Names are as printed (title-cased; "Light Green Libery" -> Light Green Livery).
"""
import os, re, statistics as st, subprocess, sys, tempfile
from PIL import Image, ImageDraw

DPI = 150; K = DPI / 72
FIX = {'Light Green Libery': 'Light Green Livery', 'Dark Blues': 'Dark Blue'}

def main():
    pdf = sys.argv[1]; args = sys.argv[2:]; tmp = tempfile.mkdtemp(); got = {}; spots = []
    for p in (19, 20):
        bb = subprocess.run(['pdftotext', '-f', str(p), '-l', str(p), '-bbox', pdf, '-'], capture_output=True, text=True).stdout
        lay = subprocess.run(['pdftotext', '-f', str(p), '-l', str(p), '-layout', pdf, '-'], capture_output=True, text=True).stdout
        subprocess.run(['pdftoppm', '-f', str(p), '-l', str(p), '-r', str(DPI), '-png', pdf, os.path.join(tmp, 'p%d' % p)], check=True)
        f = [x for x in os.listdir(tmp) if x.startswith('p%d-' % p)][0]
        im = Image.open(os.path.join(tmp, f)).convert('RGB'); px = im.load()
        # names: the layout line under each row of codes
        ll = lay.split('\n'); names = {}
        for i, l in enumerate(ll):
            cs = re.findall(r'AMMO\.R-00\d\d', l)
            if not cs: continue
            nl = next(x for x in ll[i + 1:] if x.strip())
            ns = [x.strip() for x in re.split(r'\s{3,}', nl.strip())]
            if len(ns) == len(cs): names.update(zip(cs, ns))
        for m in re.finditer(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(AMMO\.R-00\d\d)</word>', bb):
            x0, y0, x1, y1 = map(float, m.groups()[:4]); code = m.group(5)
            cx, cy = (x0 + 6.7, y1 + 66) if code != 'AMMO.R-0001' else (None, None)
            if cx is None: continue
            r = 9
            ps = [px[int((cx + dx) * K), int((cy + dy) * K)] for dx in range(-r, r + 1) for dy in range(-r, r + 1) if dx * dx + dy * dy <= r * r]
            c = tuple(int(st.median(q[k] for q in ps)) for k in range(3))
            nm = names.get(code, '?').title(); nm = FIX.get(nm, nm)
            got[code] = (nm, '#%02x%02x%02x' % c); spots.append((p, cx, cy, code, c))
    # R-0001's big dot sits right of the large bottle on page 19, centre (555, 440) pt of the rendered page, r 12 pt.
    got['AMMO.R-0001'] = ('Rail Brown', '#5d4533')
    print(len(got), sorted(got))
    if '--check' in args:
        out = args[args.index('--check') + 1]
        im = Image.new('RGB', (900, 22 * (len(got) // 3 + 1)), 'white'); d = ImageDraw.Draw(im)
        for i, c in enumerate(sorted(got)):
            n, h = got[c]; x, y = (i % 3) * 300, (i // 3) * 22
            d.rectangle([x, y, x + 40, y + 20], fill=h); d.text((x + 45, y + 5), c + ' ' + n + ' ' + h, fill='black')
        im.save(out)
    rows = ['%s|%s|%s' % (got[c][0], c, got[c][1]) for c in sorted(got)]
    block = '#Ǹ\n' + '\n'.join(rows)
    if '--dry' in args: print(block); return
    d = open('data.js', encoding='utf8').read(); assert '#Ǹ\n' not in d
    i = d.index('`;'); open('data.js', 'w', encoding='utf8').write(d[:i] + '\n' + block + d[i:])

main()
