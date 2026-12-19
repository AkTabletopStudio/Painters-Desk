// Gear: the brushes, airbrushes, palettes and tools painters can review. Gear isn't on the colour wheel, so it has its
// own list: the curated items below (code-reviewed, ids never change) plus items painters suggest when theirs isn't
// listed (table gear, migration 0034, ids start with 'u-'). A suggestion stays "pending" until an admin approves it,
// renames it, or merges it into an existing item; until then reviews of it show only to their author.
// Names only: no hair, size or price claims here (those live in brush-guides.js with their sources).

export const GEAR_CATS = [
  ['brush', 'Brushes', '🖌️'], ['drybrush', 'Drybrushes', '🧹'], ['airbrush', 'Airbrushes', '💨'], ['compressor', 'Compressors', '⚙️'],
  ['palette', 'Palettes', '🎨'], ['handle', 'Painting handles', '🛠️'], ['cutter', 'Clippers & knives', '✂️'], ['light', 'Lights & magnifiers', '💡'],
  ['other', 'Other gear', '🧰'],
];
export const GEAR_CAT = new Map(GEAR_CATS.map(([k, t, i]) => [k, { k, t, i }]));

// [id, name, brand, category]
const LIST = [
  ['ap-hobby-brushes', 'Hobby brushes', 'The Army Painter', 'brush'],
  ['ap-kolinsky-masterclass', 'Wargamer Kolinsky Masterclass', 'The Army Painter', 'brush'],
  ['ap-insane-detail', 'Wargamer Insane Detail', 'The Army Painter', 'brush'],
  ['ap-monster-brush', 'Wargamer Monster Brush', 'The Army Painter', 'brush'],
  ['ap-vehicle-scenery', 'Wargamer Vehicle & Scenery Brush', 'The Army Painter', 'brush'],
  ['citadel-stc', 'STC brushes', 'Citadel', 'brush'],
  ['monument-pro-synthetic', 'Pro Synthetic brushes', 'Monument Hobbies', 'brush'],
  ['monument-pro-sable', 'Pro Sable brushes', 'Monument Hobbies', 'brush'],
  ['princeton-velvetouch-3950', 'Velvetouch Series 3950', 'Princeton', 'brush'],
  ['wn-series-7', 'Series 7', 'Winsor & Newton', 'brush'],
  ['wn-series-7-miniature', 'Series 7 Miniature', 'Winsor & Newton', 'brush'],
  ['raphael-8404', '8404 Kolinsky Sable', 'Raphaël', 'brush'],
  ['rosemary-series-33', 'Series 33 Kolinsky Sable', 'Rosemary & Co', 'brush'],
  ['artis-opus-s', 'Series S', 'Artis Opus', 'brush'],
  ['artis-opus-m', 'Series M', 'Artis Opus', 'brush'],
  ['davinci-maestro-10', 'Maestro Series 10', 'da Vinci', 'brush'],
  ['artis-opus-d', 'Series D', 'Artis Opus', 'drybrush'],
  ['ap-masterclass-drybrush', 'Masterclass Drybrush Set', 'The Army Painter', 'drybrush'],
  ['ap-wargamer-drybrush', 'Wargamer Small and Large Drybrush', 'The Army Painter', 'drybrush'],
  ['citadel-dry-brushes', 'Dry brushes', 'Citadel', 'drybrush'],
  ['hs-infinity', 'Infinity', 'Harder & Steenbeck', 'airbrush'],
  ['hs-evolution', 'Evolution', 'Harder & Steenbeck', 'airbrush'],
  ['iwata-eclipse-hp-cs', 'Eclipse HP-CS', 'Iwata', 'airbrush'],
  ['iwata-neo-cn', 'NEO for Iwata CN', 'Iwata', 'airbrush'],
  ['badger-patriot-105', 'Patriot 105', 'Badger', 'airbrush'],
  ['mr-hobby-procon-boy', 'Procon Boy', 'Mr. Hobby', 'airbrush'],
  ['iwata-smart-jet-pro', 'Smart Jet Pro', 'Iwata', 'compressor'],
  ['iwata-ninja-jet', 'Ninja Jet', 'Iwata', 'compressor'],
  ['redgrass-everlasting', 'Everlasting Wet Palette', 'Redgrass Games', 'palette'],
  ['ap-wet-palette', 'Wet Palette', 'The Army Painter', 'palette'],
  ['masterson-sta-wet', 'Sta-Wet Handy Palette', 'Masterson', 'palette'],
  ['citadel-palette', 'Palette', 'Citadel', 'palette'],
  ['citadel-painting-handle', 'Painting Handle', 'Citadel', 'handle'],
  ['redgrass-rgg360', 'RGG360 Painting Handle', 'Redgrass Games', 'handle'],
  ['citadel-fine-detail-cutters', 'Fine Detail Cutters', 'Citadel', 'cutter'],
  ['ap-plastic-frame-cutter', 'Plastic Frame Cutter', 'The Army Painter', 'cutter'],
  ['godhand-spn-120', 'Ultimate Nipper SPN-120', 'GodHand', 'cutter'],
  ['tamiya-sharp-side-cutter', 'Sharp Pointed Side Cutter', 'Tamiya', 'cutter'],
  ['xuron-170-ii', 'Micro-Shear 170-II', 'Xuron', 'cutter'],
  ['citadel-knife', 'Knife', 'Citadel', 'cutter'],
  ['xacto-1-knife', 'No. 1 Precision Knife', 'X-Acto', 'cutter'],
  ['donegan-optivisor', 'OptiVISOR', 'Donegan', 'light'],
];
export const GEAR = LIST.map(([id, n, b, c]) => ({ id, n, b, c }));
export const GEAR_BY_ID = new Map(GEAR.map(g => [g.id, g]));

export const GEAR_ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
export const SUGGESTED = id => id.startsWith('u-');
