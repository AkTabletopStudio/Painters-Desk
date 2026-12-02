"""Append Vallejo Model Color paints that are on Vallejo's older Model Color chart but not on the 2026 one.

Usage: python3 -I tools/add_vallejo_model_color_rev18.py <h2.png> <b2.html> [check.png]
<h2.png> = page 2 of CC070-Model_Color-Rev18 rendered with pdftoppm -r 150, <b2.html> = pdftotext -bbox of page 2.
Needs Pillow.

Source: Vallejo's official Model Color chart Ref. CC070 Rev.18 (2021), sent by the owner 2026-12-02
(data/vallejo/model-color-rev18/). Vallejo left these paints off its 2026 catalogue chart, which our Model Color list
was checked against, so they were missing (user report: 70.942 Light Green). Each swatch is the median of the printed
chart swatch at 150 dpi, so every colour is an estimate. Fluorescent, transparent and glaze swatches are flat prints
and only a rough guide to how the paint looks on a model.
Appended at the end of RAW under group Z (Model Color) so existing paint indices stay the same.
"""
import html, re, statistics as st, sys
from PIL import Image, ImageDraw

S = 150 / 72


def chart(png, bbox):
    im = Image.open(png).convert('RGB')
    words = [(float(a), float(b), html.unescape(t)) for a, b, t in re.findall(
        r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="[\d.]+" yMax="[\d.]+">([^<]*)<', open(bbox, encoding='utf-8').read())]
    out = {}
    for x0, y0, t in words:
        if not re.fullmatch(r'70\.[7-9]\d\d', t) or t in out:  # 70.4xx-5xx are mediums, varnishes, thinner
            continue
        name = ' '.join(w[2] for w in sorted(words) if y0 + 4 < w[1] < y0 + 8 and x0 - 2 <= w[0] < x0 + 58)
        if not name or re.search(r'\d', name):  # a code in the equivalence table, not a chart cell
            continue
        box = tuple(int(v * S) for v in (x0 + 4, y0 - 20, x0 + 50, y0 - 6))
        px = list(im.crop(box).getdata())
        rgb = tuple(int(st.median(p[i] for p in px)) for i in range(3))
        out[t] = (name, '#%02x%02x%02x' % rgb, box)
    return im, out


def main(png, bbox, check=None):
    im, ch = chart(png, bbox)
    s = open('data.js', encoding='utf-8').read()
    a, b = s.index('`') + 1, s.index('`;')
    raw = s[a:b]
    have = set(re.findall(r'\|(70\.\d{3})\|', raw))
    new = [c for c in sorted(ch) if c not in have]
    if not new:
        sys.exit('nothing to add')
    lines = ['#Z'] + ['%s|%s|%s' % (ch[c][0], c, ch[c][1]) for c in new]
    open('data.js', 'w', encoding='utf-8').write(s[:b] + '\n' + '\n'.join(lines) + s[b:])
    print(len(new), 'added'); print('\n'.join(lines))
    if check:
        sheet = Image.new('RGB', (520, 40 * len(new)), 'white'); d = ImageDraw.Draw(sheet)
        for i, c in enumerate(new):
            x0, y0, x1, y1 = ch[c][2]
            sheet.paste(im.crop((x0 - 10, y0 - 10, x1 + 10, y1 + 30)).resize((150, 38)), (0, 40 * i))
            d.rectangle((160, 40 * i + 2, 230, 40 * i + 36), fill=ch[c][1])
            d.text((240, 40 * i + 12), '%s %s %s' % (c, ch[c][0], ch[c][1]), fill='black')
        sheet.save(check)


if __name__ == '__main__':
    main(*sys.argv[1:])
