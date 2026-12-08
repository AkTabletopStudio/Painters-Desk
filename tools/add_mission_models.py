"""Append Mission Models paints (new brand) to data.js.

Usage: python3 -I tools/add_mission_models.py <mission-models-chart.png> [check.png]
Needs Pillow.

Source: Mission Models' colour chart (4216 x 3022, 10 rows x 21 flat colour squares with codes and names), sent by the
owner 2026-12-08 (data/mission-models/). Swatch = median of the middle of each square, so every colour is an estimate
from a printed chart. Names are the chart labels in title case (German names without umlauts, as printed;
the chart's 'Eifenbein' misprint is spelled Elfenbein, as on Mission Models' set listing).
Gradient squares: transparents are sampled at the solid left end, colour change paints at their left end (the named colour),
Chrome across the whole square.
Left out: clear coats MMA-004/005/006, Clear Primer MMS-007 and Transparent Medium MMW-004 (no colour).
Groups: 'Ȁ' Paints (150), 'ȁ' Pearls & Iridescents (19), 'Ȃ' Color Change (5, MET_G), 'ȃ' Transparents (5, ink),
'Ȅ' Metallics (13 incl. Chrome/Brass/Gold, MET_G), 'ȅ' Weathering (5, fx), 'Ȇ' Primers (8 incl. Gloss Black/White Base, tech).
"""
import re, statistics as st, sys
from PIL import Image, ImageDraw

S = 2.108  # chart display grid (2000 px wide) -> full size
X0, PX = 37, 91.5
ROW_Y = [(37, 128), (172, 263), (311, 402), (453, 544), (590, 681), (729, 820), (867, 958), (1005, 1096), (1143, 1234), (1281, 1372)]
SKIP = {'MMA-004', 'MMA-005', 'MMA-006', 'MMS-007', 'MMW-004'}
ROW1 = [('MMA-004', ''), ('MMA-005', ''), ('MMA-006', ''), ('MMS-001', 'Black Primer'), ('MMS-002', 'White Primer'),
        ('MMS-003', 'Grey Primer'), ('MMS-004', 'Red Oxide Primer'), ('MMS-005', 'Pink Primer'), ('MMS-006', 'Tan Primer'),
        ('MMS-007', ''), ('MMC-001', 'Chrome'), ('MMC-002', 'Brass'), ('MMC-003', 'Gold'), ('MMB-001', 'Gloss Black Base'),
        ('MMB-002', 'Gloss White Base'), ('MMM-001', 'Metallic Burnt Iron'), ('MMM-002', 'Cold Rolled Steel'),
        ('MMM-003', 'Aluminum'), ('MMM-004', 'Copper'), ('MMM-005', 'Duraluminum'), ('MMM-006', 'Silver')]
ROW2 = [('MMM-007', 'Dark Aluminum'), ('MMM-008', 'White Aluminum'), ('MMM-009', 'RAF High Speed Silver'), ('MMM-010', 'Gun Metal'),
        ('MMW-001', 'Dark Rust'), ('MMW-002', 'Light Rust'), ('MMW-003', 'Transparent Light Rust'), ('MMW-004', ''),
        ('MMW-005', 'Standard Rust'), ('MMW-006', 'Transparent Dust')]
MMP = '''White|Brown|Red|Green|Orange|Lt. Neutral Tan|Yellow|Graugrun/Khakibrun RAL 7008|Olivegrun RAL 6003|Gelbbraun RAL 8020|Dunkelgelb RAL 7028
Rotbraun RAL 8017|Red Oxide German WWII RAL 3009|Panzergrau RAL 7021|Rotbraun RAL 8012|Sandgrau RAL 7027|Grunbraun RAL 8000|Resedagrun RAL 6011
Dunkelgelb Late (1944-45) RAL 7028|US Army OD Faded 1 FS 34088|US Army OD Faded 2|US Army OD Faded 3|US Army OD Khaki Drab FS 34088|US Army OD ANA 319
US Army OD FS 34088|US Army OD FS 33070|Russian 6K FS 30117|Russian Dark Olive FS 34102|Russian Dk Olive 2 FS 34096|Russian Dark Olive Faded FS 34096
Russian Dk Green 4BO FS 34079|Russian Green (Modern)|NATO Brown|NATO Green|NATO Black|IDF Sandgrey Version 1|IDF Sandgrey Version 2
US Desert Tan Modern FS 33446|British Sand Yellow (Modern)|Tire Black|Hiway Yellow (1930-1990 Hvy Eq.)|British Lt Silver Grey RAL 7001
British Portland Stone RAL 64|British Lt Stone RAL 61|British Slate Grey RAL 7016|Field Grey|Black|Blue|Graugrun/RLM 74|Grauviolet/RLM 75
Lightblau/RLM 76|Braunviolet/RLM 81|Hellgrun/RLM 82|Dunkelgrun/RLM 83|Hellblau/RLM 78|Grau/RLM 02|Hellblau/RLM 65|US Drk Green FS 34079
US Interior Green FS 34151|Dark Tan FS 30219|US Blue Grey FS 35189|USN/USMC Sea Blue FS 35042|Light Gull Grey FS 36440|Dk Gull Grey FS 36231
Gloss Sea Blue FS 15042|US Med Green FS 34102|Yellow Zinc Chromate|Green Zinc Chromate|Light Gull Grey FS 16440|Radome Tan FS 33613
Intermediate Blue FS 35164|Medium Grey FS 35237|Light Ghost Grey FS 36375|Dark Ghost Grey FS 36320|Light Sea Grey|RAF Middle Stone
RAF Dark Green|RAF Dark Earth|RAF Interior Green|RAF Underside Sky 610|LRDG Pink|German Elfenbein Interior White|Have Glass Grey FS 36170
Gunship Grey FS 36118|Russian WWII 4BO FS 34257|US Army Sand FS 30277|Dunkelgrun RLM 71|Schwarzgrun RLM 70|Dark Grey RLM 66
Gelb RLM 04 Luftwaffe WWII|OD 41 USAAF WWII|Azure Blue RAF FS 35231|Ocean Grey RAF WWII Mid/Late|Med Sea Grey RAF WWII BS 637
US Camouflage Grey FS 36622|Grey Blue Cockpit Camo Russian Jets|SAC Bomber Tan FS 34201|SAC Bomber Green FS 34159|Gloss Grey USN FS 16081
Russian Cockpit Emerald Green|Insignia Red FS 31136|Aircraft Gloss Grey FS 16473|Haze Grey USN 5H|Insignia White FS 17875
Worn Black Tires Grey Camo|Bronze Green British AFV|J3 Hai-Iro Lt Grey Japanese Zero|Q1 Anti-Glare Blue Black Cowl|M3 Mitsubishi Interior Green
J3 SP Lt Grey JP Zero (Amber)|Hull Red Norfolk 65A|D1 Deep Green Japanese WWII|Aotaki Blue Green Clear Coat|Neutral Haze Grey USN (Post WWII)
Japanese Prop Brown|Lt Grey FS 36495|High Low Vis Lt Grey FS 36373|Medium Grey FS 36270|Sandgelb RLM 79|Olivegrun RLM 80|Purple (Purple Violet)
Bright Blue (Mecha)|Rail Tie Brown|Farm Tractor Green (Bright Green)|New Constr. Yellow (1990+)|Farm Tractor Yellow|Concrete 1 (Dark)
IDF Green (Current IDF AFV)|Earth Yellow Tan FS 30257 Merdec|Earth Red Brown FS 30117 Merdec|Sand FS 30277 Merdec|US Navy Flight Deck Blue 21
US Navy 5P Pale Grey Blue|Surf Green CH (1957)|Coral CH (1955) 626|Arcadian Blue FD (1965)|Lilac CY (1966)|Extra Dark Sea Grey|Dunkelbraun RAL 7017
Anthrazitgrau RAL 7016 (Anthracite)|Signalbraun RAL 8002|Mahogany (Flight Decks, Tools)|Pearl Starship White|Pearl Deep Green|Pearl Solid Gold
Pearl Deep Charcoal|Pearl Deep Blue|Pearl Red|Pearl Copper|Pearl Deep Black|Pearl Tropical Orange|Pearl Wild Berry|Pearl Kiwi Lime
Pearl Root Beer Brown|Iridescent Cherry Red|Iridescent Blue|Iridescent Plum Purple|Iridescent Candy Red|Iridescent Lemon Yellow
Iridescent Duck Teal|Iridescent Turquoise|Color Change Purple|Color Change Blue|Color Change Gold|Color Change Green|Color Change Red
Transparent Red|Transparent Blue|Transparent Green|Transparent Smoke (Window Tint)|Transparent Orange|OD/Dark Green 1968-74 FS 24087
Light Blue|Lavender|Pink|Flesh Tone (Base)|Gelbolive RAL 6014|French Blue (Cobalt Blue)|Crocus Yellow CH (1956) 695'''.replace('\n', '|').split('|')
assert len(MMP) == 179, len(MMP)
ITEMS = ROW1 + ROW2 + [(f'MMP-{i + 1:03d}', n) for i, n in enumerate(MMP)]
assert len(ITEMS) == 210


def group(c, n):
    if c.startswith('MMS') or c.startswith('MMB'): return 'Ȇ'
    if c.startswith('MMM') or c.startswith('MMC'): return 'Ȅ'
    if c.startswith('MMW'): return 'ȅ'
    k = int(c[4:])
    if 143 <= k <= 161: return 'ȁ'
    if 162 <= k <= 166: return 'Ȃ'
    if 167 <= k <= 171: return 'ȃ'
    return 'Ȁ'


def box(i, c):
    r, col = divmod(i, 21)
    y0, y1 = ROW_Y[r]
    x0 = X0 + PX * col
    w, h = 91, y1 - y0
    k = int(c[4:]) if c.startswith('MMP') else 0
    if 167 <= k <= 171: fx = (0.08, 0.3)    # transparent: solid end
    elif 162 <= k <= 166: fx = (0.05, 0.3)   # colour change: the named colour at the left end
    elif c == 'MMC-001': fx = (0.1, 0.9)
    else: fx = (0.25, 0.75)
    return [round(v * S) for v in (x0 + w * fx[0], y0 + h * 0.25, x0 + w * fx[1], y0 + h * 0.75)]


def sample(im, b):
    px = list(im.crop(b).get_flattened_data()) if hasattr(Image.Image, 'get_flattened_data') else list(im.crop(b).getdata())
    return '#%02x%02x%02x' % tuple(round(st.median(p[c] for p in px)) for c in range(3))


def main():
    im = Image.open(sys.argv[1]).convert('RGB')
    rows = [(group(c, n), n, c, sample(im, box(i, c)), box(i, c)) for i, (c, n) in enumerate(ITEMS) if c not in SKIP]
    src = open('data.js', encoding='utf-8').read()
    if '\n#Ȁ\n' in src:
        sys.exit('already present')
    head, body, tail = re.match(r'(.*?const RAW=`)(.*?)(`;.*)', src, re.S).groups()
    lines = []
    for g in 'ȀȁȂȃȄȅȆ':
        lines.append('#' + g)
        lines += [f'{n}|{c}|{h}' for gg, n, c, h, _ in rows if gg == g]
    open('data.js', 'w', encoding='utf-8').write(head + body.rstrip('\n') + '\n' + '\n'.join(lines) + tail)
    print('added', len(rows))
    if len(sys.argv) > 2:
        per = 51
        sheet = Image.new('RGB', (440 * 4, 40 * per), 'white')
        d = ImageDraw.Draw(sheet)
        for i, (g, n, c, h, b) in enumerate(rows):
            ox, oy = i // per * 440, i % per * 40
            sheet.paste(im.crop((b[0] - 20, b[1] - 20, b[2] + 20, b[3] + 20)).resize((38, 38)), (ox, oy))
            d.rectangle((ox + 42, oy, ox + 80, oy + 38), fill=h)
            d.text((ox + 86, oy + 12), f'{c} {n[:34]} {h}', fill='black')
        sheet.save(sys.argv[2])


if __name__ == '__main__':
    main()
