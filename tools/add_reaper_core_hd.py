"""Append newer Reaper Master Series Paints (Core Colors 09217-09336 + 29xxx) and MSP HD (29801-29854) to data.js.

Usage: python3 -I tools/add_reaper_core_hd.py <list.csv>   (run from the repo root)

Source: reapermini.com, checked 2026-12-15 in a browser on the owner's PC (the sandbox can't reach the site).
Names and SKUs come from Reaper's Master Series Paints Core Colors listing. HD has no listing page, so HD names are
read off Reaper's own HD swatch tiles (images 29801.jpg-29854.jpg) and match the retailer HD set contents.
Swatch = median RGB of Reaper's swatch image (flat tiles: a band clear of the text; washes: the whole dark-to-light
gradient; round glossy swatches: a band below the text). Estimates of estimates: they are Reaper's screen swatches.
The CSV (columns sku,name,range,hex,method,notes) is kept in the project files, data/reaper/core-hd-2026-12/list.csv.

Left out:
- no swatch on reapermini (broken image, placeholder or bottle photo): 29185 Morning Glory, 29221 Tinted Black Gloss, 29222-29227, ReaperCon metallics 29242-29245;
- additives, primers, sealer and medium: 09214-09216, 09298-09300;
- 09288 LED Blue: Reaper's tile reads green-teal (#76D9A0), not blue, so it isn't trusted;
- new SKUs of paints already on the site under their old number: 09247 Saffron Sunset (09182), 09248 Moth Green (09145),
  09326 Bruised Purple (09119), 09327 Ashen Brown (09180).
09226 Peacock Green, 09271 Dirty Bone, 09273 Splintered Bone (no longer listed) and 29186 Mistwood: Reaper's tile is missing or broken on the site; the owner sent a copy of each swatch (2026-12-15), now in the CSV.
Groups: '{' Master Series Paints (washes typed by name), '[' MSP Clears & Inks (Tinted Glosses), new 'ȗ' MSP HD.
"""
import csv, sys

SKIP = {'09214', '09215', '09216', '09298', '09299', '09300', '09288', '09247', '09248', '09326', '09327'}
core, clear, hd = [], [], []
for r in csv.DictReader(open(sys.argv[1], encoding='utf-8')):
    if not r['hex'] or r['sku'] in SKIP or r['range'] not in ('Core Colors', 'HD'):
        continue
    row = f"{r['name']}|{r['sku']}|{r['hex'].lower()}"
    if r['range'] == 'HD':
        hd.append(row)
    elif r['name'].startswith('Tinted '):
        clear.append(row)
    else:
        core.append(row)
blocks = ['#{\n' + '\n'.join(core), '#[\n' + '\n'.join(clear), '#ȗ\n' + '\n'.join(hd)]
s = open('data.js', encoding='utf-8').read()
assert '\n#ȗ\n' not in s, 'already added'
i = s.index('`;')
s = s[:i].rstrip('\n') + '\n' + '\n'.join(blocks) + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print(len(core), 'core', len(clear), 'clear', len(hd), 'HD')
