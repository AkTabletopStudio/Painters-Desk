"""Append Formula P3 paints from the Steamforged relaunch that aren't on the site yet.

Usage: python3 -I tools/add_p3_relaunch.py <list.csv>   (run from the repo root)

The site's P3 came from the 2022 Privateer Press chart. Steamforged's store (warmachine.gg/collections/p3-paints,
checked 2026-12-15, 109 paints) adds new names from the relaunch and Wave 2, such as Arcantrik Green, Runeshot and the
Pure Metal metallics. Paints whose name is already on the site (also Galvanised/Galvanized, Mouldy/Moldy,
Bloodtracker/Blood Tracker, Eldritch Green/Eldritch) are left alone.
Swatch = median RGB of the flat background of Steamforged's own 2048px product render, which is filled with the paint
colour (metallics: the middle of their gradient background). Digital colours, so estimates.
The CSV (name,kind,hex,file), the sampler and a contact sheet are in the project files, data/p3/2025-store/.
Left out: Menoth White (render is olive #968e63, which doesn't fit the name; needs a check), Mixing Medium.
No codes: the store's SKUs (SFP3-N###) aren't listed on the collection pages.
"""
import csv, sys

SKIP = {'Menoth White'}
rows = {'Å': [], 'Ø': []}
for r in csv.DictReader(open(sys.argv[1], encoding='utf-8')):
    if r['name'] in SKIP:
        continue
    rows['Ø' if r['kind'] == 'metallic' else 'Å'].append(f"{r['name']}||{r['hex'].lower()}")
s = open('data.js', encoding='utf-8').read()
assert '\nArcantrik Green|' not in s, 'already added'
i = s.index('`;')
s = s[:i].rstrip('\n') + '\n' + '\n'.join('#' + g + '\n' + '\n'.join(v) for g, v in rows.items()) + s[i:]
open('data.js', 'w', encoding='utf-8').write(s)
print({g: len(v) for g, v in rows.items()})
