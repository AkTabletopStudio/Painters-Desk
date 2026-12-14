"""Append dry weathering pigment ranges from the makers' catalogues to data.js.

Usage: python3 -I tools/add_pigments.py <vallejo.pdf> <ak.pdf> <ammo.pdf> [check.png]
Needs pymupdf and Pillow.

Sources (owner's catalogue PDFs in the project files):
- Vallejo 2026 catalogue (Catalogo_2026-R02), page 132 'Pigment FX color chart': 73.101-73.129, group 'ȑ'.
  Each swatch is a photographed heap of powder.
- AK Interactive Catalogue 2026, page 56 'Pigments': 24 pigments AK039-AK2043, group 'Ȓ'. Each swatch is a round dish of powder.
- AMMO by Mig 2024 catalogue (A.MIG-8300), page 62 'Pigments': A.MIG-3001-3030, group 'ȓ'. Photographed heaps of powder.
  A.MIG-3009 Gun Metal and A.MIG-3021 Polished Metal show a rubbed metal part instead of the powder, so they are left out.
Fixers and binders (Vallejo 26.233, AK048, A.MIG-3000) are not colours and are left out.

Each colour is the median of the lit powder (the page background and the darkest shadows between grains are dropped),
so every colour is an estimate from the printed photograph.
"""
import re, statistics as st, sys
import pymupdf
from PIL import Image, ImageDraw

DPI = 150
S = DPI / 72

VALLEJO = {
    '73.101': 'Titanium White', '73.102': 'Light Yellow Ochre', '73.103': 'Dark Yellow Ochre', '73.104': 'Light Sienna',
    '73.105': 'Natural Sienna', '73.106': 'Burnt Sienna', '73.107': 'Dark Red Ochre', '73.108': 'Brown Iron Oxide',
    '73.109': 'Natural Umber', '73.110': 'Burnt Umber', '73.111': 'Green Earth', '73.112': 'Chrome Oxide Green',
    '73.113': 'Light Slate Grey', '73.114': 'Dark Slate Grey', '73.115': 'Natural Iron Oxide', '73.116': 'Carbon Black (Smoke Black)',
    '73.117': 'Rust', '73.118': 'New Rust', '73.119': 'European Earth', '73.120': 'Old Rust',
    '73.121': 'Desert Dust', '73.122': 'Faded Olive Green', '73.123': 'Dark Steel', '73.124': 'Mid Orient Dust',
    '73.125': 'Loam Brown', '73.126': 'Wood Green', '73.127': 'Khaki Green', '73.128': 'Blue Grey', '73.129': 'Brown Dry Leaves',
}
AK = {
    'AK039': 'Black Pigment', 'AK040': 'Light Dust Pigment', 'AK041': 'North Africa Dust Pigment', 'AK042': 'European Earth Pigment',
    'AK043': 'Medium Rust Pigment', 'AK044': 'Light Rust Pigment', 'AK081': 'Dark Earth Pigment', 'AK085': 'Track Rust Pigment',
    'AK086': 'Dark Steel Pigment', 'AK140': 'Sienna Soil Pigment', 'AK141': 'Vietnam Earth Pigment', 'AK142': 'White Ashes Pigment',
    'AK143': 'Burnt Umber Pigment', 'AK144': 'Burnt Rust Red Pigment', 'AK145': 'City Dirt Pigment', 'AK146': 'Asphalt Road Dirt Pigment',
    'AK147': 'Middle East Soil Pigment', 'AK148': 'Faded Green Pigment', 'AK2038': 'Smoke Pigment', 'AK2041': 'Burnt Jet Engine Pigment',
    'AK2042': 'Dark Rust Pigment', 'AK2043': 'Ocher Rust Pigment',
}
AMMO = {
    'A.MIG-3001': 'Black', 'A.MIG-3002': 'Light Dust', 'A.MIG-3003': 'North Africa Dust', 'A.MIG-3004': 'Europe Earth',
    'A.MIG-3005': 'Medium Rust', 'A.MIG-3006': 'Light Rust', 'A.MIG-3007': 'Dark Earth', 'A.MIG-3008': 'Track Rust',
    'A.MIG-3010': 'Concrete', 'A.MIG-3011': 'Airfield Dust', 'A.MIG-3012': 'Sand', 'A.MIG-3013': 'Rubble',
    'A.MIG-3014': 'Russian Earth', 'A.MIG-3015': 'Brick Dust', 'A.MIG-3016': 'White', 'A.MIG-3017': 'Primer Red',
    'A.MIG-3018': 'Middle East Dust', 'A.MIG-3019': 'Army Green', 'A.MIG-3020': 'Metal Slag', 'A.MIG-3022': 'Vietnam Earth',
    'A.MIG-3023': 'Sinai Dust', 'A.MIG-3024': 'Negev Sand', 'A.MIG-3025': 'Syrian Ground', 'A.MIG-3026': 'Golan Earth',
    'A.MIG-3027': 'Farm Dark Earth', 'A.MIG-3028': 'City Dark Dust', 'A.MIG-3029': 'Winter Soil', 'A.MIG-3030': 'Factory Dirt Ground',
}
# (group, names, pdf page index, swatch box in points relative to the code word (x0, y0, x1, y1, xc = centre x))
RANGES = [
    ('ȑ', VALLEJO, 131, lambda x0, y0, x1, y1, xc: (x0 + 22, y0 - 50, x0 + 90, y0 - 14)),
    ('Ȓ', AK, 55, lambda x0, y0, x1, y1, xc: (xc - 19, y0 - 50, xc + 19, y0 - 12)),
    ('ȓ', AMMO, 63, lambda x0, y0, x1, y1, xc: (xc - 20, y0 + 34, xc + 20, y0 + 66)),
]


def sample(im, b):
    px = [im.getpixel((i, j)) for i in range(b[0], b[2]) for j in range(b[1], b[3])]
    # Drop page background (near white, low chroma) unless the swatch itself is white powder.
    bg = [p for p in px if min(p) > 238 and max(p) - min(p) < 8]
    if len(bg) < len(px) * 0.6:
        px = [p for p in px if p not in bg] or px
    # Keep the lit half of the powder: shadows between grains read far darker than the pigment looks.
    lum = sorted(px, key=lambda p: 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2])
    lit = lum[len(lum) * 2 // 5: len(lum) * 9 // 10] or lum
    return '#%02x%02x%02x' % tuple(round(st.median(p[k] for p in lit)) for k in range(3))


def grab(pdf, pno, names, box):
    page = pymupdf.open(pdf)[pno]
    pix = page.get_pixmap(dpi=DPI)
    im = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
    out = {}
    for x0, y0, x1, y1, w, *_ in page.get_text('words'):
        if w in names and w not in out:
            b = [int(v * S) for v in box(x0, y0, x1, y1, (x0 + x1) / 2)]
            out[w] = (sample(im, b), im.crop((b[0] - 10, b[1] - 10, b[2] + 10, b[3] + 10)))
    missing = sorted(set(names) - set(out))
    if missing:
        sys.exit(f'page {pno}: codes not found {missing}')
    return out


def main():
    pdfs = sys.argv[1:4]
    src = open('data.js', encoding='utf-8').read()
    if '\n#ȑ\n' in src:
        sys.exit('already present')
    lines, rows = [], []
    for (g, names, pno, box), pdf in zip(RANGES, pdfs):
        got = grab(pdf, pno, names, box)
        lines.append('#' + g)
        for c in names:
            lines.append(f'{names[c]}|{c}|{got[c][0]}')
            rows.append((g, c, names[c], got[c]))
        print(g, len(names))
    head, body, tail = re.match(r'(.*?const RAW=`)(.*?)(`;.*)', src, re.S).groups()
    open('data.js', 'w', encoding='utf-8').write(head + body.rstrip('\n') + '\n' + '\n'.join(lines) + tail)
    if len(sys.argv) > 4:
        W, H, R = 420, 44, 29
        sheet = Image.new('RGB', (W * 3, H * R), 'white')
        dr = ImageDraw.Draw(sheet)
        col = {g: i for i, (g, *_) in enumerate(RANGES)}
        n = {g: 0 for g in col}
        for g, c, name, (hx, crop) in rows:
            ox, oy = col[g] * W, n[g] * H
            n[g] += 1
            sheet.paste(crop.resize((60, H - 4)), (ox, oy))
            dr.rectangle((ox + 64, oy, ox + 120, oy + H - 4), fill=hx)
            dr.text((ox + 126, oy + 14), f'{c} {name} {hx}', fill='black')
        sheet.save(sys.argv[4])


if __name__ == '__main__':
    main()
