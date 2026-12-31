"""Add Golden Maple miniature paints (new brand) to data.js. Safe to rerun: each group is rewritten in place.

Usage: python3 -I tools/add_golden_maple.py <chart images...> [--csv sampled.csv] [--sheet check.png]
Needs Pillow. Run from the repo root. The images (downloaded 2026-12-31) are kept in project files data/golden-maple/images/:
  python3 -I tools/add_golden_maple.py data/golden-maple/images/*/*.jpg --csv sampled.csv --sheet check.png

Sources: Golden Maple's own Shopify product images (artgoldenmaple.com/products/<handle>.json lists them, files on
cdn.shopify.com/s/files/1/0631/8053/8080/files/). Each chart is found among the arguments by its file name:
  basic    MiniaturePaintSet18x20mlAcrylicPaints_..._3.jpg   18-colour Basic Acrylic Paint card (GM.xxx codes)
  skin     Face_SkinTonesAcrylicPaintSet10x20ml_..._2_*.jpg  Face & Skin Tones card (GM.Sxxx)
  metal    MetallicMiniaturePaintSet10Bottlesx20ml_8.jpg     Metallic set card (GM.Mxxx)
  contrast ContrastMiniaturePaintSet10Bottlesx20ml_2.jpg     Contrast set card, one shaded pyramid per colour (GM.Cxxx)
  gold     GoldNMM_..._3.jpg                                 Gold NMM Master Series card (GMM.xxx, no names printed)
  silver   SilverNMM_..._2.jpg                               Silver NMM Master Series card (GMM.xxx)
  game1    Series_1_Game_Color_..._3.jpg                     Game Color Series 1 card (GM.Gxxx), metallics as spheres
  game2    Series_2_Game_Color_..._2.jpg                     Game Color Series 2 card (GM.Gxxx), metallics as spheres
Swatch = median of a small disc (or, for the contrast pyramids, the middle face) leaving out the brightest and darkest
pixels (gloss highlight, stroke edge; for the Game Color metal spheres, the shaded half), so every colour is an estimate from a maker image.
Fixes to the printed text: Bright Yellow is GM.949 on its bottle and its single-bottle listing (the card says GM.049);
'Deep TeaL' is Deep Teal; 'Metallic Tinry Tin' is Metallic Tinny Tin. The gold card names its paints only
'Master Series002'..'006', so those keep that name. GMM.001 (White) is on both NMM cards and is sampled from the silver one.
"""
import csv, re, statistics as st, sys
from PIL import Image, ImageDraw

CHARTS = {'basic': 'MiniaturePaintSet18x20mlAcrylicPaints_Non-Toxic_Water-BasedforModelPainting_3.',
          'skin': 'Face_SkinTonesAcrylicPaintSet10x20ml_Non-Toxic_Water-BasedforMiniatureFigurePainting_2_',
          'metal': 'MetallicMiniaturePaintSet10Bottlesx20ml_8.', 'contrast': 'ContrastMiniaturePaintSet10Bottlesx20ml_2.',
          'gold': 'GoldNMM_NonMetallicMetal_ColorMiniaturePaintSet6Bottlesx20ml_3.',
          'silver': 'SilverNMM_NonMetallicMetal_ColorMiniaturePaintSet6Bottlesx20ml_2.',
          'game1': 'Series_1_Game_Color_Miniature_Paint_Set_16_Bottles_x_20_ml_3.',
          'game2': 'Series_2_Game_Color_Miniature_Paint_Set_16_Bottles_x_20_ml_2.'}


def grid(chart, xs, ys, cells):
    """cells: rows of (name, code) laid out on xs x ys."""
    return [(chart, n, c, x, y) for y, row in zip(ys, cells) for x, (n, c) in zip(xs, row)]


GX, GY = [273, 600, 927, 1253], [520, 751, 980, 1211]  # Game Color cards (1600 px)
GROUPS = [
    ('ɘ', grid('basic', [320, 680, 1040], [260, 385, 510, 635, 760, 885], [
        [('White', 'GM.001'), ('Bright Red', 'GM.003'), ('Orange', 'GM.053')],
        [('Medium Yellow', 'GM.002'), ('Bright Yellow', 'GM.949'), ('Warm Green', 'GM.044')],
        [('Turquoise', 'GM.808'), ('Dark Blue', 'GM.004'), ('Sky Blue', 'GM.118')],
        [('Purple', 'GM.592'), ('Light Skin', 'GM.828'), ('Compost Green', 'GM.885')],
        [('Brown', 'GM.115'), ('Cold Grey', 'GM.989'), ('Micronite Grey', 'GM.836')],
        [('Metallic Silver', 'GM.8001'), ('Metallic Bronze', 'GM.8006'), ('Black', 'GM.752')]])),
    ('ə', grid('skin', [190, 490, 785, 1085, 1380], [390, 755], [
        [('Pale Cream', 'GM.S001'), ('Soft Peach', 'GM.S002'), ('Warm Peach', 'GM.S003'), ('Tan Skin', 'GM.S004'), ('Rosy Blush', 'GM.S005')],
        [('Rust Brown', 'GM.S043'), ('Dusk Brown', 'GM.S040'), ('Umber Brown', 'GM.S036'), ('Deep Teal', 'GM.S033'), ('Muted Violet', 'GM.S024')]])),
    ('ɚ', grid('metal', [255, 600, 950, 1295], [870, 1150, 1430], [
        [('Metallic Gold', 'GM.M001'), ('Metallic Sahara Gold', 'GM.M006')],
        [('Metallic Silver', 'GM.M002'), ('Metallic Bronze', 'GM.M007'), ('Metallic Gunmetal', 'GM.M004'), ('Metallic Brass', 'GM.M008')],
        [('Metallic Copper', 'GM.M009'), ('Metallic Deep Gold', 'GM.M005'), ('Metallic Tinny Tin', 'GM.M010'), ('Metallic Chainmail', 'GM.M003')]])),
    ('ɛ', grid('contrast', [207, 505, 800, 1103, 1400], [420, 800], [
        [('Skeleton Bone', 'GM.C001'), ('Moon Glow Yellow', 'GM.C002'), ('Broadsword Silver', 'GM.C003'), ('Ember Blood Red', 'GM.C004'), ('Nebula Purple', 'GM.C005')],
        [('Void Blue', 'GM.C006'), ('Shadow Shade Green', 'GM.C007'), ('Peach Skin', 'GM.C008'), ('Leather Brown', 'GM.C009'), ('Obsidian Black', 'GM.C010')]])),
    ('ɜ', grid('silver', [455, 800, 1145], [383, 597], [
        [('Rock Gray', 'GMM.009'), ('Grass Green', 'GMM.011'), ('Ivory White', 'GMM.008')],
        [('White', 'GMM.001'), ('Black', 'GMM.012'), ('Weapon Cold Gray', 'GMM.010')]])
        + grid('gold', [825, 1225], [472], [
            [('Master Series002', 'GMM.002'), ('Master Series003', 'GMM.003')]])
        + grid('gold', [425, 825, 1225], [735], [
            [('Master Series004', 'GMM.004'), ('Master Series005', 'GMM.005'), ('Master Series006', 'GMM.006')]])),
    ('ɝ', grid('game1', GX, GY, [
        [('Beast Hide', 'GM.G010'), ('Carnage Red', 'GM.G003'), ('Bloody Tannery', 'GM.G011'), ('Dark Hide', 'GM.G012')],
        [('Twilight Violet', 'GM.G004'), ('Dusk Shadow Violet', 'GM.G005'), ('Ultramarine', 'GM.G006'), ('Arcane Blue', 'GM.G007')],
        [('Forged Iron', 'GM.G013'), ('Sunbright Yellow', 'GM.G002'), ('Warm Flesh', 'GM.G001'), ('Wasteland Dust', 'GM.G009')],
        [('Dark Green', 'GM.G008')]])
        + grid('game2', GX, GY, [
            [('Tomb Bone White', 'GM.G014'), ('Dragonbreath Crimson', 'GM.G015'), ('Forge Ember Orange', 'GM.G016'), ('Holy Light Yellow', 'GM.G017')],
            [('Skeleton Sand', 'GM.G019'), ('Adventurer Flesh', 'GM.G020'), ('Deep Sapphire Blue', 'GM.G021'), ('Glacial Cavern Blue', 'GM.G022')],
            [('Void Amethyst', 'GM.G025'), ('Worn Leather Tan', 'GM.G018'), ('Dungeon Moss Green', 'GM.G023'), ('Sump Olive Green', 'GM.G024')],
            [('Rustmail Brown', 'GM.G026'), ('Abyss Obsidian', 'GM.G027')]])),
    ('ɞ', [('game1', 'Radiant Gold', 'GM.G029', 990, 1475), ('game1', 'Hammered Copper', 'GM.G030', 1005, 1375),
           ('game1', 'Tin Can Steel', 'GM.G031', 1020, 1270), ('game2', 'Dragon Hoard Gold', 'GM.G032', 1158, 1385),
           ('game2', 'Mithril Silver', 'GM.G033', 1245, 1270)]),
]
RADIUS = {'ɞ': 16, 'ɜ': 30}


def sample(im, g, x, y):
    if g == 'ɛ':  # contrast pyramid: its middle face, between the lit and the shaded face
        px = [im.getpixel((i, j)) for i in range(x - 6, x + 6) for j in range(y - 20, y + 20)]
    else:
        r = RADIUS.get(g, 20)
        px = [im.getpixel((i, j)) for i in range(x - r, x + r) for j in range(y - r, y + r) if (i - x) ** 2 + (j - y) ** 2 < r * r]
    px.sort(key=sum)
    lo, hi = (0.4, 0.9) if g == 'ɞ' else (0.1, 0.8)  # the shaded metal spheres: their lit half, short of the highlight
    px = px[int(len(px) * lo):int(len(px) * hi)]  # drop stroke edges and the gloss highlight
    return '#%02x%02x%02x' % tuple(round(st.median(p[c] for p in px)) for c in range(3))


def write_raw(rows):
    src = open('data.js', encoding='utf-8').read()
    head, body, tail = re.match(r'(.*?const RAW=`)(.*?)(`;.*)', src, re.S).groups()
    for g, _ in GROUPS:
        block = '#' + g + '\n' + '\n'.join(f'{n}|{c}|{h}' for gg, n, c, h, *_ in rows if gg == g)
        pat = re.compile(r'(?m)^#' + g + r'\n(?:[^#\n][^\n]*\n?)*')
        if pat.search(body):
            body = pat.sub(lambda m: block + ('\n' if m.group(0).endswith('\n') else ''), body, count=1)
        else:
            body = body.rstrip('\n') + '\n' + block
    open('data.js', 'w', encoding='utf-8').write(head + body + tail)


def main():
    args, opt = [], {}
    it = iter(sys.argv[1:])
    for a in it:
        if a in ('--csv', '--sheet'):
            opt[a] = next(it)
        else:
            args.append(a)
    path = {k: next((p for p in args if s in p.rsplit('/', 1)[-1]), None) for k, s in CHARTS.items()}
    missing = [k for k, p in path.items() if not p]
    if missing:
        sys.exit('missing chart image(s): ' + ', '.join(missing))
    ims = {k: Image.open(p).convert('RGB') for k, p in path.items()}
    rows = [(g, n, c, sample(ims[ch], g, x, y), ch, x, y) for g, cells in GROUPS for ch, n, c, x, y in cells]
    write_raw(rows)
    print('wrote', len(rows), 'paints:', ', '.join(f'{g} {sum(r[0] == g for r in rows)}' for g, _ in GROUPS))
    if '--csv' in opt:
        with open(opt['--csv'], 'w', newline='', encoding='utf-8') as f:
            w = csv.writer(f)
            w.writerow(['group', 'name', 'code', 'hex', 'image', 'x', 'y'])
            w.writerows([g, n, c, h, path[ch].rsplit('/', 1)[-1], x, y] for g, n, c, h, ch, x, y in rows)
    if '--sheet' in opt:
        per = (len(rows) + 2) // 3
        sheet = Image.new('RGB', (3 * 400, 44 * per), 'white')
        d = ImageDraw.Draw(sheet)
        for i, (g, n, c, h, ch, x, y) in enumerate(rows):
            ox, oy = i // per * 400, i % per * 44
            sheet.paste(ims[ch].crop((x - 40, y - 40, x + 40, y + 40)).resize((42, 42)), (ox, oy))
            d.rectangle((ox + 46, oy, ox + 90, oy + 42), fill=h)
            d.text((ox + 96, oy + 15), f'{g} {n} {c} {h}', fill='black')
        sheet.save(opt['--sheet'])


if __name__ == '__main__':
    main()
