"""Append the Mr. Hobby side ranges that tools/add_mr_hobby.py left out to data.js.

Usage: python3 -I tools/add_mr_hobby_more.py <Mr.HOBBY CATALOGUE 2024-2025.pdf> [--check out.png] [--dry]
Needs Pillow and poppler (pdftoppm).

Source: the Mr. Hobby Catalogue 2024-2025 (owner upload, 2026-11-03, again 2026-11-30). Swatches are the median
of each printed colour sample (rendered at 200 dpi), so they are estimates of print, like the main Mr. Hobby ranges.
Positions are in PDF points, read from `pdftotext -bbox` (cell label = top-left corner of each cell).
Names and codes are as printed. Gundam Color codes are not printed in the cells (CID font), so they are numbered
in the catalogue's own order inside each printed code range (UG01-17, UG18-23, HUG01-09, HUG101-108, HUG201-208,
HUG301-308, XHUG01-13, HMS01-08). Colour Modulation paints carry their set code (CS581-CS584).
Left out: the clear white and smooth pearl top coats (CL-06, CL-09, HMS-07/08), GX clears/metallics (GX101-122, GX201-218, printed without names), Mr. Weathering Color (photos only),
weathering pastes and gouache, Soft Vinyl colours, markers, sprays, clears and thinners.

Groups: 'Ǭ' Mr. Color GX & Specials, 'ǭ' Mr. Color Super/Ultra Metallic (metal), 'Ǯ' Mr. Crystal Color (pearl),
'ǯ' Lascivus (figure skin colours), 'Ǳ' Color Modulation, 'ǲ' Gundam Color (Mr. Color), 'ǳ' Aqueous Gundam Color,
'Ǵ' Acrysion Base & Brush colours, 'ǵ' Aqueous Hobby Color extras (Classy'n Dressy, pearl, silver, primaries).
"""
import os, statistics as st, subprocess, sys, tempfile
from PIL import Image, ImageDraw

DPI = 200
K = DPI / 72


def grid(code_fmt, nums, names, left, top, dx, dy=0, per_row=99):
    out = []
    for i, (n, nm) in enumerate(zip(nums, names)):
        if nm is None:
            continue
        out.append((code_fmt % n, nm, left + (i % per_row) * dx, top + (i // per_row) * dy))
    return out

# (page, group, rect relative to the anchor (x0, y0, x1, y1), entries [(code, name, ax, ay)])
SECTIONS = []
def sec(page, grp, rect, entries):
    SECTIONS.append((page, grp, rect, entries))

CELL = (14, 2, 38, 18)          # small Mr. Color cells: label at top-left, sample to its right
# Page 2: Mr. Color GX and the Mr. Color side lines
sec(2, 'Ǭ', (14, 2, 50, 20), grid('GX-%d', [1, 2, 3, 4], ['Cool White', 'Ueno Black', 'Harmann Red', 'Chiara Yellow'], 949, 63, 55.3)
    + grid('GX-%d', [5, 6], ['Susie Blue', 'Morrie Green'], 949, 103, 55.3))
sec(2, 'Ǭ', CELL, grid('CR-%d', [1, 2, 3], ['Primary Cyan', 'Primary Magenta', 'Primary Yellow'], 179, 488, 42.4))
sec(2, 'ǭ', (14, 2, 46, 18), grid('UM-%02d', [1, 2], ['Ultra Silver', 'Ultra Gold'], 203, 560, 51))
sec(2, 'ǭ', CELL, grid('SM-%d', range(201, 207), ['Super Fine Silver 2', 'Super Gold 2', 'Super Iron 2', 'Super Stainless 2',
    'Super Titanium 2', 'Super Chrome Silver 2'], 311, 521, 44)
    + grid('SM-%d', range(207, 213), ['Super Rich Gold', 'Super Duralumin', 'Super Copper', 'Super Pink Gold', 'Super Red Gold',
    'Super Matt Aluminum'], 311, 557, 44))
sec(2, 'Ǭ', (18, 2, 52, 18), grid('CRE-%02d', [1, 2, 3], ['Cranberry Red Pearl', 'Cerulean Blue', 'British Green'], 409, 614, 55.3))
sec(2, 'Ǭ', (18, 2, 52, 18), grid('CV-%02d', [1, 2, 3], ['Velvet Red', 'Velvet Blue', 'Velvet Green'], 410, 698, 55.4))
sec(2, 'Ǭ', (18, 2, 52, 18), grid('CA-%02d', range(1, 6), ['Gray Tone 1', 'Gray Tone 2', 'Gray Tone 3', 'Gray Tone 4', 'Carbon Gray'],
    299, 773, 55.4))
# Mr. Crystal Color: two-tone ovals (left half over white, right over black); sample the half over white.
sec(2, 'Ǯ', (8, 24, 24, 44), grid('XC-%02d', range(1, 9), ['Diamond Silver', 'Topaz Gold', 'Ruby Red', 'Amethyst Purple',
    'Sapphire Blue', 'Tourmaline Green', 'Turquoise Green', 'Moonstone Pearl'], 646, 691, 66))
# Page 4: Little Armory gun colours and Lascivus
sec(4, 'Ǭ', (16, -8, 48, 4), grid('LAC-%d', [101, 102, 103], ['Alumite Black', 'Parker Gun Metallic', 'Stainless Silver'], 319, 79, 53.3)
    + grid('LAC-%d', [104, 105, 106], ['Blued Gun Metallic', 'Flat Dark Earth 1', 'Flat Dark Earth 2'], 319, 122, 53.3))
sec(4, 'ǯ', (16, 2, 50, 20), grid('CL-%02d', range(1, 7), ['White Peach', 'Cocoa Milk', 'Clear Pale Red', 'Clear Pale Orange',
    'Clear Pale Brown', None], 839.5, 117, 55.3)
    + grid('CL-%02d', [7, 8, 9], ['Rosy Peach', 'Nuts White', None], 839.5, 151, 55.3)
    + grid('CL-%d', range(101, 107), ['Blonde', 'Copper Brown', 'Black Hair', 'Pink Purple', 'Lilac', 'Icy White'], 839.5, 185, 55.3)
    + grid('CL-%d', range(107, 112), ['Flaxen', 'Pale Blue-Green', 'Lime Green', 'Scarlet', 'Azure'], 839.5, 219, 55.3))
# Bishoujo Figure Flesh Set (CS551), four colours sold only in the set
sec(4, 'ǯ', (14, -16, 40, -4), [('CS551', 'Pale Orange', 994, 794), ('CS551', 'Carrot Orange', 1033, 794),
    ('CS551', 'Milky Peach', 1072, 794), ('CS551', 'Coral Pink', 1120, 794)])
# Page 8: Acrysion Base Color and Acrysion for brush painting (Classy'n Dressy)
sec(8, 'Ǵ', (16, 2, 50, 16), grid('BN-%02d', range(1, 7), ['Base White', 'Base Gray', 'Base Red', 'Base Yellow', 'Base Blue',
    'Base Green'], 139, 557, 55.6))
sec(8, 'Ǵ', (16, -22, 52, -10), grid('NF-%02d', range(1, 6), ['Strawberry Pink', 'Milky Coral', 'Creamy Beige', 'Grass Green',
    'Mint Blue'], 194, 627, 55.6) + grid('NF-%02d', range(6, 10), ['Cassis Pink', 'Wine Red', 'Grayish Purple', 'Antique Gold'],
    249.6, 676, 55.6))
# Page 6: Aqueous Hobby Color extras
sec(6, 'ǵ', (14, -20, 46, -8), [('HCD-%02d' % (i + 1), n, 784 + 55.5 * i, 125) for i, n in enumerate(
    ['Lavender', 'Tulip', 'Sakura', 'Ginsenka', 'Mimosa', 'Clover', 'Blue Star'])]
    + [('H-151', 'White Pearl', 679, 237), ('HSM-01', 'Super Fine Silver', 944, 237), ('HSM-02', 'Super Fine Gold', 1000, 237)])
sec(6, 'ǵ', CELL, grid('HCR-%d', [1, 2, 3], ['Primary Cyan', 'Primary Magenta', 'Primary Yellow'], 629, 467, 52.6))
# Page 10: Color Modulation sets (sample to the left of each name)
CM = [('CS581', 'Olive Drab 2', 705, 103), ('CS581', 'OD Highlight 1', 768, 103), ('CS581', 'OD Highlight 2', 705, 130),
      ('CS581', 'OD Shadow', 768, 130), ('CS582', 'Dark Yellow', 889, 103), ('CS582', 'DY Highlight 1', 952, 103),
      ('CS582', 'DY Highlight 2', 889, 130), ('CS582', 'DY Shadow', 952, 130), ('CS583', 'German Gray', 1072, 103),
      ('CS583', 'GG Highlight 1', 1135, 103), ('CS583', 'GG Highlight 2', 1072, 130), ('CS583', 'GG Shadow', 1135, 130),
      ('CS584', 'RG CM Base', 705, 186), ('CS584', 'RG Highlight 1', 768, 186), ('CS584', 'RG Highlight 2', 705, 213),
      ('CS584', 'RG Shadow', 768, 213)]
sec(10, 'Ǳ', (-24, -6, -4, 12), CM)
# Page 12: Gundam Color (Mr. Color) and Aqueous Gundam Color; anchor = first word of the name
UG = ['MS White', 'MS Blue', 'MS Yellow', 'MS Red', "U.N.T.'s MS Gray", 'MS Green', 'MS Deep Green', 'MS Purple', "Zeon's MS Gray",
      "MS Char's Pink", "MS Char's Red", 'MS Sazabi Red', "A.E.U.G.'s MS Blue", 'MS Light Blue', 'MS Phantom Gray', 'MS Titans Blue 1',
      'MS Titans Blue 2']
ANIME = ['RX-78 White Ver. Anime', 'RX-78 Blue Ver. Anime', 'RX-78 Red Ver. Anime', 'RX-78 Yellow Ver. Anime',
         'MS-06S Red Ver. Anime', 'MS-06S Pink Ver. Anime']
GUND = (22, -22, 50, -8)
pos = [(627 + 54.8 * (i % 10), 187 + 42.5 * (i // 10)) for i in range(30)]
sec(12, 'ǲ', GUND, [('UG-%02d' % (i + 1), n, *pos[i]) for i, n in enumerate(UG)]
    + [('UG-%02d' % (i + 18), n, *pos[17 + i]) for i, n in enumerate(ANIME)])
HUG = [('HUG-%02d' % (i + 1), n) for i, n in enumerate(['RX-78-2 Gundam White', 'RX-78-2 Gundam Blue', 'RX-78-2 Gundam Yellow',
       'RX-78-2 Gundam Red', 'Pink for Char Aznable', 'Red for Char Aznable', 'MS Phantom Gray', 'MS Titans Blue 1', 'MS Titans Blue 2'])]
HUG += [('HUG-%d' % (101 + i), n) for i, n in enumerate(['Sword Strike Blue', 'Launcher Strike Green', 'Strike Rouge Pink',
        'Deactive White', 'Deactive Gray', 'Deactive Black', 'Freedom Blue', 'Justice Pink'])]
HUG += [('HUG-%d' % (201 + i), n) for i, n in enumerate(['Sword Impulse Red', 'Blast Impulse Green', 'Sky Blue for Yzak Jule',
        'Pink for Lunamaria Hawke', 'Purple for Rey Za Burrel', 'Destiny Red', 'Live Concert Pink', 'Orange for Heine Westenfluss'])]
HUG += [('HUG-%d' % (301 + i), n) for i, n in enumerate(['Rising Freedom Blue', 'Immortal Justice Red', 'Black Knight Squad Black',
        'Gyan Strom (Agnes Custom) Blue', 'Mighty Strike Freedom Dark Blue', 'Infinite Justice Type II Red', 'Duel Blitz Blue Gray',
        'Lightning Buster White'])]
rows = [9, 8, 8, 8]
hp = []
for r, n in enumerate(rows):
    hp += [(627 + 54.8 * i, 413 + 42.4 * r) for i in range(n)]
XH = ['Gundam Aerial Blue', 'Gundam Aerial White', 'Gundam Aerial Gray', 'Gundam Lfrith Pink', 'Gundam Lfrith Gray', None,
      'Darilbalde Red', 'Gundam Pharact Gray', 'Michaelis Purple', 'Beguir-Pente Violet', 'Gundam Lfrith Ur Green',
      'Gundam Lfrith Thorn Brown', 'Gundam Aerial Rebuild Blue']
xp = [(787 + 55.4 * (i % 7), 592 + 42 * (i // 7)) for i in range(13)]
HMS = ['Body Color A', 'Body Color B', 'Body Color C', 'Clear Pale Red', 'Clear Pale Orange', 'Clear Pale Brown', None, None]
mp = [(948 + 55 * (i % 4), 706 + 42 * (i // 4)) for i in range(8)]
sec(12, 'ǳ', GUND, [(c, n, *hp[i]) for i, (c, n) in enumerate(HUG)]
    + [('XHUG-%02d' % (i + 1), n, *xp[i]) for i, n in enumerate(XH) if n]
    + [('HMS-%02d' % (i + 1), n, *mp[i]) for i, n in enumerate(HMS) if n])

ORDER = ['Ǭ', 'ǭ', 'Ǯ', 'ǯ', 'Ǳ', 'ǲ', 'ǳ', 'Ǵ', 'ǵ']


def render(pdf, page, tmp):
    png = os.path.join(tmp, f'p{page}.png')
    if not os.path.exists(png):
        subprocess.run(['pdftoppm', '-f', str(page), '-l', str(page), '-r', str(DPI), '-png', '-singlefile', pdf, png[:-4]],
                       check=True, stderr=subprocess.DEVNULL)
    return Image.open(png).convert('RGB')


def main(pdf, *opt):
    tmp = tempfile.mkdtemp()
    got = {g: [] for g in ORDER}
    checks = []
    for page, grp, (x0, y0, x1, y1), entries in SECTIONS:
        im = render(pdf, page, tmp)
        for code, name, ax, ay in entries:
            box = [round((ax + x0) * K), round((ay + y0) * K), round((ax + x1) * K), round((ay + y1) * K)]
            px = [im.getpixel((x, y)) for x in range(box[0], box[2], 2) for y in range(box[1], box[3], 2)]
            h = '#%02x%02x%02x' % tuple(round(st.median(v)) for v in zip(*px))
            got[grp].append(f'{name}|{code}|{h}')
            checks.append((page, box, name, h))
    if '--check' in opt:
        out = opt[opt.index('--check') + 1]
        tiles = []
        for page, box, name, h in checks:
            im = render(pdf, page, tmp)
            b = [box[0] - 30, box[1] - 30, box[2] + 30, box[3] + 30]
            t = im.crop(b).resize((140, 100))
            d = ImageDraw.Draw(t)
            sx, sy = 140 / (b[2] - b[0]), 100 / (b[3] - b[1])
            d.rectangle([30 * sx, 30 * sy, (box[2] - b[0]) * sx, (box[3] - b[1]) * sy], outline='magenta', width=2)
            c = Image.new('RGB', (140, 130), 'white'); c.paste(t, (0, 0))
            ImageDraw.Draw(c).rectangle([0, 100, 30, 130], fill=h); ImageDraw.Draw(c).text((34, 108), name[:22], fill='black')
            tiles.append(c)
        cols = 10
        sheet = Image.new('RGB', (cols * 142, ((len(tiles) + cols - 1) // cols) * 132), 'white')
        for i, t in enumerate(tiles):
            sheet.paste(t, ((i % cols) * 142, (i // cols) * 132))
        sheet.save(out)
    block = []
    for g in ORDER:
        block += ['#' + g] + got[g]
    if '--dry' in opt:
        print('\n'.join(block)); return
    s = open('data.js', encoding='utf-8').read()
    assert '\n#Ǭ\n' not in s, 'already added'
    i = s.index('`;')
    s = s[:i].rstrip('\n') + '\n' + '\n'.join(block) + s[i:]
    open('data.js', 'w', encoding='utf-8').write(s)
    print('added', sum(len(v) for v in got.values()), {g: len(v) for g, v in got.items()})


if __name__ == '__main__':
    main(*sys.argv[1:])
