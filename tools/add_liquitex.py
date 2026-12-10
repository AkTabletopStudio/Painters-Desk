"""Append Liquitex paints (new brand) to data.js.

Usage: python3 -I tools/add_liquitex.py <leaflet-dir> [check-dir]
Needs PyMuPDF (pip install pymupdf) and Pillow.

Source: Liquitex's own product leaflets (PDF), sent by the owner 2026-12-10 (data/liquitex/ in project files).
Each leaflet has a colour chart: a swatch above each colour's number, name, pigments and ratings. Names and numbers come
from the PDF text; the swatch is the median of the middle of the printed swatch (flat printed fills for most ranges,
photographed paint for Basics Acrylic Fluid and Bio-Based), so every colour is an estimate from a printed chart.
Three Heavy Body colours have no number printed on the chart: Light Bismuth Yellow uses 156 (its number on the
Bio-Based chart); Transparent Orange and Light Phthalocyanine Green are left without a code.
Left out: the mediums leaflet (gessoes, gels, varnishes: no colours) and the Basics educational poster (same 72 colours
as the Basics leaflet).
Groups: 'Ȉ' Heavy Body Acrylic 116, 'ȉ' Soft Body Acrylic 99, 'Ȋ' Acrylic Gouache 50, 'ȋ' Spray Paint 49,
'Ȍ' Acrylic Ink 55 (ink), 'ȍ' Acrylic Marker 50, 'Ȏ' Basics Acrylic 72, 'ȏ' Basics Acrylic Fluid 48,
'Ȑ' Bio-Based Heavy Acrylic 40. Code = the colour number as printed (spray cans keep their 4-digit number).
"""
import glob, os, re, statistics as st, sys
import pymupdf as fitz
from PIL import Image, ImageDraw

Z = 4  # render scale
# group: (leaflet file name start, chart pages, name font, name size, code font, sample fraction)
DOCS = {
    'Ȉ': ('LQX-HEAVY-BODY', [8, 9], 'SimpleBold', 4.1, 'SimpleRegular', 0.3),
    'ȉ': ('LQX-LEAFLET-SOFT-BODY', [5], 'SimpleBold', 4.8, 'SimpleRegular', 0.3),
    'Ȋ': ('Liquitex-leaflet-rev-Acrylic-Gouache', [9], 'SimpleBold', 6.0, 'SimpleRegular', 0.3),
    'ȋ': ('LQX_LEAFLET_SPRAY_PAINT', [7], 'SimpleBold', 5.5, 'SimpleRegular', 0.3),
    'Ȍ': ('LQX-LEAFLET-INK', [5], 'SimpleBold', 6.0, 'SimpleRegular', 0.3),
    'ȍ': ('LQX-LEAFLET-ACRYLIC-MARKERS', [5], 'SimpleBold', 6.0, 'SimpleRegular', 0.3),
    'Ȏ': ('LQX_LEAFLET_BASICS', [12], 'SimpleBold', 5.5, 'SimpleRegular', 0.22),
    'ȏ': ('LQX_LEAFLET_BASICS', [13], 'SimpleBold', 5.1, 'SimpleRegular', 0.22),
    'Ȑ': ('LIQ_2385_Bio-Based', [6], 'Decima-Bold', 5.0, 'Decima', 0.22),
}
NOCODE = {'LIGHT BISMUTH YELLOW': '156'}
SMALL = {'and', 'of'}


def title(s):
    """'PHTHALOCYANINE BLUE red shade' -> 'Phthalocyanine Blue (Red Shade)', HOOKER’S -> Hooker’s, CADMIUM-FREE -> Cadmium-Free."""
    m = re.match(r'(.*?)\s+((?:red|green|blue|yellow) shade)$', s)
    main, shade = (m.group(1), m.group(2)) if m else (s, '')
    w = ['-'.join(p[:1].upper() + p[1:].lower() for p in x.split('-')) for x in main.split()]
    out = ' '.join(w).replace('’S', '’s')
    return out + (f' ({shade.title()})' if shade else '')


def spans(page):
    out = []
    for b in page.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            for s in l['spans']:
                t = s['text'].strip()
                if t:
                    out.append(dict(x0=s['bbox'][0], y0=s['bbox'][1], x1=s['bbox'][2], y1=s['bbox'][3], sz=s['size'], font=s['font'], t=t))
    return out


def chart_cells(page, nf, ns, cf):
    sp = spans(page)
    names = sorted([s for s in sp if s['font'] == nf and 0.8 * ns <= s['sz'] <= ns + 0.1 and re.search('[A-Za-z]{2}', s['t'])
                    and not re.fullmatch(r'S\d', s['t'])], key=lambda s: (s['y0'], s['x0']))
    codes = [s for s in sp if s['font'] == cf and 0.8 * ns <= s['sz'] <= ns + 0.1 and re.fullmatch(r'\d{3,4}', s['t'])]
    cl = []
    for s in names:
        cx = (s['x0'] + s['x1']) / 2
        for c in cl:
            if abs(c['cx'] - cx) < 10 and 0 <= s['y0'] - c['lines'][-1]['y0'] < ns * 1.6:
                c['lines'].append(s)
                break
        else:
            cl.append(dict(cx=cx, lines=[s]))
    out = []
    for c in cl:
        top = c['lines'][0]['y0']
        cd = [s for s in codes if abs((s['x0'] + s['x1']) / 2 - c['cx']) < 12 and 0 < top - s['y0'] < ns * 1.8]
        rows = {}
        for s in c['lines']:
            rows.setdefault(round(s['y0']), []).append(s)
        name = ' '.join(' '.join(x['t'] for x in sorted(v, key=lambda x: x['x0'])) for _, v in sorted(rows.items()))
        out.append(dict(cx=c['cx'], top=cd[0]['y0'] if cd else top - ns * 1.2, code=cd[0]['t'] if cd else NOCODE.get(name, ''), name=name))
    return out


def dist(a, b):
    return sum((x - y) ** 2 for x, y in zip(a, b)) ** .5


def sample_page(im, cs, fr):
    """Find each swatch by walking up from its number, take the page's median swatch size, sample its middle."""
    bg, geo = im.getpixel((5, 5)), []
    for c in cs:
        x, y, n = int(c['cx'] * Z), int((c['top'] - 0.3) * Z), 0
        while y > 0 and dist(im.getpixel((x, y)), bg) < 25 and n < 14 * Z:
            y, n = y - 1, n + 1
        yb = y
        while y > 0 and dist(im.getpixel((x, y)), bg) >= 25:
            y -= 1
        yt, ym = y, (yb + y) // 2
        xl = xr = x
        while xl > 0 and dist(im.getpixel((xl, ym)), bg) >= 25:
            xl -= 1
        while xr < im.width - 1 and dist(im.getpixel((xr, ym)), bg) >= 25:
            xr += 1
        if yb - yt > 8 * Z:
            geo.append((c['top'] * Z - yb, yb - yt, xr - xl, (xl + xr) / 2 - x))
    gap, h, w, dx = (st.median(g[i] for g in geo) for i in range(4))
    for c in cs:
        yt, xc = c['top'] * Z - gap - h, c['cx'] * Z + dx
        c['box'] = (int(xc - w * fr), int(yt + h * (0.5 - fr)), int(xc + w * fr), int(yt + h * (0.5 + fr)))
        crop = im.crop(c['box'])
        px = list(crop.get_flattened_data()) if hasattr(crop, 'get_flattened_data') else list(crop.getdata())
        c['hex'] = '#%02x%02x%02x' % tuple(round(st.median(p[i] for p in px)) for i in range(3))


def main():
    src_dir, check = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None
    rows = {}
    for g, (start, pages, nf, ns, cf, fr) in DOCS.items():
        f = [p for p in glob.glob(os.path.join(src_dir, '*.pdf')) if start in os.path.basename(p)]
        assert len(f) == 1, (start, f)
        doc, rows[g] = fitz.open(f[0]), []
        for pg in pages:
            page = doc[pg - 1]
            cs = chart_cells(page, nf, ns, cf)
            pix = page.get_pixmap(matrix=fitz.Matrix(Z, Z))
            im = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
            sample_page(im, cs, fr)
            for c in cs:
                c['im'] = im
            rows[g] += cs
    want = {'Ȉ': 116, 'ȉ': 99, 'Ȋ': 50, 'ȋ': 49, 'Ȍ': 55, 'ȍ': 50, 'Ȏ': 72, 'ȏ': 48, 'Ȑ': 40}
    for g, n in want.items():
        assert len(rows[g]) == n, (g, len(rows[g]))
    data = open('data.js', encoding='utf-8').read()
    if '\n#Ȉ\n' in data:
        sys.exit('already present')
    head, body, tail = re.match(r'(.*?const RAW=`)(.*?)(`;.*)', data, re.S).groups()
    lines = []
    for g in want:
        lines.append('#' + g)
        lines += [f"{title(c['name'])}|{c['code']}|{c['hex']}" for c in rows[g]]
    open('data.js', 'w', encoding='utf-8').write(head + body.rstrip('\n') + '\n' + '\n'.join(lines) + tail)
    print('added', sum(want.values()))
    if check:
        for g, cs in rows.items():
            per = 30
            sheet = Image.new('RGB', (360 * ((len(cs) + per - 1) // per), 34 * per), 'white')
            d = ImageDraw.Draw(sheet)
            for i, c in enumerate(cs):
                b, ox, oy = c['box'], i // per * 360, i % per * 34
                sheet.paste(c['im'].crop((b[0] - 40, b[1] - 40, b[2] + 40, b[3] + 40)).resize((32, 32)), (ox, oy))
                d.rectangle((ox + 34, oy, ox + 66, oy + 32), fill=c['hex'])
                d.text((ox + 70, oy + 10), f"{c['code']} {title(c['name'])[:40]}", fill='black')
            sheet.save(os.path.join(check, f'check-{list(DOCS).index(g) + 1}-{DOCS[g][0]}-{DOCS[g][1][0]}.png'))


if __name__ == '__main__':
    main()
