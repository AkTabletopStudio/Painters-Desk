// Runs the backlog list reader (backlog-import.js) on sample pastes and checks the entries that come out.
// Run from anywhere: node tools/test_list_import.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), parse = require('../backlog-import.js');
globalThis.window = {};
require('../backlog-units.js');
const index = window.BL_UNITS;
const file = n => readFileSync(new URL(`./list-import-fixtures/${n}`, import.meta.url), 'utf8');
const list = r => r.rows.map(x => `${x.qty} ${x.name}`);
const check = (name, r, want) => {
  assert.deepEqual(list(r), want.rows, name);
  if ('game' in want) assert.deepEqual([r.game, r.faction], [want.game, want.faction], name);
  assert.ok(r.rows.every(x => x.game === r.game && x.faction === r.faction), name);
  if (want.skipped) assert.deepEqual(r.skipped, want.skipped, name);
  console.log('ok', name);
};
const GW = ['1 Captain in Terminator Armour', '1 Lieutenant', '10 Intercessor Squad', '5 Terminator Squad', '1 Redemptor Dreadnought'];
const NR = ['1 Overlord', '10 Necron Warriors', '5 Lychguard', '3 Skorpekh Destroyers'];
const PLAIN = ['1 Lord-Vigilant on Gryph-stalker', '3 Prosecutors', '10 Liberators', '5 Vindictors', '2 Gryph-hounds'];
const BOX = ['1 Captain in Gravis Armour', '10 Intercessors', '3 Eradicators', '3 Outriders'];

check('Warhammer app export', parse(file('gw-app-40k.txt'), index), { game: 'Warhammer 40,000', faction: 'Ultramarines', rows: GW });
check('New Recruit export', parse(file('newrecruit-40k.txt'), index), { game: 'Warhammer 40,000', faction: 'Necrons', rows: NR });
check('plain list', parse(file('plain.txt'), index), { game: 'Warhammer Age of Sigmar', faction: 'Stormcast Eternals', rows: PLAIN, skipped: [] });
check('box contents', parse(file('box-contents.txt'), index), { game: 'Warhammer 40,000', faction: 'Space Marines', rows: BOX, skipped: ['This multipart plastic kit contains:'] });

// The unit names file can be missing: the counts must still hold.
check('Warhammer app export, no index', parse(file('gw-app-40k.txt')), { rows: GW });
check('New Recruit export, no index', parse(file('newrecruit-40k.txt')), { rows: NR });
check('box contents, no index', parse(file('box-contents.txt')), { game: '', faction: '', rows: BOX });

check('indents lost in the paste', parse(file('gw-app-40k.txt').replace(/^[ ]+/gm, ''), index), { rows: GW });
check('Windows line ends', parse(file('gw-app-40k.txt').replace(/\n/g, '\r\n'), index), { rows: GW });
check('points are never counts', parse('Necrons\nOverlord - 85 pts\n10x Necron Warriors (90 pts)\nLychguard (85)\n95 points: Skorpekh Lord', index),
  { game: 'Warhammer 40,000', faction: 'Necrons', rows: ['1 Overlord', '10 Necron Warriors', '1 Lychguard', '1 Skorpekh Lord'] });
check('several on one line', parse('3x prosecutors, 10 liberators and 2 Gryph-hounds', index), { rows: ['3 Prosecutors', '10 Liberators', '2 Gryph-hounds'] });
check('sergeant with no number', parse('Tactical Squad [90pts]\n. Sergeant: Bolter\n. 4x Marine: Bolter\n. . 4x Bolter'), { rows: ['5 Tactical Squad'] });
check('box extras skipped', parse('10x Liberators\n10x 32mm round bases\n1x Transfer sheet', index), { rows: ['10 Liberators'], skipped: ['10x 32mm round bases', '1x Transfer sheet'] });
check('other games', parse('Blorg Raiders x5\n2 Snarg Tanks', index), { game: '', faction: '', rows: ['5 Blorg Raiders', '2 Snarg Tanks'] });
check('a points total does not hide units', parse('40k\n1,000 points\n5 x Intercessor Squad\n- Captain x2\n1. Lieutenant', index), { game: 'Warhammer 40,000', faction: 'Space Marines', rows: ['5 Intercessor Squad', '2 Captain', '1 Lieutenant'] });
check('nothing pasted', parse('  \n', index), { game: '', faction: '', rows: [], skipped: [] });
