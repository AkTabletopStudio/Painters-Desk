"""Append AMMO by Mig IONIC Real Heavy Metal (IONIC-0800..0859) to data.js.

Usage: python3 -I tools/add_ionic_rhm.py   (run from the repo root)

Source: AMMO's own product pages, www.migjimenez.com categories 782 'IONIC Real Heavy Metal' and 783 'Real Heavy Metal
Sets' (checked 2026-12-15). 20 colours, each as Base (0800-0819), Metallic Wash (0820-0839) and Highlight (0840-0859),
and 20 three-bottle sets IONIC-0580..0599 (Base + Metallic Wash + Highlight of one colour).
Swatch = median RGB of the middle square (image px 152,390-293,531) of the painted metallic sphere on the left of each
800x800 product photo, measured in a browser on the owner's PC (photos not kept). These are glossy metal spheres, so
every swatch is an estimate; Highlights come out very pale.
IONIC-0829 Royal Blue Metallic Wash: AMMO's photo reuses the 0809 Base sphere, so it has the same swatch as the Base (owner chose
to add it anyway, 2026-12-15); the real wash is darker.
0858/0859: the product pages call 0859 Tarnished and 0858 Burnished, but the 0859 bottle label reads 'BURNISHED METAL
IONIC-0859 HIGHLIGHT', its sphere is grey like Burnished Base, and every other Highlight is Base + 40. Here 0858 = Tarnished,
0859 = Burnished (label + numbering + colour), see the PR.
Groups (all MET_G): 'Ȕ' Real Heavy Metal Base, 'ȕ' Real Heavy Metal Wash, 'Ȗ' Real Heavy Metal Highlight.
"""
COLS = '''Bright Silver|e9e9e9|b2b2b2|f5f5f5
Luminous Yellow|e8cf5f|ab892a|f1ebaa
Hollow Crown Gold|f1c579|845930|f1e3c1
Weathered Copper|eba56a|ca7f4e|f0ddbc
Molten Red|f27864|a5342a|fdcfb9
Scarlet Red|f16f7e|b14548|f2c3cc
Deep Magenta|e585b4|c9386d|f2cbe3
Royal Purple|c88ac6|7a3f7a|ecd4ec
Astral Violet|ae7cb3|815e89|e5d4e8
Royal Blue|5c7fa2|5c7fa2|b5cadc
Crystal Blue|3baad6|1e5e86|addfe9
Mercury Turquoise|43bdc1|2a7c80|b1e5e6
Shimmering Green|51ae88|41715d|b3ddd0
Boreal Green|538f5f|3f6247|c1e1ca
Auric Green|7fa848|4e6f29|d3e3b1
Olive Gold|a2a33f|7a7c2a|ddde92
Antique Gold|b2925b|8d6f44|e8dbb4
Worn Metal|a67d5c|715540|ead3ab
Tarnished Metal|8b8259|6e6540|d4cda0
Burnished Metal|767774|565653|d0d1ce'''.split('\n')
TYPES = [('Ȕ', 'Base', 800), ('ȕ', 'Metallic Wash', 820), ('Ȗ', 'Highlight', 840)]

blocks = []
for t, (g, label, base) in enumerate(TYPES):
    rows = []
    for i, line in enumerate(COLS):
        f = line.split('|')
        if f[1 + t]:
            rows.append(f'{f[0]} {label}|IONIC-{base + i:04d}|#{f[1 + t]}')
    blocks.append(f'#{g}\n' + '\n'.join(rows))
s = open('data.js', encoding='utf-8').read()
assert '\n#Ȕ\n' not in s, 'already added'
i = s.index('`;')
s = s[:i].rstrip('\n') + '\n' + '\n'.join(blocks) + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print(sum(b.count('\n') for b in blocks), 'paints')
