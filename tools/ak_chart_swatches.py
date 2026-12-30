"""Check swatches against AK's own colour chips, and set the Color Punch swatches from them.

Usage:
  python3 -I tools/ak_chart_swatches.py <acrylics-3gen-2024.pdf> <online-swatches folder>          report only
  python3 -I tools/ak_chart_swatches.py <acrylics-3gen-2024.pdf> <online-swatches folder> --apply  set maker values

--apply sets group Ť (Color Punch) and the 39 card-replaced AK 3rd Gen swatches to AK's chips, and the 8 card-replaced
AMMO IONIC swatches back to the AMMO IONIC leaflet fills they held before the card (owner's choice 2026-12-30).
Pro Acryl, Two Thin Coats and Vallejo card values stay: no maker chart on hand.

Source: AK Interactive 3rd Gen Acrylics dossier 2024 (project files data/ak/dossiers-2026-11/acrylics-3gen-2024.pdf).
Its equivalence table has a vector colour chip in the "Color" column of each row, read here as exact fill values.
AK's own product image for the High Pigmentation set (AK11780) shows the same colours for AK11270-79.

The report covers every paint whose swatch came from the hand-painted swatch card photos of 2026-11-10
(replacements.json + new-paints.json in the online-swatches folder): pre-card value, card value, value on the site now,
and the AK chip where one exists. It ends with every AK 3rd Gen paint on the site that is far from its chip.
Swatches are estimates.
"""
import json, re, sys
import pdfplumber


def chips(pdf_path):
    out = {}
    with pdfplumber.open(pdf_path) as pdf:
        for p in pdf.pages:
            rects = [r for r in p.rects if r.get('non_stroking_color') is not None and 25 < r['width'] < 50]
            for w in p.extract_words():
                if not re.fullmatch(r'AK1\d{4}', w['text']) or w['text'] in out:
                    continue
                cy = (w['top'] + w['bottom']) / 2
                hit = [r for r in rects if 95 < r['x0'] - w['x0'] < 140 and r['top'] - 1 <= cy <= r['bottom'] + 1]
                if hit and len(hit[0]['non_stroking_color']) == 3:
                    out[w['text']] = '#%02x%02x%02x' % tuple(round(v * 255) for v in hit[0]['non_stroking_color'])
    return out


def lab(h):
    rgb = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    xyz = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    f = [t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116 for t in xyz]
    return 116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])


def de(a, b):
    if not a or not b:
        return None
    return round(sum((x - y) ** 2 for x, y in zip(lab(a), lab(b))) ** 0.5, 1)


def read_raw():
    s = open('data.js', encoding='utf-8').read()
    a0, b0 = s.index('`') + 1, s.index('`;')
    return s, a0, b0, s[a0:b0].split('\n')


def site_rows(lines):
    g = None
    for i, l in enumerate(lines):
        if l.startswith('#'):
            g = l[1:]
            continue
        p = l.split('|')
        if len(p) >= 3:
            yield i, g, p


def main(pdf_path, folder, apply=None):
    chip = chips(pdf_path)
    s, a0, b0, lines = read_raw()
    rows = list(site_rows(lines))
    rep = json.load(open(folder + '/replacements.json', encoding='utf-8'))
    if apply:
        # Maker value for each card-sourced swatch that has one: AK's chip, or the AMMO IONIC leaflet fill
        # the swatch held before the card.
        target = {(r['g'], r['name'], r['code']): chip.get(r['code']) for r in rep if r['src'] == 'AK 3rd Gen'}
        target.update({(r['g'], r['name'], r['code']): r['old'].lower() for r in rep if r['src'] == 'AMMO IONIC'})
        n = 0
        for i, g, p in rows:
            want = chip.get(p[1]) if g == 'Ť' else target.get((g, p[0], p[1]))
            if want and p[2].lower() != want:
                p[2] = want
                lines[i] = '|'.join(p)
                n += 1
        open('data.js', 'w', encoding='utf-8').write(s[:a0] + '\n'.join(lines) + s[b0:])
        print(n, 'swatches set to maker values')
        return
    now = {(g, p[0], p[1]): p[2].lower() for _, g, p in rows}
    new = json.load(open(folder + '/new-paints.json', encoding='utf-8'))
    items = [(r['src'], r['g'], r['name'], r['code'], r['old'], r['new']) for r in rep]
    items += [('AK new', 'Ť', n, c, None, h) for n, c, h in new['ak']]
    items += [('IONIC new', 'Ï', n, '', None, h) for n, h in new['ion']]
    items += [('Kimera new', 'Ç', n, 'Pure Pigments', None, h) for n, h in new['kim']]
    print('brand|name|code|pre-card|card|site now|AK chip|dE card-chip|dE pre-chip|dE card-pre')
    for src, g, name, code, old, card in items:
        cur = now.get((g, name, code), 'missing')
        c = chip.get(code)
        print('|'.join(str(x) for x in (src, name, code, old or '', card, cur, c or '', de(card, c) or '', de(old, c) or '', de(card, old) or '')))
    print()
    print('AK 3rd Gen paints on the site with dE > 15 from their chip (group|name|code|site|chip|dE):')
    seen = set()
    for _, g, p in rows:
        code = p[1]
        if code in chip and code not in seen:
            seen.add(code)
            d = de(p[2].lower(), chip[code])
            if d and d > 15:
                print('|'.join(str(x) for x in (g, p[0], code, p[2].lower(), chip[code], d)))
    print(len(seen), 'AK paints on the site have a chip;', len(chip), 'chips read')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], '--apply' in sys.argv[3:])
