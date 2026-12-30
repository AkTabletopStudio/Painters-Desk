"""Add AK Interactive 3rd Gen Effects (group ɏ: Blood Effect, Viscera Effect) to the end of data.js RAW.

Usage: python3 -I tools/add_ak3g_effects.py <acrylics-3gen-2024.pdf>

Source: the colour chips on page 8 of AK's 3rd Gen Acrylics dossier 2024 (project files
data/ak/dossiers-2026-11/acrylics-3gen-2024.pdf). Both paints are also in AK's 2026 catalogue.
Swatches are estimates: the average colour of each chip as rendered. The page has to be rendered because a picture of
red gore covers Viscera's chip, and the vector fill beneath it (#015e5e) is not the paint colour.
Run once; it refuses to add the group twice.
"""
import sys
import pdfplumber, pymupdf

PAINTS = {'AK11260': 'Blood Effect', 'AK11261': 'Viscera Effect'}
G, PAGE = 'ɏ', 7

src = open('data.js', encoding='utf-8').read()
start = src.index('const RAW=`') + len('const RAW=`')
end = src.index('`;', start)
if '\n#' + G + '\n' in src[start:end]:
    sys.exit('group already added')

with pdfplumber.open(sys.argv[1]) as pdf:
    page = pdf.pages[PAGE]
    rects = [r for r in page.rects if r.get('non_stroking_color') is not None and 25 < r['width'] < 50]
    words = {w['text']: w for w in page.extract_words() if w['text'] in PAINTS}
page = pymupdf.open(sys.argv[1])[PAGE]
rows = []
for code, name in PAINTS.items():
    w = words.get(code) or sys.exit('no row for ' + code)
    cy = (w['top'] + w['bottom']) / 2
    hit = [r for r in rects if 95 < r['x0'] - w['x0'] < 140 and r['top'] - 1 <= cy <= r['bottom'] + 1]
    if not hit:
        sys.exit('no chip for ' + code)
    r = hit[0]
    # Inset, so the average leaves out the chip's edges.
    clip = pymupdf.Rect(r['x0'] + 2, r['top'] + 1.5, r['x1'] - 2, r['bottom'] - 1.5)
    px = page.get_pixmap(dpi=300, clip=clip, colorspace=pymupdf.csRGB, alpha=False)
    n = px.width * px.height
    rows.append(f'{name}|{code}|#' + ''.join('%02x' % round(sum(px.samples[c::3]) / n) for c in range(3)))
open('data.js', 'w', encoding='utf-8').write(src[:end] + '\n#' + G + '\n' + '\n'.join(rows) + src[end:])
print('\n'.join(rows))
