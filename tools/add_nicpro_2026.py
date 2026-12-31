"""Add the NicPro Model Paint colours from NicPro's newer sets (data.js groups ɐ-ɖ) and NicPro's boxed sets (SG_SETS).

Usage: python3 -I tools/add_nicpro_2026.py <chart images...> [--sheet check.png] [--csv sampled.csv]
Needs Pillow. Rerunnable: our groups and NicPro sets are replaced in place, so a second run changes nothing.

Sources: the colour-chart image of each set on nicpro.com (Shopify product images, cdn.shopify.com/s/files/1/0135/8731/6793/files/
<name>), fetched 2026-12-31 and kept in project files data/nicpro/2026/. A chart is found among the arguments by its file name.
Swatch = median of a disc on the chart swatch, leaving out the brightest pixels (gloss highlight); for the Fast Contrast cubes, the
left (mid-tone) face. Every colour is an estimate from a product image. NicPro prints no codes on its charts, so code is empty.

Only colours whose name is not already on the site under NicPro are added. A colour on several charts is sampled from the 100
Colors chart where it is there (it agrees with the existing swatches), else from the first chart listed. Same paint, other spelling, so not added: 'Gynmetal',
'BLACK', 'Emerald green', the 100 set's Neon Green/Orange/Magenta (the Fluorescent paints), the workflow sets' Gold, Silver,
Gunmetal and Bronze (Metallic ...). Fixed spellings: 'light Violet' -> Light Violet, 'Black Templa' -> Black Templar.
The Fast Contrast range is its own paint type, so its names are kept even where an opaque Model Paint has the same name.
Left out: thinners, varnishes, Metal Medium, Gray Primer, the Enamel-Like Gloss car paint sets.
"""
import csv, os, re, sys, statistics as st
from PIL import Image, ImageDraw

GROUPS = {  # char: (label, PT_G type or None, metallic)
    'ɐ': ('Model Paint: newer sets', None, False),
    'ɑ': ('Model Paint Wash & Shade', 'wash', False),
    'ɒ': ('Model Paint Fluorescent', 'fx', False),
    'ɓ': ('Model Paint Metallic: newer sets', None, True),
    'ɔ': ('Special Color: newer sets', 'tech', False),
    'ɖ': ('Fast Contrast', 'con', False),
}
OLD = 'ƑƒƓƔ'


def grid(y, xs, names):
    return [(n, x, y) for x, n in zip(xs, names) if n]


X100 = [81, 183, 288, 390, 492, 597, 699, 801, 906, 1008, 1110, 1212, 1317, 1419, 1522]
SMEAR = [225, 585, 915, 1268]
# chart key (part of the file name): (kind, disc radius, [(group, name, x, y)])  group None = already on the site, sampled to compare.
CHARTS = {
    '8f722e00': ('dome', 22, [  # 100 Colors set
        *[(g, n, x, y) for y, row in [
            (322, ['White', 'Ivory', 'Pale Grey Blue', 'Pale Green Grey', 'Skin Tone', '+Pale Sand', 'Buff', 'Lemon Yellow',
                   'Medium Flesh Tone', 'Medium Yellow', 'Ochre', 'Sunny Skin Tone', 'Orange', 'Vermilion', 'Red']),
            (498, ['+Coral Rose', 'Pink', 'Magenta', '+Dusky Rose', '+Light Violet', 'Purple', 'Lavender', 'Royal Purple',
                   '+Midnight Purple', 'Dark Prussian Blue', 'Prussian Blue', '+Medium Blue', 'Navy Blue', 'Ultramarine Blue', 'Cobalt Blue']),
            (672, ['Sky Blue', 'Sunrise Blue', 'Grey Blue', '+Ghost Green', 'Turquoise', '+Blue Green', 'Emerald Green', 'Grass Green',
                   'Lime Green', '+Goblin Green', 'Olive Green', 'Flat Green', 'Dark Green', 'Gunship Green', 'Black Green']),
            (849, ['Flat Flesh', 'Desert Sand', 'Bone White', 'Dark Beige', '+Beige', '+Middle Stone', 'Khaki', 'Green Brown',
                   'US Olive Drab', 'Military Green', 'Green Grey', 'Leather Brown', 'Cork Brown', 'Earth Brown', '+Field Drab']),
            (1022, ['Orange Brown', 'Red Leather', '+Carmine Red', 'Deep Red', 'Gory Red', 'Burnt Sienna', 'Saddle Brown', 'Burnt Umber',
                    'Black Red', 'Camo Black Brown', 'Chocolate Brown', '+Medium Brown', 'Black', 'German Gray', 'Natural Gray']),
            (1196, ['Deck Tan', 'White Grey', 'Silver Grey', 'Gray', 'Sky Grey'])]
          for x, n in zip(X100, row) for g, n in [('ɐ', n[1:]) if n[0] == '+' else (None, n)]],
        *[(None, 'Metallic ' + n, x, 1196) for x, n in zip([597, 711, 828, 945, 1059, 1176, 1290, 1404],
                                                           ['Gunmetal', 'Chainmail', 'Tinny Tin', 'Copper', 'Brass', 'Bronze', 'Gold', 'Silver'])],
        (None, 'Neon Green', 72, 1430), (None, 'Neon Orange', 165, 1430), (None, 'Neon Magenta', 255, 1430),
        (None, 'Fresh Blood', 372, 1430), (None, 'Orange Rust', 462, 1430), ('ɔ', 'Wood Effect', 549, 1430), ('ɔ', 'Dark Rust', 636, 1430),
        ('ɑ', 'Blue Wash', 753, 1430), (None, 'Flesh Wash', 834, 1430), (None, 'Umber Wash', 918, 1430), (None, 'Sepia Wash', 999, 1430), (None, 'Black Wash', 1080, 1430),
        (None, 'Gloss Black', 1194, 1430)]),
    'be7c772e': ('dome', 30, [('ɒ', 'Fluorescent ' + n, x, y) for n, x, y in  # 8 Colors Fluorescent
                              grid(687, [153, 534, 915, 1293], ['Yellow', 'Orange', 'Magenta', 'Red'])
                              + grid(882, [153, 534, 915, 1293], ['Pink', 'Blue', 'Green', 'Purple'])]),
    '71RZOxaxRcL': ('dome', 40, [(None if n in ('Flesh', 'Umber', 'Sepia', 'Black', 'Blue') else 'ɑ', n + ' Wash', x, y) for n, x, y in  # 10 Wash
                                 grid(765, [243, 576, 921, 1248], ['Yellow', 'Red', 'Violet', 'Blue'])
                                 + grid(1041, [243, 573, 918, 1248], ['Green', 'Flesh', 'Umber', 'Sepia'])
                                 + grid(1317, [402, 747], ['Black', 'Grey'])]),
    '71qDwhvsBkL': ('smear', 20, [('ɓ' if n in ('Deep Gold', 'Sahara Gold') else None, 'Metallic ' + n, x, y) for n, x, y in  # 10 Metallic
                                  grid(820, SMEAR, ['Gold', 'Silver', 'Chainmail', 'Gunmetal'])
                                  + grid(1045, SMEAR, ['Deep Gold', 'Sahara Gold', 'Bronze', 'Brass']) + grid(1295, [435, 780], ['Tinny Tin', 'Copper'])]),
    '71-yi-0gA-L': ('dome', 30, [  # 18 Medieval Figure Basics
        ('ɐ', 'Royal Blue', 177, 654), ('ɐ', 'English Uniform', 750, 654), ('ɐ', 'Stone Grey', 1317, 654),
        ('ɐ', 'Dark Crimson', 177, 946), ('ɓ', 'Antique Bronze', 465, 1239)]),
    '71S8x9Z54xL': ('dome', 30, [  # 18 U.S. Figure Basics
        ('ɐ', 'Yellow Ochre', 1032, 351), ('ɐ', 'Flat Red', 462, 648), ('ɐ', 'Azure Blue', 1035, 648), ('ɐ', 'Flat Blue', 1320, 648),
        ('ɐ', 'Refractive Green', 462, 945), ('ɐ', 'Flat Brown', 747, 945)]),
    '71qB9bJlylL': ('smear', 20, [('ɐ', 'Iraqi Sand', 585, 820), ('ɐ', 'Olive Drab', 585, 1045), (None, 'Sunny Skin Tone', 225, 820),
                                  (None, 'Green Grey', 915, 820), (None, 'Khaki', 225, 1045)]),  # 10 WWII U.S.
    '71_SmPlNf3L': ('smear', 20, [(None if n in ('Coral Rose', 'Dusky Rose') else 'ɐ', n, x, y) for n, x, y in  # 10 Face & Skin Tones
                                  grid(820, SMEAR, ['Pale Flesh', 'Fair Skin Tone', 'Natural Skin Tone', 'Coral Rose'])
                                  + grid(1045, SMEAR, ['Dusky Rose', 'Sunny Flesh Tone', 'Golden Brown Flesh', 'Deep Tan Flesh'])
                                  + grid(1295, [435, 780], ['Mocha Brown', 'Chestnut Brown'])]),
    '71H5fMu9ekL': ('dome', 30, [  # 18 Wargame Special
        ('ɐ', 'Dark Flesh', 546, 567), ('ɐ', 'Fuchsia Pink', 741, 567), ('ɐ', 'Blue Violet', 1131, 567), ('ɐ', 'Blue Grey Pale', 354, 807),
        (None, 'Pale Grey Blue', 0, 0)]),
    '71a4J8ws-6L': ('smear', 20, [(None if n in ('Leather Brown', 'Chocolate Brown', 'Orange Brown', 'Black') else 'ɐ', n, x, y) for n, x, y in
                                  grid(820, SMEAR, ['Leather Brown', 'Umber Brown', 'Olive Khaki', 'Chocolate Brown'])  # 10 Wood & Leather
                                  + grid(1045, SMEAR, ['Dark Sand', 'Flat Earth', 'Orange Brown', 'Black'])
                                  + grid(1295, [435, 780], ['Mahogany Brown', 'Smoked Brown'])]),
    '71P3pMVLdqL': ('dome', 26, [  # 36 Colors Advanced (workflow): base, layer, shade, contrast-style
        ('ɐ', 'Sunset Ochre', 627, 308), ('ɐ', 'Night Violet', 1359, 308), ('ɐ', 'Warm Gray', 384, 510), ('ɐ', 'Combat Olive', 627, 510),
        ('ɐ', 'Warm Flesh', 138, 711), ('ɐ', 'Dark Brown', 627, 711),
        ('ɑ', 'Nuln Oil', 387, 917), ('ɑ', 'Earth', 630, 917), ('ɑ', 'Sepia', 873, 917), ('ɑ', 'Flesh', 1116, 917), ('ɑ', 'Green', 1359, 917),
        ('ɖ', 'Mage Purple', 'cube96', 627, 1118), ('ɖ', 'Skeleton Horde', 'cube96', 1116, 1118), ('ɖ', 'Black Templar', 'cube96', 1359, 1118),
        ('ɐ', 'Bone Sand', 138, 1320), ('ɐ', 'Bright Yellow', 342, 1320), ('ɐ', 'Flame Orange', 546, 1320), ('ɐ', 'Scarlet Red', 747, 1320),
        ('ɐ', 'Thunder Blue', 951, 1320), ('ɐ', 'Vivid Green', 1155, 1320)]),
    '71Ym2cwnhOL': ('cube', 162, [('ɖ', n, x, y) for n, x, y in  # 30 Colors Fast Contrast
                                  grid(351, [159, 396, 630, 864, 1101, 1335], ['Pure White', 'True Yellow', 'Orange', 'Orange Red', 'True Red', 'Bright Red'])
                                  + grid(586, [159, 396, 630, 864, 1101, 1335], ['Crimson Red', 'Dark Burgundy', 'Rose Pink', 'Purple', 'Dark Blue', 'Navy Blue'])
                                  + grid(824, [159, 396, 630, 864, 1101, 1335], ['Royal Blue', 'True Blue', 'Teal', 'Dark Green', 'Bright Green', 'Olive Green'])
                                  + grid(1059, [159, 396, 630, 864, 1101, 1335], ['Bone White', 'Skin Tone', 'Deep Skin', 'Ochre', 'Leather Brown', 'Dark Brown'])
                                  + grid(1299, [159, 396, 630, 864, 1101, 1335], ['Desolate Brown', 'Light Grey', 'Stone Grey', 'Black', 'Silver', 'Gold'])]),
    '71x0JC1w1CL': ('cube', 207, [('ɖ', 'Brown', 393, 1203)]),  # 18 Colors Fast Contrast
}
NAMES_ONLY = {  # charts read for set lists only
    '71C1yQuYZyL': '72 Colors', '792bd6c4': '50 Colors', '71jbaoXVRaL': '36 Colors', '71XlC8zqddL': '30 Colors', '71nziMRXtcL': '24 Colors',
    '71WTJzIptGL': '18 Colors', '71FJ1WkelrL': '12 Colors Starter', '715GMB7dNlL': '20 Colors Starter', '61CnLfjbn2L': '12 Colors Fast Contrast'}

P = 'https://www.nicpro.com/products/'
BASE24 = ['White', 'Skin Tone', 'Buff', 'Lemon Yellow', 'Ochre', 'Orange', 'Red', 'Magenta', 'Purple', 'Navy Blue', 'Ultramarine Blue', 'Sky Blue',
          'Olive Green', 'Grass Green', 'Dark Green', 'Burnt Sienna', 'Burnt Umber', 'Earth Brown', 'Gray', 'Black']
MET4 = ['Metallic Gunmetal', 'Metallic Bronze', 'Metallic Gold', 'Metallic Silver']
WASH4 = ['Flesh Wash', 'Umber Wash', 'Sepia Wash', 'Black Wash']
MP = 'ƑƒƓƔɐɑɒɓɔ'
SETS = [  # (name, groups, product handle, extra, paints)
    ('Model Paint 100 Colors Set', MP, 'nicpro-100-colors-model-paint-set-with-10-thinners-5-specialty-bottles-20ml-ready-to-use-acrylic-modeling-paints-matte-metallic-wash-neon-effects-miniature-paint-kit-for-models-dioramas',
     'plus 10 thinners, gloss, satin and matte varnish and metal medium', None),
    ('Model Paint 80 Colors Set', MP, 'nicpro-80-colors-model-paint-set-with-8-thinners-5-specialty-bottles-20ml-ready-to-use-acrylic-modeling-paints-matte-metallic-wash-effect-miniature-paint-kit-for-models-scale-figure-dioramas',
     'plus 8 thinners, gloss, satin and matte varnish and metal medium', None),
    ('Model Paint 72 Colors Set', MP, 'nicpro-72-colors-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-beginner-professional-on-model-figure-terrains-with-6-thinner',
     'plus 6 thinners', ['White', 'Ivory', 'Skin Tone', 'Medium Flesh Tone', 'Buff', 'Lemon Yellow', 'Medium Yellow', 'Ochre', 'Sunny Skin Tone', 'Orange', 'Vermilion', 'Red',
                         'Pink', 'Magenta', 'Lavender', 'Purple', 'Royal Purple', 'Dark Prussian Blue', 'Prussian Blue', 'Navy Blue', 'Ultramarine Blue', 'Cobalt Blue', 'Sky Blue', 'Sunrise Blue',
                         'Grey Blue', 'Turquoise', 'Emerald Green', 'Olive Green', 'Military Green', 'Grass Green', 'Dark Green', 'Black Green', 'US Olive Drab', 'Green Grey', 'Flat Green', 'Lime Green',
                         'Khaki', 'Bone White', 'Desert Sand', 'Flat Flesh', 'Green Brown', 'Leather Brown', 'Earth Brown', 'Cork Brown', 'Orange Brown', 'Burnt Sienna', 'Saddle Brown', 'Burnt Umber',
                         'Chocolate Brown', 'Deep Red', 'Gory Red', 'Black Red', 'Deck Tan', 'White Grey', 'Silver Grey', 'Sky Grey', 'Gray', 'Natural Gray', 'German Gray', 'Black',
                         'Metallic Gunmetal', 'Metallic Chainmail', 'Metallic Tinny Tin', 'Metallic Copper', 'Metallic Brass', 'Metallic Bronze', 'Metallic Gold', 'Metallic Silver'] + WASH4),
    ('Model Paint 50 Colors Set', MP, 'nicpro-50-colors-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-beginner-professional-on-model-scale-figure-crafts-with-5-thinner',
     'plus 5 thinners', ['White', 'Deck Tan', 'Skin Tone', 'Medium Flesh Tone', 'Pink', 'Buff', 'Lemon Yellow', 'Medium Yellow', 'Ochre', 'Orange',
                         'Red', 'Magenta', 'Purple', 'Royal Purple', 'Dark Prussian Blue', 'Navy Blue', 'Ultramarine Blue', 'Cobalt Blue', 'Sky Blue', 'Grey Blue',
                         'Turquoise', 'Olive Green', 'Grass Green', 'Dark Green', 'US Olive Drab', 'Lime Green', 'Khaki', 'Bone White', 'Desert Sand', 'Leather Brown',
                         'Earth Brown', 'Orange Brown', 'Burnt Sienna', 'Burnt Umber', 'Deep Red', 'Gory Red', 'Gray', 'Natural Gray', 'German Gray', 'Black',
                         'Metallic Gunmetal', 'Metallic Chainmail', 'Metallic Copper', 'Metallic Bronze', 'Metallic Gold', 'Metallic Silver'] + WASH4),
    ('Model Paint 36 Colors Set', MP, 'nicpro-36-colors-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-beginner-professional-on-model-scale-figure-crafts-with-4-thinner',
     'plus 4 thinners', ['White', 'Skin Tone', 'Medium Flesh Tone', 'Pink', 'Buff', 'Lemon Yellow', 'Medium Yellow', 'Ochre', 'Orange', 'Red', 'Magenta', 'Purple',
                         'Navy Blue', 'Ultramarine Blue', 'Cobalt Blue', 'Sky Blue', 'Grey Blue', 'Turquoise', 'Olive Green', 'Grass Green', 'Dark Green', 'US Olive Drab',
                         'Bone White', 'Desert Sand', 'Leather Brown', 'Earth Brown', 'Orange Brown', 'Burnt Sienna', 'Burnt Umber', 'Deep Red', 'Gray', 'Black'] + MET4),
    ('Model Paint 30 Colors Set', MP, 'nicpro-30-colors-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-beginner-professional-on-model-scale-figure-crafts-with-3-thinner',
     'plus 3 thinners', ['White', 'Skin Tone', 'Buff', 'Lemon Yellow', 'Ochre', 'Medium Yellow', 'Orange', 'Red', 'Pink', 'Magenta', 'Purple', 'Navy Blue', 'Ultramarine Blue',
                         'Cobalt Blue', 'Sky Blue', 'Turquoise', 'Olive Green', 'Grass Green', 'Dark Green', 'Deep Red', 'Burnt Sienna', 'Burnt Umber', 'Earth Brown', 'Bone White',
                         'Gray', 'Black'] + MET4),
    ('Model Paint 24 Colors Set', MP, 'nicpro-24-colors-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-beginner-professional-on-model-scale-figure-crafts-with-2-thinner',
     'plus 2 thinners', BASE24 + MET4),
    ('Model Paint 18 Colors Set', MP, 'nicpro-18-colors-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints', 'plus a thinner',
     ['White', 'Skin Tone', 'Buff', 'Lemon Yellow', 'Ochre', 'Orange', 'Red', 'Purple', 'Ultramarine Blue', 'Sky Blue', 'Olive Green', 'Grass Green', 'Burnt Sienna',
      'Burnt Umber', 'Gray', 'Black', 'Metallic Gold', 'Metallic Silver']),
    ('Model Paint 12 Colors Starter Set', MP, 'nicpro-12-colors-model-paint-starter-set-20ml-acrylic-miniature-paint-kit-with-brush-on-gray-primer-umber-wash-thinner-3-brushes-ready-to-use-paints-for-wargame-figures-rpg-models-terrain',
     'plus Gray Primer, a thinner and 3 brushes', ['White', 'Skin Tone', 'Bone White', 'Lemon Yellow', 'Red', 'Ultramarine Blue', 'Grass Green', 'Burnt Umber', 'Black',
                                                 'Metallic Gold', 'Metallic Silver', 'Umber Wash']),
    # The workflow sets print Gold, Silver, Gunmetal and Bronze: the Metallic paints.
    ('Model Paint 20 Colors Starter Set', MP + 'ɖ', 'nicpro-20-colors-model-paint-starter-set-20ml-modeling-acrylic-paints-includes-base-layer-shade-and-contrast-style-colors-3-brushes-and-1-thinner-for-miniatures-gaming-figures-and-3d-prints',
     'plus a thinner and 3 brushes', ['White', 'Bone White', 'Sunset Ochre', 'Deep Red', 'Night Violet', 'Royal Blue', 'Dark Green', 'Warm Flesh', 'Leather Brown', 'Gray',
                                      'Metallic Gold', 'Metallic Gunmetal', 'Black', 'Earth', 'Nuln Oil', 'Metallic Silver', 'Thunder Blue', 'Vivid Green', 'Crimson Red', 'Mage Purple']),
    ('Model Paint 36 Colors Advanced Set', MP + 'ɖ', 'nicpro-36-colors-model-paint-advanced-set-20ml-modeling-acrylic-paints-with-base-metallic-layer-shade-contrast-style-blood-effect-3-brushes-4-thinner-for-miniatures-figures-3d-prints',
     'plus 4 thinners and 3 brushes', ['White', 'Bone White', 'Sunset Ochre', 'Deep Red', 'Magenta', 'Night Violet', 'Gray', 'Warm Gray', 'Combat Olive', 'Dark Green',
                                       'Azure Blue', 'Royal Blue', 'Warm Flesh', 'Leather Brown', 'Dark Brown', 'Metallic Gunmetal', 'Metallic Bronze', 'Metallic Gold', 'Black',
                                       'Nuln Oil', 'Earth', 'Sepia', 'Flesh', 'Green', 'Fresh Blood', 'Crimson Red', 'Mage Purple', 'True Blue', 'Skeleton Horde', 'Black Templar',
                                       'Bone Sand', 'Bright Yellow', 'Flame Orange', 'Scarlet Red', 'Thunder Blue', 'Vivid Green', 'Metallic Silver']),
    ('Model Paint 18 Colors Wargame Special Set', MP, 'nicpro-18-colors-wargame-special-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-fantasy-sci-fi-figures-models-with-thinner',
     'plus a thinner', ['White', 'Fair Skin Tone', 'Dark Flesh', 'Fuchsia Pink', 'Red', 'Blue Violet', 'Lime Green', 'Mahogany Brown', 'Blue Grey Pale', 'Black',
                        'Metallic Gold', 'Metallic Silver', 'Metallic Gunmetal'] + ['Fluorescent ' + c for c in ('Yellow', 'Orange', 'Magenta', 'Blue', 'Green')]),
    ('Model Paint 18 Colors U.S. Figure Basics Set', MP, 'nicpro-18-colors-u-s-figure-basics-model-paint-set-acrylic-figure-paints-with-thinner-20ml-brush-airbrush-miniature-paint-kit-for-historical-figures-wargaming-terrain-dioramas-3d-prints',
     'plus a thinner', ['White', 'Flat Flesh', 'Lemon Yellow', 'Yellow Ochre', 'Beige', 'Orange', 'Flat Red', 'Purple', 'Azure Blue', 'Flat Blue', 'Flat Green',
                        'Refractive Green', 'Flat Brown', 'Black', 'Gray', 'Metallic Gunmetal', 'Metallic Gold', 'Metallic Silver']),
    ('Model Paint 18 Colors Medieval Figure Basics Set', MP, 'nicpro-18-colors-medieval-figure-basics-model-paint-set-miniature-paint-with-thinner-20ml-brush-airbrush-acrylic-figure-paints-kit-for-knights-fantasy-figures-terrain-dioramas-3d-prints',
     'plus a thinner', ['White', 'Medium Yellow', 'Medium Flesh Tone', 'Red', 'Royal Purple', 'Royal Blue', 'Emerald Green', 'English Uniform', 'Cork Brown', 'Stone Grey',
                        'Dark Crimson', 'Chocolate Brown', 'Black', 'Gray', 'Metallic Gunmetal', 'Antique Bronze', 'Metallic Gold', 'Metallic Silver']),
    ('Model Paint 10 Colors WWII U.S. Set', MP, 'nicpro-10-colors-wwii-u-s-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-miniature-paint-for-american-armour-tank-vehicles-infantry-figure-with-thinner',
     'plus a thinner', ['Sunny Skin Tone', 'Iraqi Sand', 'Green Grey', 'Dark Green', 'Khaki', 'Olive Drab', 'Green Brown', 'Field Drab', 'Flat Brown', 'Black']),
    ('Model Paint 10 Colors Face & Skin Tones Set', MP, 'nicpro-10-colors-face-skin-tones-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-miniature-paint-set-for-beginners-pro-on-models-figures-busts-with-1-thinner',
     'plus a thinner', ['Pale Flesh', 'Fair Skin Tone', 'Natural Skin Tone', 'Coral Rose', 'Dusky Rose', 'Sunny Flesh Tone', 'Golden Brown Flesh', 'Deep Tan Flesh',
                        'Mocha Brown', 'Chestnut Brown']),
    ('Model Paint 10 Colors Wood & Leather Set', MP, 'nicpro-10-colors-wood-leather-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-beginner-pro-on-model-figure-with-1-thinner',
     'plus a thinner', ['Leather Brown', 'Umber Brown', 'Olive Khaki', 'Chocolate Brown', 'Dark Sand', 'Flat Earth', 'Orange Brown', 'Black', 'Mahogany Brown', 'Smoked Brown']),
    ('Model Paint 10 Colors Metallic Set', MP, 'nicpro-10-colors-metallic-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-for-beginner-pro-on-model-scale-figure-with-thinner',
     'plus a thinner', ['Metallic ' + c for c in ('Gold', 'Silver', 'Chainmail', 'Gunmetal', 'Deep Gold', 'Sahara Gold', 'Bronze', 'Brass', 'Copper', 'Tinny Tin')]),
    ('Model Paint 10 Colors Wash Set', MP, 'nicpro-10-colors-acrylic-model-wash-paint-set-20ml-ready-to-use-washes-brush-airbrush-compatible-miniature-paint-set-for-models-wargaming-figures-dioramas-terrain-weathering-with-1-thinner',
     'plus a thinner', [c + ' Wash' for c in ('Yellow', 'Red', 'Violet', 'Blue', 'Green', 'Flesh', 'Umber', 'Sepia', 'Black', 'Grey')]),
    ('Model Paint 8 Colors Fluorescent Set', MP, 'nicpro-8-colors-fluorescent-model-paint-set-20ml-ready-to-use-neon-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-for-fantasy-sci-fi-wargaming-figure-with-thinner',
     'plus a thinner', ['Fluorescent ' + c for c in ('Yellow', 'Orange', 'Magenta', 'Red', 'Pink', 'Blue', 'Green', 'Purple')]),
    ('Fast Contrast 30 Colors Set', 'ɖ', 'nicpro-30-colors-fast-contrast-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-with-2-thinners-brush-airbrush-miniature-paint-set-for-one-coat-effects-models-figures-terrain',
     'plus 2 thinners', None),
    ('Fast Contrast 18 Colors Set', 'ɖ', 'nicpro-18-colors-fast-contrast-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-with-thinner-brush-airbrush-miniature-paint-set-for-one-coat-effects-models-figures-terrain',
     'plus a thinner', ['Pure White', 'True Yellow', 'Orange', 'Bright Red', 'Crimson Red', 'Purple', 'Dark Blue', 'Navy Blue', 'Dark Green', 'Bright Green', 'Bone White',
                        'Skin Tone', 'Leather Brown', 'Brown', 'Light Grey', 'Black', 'Silver', 'Gold']),
    ('Fast Contrast 12 Colors Set', 'ɖ', 'nicpro-12-colors-fast-contrast-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-with-thinner-brush-airbrush-miniature-paint-set-for-one-coat-effects-models-figures-terrain',
     'plus a thinner', ['Pure White', 'True Yellow', 'Crimson Red', 'Purple', 'Navy Blue', 'Bright Green', 'Bone White', 'Skin Tone', 'Brown', 'Light Grey', 'Black', 'Silver']),
]


def sample(im, x, y, r, drop):
    px = [im.getpixel((i, j)) for i in range(x - r, x + r) for j in range(y - r, y + r) if (i - x) ** 2 + (j - y) ** 2 < r * r]
    px.sort(key=sum)
    px = px[:max(1, int(len(px) * (1 - drop)))]
    return '#%02x%02x%02x' % tuple(round(st.median(p[c] for p in px)) for c in range(3))


def chart_rows(path, key):
    kind, size, entries = CHARTS[key]
    im = Image.open(path).convert('RGB')
    out = []
    for e in entries:
        g, n = e[0], e[1]
        k, (x, y) = (e[2], e[3:]) if isinstance(e[2], str) else (kind, e[2:])
        if not x:
            continue
        if k.startswith('cube'):  # the left face of the cube: below and left of its centre
            w = int(k[4:] or size)
            sx, sy, r, drop = x - w * 22 // 100, y + w * 12 // 100, w // 12, 0
        else:
            sx, sy, r, drop = x, y, size, 0.3 if k == 'smear' else 0.2
        out.append((g, n, sample(im, sx, sy, r, drop), key, os.path.basename(path), sx, sy, r, im))
    return out


def raw_blocks(src):
    head, body, tail = re.match(r'(.*?const RAW=`)(.*?)(`;.*)', src, re.S).groups()
    return head, body, tail


def main():
    args, sheet, csvp = [], None, None
    it = iter(sys.argv[1:])
    for a in it:
        if a == '--sheet': sheet = next(it)
        elif a == '--csv': csvp = next(it)
        else: args.append(a)
    found = {k: p for p in args for k in CHARTS if k in os.path.basename(p)}
    miss = [k for k in CHARTS if k not in found]
    if miss:
        sys.exit('missing charts: ' + ', '.join(miss))
    rows = [r for k in CHARTS for r in chart_rows(found[k], k)]

    src = open('data.js', encoding='utf-8').read()
    head, body, tail = raw_blocks(src)
    old, g = {}, None
    for l in body.split('\n'):
        if l.startswith('#'): g = l[1:]
        elif g in OLD and l: old[l.split('|')[0]] = l.split('|')[2]
    norm = lambda n: n.lower().replace('grey', 'gray')
    oldn = {norm(n): n for n in old}

    new, seen = {c: [] for c in GROUPS}, set()
    for g, n, h, *_ in rows:
        if g is None:
            continue
        if g != 'ɖ' and norm(n) in oldn:
            sys.exit(f'{n} is already on the site as {oldn[norm(n)]}')
        if (g == 'ɖ', n) in seen:
            continue
        seen.add((g == 'ɖ', n))
        new[g].append(f'{n}||{h}')

    blocks, cur = [], None
    for l in body.split('\n'):
        if l.startswith('#'):
            cur = [l[1:], []]; blocks.append(cur)
        elif cur is None:
            blocks.append([None, [l]])
        else:
            cur[1].append(l)
    have = {b[0] for b in blocks}
    for b in blocks:
        if b[0] in GROUPS: b[1] = new[b[0]]
    lines = []
    for c, ls in blocks:
        if c is not None: lines.append('#' + c)
        lines += ls
    text = '\n'.join(lines).rstrip('\n')
    for c in GROUPS:
        if c not in have:
            text += '\n#' + c + '\n' + '\n'.join(new[c])
    open('data.js', 'w', encoding='utf-8').write(head + text + ('\n' if body.endswith('\n') else '') + tail)

    a = open('app.js', encoding='utf-8').read()
    m = re.search(r"\['NicPro',\[([^\]]*)\]\]", a)
    chars = [c.strip("'") for c in m.group(1).split(',')]
    chars += [c for c in GROUPS if c not in chars]
    a = a[:m.start()] + "['NicPro',[" + ','.join(f"'{c}'" for c in chars) + ']]' + a[m.end():]
    gl = a.index('const GL={')
    for c, (label, pt, met) in reversed(list(GROUPS.items())):
        seg = a[gl:a.index('const BRANDS=')]
        if f"'{c}':" not in seg:
            anchor = "'Ɣ':'Special Color',"
            i = a.index(anchor, gl) + len(anchor)
            a = a[:i] + f"'{c}':'{label}'," + a[i:]
    pt0 = a.index('const PT_G={')
    for c, (label, pt, met) in GROUPS.items():
        seg = a[pt0:a.index('};', pt0)]
        if pt and f"'{c}':" not in seg:
            i = a.index("'Ɣ':'tech',", pt0) + len("'Ɣ':'tech',")
            a = a[:i] + f"'{c}':'{pt}'," + a[i:]
    mg = a.index('const MET_G=new Set([')
    for c, (label, pt, met) in GROUPS.items():
        seg = a[mg:a.index('])', mg)]
        if met and f"'{c}'" not in seg:
            i = a.index("'Ɠ',", mg) + len("'Ɠ',")
            a = a[:i] + f"'{c}'," + a[i:]

    s0 = a.index('const SG_SETS=[')
    s1 = a.index('}];\n', s0) + 1
    keep, drop = [], False
    for l in a[s0:s1].split('\n'):
        if not l.startswith(' '):
            drop = "b:'NicPro'" in l or l.startswith('// NicPro sets:')
        if not drop:
            keep.append(l)
    c100 = [n for g, n, h, key, *_ in rows if key == '8f722e00']
    c100 = [{'Neon Green': 'Fluorescent Green', 'Neon Orange': 'Fluorescent Orange', 'Neon Magenta': 'Fluorescent Magenta'}.get(n, n) for n in c100]
    c80 = [n for n, _ in old.items()]
    fc30 = [n for g, n, h, key, *_ in rows if key == '71Ym2cwnhOL']
    sets = []
    for name, gs, handle, x, ps in SETS:
        ps = ps or {'Model Paint 100 Colors Set': c100, 'Model Paint 80 Colors Set': c80, 'Fast Contrast 30 Colors Set': fc30}[name]
        sets.append(f"{{n:'{name}',b:'NicPro',g:'{gs}',src:'{P}{handle}',x:'{x}',\n p:[{','.join(repr(p) for p in ps)}]}},")
    body2 = keep[:-1] + ['// NicPro sets: lists read off each set\'s colour chart on nicpro.com (tools/add_nicpro_2026.py).'] + sets + keep[-1:]
    a = a[:s0] + '\n'.join(body2) + a[s1:]
    open('app.js', 'w', encoding='utf-8').write(a)

    print({c: len(v) for c, v in new.items()}, 'total', sum(map(len, new.values())), '| sets', len(SETS))
    for g, n, h, key, *_ in rows:
        if g is None and n in old:
            d = sum((int(h[i:i + 2], 16) - int(old[n][i:i + 2], 16)) ** 2 for i in (1, 3, 5)) ** .5
            if d > 40:
                print(f'  differs from site: {n} site {old[n]} chart {h} ({key}) dist {d:.0f}')

    if csvp:
        with open(csvp, 'w', newline='', encoding='utf-8') as f:
            w = csv.writer(f)
            w.writerow(['group', 'name', 'hex', 'chart', 'x', 'y', 'r', 'site_hex'])
            for g, n, h, key, fn, x, y, r, _ in rows:
                w.writerow([g or '', n, h, fn, x, y, r, old.get(n, '')])
    if sheet:
        per = (len(rows) + 2) // 3
        sh = Image.new('RGB', (3 * 400, 44 * per), 'white')
        d = ImageDraw.Draw(sh)
        for i, (g, n, h, key, fn, x, y, r, im) in enumerate(rows):
            ox, oy = i // per * 400, i % per * 44
            sh.paste(im.crop((x - 2 * r, y - 2 * r, x + 2 * r, y + 2 * r)).resize((42, 42)), (ox, oy))
            d.rectangle((ox + 46, oy, ox + 90, oy + 42), fill=h)
            if n in old:
                d.rectangle((ox + 92, oy + 10, ox + 112, oy + 32), fill=old[n])
            d.text((ox + 118, oy + 15), f"{g or '='} {n} {h}", fill='black')
        sh.save(sheet)


if __name__ == '__main__':
    main()
