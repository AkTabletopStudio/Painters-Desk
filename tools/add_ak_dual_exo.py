"""Append AK Interactive Dual Exo (AK1501-AK1542, 42 paints) to data.js as group 'Ǫ'.

Usage: python3 tools/add_ak_dual_exo.py "<DUAL EXO DOSIER.pdf>"
Needs poppler (pdftoppm, pdftotext) and Pillow. The dossier (AK, 2022) has one table per two-paint set
(pages 10-13) with Ref, Desc. and a filled Color cell; the swatch is the median of that cell at 144 dpi,
so swatches are AK's printed estimates. Code = AK15xx. Appended at the end of RAW so indices stay.
"""
import re, subprocess, sys, tempfile, os
from PIL import Image

def main(pdf):
    t = tempfile.mkdtemp()
    subprocess.run(['pdftoppm', '-f', '10', '-l', '13', '-r', '144', '-png', pdf, os.path.join(t, 'h')], check=True)
    subprocess.run(['pdftotext', '-f', '10', '-l', '13', '-bbox', pdf, os.path.join(t, 'bb.html')], check=True)
    h = open(os.path.join(t, 'bb.html'), encoding='utf-8').read()
    out = {}
    for pi, pg in enumerate(h.split('<page ')[1:]):
        im = Image.open(os.path.join(t, 'h-%d.png' % (10 + pi))).convert('RGB')
        words = [(float(a), float(b), float(c), float(d), w) for a, b, c, d, w in
                 re.findall(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<', pg)]
        heads = [w for w in words if w[4] == 'Color']
        for x0, y0, x1, y1, w in words:
            m = re.fullmatch(r'AK15(\d\d)', w)
            if not m or int(m.group(1)) > 42:
                continue
            hs = [hd for hd in heads if hd[1] < y0 and y0 - hd[1] < 40]
            if not hs:
                continue
            hd = max(hs, key=lambda q: q[1])
            cx, cy = (hd[0] + hd[2]) / 2, (y0 + y1) / 2
            px = [im.getpixel((int((cx + dx) * 2), int((cy + dy) * 2))) for dx in range(-8, 9, 2) for dy in (-1, 0, 1)]
            c = tuple(sorted(p[i] for p in px)[len(px) // 2] for i in range(3))
            name = ' '.join(q[4] for q in words if abs((q[1] + q[3]) / 2 - cy) < 2 and x1 < q[0] < hd[0] - 5).replace('’', "'")
            out[w] = '%s|%s|#%02x%02x%02x' % ((name, w) + c)
    assert len(out) == 42, len(out)
    block = '\n#Ǫ\n' + '\n'.join(out[k] for k in sorted(out))
    s = open('data.js', encoding='utf-8').read()
    i = s.index('`;')
    if '\n#Ǫ\n' in s[:i]:
        sys.exit('already added')
    open('data.js', 'w', encoding='utf-8').write(s[:i] + block + s[i:])
    print(block)

main(sys.argv[1])
