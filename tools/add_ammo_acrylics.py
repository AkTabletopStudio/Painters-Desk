"""Append AMMO by Mig classic acrylics (A.MIG-0001.. and the A.MIG-09xx modulation colours) to data.js as group 'Ƿ'.

Usage: python3 -I tools/add_ammo_acrylics.py <A.MIG-8300-2024.pdf> [--check out.png] [--dry]
Needs Pillow and poppler (pdftoppm, pdftotext).

Source: AMMO by Mig products catalogue 2024 (A.MIG-8300, owner upload 2026-11-30), "Acrylic colors" conversion chart,
PDF pages 97-101. Each row has a colour-filled RAL/RLM/FS cell; the swatch is the median of that cell left and right of
the centred RAL text, so it is an estimate of a printed chart. Names are as printed (title-cased).
Rows whose cell sample is not flat (spread > 120: long cell text overlaps the sample area) are kept and listed
for a visual check (checked 2026-11-30: medians match the fills);
metallic cells are gradients, so their median is kept. Varnishes and Crystal Glass (0089-0091, 0094) are left out.
"""
import re, statistics as st, subprocess, sys, tempfile, os
from PIL import Image, ImageDraw

DPI = 150; K = DPI / 72
PAGES = range(97, 102)

def title(s):
    s = s.title()
    for a, b in [("’44", "'44"), ('Ss', 'SS'), ('Rlm', 'RLM'), ('Ral', 'RAL'), ('Us ', 'US '), ('Usaf', 'USAF'), ('Ijn', 'IJN'),
                 ('Opt.', 'Opt.'), ('Dg I', 'DG I'), ('Amt', 'AMT'), ('Raf', 'RAF'), ('Fs', 'FS'), ('Idf', 'IDF'), ('Nato', 'NATO'),
                 ('Ww', 'WW'), ('Bs ', 'BS '), ('Iii', 'III'), ('Ii', 'II'), ('Usmc', 'USMC'), ('Ussr', 'USSR'), ('Uk', 'UK')]:
        s = re.sub(r'\b' + re.escape(a), b, s)
    s = s.replace('’', "'").replace("'S ", "'s ")
    return FIX.get(s, s)

# Names printed only as the bracketed part next to their SCC/BS code; the code goes in front.
FIX = {'(British Brown 1941-42)': 'SCC 1A (British Brown 1941-42)', '(British 1941-42 Service Drab)': 'SCC 2 (British 1941-42 Service Drab)',
       '(British 1944-45 Olive Drab)': 'SCC 15 (British 1944-45 Olive Drab)', '(BS 638)': 'BS 638', '(BS 641)': 'BS 641', '(BS 626)': 'BS 626',
       'Apc Interior Light Green': 'APC Interior Light Green', 'Protective Mc 1200': 'Protective MC 1200'}
# Varnishes and the clear coat are not colours.
DROP = {'A.MIG-0089', 'A.MIG-0090', 'A.MIG-0091', 'A.MIG-0094'}

def main():
    pdf = sys.argv[1]; args = sys.argv[2:]
    tmp = tempfile.mkdtemp()
    rows = []; skipped = []
    checks = []
    for p in PAGES:
        bb = subprocess.run(['pdftotext', '-f', str(p), '-l', str(p), '-bbox', pdf, '-'], capture_output=True, text=True).stdout
        lay = subprocess.run(['pdftotext', '-f', str(p), '-l', str(p), '-layout', pdf, '-'], capture_output=True, text=True).stdout
        names = {}
        for l in lay.split('\n'):
            m = re.match(r'\s*(A\.MIG-\d{4})\s+(.+?)(\s{2,}|$)', l)
            if m: names[m.group(1)] = m.group(2).strip()
        subprocess.run(['pdftoppm', '-f', str(p), '-l', str(p), '-r', str(DPI), '-png', pdf, os.path.join(tmp, 'p')], check=True)
        img = [f for f in os.listdir(tmp) if f.startswith('p-') and f.endswith('%03d.png' % p)][0]
        im = Image.open(os.path.join(tmp, img)).convert('RGB'); px = im.load()
        for m in re.finditer(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(A\.MIG-\d{4})</word>', bb):
            x0, y0, x1, y1 = map(float, m.groups()[:4]); code = m.group(5)
            if x0 > 90 or code in DROP: continue
            yc = (y0 + y1) / 2
            ps = [px[int(x * K), int(y * K)] for x in [226, 228, 230, 232, 234, 236, 294, 296, 298, 300, 302, 304, 306] for y in [yc - 3, yc - 1.5, yc, yc + 1.5, yc + 3]]
            c = tuple(int(st.median(q[k] for q in ps)) for k in range(3))
            spread = max(max(q[k] for q in ps) - min(q[k] for q in ps) for k in range(3))
            nm = title(names.get(code, '?'))
            hexv = '#%02x%02x%02x' % c
            if spread > 120:
                skipped.append((code, nm, hexv, spread))   # long cell text over the sample: median still holds, listed for a look
            rows.append((code, nm, hexv)); checks.append((code, nm, c))
    rows.sort(key=lambda r: int(r[0][6:]))
    print(len(rows), 'paints;', len(skipped), 'with long cell text:', skipped)
    if '--check' in args:
        out = args[args.index('--check') + 1]
        W = 4; im = Image.new('RGB', (W * 300, (len(checks) // W + 1) * 22), 'white'); d = ImageDraw.Draw(im)
        for i, (c, n, rgb) in enumerate(checks):
            x, y = (i % W) * 300, (i // W) * 22; d.rectangle([x, y, x + 40, y + 20], fill=rgb); d.text((x + 45, y + 5), c + ' ' + n, fill='black')
        im.save(out)
    block = '#Ƿ\n' + '\n'.join('%s|%s|%s' % (n, c, h) for c, n, h in rows)
    if '--dry' in args: print(block); return
    d = open('data.js', encoding='utf8').read()
    assert '#Ƿ\n' not in d
    i = d.index('`;')
    open('data.js', 'w', encoding='utf8').write(d[:i] + '\n' + block + d[i:])

main()
