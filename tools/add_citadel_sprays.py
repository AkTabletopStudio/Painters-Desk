"""Add Citadel spray primers (group Ɏ 'Colour: Spray') to the end of data.js RAW.

Names come from GW's own trade files (Product packaging 10_26 and the Hobby Supplies Planogram on
trade.games-workshop.com/resources, copies in project files data/gw-trade/). GW's product copy says each spray is
colour-matched to the Citadel paint of the same name, so each swatch is copied from that pot as it already is in
data.js (Base, else Layer). Chaos Black has no Citadel pot of that name: it takes Abaddon Black, Citadel's matt black.
Run once; it refuses to add the group twice.
"""
import re, sys

SPRAYS = ['Chaos Black', 'Corax White', 'White Scar', 'Grey Seer', 'Wraithbone', 'Mechanicus Standard Grey',
          'Leadbelcher', 'Retributor Armour', 'Runelord Brass', 'Mephiston Red', 'Macragge Blue', 'The Fang',
          'Caliban Green', 'Death Guard Green', 'Incubi Darkness', 'Zandri Dust', 'Mournfang Brown', 'Rhinox Hide']
POT = {'Chaos Black': 'Abaddon Black'}
G = 'Ɏ'

src = open('data.js', encoding='utf-8').read()
start, end = src.index('const RAW=`') + len('const RAW=`'), src.index('`;')
raw = src[start:end]
if '\n#' + G + '\n' in raw:
    sys.exit('group already added')
hexes, grp = {}, None
for line in raw.split('\n'):
    if line.startswith('#') and '|' not in line:
        grp = line[1:]
    elif grp in ('b', 'l'):
        n, _, h = line.split('|')
        hexes.setdefault((grp, n), h)
rows = []
for n in SPRAYS:
    pot = POT.get(n, n)
    h = hexes.get(('b', pot)) or hexes.get(('l', pot))
    if not h:
        sys.exit('no pot for ' + n)
    rows.append(f'{n}||{h}')
open('data.js', 'w', encoding='utf-8').write(src[:end] + '\n#' + G + '\n' + '\n'.join(rows) + src[end:])
print(len(rows), 'sprays added')
