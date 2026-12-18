"""Sample swatches for Green Stuff World products missing from data.js, from GSW's own product images.

Usage: python3 -I tools/sample_gsw_dec2026.py <list.xlsx> <image dir> <out.csv> <check.png>
The list is GSW's "PAINT LIST COMPLETE DEC 2026 + SPRAYS" sheet (SKU, EAN, long ref, name, image URL, product URL, ml).
Images are the sheet's 'Image URL 01' files (cdn.greenstuffworld.com), saved as <image dir>/<SKU>.jpg.

Modes (every swatch is an estimate of a product photo, not of the paint):
- block: the flat colour block printed beside the bottle; median of its inner half.
- glow: as block, on the glow pigments' dark background.
- metal: a chrome block of stripes; median of the darker half of its inner half (the rest is white highlight).
- cloud: the spray cloud beside the can; median of the dense middle of the cloud.
- gloss: a gloss spray cloud; median of the darkest quarter of the cloud's middle (the rest is highlight).
- bottle: dropper primers have no block; median of a patch of the bottle body above the label.
"""
import csv, re, statistics as st, sys
import openpyxl
from PIL import Image, ImageDraw

# (group, name pattern on the sheet, mode, name cleaner); first match wins, unmatched rows are left out
RULES = [
    ('Ʌ', r'^Airbrush paint (.+)$', 'block'),
    ('Ɇ', r'^Fluorescent Airbrush Paint - (.+)$', 'block', 'Fluor {}'),
    ('ɇ', r'^Flexible Paint (.+?) 240ml$', 'block'),
    ('Ɉ', r'^Chrome Paint$', 'metal', 'Chrome'),
    ('Ɉ', r'^Chrome Paint - Airbrush$', 'metal', 'Chrome Airbrush'),
    ('Ɉ', r'^Black Chrome Paint - Airbrush$', 'metal', 'Black Chrome Airbrush'),
    ('Ɉ', r'^Chrome Paint - (.+?) 17ml$', 'metal', '{} Chrome'),
    ('Ɉ', r'^Vivid Metallic Paint - (.+)$', 'block'),
    ('Ɉ', r'^Metallic Paint (Cosmic Silver)$', 'block'),
    ('ɉ', r'^SPRAY Chameleon (.+?) 400ml$', 'cloud', 'Chameleon {}'),
    ('ɉ', r'^(Chrome) Spray Paint 400ml$', 'cloud', 'Chrome Spray'),
    ('ɉ', r'^(Black Chrome) Spray Paint 400ml$', 'cloud', 'Black Chrome Spray'),
    ('Ɋ', r'^(Gloss Black|Matt Black|Matt Cream|Matt Grey|Matt Red|Matt White) Primer 60ml$', 'bottle', '{} Primer'),
    ('Ɋ', r'^Matt (White|Grey) Spray Paint 400ml$', 'cloud', 'Matt {} Spray'),
    ('Ɋ', r'^Matt Black Spray Paint Primer 400ml$', 'cloud', 'Matt Black Spray'),
    ('Ɋ', r'^SPRAY Primer Colour Matt (.+?) 400ml$', 'cloud', 'Matt {} Spray'),
    ('Ɋ', r'^(White Gloss) Spray Paint 400ml$', 'cloud', '{} Spray'),
    ('Ɋ', r'^(Black Gloss) Spray Paint 400ml$', 'gloss', '{} Spray'),
    ('Ɋ', r'^(Spray Filler Primer) 400ml$', 'cloud'),
    ('ɋ', r'^Liquid Pigments (.+)$', 'block'),
    ('Ɍ', r'^Pigment (FLUOR .+)$', 'block'),
    ('Ɍ', r'^Glow in the Dark - (.+)$', 'glow', 'Glow {}'),
    ('ɍ', r'^Pure Metal Pigments (.+)$', 'block'),
    ('ɍ', r'^Pigment (BLACK STEEL)$', 'block'),
    ('Ɍ', r'^Pigment (?!Fixer|Blending)(.+)$', 'block'),
]


def title(s):
    """'ABYSS BLUE' -> 'Abyss Blue', 'Yellow-orange' -> 'Yellow-Orange'; only OSL and UV stay in capitals."""
    word = lambda w: w if w in ('OSL', 'UV') else '-'.join(p.capitalize() for p in w.split('-'))
    return ' '.join(word(w) for w in re.sub(r'\s+', ' ', s.strip()).split(' '))


def classify(name):
    for rule in RULES:
        g, pat, mode = rule[:3]
        m = re.match(pat, name.strip(), re.I)
        if m:
            core = title(m.group(1)) if m.groups() else ''
            fmt = rule[3] if len(rule) > 3 else '{}'
            return g, fmt.format(core).strip(), mode
    return None


def runs(vals, thr):
    best, start = (0, 0), None
    for i, v in enumerate(vals + [0]):
        if v > thr and start is None:
            start = i
        elif v <= thr and start is not None:
            if i - start > best[1] - best[0]:
                best = (start, i)
            start = None
    return best


def pixels(im):
    b = im.tobytes()
    return [tuple(b[i:i + 3]) for i in range(0, len(b), 3)]


def median(px):
    return tuple(int(st.median(c)) for c in zip(*px))


def sample(path, mode, thr=30):
    im = Image.open(path).convert('RGB')
    im.thumbnail((600, 600))
    w, h = im.size
    if mode == 'bottle':
        # dropper bottle body: the shoulder band between the cap and the label
        box = (int(w * .43), int(h * .245), int(w * .57), int(h * .28))
        return median(pixels(im.crop(box))), box
    x0 = int(w * .5) if mode in ('block', 'metal', 'glow') else int(w * .66)
    reg = im.crop((x0, 0, w, h))
    rw, rh = reg.size
    px = reg.load()
    bg = median([px[rw - 1 - i, j] for i in range(8) for j in range(8)])
    thr = 60 if mode == 'glow' else thr  # glow pigments sit on a noisy dark background
    dist = [[sum(abs(a - b) for a, b in zip(px[x, y], bg)) for x in range(rw)] for y in range(rh)]
    if mode in ('block', 'metal', 'glow'):
        # the block's outline (some blocks are a thin frame round a white fill) spans the first and last busy row and column
        mask = [[d > thr for d in r] for r in dist]
        rows = [sum(r) for r in mask]
        busy = [y for y, n in enumerate(rows) if n > max(rows) * .5]
        y1, y2 = busy[0], busy[-1] + 1
        # its width is the longest run of the fullest row (for a framed block, the frame's top or bottom edge)
        a, b = runs([int(v) for v in mask[max(range(y1, y2), key=lambda y: rows[y])]], 0)
        dx, dy = (b - a) // 4, (y2 - y1) // 4
        box = (x0 + a + dx, y1 + dy, x0 + b - dx, y2 - dy)
        px_ = pixels(im.crop(box))
        if mode == 'metal':
            # chrome blocks are mostly white highlights; the darker half carries the metal's tint
            px_ = sorted(px_, key=sum)[:len(px_) // 2]
        return median(px_), box
    # the cloud is everything that differs at all from the background; its centre and size come from that
    pts = [(x, y) for y in range(rh) for x in range(rw) if dist[y][x] > 8]
    cx, cy = st.median(p[0] for p in pts), st.median(p[1] for p in pts)
    r = (len(pts) / 3.1416) ** .5 * .45
    # every pixel in the circle, not only the ones that differ from the background: a white cloud's middle is background-white
    sel = [px[x, y] for y in range(rh) for x in range(rw) if (x - cx) ** 2 + (y - cy) ** 2 < r * r]
    if mode == 'gloss':
        sel = sorted(sel, key=sum)[:len(sel) // 4]  # a gloss cloud's highlight is not the paint
    box = (int(x0 + cx - r), int(cy - r), int(x0 + cx + r), int(cy + r))
    return median(sel), box


def main(xlsx, imgdir, out_csv, check_png):
    ws = openpyxl.load_workbook(xlsx).active
    out = []
    for r in ws.iter_rows(min_row=2, values_only=True):
        if not r[0]:
            continue
        c = classify(r[3])
        if not c:
            continue
        g, name, mode = c
        rgb, box = sample(f'{imgdir}/{r[0]}.jpg', mode)
        out.append(dict(group=g, name=name, code=str(r[0]), hex='#%02x%02x%02x' % rgb, mode=mode, source=r[4], box=box))
    with open(out_csv, 'w', newline='', encoding='utf-8') as f:
        wr = csv.DictWriter(f, fieldnames=['group', 'name', 'code', 'hex', 'mode', 'source'], extrasaction='ignore')
        wr.writeheader()
        wr.writerows(out)
    T, cols = 200, 8
    sheet = Image.new('RGB', (cols * T, ((len(out) + cols - 1) // cols) * (T + 60)), 'white')
    d = ImageDraw.Draw(sheet)
    for i, o in enumerate(out):
        im = Image.open(f"{imgdir}/{o['code']}.jpg").convert('RGB')
        im.thumbnail((600, 600))
        ImageDraw.Draw(im).rectangle(o['box'], outline=(255, 0, 255), width=4)
        im.thumbnail((T, T))
        x, y = (i % cols) * T, (i // cols) * (T + 60)
        sheet.paste(im, (x, y))
        d.rectangle((x + 4, y + T, x + T - 4, y + T + 30), fill=o['hex'])
        d.text((x + 4, y + T + 34), f"{o['group']} {o['code']} {o['name'][:24]}", fill='black')
    sheet.save(check_png)
    print(len(out), {g: sum(o['group'] == g for o in out) for g in dict.fromkeys(o['group'] for o in out)})


if __name__ == '__main__':
    main(*sys.argv[1:5])
