"""Add the Wargames Foundry Paint System (new brand) to data.js and its triads to SG_SETS in app.js.

Usage: python3 -I tools/add_foundry.py <paint-system.csv>   (run from the repo root)

Names come from the store (wargamesfoundry.com/collections/paint, product titles 'COL001 - Lemon'), checked
2026-12-15: 118 palettes, COL001-046, 053-058, 060-112, 115-127 (047 is a wash set, 048-052, 059, 113-114 aren't sold).
Each palette is three paints, shade A, mid B and light C (127 Expert Flesh has six, A-F). Name = palette title + code
('Lemon 1A'), except where Foundry's labels name the paint differently (33C White, 34A Black, 35A Chainmail,
35B Armour, 35C Spearpoint, 36A Brazen, 36B Gold, 36C Shiny).
Swatch = Foundry's own product image for each palette (COLnnn.jpg on the store CDN), whose coloured ovals under
the pots are the three paint colours: median of each oval, text pixels dropped. Digital colours, so estimates.
CSV, sampler, titles and a check sheet are in the project files, data/foundry/.
Groups: 'ȝ' Paint System, 'Ȟ' Paint System Metallics (palettes 35, 36, 43, 44, 103, 104, 105).
"""
import csv, sys, re

rows = list(csv.DictReader(open(sys.argv[1], encoding='utf-8')))
blk = {'ȝ': [], 'Ȟ': []}
for r in rows:
    blk['Ȟ' if r['kind'] == 'metallic' else 'ȝ'].append(f"{r['name']}|{r['code']}|{r['hex'].lower()}")
s = open('data.js', encoding='utf-8').read()
assert '\n#ȝ\n' not in s, 'already added'
i = s.index('`;')
s = s[:i].rstrip('\n') + '\n' + '\n'.join('#' + g + '\n' + '\n'.join(v) for g, v in blk.items()) + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)

pal = {}
for r in rows:
    pal.setdefault(int(re.match(r'\d+', r['code']).group()), []).append(r['name'])
titles = {int(l.split(' ', 1)[0]): l.split(' ', 1)[1].strip() for l in open(sys.argv[1].rsplit('/', 1)[0] + '/titles.txt', encoding='utf-8')}
sets = ''.join(f"{{n:'Foundry {titles[n]} Palette',b:'Wargames Foundry',c:'COL{n:03d}',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',\n p:[{','.join(repr(x) for x in ps)}]}},\n"
               for n, ps in sorted(pal.items()))
a = open('app.js', encoding='utf-8').read()
anchor = "{n:'Two Thin Coats Starter Paint Set',"
assert a.count(anchor) == 1 and "b:'Wargames Foundry'" not in a
a = a.replace(anchor, sets + anchor, 1)
open('app.js', 'w', encoding='utf-8').write(a)
print({g: len(v) for g, v in blk.items()}, len(pal), 'palettes')
