// Reads a pasted army list or box contents into backlog entries: window.blParseList(text, index) ->
// {game, faction, rows:[{game,faction,name,qty}], skipped:[lines it could not use]}.
// index (optional) is [[game, [[faction, [units]]]]], the same shape as backlog-units.js. Loaded the first time a list is read.
(function(root){
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f'’‘`]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const HEAD=/^(epic hero(es)?|characters?|battleline|dedicated transports?|other datasheets|allied units|fortifications?|infantry|mounted|vehicles?|monsters?|beasts?|swarms?|hq|troops|elites|fast attack|heavy support|flyers?|lords? of war|(general s |generals )?regiment( \d+)?|auxiliary units|faction terrain|heroes|cavalry|artillery|war machines|core( units)?|special( units)?|rare( units)?|configuration)$/;
const SIZE=/^(combat patrol|incursion|strike force|onslaught)$/;
// Box extras and kit blurb that carry a number but aren't models.
const EXTRA=/\b(bases?|transfers?|decals?|sprues?|dice|rulebook|core rules|book|booklet|cards?|components|parts|pieces|rulers?|tokens)\b/i;
const ALIAS={'40k':'Warhammer 40,000','40 000':'Warhammer 40,000',aos:'Warhammer Age of Sigmar','age of sigmar':'Warhammer Age of Sigmar','old world':'Warhammer: The Old World','horus heresy':'The Horus Heresy','kill team':'Warhammer 40,000: Kill Team'};
const N='[\\d,.]+\\s*',P='(?:pts?|points?)';
// Points: "(95 points)", "(170)", "[9 PL, 160pts]" with anything after it, or "85 pts" at either end. Taken off before any count is read.
const COST=[new RegExp(`\\s*(?:\\(${N}${P}?\\)|\\[[^\\]]*\\d\\s*${P}\\b[^\\]]*\\])\\s*:?`,'i'),new RegExp(`\\s*[-–:,]?\\s+${N}${P}\\.?$`,'i'),new RegExp(`^${N}${P}\\b\\s*[-–:]?\\s*`,'i')];
const cut=s=>{for(const r of COST){const m=r.exec(s);if(m)return{head:(m.index?s.slice(0,m.index):s.slice(m[0].length)).trim(),tail:m.index?s.slice(m.index+m[0].length).trim():'',pts:+(/[\d,.]+(?=\s*(?:pts?|points?|\)))/i.exec(m[0])||['0'])[0].replace(/\D/g,'')}}return null};
const count=s=>{let m;
 if(m=/^(?:(\d{1,3})\s*[x×]|[x×]\s*(\d{1,3})|(\d{1,3})(?=\s))\s*(\D.*)$/i.exec(s))return[+(m[1]||m[2]||m[3]),m[4].trim()];
 if(m=/^(.*\S)\s+[x×]\s*(\d{1,3})$/i.exec(s)||/^(.*\S)\s*\((\d{1,3}) models?\)$/i.exec(s))return[+m[2],m[1]];
 return[0,s]};
// Splits "10x Warrior (Gauss reaper, Knife), Leader" at the commas outside brackets.
const parts=s=>{const o=[''];let d=0;for(const c of s){if(c==='(')d++;if(c===')')d--;if(c===','&&!d)o.push('');else o[o.length-1]+=c}return o.map(x=>x.trim()).filter(Boolean)};
const part=s=>{const[n,r]=count(s),m=/^([^(:]+)[(:]/.exec(r);return{n,name:(m?m[1]:r).trim(),gear:!!m}};
const one=s=>norm(s).replace(/ squad$/,'').replace(/s$/,'');
// A unit's parts are models when they carry their own wargear (or share the unit's name); the rest is the unit's wargear.
function models(u){const own=u.parts.filter(p=>p.n&&(p.gear||one(p.name)===one(u.name)));if(!own.length)return u.n||1;
 const t=own.reduce((a,p)=>a+p.n,0)+u.parts.filter(p=>!p.n&&p.gear&&!/^(enhancements?|warlord|wargear|weapons?|relics?|traits?)\b/i.test(p.name)).length;
 return!u.n||u.n===t?t:u.n*t}

function parse(text,index){
 const games=(index||[]).reduce((M,[g,fs])=>{let G=M.get(g);if(!G)M.set(g,G={n:g,f:new Map(),u:new Map(),v:new Map()});
  fs.forEach(([f,us])=>{if(f)G.f.set(norm(f),f);us.forEach(u=>{const v=one(u);G.u.set(norm(u),u);if(!G.v.has(v))G.v.set(v,new Set());if(f)G.v.get(v).add(f)})});return M},new Map());
 const known=s=>{const k=norm(s);return[...games.values()].some(G=>G.u.has(k))};
 const names=[...[...games.keys()].map(g=>[norm(g),g]),...Object.entries(ALIAS)].sort((a,b)=>b[0].length-a[0].length);
 const lines=String(text||'').split(/\r?\n/).map(raw=>({raw:raw.trim(),pad:/^\s{2,}|^\t/.test(raw)})).filter(l=>l.raw&&!/^[-=_*~]+$/.test(l.raw)&&!/^(exported|created|generated) (with|by|using)\b/i.test(l.raw));
 const isHead=s=>HEAD.test(norm(s)),app=lines.some(l=>{const c=cut(l.raw);return c&&c.head&&c.pts<500}),first=lines.findIndex(l=>isHead((cut(l.raw)||{head:l.raw}).head));
 const units=[],skipped=[],facs=[];let game='',cur=null,extra=null;
 const header=s=>{let hit=false;const h=' '+norm(s)+' ',g=names.find(([k])=>h.includes(` ${k} `));
  if(g){game=game||g[1];hit=true}
  s.split(/\s[-–—]\s|[|:()[\]+/,]/).forEach(t=>{const k=norm(t);if(k&&[...games.values()].some(G=>G.f.has(k))){facs.push(k);hit=true}});return hit};
 const add=(name,n,tail)=>{cur={name:name.replace(/[\s:;,.]+$/,''),n,parts:tail?parts(tail).map(part):[]};units.push(cur);extra=null};
 lines.forEach(({raw,pad},i)=>{
  if(/^\+/.test(raw)){header(raw);cur=null;return}
  const mark=/^(?:[-*•‣·–—◦○]|\.(?=\s))+\s*/.exec(raw),c=cut(raw);
  const body=s=>s.replace(/^(?:[-*•‣·–—◦○.]\s*)+/,'').replace(/^\d+[.)]\s+/,'').replace(/^char\d+:\s*/i,'');
  if(app&&!c&&cur&&(mark||pad)){
   if(/^[◦○]|^\.\s*\./.test(raw)){if(extra)extra.gear=true}
   else if(mark){extra=part(body(raw));cur.parts.push(extra)}
   return}
  if(isHead((c||{head:raw}).head)){cur=null;return}
  if(c){const[n,name]=count(body(c.head)),k=known(name);
   if(!k&&(SIZE.test(norm(name))||!n&&(i<first||i===0&&c.pts>=500))){if(!header(c.head)&&!SIZE.test(norm(name)))skipped.push(raw);return}
   if(name)add(name,n,c.tail);else skipped.push(raw);return}
  const s=body(raw);
  if(!units.length&&!known(s)&&!count(s)[0]&&header(s))return;
  const listed=/[(]/.test(s)?[s]:s.split(/(?:,\s*(?:and\s+)?|\s+and\s+)(?=\d{1,3}\s*[x×]?\s)/i);
  listed.forEach(t=>{const[n,name]=count(t.trim()),k=known(name);
   if(k?n||!app||!pad:!app&&(n?!EXTRA.test(name):name.length<=60&&!/[.:;!?]/.test(name)&&!EXTRA.test(name))){add(name,n,'');cur=null}
   else if(!(app&&cur))skipped.push(t.trim())})});
 // Game and faction: what the header says counts most, then how many of the units each game knows ("Intercessors" counts for
 // "Intercessor Squad"). A tie stays blank for the painter to fill in.
 const votes=units.map(u=>one(u.name)),top=xs=>{xs=xs.filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);return xs.length&&(xs.length===1||xs[0][1]>xs[1][1])?xs[0][0]:''};
 if(!game)game=top([...games.values()].map(G=>[G.n,facs.filter(f=>G.f.has(f)).length*10+votes.filter(v=>G.v.has(v)).length]));
 const G=games.get(game),fk=facs.filter(f=>!G||G.f.has(f)).pop();
 const faction=fk?(G||[...games.values()].find(x=>x.f.has(fk))).f.get(fk):G?top([...G.f.values()].map(f=>[f,votes.filter(v=>G.v.get(v)?.has(f)).length])):'';
 const rows=units.map(u=>({game,faction,name:(G?.u.get(norm(u.name))||u.name).slice(0,120),qty:Math.max(1,Math.min(999,models(u)))}));
 return{game,faction,rows,skipped}}
if(typeof module!=='undefined'&&module.exports)module.exports=parse;else root.blParseList=parse;
})(typeof window!=='undefined'?window:globalThis);
