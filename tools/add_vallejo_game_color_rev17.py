"""Append Vallejo Game Color paints that are on Vallejo's older Game Color chart but not on the site.

Usage: python3 -I tools/add_vallejo_game_color_rev17.py <h1.png> <b1.html> [check.png]
<h1.png> = page 1 of CC072-Game_Color-Rev17 rendered with pdftoppm -r 150, <b1.html> = pdftotext -bbox of page 1.
Needs Pillow.

Source: Vallejo's official Game Color chart Ref. CC072 Rev.17, sent by the owner 2026-12-02
(data/vallejo/game-color-rev17/). This is the Game Color range before Vallejo's 2023 reformulation; the site's
Game Color list follows the current range, so paints Vallejo has since dropped were missing (user report:
Game Wash 73.202 Pale Grey and 73.205 Green). Each swatch is the median of the printed chart swatch at 150 dpi,
so every colour is an estimate.
- Only codes that are not on the site at all are added. Codes the new range reuses for another paint
  (e.g. 72.145 Heavy Grey is now Dirty Grey) keep the current paint.
- 72.002 White Primer is left out (primer).
- The chart prints "Umber Wash" under 73.202; its Spanish name (Lavado Gris Palido) says Pale Grey Wash.
- Groups: 73.2xx -> w (Game Color Wash), 72.085-094 inks -> i (named "Ink ..." like the others),
  72.130-136 special effects -> f, the rest -> V.
Appended at the end of RAW so existing paint indices stay the same.
"""
import html, re, statistics as st, sys
from PIL import Image, ImageDraw

S = 150 / 72
NAME = {'73.202': 'Pale Grey Wash'}
SKIP = {'72.002'}


def grp(c):
    n = int(c[3:])
    if c.startswith('73.'):
        return 'w'
    if 85 <= n <= 94:
        return 'i'
    if 130 <= n <= 139:
        return 'f'
    return 'V'


def chart(png, bbox):
    im = Image.open(png).convert('RGB')
    words = [(float(a), float(b), html.unescape(t)) for a, b, t in re.findall(
        r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="[\d.]+" yMax="[\d.]+">([^<]*)<', open(bbox, encoding='utf-8').read())]
    out = {}
    for x0, y0, t in words:
        if not re.fullmatch(r'7[23]\.\d{3}', t) or t in out:
            continue
        # code, then the Spanish name (+6pt), then the English name (+11.5pt)
        name = ' '.join(w[2] for w in sorted(words) if y0 + 9 < w[1] < y0 + 14 and x0 - 2 <= w[0] < x0 + 47)
        if not name or re.search(r'\d', name):
            continue
        box = tuple(int(v * S) for v in (x0 + 4, y0 - 26, x0 + 44, y0 - 4))
        px = list(im.crop(box).getdata())
        rgb = tuple(int(st.median(p[i] for p in px)) for i in range(3))
        out[t] = (NAME.get(t, name), '#%02x%02x%02x' % rgb, box)
    return im, out


def main(png, bbox, check=None):
    im, ch = chart(png, bbox)
    s = open('data.js', encoding='utf-8').read()
    a, b = s.index('`') + 1, s.index('`;')
    have = set(re.findall(r'\|(7[23]\.\d{3})\|', s[a:b]))
    new = [c for c in sorted(ch) if c not in have and c not in SKIP]
    if not new:
        sys.exit('nothing to add')
    lines, g = [], None
    for c in sorted(new, key=lambda c: ('wifV'.index(grp(c)), c)):
        if grp(c) != g:
            g = grp(c); lines.append('#' + g)
        n = ch[c][0]
        if g == 'i' and not n.startswith('Ink '):
            n = 'Ink ' + n
        lines.append('%s|%s|%s' % (n, c, ch[c][1]))
    open('data.js', 'w', encoding='utf-8').write(s[:b] + '\n' + '\n'.join(lines) + s[b:])
    print(len(new), 'added'); print('\n'.join(lines))
    if check:
        sheet = Image.new('RGB', (520, 40 * len(new)), 'white'); d = ImageDraw.Draw(sheet)
        for i, c in enumerate(new):
            x0, y0, x1, y1 = ch[c][2]
            sheet.paste(im.crop((x0 - 10, y0 - 10, x1 + 10, y1 + 40)).resize((150, 38)), (0, 40 * i))
            d.rectangle((160, 40 * i + 2, 230, 40 * i + 36), fill=ch[c][1])
            d.text((240, 40 * i + 12), '%s %s %s' % (c, ch[c][0], ch[c][1]), fill='black')
        sheet.save(check)


if __name__ == '__main__':
    main(*sys.argv[1:])
