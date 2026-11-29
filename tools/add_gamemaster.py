"""Add Army Painter Gamemaster paints (the role-playing sets' own names) as group 'Ǥ' at the end of RAW in data.js.
Swatches are estimates sampled from the label hexes in Army Painter's product photos of the Adventure Starter and
Wandering Monsters sets (owner's uploads, kept in project files data/paint-sets/gamemaster-* and gm-wandering-monsters-*).
Top-row bottles sit in the shadow of the front row, so their samples are lifted by 1.085 (the white caps' brightness ratio).
Gamemaster bottles that carry a Warpaints Fanatic name (Plate Mail Metal, Strong Tone, Dark Tone, Topaz Skin, Rust Tone, Carnelian Skin, Carnelian Skin) are left to the
Fanatic paints already on the site. The code column holds the bottle's type (Metallic / Effects) so the paint types pick it up.
Army Painter's Gamemaster <-> Warpaints Fanatic colour comparison chart (owner's upload 2026-11-29, project files
data/paint-sets/gamemaster-fanatic-comparison-chart.jpg) names the Fanatic paint inside each Gamemaster bottle. Those get the
twin's swatch and a chart-documented match (MT source 'G'). The photo samples above are kept only for bottles whose twin
isn't on the site (Gorgon Skin, Cauldron Ooze: the chart's names for them are too small to read)."""
import json
TOP=1.085
CHIP=2
ROWS=[ # name, type, hex, shaded top row?
('Chaotic Black','','#131313',1),('Lawful White','','#cecac2',1),('Soft Leather','','#60453c',1),('Neutral Red','','#a1161a',1),
('Wildfire Orange','','#b54829',1),('Fresh Blood','Effects','#680916',1),('Kraken Blue','','#177ec3',0),('Orc Grey','','#6d727b',0),
('Rosy Skin','','#fe9e82',0),('Elven Green','','#237a45',0),('Angelic Yellow','','#fecf2b',0),('Dwarf Gold','Metallic','#906424',0),
('Rigid Leather','','#3d3737',1),('Magic Missile','','#29333c',1),('Skeleton Bones','','#b4a48c',1),('Zombie Flesh','','#79805f',1),
('Warlock Hex','','#4b472c',1),('Copper Coin','Metallic','#4d2e20',1),('Mutant Purple','','#78469c',0),('Dungeon Fungus','','#633748',0),
('Gorgon Skin','','#99d7d2',0),('Lycanthrope Grey','','#547ca3',0),('Phantasmal Illusion','','#fc9d42',0),('Cursed Weapon','Metallic','#394527',0),
('True Rust','Effects','#bf542b',0),
# Wilderness Adventures: front row from the bottle labels; back row (labels hidden) from the guide's colour chips,
# which print about 1.22x brighter than the labels of the same paints (Topaz Skin, Carnelian Skin, Dryad Green), so they're divided by 1.22.
('Fire Dragon','','#ac3440',0),('Dryad Green','','#93c552',0),('Hobgoblin Yellow','','#fef1af',0),
('Meteorite Metal','Metallic','#312d27',0),('Cauldron Ooze','Effects','#947c33',0),
('Bear Brown','','#5b5152',CHIP),('Polymorph Green','','#566167',CHIP),('Poisoned Leaf','','#7d9f8f',CHIP),('Aesir Gem','','#5a70ac',CHIP),
('Wyrm Blood','','#7e73c0',CHIP),('Swamp Tone','Wash','#696a52',CHIP)]
TWIN={'Chaotic Black':'Matt Black','Orc Grey':'Uniform Grey','Lawful White':'Matt White','Angelic Yellow':'Daemonic Yellow',
'Kraken Blue':'Crystal Blue','Neutral Red':'Pure Red','Elven Green':'Greenskin','Soft Leather':'Leather Brown','Rosy Skin':'Barbarian Flesh',
'Wildfire Orange':'Burning Ore','Dwarf Gold':'Greedy Gold','Fresh Blood':'True Blood',
'Dungeon Fungus':'Mulled Berry','Phantasmal Illusion':'Glowing Inferno','Skeleton Bones':'Bony Spikes','Mutant Purple':'Magecast Magenta',
'Magic Missile':'Deep Ocean Blue','Lycanthrope Grey':'Wolf Grey','Rigid Leather':'Brigandine Brown','Warlock Hex':'Prairie Ochre',
'Zombie Flesh':'Necrotic Flesh','Cursed Weapon':'Dark Emerald','Copper Coin':'True Copper','True Rust':'Fresh Rust',
'Dryad Green':'Leafy Green','Polymorph Green':'Scarab Green','Poisoned Leaf':'Medieval Forest','Aesir Gem':'Ultramarine Blue',
'Fire Dragon':'Dragon Red','Wyrm Blood':'Alien Purple','Hobgoblin Yellow':'Ice Yellow','Bear Brown':'Oak Brown',
'Meteorite Metal':'Rough Iron','Swamp Tone':'Military Shader'}
def lift(h,f): return '#'+''.join('%02x'%min(255,round(int(h[i:i+2],16)*f)) for i in (1,3,5))
s=open('data.js',encoding='utf-8').read()
a0=s.index('const RAW=`')+11
j=s.find('\n#Ǥ\n',a0)
if j>=0: s=s[:j]+s[s.index('`',j):]   # rebuild the block
b0=s.index('`',a0)
idx,g,i={},None,0
for l in s[a0:b0].split('\n'):
    if l.startswith('#'): g=l[1:]; continue
    if not l: continue
    idx.setdefault((g,l.split('|')[0]),(i,l.split('|')[2])); i+=1
rows,links=[],[]
for n,t,h,top in ROWS:
    h=lift(h,TOP) if top==1 else lift(h,1/1.22) if top==CHIP else h
    tw=TWIN.get(n)
    if tw:
        src=idx.get(('A',tw)) or idx.get(('Ŵ',tw))   # Military Shader is only on the site as Warpaints Legacy
        if not src: raise SystemExit(f'{n}: twin {tw} not in data.js')
        h=src[1]; links.append((i,src[0]))
    rows.append(f'{n}|{t}|{h}'); i+=1
s=s[:b0]+'\n#Ǥ\n'+'\n'.join(rows)+s[b0:]
m0=s.index('const MT=')+9; m1=s.index(';',m0)
mt=json.loads(s[m0:m1])
for k in list(mt):
    mt[k]=[x for x in mt[k] if x[1]!='G']
    if not mt[k]: del mt[k]
for a,b in links:
    for x,y in ((a,b),(b,a)): mt.setdefault(str(x),[]).append([y,'G'])
s=s[:m0]+json.dumps(mt,ensure_ascii=False,separators=(',',':'))+s[m1:]
open('data.js','w',encoding='utf-8').write(s)
print(len(rows),'paints,',len(links),'chart links')
