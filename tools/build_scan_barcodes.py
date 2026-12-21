#!/usr/bin/env python3
"""Build scan/barcodes.js (barcode -> brand, code, name, range) for Scan paints.

Source: Paint Commons catalog (https://github.com/paintcommons/catalog), data CC0 1.0. Snapshot at commit 46946c5 kept in
/mnt/project-files/data/import-sources/paintcommons-catalog@46946c5/. Only barcodes are taken (never colours). Each barcode is
either published on a manufacturer/retailer listing (source_url kept there), calculated from the product code (Army Painter,
Vallejo), or confirmed by a reviewed scan. The site matches brand + code + name to its own paints when a barcode is scanned,
with the same matcher the CSV import uses, and the person still confirms before anything is added.

Green Stuff World: GSW's own "PAINT LIST COMPLETE DEC 2026 + SPRAYS" sheet (sent by GSW, kept in project files
data/gsw/dec-2026/) gives SKU + EAN per product. A row is kept only when its SKU is a GSW paint code on the site, or it is a
60 ml Dipping Ink whose colour is on the site as a 17 ml Dipping Ink; the row then carries the site's own code and name.

Army Painter: a Dutch stockist's product dump (github.com/mhollink/miniature-inventory at fa38cb5, scripts/paints/
army-painter/input/, kept in project files data/import-sources/miniature-inventory@fa38cb5/). Only its EANs are used, and a
row is kept only when its name is a paint in the matching site group (Warpaints Air, Speedpaint 2.0, Warpaints Fanatic).
Its EANs that overlap Paint Commons agreed 180/180. Sets, sprays, mediums and in-store codes are left out.

Citadel: Games Workshop's own trade sheets from trade.games-workshop.com/resources (kept in project files data/gw-trade/):
"WH Colour Codes and Barcodes" (Base, Layer, Shade, Contrast, Technical, Air; UK/worldwide and US/Canada pots) as
WH-Colour-Codes-and-Barcodes-Paint.csv, Tone Pro RoW as Tone-Pro-Codes-and-Barcodes-RoW-Paint.csv, and the US
"Warhammer Tone Pro Paint - Product Info.xlsx". A row is kept only when its name is a paint in the matching site group.

Pro Acryl (Monument Hobbies): Monument's own barcode sheet (product name, barcode, SKU; sent by Monument Dec 2026, kept in
project files data/monument/). A row is kept only when its SKU is a Pro Acryl paint code on the site and the sheet's name
agrees with the site's name for it; the row then carries the site's own code, name and range.

Usage: python3 tools/build_scan_barcodes.py <catalog folder> [<gsw list.xlsx> [<army painter folder> [<gw trade folder>
       [<monument sheet.csv>]]]]
(run from the repo root)
"""
import glob, json, os, re, sys

def ean_ok(s):
    if not s.isdigit() or len(s) not in (8, 12, 13): return False
    d = [int(c) for c in s.zfill(13)] if len(s) != 8 else [int(c) for c in s]
    body, chk = d[:-1], d[-1]
    w = [3, 1] if len(d) == 8 else [1, 3]
    t = sum(x * w[i % 2] for i, x in enumerate(body))
    return (10 - t % 10) % 10 == chk

src = sys.argv[1]
out, n_bad = {}, 0
for f in sorted(glob.glob(os.path.join(src, 'paints', '*', '*.json'))):
    for p in json.load(open(f, encoding='utf-8')):
        for b in p.get('barcodes') or []:
            e = str(b.get('ean', '')).strip()
            if b.get('source') not in ('published', 'calculated', 'scan') or not ean_ok(e):
                n_bad += 1; continue
            if len(e) == 12: e = '0' + e  # UPC-A read as EAN-13
            row = [p['brand'], p.get('code') or '', p['name'], p.get('range') or '']
            if e in out and out[e] != row: out[e] = None  # same barcode on two different paints: don't trust it
            elif e not in out: out[e] = row


def site_groups():
    """(group key -> label, data.js RAW lines grouped by key)."""
    app = open('app.js', encoding='utf-8').read()
    gl = dict(re.findall(r"'([^']+)':'([^']*)'", re.search(r'const GL=\{(.*?)\};', app).group(1)))
    gl.update(re.findall(r"[,{]([A-Za-z0-9]):'([^']*)'", re.search(r'const GL=\{(.*?)\};', app).group(1)))
    raw = open('data.js', encoding='utf-8').read()
    raw, g, by_g = raw[raw.index('`') + 1:raw.index('`;')], None, {}
    for ln in raw.split('\n'):
        if ln.startswith('#'): g = ln[1:].strip()
        elif ln.strip(): by_g.setdefault(g, []).append(ln.split('|'))
    return gl, by_g


AP_FILES = {'warpaints-air.json': 'R', 'speedpaints.json': 'S', 'warpaints-fanatic.json': 'A'}


def ap_rows(folder):
    """(ean, [brand, code, name, range]) for Army Painter stockist rows whose name is a paint in the matching site group."""
    gl, by_g = site_groups()
    for f, g in AP_FILES.items():
        names = {ln[0].lower(): ln[0] for ln in by_g[g]}
        for x in json.load(open(os.path.join(folder, f), encoding='utf-8')).values():
            e = str(x.get('ean') or '').strip()
            if not e.startswith('5713799'): continue  # 2xxxxxx = the shop's own in-store codes
            n = re.sub(r' (Warpaints? (Fanatic|Air)|Speedpaint)\b.*$', '', x['title'].split(' - ')[0]).strip()
            hit = names.get(n.lower()) or names.get(re.sub(r' (Metallic|Effects|Wash)$', '', n).lower())
            if hit: yield e, ['The Army Painter', re.sub(r'^TAP|P$', '', x['code'].replace(' ', '')), hit, gl[g]]


GW_PFX = {'B': 'b', 'L': 'l', 'S': 's', 'SHADE': 's', 'C': 'c', 'TE': 't', 'A': 'a'}
key = lambda n: re.sub(r'[^a-z0-9]', '', n.lower())


def gw_rows(folder):
    """(ean, [brand, code, name, range]) from Games Workshop's trade barcode sheets, for paints on the site."""
    import csv, openpyxl
    gl, by_g = site_groups()
    names = {g: {key(ln[0]): ln[0] for ln in by_g[g]} for g in set(GW_PFX.values()) | {'p'}}
    for r in csv.DictReader(open(os.path.join(folder, 'WH-Colour-Codes-and-Barcodes-Paint.csv'), encoding='utf-8')):
        m = re.match(r'\s*([A-Za-z]+)\s*:\s*(.+?)\s*\(?\d+\s*ml', r['Product Description'], re.I)
        g = GW_PFX.get(m.group(1).upper()) if m else None
        hit = g and names[g].get(key(m.group(2)))
        if hit: yield r['New Individual barcode'], ['Citadel', r['New SKU'], hit, gl[g]]
    fams, meds = {}, {key(n): n for n in names['p'].values() if 'Medium' in n}
    for n in names['p'].values(): fams.setdefault(key(n), n)
    def tone(desc):
        m = re.match(r'\s*T[NE]\s*:\s*(.+?)(?: ([1-5]))? \d+ML', desc, re.I)
        if not m: return None
        if m.group(2): return (fams.get(key(m.group(1))), m.group(2))
        return (meds.get(key(m.group(1))), None)
    us = [(str(r[2]).replace(' ', ''), str(r[0]).replace(' ', '-'), r[4]) for r in
          openpyxl.load_workbook(os.path.join(folder, 'Warhammer_Tone_Pro_Paint_-_Product_Info.xlsx'), data_only=True).active
          .iter_rows(min_row=2, values_only=True) if r[0]]
    # The site lists Tone Pro as family name + tone code (Blackstone Void | T1), so the row carries those two, which
    # pick exactly one pot; GW's short codes (20-121) aren't on the site.
    tp_row = lambda t: ['Citadel', 'T' + t[1] if t[1] else 'Med', t[0], 'Tone Pro']
    for e, code, desc in us:
        t = tone(desc)
        if t and t[0]: yield e, tp_row(t)
    for r in csv.DictReader(open(os.path.join(folder, 'Tone-Pro-Codes-and-Barcodes-RoW-Paint.csv'), encoding='utf-8')):
        t = tone(r['Product Description'])
        if t and t[0]: yield r['Individual Barcode'], tp_row(t)


# Monument SKU -> site code: MPA-001 -> 001, MPA-S01 -> S01, MPA-F01 -> F01, MPA-T01 -> T01 (basing textures),
# MEA-001 -> E001, MPAP-002 -> P-002, AMP-002 and MWP-01 as they are.
MH_SKU = [(r'MPA-([0-9]{3}|[SFT][0-9]{2})', r'\1'), (r'MEA-([0-9]{3})', r'E\1'), (r'MPAP-([0-9]{3})', r'P-\1'),
          (r'(AMP-[0-9]{3}|MWP-[0-9]{2})', r'\1')]


def monument_rows(path):
    """(ean, [brand, code, name, range]) from Monument's own barcode sheet, for Pro Acryl paints on the site."""
    import csv
    gl, by_g = site_groups()
    app = open('app.js', encoding='utf-8').read()
    keys = re.findall(r"'([^']+)'", re.search(r"\['Pro Acryl',\[(.*?)\]\]", app).group(1))
    by_code = {ln[1]: (ln[0], g) for g in keys for ln in by_g[g] if ln[1:] and ln[1]}
    for r in csv.DictReader(open(path, encoding='utf-8-sig')):
        sku, e = r['SKU'].strip(), r['BARCODE'].strip()
        code = next((re.sub('^' + a + '$', b, sku) for a, b in MH_SKU if re.fullmatch(a, sku)), None)
        hit = code and by_code.get(code)
        if not hit or not e: continue
        words = lambda n: set(re.findall(r'[a-z0-9]+', n.lower().replace('’', "'").replace("'", '')))
        if not words(hit[0]) - {'primer'} <= words(r['PRODUCT NAME']):  # site "Primer Black" = sheet "PRIME 002 - Black"
            print('Monument sheet name', repr(r['PRODUCT NAME']), 'is not site paint', hit, '- skipped'); continue
        yield e, ['Monument Hobbies', code, hit[0], gl[hit[1]]]


def gsw_rows(xlsx):
    """(ean, [brand, code, name, range]) for GSW products that are paints on the site."""
    import openpyxl
    app = open('app.js', encoding='utf-8').read()
    gl = dict(re.findall(r"'([^']+)':'([^']*)'", re.search(r'const GL=\{(.*?)\};', app).group(1)))
    keys = re.findall(r"'([^']+)'", re.search(r"\['Green Stuff World',\[(.*?)\]\]", app).group(1))
    raw = open('data.js', encoding='utf-8').read()
    raw, g, by_sku, dips = raw[raw.index('`') + 1:raw.index('`;')], None, {}, {}
    for ln in raw.split('\n'):
        if ln.startswith('#'):
            g = ln[1:].strip(); continue
        if g in keys and ln.strip():
            n, c = ln.split('|')[:2]
            sku = re.match(r'\d+', c).group()
            by_sku[sku] = [n, c, gl.get(g, '')]
            if g == '^': dips[n.lower()] = by_sku[sku]
    for r in openpyxl.load_workbook(xlsx).active.iter_rows(min_row=2, values_only=True):
        if not r[0] or not r[1]: continue
        hit = by_sku.get(str(r[0]))
        m = re.match(r'Dipping ink 60 ml - (.+?)( Dip)?$', r[3], re.I)
        if not hit and m: hit = dips.get(m.group(1).lower())
        if hit: yield str(r[1]).strip(), ['Green Stuff World', hit[1], hit[0], hit[2]]


if len(sys.argv) > 2:
    n_gsw = 0
    for e, row in gsw_rows(sys.argv[2]):
        if not ean_ok(e): n_bad += 1; continue
        n_gsw += 1
        if e in out and out[e] != row: out[e] = None
        elif e not in out: out[e] = row
    print(n_gsw, 'GSW barcodes')
if len(sys.argv) > 3:
    n_ap = n_ap_new = 0
    for e, row in ap_rows(sys.argv[3]):
        if not ean_ok(e): n_bad += 1; continue
        n_ap += 1
        if e in out:
            if out[e] and out[e][1] != row[1]: out[e] = None  # same barcode, different product code: don't trust it
        else: out[e] = row; n_ap_new += 1
    print(n_ap, 'Army Painter stockist barcodes,', n_ap_new, 'new')
if len(sys.argv) > 4:
    n_gw = n_gw_new = 0
    for e, row in gw_rows(sys.argv[4]):
        if not ean_ok(e): n_bad += 1; continue
        n_gw += 1
        if e in out and out[e] != row:
            if out[e] and out[e][2] != row[2]: print('GW barcode', e, 'was', out[e], '-> GW sheet says', row)
        elif e not in out: n_gw_new += 1
        out[e] = row  # GW's own sheet wins over other sources
    print(n_gw, 'Games Workshop barcodes,', n_gw_new, 'new')
if len(sys.argv) > 5:
    n_mh = n_mh_new = 0
    for e, row in monument_rows(sys.argv[5]):
        if not ean_ok(e):
            print('Monument sheet barcode', e, 'for', row[2], 'is not a valid EAN/UPC - skipped'); n_bad += 1; continue
        n_mh += 1
        if len(e) == 12: e = '0' + e
        if e in out and out[e] and key(row[2]) not in key(out[e][2]): print('Monument barcode', e, 'was', out[e], '-> sheet says', row)
        elif e not in out: n_mh_new += 1
        out[e] = row  # Monument's own sheet wins over other sources
    print(n_mh, 'Monument barcodes,', n_mh_new, 'new')
clean = {k: v for k, v in sorted(out.items()) if v}
js = ('// Generated by tools/build_scan_barcodes.py from the Paint Commons catalog (CC0 1.0, github.com/paintcommons/catalog)\n'
      '// Green Stuff World\'s own Dec 2026 paint list, Army Painter barcodes from a stockist list, Games Workshop\'s trade barcode sheets\n'
      '// and Monument Hobbies\' own Pro Acryl barcode sheet.\n'
      '// Barcode -> [brand, code, name, range]. Used only by Scan paints; matched to our own paints when scanned. Do not edit by hand.\n'
      'var SCAN_BC=' + json.dumps(clean, ensure_ascii=False, separators=(',', ':')) + ';\n')
open('scan/barcodes.js', 'w', encoding='utf-8').write(js)
print(len(clean), 'barcodes;', n_bad, 'skipped;', len(out) - len(clean), 'clashing')
