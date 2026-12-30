"""Check Two Thin Coats swatches against Duncan Rhodes' own wave charts, and set them from them.

Usage: python3 -I tools/ttc_chart_swatches.py <wave1.jpg> <wave2.jpg> <wave3.jpg> [--apply]

Sources: the Two Thin Coats conversion charts (Wave 1, Wave 2, 2023) and comparison chart (Wave 3, 2024) by Duncan
Rhodes Painting Academy / Trans Atlantis Games, in project files data/ttc-waves (images pulled out with pdfimages -j).
Each chart is a 6 x 10 grid of flat colour circles with a role badge in the middle. Circle centres come from the
circles found on the white page (columns and rows clustered, so a white circle that is not found still gets a centre),
and each colour is the most common colour in a ring around the badge. Names were read off the charts by eye.
Metallics, washes, glazes and varnishes are drawn as shaded spheres, so they are reported but never applied.
Most site swatches already came from these charts (median dE 1.9), so --apply only changes those more than 5 dE off.
Swatches are estimates.
"""
import re, sys
import numpy as np
from PIL import Image
from scipy import ndimage

W1 = """Berserker Red|Sanguine Scarlet|Demon Red|Dark Sun Yellow|Skulker Yellow|Yellow Flame
Marine Blue|Elysium Blue|Celestial Blue|Rust Orange|Fanatic Orange|Orange Flare
Wyvern Green|Emerald Green|Ethereal Green|Amethyst Rayne|Sorcerer's Cloak|Runic Purple
Doom Death Black|Death Reaper|Dungeon Stone Grey|Wizard Grey|Carcharodon Grey|White Star
Barbarian Brawn|Dwarven Skin|Elven Skin|Cuirass Leather|Boar Hide|Fur Cloak
Dragon Fang|Skeleton Legion|Vampire Fang|Griffon Claw|Ivory Tusk|Trooper White
Dust Bowl|Sandstone|Temple Stone|*Sir Coates Silver|*Plate Armour|*Mithril Blade
*Spartan Bronze|*Dragon's Gold|*Glistening Gold|Royal Cloak|Sword Hilt Burgundy|Glistening Gums
Cold Corpse Blue|Wolf Grey|Gravestone Blue|Scorched Earth|Ancient Forest|Wasteland Brown
*Oblivion Black Wash|*Battle Mud Wash|*Flesh Wash|*Orc Flesh Wash|*Necrosis Green Wash|*Archaic Sepia Wash"""
W2 = """Perisher Pink|Hot Pink|Neo Pink|Dread Red|Asmodeus Red|Evil Eye Red
Sentient Turquoise|Cursed Blue|Ray Gun Glow|Abyss Blue|Witching Hour Blue|Leviathan Blue
Orc Hide|Goblinoid Green|Troll Snot Green|Field Grey|Ranger Cloak|Kobold Grey
Fury Green|Gung-Ho Green|Green Beret|Hydra Green|Jade Green|Ghoul Green
Ashen Grey|Eidolon Grey|Rodent Grey|Noble Steed Brown|Dry Rust Brown|Satyr Brown
Gyzmo Fur|Manticore Ochre|Cerberus Brown|Argonaut Skin|Kronos Flesh|Ares Flesh
Druid Flesh|Paladin Flesh|Bard Skin|Hellspawn Red|Craven Yellow|Gigawatt Blue
Flaming Forge Orange|Talisman Green|Amulet Purple|*Dwarven Iron|*Battle Axe Brass|*Steampunk Copper
*Overlord Brass|*Top Brass|*Platinum Crown|*Red Glaze|*Yellow Glaze|*Blue Glaze
*Orange Glaze|*Green Glaze|*Purple Glaze|*Hellion Red Wash|*Tempest Blue Wash|*Magi Purple Wash"""
W3 = """Amphora Red|Emperor Red|Centurion Red|Red Rage|Apocalypse Sky|Inferno Orange
Panzer Yellow|Flak Gun Yellow|Ambush Yellow|Serpent Eye Yellow|Sun Bleach Yellow|Twin Suns Yellow
War Master Green|Traitor Green|Legion Green|Contagion Green|Zombie Rot|Pestilence Green
Oxidation Green|Antiquity Green|Mythic Turquoise|Eldar Robe|Relic Blue|Seafarer Blue
Faust Blue|Shadow Blue|Frost Blue|Von Evile Purple|Enchantress Purple|Spectral Purple
Incubus Purple|Enticing Purple|Decadent Purple|Scabbard Brown|Boot Strap Brown|Vambrace Brown
Cyber Pink|Elixir Green|Solar Flare|Ion Blue|Septic Green|Pale Skin
*Scarab Red|*Omega Blue|*Enchantment Blue|*Emperor's Purple|*Carapace Green|*Fire Opal
*Ancient Gold|*Doom Metal|*Chaos Bronze|*Blue Steel|*Heirloom Gold|*Bitz O'Tin
*Smoke Grey Wash|*Hazard Yellow Wash|*Aztec Turquoise Wash|*Bone Wash|*Satin Varnish|*Gloss Varnish"""
TTC_GROUPS = set('HNOJqzrȘșȚ')


def key(n):
    return re.sub(r'[^a-z]', '', n.lower().replace('’', "'"))


def centres(vals, n):
    vals = sorted(vals)
    groups = [[vals[0]]]
    for v in vals[1:]:
        (groups[-1].append(v) if v - groups[-1][-1] < 40 else groups.append([v]))
    assert len(groups) == n, (len(groups), n)
    return [int(np.median(g)) for g in groups]


def sample(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(int)
    W = a.shape[1]
    lab, _ = ndimage.label(ndimage.binary_fill_holes(np.abs(a - 255).sum(2) > 45))
    found = []
    for sl in ndimage.find_objects(lab):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if W * 0.04 < w < W * 0.07 and W * 0.04 < h < W * 0.07 and abs(w - h) < W * 0.006:
            found.append(((sl[0].start + sl[0].stop) / 2, (sl[1].start + sl[1].stop) / 2, w / 2))
    ys, xs = centres([f[0] for f in found], 10), centres([f[1] for f in found], 6)
    r = np.median([f[2] for f in found])
    yy, xx = np.mgrid[-int(r):int(r) + 1, -int(r):int(r) + 1]
    d = np.hypot(yy, xx)
    ring = (d > r * 0.5) & (d < r * 0.85)
    out = []
    for y in ys:
        for x in xs:
            px = a[int(y) - int(r):int(y) + int(r) + 1, int(x) - int(r):int(x) + int(r) + 1][ring]
            q = px // 12
            _, inv, cnt = np.unique(q[:, 0] * 10000 + q[:, 1] * 100 + q[:, 2], return_inverse=True, return_counts=True)
            out.append('#%02x%02x%02x' % tuple(int(v) for v in np.median(px[inv == cnt.argmax()], 0)))
    return out


def lab(h):
    rgb = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    xyz = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    f = [t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116 for t in xyz]
    return 116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])


def de(a, b):
    return round(sum((x - y) ** 2 for x, y in zip(lab(a), lab(b))) ** 0.5, 1)


def main(paths, apply=False):
    chart = {}
    for path, names in zip(paths, (W1, W2, W3)):
        for n, h in zip([n for row in names.split('\n') for n in row.split('|')], sample(path)):
            chart[key(n.lstrip('*'))] = (n.lstrip('*'), h, n.startswith('*'))
    s = open('data.js', encoding='utf-8').read()
    a0, b0 = s.index('`') + 1, s.index('`;')
    lines = s[a0:b0].split('\n')
    g, n, seen = None, 0, set()
    print('group|name|site|chart|dE')
    for i, l in enumerate(lines):
        if l.startswith('#'):
            g = l[1:]
            continue
        p = l.split('|')
        if g not in TTC_GROUPS or len(p) < 3 or key(p[0]) not in chart:
            continue
        name, h, shaded = chart[key(p[0])]
        seen.add(key(p[0]))
        print('|'.join((g, p[0], p[2].lower(), h, str(de(p[2].lower(), h)))) + (' (report only)' if shaded else ''))
        if apply and not shaded and de(p[2].lower(), h) > 5:
            p[2] = h
            lines[i] = '|'.join(p)
            n += 1
    print('on the charts, not matched on the site:', ', '.join(v[0] for k, v in chart.items() if k not in seen))
    if apply:
        open('data.js', 'w', encoding='utf-8').write(s[:a0] + '\n'.join(lines) + s[b0:])
        print(n, 'Two Thin Coats swatches set from the wave charts')


if __name__ == '__main__':
    main(sys.argv[1:4], '--apply' in sys.argv[4:])
