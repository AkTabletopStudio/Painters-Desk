"""Add Army Painter Gamemaster paints (the role-playing sets' own names) as group 'Ǥ' at the end of RAW in data.js.
Swatches are estimates sampled from the label hexes in Army Painter's product photos of the Adventure Starter and
Wandering Monsters sets (owner's uploads, kept in project files data/paint-sets/gamemaster-* and gm-wandering-monsters-*).
Top-row bottles sit in the shadow of the front row, so their samples are lifted by 1.085 (the white caps' brightness ratio).
Gamemaster bottles that carry a Warpaints Fanatic name (Plate Mail Metal, Strong Tone, Dark Tone, Topaz Skin, Rust Tone, Carnelian Skin, and Warpaints Historical Rosy Skin) are left to the
Fanatic paints already on the site. The code column holds the bottle's type (Metallic / Effects) so the paint types pick it up."""
import re
TOP=1.085
CHIP=2
ROWS=[ # name, type, hex, shaded top row?
('Chaotic Black','','#131313',1),('Lawful White','','#cecac2',1),('Soft Leather','','#60453c',1),('Neutral Red','','#a1161a',1),
('Wildfire Orange','','#b54829',1),('Fresh Blood','Effects','#680916',1),('Kraken Blue','','#177ec3',0),('Orc Grey','','#6d727b',0),
('Elven Green','','#237a45',0),('Angelic Yellow','','#fecf2b',0),('Dwarf Gold','Metallic','#906424',0),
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
def lift(h,f): return '#'+''.join('%02x'%min(255,round(int(h[i:i+2],16)*f)) for i in (1,3,5))
s=open('data.js').read()
j=s.find('\n#Ǥ\n')
if j>=0: s=s[:j]+s[s.index('`',j):]   # rebuild the block
i=s.index('`',s.index('const RAW=`')+11)
blk='\n#Ǥ\n'+'\n'.join(f"{n}|{t}|{lift(h,TOP) if top==1 else lift(h,1/1.22) if top==CHIP else h}" for n,t,h,top in ROWS)
open('data.js','w').write(s[:i]+blk+s[i:])
print(len(ROWS),'added')
