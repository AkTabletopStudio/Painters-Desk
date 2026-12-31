// Accounts, "My paints" collection, recipes & tutorials, and comments.
// Talks to the Worker API at /api/*. If the API isn't reachable (offline, or a static-only deploy),
// these extra pages stay hidden and the colour wheel works exactly as before.
(function(){
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Turn web links in user-written text into safe clickable links. Text is escaped first; only http(s) and www. links count.
const URL_RE=/\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;
function linkify(s){s=String(s??'');let out='',last=0;for(const m of s.matchAll(URL_RE)){let u=m[0];
 for(;;){const c=u.slice(-1);if(/[.,;:!?'*]/.test(c)){u=u.slice(0,-1);continue}const o={')':'(',']':'['}[c];if(o&&u.split(c).length>u.split(o).length){u=u.slice(0,-1);continue}break}
 if(m.index>0&&/[\w@.\/-]/.test(s[m.index-1]))continue;let href=/^www\./i.test(u)?'https://'+u:u;try{const p=new URL(href);if(!/^https?:$/.test(p.protocol)||!p.hostname.includes('.'))continue;href=p.href}catch{continue}
 out+=esc(s.slice(last,m.index))+`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer nofollow ugc">${esc(u)}</a>`;last=m.index+u.length}
 return out+esc(s.slice(last))}
const BYKEY=new Map(P.map(p=>[p.k,p]));
// Paints renamed after people had already saved them: old key -> current key. Migration 0014 rewrites the stored keys;
// until it runs, a collection still holding an old key is moved across the first time it loads.
const RENAMED={'M|S13|Dark Sea Blue':'M|S13|Dark Sea Ben','E|E019|Pthalo Turquoise Light':'E|E019|Phthalo Turquoise Light','S||Tidal Navy':'S||Tidal Wave','d||Golfag Brown':'d||Golgfag Brown','u|72.060|':'u|72.060|Tinny Tin','6|4112|Dead Flush':'6|4112|Dead Flesh','K|AK17074|Us Olive Uniform':'K|AK17074|US Olive Uniform'};
// The owned set only holds keys of paints that exist, so "N paints owned" matches what the wheel can show.
const ownSet=ks=>new Set(ks.map(k=>RENAMED[k]||k).filter(k=>BYKEY.has(k)));
// Water is a tutorial-only mix item (for thinning, washes and glazes). It isn't a paint, so it never goes on the wheel or in collections.
const WATER={k:'water',n:'Water',h:'linear-gradient(#f2fbff,#a9d6ee)'};
const mixP=k=>k===WATER.k?WATER:BYKEY.get(k);
const VIEWS=['welcome','changelog','palettes','wheel','paints','recipes','recipe','edit','account','profile','reset','admin','painters','inbox','people','forum','testing','backlog','mygear','notes'];
let ME=null,INFO=null,API=false;
// Saved mixes (My mix paints): loaded with the collection, handed to the wheel (app.js pdSetMixes). MIXOK is false until migration 0020 is live.
let MIXES=[],MIXOK=false;window.pdMixOK=()=>MIXOK;
// Custom paints (migration 0029): the user's own paints that aren't in the catalogue, loaded with the collection and handed to the
// wheel (app.js pdSetCustom). CUSOK is false until the migration is live. Private to the user; their colour never touches data.js.
let CUS=[],CUSOK=false;
window.pdAddMix=async m=>{const r=await api('/mixes',{method:'POST',body:m});MIXES.push(r.mix);pdSetMixes(MIXES);if(location.hash==='#/paints')renderMixes()};
window.pdDelMix=async id=>{await api('/mixes/'+encodeURIComponent(id),{method:'DELETE'});MIXES=MIXES.filter(x=>x.id!==id);pdSetMixes(MIXES);if(location.hash==='#/paints')renderMixes()};
// Shopping list: paints the painter wants to buy (table wants, migration 0022). WANTOK is false until that is live, which hides every ☆ button.
// DET: pots, SKU and colour per owned paint (from a CSV import or the count buttons); DETOK once the server has migration 0024.
let DET=new Map(),DETOK=false;
let WANT=new Set(),WANTOK=false,wantPend={add:new Set(),remove:new Set()},wantT=0;
// A paint you already own can go on the list too, when it has run out or is running low: it stays in your collection,
// flagged Restock on the list and in My paints list, and Got it just takes it off the list.
const wantTxt=k=>OWN&&OWN.has(k)?(WANT.has(k)?'★ On shopping list to restock':'↻ Ran out / running low'):(WANT.has(k)?'★ On shopping list':'☆ Add to shopping list');
const wantTip=k=>OWN&&OWN.has(k)?(WANT.has(k)?'Tap to take it off your shopping list':'Put it on your shopping list to buy again. It stays in your collection'):'';
const wantBtn=p=>!WANTOK||!p||p.mix||p.g==='B'?'':`<button type="button" class="lnk sgw${WANT.has(p.k)?' on':''}" data-want="${esc(p.k)}" aria-pressed="${WANT.has(p.k)}"${wantTip(p.k)?` title="${wantTip(p.k)}"`:''}>${wantTxt(p.k)}</button>`;
function wantSync(){document.querySelectorAll('[data-want]').forEach(b=>{const k=b.dataset.want,o=WANT.has(k);b.classList.toggle('on',o);b.setAttribute('aria-pressed',o);b.textContent=wantTxt(k);if(wantTip(k))b.title=wantTip(k);else b.removeAttribute('title')});
 document.querySelectorAll('#ownL [data-ok]').forEach(c=>c.classList.toggle('rs',WANT.has(c.dataset.ok)))}
window.pdWantBtn=wantBtn;
// Add to / remove from My paints straight from the wheel's selected paint (guideLinks in app.js). Signed out, a link to sign in.
const ownTxt=o=>o?'★ In my paints':'＋ Add to my paints';
const ownBtn=p=>!p||p.mix||p.g==='B'?'':OWN?`<button type="button" class="btn sm sgo${OWN.has(p.k)?' on':''}" data-own="${esc(p.k)}" aria-pressed="${OWN.has(p.k)}" title="${OWN.has(p.k)?'In your collection. Tap to remove it':'Add it to your collection'}">${ownTxt(OWN.has(p.k))}</button>`:API?'<a href="#/account">Sign in to add it to My paints</a>':'';
window.pdOwnBtn=ownBtn;
// Keeps every Add to my paints button (and the shopping list buttons, which say Ran out for owned paints) in step with the collection.
function ownSync(){if(!OWN)return;document.querySelectorAll('[data-own]').forEach(b=>{const o=OWN.has(b.dataset.own);b.classList.toggle('on',o);b.setAttribute('aria-pressed',o);b.textContent=ownTxt(o);b.title=o?'In your collection. Tap to remove it':'Add it to your collection'});
 wantSync()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-own]');if(!b||!OWN)return;e.preventDefault();const k=b.dataset.own,on=!OWN.has(k);setOwned([k],on);undoBar([k],on);if(paintsRedraw)paintsRedraw();
 // On the wheel, redraw so the ★ marks in the selected paint's chips update too.
 if(b.closest('#sel')&&typeof sel!=='undefined'&&sel&&sel.k===k)draw()});
// Paint pages link here with &own=1 (app.js paintLink sets pdOwnAsk): add that paint once the account has loaded.
window.pdOwnNow=()=>{const k=window.pdOwnAsk;if(!k||!ME||!OWN)return;window.pdOwnAsk=null;if(BYKEY.has(k)&&!OWN.has(k)){setOwned([k],true);undoBar([k],true)}};
// Paint pages and their pop-up link here with &want=1 (app.js paintLink sets pdWantAsk): put that paint on the shopping list.
window.pdWantNow=()=>{const k=window.pdWantAsk;if(!k||!ME||!WANTOK)return;window.pdWantAsk=null;if(BYKEY.has(k)&&!WANT.has(k))setWant([k],true)};
function setWant(keys,on){keys.forEach(k=>{if(on){WANT.add(k);wantPend.add.add(k);wantPend.remove.delete(k)}else{WANT.delete(k);wantPend.remove.add(k);wantPend.add.delete(k)}});
 wantSync();renderShop();clearTimeout(wantT);wantT=setTimeout(async()=>{const b={add:[...wantPend.add],remove:[...wantPend.remove]};wantPend={add:new Set(),remove:new Set()};if(!b.add.length&&!b.remove.length)return;
  try{const r=await api('/wants',{method:'PUT',body:b});if(!r.unavailable){WANT=new Set(r.paints);renderShop()}}catch(e){const m=$('shopM');if(m)m.textContent=e.message}},500)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-want]');if(!b||!WANTOK)return;e.preventDefault();setWant([b.dataset.want],!WANT.has(b.dataset.want))});
function shopText(){const by={};[...WANT].map(k=>BYKEY.get(k)).filter(Boolean).forEach(p=>{const b=BRANDS[BR_OF[p.g]][0];(by[b]=by[b]||[]).push(p)});
 return'My Painters Desk shopping list\n'+Object.entries(by).map(([b,ps])=>'\n'+b+'\n'+ps.map(p=>'- '+p.n.trim()+' ('+GL[p.g]+(p.c?', '+p.c:'')+')'+(OWN&&OWN.has(p.k)?' - restock':'')).join('\n')).join('\n')+'\n'}
// #/paints?shop=1 (the "See list" link on paint pages and brand lists, worker/seo.js WANT_JS) opens the shopping list and scrolls to it.
function renderShop(){const el=$('shopP');if(!el)return;const wr=$('shopd')||el;if(!WANTOK){wr.hidden=true;return}wr.hidden=false;
 renderWish();
 if(/[?&]shop=1/.test(location.hash)){history.replaceState(history.state,'','#/paints');if(wr.tagName==='DETAILS')wr.open=true;setTimeout(()=>wr.scrollIntoView({block:'start'}),0)}
 const ps=[...WANT].map(k=>BYKEY.get(k)).filter(Boolean),by={};ps.forEach(p=>{const b=BRANDS[BR_OF[p.g]][0];(by[b]=by[b]||[]).push(p)});
 if($('shopN'))$('shopN').textContent=ps.length?`(${ps.length})`:'';
 el.innerHTML=(ps.length?`<div class="row shb"><button type="button" class="btn" id="shopCopy">Copy list</button><button type="button" class="btn" id="shopWheel">Show on wheel</button><span class="s" id="shopM"></span></div>`+
  Object.entries(by).map(([b,l])=>`<h3>${esc(b)}</h3><div class="shl">${l.map(p=>`<div class="shr"><span class="nsw" style="background:${p.h}"></span><div class="nnm"><b>${esc(p.n)}</b><span>${esc(GL[p.g])}${p.c?' · '+esc(p.c):''}</span>${OWN&&OWN.has(p.k)?'<span class="shrs" title="You own this one and it has run out or is running low">↻ Restock</span>':''}</div>${window.pdAmz?pdAmz.a(pdAmz.paint(p),'🛒<span class="amzt"> Amazon</span>','btn'):''}<button type="button" class="btn" data-got="${esc(p.k)}" title="${OWN&&OWN.has(p.k)?'Bought more: take '+esc(p.n)+' off the list':'Add '+esc(p.n)+' to my collection'}">Got it</button><button type="button" class="lnk sgx" data-wrm="${esc(p.k)}" aria-label="Remove ${esc(p.n)} from the list">Remove</button></div>`).join('')}</div>`).join('')+
  '<p class="s">Tap <b>Got it</b> when you buy one: it moves into your collection. A <b>↻ Restock</b> paint is already in your collection, so it just comes off the list.<span class="amz"> <b>🛒 Amazon</b> searches Amazon for that paint (paid link: as an Amazon Associate we earn from qualifying purchases).</span></p>'
  :'<p class="s">Nothing on your list yet. Tap <b>☆ Add to shopping list</b> on a suggested paint below, on a paint page, or on any paint you select on the wheel. Run out of a paint you own? Tap it in <b>My paints list</b> and choose <b>↻ Ran out / running low</b>.</p>');
 const c=$('shopCopy');if(c)c.onclick=async()=>{try{await navigator.clipboard.writeText(shopText());$('shopM').textContent='Copied.'}catch(e){$('shopM').textContent='Could not copy here.'}};
 const w=$('shopWheel');if(w)w.onclick=()=>showOnWheel([...WANT]);
 el.querySelectorAll('[data-wrm]').forEach(b=>b.onclick=()=>setWant([b.dataset.wrm],false));
 el.querySelectorAll('[data-got]').forEach(b=>b.onclick=()=>{const k=b.dataset.got;if(OWN&&OWN.has(k)){setWant([k],false);return}setOwned([k],true);setWant([k],false);if(paintsRedraw)paintsRedraw()})}
window.pdApi=()=>API; // the wheel's From a photo offers Save as palette card only when accounts work

// Someone who sends feedback without signing in keeps a random token in this browser, so the team's replies can
// find their way back to them in Messages. It goes with every API call; the server only stores its hash.
const FBT='pd-fbt',fbToken=()=>{try{return localStorage.getItem(FBT)||''}catch(e){return ''}};
function newFbToken(){let t=fbToken();if(t)return t;const a=crypto.getRandomValues(new Uint8Array(24));t=btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');try{localStorage.setItem(FBT,t)}catch(e){}return t}
async function api(path,{method='GET',body,keepalive=false}={}){
 const h=body?{'Content-Type':'application/json'}:{},t=fbToken();if(t)h['X-Pd-Token']=t;
 const r=await fetch('/api'+path,{method,credentials:'same-origin',headers:h,body:body?JSON.stringify(body):undefined,keepalive});
 const d=await r.json().catch(()=>({}));
 if(!r.ok){const e=new Error(d.error||'Something went wrong ('+r.status+')');e.status=r.status;e.data=d;throw e}
 return d}
const fmtDate=t=>new Date(t).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});
// Recipe and palette cards lead with the colour strip (one band per layer or colour); tutorial cards lead with the model photo.
// A palette is a set of paints matched to a photo's colours; it is stored and shown like a recipe whose layers are its colours.
const KIND={recipe:{c:'trec',t:'Recipe',u:'layer'},tutorial:{c:'ttut',t:'Tutorial',u:'step'},palette:{c:'tpal',t:'Palette',u:'colour'},challenge:{c:'tchal',t:'Challenge',u:'colour'},desk:{c:'tdesk',t:'Showcase',u:'photo'},review:{c:'trev',t:'Review',u:'photo'}},kindOf=r=>KIND[r.kind]||KIND.recipe;
// Feed cards: all the same size, so the grid reads like the Showcase wall. The picture area is the cover photo
// (tutorials, Showcase, challenges) or the colour bands (recipes and palettes: one band per layer or colour), with the
// kind tag and the step/layer/photo count on top. Then a one-line title, a short summary, paint dots and who posted it.
const cardMedia=r=>{const ph=r.cover&&r.kind!=='recipe'&&r.kind!=='palette';let c=(r.layers||[]).map(layerHex).filter(Boolean);
 if(!ph&&r.kind==='review'&&r.meta?.gear)return `<div class="gearph" aria-hidden="true">${rvProd(r).ic}</div>`;
 if(!c.length&&!ph)c=(r.kind==='review'?rvProd(r).hexes:r.paints||[]).map(k=>BYKEY.get(k)?.h).filter(Boolean).slice(0,8);
 const bands=cls=>c.length?`<div class="cbands${cls}">${c.map(h=>`<i style="background:${h}"></i>`).join('')}</div>`:'';
 return ph?`<img src="${imgURL(r.cover)}" alt="" loading="lazy">${r.kind==='challenge'?bands(' mini'):''}`:bands('')};
const cardHTML=r=>{if(r.kind==='review')return rvTile(r);const K=kindOf(r),dk=r.kind==='desk',n=dk?r.photos||1:r.kind==='tutorial'?r.steps:(r.layers||[]).length,ps=r.kind==='challenge'?[]:r.paints||[],pub=r.visibility==='public';
 return `<a class="dtile ctile k-${esc(r.kind)}" href="#/recipe/${esc(r.id)}" title="${esc(r.title)}"><div class="cmed">${cardMedia(r)}</div><span class="tag ${K.c} ckind">${K.t}</span>${r.visibility==='private'?'<span class="dn dp cpriv">Private</span>':''}${n?`<span class="dn">${n} ${K.u}${n===1?'':'s'}</span>`:''}
<span class="cban"><b class="ctitle">${esc(r.title)}</b>${r.summary?`<span class="csum">${esc(r.summary)}</span>`:''}${ps.length?`<span class="cdots">${ps.slice(0,8).map(k=>swatch(BYKEY.get(k))).join('')}${ps.length>8?`<em>+${ps.length-8}</em>`:''}</span>`:''}<span class="cby">${avHTML(r.author)}<em>${esc(r.author.name)}</em>${pub?`<span class="cst">${bottle(1)} ${r.votes.toLocaleString()}</span>`:''}</span></span></a>`};
/* ---------- reviews ----------
   A review rates one paint or one boxed set (worker/reviews.js). It is a post of kind 'review': the paint is its only key in
   paints, a set is meta.set {n,b,c}. meta also holds rating (1-5), aspects, tags, used and had, whose labels come from
   GET /api/reviews/spec (REV_SPEC). Upvotes read as "Helpful" on reviews. */
let REV_SPEC=null;const revSpec=async()=>REV_SPEC||(REV_SPEC=(await api('/reviews/spec')).spec);
// Gear (brushes, airbrushes, tools: worker/gear.js) comes from GET /api/gear: the curated list, approved suggestions and
// your own suggestions still waiting for approval. A gear review keeps {id,n,b,c} in meta.gear. The kinds' names and icons
// are repeated here so tiles can show them before the list loads: keep them in step with GEAR_CATS.
const GEAR_C={brush:['Brushes','🖌️'],drybrush:['Drybrushes','🧹'],airbrush:['Airbrushes','💨'],compressor:['Compressors','⚙️'],palette:['Palettes','🎨'],handle:['Painting handles','🛠️'],cutter:['Clippers & knives','✂️'],tool:['Hobby tools','🔧'],light:['Lights & magnifiers','💡'],other:['Other gear','🧰']};
let GEAR_L=null;const gearList=async()=>GEAR_L||(GEAR_L=await api('/gear'));
const rvSet=m=>m&&m.set?SG_SETS.find(s=>s.n===m.set.n&&s.b===m.set.b)||null:null;
// What a review is about: name, brand and range line, swatch colour, and the paint keys whose colours stand in for a photo.
function rvProd(r){const m=r.meta||{};
 if(m.gear){const C=GEAR_C[m.gear.c]||GEAR_C.other;return{gear:m.gear,n:m.gear.n,sub:(m.gear.b?m.gear.b+' · ':'')+C[0],ic:C[1],hexes:[],h:'',p:null}}
 if(m.set){const s=rvSet(m),ks=s?sgSetPaints(s).map(p=>p.k):[];return{set:1,n:m.set.n,sub:'Paint set · '+m.set.b+(m.set.c?' · '+m.set.c:''),hexes:ks,h:ks.length?BYKEY.get(ks[0])?.h:'#999',p:null}}
 const p=BYKEY.get((r.paints||[])[0]);return p?{n:p.n,sub:(p.g in BR_OF?BRANDS[BR_OF[p.g]][0].split(' / ')[0]+' · ':'')+GL[p.g]+(p.c?' · '+p.c:''),hexes:[p.k],h:p.h,p}:{n:'A paint no longer on the site',sub:'',hexes:[],h:'#999',p:null}}
const starsHTML=(v,cls='')=>{const f=Math.round(v);return `<span class="rvstars${cls?' '+cls:''}" role="img" aria-label="${v} out of 5 stars">${'★'.repeat(f)}<span>${'★'.repeat(5-f)}</span></span>`};
const rvTile=r=>{const P=rvProd(r),pub=r.visibility==='public',rt=(r.meta||{}).rating||0;
 return `<a class="dtile ctile k-review" href="#/recipe/${esc(r.id)}" title="${esc(r.title)}"><div class="cmed">${cardMedia(r)}</div><span class="tag trev ckind">Review</span>${r.visibility==='private'?'<span class="dn dp cpriv">Private</span>':''}<span class="rvb" aria-label="${rt} out of 5 stars">★ ${rt}</span>
<span class="cban"><b class="ctitle rvpt">${P.gear?`<i class="gic">${P.ic}</i>`:`<i style="background:${P.h}"></i>`}${esc(P.n)}</b><span class="rvhl">${esc(r.title)}</span>${r.summary?`<span class="csum">${esc(r.summary)}</span>`:''}<span class="cby">${avHTML(r.author)}<em>${esc(r.author.name)}</em>${pub?`<span class="cst" title="Found it helpful">👍 ${r.votes.toLocaleString()}</span>`:''}</span></span></a>`};
// The top of one review: what it's about, the stars, detail ratings, how they used it, quick tags and the photos.
function rvTop(r,spec){const P=rvProd(r),m=r.meta||{},S=spec[P.gear?'gear':P.set?'set':'paint'],lab=(a,k)=>(a.find(x=>x[0]===k)||[])[1]||k;
 const asp=S.aspects.filter(([k])=>m.aspects&&m.aspects[k]);
 const facts=[(m.used||[]).length&&['Used for',m.used.map(k=>lab(spec.used,k)).join(', ')],m.had&&['Had it for',lab(spec.had,m.had).toLowerCase()]].filter(Boolean);
 const ph=[r.cover,...r.steps.map(s=>s.image)].filter(Boolean);
 return `<div class="rvtop"><div class="rvgal">${ph.length?`<a href="${imgURL(ph[0])}" target="_blank" data-big="${esc(ph[0])}"><img class="ph cover" src="${imgURL(ph[0])}" alt="${esc(r.title)}"></a>${ph.length>1?`<div class="dgal">${ph.slice(1).map((id,i)=>`<a href="${imgURL(id)}" target="_blank" data-big="${esc(id)}"><img class="ph" src="${imgURL(id)}" alt="${esc(r.title)}, photo ${i+2}" loading="lazy"></a>`).join('')}</div>`:''}`:`<div class="rvnoph${P.gear?' gearph':''}">${P.gear?P.ic:''}${P.hexes.slice(0,12).map(k=>`<i style="background:${BYKEY.get(k)?.h||'#999'}"></i>`).join('')}</div>`}</div>
 <div class="panel rvcard">${P.gear?`<a class="rvprod" href="/gear/${encodeURIComponent(P.gear.id)}" title="All reviews of this"><span class="rvbig gic">${P.ic}</span><span><span class="s">${esc(P.sub)}</span><b>${esc(P.n)}</b><span class="s">See all its reviews</span></span></a>`:`<button class="rvprod" type="button" ${P.p?`data-k="${esc(P.p.k)}"`:'disabled'} title="${P.p?'More about this paint':''}"><span class="rvbig" style="background:${P.h}"></span><span><span class="s">${esc(P.sub)}</span><b>${esc(P.n)}</b><span class="s">${P.set?(rvSet(m)?sgSetPaints(rvSet(m)).length+' paints':''):'Swatch colour is an estimate'}</span></span></button>`}
 <p class="rvline">${starsHTML(m.rating,'big')}<b>${m.rating} · ${esc(spec.stars[m.rating]||'')}</b>${r.owned?'<span class="rvown">✓ In their collection</span>':''}</p>
 ${asp.length?`<div class="rvmeters">${asp.map(([k,l])=>`<span>${esc(l)}</span><i><b style="width:${m.aspects[k]*20}%"></b></i><em>${m.aspects[k]}</em>`).join('')}</div>`:''}
 ${facts.length?`<dl class="rvfacts">${facts.map(([a,b])=>`<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`:''}
 ${(m.tags||[]).length?`<div class="rvtags">${S.tags.filter(([k])=>m.tags.includes(k)).map(([k,l,pro])=>`<span class="${pro?'pro':'con'}">${esc(l)}</span>`).join('')}</div>`:''}</div></div>`}

// Showcase: one tile per post, just the photo with who posted it along the bottom (and a count when there are more photos).
// The tiles sit in columns that keep each photo's own shape, so the wall of pictures runs on without gaps.
const deskTile=(r,me)=>`<a class="dtile" href="#/recipe/${esc(r.id)}" title="${esc(r.title)}"><img src="${imgURL(r.cover)}" alt="${esc(r.title)} by ${esc(r.author.name)}" loading="lazy">${r.photos>1?`<span class="dn" aria-label="${r.photos} photos">▣ ${r.photos}</span>`:''}${r.visibility==='private'?'<span class="dn dp">Private</span>':''}${me?'':`<span class="dwho">${avHTML(r.author)}<b>${esc(r.author.name)}</b></span>`}</a>`;
// A layer's colour: the rough mix of its paints, or the paint itself. Water is left out.
const layerHex=mix=>{const ps=(mix||[]).filter(m=>m.k!==WATER.k);return mixColour(ps)||BYKEY.get(ps[0]?.k)?.h||null};
const stripHTML=(layers,cls='')=>{const c=layers.map(layerHex).filter(Boolean);return c.length?`<div class="rstrip ${cls}" aria-hidden="true">${c.map(h=>`<i style="background:${h}"></i>`).join('')}</div>`:''};
const LEVEL={beginner:'Beginner',intermediate:'Intermediate',advanced:'Advanced'};
const chalTags=m=>m?[m.scheme&&window.pdChal&&pdChal.name(m.scheme),m.model].filter(Boolean).map(t=>`<span class="tag">${esc(t)}</span>`).join(''):'';
const metaTags=m=>m?[m.level&&LEVEL[m.level],m.time&&'⏱ '+m.time,m.model].filter(Boolean).map(t=>`<span class="tag">${esc(t)}</span>`).join(''):'';
const swatch=p=>p?`<i style="background:${p.h}" title="${esc(p.n)}"></i>`:'<i title="Unknown paint"></i>';
const pchip=(k,x)=>{const p=BYKEY.get(k);return p?`<span class="chip" data-k="${esc(k)}"><i style="background:${p.h}"></i>${star(p)}${esc(p.n)} <span style="color:var(--mut)">${esc(p.c)} · ${esc(GL[p.g])}</span>${x?' <span class="x" title="Remove">×</span>':''}</span>`:`<span class="chip" data-k="${esc(k)}"><i></i>Unknown paint${x?' <span class="x">×</span>':''}</span>`};
const signInLink=(why)=>`<p class="s">${why} <a href="#/account">Sign in</a> to continue.</p>`;
// A small round picture, or the first letter of the name when there isn't one.
const avHTML=(u,cls='av')=>u.avatar?`<img class="${cls}" src="${esc(u.avatar)}" alt="">`:`<span class="${cls} ini" aria-hidden="true">${esc((u.name||'?').trim().charAt(0).toUpperCase())}</span>`;
const who=a=>`<a class="plink" href="#/u/${esc(a.id)}">${avHTML(a)}${esc(a.name)}</a>`;
// Quick look pop-up for one paint (My paints suggestions, recipes, tutorials, profiles, forum and chat chips):
// the closest paints you own and its matches, with buttons to add it, show it on the wheel (added to what's showing, nothing cleared) or open its paint page.
function paintLook(p,o={}){const d=$('pqDlg'),ql=x=>mq(x.d)[0],
  mine=OWN?P.filter(q=>!q.mix&&q.g!=='B'&&q.k!==p.k&&OWN.has(q.k)).map(q=>({q,d:d76(q.lab,p.lab)})).sort((a,b)=>a.d-b.d).slice(0,3):null;
 $('pqH').innerHTML=`<div class="pqh"><span class="pqs" style="background:${p.h}"></span><div><h2 id="pqT">${esc(p.n)}</h2><p class="s">${esc(BRANDS[BR_OF[p.g]][0])} · ${esc(GL[p.g])}${p.c?' · '+esc(p.c):''}</p><p class="s okl" title="OKLCH: lightness, chroma (how vivid) and hue angle, worked out from the swatch estimate">${okTxt(p.h)}</p></div></div>`;
 $('pqB').innerHTML=`${o.top||''}${mine?`<h3>Closest paints you own</h3>${mine.length?`<div class="pqm">${mine.map(x=>cmpPair(`<span class="chip"><i style="background:${x.q.h}"></i>${esc(x.q.n)} <span style="color:var(--mut)">${esc(GL[x.q.g])}</span> <span class="nq ${ql(x)}" title="${mq(x.d)[1]} match">ΔE ${x.d.toFixed(0)}</span></span>`,p,x.q)).join('')}</div>`:'<p class="s">Nothing yet.</p>'}`:''}
  ${mtHTML(p).replace('Matches in other ranges</h2>','Matches in other ranges</h2><p class="s pqn">≈ = closest swatch colour.</p>')}<p class="s">Swatch colours are estimates, so check the paint in person.</p>`;
 const ad=$('pqAdd'),can=!!OWN&&!p.mix&&p.g!=='B',own=can&&OWN.has(p.k);ad.hidden=!can;ad.disabled=own;ad.textContent=own?'In your collection':'Add to my paints';
 ad.onclick=()=>{setOwned([p.k],true);if(o.onAdd)o.onAdd();d.close()};
 const cb=$('pqC');cb.hidden=!!p.mix||p.g==='B';cb.onclick=()=>{d.close();pdCompare(p)};
 $('pqWant').innerHTML=wantBtn(p).replace('class="lnk sgw','class="btn')+(window.pdAmz?pdAmz.a(pdAmz.paint(p),'🛒 Buy on Amazon','btn'):'');
 $('pqW').href='#/?paint='+encodeURIComponent(p.k);$('pqW').onclick=()=>{d.close();if(o.onWheel)o.onWheel()};$('pqP').href='paints/find?k='+encodeURIComponent(p.g+'|'+p.c+'|'+p.n);
 if(!p.mix&&p.g!=='B')paintPhotosInto($('pqB'),p.k,p.n,{h:'h3',before:$('pqB').firstChild,onGo:()=>d.close()});
 d.onclose=()=>{$('pqB').innerHTML=''};d.showModal();d.querySelector('.pqx').focus()}
window.pdPaintLook=paintLook;
// Compare any two paints side by side (⇄ Compare in the paint pop-up and the wheel's selected paint): both swatches, ΔE with its
// closeness level, how the second differs in words, and links to the full comparison page and the wheel. Pick either paint with the search box.
let CMP_I=null;const cmpNorm=t=>String(t||'').normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/['’‘`]/g,'').replace(/[^a-z0-9.]+/g,' ').trim();
function cmpIndex(){return CMP_I||(CMP_I=P.filter(p=>!p.mix&&p.g!=='B').map(p=>({p,n:cmpNorm(p.n),h:' '+cmpNorm(p.n+' '+p.c+' '+BRANDS[BR_OF[p.g]][0]+' '+GL[p.g])})))}
function cmpFind(q,skip){const w=cmpNorm(q),ws=w.split(' ').filter(Boolean),out=[];if(!ws.length)return out;
 for(const e of cmpIndex()){if(skip.includes(e.p))continue;if(!ws.every(x=>e.h.includes(' '+x)||(x.length>2&&e.n.includes(x))))continue;
  out.push({p:e.p,s:e.n===w?0:e.n.startsWith(w)?1:(' '+e.n).includes(' '+ws[0])?2:3,l:e.n.length})}
 return out.sort((a,b)=>a.s-b.s||a.l-b.l).slice(0,20).map(x=>x.p)}
function cmpWords(a,b){const out=[],dL=b.lab[0]-a.lab[0],dC=chrOf(b)-chrOf(a),hd=(x,y)=>(y-x+540)%360-180;
 if(Math.abs(dL)>=3)out.push(`${Math.abs(dL)>=10?'noticeably ':'a little '}${dL>0?'lighter':'darker'}`);
 if(Math.abs(dC)>=4)out.push(`${Math.abs(dC)>=12?'much ':''}${dC>0?'more saturated':'more muted'}`);
 if(chrOf(a)>8&&chrOf(b)>8){const w=Math.abs(hd(hueAt(a),60))-Math.abs(hd(hueAt(b),60));if(Math.abs(w)>=6)out.push(w>0?'warmer':'cooler')}
 return out}
function pdCompare(a,b){const d=$('cmpDlg');if(!d||!a)return;let slot=b?null:'b';
 const brn=p=>BRANDS[BR_OF[p.g]][0].replace(' / Warhammer',''),q=$('cmpQ'),R=$('cmpR');
 const card=(p,k)=>p?`<div class="cmpc"><div class="cmps" style="background:${p.h}" role="img" aria-label="Estimated swatch colour ${p.h}"></div><b>${esc(p.n)}</b><span class="s">${esc(brn(p))} · ${esc(GL[p.g])}${p.c?' · '+esc(p.c):''}</span><button class="btn sm" type="button" data-cs="${k}">Change</button></div>`
  :`<div class="cmpc cmpe"><div class="cmps"></div><b>Pick a paint</b><span class="s">Type its name or code below</span></div>`;
 function draw(){$('cmpA').innerHTML=card(a,'a')+card(b,'b');
  $('cmpA').querySelectorAll('[data-cs]').forEach(x=>x.onclick=()=>{slot=x.dataset.cs;$('cmpL').textContent=`Swap ${slot==='a'?a.n:b.n} for`;q.value='';R.innerHTML='';$('cmpS').hidden=false;q.focus()});
  $('cmpS').hidden=!slot;$('cmpL').textContent=slot==='a'?`Swap ${a.n} for`:slot==='b'&&b?`Swap ${b.n} for`:`Compare ${a.n} with`;
  if(!b){$('cmpV').innerHTML='';return}
  const e=dE(a,b),[cl,lb]=mq(e),ws=cmpWords(a,b),ck=(MT[a.i]||[]).find(m=>m[0]===b.i)||(MT[b.i]||[]).find(m=>m[0]===a.i),ta=paintType(a),tb=paintType(b);
  $('cmpV').innerHTML=`<p class="cmpd"><span class="nq ${cl}">${lb} match</span> <b>ΔE ${e.toFixed(1)}</b></p>
<p>${ws.length?`${esc(b.n)} is ${ws.join(', ')} than ${esc(a.n)}.`:'Our swatches for the two are almost the same.'}${ta!==tb?' They are different kinds of paint, so they won’t behave the same on the model even where the colour is close.':''}</p>
${ck?`<p>The ${esc(MSRC[ck[1]])} says these are the same paint under two names.</p>`:''}
<p class="s">ΔE is the colour difference between our two swatch estimates (${MQ_TXT}). Swatch colours are estimates, so check the real paints side by side before you commit.</p>
<div class="row pqa"><a class="btn pri" href="paints/find?k=${encodeURIComponent(a.k)}&amp;vs=${encodeURIComponent(b.k)}">Full comparison page</a><a class="btn" href="#/" id="cmpW">Show both on wheel</a></div>`;
  $('cmpW').onclick=ev=>{ev.preventDefault();d.close();showOnWheel([a.k,b.k],{sel:a.k})}}
 q.oninput=()=>{const hs=cmpFind(q.value,[a,b].filter(Boolean));R.innerHTML=q.value.trim()?(hs.length?hs.map(p=>`<li><button type="button" class="chip" data-ci="${p.i}"><i style="background:${p.h}"></i>${esc(p.n)}${p.c&&p.c!==p.n?` (${esc(p.c)})`:''} <em>${esc(brn(p))} · ${esc(GL[p.g])}</em></button></li>`).join(''):'<li class="s">No paints match</li>'):''};
 q.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();const f=R.querySelector('[data-ci]');if(f)f.click()}};
 R.onclick=ev=>{const c=ev.target.closest('[data-ci]');if(!c)return;const p=P[+c.dataset.ci];if(slot==='a')a=p;else b=p;slot=null;q.value='';R.innerHTML='';draw()};
 q.value='';R.innerHTML='';draw();if(!d.open)d.showModal();if(slot)q.focus();else d.querySelector('.pqx').focus()}
window.pdCompare=pdCompare;
// Tapping the dimmed page outside a look-only pop-up (quick look, details, Change paints, theme, photo palette) closes it.
// Only a tap outside the frame counts, not one on its padding. Forms and confirm boxes are left out so typed text isn't lost.
document.addEventListener('click',e=>{const d=e.target;if(!(d instanceof HTMLDialogElement)||!d.open||!d.matches('.pqd,.pickdlg,.th,.phd'))return;
 const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()});
// o (optional): what to focus once the wheel is showing, as paint keys: {sel:key or [keys], sch:scheme, blend:[keys]} (app.js pdWheelFocus).
function showOnWheel(keys,o){const s=new Set(keys);P.forEach(p=>p.on=s.has(p.k));sync();location.hash='#/';if(!o||!window.pdWheelFocus)return;
 const g=k=>BYKEY.get(k)||P.find(p=>p.k===k)||null,G=l=>(l||[]).map(g).filter(Boolean);
 setTimeout(()=>pdWheelFocus({sel:Array.isArray(o.sel)?G(o.sel):g(o.sel),sch:o.sch||null,blend:G(o.blend)}),60)}

/* ---------- session ---------- */
// The wheel opens on the newest of this browser's and the account's last selection; with neither, on the user's collection.
// Nothing is dropped without asking: paints picked while signed out are added to the account's saved wheel on sign-in,
// and an empty selection never replaces one that has paints in it.
let selTimer=null;
const selHas=w=>!!w&&!!((w.g&&w.g.length)||(w.k&&w.k.length)),selOnN=()=>P.filter(p=>p.on&&!p.mix).length;
function selStore(w){try{localStorage.setItem(WK,JSON.stringify(Object.assign({},w,{u:SEL_U})))}catch(e){}}
function wheelSync(r){
 const srv=r?r.wheel:null,ok=!!r&&!r.unavailable;
 let loc=selLocal();
 // Another account's picks left in this browser stay out of this one.
 if(loc&&loc.u&&loc.u!==ME.id)loc=null;
 const guest=!!loc&&loc.u==='';
 SEL_U=ME.id;
 onSelSave=ok?w=>{clearTimeout(selTimer);selTimer=setTimeout(()=>api('/me/wheel',{method:'PUT',body:w}).catch(()=>{}),1500)}:null;
 if(guest&&selHas(loc)&&selHas(srv)){
  // First sign-in in this browser: keep the guest picks and add the account's saved wheel to them.
  selApply(srv);const before=selOnN();
  const m={t:Date.now(),g:[...new Set([...(srv.g||[]),...(loc.g||[])])],k:[...new Set([...(srv.k||[]),...(loc.k||[])])]};
  selApply(m);const added=selOnN()-before;
  boxes();refresh();
  if(added>0){remember();wheelNote(`Kept the ${added} paint${added===1?'':'s'} you picked before signing in, together with your account's saved wheel.`,'Show saved wheel only',()=>{selApply(srv);sync()})}
  else selStore(srv)}
 else if(guest&&selHas(loc))remember();// nothing saved on the account yet: the guest picks become the account's wheel
 else if(selHas(srv)&&srv.t&&(!selHas(loc)||srv.t>loc.t)){selApply(srv);selStore(srv);boxes();refresh()}
 else if(selHas(loc)){selStore(loc);if(ok&&(!selHas(srv)||loc.t>srv.t))api('/me/wheel',{method:'PUT',body:loc}).catch(()=>{})}
 else if(OWN.size){P.forEach(p=>p.on=OWN.has(p.k));boxes();refresh()}}

// A short note above the wheel, with an optional button (e.g. undo).
let wNoteT=0;
function wheelNote(msg,lbl,fn){const n=$('wNote');if(!n)return;$('wNoteM').textContent=msg;const b=$('wNoteB');b.hidden=!lbl;b.textContent=lbl||'';
 b.onclick=()=>{n.hidden=true;if(fn)fn()};$('wNoteX').onclick=()=>n.hidden=true;n.hidden=false;clearTimeout(wNoteT);wNoteT=setTimeout(()=>n.hidden=true,20000)}

// Show my collection keeps whatever was on the wheel before (in this browser), and the button turns into Back to my picks to put it back.
const WPK='pd-wprev';
function wPrev(){try{const w=JSON.parse(localStorage.getItem(WPK));return selHas(w)?w:null}catch(e){return null}}
function mineLbl(){const b=$('mineBtn'),u=$('useMine'),back=!!wPrev();
 b.textContent=back?'↩ Back to my picks':'Show my collection';b.title=back?'Put back the paints you had on the wheel before showing your collection':'Show only the paints in My paints';
 u.textContent=back?'↩ Back to my picks':'Show my collection'}
function showMine(){if(!OWN)return;
 if(!OWN.size){addTicked(true);return}
 if(!wPrev()){const w=selNow();if(selHas(w)&&!P.every(p=>p.mix||p.g==='B'||p.on===OWN.has(p.k)))try{localStorage.setItem(WPK,JSON.stringify(w))}catch(e){}}
 showOnWheel([...OWN]);mineLbl()}
function backToPicks(){const w=wPrev();try{localStorage.removeItem(WPK)}catch(e){}if(w){selApply(w);sync()}mineLbl()}
const mineTap=()=>wPrev()?backToPicks():showMine();

function wheelReset(){try{localStorage.removeItem(WK);localStorage.removeItem(WPK)}catch(e){}P.forEach(p=>p.on=!!on[p.g]);boxes();refresh()}
// The account's collection, wheel, mixes, shopping list, chat rooms and blocks come in the same reply as who is signed in
// (/api/me?boot=1); the first page load uses the copy index.html started asking for before the scripts arrived.
let BOOT=null,NOTEN=0;
async function loadMe(){
 // The nav always shows every section; the welcome page's account cards only show once there is a way to sign in.
 let got=false;try{const early=window.pdMe;window.pdMe=null;INFO=await (early?early.catch(()=>api('/me?boot=1')):api('/me?boot=1'));ME=INFO.user;got=true;API=!!(ME||INFO.devLogin||INFO.providers.length||INFO.passwords)
  // PR test sites sign you in as a shared test account (until you sign out in this tab).
  ;if(!ME&&INFO.autoDev){let no=false;try{no=sessionStorage.getItem('pd-noauto')==='1'}catch(e){}if(!no){location.replace('/api/auth/dev?name=Test%20Painter&return='+encodeURIComponent(location.pathname+location.hash));return}}}catch(e){API=false;ME=null}
 WL=null;// the wishlist link belongs to whoever was signed in before
 BOOT=INFO&&INFO.boot||null;if(INFO)delete INFO.boot;let release=null;
 NOTEN=BOOT&&typeof BOOT.notes==='number'?BOOT.notes:0;// read now: chatStart() clears BOOT
 // Remember who is signed in (name and picture only) so the next page load shows it in the nav straight away (inline script in index.html).
 if(got)try{if(ME)localStorage.setItem('pd-me',JSON.stringify({name:ME.name||'',avatar:ME.avatar||'',chat:!!INFO.chat}));else localStorage.removeItem('pd-me')}catch(e){}
 if(ME){
  // The account's collection, wheel, mixes and shopping list load side by side, so the page settles sooner.
  const no=()=>null,B=BOOT||{},got=(k,path)=>B[k]?Promise.resolve(B[k]):api(path).catch(no);
  const [col,wh,mx,wn,cu]=await Promise.all([got('collection','/collection'),got('wheel','/me/wheel'),got('mixes','/mixes'),got('wants','/wants'),got('custom','/custom')]);
  release=window.pdHoldLayout&&pdHoldLayout();
  if(col){const ks=col.paints;OWN=ownSet(ks);DETOK=col.details!=null;DET=new Map(Object.entries(col.details||{}));const old=ks.filter(k=>RENAMED[k]);if(old.length)api('/collection',{method:'PUT',body:{add:old.map(k=>RENAMED[k]),remove:old}}).catch(()=>{})}else OWN=new Set();
  wheelSync(wh);
  MIXOK=!!mx&&!mx.unavailable;MIXES=mx&&mx.mixes||[];
  CUSOK=!!cu&&!cu.unavailable;CUS=cu&&cu.paints||[];
  WANTOK=!!wn&&!wn.unavailable;WANT=new Set(wn&&wn.paints||[]);
  meAt=Date.now()}
 else{OWN=null;DET=new Map();DETOK=false;ONLY_MINE=false;$('onlyMine').checked=false;onSelSave=null;SEL_U='';MIXOK=false;MIXES=[];CUSOK=false;CUS=[];WANTOK=false;WANT=new Set()}
 window.pdSetExtras&&pdSetExtras(MIXES,CUS);release&&release();
 document.querySelectorAll('#v-welcome [data-api]').forEach(a=>a.hidden=!API);
 $('acct').innerHTML=ME?avHTML(ME)+'<span class="an">'+esc(ME.name)+'</span>':'Sign in';$('acct').title=ME?ME.name:'';
 $('mine').hidden=!ME;$('mineBtn').hidden=!ME;if(ME)mineLbl();
 $('navForum').hidden=!INFO?.forum;
 chatStart();
 $('fbBtn').hidden=!API;
 // Feedback sent from this browser while signed out moves to the account on sign-in (in the background, so it doesn't hold up the page).
 if(ME&&INFO.messages&&fbToken())api('/inbox/claim',{method:'POST'}).then(()=>{localStorage.removeItem(FBT);unread()}).catch(()=>{});
 unread();
 noteBadge();
 newSince();askUpdates();startMaybe();
 window.pdOwnNow();window.pdWantNow();
 renderNeu();draw()}
// Collections edited on another device: when this tab comes back after a minute or more, fetch the collection again.
// Leaving the tab (or closing it) sends any ticks still waiting to save, so they aren't lost.
let meAt=0;
document.addEventListener('visibilitychange',()=>{const busy=pend.add.size||pend.remove.size||pend.det.size;
 if(document.visibilityState==='hidden'){if(busy){clearTimeout(saveT);flush(true)}return}
 if(!ME||busy||Date.now()-meAt<60000)return;meAt=Date.now();
 api('/collection').then(r=>{if(!ME||pend.add.size||pend.remove.size||pend.det.size)return;const n=ownSet(r.paints),dd=JSON.stringify(r.details||{})!==JSON.stringify(Object.fromEntries(DET));if(r.details)DET=new Map(Object.entries(r.details));if(n.size===OWN.size&&[...n].every(k=>OWN.has(k))&&!dd)return;
  OWN=n;ownSync();renderNeu();draw();if(!$('v-paints').hidden&&!$('colDlg')?.open)renderPaints()}).catch(()=>{})});

/* ---------- router ---------- */
// First-time visitors (nothing remembered in this browser) land on the welcome page and get the theme picker; everyone else on the wheel.
// PREV starts as the page being loaded, so opening chat before the account has loaded keeps you on it.
let FIRST=false,PREV=/^#\/?chat/.test(location.hash)?'':location.hash;try{FIRST=!localStorage.getItem('pd-seen')&&!localStorage.getItem(WK);localStorage.setItem('pd-seen','1')}catch(e){}
// Back and scroll: each history entry holds pdd (how many of this site's pages are behind it) and pdk (the key its scroll
// is saved under in sessionStorage pd-scroll). Back, forward or a reload puts the page back where it was; a new page starts at the top.
history.scrollRestoration='manual';
let HE=null,HY=0,yT=0;
const yMap=()=>{try{return JSON.parse(sessionStorage.getItem('pd-scroll'))||{}}catch(e){return {}}};
const saveY=()=>{if(!HE||HY)return;const m=yMap();m[HE.pdk]=Math.round(scrollY);try{sessionStorage.setItem('pd-scroll',JSON.stringify(m))}catch(e){}};
addEventListener('scroll',()=>{clearTimeout(yT);yT=setTimeout(saveY,200)},{passive:true});addEventListener('pagehide',saveY);
// Views fill in after a fetch: wait (up to 2.5 s) until the page is tall enough, then scroll. A touch, wheel or key stops it.
const stopY=()=>{cancelAnimationFrame(HY);HY=0};
['pointerdown','wheel','keydown'].forEach(t=>addEventListener(t,stopY,{passive:true}));
function keepY(y){const end=Date.now()+2500;stopY();(function f(){HY=0;if(document.documentElement.scrollHeight-innerHeight>=y||Date.now()>end)scrollTo(0,y);else HY=requestAnimationFrame(f)})()}
// ← links (a.bk): back to the page you came from, where you left it, when it was on this site; else to the link's own page.
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a.bk');if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!(history.state?.pdd>0))return;e.preventDefault();history.back()});
// After a form saves: the saved page takes the form's place, so ← from it doesn't open the form again. An edit (opened from the page) goes back to it.
const showSaved=(h,edit)=>{if(edit&&history.state?.pdd>0)history.back();else{history.replaceState(history.state,'',h);route()}};
function route(){
 const s=history.state||{};let y=null;
 if(!HE||s.pdk!==HE.pdk){saveY();stopY();
  if(s.pdk){HE=s;y=yMap()[s.pdk]??null}
  else{HE={...s,pdd:HE?HE.pdd+1:document.referrer.startsWith(location.origin+'/')&&history.length>1?1:0,pdk:Math.random().toString(36).slice(2,10)};history.replaceState(HE,'')}}
 if(FIRST){FIRST=false;if(!location.hash.replace(/^#\/?/,''))history.replaceState(history.state,'','#/welcome');window.pdThemeFirst&&pdThemeFirst()}
 const h=location.hash.replace(/^#\/?/,''),[v,id,sub]=h.split(/[/?]/);
 // #/chat links open the chat popup over the page you were on.
 if(v==='chat'){const mm=h.match(/[?&]m=([\w-]+)/);history.replaceState(history.state,'',PREV||'#/');if(!id&&!mm&&CT.open)chatHide();else chatShow(id,mm?.[1]);if(PREV)return;return route()}
 if(v==='collection'){history.replaceState(history.state,'',colSide());return route()}
 PREV=location.hash||'#/';
 let view=v||'wheel';
 if(view==='recipe'&&sub==='edit')view='edit';else if(view==='new')view='edit';else if(view==='u')view='profile';
 if(!VIEWS.includes(view)||(!API&&view!=='wheel'&&view!=='welcome'&&view!=='changelog'&&view!=='palettes'&&view!=='recipes'))view='wheel';
 VIEWS.forEach(n=>$('v-'+n).hidden=n!==view);delete document.documentElement.dataset.boot;
 countHit(view==='recipe'&&id?'#/recipe/'+id:'#/'+view);
 const full=view==='wheel'||view==='paints';$('footFull').hidden=!full;$('footShort').hidden=full;
 document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===view||(a.dataset.v==='list'&&(view==='paints'||view==='backlog'||view==='mygear'))||(a.dataset.v==='recipes'&&(view==='recipe'||view==='edit'||view==='painters'||view==='people'||view==='palettes'))));
 if(view==='welcome')renderWelcome();
 else if(view==='palettes')window.pdPalettes&&pdPalettes(id);
 else if(view==='paints')renderPaints();
 else if(view==='recipes')renderRecipes(id);
 else if(view==='recipe')renderRecipe(id);
 else if(view==='edit')renderEdit(v==='new'?null:id,v==='new'&&(id==='recipe'||id==='palette'||id==='challenge'||id==='desk'||id==='review')?id:'tutorial');
 else if(view==='account')renderAccount();
 else if(view==='profile')renderProfile(id);
 else if(view==='reset')renderReset(id);
 else if(view==='admin')renderAdmin();
 else if(view==='painters')renderPainters();
 else if(view==='inbox')renderInbox(id,sub);
 else if(view==='people')renderPeople();
 else if(view==='forum')renderForum(id,sub);
 else if(view==='testing')renderTesting();
 else if(view==='backlog')renderBacklog();
 else if(view==='mygear')renderMyGear();
 else if(view==='notes')renderNotes();
 if(y!=null)keepY(y);else if(!HY&&view!=='wheel')scrollTo(0,0)}
addEventListener('hashchange',route);
// Anonymous view count for the site's daily traffic report: just the view name and, once, the site that linked here. No cookies.
let REF=document.referrer;
function countHit(p){if(!API)return;const r=REF;REF='';fetch('/api/hit',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({p,r})}).catch(()=>{})}
function renderWelcome(){
 $('wCount').textContent=P.filter(p=>p.g!=='B').length.toLocaleString('en');// basing textures aren't paints
 const b=BRANDS.map(x=>x[0].split(' / ')[0]);$('wBrands').textContent=b.length+' brands';$('wBrands').title=b.slice(0,-1).join(', ')+' and '+b[b.length-1];
 $('wLooks').textContent=document.querySelectorAll('#thDlg .tho').length;
 if(typeof PALETTES!=='undefined')$('wPals').textContent=PALETTES.length;
 if(typeof MOODS!=='undefined')$('wMoods').textContent=MOODS.length;
 welcomeDesk()}
// The newest Showcase models on the welcome page, so first-time visitors see real painted minis. Fetched once per visit.
let wDeskGot=null;
async function welcomeDesk(){const box=$('wDesk'),L=$('wDeskL');if(!box||!API){if(box)box.hidden=true;return}
 try{wDeskGot=wDeskGot||api('/recipes?kind=desk&sort=new&limit=6').then(d=>d.recipes||[]);const rs=await wDeskGot;
  if(!rs.length){box.hidden=true;return}
  L.innerHTML=rs.map(x=>deskTile(x)).join('');
  // Small thumbnails load faster; fall back to the full photo if a thumbnail isn't available.
  L.querySelectorAll('.dtile>img').forEach((im,i)=>{const full=im.src;im.addEventListener('error',()=>{if(im.src!==full)im.src=full},{once:true});im.src='/photos/'+encodeURIComponent(rs[i].cover)+'/s'});
  box.hidden=false}
 catch(e){wDeskGot=null;box.hidden=true}}
$('footMore').onclick=()=>setTimeout(()=>$('foot').scrollIntoView({block:'end'}),50);

/* ---------- account ---------- */
const LOGIN_NAMES={email:'Email and password',google:'Google',discord:'Discord',github:'GitHub',apple:'Apple',dev:'Dev sign-in'};
// Apple's sign-in button rules: black, with the Apple logo.
const APPLE_LOGO='<svg viewBox="0 0 17 20" width="14" height="16" aria-hidden="true" style="display:inline-block;width:14px;height:16px;vertical-align:-2px;margin-right:6px"><path fill="currentColor" d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.6 4.8 2 5.8 1.1 7.4c-1.8 3.2-.5 7.9 1.3 10.5.9 1.3 1.9 2.7 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8c1.4 0 2.3-1.3 3.1-2.6 1-1.5 1.4-2.9 1.4-3-.1 0-2.7-1-2.7-4.3zM11.6 3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"/></svg>';
const provBtn=(p,ret,label)=>p.id==='apple'?`<a class="btn" style="background:#000;color:#fff;border-color:#000" href="/api/auth/login/apple?return=${ret}">${APPLE_LOGO}${esc(label)}</a>`:`<a class="btn" href="/api/auth/login/${p.id}?return=${ret}">${esc(label)}</a>`;
let authMode='in';
function renderAccount(){
 const el=$('v-account'),ret=encodeURIComponent('/#/');
 const err=/error=/.test(location.hash)?'<p class="err">Sign-in was cancelled or failed. Please try again.</p>':'';
 if(!ME){
  const btns=INFO.providers.map(p=>provBtn(p,ret,'Continue with '+p.label)).join(' ');
  if(authMode==='forgot'){
   el.innerHTML=`<h1>Reset your password</h1><div class="panel"><p class="s">Enter the email on your account and we'll send you a link to choose a new password.</p>
   <form id="fgForm"><label class="f"><span>Email</span><input type="email" class="inp" id="fEmail" maxlength="200" autocomplete="email" required></label>
   <div class="row"><button class="btn pri" type="submit" id="fGo">Send reset link</button><button class="btn" type="button" data-m="in">Back to sign in</button><span class="s" id="fMsg"></span></div></form></div>`;
   el.querySelector('[data-m]').onclick=()=>{authMode='in';renderAccount()};
   $('fgForm').onsubmit=async e=>{e.preventDefault();$('fGo').disabled=true;$('fMsg').className='s';$('fMsg').textContent='Sending…';
    try{await api('/auth/forgot',{method:'POST',body:{email:$('fEmail').value}});$('fMsg').textContent='If that email has an account, a reset link is on its way. Check your inbox (and spam folder).'}
    catch(e){$('fMsg').className='err';$('fMsg').textContent=e.message;$('fGo').disabled=false}};
   return}
  const up=authMode==='up';
  el.innerHTML=`<h1>${up?'Create an account':'Sign in'}</h1>${err}<div class="panel"><p class="s">Sign in to save your paint collection, use it on the colour wheel, save recipes and tutorials, and join discussions. See the <a href="privacy">privacy policy</a> for what we store.</p>
  ${btns?`<div class="row">${btns}</div><p class="s">Your first sign-in with one of these creates your account.</p><p class="or"><span>or use your email</span></p>`:''}
  <div class="row"><button class="btn${up?'':' pri'}" type="button" data-m="in">Sign in</button><button class="btn${up?' pri':''}" type="button" data-m="up">Create account</button></div>
  <form id="pwForm">${up?'<label class="f"><span>Display name</span><input type="text" id="aName" maxlength="40" autocomplete="nickname" required></label>':''}
  <label class="f"><span>Email</span><input type="email" class="inp" id="aEmail" maxlength="200" autocomplete="email" required></label>
  <label class="f"><span>Password${up?' (at least 8 characters)':''}</span><input type="password" class="inp" id="aPw" minlength="${up?8:1}" maxlength="200" autocomplete="${up?'new-password':'current-password'}" required></label>
  ${up&&INFO.mail?'<p><label><input type="checkbox" id="aUpd"> Email me when new features go live (a few times a year at most)</label></p>':''}
  <div class="row"><button class="btn pri" type="submit" id="aGo">${up?'Create account':'Sign in'}</button><span class="err" id="aErr"></span></div></form>
  ${INFO.mail?(up?'<p class="s">We\'ll email you a link to confirm your address.</p>':'<p><button class="lnk" type="button" data-m="forgot" style="font-size:14px;padding:0">Forgot your password?</button></p>')
   :`<p class="s">${up?'We can\'t email you yet, so there is no password reset link. Keep your password safe, or link Google from your account page as a backup way in.':'Forgot your password? There is no email reset yet. If you linked Google to your account, sign in with that and set a new password from your account page.'}</p>`}
  ${INFO.devLogin?`<div class="row"><input class="inp" id="devName" placeholder="Test user name" value="Test Painter" style="max-width:220px"><button class="btn" id="devGo" type="button">Dev sign-in</button><span class="s">Local testing only.</span></div>`:''}</div>`;
  el.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{authMode=b.dataset.m;renderAccount()});
  $('pwForm').onsubmit=async e=>{e.preventDefault();$('aGo').disabled=true;$('aErr').textContent='';
   try{await api(up?'/auth/register':'/auth/password',{method:'POST',body:{email:$('aEmail').value,password:$('aPw').value,name:up?$('aName').value:undefined,updates:up?!!$('aUpd')?.checked:undefined}});
    authMode='in';await loadMe();if(up){history.replaceState(history.state,'','#/account?welcome');renderAccount()}else location.hash='#/'}
   catch(e){$('aErr').textContent=e.message;$('aGo').disabled=false}};
  if(INFO.devLogin)$('devGo').onclick=()=>location.href=`/api/auth/dev?name=${encodeURIComponent($('devName').value)}&return=${ret}`;
  return}
 const linked=new Set(INFO.logins),more=INFO.providers.filter(p=>!linked.has(p.id)),hasPw=linked.has('email');
 let fav=[...ME.favourites],icon=ME.avatar_image,busy=0,links=ME.links.length?[...ME.links]:[''];
 const h=location.hash,note=/verify=done/.test(h)?'<p class="ok">Thanks, your email is confirmed.</p>':/verify=expired/.test(h)?'<p class="err">That confirmation link has expired or was already used. Send a new one below.</p>':/welcome/.test(h)&&INFO.mail&&!ME.email_verified?`<p class="ok">Welcome! We've sent a confirmation link to ${esc(ME.email)}.</p>`:'';
 el.innerHTML=`<h1>${avHTML(ME)}${esc(ME.name)}</h1>${note}
 <p><a href="#/u/${esc(ME.id)}">View your public profile →</a></p>
 ${ME.findable!==undefined?`<p><label><input type="checkbox" id="pFind"${ME.findable?' checked':''}> Show me in the <a href="#/people">Painters list</a> and its name search</label> <span class="s" id="pFindM"></span></p>`:''}
 <div class="panel"><h2>Your profile</h2><p class="s">Everything here is public: anyone can see your icon, name, about text, links, favourite paints and your public recipes and tutorials. Your email is never shown.</p>
 <div class="f"><span>Icon</span><div id="pIcon"></div></div>
 <label class="f"><span>Display name</span><input type="text" id="pName" maxlength="40"></label>
 <label class="f"><span>About you</span><textarea id="pBio" maxlength="500" style="min-height:80px" placeholder="What you paint, your favourite armies, how long you've been painting…"></textarea></label>
 <div class="f"><span>Your socials (optional, up to 8 links)</span><div id="pLinks"></div></div>
 <div class="f"><span>Favourite paints (up to 24)</span><div id="pFav"></div></div>
 <div class="row"><button class="btn pri" id="pSave" type="button">Save profile</button><span class="s" id="pMsg"></span></div></div>
 <div class="panel"><h2>Signing in</h2>
 <p>${ME.email?esc(ME.email)+(ME.email_verified?'':' <span class="tag" title="Not confirmed yet">not confirmed</span>'+(INFO.mail?' <button class="btn" type="button" id="vSend">Send confirmation email</button> <span class="s" id="vMsg"></span>':'')):'<span class="s">No email on file</span>'}${ME.admin?' <span class="tag">admin</span>':''}</p>
 <p class="s">Signed in with: ${INFO.logins.map(l=>esc(LOGIN_NAMES[l]||l)).join(', ')}</p>
 ${more.length?`<div class="row"><span class="s">Link another sign-in:</span>${more.map(p=>provBtn(p,encodeURIComponent('/#/account'),p.label)).join(' ')}</div>`:''}
 <form id="pwSet"><h3>${hasPw?'Change password':'Add a password'}</h3>${hasPw?'':`<p class="s">Then you can also sign in with ${ME.email?'your email':'an email'} and password.</p>`}
 ${ME.email?'':'<label class="f"><span>Email</span><input type="email" class="inp" id="sEmail" maxlength="200" autocomplete="email" required></label>'}
 ${hasPw?'<label class="f"><span>Current password</span><input type="password" class="inp" id="sCur" maxlength="200" autocomplete="current-password" required></label>':''}
 <label class="f"><span>New password (at least 8 characters)</span><input type="password" class="inp" id="sPw" minlength="8" maxlength="200" autocomplete="new-password" required></label>
 <div class="row"><button class="btn" type="submit" id="sGo">${hasPw?'Change password':'Add password'}</button><span class="s" id="sMsg"></span></div></form></div>
 ${INFO.mail&&ME.email?`<div class="panel"><h2>Emails</h2>
 <p><label><input type="checkbox" id="uOpt"${ME.updates?' checked':''}> Email me when new features go live</label> <span class="s" id="uMsg"></span></p>
 <p class="s">A few times a year at most, with an unsubscribe link in every email.${ME.email_verified?'':' We only send these to confirmed addresses, so confirm yours above.'} Emails about your account, like password resets, come either way.</p></div>`:''}
 <div class="panel"><h2>On this device</h2>
 <p><label><input type="checkbox" id="noFab"${document.documentElement.classList.contains('nofab')?' checked':''}> Hide the floating Chat and Feedback buttons</label></p>
 <p class="s">Handy for screenshots. Only changes this phone or browser; untick to bring them back.</p></div>
 ${INFO.messages?`<div class="panel" id="msgP"><h2>Messages</h2><p><a class="btn" href="#/inbox">Open messages</a></p>
 <p><label><input type="checkbox" id="mDm"${ME.dm?' checked':''}> Let other painters start conversations with me</label></p>
 <p><label><input type="checkbox" id="mMail"${ME.dm_mail?' checked':''}> Email me when I get a message or a reply to my feedback</label> <span class="s" id="mMsg"></span></p>
 <p class="s">${ME.email&&ME.email_verified?'One email per conversation, until you open it again.':'We only email confirmed addresses.'} People you already talk with can still reply when new conversations are off. Block someone from your conversation with them to stop them for good.</p>
 <div id="mBlk"></div></div>`:''}
 ${INFO.forum&&INFO.mail&&ME.email?`<div class="panel"><h2>Forum</h2><p><a class="btn" href="#/forum/following">Threads I follow</a></p>
 <p><label><input type="checkbox" id="fMailAll"${ME.forum_mail?' checked':''}> Email me about new replies in forum threads I follow</label> <span class="s" id="fMailM"></span></p>
 <p class="s">One email per thread until you open it again. You follow threads you start or reply to, and you can turn emails off for one thread on its page.</p></div>`:''}
 <div class="panel" id="cmP"><h2>Commission painting</h2><p class="s">Loading…</p></div>
 ${ME.admin?`<div class="panel"><h2>Moderation <span class="tag">admin</span></h2><p class="s">Reports from the Report button, photos refused at upload, and the newest photos. Hide or delete a photo, or block an account.</p><div class="row"><a class="btn" href="#/admin">Open moderation</a>${INFO.messages?'<a class="btn" href="#/inbox?team">Read and answer feedback</a>':''}</div></div>`:''}
 ${ME.admin?`<div class="panel" id="annP"><h2>Send an update email <span class="tag">admin</span></h2>
 <p class="s" id="annN">Checking who has opted in…</p>
 <label class="f"><span>Subject</span><input type="text" id="annS" maxlength="150"></label>
 <label class="f"><span>Message (blank line between paragraphs, "- " for a list, **bold**, {name} for their name; an unsubscribe link is added)</span><textarea id="annB" maxlength="10000" style="min-height:220px"></textarea></label>
 <div class="row"><button class="btn" type="button" id="annT">Send me a test</button><button class="btn pri" type="button" id="annGo" disabled>Send to everyone opted in</button><span class="s" id="annM"></span></div>
 <div id="annC" hidden class="row"><span class="err" id="annCT"></span><button class="btn pri" type="button" id="annGo2">Yes, send it</button><button class="btn" type="button" id="annX">Cancel</button></div></div>`:''}
 <div class="panel"><p class="s">${OWN.size} paints in your collection.</p>
 <div class="row"><button class="btn" id="out" type="button">Sign out</button><button class="btn dan" id="del" type="button">Delete my account</button></div>
 <div id="delc" hidden class="row"><span class="err">This deletes your profile, collection, recipes and comments for good.</span><button class="btn dan" id="del2" type="button">Yes, delete everything</button></div></div>`;
 $('pName').value=ME.name;$('pBio').value=ME.bio;
 // One row per link; the icon follows what's typed.
 const linkIcon=(box,v)=>{const s=socialOf(fixLink(v));box.innerHTML=socialSvg(s);box.title=v.trim()?s.name:'';box.classList.toggle('empty',!v.trim())};
 const drawLinks=()=>{const box=$('pLinks');
  box.innerHTML=links.map((l,i)=>`<div class="slrow"><span class="slic"></span><input type="url" maxlength="300" value="${esc(l)}" placeholder="instagram.com/yourname" aria-label="Link ${i+1}"><button class="btn sm" type="button" aria-label="Remove link ${i+1}">✕</button></div>`).join('')
   +(links.length<8?'<button class="btn sm" type="button" data-add>+ Add a link</button>':'');
  box.querySelectorAll('.slrow').forEach((r,i)=>{const ic=r.firstChild,inp=r.querySelector('input');linkIcon(ic,links[i]);
   inp.oninput=()=>{links[i]=inp.value;linkIcon(ic,inp.value)};
   r.querySelector('button').onclick=()=>{links.splice(i,1);if(!links.length)links=[''];drawLinks()}});
  const add=box.querySelector('[data-add]');if(add)add.onclick=()=>{links.push('');drawLinks();box.querySelectorAll('input')[links.length-1].focus()}};
 drawLinks();
 const drawIcon=()=>{const box=$('pIcon');
  box.innerHTML=`<div class="row">${avHTML({name:ME.name,avatar:icon?imgURL(icon):ME.provider_avatar},'av big')}<label class="btn">Upload a picture<input type="file" accept="image/*" hidden></label>${icon?'<button class="btn" type="button" data-rm>Remove</button>':''}<span class="s" data-st></span></div>${icon?'':'<p class="s">Without an upload, your picture from Google, Discord or GitHub is used (or your first letter).</p>'}`;
  box.querySelector('input').onchange=async e=>{const f=e.target.files[0];if(!f)return;const st=box.querySelector('[data-st]');st.textContent='Uploading…';busy++;
   try{icon=await uploadPhoto(f,true);drawIcon();$('pMsg').textContent='Press Save profile to keep the new icon.'}catch(err){st.textContent=err.message;st.className='err'}busy--};
  const rm=box.querySelector('[data-rm]');if(rm)rm.onclick=()=>{icon='';drawIcon()}};
 drawIcon();
 const drawFav=()=>{const box=$('pFav');box.innerHTML=`<div class="chips">${fav.map(k=>pchip(k,1)).join('')}</div>${fav.length<24?'<div></div>':''}`;
  box.querySelectorAll('.x').forEach(x=>x.onclick=()=>{fav=fav.filter(k=>k!==x.closest('.chip').dataset.k);drawFav()});
  if(fav.length<24)paintSearch(box.lastElementChild,()=>fav,k=>{if(fav.length<24)fav.push(k);drawFav();box.querySelector('input[type=search]')?.focus()})};
 drawFav();
 $('pSave').onclick=async()=>{if(busy){$('pMsg').textContent='Please wait for the picture to finish uploading.';return}
  $('pSave').disabled=true;$('pMsg').className='s';$('pMsg').textContent='Saving…';
  try{ME=(await api('/me/profile',{method:'PUT',body:{name:$('pName').value,bio:$('pBio').value,links:links.map(fixLink).filter(Boolean),favourites:fav,icon}})).user;INFO.user=ME;
   $('acct').innerHTML=avHTML(ME)+'<span class="an">'+esc(ME.name)+'</span>';$('acct').title=ME.name;renderAccount();$('pMsg').textContent='Saved.'}
  catch(e){$('pMsg').className='err';$('pMsg').textContent=e.message;$('pSave').disabled=false}};
 $('pwSet').onsubmit=async e=>{e.preventDefault();$('sGo').disabled=true;$('sMsg').className='s';$('sMsg').textContent='';
  try{await api('/me/password',{method:'PUT',body:{password:$('sPw').value,current:$('sCur')?.value,email:$('sEmail')?.value}});
   INFO=await api('/me');ME=INFO.user;renderAccount();$('sMsg').textContent=hasPw?'Password changed.':'Password added.'}
  catch(e){$('sMsg').className='err';$('sMsg').textContent=e.message;$('sGo').disabled=false}};
 if($('vSend'))$('vSend').onclick=async()=>{$('vSend').disabled=true;$('vMsg').className='s';
  try{await api('/me/verify-email',{method:'POST'});$('vMsg').textContent='Sent. Check your inbox (and spam folder).'}catch(e){$('vMsg').className='err';$('vMsg').textContent=e.message;$('vSend').disabled=false}};
 $('noFab').onchange=e=>{const on=e.target.checked;document.documentElement.classList.toggle('nofab',on);try{on?localStorage.setItem('pd-nofab','1'):localStorage.removeItem('pd-nofab')}catch(_){}};
 if($('uOpt'))$('uOpt').onchange=async()=>{const c=$('uOpt');c.disabled=true;$('uMsg').className='s';
  try{ME=(await api('/me/updates',{method:'PUT',body:{on:c.checked}})).user;INFO.user=ME;$('uMsg').textContent=c.checked?'Thanks, you\'re on the list.':'Turned off.';$('updAsk').hidden=true}
  catch(e){c.checked=!c.checked;$('uMsg').className='err';$('uMsg').textContent=e.message}c.disabled=false};
 if(ME.admin)annPanel();
 if(INFO.messages)msgPanel();
 if($('fMailAll'))$('fMailAll').onchange=async()=>{const m=$('fMailM');m.className='s';m.textContent='Saving…';
  try{ME=(await api('/me/forum',{method:'PUT',body:{forum_mail:$('fMailAll').checked}})).user;INFO.user=ME;m.textContent='Saved.'}catch(e){m.className='err';m.textContent=e.message}};
 if($('pFind'))$('pFind').onchange=async()=>{const c=$('pFind');c.disabled=true;$('pFindM').className='s';
  try{ME=(await api('/me/findable',{method:'PUT',body:{on:c.checked}})).user;INFO.user=ME;$('pFindM').textContent=c.checked?'You\'re in the list.':'Hidden from the list. Your profile page is still public.'}
  catch(e){c.checked=!c.checked;$('pFindM').className='err';$('pFindM').textContent=e.message}c.disabled=false};
 commissionPanel();
 // Signing out also puts the wheel back to the starting paints, so the next person on this browser doesn't see your collection.
 $('out').onclick=async()=>{try{sessionStorage.setItem('pd-noauto','1')}catch(e){}await api('/auth/logout',{method:'POST'});wheelReset();await loadMe();location.hash='#/'};
 $('del').onclick=()=>$('delc').hidden=false;
 $('del2').onclick=async()=>{await api('/me',{method:'DELETE'});wheelReset();await loadMe();location.hash='#/'}}

// Admin: write an update email, send a test to yourself, then send it to everyone who opted in.
async function annPanel(){let n=0;
 const msg=(t,err)=>{$('annM').className=err?'err':'s';$('annM').textContent=t};
 const info=async()=>{try{const d=await api('/admin/announce');n=d.recipients;
  $('annN').textContent=`${n} ${n===1?'person has':'people have'} opted in with a confirmed email.`+(d.sent.length?` Last sent: "${d.sent[0].subject}" to ${d.sent[0].recipients} on ${fmtDate(d.sent[0].created_at)}.`:'');
  $('annGo').disabled=!n;$('annGo').textContent=`Send to ${n} ${n===1?'person':'people'}`}catch(e){$('annN').textContent=e.message}};
 const send=async test=>{msg(test?'Sending your test…':'Sending…');$('annT').disabled=$('annGo').disabled=true;
  try{const d=await api('/admin/announce',{method:'POST',body:{subject:$('annS').value,text:$('annB').value,test}});
   msg(test?(d.sent?'Test sent to your email.':'The test failed to send.'):`Sent to ${d.sent}${d.failed?`, ${d.failed} failed`:''}.`,!d.sent)}
  catch(e){msg(e.message,1)}$('annT').disabled=false;await info()};
 $('annT').onclick=()=>send(true);
 $('annGo').onclick=()=>{if(!$('annS').value.trim()||!$('annB').value.trim()){msg('Add a subject and a message first.',1);return}
  $('annCT').textContent=`Email "${$('annS').value.trim()}" to ${n} ${n===1?'person':'people'}? This can't be undone.`;$('annC').hidden=false;$('annGo2').focus()};
 $('annX').onclick=()=>$('annC').hidden=true;
 $('annGo2').onclick=()=>{$('annC').hidden=true;send(false)};
 await info()}

// Ask signed-in users once whether they'd like emails about new features. Either answer stops the question.
// It waits while the "New since your last visit" note is showing, so the two bars don't sit on top of each other.
function askUpdates(){const bar=$('updAsk');bar.hidden=!(ME&&INFO.mail&&ME.email&&!ME.updates_asked)||!$('newBar').hidden}

/* ---------- New since your last visit ---------- */
// Signed-in painters back after 3 or more days get one line listing the newest What's new items since their last visit.
// The server sends prev_seen (the visit before today) only on the first request of the day, so the note is kept in
// localStorage pd-new {u: user id, d: day of last visit, t: when it was first shown} until it's closed or the day is out.
// PR test sites can try it with ?newsince=2026-11-20 in the address.
const NEWK='pd-new',DAY=864e5;
function clDay(t){const d=Date.parse(t+' UTC');return isNaN(d)?null:d}
function clSince(d){return [...document.querySelectorAll('#v-changelog .panel.cl')].filter(p=>{const t=clDay(p.querySelector('h2')?.textContent||'');return t!=null&&t>=d})}
function newSince(){
 const bar=$('newBar'),now=Date.now(),today=now-now%DAY;bar.hidden=true;
 document.querySelectorAll('#v-changelog .clnew').forEach(p=>p.classList.remove('clnew'));
 if(!ME)return;
 let st=null;try{st=JSON.parse(localStorage.getItem(NEWK)||'null')}catch(e){}
 if(st&&(st.u!==ME.id||now-st.t>DAY))st=null;
 let test=null;if(INFO.devLogin){const q=new URLSearchParams(location.search).get('newsince');if(q)test=clDay(q)}
 const prev=test??(ME.prev_seen?ME.prev_seen-ME.prev_seen%DAY:null);
 if(prev!=null&&today-prev>=3*DAY&&!(st&&st.d===prev)){st={u:ME.id,d:prev,t:now};try{localStorage.setItem(NEWK,JSON.stringify(st))}catch(e){}}
 if(!st||st.x)return;
 const ps=clSince(st.d);if(!ps.length)return;
 ps.forEach(p=>p.classList.add('clnew'));
 const its=ps.flatMap(p=>[...p.querySelectorAll('li')].map(li=>(li.querySelector('b')?.textContent||'').trim().replace(/[.:]$/,'')).filter(Boolean));
 if(!its.length)return;
 const top=its.slice(0,3),more=its.length-top.length,when=new Date(st.d).toLocaleDateString('en-GB',{day:'numeric',month:'long',timeZone:'UTC'});
 $('newM').innerHTML='<b>New since your last visit</b> ('+esc(when)+'): '+top.map(esc).join(' · ')+(more?' <span class="s">and '+more+' more</span>':'');
 bar.hidden=false;$('updAsk').hidden=true}
function newDone(){$('newBar').hidden=true;try{const st=JSON.parse(localStorage.getItem(NEWK)||'null');if(st){st.x=1;localStorage.setItem(NEWK,JSON.stringify(st))}}catch(e){}askUpdates()}
$('newGo').onclick=()=>{newDone();location.hash='#/changelog'};
$('newX').onclick=newDone;
$('updYes').onclick=$('updNo').onclick=async e=>{const on=e.target.id==='updYes';$('updAsk').hidden=true;
 try{ME=(await api('/me/updates',{method:'PUT',body:{on}})).user;INFO.user=ME;if(location.hash.startsWith('#/account'))renderAccount()}catch(err){}};

/* ---------- password reset (link from email) ---------- */
function renderReset(token){
 const el=$('v-reset');
 el.innerHTML=`<h1>Choose a new password</h1><div class="panel"><form id="rsForm"><p class="s">This also signs you out everywhere else.</p>
 <label class="f"><span>New password (at least 8 characters)</span><input type="password" class="inp" id="rsPw" minlength="8" maxlength="200" autocomplete="new-password" required></label>
 <div class="row"><button class="btn pri" type="submit" id="rsGo">Save new password</button><span class="err" id="rsErr"></span></div></form></div>`;
 $('rsForm').onsubmit=async e=>{e.preventDefault();$('rsGo').disabled=true;$('rsErr').textContent='';
  try{await api('/auth/reset',{method:'POST',body:{token,password:$('rsPw').value}});await loadMe();history.replaceState(history.state,'','#/account?verify=done');route()}
  catch(e){$('rsErr').textContent=e.message;$('rsGo').disabled=false}}}

/* ---------- social links ---------- */
// A painter's profile links (up to 8, kept by the worker one per line in users.link). Each shows the icon of the site
// it points at, matched on the host or any subdomain of it; any other site gets the Website globe.
// BEGIN SOCIALS: written by tools/social_icons.py from simple-icons 16.42.0 (CC0). Rerun it, don't edit by hand.
const SOCIALS=[
{id:'instagram',name:'Instagram',hosts:['instagram.com'],svg:'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077'},
{id:'tiktok',name:'TikTok',hosts:['tiktok.com'],svg:'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z'},
{id:'youtube',name:'YouTube',hosts:['youtube.com','youtu.be'],svg:'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z'},
{id:'facebook',name:'Facebook',hosts:['facebook.com','fb.com'],svg:'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z'},
{id:'x',name:'X',hosts:['x.com','twitter.com'],svg:'M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z'},
{id:'bluesky',name:'Bluesky',hosts:['bsky.app'],svg:'M5.202 2.857C7.954 4.922 10.913 9.11 12 11.358c1.087-2.247 4.046-6.436 6.798-8.501C20.783 1.366 24 .213 24 3.883c0 .732-.42 6.156-.667 7.037-.856 3.061-3.978 3.842-6.755 3.37 4.854.826 6.089 3.562 3.422 6.299-5.065 5.196-7.28-1.304-7.847-2.97-.104-.305-.152-.448-.153-.327 0-.121-.05.022-.153.327-.568 1.666-2.782 8.166-7.847 2.97-2.667-2.737-1.432-5.473 3.422-6.3-2.777.473-5.899-.308-6.755-3.369C.42 10.04 0 4.615 0 3.883c0-3.67 3.217-2.517 5.202-1.026'},
{id:'threads',name:'Threads',hosts:['threads.net','threads.com'],svg:'M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z'},
{id:'reddit',name:'Reddit',hosts:['reddit.com'],svg:'M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z'},
{id:'discord',name:'Discord',hosts:['discord.gg','discord.com'],svg:'M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z'},
{id:'twitch',name:'Twitch',hosts:['twitch.tv'],svg:'M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z'},
{id:'patreon',name:'Patreon',hosts:['patreon.com'],svg:'M22.957 7.21c-.004-3.064-2.391-5.576-5.191-6.482-3.478-1.125-8.064-.962-11.384.604C2.357 3.231 1.093 7.391 1.046 11.54c-.039 3.411.302 12.396 5.369 12.46 3.765.047 4.326-4.804 6.068-7.141 1.24-1.662 2.836-2.132 4.801-2.618 3.376-.836 5.678-3.501 5.673-7.031Z'},
{id:'pinterest',name:'Pinterest',hosts:['pinterest.com','pin.it','pinterest.co.uk','pinterest.ca','pinterest.com.au','pinterest.de','pinterest.fr','pinterest.es','pinterest.it','pinterest.nz','pinterest.ie','pinterest.com.mx','pinterest.jp','pinterest.at','pinterest.ch','pinterest.se','pinterest.dk','pinterest.pt','pinterest.cl','pinterest.ph'],svg:'M12.017 0C5.396 0 .029 5.367.029 11.987c0 5.079 3.158 9.417 7.618 11.162-.105-.949-.199-2.403.041-3.439.219-.937 1.406-5.957 1.406-5.957s-.359-.72-.359-1.781c0-1.663.967-2.911 2.168-2.911 1.024 0 1.518.769 1.518 1.688 0 1.029-.653 2.567-.992 3.992-.285 1.193.6 2.165 1.775 2.165 2.128 0 3.768-2.245 3.768-5.487 0-2.861-2.063-4.869-5.008-4.869-3.41 0-5.409 2.562-5.409 5.199 0 1.033.394 2.143.889 2.741.099.12.112.225.085.345-.09.375-.293 1.199-.334 1.363-.053.225-.172.271-.401.165-1.495-.69-2.433-2.878-2.433-4.646 0-3.776 2.748-7.252 7.92-7.252 4.158 0 7.392 2.967 7.392 6.923 0 4.135-2.607 7.462-6.233 7.462-1.214 0-2.354-.629-2.758-1.379l-.749 2.848c-.269 1.045-1.004 2.352-1.498 3.146 1.123.345 2.306.535 3.55.535 6.607 0 11.985-5.365 11.985-11.987C23.97 5.39 18.592.026 11.985.026L12.017 0z'},
{id:'mastodon',name:'Mastodon',hosts:['mastodon.social','mstdn.social','mastodon.online'],svg:'M23.268 5.313c-.35-2.578-2.617-4.61-5.304-5.004C17.51.242 15.792 0 11.813 0h-.03c-3.98 0-4.835.242-5.288.309C3.882.692 1.496 2.518.917 5.127.64 6.412.61 7.837.661 9.143c.074 1.874.088 3.745.26 5.611.118 1.24.325 2.47.62 3.68.55 2.237 2.777 4.098 4.96 4.857 2.336.792 4.849.923 7.256.38.265-.061.527-.132.786-.213.585-.184 1.27-.39 1.774-.753a.057.057 0 0 0 .023-.043v-1.809a.052.052 0 0 0-.02-.041.053.053 0 0 0-.046-.01 20.282 20.282 0 0 1-4.709.545c-2.73 0-3.463-1.284-3.674-1.818a5.593 5.593 0 0 1-.319-1.433.053.053 0 0 1 .066-.054c1.517.363 3.072.546 4.632.546.376 0 .75 0 1.125-.01 1.57-.044 3.224-.124 4.768-.422.038-.008.077-.015.11-.024 2.435-.464 4.753-1.92 4.989-5.604.008-.145.03-1.52.03-1.67.002-.512.167-3.63-.024-5.545zm-3.748 9.195h-2.561V8.29c0-1.309-.55-1.976-1.67-1.976-1.23 0-1.846.79-1.846 2.35v3.403h-2.546V8.663c0-1.56-.617-2.35-1.848-2.35-1.112 0-1.668.668-1.67 1.977v6.218H4.822V8.102c0-1.31.337-2.35 1.011-3.12.696-.77 1.608-1.164 2.74-1.164 1.311 0 2.302.5 2.962 1.498l.638 1.06.638-1.06c.66-.999 1.65-1.498 2.96-1.498 1.13 0 2.043.395 2.74 1.164.675.77 1.012 1.81 1.012 3.12z'},
{id:'etsy',name:'Etsy',hosts:['etsy.com'],svg:'M8.559 2.445c0-.325.033-.52.59-.52h7.465c1.3 0 2.02 1.11 2.54 3.193l.42 1.666h1.27c.23-4.728.43-6.784.43-6.784s-3.196.36-5.09.36H6.635L1.521.196v1.37l1.725.326c1.21.24 1.5.496 1.6 1.606 0 0 .11 3.27.11 8.64 0 5.385-.09 8.61-.09 8.61 0 .973-.39 1.333-1.59 1.573l-1.722.33V24l5.13-.165h8.55c1.935 0 6.39.165 6.39.165.105-1.17.75-6.48.855-7.064h-1.2l-1.284 2.91c-1.005 2.28-2.476 2.445-4.11 2.445h-4.906c-1.63 0-2.415-.64-2.415-2.05V12.8s3.62 0 4.79.096c.912.064 1.463.325 1.76 1.598l.39 1.695h1.41l-.09-4.278.192-4.305h-1.391l-.45 1.89c-.283 1.244-.48 1.47-1.754 1.6-1.666.17-4.815.14-4.815.14V2.45h-.05z'},
{id:'kofi',name:'Ko-fi',hosts:['ko-fi.com'],svg:'M11.351 2.715c-2.7 0-4.986.025-6.83.26C2.078 3.285 0 5.154 0 8.61c0 3.506.182 6.13 1.585 8.493 1.584 2.701 4.233 4.182 7.662 4.182h.83c4.209 0 6.494-2.234 7.637-4a9.5 9.5 0 0 0 1.091-2.338C21.792 14.688 24 12.22 24 9.208v-.415c0-3.247-2.13-5.507-5.792-5.87-1.558-.156-2.65-.208-6.857-.208m0 1.947c4.208 0 5.09.052 6.571.182 2.624.311 4.13 1.584 4.13 4v.39c0 2.156-1.792 3.844-3.87 3.844h-.935l-.156.649c-.208 1.013-.597 1.818-1.039 2.546-.909 1.428-2.545 3.064-5.922 3.064h-.805c-2.571 0-4.831-.883-6.078-3.195-1.09-2-1.298-4.155-1.298-7.506 0-2.181.857-3.402 3.012-3.714 1.533-.233 3.559-.26 6.39-.26m6.547 2.287c-.416 0-.65.234-.65.546v2.935c0 .311.234.545.65.545 1.324 0 2.051-.754 2.051-2s-.727-2.026-2.052-2.026m-10.39.182c-1.818 0-3.013 1.48-3.013 3.142 0 1.533.858 2.857 1.949 3.897.727.701 1.87 1.429 2.649 1.896a1.47 1.47 0 0 0 1.507 0c.78-.467 1.922-1.195 2.623-1.896 1.117-1.039 1.974-2.364 1.974-3.897 0-1.662-1.247-3.142-3.039-3.142-1.065 0-1.792.545-2.338 1.298-.493-.753-1.246-1.298-2.312-1.298'},
{id:'tumblr',name:'Tumblr',hosts:['tumblr.com'],svg:'M14.563 24c-5.093 0-7.031-3.756-7.031-6.411V9.747H5.116V6.648c3.63-1.313 4.512-4.596 4.71-6.469C9.84.051 9.941 0 9.999 0h3.517v6.114h4.801v3.633h-4.82v7.47c.016 1.001.375 2.371 2.207 2.371h.09c.631-.02 1.486-.205 1.936-.419l1.156 3.425c-.436.636-2.4 1.374-4.156 1.404h-.178l.011.002z'},
{id:'deviantart',name:'DeviantArt',hosts:['deviantart.com'],svg:'M19.207 4.794l.23-.43V0H15.07l-.436.44-2.058 3.925-.646.436H4.58v5.993h4.04l.36.436-4.175 7.98-.24.43V24H8.93l.436-.44 2.07-3.925.644-.436h7.35v-5.993h-4.05l-.36-.438 4.186-7.977z'},
{id:'linktree',name:'Linktree',hosts:['linktr.ee'],svg:'m13.73635 5.85251 4.00467-4.11665 2.3248 2.3808-4.20064 4.00466h5.9085v3.30473h-5.9365l4.22865 4.10766-2.3248 2.3338L12.0005 12.099l-5.74052 5.76852-2.3248-2.3248 4.22864-4.10766h-5.9375V8.12132h5.9085L3.93417 4.11666l2.3248-2.3808 4.00468 4.11665V0h3.4727zm-3.4727 10.30614h3.4727V24h-3.4727z'},
{id:'kick',name:'Kick',hosts:['kick.com'],svg:'M1.333 0h8v5.333H12V2.667h2.667V0h8v8H20v2.667h-2.667v2.666H20V16h2.667v8h-8v-2.667H12v-2.666H9.333V24h-8Z'},
{id:'artstation',name:'ArtStation',hosts:['artstation.com'],svg:'M0 17.723l2.027 3.505h.001a2.424 2.424 0 0 0 2.164 1.333h13.457l-2.792-4.838H0zm24 .025c0-.484-.143-.935-.388-1.314L15.728 2.728a2.424 2.424 0 0 0-2.142-1.289H9.419L21.598 22.54l1.92-3.325c.378-.637.482-.919.482-1.467zm-11.129-3.462L7.428 4.858l-5.444 9.428h10.887z'},
{id:'printables',name:'Printables',hosts:['printables.com'],svg:'M3.678 4.8 12 9.6v9.6l8.322-4.8V4.8L12 0ZM12 19.2l-8.322-4.8V24Z'},
{id:'thingiverse',name:'Thingiverse',hosts:['thingiverse.com'],svg:'M11.955.005C5.425-.152-.091 5.485.007 11.805c-.235 6.756 5.537 12.25 12.052 12.196C18.621 23.9 23.912 18.595 24 12.03 24.031 5.483 18.505-.18 11.955.005zm-.047 1.701a10.276 10.276 0 0 1 7.36 17.529 10.275 10.275 0 0 1-17.556-7.287C1.71 6.308 6.268 1.728 11.907 1.706zm-5.55 4.781c-.322 0-.358.033-.358.361v2.248c0 .351.04.391.398.391h3.823c.274 0 .274.004.274.265v9.736a.176.176 0 0 0 .051.146c.04.038.093.059.148.053h2.555c.247-.003.283-.035.283-.28v-9.32c0-.124.004-.239 0-.39s.055-.21.218-.21h3.9c.319.004.35-.032.35-.344V6.855c0-.34-.024-.363-.37-.363h-5.626z'},
];
// END SOCIALS
const WEBSITE={id:'web',name:'Website',hosts:[],svg:'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20zM12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16zM12 2a5 10 0 1 1 0 20a5 10 0 1 1 0-20zM12 4a3 8 0 1 0 0 16a3 8 0 1 0 0-16zM2 11h20v2H2z'};
const socialOf=u=>{let h='';try{h=new URL(u).hostname}catch(_){}return SOCIALS.find(s=>s.hosts.some(d=>h===d||h.endsWith('.'+d)))||WEBSITE};
const socialSvg=s=>`<svg class="si" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${s.svg}"/></svg>`;
// What a painter types without a scheme ("instagram.com/me") gets https:// in front; anything else is left for the worker to refuse.
const fixLink=v=>(v=v.trim())&&!/^[a-z][a-z\d+.-]*:/i.test(v)&&/^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(v)?'https://'+v:v;

/* ---------- public profile ---------- */
async function renderProfile(id){
 const el=$('v-profile');el.innerHTML='<p class="s">Loading…</p>';
 let d;try{d=await api('/users/'+encodeURIComponent(id))}catch(e){el.innerHTML=`<p class="err">${esc(e.message)}</p><a class="bk" href="#/recipes">Back to recipes</a>`;return}
 const p=d.profile,mine=ME&&ME.id===p.id;
 const F=p.follows,fc=n=>`${n} follower${n===1?'':'s'}`;
 el.innerHTML=`<p><a class="bk" href="#/people">← Back</a></p><div class="prof">${avHTML(p,'av huge')}<div><h1>${esc(p.name)}</h1><p class="s">Painting with us since ${fmtDate(p.created_at)}${F?` · <span id="pFc">${fc(F.followers)}</span> · following ${F.following}`:''}</p>
 ${p.links.length?`<p class="socl">${p.links.map(l=>{const s=socialOf(l),t=esc(s.name+': '+linkLabel(l));return`<a class="soc" href="${esc(l)}" target="_blank" rel="noopener nofollow ugc" aria-label="${t}" title="${t}">${socialSvg(s)}</a>`}).join('')}</p>`:''}
 ${mine?'<a class="btn" href="#/account">Edit profile</a>':`${(F&&INFO.follows)||(p.canMessage&&INFO.messages)?`<p class="row">${F&&INFO.follows?(ME?`<button class="btn${F.followed?'':' pri'}" type="button" id="pFol" aria-pressed="${F.followed}">${F.followed?'✓ Following':'+ Follow'}</button>`:'<a class="btn pri" href="#/account">+ Follow</a>'):''}${p.canMessage&&INFO.messages?`<a class="btn" href="#/inbox/u/${esc(p.id)}">✉ Message</a>`:''}</p>`:''}<button class="lnk rpb" type="button" id="pRep">⚑ Report this profile</button>`}</div></div>
 ${p.bio?`<div class="panel"><div class="steps">${linkify(p.bio)}</div></div>`:''}
 ${d.commission?commissionHTML(d.commission,p,mine):''}
 ${d.desk?`<div class="panel dsec"><div class="dsh"><h2>Showcase</h2>${mine?'<a class="btn pri" href="#/new/desk">📷 Post a model</a>':''}</div>${d.desk.length?`<div class="dwall">${d.desk.map(x=>deskTile(x,1)).join('')}</div>${d.deskMore?'<p class="s">Showing the newest 60.</p>':''}`:`<p class="s">${mine?'Show what\'s on your painting desk: post a photo of a model, with paints and a few words if you like.':'No models posted yet.'}</p>`}</div>`:''}
 <div class="panel"><h2>Favourite paints</h2>${p.favourites.length?`<div class="chips" id="fp">${p.favourites.map(k=>pchip(k)).join('')}</div><button class="btn" id="fWheel" type="button">Show these on the wheel</button>`:`<p class="s">${mine?'You haven\'t picked any favourites yet. Add them on your account page.':'No favourite paints picked yet.'}</p>`}</div>
 <h2>Public recipes &amp; tutorials</h2>
 <div class="dwall cwall">${d.recipes.map(cardHTML).join('')||`<p class="s">${mine?'Nothing public yet. Make a recipe or tutorial public to show it here.':'Nothing shared yet.'}</p>`}</div>`;
 el.querySelectorAll('#fp .chip').forEach(c=>c.onclick=()=>{const q=BYKEY.get(c.dataset.k);if(q)paintLook(q)});
 if($('fWheel'))$('fWheel').onclick=()=>showOnWheel(p.favourites);
 if($('pRep'))$('pRep').onclick=()=>openReport('user',p.id,p.name);
 if($('pFol'))$('pFol').onclick=async()=>{const b=$('pFol');b.disabled=true;
  try{const r=await api('/follows/'+encodeURIComponent(p.id),{method:'PUT',body:{on:!F.followed}});Object.assign(F,r);
   b.textContent=F.followed?'✓ Following':'+ Follow';b.classList.toggle('pri',!F.followed);b.setAttribute('aria-pressed',F.followed);$('pFc').textContent=fc(F.followers)}
  catch(e){b.insertAdjacentHTML('afterend',`<span class="err">${esc(e.message)}</span>`)}b.disabled=false};
 if($('cmMsg'))$('cmMsg').onclick=()=>openMessage(p)}

/* ---------- my paints ---------- */
// Guards against ticking or unticking lots of paints by accident: a confirm dialog for big range changes, and an Undo bar after them.
const BULK=5;let paintsRedraw=null,undoK=[],undoOn=false,undoTm=0;
function askBulk(keys,what,on,done){const d=$('remDlg'),n=keys.length,s=n===1?'':'s';
 $('remDlgT').textContent=on?'Add to your collection?':'Remove from your collection?';$('remOk').textContent=on?'Add paints':'Remove paints';$('remOk').className='btn '+(on?'pri':'dan');
 $('remDlgM').textContent=`This ${on?'adds':'removes'} ${n} paint${s}${what?' ('+what+')':''} ${on?'to':'from'} your collection.`;d.returnValue='';
 d.onclose=()=>{if(d.returnValue!=='ok')return;if(!on)pendSure=true;setOwned(keys,on);if(done)done();undoBar(keys,on);if(paintsRedraw)paintsRedraw()};d.showModal();$('remNo').focus()}
// The Undo bar moves into whichever pop-up is open (a modal pop-up makes the rest of the page untappable), and back to the page when it closes.
function undoHost(){const T=$('undoT'),d=[...document.querySelectorAll('dialog[open]')].filter(x=>x.matches(':modal')).pop()||document.body;if(T.parentNode===d)return;d.appendChild(T);
 if(d!==document.body)d.addEventListener('close',()=>{if(T.parentNode===d)document.body.appendChild(T)},{once:true})}
function undoBar(keys,on=false){undoHost();if(undoOn!==on)undoK=[];undoOn=on;undoK=[...new Set([...undoK,...keys])];const n=undoK.length;$('undoM').textContent=`${on?'Added':'Removed'} ${n} paint${n===1?'':'s'} ${on?'to':'from'} your collection.`;$('undoT').hidden=false;
 clearTimeout(undoTm);undoTm=setTimeout(()=>{$('undoT').hidden=true;undoK=[]},10000)}
$('undoX').onclick=()=>{clearTimeout(undoTm);$('undoT').hidden=true;undoK=[]};
$('undoB').onclick=()=>{clearTimeout(undoTm);$('undoT').hidden=true;const ks=undoK;undoK=[];if(!OWN||!ks.length)return;if(undoOn)pendSure=true;setOwned(ks,!undoOn);if(paintsRedraw)paintsRedraw()};
// ---------- import paints from a CSV file ----------
// Reads a spreadsheet export (Brand, Paint Name, SKU/code, optional Range; other columns are ignored), matches each row to a paint
// in data.js, shows the matches to check, then adds the ticked ones you don't already own (the BULK confirm and Undo bar still apply).
function csvParse(t){t=t.replace(/^\uFEFF/,'');const first=(t.split(/\r?\n/).find(l=>l.trim())||'');
 const dl=[',',';','\t'].map(d=>[d,first.split(d).length]).sort((a,b)=>b[1]-a[1])[0][0];
 const rows=[];let row=[],f='',q=false;
 for(let i=0;i<t.length;i++){const c=t[i];
  if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c;continue}
  if(c==='"'&&!f.trim())q=true;else if(c===dl){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);f='';rows.push(row);row=[]}else f+=c}
 if(f||row.length){row.push(f);rows.push(row)}
 return rows.map(r=>r.map(x=>x.trim())).filter(r=>r.some(x=>x))}
const csvNorm=s=>' '+String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’'`]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ')
 .replace(/\bmatte\b/g,'matt').replace(/\bcolour/g,'color').replace(/\bgrey/g,'gray').replace(/\s+/g,' ')+' ';
const csvCode=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
// Other names people use for each brand (matched against the Brand column, as well as the brand names on the site).
const CSV_BR={'games workshop':1,'warhammer':1,'gw':1,'citadel':1,'monument':2,'monument hobbies':2,'ak':4,'ak 3rd gen':4,'duncan':5,'ttc':5,'scale 75':8,'gsw':9,'ammo':10,'mig':10,'ammo mig':10,'mig jimenez':10,'gsi creos':11,'mr color':11,'mr hobby':11,'gunze':11,'privateer press':13,'p3':13,'kimera':14,'nocturna':16,'the army painter':0,'ap':0,'warpaints':0};
function csvBrand(s){const n=csvNorm(s).trim();if(!n)return null;if(n in CSV_BR)return CSV_BR[n];if(window.CSV_AL&&n in CSV_AL.b)return CSV_AL.b[n];
 let best=null;BRANDS.forEach(([bn],i)=>bn.split(' / ').forEach(x=>{const b=csvNorm(x).trim();if(n===b||(' '+n+' ').includes(' '+b+' ')||(' '+b+' ').includes(' '+n+' '))if(best==null)best=i}));
 if(best==null)for(const[k,v]of Object.entries(CSV_BR))if((' '+n+' ').includes(' '+k+' ')){best=v;break}return best}
// Which column holds what, from the header row. With no header the columns are read as Brand, Name, Code.
const CSV_COLS={b:/^(brand|brand name|paint brand|make|maker|manufacturer|company|mfr|provider|vendor)$/,n:/^(name|paint|paint name|colou?r name|paint colou?r|title|product|product name|description)$/,c:/^(sku|code|ref|reference|product code|item|item code|item number|number|no|part number|id)$/,r:/^(range|line|series|product line|set|type|collection)$/,q:/^(count|qty|quantity|pots|owned|amount|how many|number owned)$/,h:/^(colou?r|hex|hex code|hex colou?r|swatch|rgb)$/,R:/^(r|red)$/,G:/^(g|green)$/,B:/^(b|blue)$/};
function csvCols(h){const m={},hs=h.map(x=>csvNorm(x).trim());hs.forEach((x,i)=>{for(const[k,rx]of Object.entries(CSV_COLS))if(m[k]==null&&rx.test(x)){m[k]=i;break}});
 if(m.n==null){const i=hs.findIndex((x,i)=>/name|paint/.test(x)&&!Object.values(m).includes(i));if(i>=0)m.n=i}
 return m.n!=null||m.c!=null?{m,head:true}:{m:{b:0,n:1,c:2},head:false}}
const csvLev=(a,b)=>{if(Math.abs(a.length-b.length)>3)return 9;let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[b.length]};
let CSV_IX=null,CSV_ALP=null;
// Background lookup (import-aliases.js, loaded the first time the import opens): other sites' names, codes and SKUs for our paints,
// and paints we don't list yet. Without it (offline, first visit) the import still works on our own names and codes.
function csvAlLoad(){return CSV_ALP||(CSV_ALP=new Promise(ok=>{if(window.CSV_AL)return ok();const s=document.createElement('script');s.src='import-aliases.js';s.onload=()=>{CSV_IX=null;ok()};s.onerror=()=>{CSV_ALP=null;ok()};document.head.appendChild(s)}))}
function csvIndex(){if(CSV_IX)return CSV_IX;const nm=new Map(),cd=new Map(),ord=new Map();
 BRANDS.forEach(([,gs])=>gs.forEach((g,i)=>ord.set(g,i)));
 P.forEach(p=>{if(p.mix||p.g==='µ')return;const n=csvNorm(p.n);(nm.get(n)||nm.set(n,[]).get(n)).push(p);const c=csvCode(p.c);if(c.length>=2)(cd.get(c)||cd.set(c,[]).get(c)).push(p)});
 const ac=new Map(),an=new Map(),ak=new Map(),kx=new Map(),kc=new Map(),A=window.CSV_AL;
 if(A){const put=(m,src)=>Object.entries(src).forEach(([k,v])=>{const j=k.indexOf('|'),bi=+k.slice(0,j),t=k.slice(j+1);(m.get(t)||m.set(t,[]).get(t)).push(...v.map(i=>P[i]).filter(Boolean).filter(p=>BR_OF[p.g]===bi))});
  put(ac,A.c);put(an,A.n);put(ak,A.k);
  A.x.forEach(x=>{const o={bi:typeof x[0]==='number'?x[0]:null,bn:typeof x[0]==='number'?BRANDS[x[0]][0].split(' / ')[0]:x[0],n:x[1],c:x[2],r:x[3],h:x[4]},t=csvNorm(x[1]).trim(),c=csvCode(x[2]);
   (kx.get(t)||kx.set(t,[]).get(t)).push(o);if(c.length>=3)(kc.get(c)||kc.set(c,[]).get(c)).push(o)})}
 return CSV_IX={nm,cd,ord,ac,an,ak,kx,kc}}
// One row: brand narrows the search; a code that matches wins; otherwise the exact name (with matt/matte, grey/gray, colour/color
// treated as the same); several exact names (e.g. Base and Air) are sorted with the Range column first, then the brand's main ranges.
function csvMatch(b,n,c,r){const X=csvIndex(),b0=csvBrand(b),xb=typeof b0==='string'?b0:null,bi=xb?null:b0,inB=p=>!xb&&(bi==null||BR_OF[p.g]===bi),rn=csvNorm(r).trim(),nn=csvNorm(n);
 const rank=p=>(rn&&csvNorm(GL[p.g]).includes(' '+rn+' ')?0:1)*100+(X.ord.get(p.g)||0);
 const by=l=>[...new Set(l)].filter(inB).sort((x,y)=>rank(x)-rank(y));
 const cc=csvCode(c),byC=cc.length>=2?by([...(X.cd.get(cc)||[]),...(X.ac.get(cc)||[])]):[],byN=nn.trim()?by([...(X.nm.get(nn)||[]),...(X.an.get(nn.trim())||[])]):[];
 // Code and name agree: that paint. Only a code: trust it. A code that points at a differently named paint loses to the name
 // (product codes like Citadel's 21-18 aren't in the list), and with no name match it's shown as a close match to check.
 const both=byC.filter(p=>byN.includes(p));if(both.length)return{s:both.length===1?'ok':'pick',l:[...both,...byN.filter(p=>!both.includes(p))],bi};
 if(byN.length)return{s:byN.length===1?'ok':'pick',l:byN,bi};
 if(byC.length&&!nn.trim())return{s:byC.length===1?'ok':'pick',l:byC,bi};
 if(!nn.trim())return csvKnown(X,xb,bi,'',cc);
 let l;
 // Close names: one name inside the other, or a couple of letters out. Not ticked until you check them.
 const t=nn.trim(),pool=P.filter(p=>!p.mix&&p.g!=='µ'&&inB(p)),sc=[];
 pool.forEach(p=>{const q=csvNorm(p.n).trim();let d=csvLev(t,q);if(d>2&&q.length>3&&t.length>3&&(q.includes(t)||t.includes(q)))d=3;if(d<=3)sc.push([d,rank(p),p])});
 const ck=by(X.ak.get(t)||[]);
 // A paint other sites list under exactly this name or code (e.g. Vallejo Mecha Color 69.001) beats a merely similar name of ours.
 const kn=!ck.length&&!byC.length&&csvKnown(X,xb,bi,t,cc);if(kn&&kn.k)return kn;
 sc.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);l=[...new Set([...ck,...byC,...sc.map(x=>x[2])])].slice(0,8);return l.length?{s:'close',l,bi}:csvKnown(X,xb,bi,t,cc)}
// No paint of ours: is it one other sites list (an old range, or a brand we don't carry yet)? Shown so, with their reference colour.
function csvKnown(X,xb,bi,t,cc){const ok=o=>xb?o.bn===xb:bi==null||o.bi===bi;
 const k=(t&&(X.kx.get(t)||[]).find(ok))||(cc.length>=3&&(X.kc.get(cc)||[]).find(ok));
 return k?{s:'known',l:[],bi,k}:{s:'none',l:[],bi,xb}}
const csvHex=v=>{let h=String(v||'').trim().replace(/^#/,'');if(/^[0-9a-f]{3}$/i.test(h))h=h.replace(/./g,x=>x+x);return/^[0-9a-f]{6}$/i.test(h)?'#'+h.toLowerCase():''};
const csvRGB=(r,g,b)=>[r,g,b].every(v=>/^\d{1,3}$/.test(String(v).trim())&&+v<256)?'#'+[r,g,b].map(v=>(+v).toString(16).padStart(2,'0')).join(''):'';
const csvQty=v=>{const n=parseInt(String(v||'').replace(/[^0-9]/g,''),10);return n>0?Math.min(999,n):1};
function csvRead(text){const rows=csvParse(text);if(!rows.length)return[];const{m,head}=csvCols(rows[0]),body=head?rows.slice(1):rows,g=(r,k)=>m[k]==null?'':r[m[k]]||'';
 return body.map(r=>{const o={b:g(r,'b'),n:g(r,'n'),c:g(r,'c'),r:g(r,'r'),q:csvQty(g(r,'q')),h:csvHex(g(r,'h'))||csvRGB(g(r,'R'),g(r,'G'),g(r,'B'))};return Object.assign(o,csvMatch(o.b,o.n,o.c,o.r))}).filter(o=>o.n||o.c)}
const csvCell=s=>/[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
const csvDown=(name,lines)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(r=>r.map(x=>csvCell(String(x))).join(',')).join('\r\n')+'\r\n'],{type:'text/csv'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)};
const CSV_HEAD=['Brand','Paint Name','SKU','Range','Count','Color'];
const csvTemplate=()=>csvDown('painters-desk-paints-template.csv',[CSV_HEAD,['Vallejo','Dead White','72.001','Game Color',1,'#FFFFFF'],['Citadel','Mephiston Red','21-18','Colour: Base',2,'#990000'],['Army Painter','Matt Black','WP1135','Warpaints Fanatic',1,'#1C1C1C']]);
const csvMine=()=>csvDown('my-painters-desk-paints.csv',[CSV_HEAD,...P.filter(p=>!p.mix&&OWN.has(p.k)).map(p=>{const d=DET.get(p.k)||{};return[BRANDS[BR_OF[p.g]][0].split(' / ')[0],p.n.trim(),d.s||p.c||'',GL[p.g],d.q||1,d.c||'']})]);
function csvOpen(){csvAlLoad();const d=$('csvDlg');$('csvFile').value='';$('csvTxt').value='';$('csvOut').innerHTML='';$('csvSum').textContent='';$('csvAdd').hidden=true;$('csvExp').hidden=!OWN.size;d.showModal()}
let CSV_ROWS=[];
function csvShow(text){$('csvOut').innerHTML='<p class="s">Reading…</p>';csvAlLoad().then(()=>csvShow2(text))}
function csvShow2(text){const rows=CSV_ROWS=csvRead(text),out=$('csvOut');
 if(!rows.length){out.innerHTML='<p class="s">No paint rows found. The file needs a column of paint names (and ideally the brand). Download the template to see the layout.</p>';$('csvSum').textContent='';$('csvAdd').hidden=true;return}
 const opt=(p,sel)=>`<option value="${esc(p.k)}"${sel?' selected':''}>${esc(p.n.trim())}${p.c?' '+esc(p.c):''} · ${esc(BRANDS[BR_OF[p.g]][0].split(' / ')[0])} ${esc(GL[p.g])}${OWN.has(p.k)?' ★ owned':''}</option>`;
 out.innerHTML=`<div class="csvt">`+rows.map((r,i)=>{const p=r.l[0],own=p&&OWN.has(p.k),src=[r.b,r.n,r.c].filter(Boolean).map(esc).join(' · ')+(r.q>1?' · ×'+r.q:'')+(r.h?` <i class="csvown" style="background:${r.h}" title="Colour in your file: ${r.h}"></i>`:'');
  const tag=r.s==='known'?'<span class="csvs kn">Not on the site yet</span>':r.s==='none'?'<span class="csvs no">Not found</span>':own?'<span class="csvs ow">Already yours</span>':r.s==='ok'?'<span class="csvs ok">Match</span>':r.s==='pick'?'<span class="csvs pk">Check range</span>':'<span class="csvs cl">Close name?</span>';
  const kn=r.k,pick=kn?`<span class="s">${esc(kn.bn)}${kn.r?' · '+esc(kn.r):''}: we don't list this paint yet, so it can't be added. Other sites' colour shown.</span>`:!p?`<span class="s">${r.xb?esc(r.xb)+' isn\'t on the site yet. ':r.bi==null&&r.b?'Brand not recognised. ':''}No paint with that name${r.c?' or code':''}.</span>`:r.l.length>1?`<select data-csvp="${i}" aria-label="Which paint">${r.l.map((q,j)=>opt(q,!j)).join('')}</select>`:`<span class="csvp">${esc(p.n.trim())}${p.c?' <span class="s">'+esc(p.c)+'</span>':''} <span class="s">${esc(BRANDS[BR_OF[p.g]][0].split(' / ')[0])} · ${esc(GL[p.g])}</span></span>`;
  return`<label class="csvr"><input type="checkbox" data-csvi="${i}"${p&&!own&&r.s!=='close'?' checked':''}${p?'':' disabled'}><i class="csvsw${kn&&kn.h?' kn':''}" style="background:${p?p.h:kn&&kn.h||'transparent'}"${kn&&kn.h?' title="Colour from other sites, an estimate"':''}></i><span class="csvm"><span class="csvsrc">${src} ${tag}</span>${pick}</span></label>`}).join('')+`</div>`;
 csvSum()}
// Ticked rows as {paint key: row}, new paints only (a paint listed twice keeps its first row).
// Scan paints (scan.js, loaded the first time it's opened) uses the same matching as the CSV import.
let SCAN_OPEN=null,SCAN_LD=false;
function scanStart(){if(SCAN_OPEN)return SCAN_OPEN();if(SCAN_LD)return;SCAN_LD=true;const t=document.createElement('script');t.src='scan.js';
 t.onload=()=>{SCAN_OPEN=window.pdScan({csvIndex,csvNorm,csvCode,csvLev,csvAlLoad,csvMatch,CSV_BR,own:()=>OWN||new Set(),setOwned,undoBar,askBulk,BULK,esc,redraw:()=>{if(paintsRedraw)paintsRedraw()}});SCAN_OPEN()};
 t.onerror=()=>{SCAN_LD=false;t.remove();const m=$('pmsg');if(m)m.textContent='The scanner could not load. Check your connection and try again.'};document.head.appendChild(t)}
function csvPicked(){const m=new Map();$('csvOut').querySelectorAll('input[data-csvi]:checked').forEach(e=>{const i=+e.dataset.csvi,s=$('csvOut').querySelector(`select[data-csvp="${i}"]`),k=s?s.value:CSV_ROWS[i].l[0].k;if(!OWN.has(k)&&!m.has(k))m.set(k,CSV_ROWS[i])});return m}
const csvKeys=()=>[...csvPicked().keys()];
function csvSum(){const r=CSV_ROWS,n=r.length,f=r.filter(x=>x.l.length).length,kn=r.filter(x=>x.s==='known').length,ks=csvKeys();
 $('csvSum').textContent=`${n} row${n===1?'':'s'}: ${f} matched, ${kn?kn+' not on the site yet, ':''}${n-f-kn} not found. ${ks.length} new paint${ks.length===1?'':'s'} ticked to add.`;
 const b=$('csvAdd');b.hidden=false;b.disabled=!ks.length;b.textContent=ks.length?`Add ${ks.length} paint${ks.length===1?'':'s'}`:'Nothing new to add'}
// pendSure: the painter already confirmed a big removal (range untick pop-up, Undo of an add), so the server's
// safety net (it refuses emptying most of a 20+ paint collection) doesn't ask again.
// saveN numbers each save sent: only the newest save's answer may replace the collection on screen, and ticks made
// while it was on its way are put back on top, so a quick run of ticks can't untick a paint you just ticked.
let pend={add:new Set(),remove:new Set(),det:new Map()},saveT=0,pendSure=false,saveN=0;
function setOwned(keys,on){keys.forEach(k=>{if(on){OWN.add(k);WANT.delete(k);pend.add.add(k);pend.remove.delete(k)}else{OWN.delete(k);DET.delete(k);pend.det.delete(k);pend.remove.add(k);pend.add.delete(k)}});
 ownSync();clearTimeout(saveT);saveT=setTimeout(flush,500)}
// Saves pots / SKU / colour for owned paints (sent with the next collection save). d = {key:{q,s,c}}, merged with what's there.
function setDet(d){if(!DETOK)return;Object.entries(d).forEach(([k,v])=>{const o=Object.assign({q:1,s:'',c:''},DET.get(k),v);o.q=Math.min(999,Math.max(1,Math.round(+o.q)||1));DET.set(k,o);pend.det.set(k,o)});clearTimeout(saveT);saveT=setTimeout(flush,500)}
const qtyOf=k=>(DET.get(k)||{}).q||1;
async function flush(keepalive){const b={add:[...pend.add],remove:[...pend.remove],details:Object.fromEntries(pend.det)};if(pendSure)b.sure=true;pend={add:new Set(),remove:new Set(),det:new Map()};pendSure=false;if(!b.add.length&&!b.remove.length&&!Object.keys(b.details).length)return;
 const n=++saveN;try{const r=await api('/collection',{method:'PUT',body:b,keepalive});if(n!==saveN)return;colSaved(r);
  pend.add.forEach(k=>OWN.add(k));pend.remove.forEach(k=>OWN.delete(k));pend.det.forEach((v,k)=>DET.set(k,v))}catch(e){if(e.status===409&&e.data&&e.data.code==='big_remove'){askBig(b,e.data);return}const m=$('pmsg');if(m)m.textContent=e.message}}
function colSaved(r){OWN=ownSet(r.paints);if(r.details){DETOK=true;DET=new Map(Object.entries(r.details))}const m=$('pmsg');if(m)m.textContent='Saved.'}
// After the server keeps the collection as it was (Cancel on the safety net, or a restore), show what it holds now.
function colShow(r){colSaved(r);ownSync();if(typeof renderNeu==='function')renderNeu();if(typeof draw==='function')draw();if(paintsRedraw)paintsRedraw();else if(!$('v-paints').hidden)renderPaints()}
// The server refused a save that would take most of the collection away. Ask once; Cancel puts the collection back as saved.
function askBig(b,x){const d=$('remDlg'),gone=x.have-x.left;$('remDlgT').textContent='Remove most of your collection?';$('remOk').textContent='Remove '+gone+' paint'+(gone===1?'':'s');$('remOk').className='btn dan';
 $('remDlgM').textContent=`This would remove ${gone} of your ${x.have} paints and leave ${x.left}. If you didn't mean to, press Cancel and your collection stays as it was.`;d.returnValue='';
 d.onclose=async()=>{try{colShow(d.returnValue==='ok'?await api('/collection',{method:'PUT',body:Object.assign({},b,{sure:true})}):await api('/collection'))}catch(e){const m=$('pmsg');if(m)m.textContent=e.message}};
 if(d.open)d.close();d.showModal();$('remNo').focus()}
// Restore: the server keeps a copy of the collection from before the first change of each day (last 14 days).
async function rstOpen(){const d=$('rstDlg'),L=$('rstL');L.innerHTML='<p class="s">Loading your backups…</p>';d.showModal();
 let r;try{r=await api('/collection/backups')}catch(e){L.innerHTML=`<p class="err">${esc(e.message)}</p>`;return}const bs=r.backups||[];
 if(!bs.length){L.innerHTML='<p class="s">No backups yet. One is kept each day you change your collection, from before that day\'s first change.</p>';return}
 const day=k=>new Date(k+'T12:00:00Z').toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'});
 L.innerHTML=bs.map(x=>`<div class="rstr"><span><b>${esc(day(x.day))}</b> <span class="s">${x.n} paint${x.n===1?'':'s'}, from before that day's first change</span></span><button type="button" class="btn sm" data-rst="${esc(x.day)}">Restore</button></div>`).join('');
 L.querySelectorAll('[data-rst]').forEach(e=>e.onclick=async()=>{const n=bs.find(x=>x.day===e.dataset.rst).n;
  if(e.dataset.sure!=='1'){L.querySelectorAll('[data-rst]').forEach(o=>{o.dataset.sure='';o.textContent='Restore';o.className='btn sm'});e.dataset.sure='1';e.textContent=`Yes, go back to these ${n}`;e.className='btn sm dan';return}
  e.disabled=true;e.textContent='Restoring…';clearTimeout(saveT);await flush();
  try{colShow(await api('/collection/restore',{method:'POST',body:{day:e.dataset.rst}}));d.close();const m=$('pmsg');if(m)m.textContent='Restored. You own '+OWN.size+' paints again.'}catch(er){e.disabled=false;e.textContent=er.message}})}
/* ---------- custom paints (My paints > My custom paints, and Edit on the wheel) ---------- */
// A paint that isn't on the site: a photo (tap it to pick the colour) or a typed hex, a name, a brand or range and a paint type.
// It joins the collection and the wheel (dotted outline) and shows its closest catalogue paints. Only its owner sees it.
const CUS_KEY=x=>'¤|'+x.id+'|',cusP=x=>P.find(p=>p.k===CUS_KEY(x));
function renderCustom(){const el=$('cusP');if(!el)return;
 const wr=$('cusd'),bt=$('pCus');wr.hidden=bt.hidden=!CUSOK;if(!CUSOK)return;
 $('cusN').textContent=CUS.length?`(${CUS.length})`:'';
 el.innerHTML=`<p class="s">${CUS.length?'Paints you added yourself. Only you can see them. They show on the wheel with a dotted outline, and their colour is your own estimate.':'No custom paints yet. Add a homemade mix or a paint from a brand the site doesn\'t list: take a photo of a swatch and tap it to pick the colour, or type its hex code.'}</p>`+
 CUS.map(x=>`<div class="mxr cur"><span class="mxsw">${x.photo?`<img class="cuph" src="${imgURL(x.photo)}" alt="">`:''}<i style="background:${esc(x.hex)}"></i></span><div class="mxt"><b>${esc(x.name)}</b><span class="s">${esc(x.brand||'No brand')} · ${esc(CUS_TL[x.type]||'')} · ${esc(x.hex)}</span></div><span class="mxb">${x.suggested_at?'<span class="s">Suggested ✓</span>':`<button type="button" class="mxsv" data-cusg="${esc(x.id)}" title="Send it to the team to look at adding to the site's paint list">Suggest for main list</button>`}<button type="button" class="mxsv" data-cued="${esc(x.id)}">Edit</button></span></div>`).join('')+
 '<div class="row"><button class="btn sm" type="button" id="cusAdd">Add custom paint</button></div>';
 $('cusAdd').onclick=()=>cuOpen(null);
 el.querySelectorAll('[data-cued]').forEach(e=>e.onclick=()=>cuOpen(CUS.find(x=>x.id===e.dataset.cued)));
 el.querySelectorAll('[data-cusg]').forEach(e=>e.onclick=async()=>{
  if(e.dataset.sure!=='1'){e.dataset.sure='1';e.textContent='Send it to the team?';return}
  e.disabled=true;e.textContent='Sending…';
  try{await api('/custom/'+encodeURIComponent(e.dataset.cusg)+'/suggest',{method:'POST',body:{}});const x=CUS.find(y=>y.id===e.dataset.cusg);if(x)x.suggested_at=Date.now();renderCustom();
   const m=$('pmsg');if(m)m.textContent='Thanks! The team will check it against the maker\'s own colours before adding it.'}
  catch(er){e.disabled=false;e.dataset.sure='';e.textContent=er.message||'Could not send'}})}
window.pdCustomEdit=id=>{const x=CUS.find(y=>y.id===id);if(x)cuOpen(x)};
function cuDlg(){let d=$('cuDlg');if(d)return d;
 const ty=CUS_T.map(t=>`<option value="${t}">${esc(CUS_TL[t])}</option>`).join(''),br=['Homemade',...BRANDS.map(b=>b[0])].map(b=>`<option value="${esc(b)}">`).join('');
 document.body.insertAdjacentHTML('beforeend',`<dialog class="pd pickdlg" id="cuDlg" aria-labelledby="cuT"><button class="cpx pqx" type="button" aria-label="Close" data-cux>×</button><div class="pkh"><h2 id="cuT">Add a custom paint</h2></div>
 <p class="s">For paints that aren't on the site: your own mixes, or a brand the site doesn't list yet. Only you can see them. Take a photo of a painted swatch and tap it to pick the colour, or type the hex code.</p>
 <div class="row csvin"><label class="btn" for="cuFile">Take or pick a photo</label><input type="file" id="cuFile" accept="image/*" capture="environment" hidden><button class="btn sm" type="button" id="cuNoPh" hidden>Remove photo</button></div>
 <div class="cupic" id="cuPic" hidden><canvas id="cuCv"></canvas><i class="cudot" id="cuDot" hidden></i></div>
 <p class="s" id="cuPicT" hidden>Tap the painted swatch to pick its colour. It takes the average of a small patch, so a dry swatch photographed in daylight works best.</p>
 <div class="cuf"><label>Colour <span class="cuhx"><input type="color" id="cuCol" value="#808080" aria-label="Colour picker"><input id="cuHex" class="inp" maxlength="7" placeholder="#4a7a2c" spellcheck="false" autocomplete="off" aria-label="Hex code"></span></label>
 <label>Name <input id="cuName" class="inp" maxlength="60" placeholder="e.g. My skin base mix" autocomplete="off"></label>
 <label>Brand or range <input id="cuBrand" class="inp" maxlength="60" list="cuBrL" placeholder="e.g. Homemade" autocomplete="off"></label><datalist id="cuBrL">${br}</datalist>
 <label>Type <select id="cuType" class="inp">${ty}</select></label>
 <label>Notes <span class="s">(optional)</span><textarea id="cuNotes" class="inp" rows="2" maxlength="1000"></textarea></label></div>
 <div id="cuNear"></div><p class="err" id="cuErr" role="alert"></p>
 <div class="pkft"><button class="btn dan" type="button" id="cuDel" hidden>Delete</button><span style="margin-right:auto"></span><button class="btn" type="button" data-cux>Cancel</button><button class="btn pri" type="button" id="cuOk">Save paint</button></div></dialog>`);
 d=$('cuDlg');d.querySelectorAll('[data-cux]').forEach(b=>b.onclick=()=>d.close());
 const cv=$('cuCv'),hx=$('cuHex'),col=$('cuCol');
 const setHex=(h,from)=>{h=h.toLowerCase();if(from!=='hex')hx.value=h;if(from!=='col')col.value=h;cuNear(h)};
 hx.oninput=()=>{let v=hx.value.trim();if(/^[0-9a-f]{6}$/i.test(v))v='#'+v;if(/^#[0-9a-f]{6}$/i.test(v))setHex(v,'hex');else if(/^#?[0-9a-f]{3}$/i.test(v)){const t=v.replace('#','');setHex('#'+t[0]+t[0]+t[1]+t[1]+t[2]+t[2],'hex')}};
 col.oninput=()=>{setHex(col.value,'col');$('cuDot').hidden=true};
 $('cuFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;$('cuErr').textContent='';
  try{if(!/^image\//.test(f.type))throw new Error('Please choose a photo');await cuDraw(await createImageBitmap(f));CU.file=f;CU.photo=''}catch(er){$('cuErr').textContent=er.message||'That photo could not be opened'}};
 $('cuNoPh').onclick=()=>{CU.file=null;CU.photo='';$('cuPic').hidden=$('cuPicT').hidden=$('cuNoPh').hidden=true};
 // Tap the photo: average a small square (in linear light) around the spot and use it as the colour.
 cv.onclick=e=>{const b=cv.getBoundingClientRect(),x=Math.round((e.clientX-b.left)/b.width*cv.width),y=Math.round((e.clientY-b.top)/b.height*cv.height),r=Math.max(2,Math.round(Math.max(cv.width,cv.height)/120));
  const x0=Math.max(0,x-r),y0=Math.max(0,y-r),w=Math.min(cv.width,x+r+1)-x0,h=Math.min(cv.height,y+r+1)-y0;if(w<1||h<1)return;
  const px=cv.getContext('2d').getImageData(x0,y0,w,h).data,lin=v=>{v/=255;return v>.04045?Math.pow((v+.055)/1.055,2.4):v/12.92},gam=v=>Math.round(255*(v>.0031308?1.055*Math.pow(v,1/2.4)-.055:12.92*v)),c=[0,0,0];
  for(let i=0;i<px.length;i+=4)for(let k=0;k<3;k++)c[k]+=lin(px[i+k]);const n=px.length/4;
  setHex('#'+c.map(v=>Math.max(0,Math.min(255,gam(v/n))).toString(16).padStart(2,'0')).join(''));
  const dt=$('cuDot');dt.hidden=false;dt.style.left=(x/cv.width*100)+'%';dt.style.top=(y/cv.height*100)+'%';dt.style.background=hx.value};
 $('cuOk').onclick=cuSave;
 $('cuDel').onclick=async()=>{const b=$('cuDel');if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Delete for good?';return}
  b.disabled=true;try{await api('/custom/'+encodeURIComponent(CU.x.id),{method:'DELETE'});CUS=CUS.filter(y=>y.id!==CU.x.id);cuDone();d.close()}catch(er){b.disabled=false;$('cuErr').textContent=er.message}};
 return d}
let CU={x:null,file:null,photo:''};
async function cuDraw(bmp){const cv=$('cuCv'),k=Math.min(1,900/Math.max(bmp.width,bmp.height));cv.width=Math.max(1,Math.round(bmp.width*k));cv.height=Math.max(1,Math.round(bmp.height*k));
 cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);$('cuPic').hidden=$('cuPicT').hidden=$('cuNoPh').hidden=false;$('cuDot').hidden=true}
// Closest catalogue paints (ΔE2000), so the painter can see what it's near. Paints they own get a ★.
function cuNear(h){const el=$('cuNear');if(!/^#[0-9a-f]{6}$/i.test(h)){el.innerHTML='';return}const lab=hexLab(h);
 const top=P.slice(0,P0).filter(q=>q.g!=='B').map(q=>({q,d:de00(lab,q.lab)})).sort((a,b)=>a.d-b.d).slice(0,5);
 el.innerHTML='<h3>Closest paints on the site</h3><div class="chips">'+top.map(({q,d})=>`<span class="chip"><i style="background:${q.h}"></i>${OWN&&OWN.has(q.k)?'<b class="own" title="In your collection">★</b> ':''}${esc(q.n)} <em>${esc(BRANDS[BR_OF[q.g]][0].split(' / ')[0])} · ΔE ${d.toFixed(0)}</em></span>`).join('')+'</div><p class="s">Swatches on the site are estimates too, so check a close match in person.</p>'}
async function cuOpen(x){const d=cuDlg();CU={x,file:null,photo:x&&x.photo||''};
 $('cuT').textContent=x?'Edit custom paint':'Add a custom paint';$('cuErr').textContent='';
 $('cuName').value=x?x.name:'';$('cuBrand').value=x?x.brand:'';$('cuType').value=x?x.type:'op';$('cuNotes').value=x?x.notes:'';
 const h=x?x.hex:'';$('cuHex').value=h;$('cuCol').value=h||'#808080';cuNear(h);
 const del=$('cuDel');del.hidden=!x;del.dataset.sure='';del.textContent='Delete';del.disabled=false;$('cuOk').disabled=false;
 $('cuPic').hidden=$('cuPicT').hidden=$('cuNoPh').hidden=true;
 d.showModal();if(!x)$('cuName').focus();
 if(CU.photo){const ph=CU.photo;try{const b=await (await fetch(imgURL(ph),{credentials:'same-origin'})).blob();if(CU.photo===ph&&d.open)await cuDraw(await createImageBitmap(b))}catch(e){}}}
async function cuSave(){const b=$('cuOk'),er=$('cuErr');er.textContent='';
 let h=$('cuHex').value.trim().toLowerCase();if(/^[0-9a-f]{6}$/.test(h))h='#'+h;
 const name=$('cuName').value.trim();
 if(!/^#[0-9a-f]{6}$/.test(h)){er.textContent='Pick the colour from your photo, or type a hex code like #4a7a2c.';return}
 if(!name){er.textContent='Give the paint a name.';$('cuName').focus();return}
 b.disabled=true;b.textContent='Saving…';
 try{let photo=CU.photo;if(CU.file){b.textContent='Uploading photo…';photo=await uploadPhoto(CU.file)}
  const body={name,brand:$('cuBrand').value.trim(),type:$('cuType').value,hex:h,notes:$('cuNotes').value.trim(),photo};
  const r=CU.x?await api('/custom/'+encodeURIComponent(CU.x.id),{method:'PUT',body}):await api('/custom',{method:'POST',body});
  const i=CUS.findIndex(y=>y.id===r.paint.id);if(i>=0)CUS[i]=r.paint;else CUS.push(r.paint);cuDone();$('cuDlg').close();
  const m=$('pmsg');if(m&&!CU.x)m.textContent=`Added ${r.paint.name}. It's on your wheel now.`}
 catch(e){er.textContent=e.message||'Could not save'}finally{b.disabled=false;b.textContent='Save paint'}}
function cuDone(){window.pdSetCustom&&pdSetCustom(CUS);if(location.hash==='#/paints')renderCustom()}
function renderMixes(){const el=$('mixP');if(!el)return;
 const wr=$('mixd')||el;if(!MIXOK){wr.hidden=true;return}wr.hidden=false;
 const ms=P.filter(p=>p.mix&&!p.cus);if($('mixN'))$('mixN').textContent=ms.length?`(${ms.length})`:'';
 el.innerHTML=`<p class="s">${ms.length?'Mixes you saved. They show on the wheel with a dashed outline and work in matches, Ramps and Blends like your other paints. Colours are worked out from the swatch estimates, so they are approximate.':'No mixes yet. Select a paint you don\'t own on the wheel and tap <b>Add to my paints</b> on one of its suggested mixes.'}</p>`+
 ms.map(p=>`<div class="mxr"><span class="mxsw"><i style="background:${p.h}"></i></span><div class="mxt"><b>${esc(p.n)}</b><span class="s">${p.mix.m.map(([q,k])=>k+' part'+(k>1?'s ':' ')+esc(q.n)+' ('+esc(GL[q.g])+')').join(' + ')}</span></div><button type="button" class="mxsv" data-mxdel="${esc(p.mix.id)}">Remove</button></div>`).join('');
 el.querySelectorAll('[data-mxdel]').forEach(e=>e.onclick=async()=>{e.disabled=true;try{await pdDelMix(e.dataset.mxdel)}catch(er){e.disabled=false;e.textContent=er.message}})}
// Plan for a project: pick an Inspiration palette or one of your own / saved tutorials, recipes and palette cards, and each colour
// is sorted into what you own, what you own that's close (ΔE under 6), what you could mix (ΔE2000 under 4.5, mixFor() works in ΔE2000) and what to buy.
let PLRECS=null;
const plKind=q=>{const t=paintType(q);return t==='met'?'met':/wash|ink/.test(t)?'wash':t==='con'?'con':'op'};
function planTargets(v){if(!v)return null;const[s,id]=[v.slice(0,3),v.slice(4)];
 // Army schemes: the guide names a Citadel paint for most steps. Owning it counts, but the paint to buy can be from any brand (alt).
 if(s==='arm'){const a=ARMS&&ARMS.find(z=>z.s===id);if(!a)return null;
  return{title:a.n,link:'/guides/'+a.s,items:a.i.map(([l,h,k,key])=>{const p=key&&BYKEY.get(key)||null;return{label:l,sub:p?p.n+' ('+GL[p.g]+')':'',h:p?p.h:h,lab:p?p.lab:hexLab(h),kind:k==='met'?'met':'op',p,alt:1}})}}
 if(s==='mod'){const x=(typeof MOODS==='undefined'?[]:MOODS).find(z=>z.s===id);if(!x)return null;
  return{title:x.n+' (colour circle)',link:'#/palettes/'+x.s,items:x.c.map(c=>({label:c.r+' '+c.q+'%',sub:c.u,h:c.h,lab:hexLab(c.h),kind:c.m?'met':'op'}))}}
 if(s==='pal'){const x=(typeof PALETTES==='undefined'?[]:PALETTES).find(z=>z.s===id);if(!x)return null;
  return{title:x.n,link:'#/palettes/'+x.s,items:x.c.map(c=>({label:c.r,sub:c.u,h:c.h,lab:hexLab(c.h),kind:c.m?'met':'op'}))}}
 const r=PLRECS&&PLRECS.get(id);if(!r)return null;
 return{title:r.title,link:'#/recipe/'+r.id,items:(r.paints||[]).map(k=>BYKEY.get(k)).filter(p=>p&&!p.mix).map(p=>({label:p.n,sub:GL[p.g]+(p.c?' · '+p.c:''),h:p.h,lab:p.lab,kind:plKind(p),p}))}}
function planRow(t){const mineP=P.filter(q=>!q.mix&&q.g!=='B'&&OWN.has(q.k)&&plKind(q)===t.kind).map(q=>({q,d:d76(q.lab,t.lab)})).sort((a,b)=>a.d-b.d),best=mineP[0]||null;
 if(t.p&&OWN.has(t.p.k))return{t,st:'own'};
 if(best&&best.d<6)return{t,st:'close',best};
 if(t.kind==='op'){const m=canBest(t);if(m&&m.d<4.5)return{t,st:'mix',mix:m,best}}
 let buy=t.alt?null:t.p;if(!buy){const myB=new Set([...OWN].map(k=>BYKEY.get(k)).filter(Boolean).map(p=>BR_OF[p.g])),c=P.filter(q=>!q.mix&&q.g!=='B'&&!OWN.has(q.k)&&plKind(q)===t.kind).map(q=>({q,d:d76(q.lab,t.lab)})).sort((a,b)=>a.d-b.d);
  const a=c[0],m=c.find(x=>myB.has(BR_OF[x.q.g]));buy=(m&&a&&m.d<=a.d+4?m:a||{}).q||null}
 return{t,st:'buy',buy,best}}
function renderPlan(){const box=$('pln');if(!box||!OWN)return;let v='';try{v=localStorage.getItem('pd-plan')||''}catch(e){}
 const m=location.hash.match(/[?&]plan=([^&]+)/);if(m){try{v=decodeURIComponent(m[1])}catch(e){}history.replaceState(history.state,'','#/paints');try{localStorage.setItem('pd-plan',v)}catch(e){}$('plnd').open=true}
 const pals=typeof PALETTES==='undefined'?[]:PALETTES,rs=PLRECS?[...PLRECS.values()]:[],opt=(val,t)=>`<option value="${esc(val)}"${val===v?' selected':''}>${esc(t)}</option>`;
 const kn={tutorial:'Tutorial',recipe:'Recipe',palette:'Palette',challenge:'Challenge',desk:'Showcase'},mine=rs.filter(r=>r.author&&ME&&r.author.id===ME.id),sv=rs.filter(r=>!mine.includes(r));
 const sel=`<label class="plnl">Project <select id="plnS"><option value="">Pick an army, palette, tutorial or recipe…</option>${ARMS&&ARMS.length?`<optgroup label="Army schemes">${ARMS.map(x=>opt('arm:'+x.s,x.n)).join('')}</optgroup>`:''}<optgroup label="Inspiration palettes">${pals.map(x=>opt('pal:'+x.s,x.n)).join('')}</optgroup>${v.startsWith('mod:')&&planTargets(v)?`<optgroup label="Colour circles">${opt(v,planTargets(v).title)}</optgroup>`:''}`+
  (mine.length?`<optgroup label="Yours">${mine.map(r=>opt('rec:'+r.id,(kn[r.kind]||'Recipe')+': '+r.title)).join('')}</optgroup>`:'')+(sv.length?`<optgroup label="Saved">${sv.map(r=>opt('rec:'+r.id,(kn[r.kind]||'Recipe')+': '+r.title)).join('')}</optgroup>`:'')+`</select></label>`;
 const T=planTargets(v);
 if(!T){box.innerHTML=sel+`<p class="s">Pick something you want to paint. Each colour it uses is checked against your collection: what you already own, what you own that's close enough, what you could mix and what you'd need to buy.${PLRECS?'':' Loading your tutorials and recipes…'}</p>`;wirePlan();return}
 const R=T.items.map(planRow),n=s=>R.filter(r=>r.st===s).length,buys=[...new Set(R.filter(r=>r.st==='buy'&&r.buy).map(r=>r.buy.k))];
 const lab={own:['close','You own it'],close:['close','Close enough'],mix:['fair','Mix it'],buy:['loose','Buy']};
 const pc=(p,x)=>`<span class="plnp"><i style="background:${p.h}"></i><b>${esc(p.n)}</b> <em>${esc(GL[p.g])}${x||''}</em></span>`;
 const row=r=>`<div class="plnr"><span class="nsw" style="background:${r.t.h}" title="Target colour"></span><div class="nnm"><b>${esc(r.t.label)}</b><span>${esc(r.t.sub)}</span><div class="plnd">${
  r.st==='own'?'':r.st==='close'?'Use '+pc(r.best.q,' · ΔE '+r.best.d.toFixed(0)):r.st==='mix'?`<span class="sgm">${mixParts(r.mix.m,esc)} (ΔE ${r.mix.d.toFixed(0)})</span>${r.best?`<span class="s">Closest you own: ${esc(r.best.q.n)} (ΔE ${r.best.d.toFixed(0)})</span>`:''}`:
  r.buy?`${t2(r)}<span class="plnb">${pc(r.buy,r.buy.c?' · '+esc(r.buy.c):'')}<button type="button" class="btn sm" data-sa="${esc(r.buy.k)}">Add</button>${wantBtn(r.buy)}</span>`:'<span class="s">No paint of this kind found.</span>'}</div></div><span class="nq ${lab[r.st][0]}">${lab[r.st][1]}</span></div>`;
 const t2=r=>r.best?`<span class="s">Closest you own: ${esc(r.best.q.n)} (ΔE ${r.best.d.toFixed(0)}). </span>`:'';
 box.innerHTML=sel+`<p class="s"><b><a href="${T.link}">${esc(T.title)}</a></b>: ${T.items.length} colour${T.items.length===1?'':'s'}. You own ${n('own')+n('close')}, can mix ${n('mix')} and need ${n('buy')}.</p>
 <div class="plnl2">${R.map(row).join('')}</div>
 <div class="row">${buys.length&&WANTOK?`<button type="button" class="btn pri" id="plnWant">Add the ${buys.length} to buy to my shopping list</button>`:''}<button type="button" class="btn" id="plnWheel">Show on the wheel</button></div>
 <p class="s">Close enough and mixes are within ΔE 6 of the colour. Swatches are estimates, so test mixes and check paints in person.</p>`;
 wirePlan();
 const w=$('plnWant');if(w)w.onclick=()=>{setWant(buys.filter(k=>!WANT.has(k)),true);w.textContent='Added to your shopping list';w.disabled=true};
 $('plnWheel').onclick=()=>{const ks=[...new Set(R.flatMap(r=>r.st==='own'?[r.t.p.k]:r.st==='close'?[r.best.q.k]:r.st==='mix'?r.mix.m.map(x=>x[0].k):r.buy?[r.buy.k]:[]))];showOnWheel(ks,{sel:ks})}}
function wirePlan(){const s=$('plnS');if(s)s.onchange=()=>{try{localStorage.setItem('pd-plan',s.value)}catch(e){}renderPlan()};
 const b=$('pln');if(b&&!b.dataset.w){b.dataset.w=1;b.addEventListener('click',e=>{const a=e.target.closest('[data-sa]');if(!a)return;setOwned([a.dataset.sa],true);if(paintsRedraw)paintsRedraw();renderPlan()})}}
async function loadPlanRecs(){if(PLRECS)return;const m=new Map();
 for(const sc of['mine','saved']){try{(await api('/recipes?scope='+sc)).recipes.forEach(r=>{if(!m.has(r.id))m.set(r.id,r)})}catch(e){}}
 PLRECS=m;renderPlan();renderCan()}
// Army scheme colours (worker/army-guides.js ARMY_SCHEMES, served as /guides/army-schemes.json), fetched once when needed.
let ARMS=null,armGot=null;
function loadArmies(){return armGot||(armGot=fetch('/guides/army-schemes.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(x=>{ARMS=x;return x}).catch(()=>{armGot=null;return[]}))}

/* ---------- What can I paint? ---------- */
// Every army scheme, Inspiration palette, colour circle and your own and saved tutorials, recipes and palette cards, scored
// against your collection with Plan for a project's rules: a colour is covered when you own the named paint, own a paint of
// the same kind within ΔE 6, or (worked out only for the ones shown) can mix it from your paints. Most complete first.
let CANF='',CANALL=false,CANT=0;try{CANF=localStorage.getItem('pd-canf')||''}catch(e){}
const CAN_K={arm:'Army schemes',pal:'Palettes',mod:'Colour circles',rec:'Yours & saved'};
const canLater=()=>{clearTimeout(CANT);if($('colDlg')&&$('colDlg').open)return;CANT=setTimeout(renderCan,700)};
function canScore(){const by={};P.forEach(q=>{if(q.mix||q.g==='B'||!OWN.has(q.k))return;(by[plKind(q)]||(by[plKind(q)]=[])).push(q)});
 const vals=[...(ARMS||[]).map(a=>'arm:'+a.s),...(typeof PALETTES==='undefined'?[]:PALETTES).map(x=>'pal:'+x.s),...(typeof MOODS==='undefined'?[]:MOODS).map(x=>'mod:'+x.s),...(PLRECS?[...PLRECS.keys()].map(id=>'rec:'+id):[])];
 const out=[];vals.forEach(v=>{const T=planTargets(v);if(!T||!T.items.length)return;
  const left=T.items.filter(t=>!((t.p&&OWN.has(t.p.k))||(by[t.kind]||[]).some(q=>d76(q.lab,t.lab)<6)));
  // Mixes (opaque only, as in the plan) are only tried when at most 3 colours are left, so the list stays quick with big collections.
  const mixed=left.length&&left.length<=3?left.filter(t=>{const m=t.kind==='op'&&canBest(t);return m&&m.d<4.5}).length:0,have=T.items.length-left.length+mixed;
  out.push({v,k:v.slice(0,3),T,have,n:T.items.length,miss:T.items.length-have})});
 return out.sort((a,b)=>b.have/b.n-a.have/a.n||b.have-a.have||b.n-a.n||a.T.title.localeCompare(b.T.title))}
// The best mix from your paints for each colour, kept until the collection changes (What can I paint? and Plan share it).
// Each mix takes tens of milliseconds and the panel needs a few hundred, so renderCan first notes which are missing (CANQ),
// works them out in small pieces after the tab has opened, then draws: doing them all at once froze the Paints button.
// They are also kept on this device (pd-canmx) for the same owned paints and swatches, so opening Paints again in a later
// visit doesn't work them all out again: on a phone that took half a minute of busy, laggy page every time.
// The Edit my collection tree, built in pieces and kept between Paints visits (renderPaints).
let TRC=null,TRN=0;
function trMore(all){if(!TRC){TRC=document.createElement('div');TRN=0}const t=performance.now();
 while(TRN<TREE.length&&(all||performance.now()-t<12))TRC.insertAdjacentHTML('beforeend',treeHTML('data-pc','data-pb',null,TRN++));return TRN>=TREE.length}
let CANMX=new Map(),CANHX=new Map(),CANMK='',CANQ=null,CANTOK=0,CANSIG='',CANNEW=0;
function canSig(){let s='',h=2166136261;[...OWN].sort().forEach(k=>{const p=BYKEY.get(k);if(p&&!p.mix)s+=k+p.h});
 for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)+'.'+s.length}
function canLoad(){CANSIG=canSig();CANNEW=0;try{const o=JSON.parse(localStorage.getItem('pd-canmx')||'null');if(!o||o.s!==CANSIG)return;
 o.m.forEach(([h,hx,d,m])=>{const ps=m&&m.map(([k,n])=>[BYKEY.get(k),n]);if(ps&&ps.some(x=>!x[0]))return;ps&&ps.forEach(([q])=>{if(!q.ks)q.ks=KSv(q.h)});
  CANMX.set(h,ps?{m:ps,d}:null);CANHX.set(h,hx)})}catch(e){}}
function canSave(){if(!CANNEW)return;CANNEW=0;try{localStorage.setItem('pd-canmx',JSON.stringify({s:CANSIG,m:[...CANMX].map(([h,x])=>[h,CANHX.get(h),x&&x.d,x&&x.m.map(([q,n])=>[q.k,n])])}))}catch(e){}}
function canBest(t){const k=OWN.size+'|'+[...OWN].slice(-3).join();if(CANMK!==k){CANMK=k;CANMX=new Map();CANHX=new Map();canLoad()}
 const h=t.p?t.p.k:t.h,hx=t.p?t.p.h:t.h;if(CANMX.has(h)&&CANHX.get(h)===hx)return CANMX.get(h);if(CANQ){CANQ.set(h,t);return null}
 const m=mixFor(t.p||{n:t.label,k:'plan|'+t.h,h:t.h,lab:t.lab}).mixes[0]||null;CANMX.set(h,m);CANHX.set(h,hx);CANNEW++;return m}
function renderCan(){const box=$('can'),wr=$('cand');if(!box||!wr)return;clearTimeout(CANT);const tok=++CANTOK;
 if(!OWN||!OWN.size){wr.hidden=true;return}wr.hidden=false;
 const q=CANQ=new Map();let all,html;try{all=canScore();html=canHTML(all)}finally{CANQ=null}
 if(q.size){if(!box.firstChild)box.innerHTML='<p class="s">Working out what you can paint…</p>';
  const l=[...q.values()];let i=0;
  const step=()=>{if(tok!==CANTOK||$('v-paints').hidden)return;const t=performance.now();do canBest(l[i++]);while(i<l.length&&performance.now()-t<12);
   if(i<l.length)setTimeout(step,0);else renderCan()};
  // Only once the panel is on screen (or nearly): opening Paints to edit the collection shouldn't start half a minute of work on a phone.
  const go=()=>{if(tok===CANTOK)setTimeout(step,0)};
  if(window.IntersectionObserver){const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){io.disconnect();go()}},{rootMargin:'300px'});io.observe(wr)}else go();return}
 canSave();const ready=all.filter(x=>!x.miss).length;$('canN').textContent=ready?`(${ready} ready to paint)`:'';box.innerHTML=html;
 if(!box.dataset.w){box.dataset.w=1;box.addEventListener('click',e=>{const f=e.target.closest('[data-canf]'),p=e.target.closest('[data-canp]'),w=e.target.closest('[data-canw]');
  if(f){CANF=f.dataset.canf;CANALL=false;try{localStorage.setItem('pd-canf',CANF)}catch(er){}renderCan()}
  else if(e.target.id==='canMore'){CANALL=true;renderCan()}
  else if(p){try{localStorage.setItem('pd-plan',p.dataset.canp)}catch(er){}const d=$('plnd');d.open=true;renderPlan();d.scrollIntoView({behavior:'smooth',block:'start'})}
  else if(w){setWant(w.dataset.canw.split('\n').filter(k=>!WANT.has(k)),true);w.textContent='Added to your shopping list';w.disabled=true}})}}
function canHTML(all){const ready=all.filter(x=>!x.miss),cnt=k=>ready.filter(x=>x.k===k).length;
 const xs=all.filter(x=>!CANF||x.k===CANF),sh=xs.slice(0,CANALL?60:8);
 const summ=Object.keys(CAN_K).filter(k=>all.some(x=>x.k===k)).map(k=>`${cnt(k)} of ${all.filter(x=>x.k===k).length} ${CAN_K[k].toLowerCase()}`).join(', ');
 const lab={own:'you own it',close:'close enough',mix:'mix it',buy:'to buy'};
 const card=x=>{const R=x.T.items.map(planRow),n=s=>R.filter(r=>r.st===s).length,buys=[...new Set(R.filter(r=>r.st==='buy'&&r.buy).map(r=>r.buy.k))],nb=n('buy');
  const what=nb?`You have ${n('own')+n('close')} of ${R.length}${n('mix')?`, can mix ${n('mix')}`:''} and need ${nb}`:n('mix')?`You have ${n('own')+n('close')} of ${R.length} and can mix the other ${n('mix')}`:`You have all ${R.length} colours`;
  return`<div class="canc"><div class="nnm"><b><a href="${esc(x.T.link)}">${esc(x.T.title)}</a></b><span class="s">${esc(CAN_K[x.k])} · ${what}</span></div><span class="nq ${nb?nb===1?'fair':'loose':'close'}">${nb?nb+' to buy':'Ready'}</span>
  <div class="sgsw">${R.map(r=>`<span class="${r.st==='buy'?'nb':r.st==='mix'?'':'on'}" style="background:${r.t.h}" title="${esc(r.t.label)}: ${lab[r.st]}">${r.st==='own'||r.st==='close'?'✓':r.st==='mix'?'±':''}</span>`).join('')}</div>
  <div class="row"><button type="button" class="btn sm${nb?'':' pri'}" data-canp="${esc(x.v)}">${nb?'Plan it':'Paint it: see the paints'}</button>${buys.length&&WANTOK?`<button type="button" class="btn sm" data-canw="${esc(buys.join('\n'))}">Add the ${buys.length} to my shopping list</button>`:''}</div></div>`};
 return`<p class="s">${ready.length?`Ready to paint with what you own: ${summ}.`:`Nothing is fully covered yet. These are the closest: ${summ} ready.`} A colour counts when you own the paint, own one of the same kind that's close (ΔE under 6), or can mix it. Swatches are estimates, so check paints in person.</p>
 <div class="chips canf" role="group" aria-label="Show">${['',...Object.keys(CAN_K)].filter(k=>!k||all.some(x=>x.k===k)).map(k=>`<button type="button" class="chip${CANF===k?' on':''}" data-canf="${k}" aria-pressed="${CANF===k}">${k?CAN_K[k]:'All'}</button>`).join('')}</div>
 <div>${sh.map(card).join('')}</div>${xs.length>sh.length?`<p><button type="button" class="btn" id="canMore">Show ${Math.min(60,xs.length)-sh.length} more</button></p>`:''}`}

/* ---------- Set up your desk ---------- */
// New painters with an empty collection get a two-step start, once per browser: step 1 (#stDlg in index.html) picks the
// quickest way to add paints (Find my set, Scan, tick ranges, CSV) and opens My collection with that tool (#/paints?start=);
// step 2 (#pst2 at the top of My collection) shows once paints are in, with See them on the wheel and What can I paint?.
// localStorage pd-start: 'go' while in progress, 'done' or 'later' once finished or put off; unset = not shown yet.
const STK='pd-start';
function stGet(){try{return localStorage.getItem(STK)||''}catch(e){return ''}}
function stSet(v){try{localStorage.setItem(STK,v)}catch(e){}}
function startMaybe(){if(!ME||!OWN||OWN.size||stGet())return;const d=$('stDlg');if(!d||d.open)return;
 if(document.querySelector('dialog[open]')){setTimeout(startMaybe,1500);return}
 stSet('go');d.showModal()}
{const d=$('stDlg');if(d){d.addEventListener('click',e=>{const b=e.target.closest('[data-st]');if(!b)return;d.close();location.hash='#/paints?start='+b.dataset.st});
 const later=()=>{stSet('later');d.close()};$('stLater').onclick=later;$('stX').onclick=later;d.addEventListener('cancel',()=>stSet('later'))}}
function stStep2(){const el=$('pst2');if(!el)return;const on=stGet()==='go'&&OWN&&OWN.size>0;el.hidden=!on;if(!on)return;
 el.innerHTML=`<p class="s stn">Step 2 of 2</p><b>Nice: ${OWN.size} paint${OWN.size===1?'':'s'} in your collection.</b> <span class="s">Add more any time. Now see what they can do:</span>
 <div class="row"><button class="btn pri" type="button" id="st2W">See them on the wheel</button><button class="btn" type="button" id="st2C">What can I paint?</button><button class="btn" type="button" id="st2X">Done</button></div>`;
 $('st2W').onclick=()=>{stSet('done');showMine()};
 $('st2C').onclick=()=>{stSet('done');el.hidden=true;renderCan();const d=$('cand');d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'})};
 $('st2X').onclick=()=>{stSet('done');el.hidden=true}}

// Paints sub-tabs, the same strip worker/seo.js puts on /paints and /guides/conversion-chart.
// My collection holds three sides, Paints (#/paints), Models (the backlog, #/backlog) and Gear (#/mygear), switched by a small toggle.
// #/collection opens the side used last (pd-col), so the tab and the Paints nav button go back to where you were.
const PTABS='<nav class="ctabs ptabs" aria-label="Paints"><a href="/paints">All paints</a><a href="#/collection" class="on" aria-current="page">My collection</a><a href="/guides/conversion-chart">Conversion chart</a></nav>';
function colTabs(side){try{localStorage.setItem('pd-col',side)}catch(e){}
 const b=(s,h,l)=>`<a class="btn${s===side?' pri" aria-current="page':''}" href="${h}">${l}</a>`;
 return PTABS+`<div class="colh"><h1>My collection</h1><span class="seg coltg" role="group" aria-label="Show in my collection">${b('paints','#/paints','Paints')}${b('models','#/backlog','Models')}${b('gear','#/mygear','Gear')}</span></div>`}
const colSide=()=>{try{return{models:'#/backlog',gear:'#/mygear'}[localStorage.getItem('pd-col')]||'#/paints'}catch(e){return '#/paints'}};
// Suggested paints for the last collection seen, so going back to the Paints tab doesn't work them out again.
let SUGC=null,SUGT=0;
let OWC=new Set();try{OWC=new Set(JSON.parse(localStorage.getItem('pd-owc')||'[]'))}catch(e){}
function renderPaints(){
 const el=$('v-paints');
 if(!ME){el.innerHTML=colTabs('paints')+signInLink('Your collection is saved to your account.');return}
 // Layout like the wheel page: a summary of the collection up top (editing happens in a pop-up), then the tools, most used first.
 el.innerHTML=colTabs('paints')+`
 <div class="panel psum"><div class="psh"><b id="pcnt"></b> <span class="s" id="pmsg"></span></div><div class="chips pbr" id="pbr"></div>
 <div class="row"><button class="btn pri" id="pEdit" type="button">Edit my collection</button><button class="btn" id="pSet" type="button">Add a paint set</button><button class="btn" id="pWheel" type="button">Show on wheel</button><button class="btn" id="pScan" type="button">Scan paints</button><button class="btn" id="pCus" type="button" hidden>Add custom paint</button><button class="btn" id="pCsv" type="button">Import from CSV</button><button class="btn" id="pRst" type="button">Restore a backup</button></div>
 <p class="s">Your paints get a ★ on the wheel and in matches. Changes save automatically.</p></div>
 <div class="panel pst2" id="pst2" hidden></div>
 <details class="panel" id="ownd" hidden><summary><b>My paints list</b> <span class="s" id="ownN"></span></summary>${DETOK?'<label class="owqt"><input type="checkbox" id="ownQ"> Count pots <span class="s">(how many of each you have)</span></label>':''}<div id="ownL"></div><div class="row"><button class="btn sm" type="button" id="ownCp">Copy list</button><span class="s" id="ownM"></span></div></details>
 <div class="panel ptip" id="ptip" hidden><b>Start by adding the paints you own.</b> <span class="s">Suggestions, plans, matches and What can I paint? then work from them. Pick the quickest way:</span><div class="row"><button class="btn pri" type="button" data-st="set">📦 I have a boxed set</button><button class="btn" type="button" data-st="scan">📷 Scan my pots</button><button class="btn" id="pTip" type="button" data-st="tick">✅ Tick brands and ranges</button><button class="btn" type="button" data-st="csv">📄 Import a list</button></div></div>
 <details class="panel" id="sugd"><summary><b>Suggested paints</b> <span class="s" id="sugN"></span></summary><div id="sug"><p class="s">Working out the gaps in your collection…</p></div></details>
 <details class="panel" id="cand" hidden><summary><b>What can I paint?</b> <span class="s" id="canN"></span></summary><div id="can"></div></details>
 <details class="panel" id="plnd"><summary><b>Plan for a project</b> <span class="s">What you have, can mix or need to buy</span></summary><div id="pln"></div></details>
 <details class="panel" id="shopd" hidden><summary><b>Shopping list</b> <span class="s" id="shopN"></span></summary><div id="shopP"></div><div class="wlsh" hidden></div></details>
 <details class="panel" id="cusd" hidden><summary><b>My custom paints</b> <span class="s" id="cusN"></span></summary><div id="cusP"></div></details>
 <details class="panel" id="mixd" hidden><summary><b>My mixes</b> <span class="s" id="mixN"></span></summary><div id="mixP"></div></details>
 <dialog class="pd pickdlg" id="colDlg" aria-labelledby="colT"><div class="pkh"><h2 id="colT">My collection</h2><span class="s" id="pcnt2"></span></div>
 <details class="fset" id="fsd"><summary><b>Find my set</b> <span class="s">Add every paint in a boxed set you own</span></summary>
 <input id="fsq" type="search" placeholder="Set name, code or brand (e.g. Starter, WP8066, Vallejo)" aria-label="Search paint sets"><div id="fsl" aria-live="polite"></div></details>
 <div class="bar"><input id="pq" type="search" placeholder="Search paints (name or code)"><label style="align-self:center"><input type="checkbox" id="pOwned"> Only paints I own</label></div>
 <div id="ptree"></div><div class="row pkf"><button class="btn pri" type="button" id="colOk">Done</button></div></dialog>
 <dialog class="pd pickdlg" id="csvDlg" aria-labelledby="csvT"><button class="cpx pqx" type="button" aria-label="Close" onclick="this.closest('dialog').close()">×</button><div class="pkh"><h2 id="csvT">Import paints from a CSV</h2></div>
 <p class="s">Columns: <b>Brand</b>, <b>Paint Name</b>, and if you have them <b>SKU</b>, <b>Range</b>, <b>Count</b> and <b>Color</b> (saved as your note; the wheel keeps its own swatch). You check each match before anything is added, and paints you already own are skipped.</p>
 <div class="row csvin"><label class="btn pri" for="csvFile">Choose CSV file</label><input type="file" id="csvFile" accept=".csv,.txt,.tsv,text/csv,text/plain" hidden><button class="btn" type="button" id="csvTpl">Download template</button><button class="btn" type="button" id="csvExp">Download my paints</button></div>
 <details class="csvpaste"><summary class="s">Or paste the rows</summary><textarea id="csvTxt" rows="5" placeholder="Brand,Paint Name,SKU&#10;Vallejo,Dead White,72.001"></textarea><div class="row"><button class="btn sm" type="button" id="csvGo">Check these rows</button></div></details>
 <div id="csvOut"></div><div class="pkft"><span class="s" id="csvSum" style="margin-right:auto"></span><button class="btn" type="button" onclick="this.closest('dialog').close()">Cancel</button><button class="btn pri" type="button" id="csvAdd" hidden>Add paints</button></div></dialog>
 <dialog class="pd pickdlg" id="scDlg" aria-labelledby="scT"><button class="cpx pqx" type="button" aria-label="Close" onclick="this.closest('dialog').close()">×</button><div class="pkh"><h2 id="scT">Scan paints</h2></div>
 <p class="s">Point your camera at a pot and hold it still: the label is read on its own, one pot at a time (or tap <b>Read label</b>, or pick a photo). Barcodes are read on their own for Vallejo, Army Painter, Citadel, Pro Acryl, Two Thin Coats and Turbo Dork. Everything is read on your device, and you check each paint before it's added.</p>
 <div class="scv" id="scCam" hidden><video id="scV" playsinline muted autoplay></video><i class="scbox" aria-hidden="true"></i></div>
 <div class="row csvin"><button class="btn pri" type="button" id="scRead" disabled>Read label</button><label class="btn" for="scFile">Take or pick a photo</label><input type="file" id="scFile" accept="image/*" capture="environment" hidden></div>
 <p class="s" id="scSt" role="status" aria-live="polite"></p>
 <div id="scOut"></div><div class="pkft"><span class="s" id="scSum" style="margin-right:auto"></span><button class="btn" type="button" onclick="this.closest('dialog').close()">Cancel</button><button class="btn pri" type="button" id="scAdd" disabled>Add paints</button></div></dialog>
 <dialog class="pd" id="rstDlg" aria-labelledby="rstT"><button class="cpx pqx" type="button" aria-label="Close" onclick="this.closest('dialog').close()">×</button><h2 id="rstT" style="padding-right:40px">Restore a backup</h2>
 <p class="s">Each day you change your collection, a copy of how it looked before that day's first change is kept for 14 days. Restoring puts that list back and takes off paints added since.</p><div id="rstL"></div></dialog>`;
 // Fold-away sections remember whether they were left open (Suggested paints and Plan keep their own keys).
 [['shopd','pd-shopd'],['mixd','pd-mixd'],['cusd','pd-cusd']].forEach(([id,k])=>{const d=$(id);try{d.open=localStorage.getItem(k)!=='0'}catch(e){d.open=true}d.addEventListener('toggle',()=>{try{localStorage.setItem(k,d.open?'1':'0')}catch(e){}})});
 const colOpen=bi=>{const d=$('colDlg');trBuild();d.showModal();if(bi!=null){const b=$('ptree').querySelector(`[data-pb="${bi}"]`),br=b&&b.closest('details.br');if(br){br.open=true;br.scrollIntoView({block:'start'})}}else $('pq').focus()};
 $('pEdit').onclick=()=>colOpen();
 // Find my set: search every boxed set the site knows (SG_SETS in app.js) and add all its paints in one go.
 // Uses the same bulk-add confirm (BULK or more new paints) and Undo bar as ticking a whole range.
 const fsAl=s=>Object.keys(CSV_BR).filter(k=>BRANDS[CSV_BR[k]]&&BRANDS[CSV_BR[k]][0]===s.b).join(' ');
 const fsHay=s=>s.hay||(s.hay=sq([s.n,s.c||'',s.b,[...new Set([...s.g].map(g=>GL[g]).filter(Boolean))].join(' '),fsAl(s)].join(' ')));
 const fsDraw=()=>{const box=$('fsl');if(!box)return;const w=sq($('fsq').value.trim()).split(/\s+/).filter(Boolean);
  if(!w.length){box.innerHTML=`<p class="s">Search ${SG_SETS.length} boxed sets by name, code or brand. Paints you already own are left as they are.</p>`;return}
  const hits=SG_SETS.filter(s=>{const h=fsHay(s);return w.every(x=>h.includes(x))}).map(s=>{const ps=sgSetPaints(s);return{s,ps,nw:ps.filter(p=>!OWN.has(p.k))}}).filter(o=>o.ps.length);
  if(!hits.length){box.innerHTML='<p class="s">No set matches that yet. Try fewer words, or tick the paints one by one below.</p>';return}
  const MAX=20;
  box.innerHTML=hits.slice(0,MAX).map(o=>`<div class="sgset" data-fs="${SG_SETS.indexOf(o.s)}"><div class="nnm"><b>${esc(o.s.n)}</b><span>${esc(o.s.b.split(' / ')[0])}${o.s.c?' · '+esc(o.s.c):''} · ${o.ps.length} paints${o.s.x?', '+esc(o.s.x):''}</span></div>
   <div class="sgsw">${o.ps.map(p=>`<span class="${OWN.has(p.k)?'on':''}" style="background:${p.h}" title="${esc(p.n)}${OWN.has(p.k)?' (yours)':''}">${OWN.has(p.k)?'✓':''}</span>`).join('')}</div>
   <p class="s">${o.s.un&&o.s.un.length?`Also in the box, not on the site yet: ${esc(o.s.un.join(', '))}. `:''}${o.nw.length?(o.nw.length<o.ps.length?`You own ${o.ps.length-o.nw.length} already, so ${o.nw.length} would be added.`:`All ${o.ps.length} would be added.`):'You have every paint in this set.'}</p>
   <div class="row"><button type="button" class="btn sm${o.nw.length?' pri':''}" data-fsa${o.nw.length?'':' disabled'}>${o.nw.length?`I have this set: add ${o.nw.length} paint${o.nw.length===1?'':'s'}`:'All in your collection ✓'}</button>${window.pdAmz?pdAmz.a(pdAmz.set(o.s),'🛒 Buy on Amazon','btn sm'):''}</div></div>`).join('')
   +(hits.length>MAX?`<p class="s">${hits.length-MAX} more sets match. Add another word to narrow it down.</p>`:'')};
 $('fsq').addEventListener('input',fsDraw);$('fsd').addEventListener('toggle',()=>{if($('fsd').open){fsDraw();$('fsq').focus()}});
 $('fsl').addEventListener('click',e=>{const b=e.target.closest('[data-fsa]');if(!b||b.disabled)return;const s=SG_SETS[+b.closest('[data-fs]').dataset.fs],ks=sgSetPaints(s).filter(p=>!OWN.has(p.k)).map(p=>p.k);if(!ks.length)return;
  if(ks.length>=BULK){askBulk(ks,s.n,true);return}setOwned(ks,true);undoBar(ks,true);if(paintsRedraw)paintsRedraw()});
 $('pSet').onclick=()=>{colOpen();$('fsd').open=true;fsDraw();$('fsq').focus()};$('pRst').onclick=rstOpen;
 $('pCsv').onclick=csvOpen;$('pCus').onclick=()=>cuOpen(null);$('pScan').onclick=scanStart;$('csvTpl').onclick=csvTemplate;$('csvExp').onclick=csvMine;
 $('csvFile').onchange=e=>{const f=e.target.files[0];if(!f)return;const rd=new FileReader();rd.onload=()=>csvShow(String(rd.result));rd.onerror=()=>{$('csvOut').innerHTML='<p class="s">That file could not be read.</p>'};rd.readAsText(f)};
 $('csvGo').onclick=()=>csvShow($('csvTxt').value);$('csvOut').addEventListener('change',csvSum);
 $('csvAdd').onclick=()=>{const pk=csvPicked(),ks=[...pk.keys()];if(!ks.length)return;$('csvDlg').close();
  // Count, SKU and colour from the file are kept with each paint (the colour is your note; the wheel keeps its own swatch).
  const det=()=>{const d={};pk.forEach((r,k)=>{if(r.q>1||r.c||r.h)d[k]={q:r.q,s:r.c,c:r.h}});setDet(d);if(paintsRedraw)paintsRedraw()};
  if(ks.length>=BULK){askBulk(ks,'from your CSV',true,det);return}setOwned(ks,true);det();undoBar(ks,true);if(paintsRedraw)paintsRedraw()};$('colOk').onclick=()=>$('colDlg').close();
 // Set up your desk: each way to add paints, from the start pop-up (#/paints?start=<how>) or the empty-collection panel.
 const stWays={set:()=>$('pSet').click(),scan:scanStart,tick:()=>colOpen(),csv:csvOpen};
 $('ptip').addEventListener('click',e=>{const b=e.target.closest('[data-st]');if(b&&stWays[b.dataset.st]){if(stGet()!=='done')stSet('go');stWays[b.dataset.st]()}});
 {const sm=location.hash.match(/[?&]start=(\w+)/);if(sm){history.replaceState(history.state,'','#/paints');if(stWays[sm[1]])setTimeout(stWays[sm[1]],0)}}
 $('pbr').addEventListener('click',e=>{const c=e.target.closest('[data-bi]');if(c)colOpen(+c.dataset.bi)});
 renderShop();renderCustom();renderMixes();renderPlan();loadPlanRecs();loadArmies().then(()=>{renderPlan();renderCan()});renderCan();stStep2();{const d=$('cand');try{d.open=localStorage.getItem('pd-cand')!=='0'}catch(e){d.open=true}d.addEventListener('toggle',()=>{try{localStorage.setItem('pd-cand',d.open?'1':'0')}catch(e){}})}{const d=$('plnd');if(!d.open)try{d.open=localStorage.getItem('pd-plnd')==='1'}catch(e){}d.addEventListener('toggle',()=>{try{localStorage.setItem('pd-plnd',d.open?'1':'0')}catch(e){}})}const tr=$('ptree');
 // The collection tree (every paint in the database, tens of thousands of elements) is only built the first time the pop-up
 // opens: building it with the page made the Paints tab slow to open on phones.
 // It is built one brand at a time while the page is idle and kept for later Paints visits (TRC), so the first Edit my
 // collection tap doesn't freeze a phone for most of a second. It sits inside #ptree, which carries this visit's listeners.
 let trOk=false;const trBuild=()=>{if(trOk)return;trOk=true;trMore(true);if(TRC.parentNode!==tr){TRC.querySelectorAll('details[open]').forEach(d=>d.open=false);tr.appendChild(TRC)}counts();filt()};
 {const idle=()=>{if(trOk||$('v-paints').hidden||$('ptree')!==tr)return;if(!trMore())(window.requestIdleCallback||setTimeout)(idle)};setTimeout(idle,1500)}
 const q=()=>sq($('pq').value.trim()),only=()=>$('pOwned').checked,vis=p=>(!q()||sq(p.n+' '+p.c).includes(q()))&&(!only()||OWN.has(p.k));
 const counts=()=>{if(trOk){tr.querySelectorAll('input[data-i]').forEach(e=>e.checked=OWN.has(P[+e.dataset.i].k));
  TREE.forEach(([bn,ss],bi)=>{let bo=0;ss.forEach(x=>bo+=x.ps.filter(i=>OWN.has(P[i].k)).length);tr.querySelector(`[data-pb="${bi}"]`).textContent=bo?'('+bo+' owned)':''});
  Object.entries(SETS).forEach(([id,x])=>{const o=x.ps.filter(i=>OWN.has(P[i].k)).length,n=x.ps.length;const cb=tr.querySelector(`input[data-r="${id}"]`);if(!cb)return;cb.checked=o===n&&o>0;cb.indeterminate=o>0&&o<n;tr.querySelector(`[data-pc="${id}"]`).textContent=o+'/'+n})}
  $('pcnt').textContent=OWN.size?`You own ${OWN.size} paint${OWN.size===1?'':'s'}`:'Your collection is empty';$('pcnt2').textContent=OWN.size+' owned';
  const by={};[...OWN].forEach(k=>{const p=BYKEY.get(k);if(p&&!p.mix)by[BR_OF[p.g]]=(by[BR_OF[p.g]]||0)+1});
  const bs=Object.entries(by).sort((a,b)=>b[1]-a[1]);$('pcnt').textContent+=bs.length?` from ${bs.length} brand${bs.length===1?'':'s'}`:'';
  $('pbr').innerHTML=bs.map(([i,n])=>`<button type="button" class="chip" data-bi="${i}" title="Edit your ${esc(BRANDS[i][0])} paints">${esc(BRANDS[i][0].split(' / ')[0])} <span class="s">${n}</span></button>`).join('');
  $('ptip').hidden=OWN.size>0;ownList();stStep2();canLater()};
 // My paints list: every owned paint by name, grouped by brand and range. Tap one for its quick look.
 // Count pots (pd-qty on this device): each paint gets − n + buttons for how many pots you have.
 const qOn=()=>DETOK&&!!$('ownQ')?.checked;
 const ownList=()=>{const d=$('ownd'),box=$('ownL');if(!d)return;d.hidden=!OWN.size;let pots=0;if(qOn())OWN.forEach(k=>{if(BYKEY.has(k))pots+=qtyOf(k)});
  $('ownN').textContent=OWN.size?'('+OWN.size+(qOn()?', '+pots+' pot'+(pots===1?'':'s'):'')+')':'';if(!d.open){box.innerHTML='';return}
  const by=new Map();P.forEach(p=>{if(p.mix||!OWN.has(p.k))return;const b=BR_OF[p.g];if(!by.has(b))by.set(b,new Map());const g=by.get(b);if(!g.has(p.g))g.set(p.g,[]);g.get(p.g).push(p)});
  box.innerHTML=[...by.keys()].sort((a,b)=>a-b).map(b=>{const gs=by.get(b),n=[...gs.values()].reduce((a,l)=>a+l.length,0);
   return`<details class="owg" data-ob="${esc(BRANDS[b][0])}"${OWC.has(BRANDS[b][0])?'':' open'}><summary class="owb"><h3>${esc(BRANDS[b][0])}</h3> <span class="s">${n} paint${n===1?'':'s'}</span></summary>`+[...gs].map(([g,ps])=>`<div class="owr"><div class="owl">${esc(GL[g])} <span class="owc">${ps.length}</span></div><div class="chips">${ps.sort((x,y)=>x.n.localeCompare(y.n)).map(p=>{const ch=`<button type="button" class="chip${WANT.has(p.k)?' rs':''}" data-ok="${esc(p.k)}" title="More about ${esc(p.n)}${WANT.has(p.k)?' (on your shopping list to restock)':''}"><i style="background:${p.h}"></i>${esc(p.n)}${p.c?` <span class="s">${esc(p.c)}</span>`:''}</button>`,q=qtyOf(p.k);
    return qOn()?`<span class="owq">${ch}<span class="qst"><button type="button" data-qd="${esc(p.k)}" aria-label="One less pot of ${esc(p.n)}"${q<=1?' disabled':''}>−</button><b aria-label="${q} pots">${q}</b><button type="button" data-qu="${esc(p.k)}" aria-label="One more pot of ${esc(p.n)}">+</button></span></span>`:ch}).join('')}</div></div>`).join('')+'</details>'}).join('')};
 // Brands in the list fold away; the ones you closed stay closed (by brand name, saved in this browser).
 $('ownL').addEventListener('toggle',e=>{const g=e.target;if(!g.matches||!g.matches('details.owg'))return;const b=g.dataset.ob;if(g.open)OWC.delete(b);else OWC.add(b);try{localStorage.setItem('pd-owc',JSON.stringify([...OWC]))}catch(x){}},true);
 {const d=$('ownd');try{const v=localStorage.getItem('pd-ownd');d.open=v==null?OWN.size<=40:v==='1'}catch(e){d.open=OWN.size<=40}
  d.addEventListener('toggle',()=>{try{localStorage.setItem('pd-ownd',d.open?'1':'0')}catch(e){}ownList()});
  {const qb=$('ownQ');if(qb){try{qb.checked=localStorage.getItem('pd-qty')==='1'}catch(e){}qb.onchange=()=>{try{localStorage.setItem('pd-qty',qb.checked?'1':'0')}catch(e){}ownList()}}}
  $('ownL').addEventListener('click',e=>{const u=e.target.closest('[data-qu],[data-qd]');if(u){const k=u.dataset.qu||u.dataset.qd;setDet({[k]:{q:qtyOf(k)+(u.dataset.qu?1:-1)}});$('pmsg').textContent='Saving…';ownList();return}
   const c=e.target.closest('[data-ok]');const p=c&&BYKEY.get(c.dataset.ok);if(p)paintLook(p)});
  $('ownCp').onclick=async()=>{const by={};P.filter(p=>!p.mix&&OWN.has(p.k)).forEach(p=>{const b=BRANDS[BR_OF[p.g]][0];(by[b]=by[b]||[]).push(p)});
   const t='My Painters Desk paints\n'+Object.entries(by).map(([b,ps])=>'\n'+b+'\n'+ps.map(p=>'- '+(qOn()&&qtyOf(p.k)>1?qtyOf(p.k)+'× ':'')+p.n.trim()+' ('+GL[p.g]+(p.c?', '+p.c:'')+')').join('\n')).join('\n')+'\n';
   try{await navigator.clipboard.writeText(t);$('ownM').textContent='Copied.'}catch(e){$('ownM').textContent='Copying isn\'t allowed here.'}}}
 const filt=()=>{const f=!!q()||only();tr.querySelectorAll('label.pi').forEach(l=>l.hidden=!vis(P[+l.dataset.i]));
  tr.querySelectorAll('.sub').forEach(d=>d.hidden=f&&!d.querySelector('label.pi:not([hidden])'));
  tr.querySelectorAll('details.rg').forEach(d=>{const v=!!d.querySelector('label.pi:not([hidden])');d.hidden=f&&!v;if(f)d.open=v});
  tr.querySelectorAll('details.br').forEach(d=>{d.hidden=f&&!d.querySelector('details.rg:not([hidden])');if(f)d.open=true})};
 tr.addEventListener('change',e=>{const t=e.target;
  if(t.dataset.r){const ks=SETS[t.dataset.r].ps.map(i=>P[i]).filter(p=>!q()||(p.n+' '+p.c).toLowerCase().includes(q())).map(p=>p.k);
   // Ticking or unticking a whole range asks first when it would change BULK or more paints; Cancel leaves the collection as it was.
   const on=t.checked,ch=ks.filter(k=>OWN.has(k)!==on);
   if(ch.length>=BULK){counts();askBulk(ch,SETS[t.dataset.r].w||SETS[t.dataset.r].l,on);return}
   if(ch.length){setOwned(ch,on);undoBar(ch,on)}}
  else if(t.dataset.i!==undefined){const k=P[+t.dataset.i].k;setOwned([k],t.checked);if(!t.checked)undoBar([k])}
  $('pmsg').textContent='Saving…';counts()});
 paintsRedraw=()=>{if(!$('ptree'))return;$('pmsg').textContent='Saving…';counts();filt();fsDraw();sugLater()};
 // Suggested paints: worked out in app.js (suggestPaints), redrawn shortly after the collection changes.
 {const d=$('sugd');try{d.open=localStorage.getItem('pd-sug')!=='0'}catch(e){d.open=true}d.ontoggle=()=>{try{localStorage.setItem('pd-sug',d.open?'1':'0')}catch(e){}}}
 // Panel settings (how many, which brand) and paints marked Not interested stay on this device.
 const sgGet=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}},sgSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
 const sugGo=()=>{const box=$('sug');if(!box)return;const so=sgGet('pd-sugo',{n:10,b:''}),hide=new Set(sgGet('pd-sugx',[])),bi=so.b===''||so.b==null||!BRANDS[+so.b]?null:+so.b;
  const sk=JSON.stringify([+so.n||10,bi,[...hide].sort(),[...OWN].sort()]);
  // Not worked out for this collection yet: do it in small pieces so the page keeps scrolling and tapping meanwhile, then draw.
  if(!SUGC||SUGC.k!==sk){const tok=++SUGT,r=suggestPaints(OWN,{n:+so.n||10,brand:bi,hide,noMix:true});
   if(!r){SUGC={k:sk,r};sugGo();return}
   const l=[...r.mine,...r.other];let i=0;
   const step=()=>{if(tok!==SUGT)return;const t=performance.now();while(i<l.length&&performance.now()-t<12)sgMixOne(l[i++]);
    if(i<l.length){setTimeout(step,0);return}r.mine=sgMixSort(r.mine);r.other=sgMixSort(r.other);
    // Then the paint sets, a few at a time, kept with the suggestions so redraws don't score them again.
    const z=sgSetsScorer(OWN,r,bi),done=[];let j=0;
    const sets=()=>{if(tok!==SUGT)return;const t=performance.now();while(z&&j<z.list.length&&performance.now()-t<12)done.push(z.one(z.list[j++]));
     if(z&&j<z.list.length){setTimeout(sets,0);return}SUGC={k:sk,r,sets:z?z.done(done):[]};sugGo()};
    sets()};
   setTimeout(step,0);return}
  const r=sugLast=SUGC.r;
  if(!r){box.innerHTML='<p class="s">Tick the paints you own below and suggestions for filling the gaps in your collection show up here.</p>';$('sugN').textContent='';return}
  const fl=f=>`<span class="sgt">${esc(f.g)}: ${esc(f.r.join(', ').toLowerCase())}</span>`;
  const ess=r.ess.filter(x=>!x.have.length&&x.p).map(x=>({p:x.p,alt:x.alt,fills:[{g:'Essential',r:[x.name]}],ess:1}));
  sugRows=[...r.mine,...r.other,...ess];
  const mixL=o=>o.mix?`<div class="sgm">Or mix it from your paints (ΔE ${o.mix.d.toFixed(0)}): ${mixParts(o.mix.m,esc)}${MIXOK?` <button type="button" class="lnk" data-smx>Save as my mix</button>`:''}</div>`:'';
  const row=sugRow=o=>`<div class="sgr${o.mix?' sgmx':''}" data-ri="${sugRows.indexOf(o)}"><span class="nsw" data-pq style="background:${o.p.h}"></span><div class="nnm"><button type="button" class="lnk sgnm" data-pq title="More about ${esc(o.p.n)}"><b>${esc(o.p.n)}</b></button><span>${esc(GL[o.p.g])}${o.p.c?' · '+esc(o.p.c):''}</span><div class="sgf">${(o.fills.length>5?o.fills.slice(0,4):o.fills).map(fl).join('')}${o.fills.length>5?`<button type="button" class="lnk sgt sgmore" data-pq>+${o.fills.length-4} more</button>`:''}</div>${mixL(o)}${o.alt.length?`<div class="sgo">Or: ${o.alt.map((a,j)=>`<button type="button" class="lnk" data-sw="${j}" title="Show ${esc(a.n)} here instead"><i style="background:${a.h}"></i>${esc(a.n)} <em>${esc(GL[a.g])}</em></button>`).join(' ')}</div>`:''}</div><div class="sga"><button class="btn" type="button" data-sa="${esc(o.p.k)}" aria-label="Add ${esc(o.p.n)} to my collection">Add</button>${wantBtn(o.p)}<button type="button" class="lnk sgx" data-sx title="Not interested: hide ${esc(o.p.n)}" aria-label="Not interested in ${esc(o.p.n)}">Not interested</button></div></div>`;
  // Paint sets: each card says what the set would fill, how many of its paints you already own, and shows every paint (yours ticked).
  const sets=sugSets=SUGC.sets||(SUGC.sets=suggestSets(OWN,r,bi)),cnt=(n,w)=>n+' '+w+(n===1?'':'s');
  const setRow=(o,i)=>{const f=[o.cells.length?`<span class="sgt">${cnt(o.cells.length,'colour gap')}: ${esc(o.cells.slice(0,6).join(', '))}${o.cells.length>6?' and more':''}</span>`:'',o.ramp?`<span class="sgt">${cnt(o.ramp,'ramp step')}</span>`:'',o.es.length?`<span class="sgt">Essential: ${esc(o.es.join(', ').toLowerCase())}</span>`:''].join('');
   return`<div class="sgset" data-si="${sets.indexOf(o)}"><div class="nnm"><b>${esc(o.s.n)}</b><span>${esc(o.s.b.split(' / ')[0])}${o.s.c?' · '+esc(o.s.c):''} · ${o.ps.length} paints${o.s.x?', '+esc(o.s.x):''}</span></div>
   <div class="sgf">${f}</div><div class="sgsw">${o.ps.map(p=>`<button type="button" class="${OWN.has(p.k)?'on':''}" data-spq="${esc(p.k)}" style="background:${p.h}" title="${esc(p.n)}${OWN.has(p.k)?' (yours)':''}">${OWN.has(p.k)?'✓':''}</button>`).join('')}</div>
   <p class="s">${o.s.un&&o.s.un.length?`Also in the box, not on the site yet: ${esc(o.s.un.join(', '))}. `:''}${o.have?`You already own ${o.have} of the ${o.ps.length}, so ${o.nw.length} would be new.`:`All ${o.ps.length} would be new to you.`} ${o.s.src?`<a href="${esc(o.s.src)}" target="_blank" rel="noopener">Where this list comes from</a>`:'List taken from the box.'}</p>
   <div class="row">${WANTOK?`<button type="button" class="btn sm" data-swant>${o.nw.every(p=>WANT.has(p.k))?'On your shopping list':`Add the ${o.nw.length} new to my shopping list`}</button>`:''}<button type="button" class="btn sm" data-shave>I have this set</button>${window.pdAmz?pdAmz.a(pdAmz.set(o.s),'🛒 Buy on Amazon','btn sm'):''}</div></div>`};
  const gq={good:['close','Good'],fair:['fair','Fair'],weak:['loose','Weak']};
  const tq=x=>`<div class="sgq" role="button" tabindex="0" data-rq="${r.ramps.indexOf(x)}" title="Details and suggestions"><span class="sgn"><b>${esc(x.tech.name)}</b> ${esc(x.n)}</span><span class="sgs">${x.R.map(st=>`<i style="background:${st.p?st.p.h:'transparent'}" title="${esc(st.r)}: ${st.p?esc(st.p.n)+' (ΔE '+st.d.toFixed(0)+')':'nothing close'}">${st.d>=12?`<u style="background:${labHex(st.t)}"></u>`:''}</i>`).join('')}</span><span class="nq ${gq[x.grade][0]}">${gq[x.grade][1]}</span></div>`;
  // Ramps grouped: the fixed metal/glow/gem/skin ramps, then one group per technique run on your own paints.
  const grp=[['Metals, glows, gems and skin',r.ramps.filter(x=>!x.own)],...['zen','edge','glaze','dry','under'].map(q=>[TQ[q].full||TQ[q].name,r.ramps.filter(x=>x.own&&x.q===q)])].filter(g=>g[1].length);
  const tg=([t,l],i)=>{const g=l.filter(x=>x.grade==='good').length;return`<details class="sgtd"${i?'':' open'}><summary><b>${esc(t)}</b> <span class="s">${g} of ${l.length} good</span></summary><div class="sgqs">${l.map(tq).join('')}</div></details>`};
  const cl=c=>{const x=r.cells[c];if(!x||!x.ok)return'<i class="sgc none"></i>';return x.best?`<i class="sgc" role="button" tabindex="0" data-cell="${c}" style="background:${x.best.h}" title="${esc(x.name)}: ${x.own.length} owned, e.g. ${esc(x.best.n)}"></i>`:`<i class="sgc gap" role="button" tabindex="0" data-cell="${c}" style="--t:${labHex(x.t)}" title="${esc(x.name)}: nothing in your collection"></i>`};
  const cs=Object.values(r.cells).filter(c=>c.ok),cov=cs.filter(c=>c.own.length).length,good=r.ramps.filter(x=>x.grade==='good').length,n=sugRows.length,eh=r.ess.filter(x=>x.have.length).length;
  const opt=(v,t,c)=>`<option value="${v}"${String(c)===String(v)?' selected':''}>${esc(t)}</option>`;
  $('sugN').textContent=n?`(${n} idea${n===1?'':'s'})`:'';
  box.innerHTML=`<div class="sgbar"><label>Show <select id="sgNn">${[5,10,20,30].map(v=>opt(v,v,+so.n||10)).join('')}</select></label><label>From <select id="sgBr">${opt('','My brands first',bi==null?'':bi)}${BRANDS.map((b,i)=>opt(i,b[0],bi==null?'':bi)).join('')}</select></label></div>
  <p class="s">Paints that would fill gaps in your collection, ${r.one?'from '+esc(r.brands[0])+' only':'from '+esc(r.brands.join(' and '))+' first'}. Each one lists the ramps (as built in Ramps mode on the wheel) and the colour areas it helps with. Ones you could mix from your own paints instead are at the end of each list.</p>
  ${r.mine.length?`<div class="sgl">${r.mine.map(row).join('')}</div>`:`<p class="s">Nothing more from ${esc(r.brands.join(' or '))} would close a gap.</p>`}
  ${r.other.length?`<h3>From other brands</h3><p class="s">For gaps your brands don't cover.</p><div class="sgl">${r.other.map(row).join('')}</div>`:''}
  ${sets.length?`<h3>Paint sets that fill your gaps</h3><p class="s">Boxed sets ranked by how many gaps the paints you don't have yet would fill.${r.one?'':' Pick a brand under From to see only its sets.'}</p><div class="sgl">${sets.slice(0,3).map(setRow).join('')}</div>${sets.length>3?`<details class="sgsx"><summary>${sets.length-3} more set${sets.length===4?'':'s'}</summary><div class="sgl">${sets.slice(3).map(setRow).join('')}</div></details>`:''}`:''}
  <h3>Essentials</h3><p class="s">Basics the colour check can't see. You have ${eh} of ${r.ess.length}.</p>
  <div class="sge">${r.ess.map(x=>x.have.length?`<span class="sgk"><i style="background:${x.have[0].h}"></i><b>✓ ${esc(x.name)}</b> ${esc(x.have[0].n)}${x.have.length>1?` +${x.have.length-1}`:''}</span>`:x.by?`<span class="sgk sgk0"><i style="background:${x.by.h}"></i><b>${esc(x.name)}</b> ${esc(x.by.n)} (suggested above)</span>`:'').join('')}</div>
  ${ess.length?`<div class="sgl">${ess.map(row).join('')}</div>`:''}
  ${hide.size?`<p class="s">${hide.size} paint${hide.size===1?'':'s'} hidden as Not interested. <button type="button" class="lnk" data-sxr>Show them again</button></p>`:''}
  <h3>Techniques your paints can build</h3><p class="s">${good} of ${r.ramps.length} ramps are a good fit. Each square is one step from your paints; a dashed dot marks a step with nothing close (ΔE 12+), shown in the colour it needs. The technique groups are checked on your most saturated mid or dark paint of each hue.</p>
  ${grp.map(tg).join('')}
  <h3>Colour coverage</h3><p class="s">You have paints in ${cov} of ${cs.length} colour areas. Columns go round the wheel from red to pink; rows are light, mid and dark, then greys from black to white. Striped squares are areas with nothing in your collection.</p>
  <div class="sgg">${[2,1,0].map(b=>SG_HUE.map((_,h)=>cl('c'+h+'_'+b)).join('')).join('')}</div><div class="sgg sg5">${[0,1,2,3,4].map(i=>cl('n'+i)).join('')}</div>
  <p class="s">Suggestions compare swatch colours, which are estimates, so treat them as a starting point and check paints in person.</p>`};
 let sugT=0,sugRows=[],sugRow=null,sugLast=null,sugSets=[];const sugLater=()=>{clearTimeout(sugT);if($('colDlg')&&$('colDlg').open){sugDirty=true;return}sugT=setTimeout(sugGo,600)};let sugDirty=false;
 // While the collection pop-up is open the suggestions are hidden behind it, so they are worked out once when it closes instead of after every tick.
 $('colDlg').addEventListener('close',()=>{canLater();if(sugDirty){sugDirty=false;sugLater()}});
 // Tapping an alternative only swaps it into the row (the old pick becomes an alternative); only the Add button adds a paint.
 // Tapping a suggestion's name or swatch opens a quick look at the paint (what it fills, what you own that's close, matches) without leaving the page.
 const pq=o=>paintLook(o.p,{top:`<h3>Why it's suggested</h3><ul class="pqf">${o.fills.map(f=>`<li><b>${esc(f.g)}</b>: ${esc(f.r.join(', ').toLowerCase())}</li>`).join('')}</ul>
  ${o.mix?`<h3>Or mix it from your paints</h3><p class="s sgm">${mixParts(o.mix.m,esc)} (ΔE ${o.mix.d.toFixed(0)})</p>`:''}`,onAdd:()=>{$('pmsg').textContent='Saving…';counts();filt();sugGo()}});
 $('sug').addEventListener('change',e=>{const so=sgGet('pd-sugo',{n:10,b:''});if(e.target.id==='sgNn')so.n=+e.target.value;else if(e.target.id==='sgBr')so.b=e.target.value;else return;
  sgSet('pd-sugo',so);$('sug').style.opacity=.6;setTimeout(()=>{sugGo();$('sug').style.opacity='';const f=$(e.target.id);if(f)f.focus()},20)});
 // Tapping a ramp row or a colour square opens the details: each step or the area's paints, and what would fill the gaps.
 const sgPick=(t,kind,n,beat=99)=>{const myB=new Set([...OWN].map(k=>BYKEY.get(k)).filter(Boolean).map(p=>BR_OF[p.g])),hide=new Set(sgGet('pd-sugx',[]));
  const c=P.filter(q=>sgOK(q)&&!OWN.has(q.k)&&!hide.has(q.k)&&(!kind||kind(q))).map(q=>({q,d:d76(q.lab,t)})).sort((a,b)=>a.d-b.d),seen=new Set(),u=x=>{const k=x.q.n.trim().toLowerCase();return!seen.has(k)&&seen.add(k)};
  // Only paints that land close (ΔE under 12) and clearly beat what you already have; failing that, the single nearest paint.
  const ok=c.filter(x=>x.d<12&&x.d<beat-3),mine=ok.filter(x=>myB.has(BR_OF[x.q.g])).filter(u).slice(0,n),oth=ok.filter(x=>!myB.has(BR_OF[x.q.g])).filter(u).slice(0,1);
  const out=[...mine,...oth.filter(x=>!mine.length||x.d<mine[0].d-2)];return out.length?out:c.slice(0,1)};
 const sgP=(x,extra)=>`<div class="sgdp"><span class="nsw" style="background:${x.q.h}"></span><div class="nnm"><b>${esc(x.q.n)}</b><span>${esc(BRANDS[BR_OF[x.q.g]][0].split(' / ')[0])} · ${esc(GL[x.q.g])} · ΔE ${x.d.toFixed(0)}</span>${extra||''}</div><div class="sga"><button type="button" class="btn sm" data-sga="${esc(x.q.k)}">Add</button>${wantBtn(x.q)}</div></div>`;
 const sgMix=t=>{const m=mixFor({n:'target',k:'sg|'+labHex(t),h:labHex(t),lab:t}).mixes[0];return m&&m.d<8?`<p class="s sgm">Or mix it: ${mixParts(m.m,esc)} (ΔE ${m.d.toFixed(0)})</p>`:''};
 const sgOpen=(title,html)=>{const d=$('sgDlg');$('sgDT').textContent=title;$('sgDB').innerHTML=html;d.showModal();d.querySelector('.pqx').focus()};
 const rampD=x=>{const gq={good:'Good fit',fair:'Fair fit',weak:'Weak fit'},lk=`#/?ramp=${x.q}${x.own?'&base='+encodeURIComponent(x.b.k):''}`;
  sgOpen(x.tech.name+' · '+x.n,`<p class="s">${gq[x.grade]}: each step is the colour the ${esc(x.tech.full||x.tech.name)} ramp needs, next to your closest paint. Steps with nothing close (ΔE 12+) list paints that would fill them.</p>`+
  x.R.map(st=>{const ok=st.d<12,cls=mq(st.d)[0];return`<div class="sgds"><span class="sgdt" style="background:${labHex(st.t)}" title="Colour this step needs"></span><div class="nnm"><b>${esc(st.r)}</b>${st.p?`<span>Yours: <i class="sgdi" style="background:${st.p.h}"></i>${esc(st.p.n)} <em>${esc(GL[st.p.g])}</em> <span class="nq ${cls}" title="${mq(st.d)[1]} match">ΔE ${st.d.toFixed(0)}</span></span>`:'<span>Nothing in your collection</span>'}</div></div>`+
   (ok?'':`<div class="sgdg">${sgPick(st.t,null,2,st.d).map(m=>sgP(m)).join('')||'<p class="s">No paint in the list gets close.</p>'}${sgMix(st.t)}</div>`)}).join('')+
  `<div class="row"><a class="btn pri" href="${lk}">Open in Ramps on the wheel</a>${TQ_GUIDE[x.q]?`<a class="btn" href="guides/${TQ_GUIDE[x.q]}">How to paint it</a>`:''}</div>`)};
 const cellD=c=>{const x=sugLast&&sugLast.cells[c];if(!x)return;const own=x.own.slice().sort((a,b)=>d76(a.lab,x.t)-d76(b.lab,x.t));
  const pk=sgPick(x.t,q=>sgCell(q)===c,own.length?2:4);
  sgOpen(x.name[0].toUpperCase()+x.name.slice(1),`<p class="s"><span class="sgdi big" style="background:${labHex(x.t)}"></span>A typical ${esc(x.name)}. ${x.ps.length} paints on the site fall in this area${own.length?`, and you own ${own.length}`:', and you own none of them'}.</p>`+
  (own.length?`<h3>Yours</h3><div class="pqm">${own.slice(0,12).map(p=>`<span class="chip"><i style="background:${p.h}"></i>${esc(p.n)} <span style="color:var(--mut)">${esc(GL[p.g])}</span></span>`).join('')}${own.length>12?`<span class="s">+${own.length-12} more</span>`:''}</div>`:'')+
  `<h3>${own.length?'More in this area':'Paints that would fill it'}</h3>${pk.map(m=>sgP(m)).join('')||'<p class="s">Nothing else to suggest here.</p>'}${own.length?'':sgMix(x.t)}`)};
 {const d=$('sgDlg');d.addEventListener('click',e=>{const a=e.target.closest('[data-sga]');if(a){setOwned([a.dataset.sga],true);a.textContent='Added';a.disabled=true;$('pmsg').textContent='Saving…';counts();filt();sugLater();return}
  if(e.target.closest('a[href^="#/"]'))d.close()})}
 $('sug').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-rq],[data-cell]')){e.preventDefault();e.target.click()}});
 $('sug').addEventListener('click',e=>{if(e.target.closest('[data-sxr]')){sgSet('pd-sugx',[]);sugGo();return}
  const rq=e.target.closest('[data-rq]');if(rq&&sugLast){const x=sugLast.ramps[+rq.dataset.rq];if(x)rampD(x);return}
  const ce=e.target.closest('[data-cell]');if(ce){cellD(ce.dataset.cell);return}
  const x=e.target.closest('[data-sx]');if(x){const o=sugRows[+x.closest('.sgr').dataset.ri];if(o){const h=sgGet('pd-sugx',[]);h.push(o.p.k);sgSet('pd-sugx',h.slice(-300));sugGo()}return}
  // Paint set cards: tap a swatch for a quick look, add the new paints to the shopping list, or mark the whole set as owned.
  const sc=e.target.closest('.sgset'),so=sc&&sugSets[+sc.dataset.si];
  if(so){const sp=e.target.closest('[data-spq]');if(sp){const p=BYKEY.get(sp.dataset.spq);if(p)paintLook(p,{onAdd:()=>{$('pmsg').textContent='Saving…';counts();filt();sugGo()}});return}
   const sw=e.target.closest('[data-swant]');if(sw){setWant(so.nw.map(p=>p.k).filter(k=>!WANT.has(k)),true);sw.textContent='On your shopping list';sw.disabled=true;return}
   const sh=e.target.closest('[data-shave]');if(sh){const ks=so.nw.map(p=>p.k);if(!ks.length)return;setOwned(ks,true);$('pmsg').textContent='Saving…';counts();filt();sugGo();return}}
  const sm=e.target.closest('[data-smx]');if(sm){const o=sugRows[+sm.closest('.sgr').dataset.ri];if(!o||!o.mix)return;sm.disabled=true;sm.textContent='Saving…';
   pdAddMix({name:o.p.n.trim()+' mix',parts:o.mix.m.map(([q,k])=>({k:q.k,parts:k})),hex:kmHex(o.mix.m)}).then(()=>{sm.textContent='Saved to My mixes'}).catch(er=>{sm.disabled=false;sm.textContent=er.message||'Could not save'});return}
  const q=e.target.closest('[data-pq]');if(q){const o=sugRows[+q.closest('.sgr').dataset.ri];if(o)pq(o);return}
  const w=e.target.closest('[data-sw]');if(w){const el=w.closest('.sgr'),o=sugRows[+el.dataset.ri],j=+w.dataset.sw;
  if(o&&o.alt[j]){const p=o.p;o.p=o.alt[j];o.alt[j]=p;el.outerHTML=sugRow(o);const n=$('sug').querySelector(`.sgr[data-ri="${sugRows.indexOf(o)}"] [data-sa]`);if(n)n.focus()}return}
  const b=e.target.closest('[data-sa]');if(!b)return;setOwned([b.dataset.sa],true);$('pmsg').textContent='Saving…';counts();filt();sugGo()});
 tr.addEventListener('change',sugLater);
 requestAnimationFrame(()=>setTimeout(sugGo,30));
 $('pq').oninput=filt;$('pOwned').onchange=filt;
 $('pWheel').onclick=showMine;
 counts();filt()}

// Wheel page buttons for signed-in users.
// Show my collection / Back to my picks (wheel bar and Change paints pop-up).
$('useMine').onclick=mineTap;
$('mineBtn').onclick=mineTap;
const addLbl=t=>{$('addMine').textContent=t;setTimeout(()=>$('addMine').textContent='Add ticked paints to my collection',2500)};
// empty = came from Show my collection with nothing in My paints yet: explain instead of clearing the wheel.
/* ---------- backlog ("pile of shame", #/backlog) ---------- */
// The models a painter still has to build and paint, for any game. Each entry is free text (game, faction, model or
// unit) with how many models and how many sit at each stage. Suggestions come from backlog-names.js (names only,
// from the community BSData catalogues), loaded the first time the add pop-up opens.
const BL_ST=[['unbuilt','Unbuilt','var(--bg)'],['built','Built','var(--org)'],['primed','Primed','var(--pur)'],['painted','Painted','var(--tea)'],['based','Based','var(--yel)']];
let BLI=null,BLOFF=false,BLNP=null,BLX=null,BLRC=null;
const blDone=x=>(x.stages.painted||0)+(x.stages.based||0);
const blBar=(st,qty)=>`<span class="blbar" role="img" aria-label="${esc(blStTxt(st))}">${BL_ST.map(([k,,c])=>st[k]?`<i style="flex:${st[k]};background:${c}"></i>`:'').join('')||'<i style="flex:1;background:var(--bg)"></i>'}</span>`;
const blStTxt=st=>BL_ST.filter(([k])=>st[k]).map(([k,l])=>`${st[k]} ${l.toLowerCase()}`).join(' · ');
const blSum=items=>{const s={};BL_ST.forEach(([k])=>s[k]=0);items.forEach(x=>BL_ST.forEach(([k])=>s[k]+=x.stages[k]||0));return s};
// backlog-units.js (faction and unit names) is a separate file that can be removed on its own; the page works without it.
const blLoad=(src,v)=>new Promise(ok=>{if(window[v])return ok();const s=document.createElement('script');s.src=src;s.onload=s.onerror=()=>ok();document.head.appendChild(s)});
function blNames(){return BLNP||(BLNP=Promise.all([blLoad('backlog-names.js','BL_NAMES'),blLoad('backlog-units.js','BL_UNITS')]).then(()=>{
 // Index: game -> {factions: Map(faction -> units[]), units: Map(unit -> Set(faction))}, plus what the painter typed before.
 const X=new Map(),add=(g,f,u)=>{if(!g)return;let G=X.get(g.toLowerCase());if(!G)X.set(g.toLowerCase(),G={n:g,f:new Map(),u:new Map()});if(f&&!G.f.has(f))G.f.set(f,[]);if(u){if(f)G.f.get(f).push(u);if(!G.u.has(u))G.u.set(u,new Set());if(f)G.u.get(u).add(f)}};
 [...(window.BL_NAMES||[]),...(window.BL_UNITS||[])].forEach(([g,fs])=>{add(g);fs.forEach(([f,us])=>{add(g,f);us.forEach(u=>add(g,f,u))})});
 (BLI||[]).forEach(x=>add(x.game,x.faction,x.name));BLX=X}))}
// Suggestions under the Game, Faction and Model boxes: our own drop-down (browser datalists don't show on many phones).
// Opens on focus with the whole list, narrows as you type (names starting with the text first), tap to pick.
function blList(k,gi=$('blG'),fi=$('blF')){if(!BLX)return[];const g=BLX.get(gi.value.trim().toLowerCase()),f=fi.value.trim();
 if(k==='g')return[...BLX.values()].map(G=>[G.n,G.u.size?plural(G.u.size,'unit'):'']);
 if(!g)return[];if(k==='f')return[...g.f.keys()].map(n=>[n,plural(g.f.get(n).length,'unit')]);
 if(f&&g.f.has(f))return g.f.get(f).map(n=>[n,'']);return[...g.u.keys()].map(n=>[n,[...g.u.get(n)].join(', ')])}
function blSug(inp,k,picked,gi,fi){const box=document.createElement('div');box.className='res blsug';box.hidden=true;(inp.closest('label')||inp.parentNode).appendChild(box);
 const show=()=>{const t=inp.value.trim().toLowerCase(),all=blList(k,gi,fi);if(!all.length){box.hidden=true;return}
  const seen=new Set(),hits=all.filter(([n])=>!seen.has(n)&&seen.add(n)&&(!t||n.toLowerCase().includes(t)));
  hits.sort((a,b)=>(t?(b[0].toLowerCase().startsWith(t)-a[0].toLowerCase().startsWith(t)):0)||a[0].localeCompare(b[0]));
  if(!hits.length||hits.length===1&&hits[0][0].toLowerCase()===t){box.hidden=true;return}
  box.innerHTML=hits.slice(0,40).map(([n,m],i)=>`<div class="pi" data-i="${i}"><span>${esc(n)}${m?` <em>${esc(m)}</em>`:''}</span></div>`).join('')+(hits.length>40?`<div class="s" style="padding:6px 10px">${(hits.length-40).toLocaleString()} more: keep typing to narrow it down</div>`:'');
  box.querySelectorAll('.pi').forEach(d=>d.onpointerdown=e=>{e.preventDefault();inp.value=hits[+d.dataset.i][0];box.hidden=true;picked&&picked()});box.hidden=false};
 inp.addEventListener('focus',show);inp.addEventListener('input',show);inp.addEventListener('blur',()=>setTimeout(()=>box.hidden=true,120));
 inp.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden){e.stopPropagation();e.preventDefault();box.hidden=true}});return show}
// Share my wishlist (/w/<token>, worker/wishlist.js): one private read-only link showing the shopping list and the
// backlog models still to paint, for family buying gifts. The same box sits under the shopping list and on the backlog.
let WL=null;
const wishURL=t=>{const C=window.Capacitor,o=C&&C.isNativePlatform&&C.isNativePlatform()||!/^https?:$/.test(location.protocol)?'https://paintersdesk.com':location.origin;return o+'/w/'+t};
function renderWish(){if(!ME)return;
 if(WL===null){const id=ME.id,mine=()=>ME&&ME.id===id;WL=false;api('/me/wishlist').then(r=>{if(mine()){WL=r;renderWish()}}).catch(()=>{if(mine())WL=null});return}
 if(!WL)return;
 document.querySelectorAll('.wlsh').forEach(el=>{if(WL.unavailable){el.hidden=true;return}el.hidden=false;
  const u=WL.token?wishURL(WL.token):'';
  el.innerHTML=`<h3>Share my wishlist</h3><p class="s">A private, read-only page with your shopping list and the models in your backlog that still need painting. Handy for family and friends buying gifts. Only people with the link can see it, and it shows your display name but never your email or notes.</p>
  <label class="wlon"><input type="checkbox" class="wlOn"${WL.on?' checked':''}> Share my wishlist link</label>
  ${WL.on?`<div class="row wlrow"><input class="inp wlUrl" readonly value="${esc(u)}" aria-label="My wishlist link"><button type="button" class="btn pri wlShare">Share link</button><a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Open</a><button type="button" class="btn wlNew">Make a new link</button></div><p class="s">Make a new link if the old one went to the wrong people: the old link stops working straight away.</p>`:''}<p class="s wlM" role="status"></p>`;
  const msg=t=>el.querySelector('.wlM').textContent=t,set=r=>{WL=r;renderWish()};
  el.querySelector('.wlOn').onchange=async e=>{const on=e.target.checked;e.target.disabled=true;try{set(await api('/me/wishlist',{method:'PUT',body:{on}}))}catch(x){e.target.checked=!on;e.target.disabled=false;msg(x.message)}};
  const sh=el.querySelector('.wlShare');if(sh)sh.onclick=async()=>{const m=await pdShare({title:'My painting wishlist',text:'Paints and models on my painting wishlist',url:u});msg(m==='copied'?'Link copied.':m==='fail'?'Could not share here. Copy the link above.':'')};
  const ur=el.querySelector('.wlUrl');if(ur)ur.onfocus=()=>ur.select();
  const nw=el.querySelector('.wlNew');if(nw)nw.onclick=async()=>{if(nw.dataset.sure!=='1'){nw.dataset.sure='1';nw.textContent='Tap again: the old link stops';return}
   nw.disabled=true;try{set(await api('/me/wishlist/new',{method:'POST'}));document.querySelectorAll('.wlM').forEach(m=>m.textContent='New link made. The old one no longer works.')}catch(x){nw.disabled=false;msg(x.message)}};
 })}
function renderBacklog(){
 const el=$('v-backlog');
 if(!ME){el.innerHTML=blTabs()+'<p>Keep track of the pile of models waiting to be built and painted, for any game.</p>'+signInLink('Your backlog is saved to your account.');return}
 if(!BLI){el.innerHTML=blTabs()+'<p class="s">Loading…</p>';api('/backlog').then(r=>{BLI=r.items;BLOFF=!!r.unavailable;if(!$('v-backlog').hidden)renderBacklog()}).catch(e=>{el.innerHTML=blTabs()+`<p class="err">${esc(e.message)}</p>`});return}
 if(BLOFF){el.innerHTML=blTabs()+'<p class="s">The backlog is almost ready and will switch on shortly. Please check back soon.</p>';return}
 const items=BLI,S=blSum(items),tot=items.reduce((a,x)=>a+x.qty,0),done=S.painted+S.based;
 let gsel='',hide=false,q='';try{gsel=localStorage.getItem('pd-blg')||'';hide=localStorage.getItem('pd-blh')==='1'}catch(e){}
 const games=[...new Set(items.map(x=>x.game||''))].sort((a,b)=>(a||'~').localeCompare(b||'~'));if(gsel&&!games.includes(gsel==='-'?'':gsel))gsel='';
 el.innerHTML=blTabs()+`
 <div class="panel blsum">${tot?`<div class="psh"><b>${plural(tot,'model')}</b> <span class="s">${done.toLocaleString()} painted (${Math.round(done*100/tot)}%) · ${plural(items.length,'entry').replace('entrys','entries')}</span></div>${blBar(S,tot)}<div class="chips blleg">${BL_ST.map(([k,l,c])=>`<span class="chip"><i style="background:${c}"></i>${l} ${S[k].toLocaleString()}</span>`).join('')}</div>`:'<p class="s" style="margin:0 0 8px">Your pile of shame starts here. Add the kits and units you own, for any game, and move them along from unbuilt to based as you go.</p>'}
 <div class="row"><button class="btn pri" type="button" id="blAdd">Add models</button><button class="btn" type="button" id="blBulk">Add a box or army list</button></div><div class="wlsh" hidden></div></div>
 ${items.length?`<div class="bar blfil"><input id="blQ" type="search" placeholder="Search your backlog" class="inp"><select id="blGs" class="inp"><option value="">All games</option>${games.map(g=>`<option value="${esc(g||'-')}"${(g||'-')===gsel?' selected':''}>${esc(g||'No game set')}</option>`).join('')}</select><label class="s"><input type="checkbox" id="blH"${hide?' checked':''}> Hide finished</label></div><div id="blL"></div>`:''}
 <dialog class="pd pickdlg" id="blDlg" aria-labelledby="blT"><button class="cpx pqx" type="button" aria-label="Close" onclick="this.closest('dialog').close()">×</button><div class="pkh"><h2 id="blT">Add models</h2></div>
 <form id="blForm"><div class="blrow"><label class="f"><span>Game</span><input type="text" class="inp" id="blG" data-clear maxlength="80" placeholder="e.g. Warhammer 40,000" autocomplete="off"></label>
 <label class="f"><span>Faction or army</span><input type="text" class="inp" id="blF" data-clear maxlength="80" placeholder="Optional" autocomplete="off"></label></div>
 <div class="blrow"><label class="f bln"><span>Model or unit</span><input type="text" class="inp" id="blN" data-clear maxlength="120" required placeholder="Type any name, or pick a suggestion" autocomplete="off"></label>
 <label class="f blq"><span>How many models</span><input type="number" class="inp" id="blQty" min="1" max="999" value="1" required></label></div>
 <p class="s" id="blHint"></p>
 <fieldset class="blst"><legend>Where they're at</legend>${BL_ST.map(([k,l,c])=>`<label><i style="background:${c}"></i>${l}<input type="number" class="inp" min="0" max="999" data-bls="${k}" value="0"${k==='unbuilt'?' readonly tabindex="-1" title="The models not counted at a later stage"':''}></label>`).join('')}</fieldset>
 <div class="f"><span>Photo <span class="s">(optional)</span></span><div class="row blphr" style="justify-content:flex-start"><img id="blPh" class="blph" alt="" hidden><label class="btn sm" for="blPf" id="blPb">Add a photo</label><input type="file" id="blPf" accept="image/*" hidden><button class="btn sm" type="button" id="blPx" hidden>Remove photo</button><span class="s" id="blPm"></span></div></div>
 <label class="f"><span>Tutorial or recipe <span class="s">(optional)</span></span><select class="inp" id="blR"><option value="">None</option></select></label>
 <div class="f"><span>Paints for it <span class="s">(optional)</span></span><div class="chips" id="blP"></div><div class="psearch" id="blPS"></div></div>
 <label class="f"><span>Notes</span><textarea class="inp" id="blNo" rows="3" maxlength="2000" placeholder="Colour scheme, what's left to do, where the box is…"></textarea></label>
 <p class="err" id="blErr"></p>
 <div class="pkft"><button class="btn dan" type="button" id="blDel" hidden style="margin-right:auto">Delete</button><button class="btn" type="button" onclick="this.closest('dialog').close()">Cancel</button><button class="btn pri" type="submit" id="blOk">Save</button></div></form></dialog>${blImpHTML}`;
 $('blAdd').onclick=()=>blEdit(null);$('blBulk').onclick=blImport;renderWish();
 if(!items.length)return;
 const draw=()=>{q=$('blQ').value.trim().toLowerCase();const gs=$('blGs').value,hd=$('blH').checked;
  const sh=items.filter(x=>(!gs||(gs==='-'?'':gs)===(x.game||''))&&(!hd||x.stages.based<x.qty&&blDone(x)<x.qty)&&(!q||[x.game,x.faction,x.name,x.notes].join(' ').toLowerCase().includes(q)));
  const by=new Map();sh.forEach(x=>{const g=x.game||'';if(!by.has(g))by.set(g,new Map());const F=by.get(g),f=x.faction||'';if(!F.has(f))F.set(f,[]);F.get(f).push(x)});
  $('blL').innerHTML=[...by.keys()].sort((a,b)=>(a||'~').localeCompare(b||'~')).map(g=>{const F=by.get(g),all=[...F.values()].flat(),n=all.reduce((a,x)=>a+x.qty,0),d=all.reduce((a,x)=>a+blDone(x),0);
   return `<details class="panel blg" open><summary><b>${esc(g||'No game set')}</b> <span class="s">${plural(n,'model')} · ${Math.round(d*100/n)}% painted</span></summary>${[...F.keys()].sort((a,b)=>(a||'~').localeCompare(b||'~')).map(f=>`${f?`<h3 class="blfh">${esc(f)}</h3>`:''}${F.get(f).sort((a,b)=>a.name.localeCompare(b.name)).map(blRowHTML).join('')}`).join('')}</details>`}).join('')||'<p class="s">Nothing matches.</p>';
  $('blL').querySelectorAll('[data-ble]').forEach(b=>b.onclick=()=>blEdit(items.find(x=>x.id===b.dataset.ble)));
  $('blL').querySelectorAll('[data-blnx]').forEach(b=>b.onclick=()=>blNext(items.find(x=>x.id===b.dataset.blnx),b));
  $('blL').querySelectorAll('.chip[data-k]').forEach(c=>c.onclick=()=>{const p=BYKEY.get(c.dataset.k);if(p)paintLook(p)})};
 $('blQ').oninput=draw;$('blGs').onchange=()=>{try{localStorage.setItem('pd-blg',$('blGs').value)}catch(e){}draw()};$('blH').onchange=()=>{try{localStorage.setItem('pd-blh',$('blH').checked?'1':'0')}catch(e){}draw()};
 draw()}
const blTabs=()=>colTabs('models');
// Add a box or army list: a box from backlog-boxes.js or a pasted list (read by backlog-import.js) fills one list of
// rows to check, saved together. The box list can be missing; pasting still works.
const blImpHTML=`<dialog class="pd pickdlg" id="blImp" aria-labelledby="biT"><button class="cpx pqx" type="button" aria-label="Close" onclick="this.closest('dialog').close()">×</button><div class="pkh"><h2 id="biT">Add a box or army list</h2></div>
 <div class="seg" role="group" aria-label="Where the models come from"><button class="btn" type="button" data-bi="box">Find a box</button><button class="btn" type="button" data-bi="paste">Paste a list</button></div>
 <div id="biBox"><input id="biQ" type="search" class="inp" placeholder="Box name, army or game" aria-label="Search boxes" autocomplete="off"><div class="birs" id="biL" aria-live="polite"></div><p class="s">Not listed? <button class="lnk" type="button" id="biNo">Paste the box contents from the shop page</button></p></div>
 <div id="biPaste" hidden><label class="f"><span>Army list or box contents</span><textarea class="inp" id="biTxt" placeholder="Paste an army list from the Warhammer app, New Recruit or any text, or a box's contents.&#10;&#10;10 Liberators&#10;3x Prosecutors"></textarea></label><div class="row"><button class="btn pri" type="button" id="biRead">Read list</button></div></div>
 <div id="biRev" hidden><p class="s" id="biFrom"></p><div class="blrow"><label class="f"><span>Game</span><input type="text" class="inp" id="biG" maxlength="80" autocomplete="off"></label><label class="f"><span>Faction or army</span><input type="text" class="inp" id="biF" maxlength="80" placeholder="Optional" autocomplete="off"></label></div>
 <div class="bir birh" aria-hidden="true"><i></i><span>Model or unit</span><span>Models</span></div><div id="biRows"></div><details id="biSk"><summary class="s"></summary><ul class="s"></ul></details></div>
 <div class="err" id="biErr" role="alert"></div>
 <div class="pkft"><button class="btn" type="button" id="biBack" style="margin-right:auto" hidden>Back</button><button class="btn" type="button" id="biNope" onclick="this.closest('dialog').close()">Cancel</button><button class="btn pri" type="button" id="biAdd" hidden></button></div></dialog>`;
const blEntries=n=>plural(n,'entry').replace('entrys','entries');
function blImport(){const D=$('blImp');if(D.dataset.on)return D.showModal();D.dataset.on='1';
 let from='box',rows=[];const seg=[...D.querySelectorAll('[data-bi]')],err=t=>$('biErr').textContent=t||'';
 const show=s=>{err();if(s!=='rev')from=s;$('biBox').hidden=s!=='box';$('biPaste').hidden=s!=='paste';$('biRev').hidden=$('biBack').hidden=$('biAdd').hidden=s!=='rev';$('biNope').hidden=s==='rev';
  seg.forEach(b=>{const on=b.dataset.bi===from;b.classList.toggle('pri',on);b.setAttribute('aria-pressed',on)});D.scrollTop=0};
 seg.forEach(b=>b.onclick=()=>show(b.dataset.bi));$('biBack').onclick=()=>show(from);$('biTxt').oninput=()=>err();$('biNo').onclick=()=>{show('paste');$('biTxt').focus()};
 const boxes=()=>window.BL_BOXES||[],size=b=>b.u.reduce((a,x)=>a+x[1],0);let hits=[];
 const find=()=>{const w=sq($('biQ').value.trim()).split(/\s+/).filter(Boolean),all=boxes(),MAX=20;
  hits=w.length?all.filter(b=>{const h=sq([b.n,b.f,b.g,b.y,/40,000/.test(b.g)?'40k':'',/Age of Sigmar/.test(b.g)?'aos':'',/Kill Team/.test(b.g)?'kt':'',/Horus Heresy/.test(b.g)?'hh 30k':'',/Old World/.test(b.g)?'tow':''].join(' '));return w.every(x=>h.includes(x))}):[];
  $('biL').innerHTML=!all.length?'<p class="s">The box list isn\'t available right now.</p>':!w.length?`<p class="s">Search ${plural(all.length,'box').replace('boxs','boxes')} by name, army or game. Tap yours to see what's in it.</p>`:!hits.length?'<p class="s">No box matches that yet. Try fewer words.</p>'
   :hits.slice(0,MAX).map((b,i)=>`<button type="button" class="stb" data-i="${i}"><b>${esc(b.n)}</b><span>${esc([b.g,b.f,b.y,plural(size(b),'model')].filter(Boolean).join(' · '))}</span></button>`).join('')+(hits.length>MAX?`<p class="s">${hits.length-MAX} more match. Add another word to narrow it down.</p>`:'')};
 $('biQ').oninput=find;$('biL').onclick=e=>{const c=e.target.closest('[data-i]');if(!c)return;const b=hits[+c.dataset.i];review({game:b.g,faction:b.u.some(x=>x[2])?'':b.f,rows:b.u.map(([name,qty,f])=>({name,qty,f})),skipped:[]},b.n)};
 $('biRead').onclick=async()=>{const b=$('biRead');err();b.disabled=true;await Promise.all([blNames(),blLoad('backlog-import.js','blParseList')]);b.disabled=false;
  if(!window.blParseList)return err('Could not load the list reader. Check your connection and try again.');
  const r=blParseList($('biTxt').value,[...BLX.values()].map(G=>[G.n,[['',[...G.u.keys()]],...G.f]]));
  r.rows.length?review(r,'your list'):err('No models found in that text. Put one unit on each line, such as 10 Liberators.')};
 const key=(g,f,n)=>[g,f,n].map(x=>(x||'').trim().toLowerCase()).join('|');
 const sum=()=>{const on=rows.filter(r=>r.on),have=new Set(BLI.map(x=>key(x.game,x.faction,x.name))),b=$('biAdd');
  b.textContent=on.length?`Add ${blEntries(on.length)} (${plural(on.reduce((a,r)=>a+r.qty,0),'model')})`:'Add';b.disabled=!on.length;
  $('biRows').querySelectorAll('.bir').forEach((el,i)=>{el.classList.toggle('off',!rows[i].on);el.querySelector('.bihv').hidden=!have.has(key($('biG').value,rows[i].f||$('biF').value,rows[i].name))})};
 const review=(r,what)=>{rows=r.rows.map(x=>({name:x.name,qty:x.qty,f:x.f||'',on:true}));show('rev');$('biG').value=r.game||'';$('biF').value=r.faction||'';$('biF').placeholder=rows.some(x=>x.f)?'Two armies: set on each unit below':'Optional';
  $('biFrom').innerHTML=`From <b>${esc(what)}</b>. Check the names and numbers, and untick anything you don't have. They all start as Unbuilt.`;
  $('biRows').innerHTML=rows.map((x,i)=>`<div class="bir" data-r="${i}"><input type="checkbox" checked aria-label="Add this one"><input type="text" class="inp" maxlength="120" value="${esc(x.name)}" aria-label="Model or unit" autocomplete="off"><input type="number" class="inp" min="1" max="999" value="${x.qty}" aria-label="How many models" inputmode="numeric"><span class="s bihv" hidden>Already in your backlog</span>${x.f?`<span class="s bif">${esc(x.f)}</span>`:''}</div>`).join('');
  const n=r.skipped.length;$('biSk').hidden=!n;$('biSk').open=false;$('biSk').firstElementChild.textContent=`${plural(n,'line')} not read: show`;$('biSk').lastElementChild.innerHTML=r.skipped.map(l=>`<li>${esc(l)}</li>`).join('');sum()};
 $('biSk').ontoggle=()=>{const s=$('biSk').firstElementChild;s.textContent=s.textContent.replace(/: \w+$/,$('biSk').open?': hide':': show')};
 $('biRows').oninput=e=>{const i=e.target,x=rows[+i.closest('.bir').dataset.r];if(i.type==='checkbox')x.on=i.checked;else if(i.type==='number')x.qty=Math.max(1,Math.min(999,Math.round(+i.value)||1));else x.name=i.value;sum()};
 $('biRows').onchange=e=>{if(e.target.type==='number')e.target.value=rows[+e.target.closest('.bir').dataset.r].qty};
 $('biG').oninput=$('biF').oninput=sum;blSug($('biG'),'g',sum,$('biG'),$('biF'));blSug($('biF'),'f',sum,$('biG'),$('biF'));
 $('biAdd').onclick=()=>{const b=$('biAdd'),game=$('biG').value,faction=$('biF').value;err();b.disabled=true;
  api('/backlog/bulk',{method:'POST',body:{items:rows.filter(r=>r.on).map(r=>({game,faction:r.f||faction,name:r.name,qty:r.qty}))}}).then(r=>{BLI.push(...r.items);BLX=null;BLNP=null;
   try{const f=localStorage.getItem('pd-blg');if(f&&f!==(r.items[0].game||'-'))localStorage.setItem('pd-blg','')}catch(e){}D.close();renderBacklog()}).catch(e=>{b.disabled=false;err(e.message)})};
 show('box');find();blNames();blLoad('backlog-boxes.js','BL_BOXES').then(find);D.showModal();$('biQ').focus()}

/* ---------- my gear (#/mygear, migrations 0035, 0036) ---------- */
// The Gear side of My collection: tick the brushes, airbrushes and tools you own (ids from the gear list), then which of an
// item's sizes or models you have. Owned gear gives your reviews of it the ✓ In their collection badge. Each id's whole state
// is one value: null (not owned) or the array of owned sizes. MYGW holds the value last asked for and MYGK the value the
// server last confirmed; one request per id is in flight at a time and the next goes once it answers, so a slow answer
// can't undo a later tap, and a failed one falls back to what the server holds.
let MYG=null,MYGU='',MYGL=null,MYGOFF=false,MYGSZ=false;const MYGW=new Map(),MYGK=new Map(),MYGB=new Set();
const mgBy=xs=>Object.keys(GEAR_C).map(k=>[k,xs.filter(x=>(GEAR_C[x.c]?x.c:'other')===k).sort((a,b)=>(a.b+a.n).localeCompare(b.b+b.n))]).filter(([,v])=>v.length);
const mgUnit=x=>x.c==='airbrush'||x.c==='compressor'?'model':'size',mgVal=id=>MYG.has(id)?MYG.get(id):null,mgSame=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function renderMyGear(){
 const el=$('v-mygear'),T=colTabs('gear');
 if(!ME){el.innerHTML=T+'<p>Tick the brushes, airbrushes and tools you own, down to the sizes you have. Your reviews of them then show that you own them.</p>'+signInLink('Your gear is saved to your account.');return}
 if(!MYG||MYGU!==ME.id){const u=ME.id;el.innerHTML=T+'<p class="s">Loading…</p>';Promise.all([gearList(),api('/me/gear')]).then(([L,r])=>{if(ME?.id!==u)return;MYGU=u;MYGL=L;MYG=new Map(r.ids.map(id=>[id,r.sizes?.[id]||[]]));MYGK.clear();MYG.forEach((v,id)=>MYGK.set(id,v));MYGOFF=!!r.unavailable;MYGSZ=!!r.sized;if(!$('v-mygear').hidden)renderMyGear()}).catch(e=>{el.innerHTML=T+`<p class="err">${esc(e.message)}</p>`});return}
 if(MYGOFF){el.innerHTML=T+'<p class="s">My gear is almost ready and will switch on shortly. Please check back soon.</p>';return}
 const sz=x=>MYGSZ&&x.s?` · ${plural(x.s.length,mgUnit(x))}`:'';
 el.innerHTML=T+`<div class="panel mgown" id="mgOwn"></div>
 <div class="panel"><h2>Add gear</h2><div class="blfil"><input id="mgQ" type="search" class="inp" placeholder="Search brushes, airbrushes and tools" autocomplete="off"></div><p class="err" id="mgErr" role="alert"></p>
 <div id="mgL">${mgBy(MYGL.items).map(([k,xs])=>`<section class="mgk"><h3>${GEAR_C[k][1]} ${esc(GEAR_C[k][0])}</h3><div class="mgrs">${xs.map(x=>`<button type="button" class="mgr" data-mg="${esc(x.id)}" data-q="${esc((x.b+' '+x.n+' '+(x.s||[]).join(' ')).toLowerCase())}" aria-pressed="false"><i class="mgc"></i><span>${esc(x.n)} <em>${esc(x.b)}${sz(x)}${x.pending?' · waiting for approval':''}</em></span></button>`).join('')}</div></section>`).join('')}</div>
 <p class="s" id="mgNone" hidden>Nothing matches.</p>${MYGL.suggest?'<p class="s">Not listed? <a href="#/new/review?type=gear">Suggest it</a> when you write a review.</p>':''}</div>`;
 const rows=[...el.querySelectorAll('[data-mg]')],secs=[...el.querySelectorAll('.mgk')];
 rows.forEach(mgRow);mgOwn();
 $('mgQ').oninput=()=>{const w=$('mgQ').value.trim().toLowerCase().split(/\s+/).filter(Boolean);rows.forEach(r=>r.hidden=!w.every(t=>r.dataset.q.includes(t)));
  let any=false;secs.forEach(x=>{const v=x.querySelector('.mgr:not([hidden])');x.hidden=!v;any=any||!!v});$('mgNone').hidden=any};
 $('mgL').onclick=e=>{const b=e.target.closest('[data-mg]');if(b)mgSet(b.dataset.mg,MYG.has(b.dataset.mg)?null:[])};
 $('mgOwn').onclick=e=>{const b=e.target.closest('[data-sz]');if(!b)return;const id=b.closest('[data-mgs]').dataset.mgs,x=MYGL.items.find(y=>y.id===id),cur=mgVal(id)||[],z=b.dataset.sz;
  mgSet(id,x.s.filter(s=>s===z?!cur.includes(s):cur.includes(s)))}}
function mgSet(id,v){const E=$('mgErr');if(E)E.textContent='';v===null?MYG.delete(id):MYG.set(id,v);mgShow(id);MYGW.set(id,v);mgSync(id)}
function mgShow(id){const b=document.querySelector(`#mgL [data-mg="${CSS.escape(id)}"]`);if(b)mgRow(b);mgOwn()}
function mgRow(b){const on=MYG.has(b.dataset.mg);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}
function mgOwn(){const box=$('mgOwn');if(!box)return;const own=MYGL.items.filter(x=>MYG.has(x.id));
 const sizes=x=>{if(!MYGSZ||!x.s)return '';const have=MYG.get(x.id);
  return `<div class="mgsz" data-mgs="${esc(x.id)}" role="group" aria-label="${esc(x.n)}: ${mgUnit(x)}s you own">${have.length?'':'<span class="s">Which do you have?</span>'}${x.s.map(z=>`<button type="button" class="mgsb" data-sz="${esc(z)}" aria-pressed="${have.includes(z)}">${esc(z)}</button>`).join('')}</div>`};
 box.innerHTML=`<h2>Your gear${own.length?` <span class="s">${plural(own.length,'item')}</span>`:''}</h2>`+(own.length?mgBy(own).map(([k,xs])=>`<h3 class="mgh">${GEAR_C[k][1]} ${esc(GEAR_C[k][0])}</h3>${xs.map(x=>`<div class="mgo"><div class="mgot"><span>${x.pending?`<b>${esc(x.n)}</b>`:`<a href="/gear/${esc(x.id)}"><b>${esc(x.n)}</b></a>`} <span class="s">${esc(x.b)}</span></span><a class="btn sm" href="#/new/review?gear=${esc(x.id)}">Review</a></div>${sizes(x)}</div>`).join('')}`).join('')
  :'<p class="s">Nothing here yet. Tick the brushes, airbrushes and tools you own below. Your reviews of them then show ✓ In their collection.</p>')}
function mgSync(id){if(MYGB.has(id))return;const v=MYGW.get(id);MYGB.add(id);
 api('/me/gear/'+encodeURIComponent(id),v===null?{method:'DELETE'}:{method:'PUT',body:MYGSZ?{sizes:v}:undefined}).then(()=>{MYGB.delete(id);v===null?MYGK.delete(id):MYGK.set(id,v);if(!mgSame(MYGW.get(id),v))mgSync(id)}).catch(e=>{MYGB.delete(id);if(!mgSame(MYGW.get(id),v))return mgSync(id);
  const k=MYGK.has(id)?MYGK.get(id):null;MYGW.set(id,k);k===null?MYG.delete(id):MYG.set(id,k);mgShow(id);
  const x=MYGL.items.find(y=>y.id===id),E=$('mgErr');if(E)E.textContent=`Couldn't save ${x?x.n:'that'}: ${e.message}`})}
function blRowHTML(x){const fin=x.stages.based>=x.qty,nx=BL_ST.findIndex(([k])=>x.stages[k]>0);
 return `<div class="bli${fin?' fin':''}${x.photo?' hasph':''}">${x.photo?`<a class="blpa" href="${imgURL(x.photo)}" data-big="${esc(x.photo)}" target="_blank" rel="noopener" title="Show the photo"><img class="blph" src="${imgURL(x.photo)}" alt="${esc(x.name)}" loading="lazy"></a>`:''}<div class="blt"><b>${esc(x.name)}</b>${x.qty>1?` <span class="tag">×${x.qty}</span>`:''}${x.recipe?` <a class="tag" href="#/recipe/${esc(x.recipe)}">Tutorial / recipe →</a>`:''}</div>
 ${blBar(x.stages,x.qty)}<div class="s blsx">${esc(blStTxt(x.stages))}</div>
 ${x.paints.length?`<div class="chips blpc">${x.paints.map(k=>pchip(k)).join('')}</div>`:''}${x.notes?`<p class="s blno">${linkify(x.notes)}</p>`:''}
 <div class="row">${fin?'<span class="s">All done ✓</span>':`<button class="btn sm" type="button" data-blnx="${esc(x.id)}" title="Move one model on to the next stage">${x.qty>1?'One':'It'}'s ${BL_ST[Math.min(nx+1,4)][1].toLowerCase()} ›</button>`}<button class="btn sm" type="button" data-ble="${esc(x.id)}">Edit</button></div></div>`}
function blSave(x,b){return (x?api('/backlog/'+x.id,{method:'PUT',body:b}):api('/backlog',{method:'POST',body:b})).then(r=>{const i=BLI.findIndex(y=>y.id===r.item.id);if(i>=0)BLI[i]=r.item;else BLI.push(r.item);BLX=null;BLNP=null;return r.item})}
const blBody=x=>({game:x.game,faction:x.faction,name:x.name,qty:x.qty,stages:x.stages,notes:x.notes,recipe:x.recipe,paints:x.paints,photo:x.photo});
function blNext(x,btn){const st=Object.assign({},x.stages),i=BL_ST.findIndex(([k])=>st[k]>0);if(i<0||i>=4)return;st[BL_ST[i][0]]--;st[BL_ST[i+1][0]]++;btn.disabled=true;
 blSave(x,Object.assign(blBody(x),{stages:st})).then(()=>renderBacklog()).catch(e=>{btn.disabled=false;btn.textContent=e.message})}
function blRecipes(sel,cur){const fill=()=>{sel.innerHTML='<option value="">None</option>'+(BLRC||[]).map(r=>`<option value="${esc(r.id)}">${esc(r.title)}${r.saved?' (saved)':''}</option>`).join('')+(cur&&!(BLRC||[]).some(r=>r.id===cur)?`<option value="${esc(cur)}">Linked tutorial</option>`:'');sel.value=cur||''};
 if(BLRC)return fill();fill();Promise.all([api('/recipes?scope=mine').catch(()=>({recipes:[]})),api('/recipes?scope=saved').catch(()=>({recipes:[]}))]).then(([a,b])=>{const seen=new Set();BLRC=[...a.recipes,...b.recipes].filter(r=>!seen.has(r.id)&&seen.add(r.id));if($('blDlg')?.open)fill()})}
function blEdit(x){const D=$('blDlg'),F=$('blForm');F.reset();$('blErr').textContent='';$('blT').textContent=x?'Edit '+x.name:'Add models';$('blDel').hidden=!x;$('blDel').textContent='Delete';$('blDel').dataset.sure='';
 let paints=x?[...x.paints]:[];
 if(x){$('blG').value=x.game;$('blF').value=x.faction;$('blN').value=x.name;$('blQty').value=x.qty;$('blNo').value=x.notes}
 else{let g='';try{g=localStorage.getItem('pd-blg')||''}catch(e){}if(g==='-')g='';if(!g&&BLI.length)g=BLI[BLI.length-1].game;$('blG').value=g}
 const ins=[...F.querySelectorAll('[data-bls]')];ins.forEach(i=>i.value=x?x.stages[i.dataset.bls]||0:0);
 const fix=()=>{const q=Math.max(1,Math.min(999,Math.round(+$('blQty').value)||1));let left=q;ins.slice(1).forEach(i=>{let n=Math.max(0,Math.round(+i.value)||0);if(n>left){n=left;i.value=n}left-=n});ins[0].value=left};
 if(!x)ins[0].value=1;fix();
 $('blQty').oninput=fix;ins.slice(1).forEach(i=>i.oninput=fix);
 const chips=()=>{$('blP').innerHTML=paints.map(k=>pchip(k,true)).join('');$('blP').querySelectorAll('.x').forEach(s=>s.onclick=()=>{paints=paints.filter(k=>k!==s.closest('.chip').dataset.k);chips()})};chips();
 paintSearch($('blPS'),()=>paints,k=>{if(paints.length<40&&!paints.includes(k))paints.push(k);chips();$('blPS').querySelector('input').value='';$('blPS').querySelector('.res').hidden=true});
 blRecipes($('blR'),x?.recipe||'');
 // Photo: shrunk in the browser and uploaded straight away (the site's usual check runs on it); saved with the entry.
 let photo=x?.photo||'';const phShow=()=>{$('blPh').hidden=!photo;if(photo)$('blPh').src=imgURL(photo);$('blPx').hidden=!photo;$('blPb').textContent=photo?'Change photo':'Add a photo'};phShow();$('blPm').textContent='';
 $('blPf').value='';$('blPf').onchange=async()=>{const f=$('blPf').files[0];if(!f)return;$('blPm').textContent='Uploading…';$('blOk').disabled=true;
  try{photo=await uploadPhoto(f);$('blPm').textContent='';phShow()}catch(e){$('blPm').textContent=e.message}$('blOk').disabled=false;$('blPf').value=''};
 $('blPx').onclick=()=>{photo='';phShow()};
 const hint=()=>{const g=BLX&&BLX.get($('blG').value.trim().toLowerCase()),u=$('blN').value.trim();
  $('blHint').textContent=!BLX?'':g?(g.u.size?`Tap a box to see suggestions for ${g.n}, or type any name.`:`Type the unit or kit name. Names you add for ${g.n} come up as suggestions next time.`):$('blG').value.trim()?'Any game works: type the names yourself.':'Pick or type a game. Any game, board game, display piece or kitbash works.';
  if(g&&u&&!$('blF').value.trim()){const fs=g.u.get(u);if(fs&&fs.size===1)$('blF').value=[...fs][0]}};
 blNames().then(hint);
 if(!D.dataset.sug){D.dataset.sug='1';blSug($('blG'),'g',()=>{hint();$('blF').focus()});blSug($('blF'),'f',()=>$('blN').focus());blSug($('blN'),'u',()=>{hint();$('blQty').focus()})}
 $('blG').oninput=hint;$('blN').oninput=hint;$('blN').onchange=hint;
 $('blDel').onclick=()=>{const b=$('blDel');if(!b.dataset.sure){b.dataset.sure='1';b.textContent='Tap again to delete';return}b.disabled=true;
  api('/backlog/'+x.id,{method:'DELETE'}).then(()=>{BLI=BLI.filter(y=>y.id!==x.id);D.close();renderBacklog()}).catch(e=>{b.disabled=false;$('blErr').textContent=e.message})};
 F.onsubmit=ev=>{ev.preventDefault();fix();const st={};ins.forEach(i=>st[i.dataset.bls]=+i.value);const ok=$('blOk');ok.disabled=true;
  blSave(x,{game:$('blG').value,faction:$('blF').value,name:$('blN').value,qty:+$('blQty').value,stages:st,notes:$('blNo').value,recipe:$('blR').value,paints,photo}).then(it=>{ok.disabled=false;try{const f=localStorage.getItem('pd-blg');if(f&&f!==(it.game||'-'))localStorage.setItem('pd-blg','')}catch(e){}D.close();renderBacklog()}).catch(e=>{ok.disabled=false;$('blErr').textContent=e.message})};
 D.showModal();if(!x)setTimeout(()=>$('blN').focus(),50)}
function addTicked(empty){if(!OWN)return;const ks=P.filter(p=>p.on&&!p.mix&&p.g!=='B').map(p=>p.k),nw=ks.filter(k=>!OWN.has(k));
 if(!ks.length){if(empty)location.hash='#/paints';return}if(!nw.length)return addLbl('Already in your collection ✓');
 const d=$('addDlg'),n=nw.length,had=ks.length-n,s=n===1?'':'s';
 $('addDlgM').textContent=empty?`Your collection (My paints) is empty, so there's nothing to show yet. Your picks stay on the wheel. Add the ${n} paint${s} on the wheel to your collection now?`:`This adds ${n} paint${s} to your collection`+(had?` (${had} ticked already in it).`:'.');d.returnValue='';
 d.onclose=()=>{if(d.returnValue!=='ok')return;setOwned(nw,true);addLbl(`Added ${n} paint${s} ✓`);if(empty)wheelNote(`Added ${n} paint${s} to My paints.`);renderNeu();draw();if(paintsRedraw)paintsRedraw()};d.showModal();$('addNo').focus()}
$('addMine').onclick=()=>addTicked(false);
// Clear all (wheel bar and Change paints pop-up): asks first when BULK or more paints are on the wheel, or when what's on it isn't
// the signed-in user's collection (that can't be got back with Show my collection). Undo puts the old picks back either way.
function clearWheel(){const ps=P.filter(p=>p.on&&!p.mix),n=ps.length;if(!n)return;
 const coll=!!OWN&&OWN.size>0&&P.every(p=>p.mix||p.g==='B'||p.on===OWN.has(p.k)),s=n===1?'':'s';
 const go=()=>{const w=selNow();P.forEach(p=>p.on=false);sync();
  wheelNote(`Cleared ${n} paint${s} from the wheel.`,'Undo',()=>{selApply(w);sync()})};
 if(n<BULK&&(coll||!OWN))return go();
 const d=$('clrDlg');
 $('clrDlgM').textContent=`This takes all ${n} paint${s} off the wheel.`+(OWN&&!coll?" They aren't your collection, so Show my collection won't bring them back.":'')+' You can Undo straight after.';
 d.returnValue='';d.onclose=()=>{if(d.returnValue==='ok')go()};d.showModal();$('clrNo').focus()}
window.pdClearWheel=clearWheel;
$('wClr').onclick=clearWheel;
$('onlyMine').onchange=e=>{ONLY_MINE=e.target.checked;if(sel||NB)draw()};

/* ---------- recipes list ---------- */
let rScope='public',rKind='all',rPaint='',rSort='top',rType='',rGear=null;
// Tutorials & Community: one page. It opens on All, every kind of post mixed together newest first, each card with its type badge.
// The chips filter it to one kind (#/recipes/<kind>); Painters is the painter list (#/people), with Takes commissions (#/painters)
// inside it. One + Create menu holds everything you can make, and Everyone / Mine / Saved / Following is a drop-down by the search.
// Chip order: Showcase first (owner's pick), then by total views on the live site (2026-12-01): Palettes, Recipes, Tutorials.
const COMM_TABS=[['all','All','#/recipes'],['desk','Showcase','#/recipes/desk'],['review','Reviews','#/recipes/review'],['palette','Palettes','#/recipes/palette'],['recipe','Recipes','#/recipes/recipe'],['tutorial','Tutorials','#/recipes/tutorial'],['challenge','Challenges','#/recipes/challenge'],['people','Painters','#/people']];
const COMM_NEW=[['📖','Tutorial','A whole model, step by step','#/new',1],['📷','Showcase post','Photos of a model you painted','#/new/desk',1],['⭐','Review','Rate a paint or paint set','#/new/review',1],['🎨','Recipe','One colour, layer by layer','#/new/recipe',1],['🟪','Palette','A set of paints that go together','#/new/palette',1],['🖼','Palette from a photo','Pick paints out of a picture','photo',0],['🎲','Palette challenge','A random palette to paint a model with','#/recipes/challenge',0]];
window.pdCommHead=tab=>commHead(tab);
const createMenu=()=>`<details class="cmk"><summary class="btn pri" title="Make a tutorial, post, recipe or palette">+ Create</summary><div class="cmkl" role="menu">${COMM_NEW.filter(x=>ME||!x[4]).map(([i,t,d,u])=>u==='photo'?(window.pdPhotoPalette?`<button type="button" role="menuitem" data-cphoto><span aria-hidden="true">${i}</span><b>${t}</b><small>${d}</small></button>`:''):`<a role="menuitem" href="${u}"><span aria-hidden="true">${i}</span><b>${t}</b><small>${d}</small></a>`).join('')}${ME?'':'<a role="menuitem" href="#/account"><span aria-hidden="true">👤</span><b>Sign in to post</b><small>Tutorials, models, recipes and palettes</small></a>'}</div></details>`;
// The Commissions button sits beside the heading on every tab, so hiring a painter is always one tap away.
// On phones the chips scroll sideways, so the one that's on is brought into view (Painters sits at the far end).
const chipScroll=()=>setTimeout(()=>document.querySelectorAll('.cchips').forEach(n=>{const a=n.querySelector('a.on');if(a&&n.scrollWidth>n.clientWidth)n.scrollLeft=Math.max(0,a.offsetLeft-(n.clientWidth-a.offsetWidth)/2)}),0);
const commHead=tab=>{const cm=tab==='commissions';if(cm)tab='people';chipScroll();
 return `<div class="chead"><h1>Tutorials &amp; Community</h1>${createMenu()}<a class="btn${cm?' pri':''} cmbtn" href="#/painters"${cm?' aria-current="page"':''} title="Painters you can hire to paint your models">🖌 Commissions</a></div><nav class="cchips" aria-label="Show">${COMM_TABS.map(([k,t,u])=>`<a href="${u}"${k===tab?' class="on"'+(cm?'':' aria-current="page"'):''}>${t}</a>`).join('')}</nav>`};
// + Create menu: closes when you pick something, click elsewhere or press Escape. From a photo opens its pop-up in place.
document.addEventListener('click',e=>{const m=e.target.closest('.cmk');document.querySelectorAll('.cmk[open]').forEach(d=>{if(d!==m)d.open=false});
 if(!m)return;if(e.target.closest('[data-cphoto]')){m.open=false;window.pdPhotoPalette&&pdPhotoPalette()}else if(e.target.closest('a'))m.open=false});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.cmk[open]').forEach(d=>{d.open=false;d.querySelector('summary').focus()})});
/* ---------- Random palette challenge ----------
   The Challenges tab: a random palette from your paints (window.pdChal in app.js picks it), which you can reroll or swap paint by
   paint until you take it on. A taken challenge stays put (in this browser) until you post your finished model or give up.
   Posts are stored like palettes (kind 'challenge', one colour per paint) with the model photo as the cover. */
const CHAL_K='pd-chal';
let CHAL=null;try{CHAL=JSON.parse(localStorage.getItem(CHAL_K))}catch(e){}
if(!CHAL||!Array.isArray(CHAL.items))CHAL=null;
const chalSave=()=>{try{CHAL?localStorage.setItem(CHAL_K,JSON.stringify(CHAL)):localStorage.removeItem(CHAL_K)}catch(e){}};
let chalWant='',chalAll=false;
// The palette as recipe steps: one colour per paint, named by its role.
const chalSteps=c=>c.items.filter(x=>BYKEY.get(x.k)).map(x=>({title:x.r,text:'',image:'',mix:[{k:x.k,parts:1}],recipe:''}));
function chalBox(box){
 if(!window.pdChal){box.hidden=true;return}
 const mineOK=pdChal.enough(),useAll=!mineOK||chalAll;
 if(CHAL&&CHAL.items.some(x=>!BYKEY.get(x.k)))CHAL=null;
 // A palette picked from every paint (before the collection loaded, or signed out) is replaced once your own paints can fill one.
 if(CHAL&&!CHAL.acc&&CHAL.all&&!useAll)CHAL=null;
 if(!CHAL){CHAL=pdChal.make(useAll,chalWant);chalSave()}
 if(!CHAL){box.innerHTML='<p class="s">Not enough paints to build a palette yet. Tick more paints on My paints, or turn on <b>Use every paint</b>.</p>';return}
 const c=CHAL,sc=pdChal.scheme(c.s)||{},acc=!!c.acc,ps=c.items.map(x=>BYKEY.get(x.k));
 const notMine=ME&&OWN?ps.filter(p=>p&&!OWN.has(p.k)).length:0;
 box.innerHTML=`<div class="chh">${pdChal.icon(c.s)}<div><h2>${acc?'Your challenge':'Your random palette'}: ${esc(sc.n||'')}</h2><p class="s">${esc(sc.why||'')}</p></div></div>
 ${stripHTML(c.items.map(x=>[{k:x.k,parts:1}]),'tall')}
 <ol class="chl">${c.items.map((x,i)=>{const p=ps[i];return `<li><span class="lc" style="background:${p?p.h:'#888'}"></span><div><b>${esc(x.r)}</b><span class="chip" data-k="${esc(x.k)}"><i style="background:${p?p.h:'#888'}"></i><span>${p?star(p)+esc(p.n):'Unknown paint'} <span style="color:var(--mut)">${p?esc(GL[p.g]):''}</span></span></span></div>${acc?'':`<button class="btn" type="button" data-sw="${i}" title="Swap for another paint in this role" aria-label="Swap ${esc(x.r)}">🎲<span class="chsw"> Swap</span></button>`}</li>`}).join('')}</ol>
 ${sc.tip?`<p class="s"><b>Tip.</b> ${esc(sc.tip)}</p>`:''}
 <p class="s"><b>The rules.</b> Paint a model using only these paints and mixes of them. Primer, water, mediums and varnish are free. Then post a photo of it below with this palette.</p>
 ${notMine?`<p class="s">${notMine} of these ${notMine===1?'is a paint':'are paints'} you don't own yet (no ★).</p>`:''}
 ${c.all&&!ME?`<p class="s">Picked from every paint. <a href="#/account">Sign in</a> and tick your paints to get palettes from your own collection.</p>`:''}
 ${acc?`<p class="s">Taken on ${fmtDate(c.acc)}.</p><div class="row"><button class="btn" type="button" id="chWheel">Show on the wheel</button>${ME?'<a class="btn pri" href="#/new/challenge">📷 Post my finished model</a>':'<a class="btn" href="#/account">Sign in to post your model</a>'}<button class="btn dan" type="button" id="chQuit">Give up</button></div>`
 :`<div class="row"><button class="btn" type="button" id="chNew">🎲 New palette</button><label class="s">Scheme <select id="chS" class="inp" style="width:auto"><option value="">Any (random)</option>${pdChal.schemes().map(([k,n])=>`<option value="${k}"${k===chalWant?' selected':''}>${esc(n)}</option>`).join('')}</select></label>
  ${ME&&mineOK?`<label class="s"><input type="checkbox" id="chAll"${chalAll?' checked':''}> Use every paint, not only mine</label>`:''}</div>
  <div class="row"><button class="btn pri" type="button" id="chGo">Take the challenge</button><button class="btn" type="button" id="chWheel">Show on the wheel</button></div>`}
 ${ME&&!mineOK&&!acc?'<p class="s">You have fewer than 12 colourful paints ticked, so this palette uses every paint. Tick your paints on <a href="#/paints">My paints</a> to get palettes you can paint straight away.</p>':''}`;
 const re=()=>chalBox(box);
 box.querySelectorAll('.chip[data-k]').forEach(e=>e.onclick=()=>{const p=BYKEY.get(e.dataset.k);if(p)paintLook(p)});
 box.querySelectorAll('[data-sw]').forEach(b=>b.onclick=()=>{if(pdChal.swap(CHAL,+b.dataset.sw)){chalSave();re()}else{b.textContent='No other paint';b.disabled=true}});
 // Look ids up inside this box: the Challenges tab and the wheel's pop-up can both hold one.
 const q=id=>box.querySelector('#'+id),on=(id,f)=>{const e=q(id);if(e)e.onclick=f};
 on('chNew',()=>{CHAL=null;re()});
 const s=q('chS');if(s)s.onchange=()=>{chalWant=s.value;CHAL=null;re()};
 const a=q('chAll');if(a)a.onchange=()=>{chalAll=a.checked;CHAL=null;re()};
 on('chGo',()=>{CHAL.acc=Date.now();chalSave();re()});
 on('chWheel',()=>{const d=box.closest('dialog');if(d)d.close();showOnWheel(CHAL.items.map(x=>x.k),{sel:CHAL.b,sch:CHAL.s})});
 on('chQuit',()=>{const b=q('chQuit');if(!b.dataset.c){b.dataset.c=1;b.textContent='Click again to give up';return}CHAL=null;chalSave();re()})}
// The wheel's 🎲 Challenge button: the same palette in a pop-up, so you never leave the wheel. Links inside it close it.
(()=>{const b=$('chBtn'),d=$('chDlg');if(!b||!d)return;
 b.onclick=()=>{chalBox($('chDlgB'));d.showModal()};
 addEventListener('hashchange',()=>{if(d.open)d.close()})})();
// "Take this challenge" on someone's post: their palette becomes yours.
function chalTake(r){CHAL={s:r.meta?.scheme||'',b:r.steps[0]?.mix[0]?.k,items:r.steps.filter(x=>x.mix[0]).map(x=>({r:x.title||'Colour',t:'',k:x.mix[0].k})),all:true,at:Date.now(),acc:Date.now(),from:r.id};chalSave();rKind='challenge';location.hash='#/recipes/challenge'}
async function renderRecipes(k){
 rKind=['tutorial','recipe','palette','challenge','desk','review'].includes(k)?k:'all';
 // A paint page's See all reviews link: #/recipes/review?paint=<key>
 // A gear page's See all: ?gear=<id>; the /gear list's All gear reviews: ?type=gear.
 const hv=n=>{const x=location.hash.match(new RegExp('[?&]'+n+'=([^&]+)'));try{return x?decodeURIComponent(x[1]):null}catch(e){return null}};
 const hp=hv('paint'),hg=hv('gear'),ht=hv('type');
 if(hp!==null){rPaint=hp;rGear=null;rType=''}if(ht!==null)rType=['paint','set','gear'].includes(ht)?ht:'';
 if(hg!==null){rGear={id:hg,n:'this gear'};rType='gear';rPaint='';gearList().then(L=>{const it=L.items.find(x=>x.id===hg);if(it&&rGear&&rGear.id===hg){rGear.n=it.n;const c=$('rGearN');if(c)c.textContent=it.n}}).catch(()=>{})}
 if(hp!==null||hg!==null||ht!==null)history.replaceState(history.state,'','#/recipes/'+rKind);
 if(rKind!=='review'){rType='';rGear=null}
 if(!ME)rScope='public';
 // Accounts unreachable (e.g. a preview build with no database): keep the chips and the Inspiration palettes, ask to sign in for the rest.
 if(!API){const el=$('v-recipes');el.innerHTML=commHead(rKind)+signInLink('Tutorials, recipes and shared palettes load from painters\' accounts.')+(rKind==='palette'&&window.pdPalGallery?'<section id="rInsp" class="plv"></section>':'');if(rKind==='challenge'){el.insertAdjacentHTML('beforeend','<section id="chalBox" class="panel chal"></section>');chalBox($('chalBox'))}if($('rInsp'))pdPalGallery($('rInsp'));return}
 const el=$('v-recipes'),pp=rPaint&&BYKEY.get(rPaint);
 const T={all:['posts',''],
  tutorial:['tutorials','A whole model, step by step with photos and video. Steps can use recipes.'],
  recipe:['recipes','One colour, layer by layer from base to highlight: bone, purple robes, rusty metal and so on.'],
  palette:['palettes','Palette cards painters have shared, then our themed Inspiration palettes matched to your paints.'],
  desk:['models','Models from painters\' desks: finished, half done or still in grey.'],
  review:['reviews','Painters rate the paints, paint sets, brushes and tools they use, with photos of how it went. <a href="/gear">Browse brushes and gear</a>'],
  challenge:['challenge models','Get a random palette from your own paints, paint a model with only those paints, then post a photo of it.']}[rKind];
 const SC=[['public','Everyone'],['mine','Mine'],['saved','☆ Saved'],['following','Following']].filter(([v])=>v==='public'||(ME&&(v!=='following'||INFO.follows)));
 if(!SC.some(x=>x[0]===rScope))rScope='public';
 el.innerHTML=`${commHead(rKind)}${T[1]?`<p class="s ctl">${T[1]}</p>`:''}
 ${rKind==='challenge'?'<section id="chalBox" class="panel chal"></section><h2 class="rsh">Finished challenges</h2>':''}${rKind==='palette'?'<h2 class="rsh">Shared by painters</h2>':''}
 ${rGear?`<div class="row"><span class="chip" id="rGearC">Reviews of <b id="rGearN">${esc(rGear.n)}</b> <span class="x" title="Show all">×</span></span></div>`:''}
 ${pp?`<div class="row"><span class="chip" id="rPaintC"><i style="background:${pp.h}"></i>${rKind==='review'?'Reviews of':'Using'} ${esc(pp.n)} <span class="x" title="Show all">×</span></span></div>`:''}
 <div class="bar cbar"><input id="rq" type="search" placeholder="Search ${T[0]}" aria-label="Search ${T[0]}">${SC.length>1?`<select id="rScope" class="inp" aria-label="Whose posts">${SC.map(([v,t])=>`<option value="${v}"${v===rScope?' selected':''}>${t}</option>`).join('')}</select>`:''}${rKind==='review'&&!rGear&&!pp?`<select id="rType" class="inp" aria-label="What kind">${[['','Everything'],['paint','Paints'],['set','Paint sets'],['gear','Brushes & gear']].map(([v,t])=>`<option value="${v}"${v===rType?' selected':''}>${t}</option>`).join('')}</select>`:''}${rKind==='review'?`<select id="rSort" class="inp" aria-label="Order">${[['top','Most helpful'],['new','Newest'],['high','Highest rated'],['low','Lowest rated']].map(([v,t])=>`<option value="${v}"${v===rSort?' selected':''}>${t}</option>`).join('')}</select>`:''}</div>
 <div id="rlist" class="${rKind==='desk'?'dwall':'dwall cwall'}"><p class="s">Loading…</p></div><div id="rmore" class="dmore"></div>
 ${rKind==='palette'&&window.pdPalGallery?'<section id="rInsp" class="plv"></section>':''}`;
 if($('rInsp'))pdPalGallery($('rInsp'));
 if($('chalBox'))chalBox($('chalBox'));
 if($('rScope'))$('rScope').onchange=e=>{rScope=e.target.value;renderRecipes(rKind)};
 if($('rSort'))$('rSort').onchange=e=>{rSort=e.target.value;loadPage($('rlist'))};
 if($('rPaintC'))$('rPaintC').onclick=()=>{rPaint='';renderRecipes(rKind)};
 if($('rGearC'))$('rGearC').onclick=()=>{rGear=null;renderRecipes(rKind)};
 if($('rType'))$('rType').onchange=e=>{rType=e.target.value;loadPage($('rlist'))};
 let t=0;$('rq').oninput=()=>{clearTimeout(t);t=setTimeout(()=>loadPage($('rlist')),250)};
 const what=T[0],desk=rKind==='desk';
 const empty=()=>rScope==='mine'?(desk?'You have not posted any models yet. Use + Create to post one.':`You have not posted any ${what} yet. Use + Create to make one.`)
  :rScope==='saved'?'Nothing saved yet. Press ☆ Save on a post to keep it here.'
  :rScope==='following'?`Nothing here yet. <a href="#/people">Find painters</a> and press Follow on their profile to see their new ${desk?'models':'work'} here.`
  :$('rq').value?`No ${what} match that search.`:`No ${what} yet. Be the first to share one.`;
 // A page of posts at a time, newest first; the next page loads as you scroll near the end (or with Show more).
 let off=0,busy=false,more=false,gen=0,obs=null;
 async function loadPage(L,next){const g=next?gen:++gen,M=$('rmore');if(!next){off=0;more=false}else if(busy)return;busy=true;
  try{const d=await api(`/recipes?scope=${rScope}${rKind==='all'?'':'&kind='+rKind}&sort=${rKind==='review'?rSort:'new'}&limit=30&offset=${off}&paint=${encodeURIComponent(rPaint)}${rKind==='review'?`&type=${rType}${rGear?'&gear='+encodeURIComponent(rGear.id):''}`:''}&q=${encodeURIComponent($('rq').value)}`);
   if(g!==gen||!L.isConnected)return;
   const html=d.recipes.map(x=>desk?deskTile(x):cardHTML(x)).join('');
   if(!next)L.innerHTML=html||`<p class="s">${empty()}</p>`;
   else L.insertAdjacentHTML('beforeend',html);
   off+=d.recipes.length;more=!!d.more;
   if(M)M.innerHTML=more?'<button class="btn" type="button" id="rMoreB">Show more</button>':'';
   if($('rMoreB'))$('rMoreB').onclick=()=>loadPage(L,true);
   obs?.disconnect();
   if(more&&M&&'IntersectionObserver' in window){obs=new IntersectionObserver(es=>{if(!L.isConnected)return obs.disconnect();if(es.some(e=>e.isIntersecting))loadPage(L,true)},{rootMargin:'600px'});obs.observe(M)}}
  catch(e){if(!next)L.innerHTML=`<p class="err">${esc(e.message)}</p>`;else if(M)M.innerHTML=`<p class="err">${esc(e.message)}</p>`}
  finally{if(g===gen)busy=false}}
 loadPage($('rlist'))}

/* ---------- photos & video ---------- */
const imgURL=id=>'/api/images/'+encodeURIComponent(id);
// Shrink a photo in the browser (long edge 1600px, JPEG) before uploading, so phone photos upload fast.
// With icon set, crops the middle square and shrinks it to 256px for a profile icon.
// A picture pasted into a writing box goes to the photo button beside it (chat, messages, comments, forum, listings),
// through that button's own upload and limits: the nearest photo button inside the same form, panel, dialog or chat box.
document.addEventListener('paste',e=>{const t=e.target,cd=e.clipboardData;
 if(!cd||!t.matches?.('textarea,input[type=text],input[type=search],input:not([type])'))return;
 const fs=[...cd.files].filter(f=>/^image\//.test(f.type));if(!fs.length)return;
 const stop=t.closest('form,dialog,.panel,#chBox');
 for(let n=t.parentElement;n;n=n.parentElement){const inp=n.querySelector('input[type=file][accept^="image"]:not(:disabled)');
  if(inp){if(!cd.getData('text/plain'))e.preventDefault();const dt=new DataTransfer();fs.forEach(f=>dt.items.add(f));inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));return}
  if(n===stop)return}});
async function uploadPhoto(file,icon){
 if(!/^image\//.test(file.type))throw new Error('Please choose a photo');
 const bmp=await createImageBitmap(file),c=document.createElement('canvas');
 if(icon){const s=Math.min(bmp.width,bmp.height);c.width=c.height=Math.min(256,s);c.getContext('2d').drawImage(bmp,(bmp.width-s)/2,(bmp.height-s)/2,s,s,0,0,c.width,c.height)}
 else{const k=Math.min(1,1600/Math.max(bmp.width,bmp.height));c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height)}
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));
 const r=await fetch('/api/images',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'image/jpeg'},body:blob});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Upload failed');return d.id}
// YouTube and Vimeo links play inside the page; any other link is shown as a plain link.
function videoEmbed(link){
 let m=link.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
 if(m)return `<div class="vid"><iframe src="https://www.youtube-nocookie.com/embed/${m[1]}" title="Video" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>`;
 m=link.match(/vimeo\.com\/(?:video\/)?(\d+)/);
 if(m)return `<div class="vid"><iframe src="https://player.vimeo.com/video/${m[1]}" title="Video" allow="fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
 return `<p>Video / article: <a href="${esc(link)}" target="_blank" rel="noopener nofollow ugc">${esc(link)}</a></p>`}
// Rough preview of a mix: parts-weighted average of the swatches in linear light. Swatches are estimates, so this is too.
function mixColour(mix){
 // Water is left out: it thins the paint rather than changing its colour.
 const ps=mix.map(m=>({p:BYKEY.get(m.k),w:m.parts})).filter(x=>x.p);if(ps.length<2)return null;
 const lin=v=>{v/=255;return v>.04045?Math.pow((v+.055)/1.055,2.4):v/12.92},gam=v=>Math.round(255*(v>.0031308?1.055*Math.pow(v,1/2.4)-.055:12.92*v));
 const W=ps.reduce((a,x)=>a+x.w,0),c=[0,0,0];
 ps.forEach(({p,w})=>[1,3,5].forEach((o,i)=>c[i]+=lin(parseInt(p.h.slice(o,o+2),16))*w/W));
 return '#'+c.map(v=>gam(v).toString(16).padStart(2,'0')).join('')}
function mixHTML(mix){
 if(!mix.length)return'';
 const ratio=mix.length>1?`<b>${mix.map(m=>m.parts).join(':')} mix</b> of `:'';
 const mc=mixColour(mix);
 return `<div class="mix">${ratio}${mix.map(m=>{const p=mixP(m.k),w=p===WATER;return `<span class="chip${w?' wtr':''}" ${w?'':`data-k="${esc(m.k)}"`}><i style="background:${p?p.h:'#888'}"></i>${w?'💧 Water':p?star(p)+esc(p.n):'Unknown paint'}${mix.length>1?` <em>×${m.parts}</em>`:''}${p&&!w?` <span style="color:var(--mut)">${esc(GL[p.g])}</span>`:''}</span>`}).join('')}${mc?`<span class="chip" title="Rough estimate from the swatch colours"><i style="background:${mc}"></i>≈ mixed</span>`:''}</div>`}

// A paint search box; calls onPick(paintKey).
function paintSearch(box,exclude,onPick,water){
 box.innerHTML=`<input class="inp" type="search" placeholder="Add a paint (search name or code)">${OWN.size?'<label class="s"><input type="checkbox"> my paints only</label>':''}<div class="res" hidden></div>`;
 const q=box.querySelector('input[type=search]'),mine=box.querySelector('input[type=checkbox]'),R=box.querySelector('.res');
 const go=()=>{const t=sq(q.value.trim());if(!t){R.hidden=true;return}const ex=exclude();
  const hits=P.filter(p=>!p.mix&&sq(p.n+' '+p.c).includes(t)&&!ex.includes(p.k)&&(!mine?.checked||OWN.has(p.k))).slice(0,30);
  if(water&&!ex.includes(WATER.k)&&/^(wa(t(er?)?)?|thin|dilut)/.test(t))hits.unshift(WATER);
  R.hidden=false;R.innerHTML=hits.map(p=>p===WATER?`<div class="pi" data-k="${WATER.k}"><i style="background:${WATER.h}"></i><span>💧 Water <em>for thinning, washes and glazes</em></span></div>`:`<div class="pi" data-k="${esc(p.k)}"><i style="background:${p.h}"></i>${star(p)}<span>${esc(p.n)} <em>${esc(p.c)} · ${esc(GL[p.g])}</em></span></div>`).join('')||'<div class="s" style="padding:6px">No matches.</div>';
  R.querySelectorAll('[data-k]').forEach(d=>d.onclick=()=>onPick(d.dataset.k))};
 q.oninput=go;if(mine)mine.onchange=go}

/* ---------- views & upvotes ---------- */
const plural=(n,w)=>`${n.toLocaleString()} ${w}${n===1?'':'s'}`;
// Upvote icon: a dropper paint bottle that fills with paint (the "full" ones are filled from the start).
const bottle=full=>`<svg class="pb${full?' full':''}" viewBox="0 0 20 30" aria-hidden="true"><path class="tip" d="M8.5 1.5h3l1 5h-5z"/><rect class="cap" x="5" y="6.5" width="10" height="7" rx="1.5"/><path class="body" d="M4 14.5h12a1.5 1.5 0 0 1 1.5 1.5v10.5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V16a1.5 1.5 0 0 1 1.5-1.5z"/><rect class="paint" x="4.2" y="16" width="11.6" height="10.7" rx="1"/><rect class="lbl" x="5.5" y="19" width="9" height="4.5" rx=".6"/></svg>`;
const statsHTML=r=>`<span title="Upvotes">${bottle(1)} ${r.votes.toLocaleString()}</span> · ${plural(r.views,'view')}`;
// Count a view once per browser session; the server ignores the author's own visits.
function countView(r){
 if(r.visibility!=='public'||(ME&&ME.id===r.author.id))return;
 const k='pd_seen_'+r.id;try{if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,'1')}catch(e){}
 api(`/recipes/${encodeURIComponent(r.id)}/view`,{method:'POST'}).catch(()=>{})}
// Reviews say Helpful in place of Upvote.
const voteWords=r=>r.kind==='review'?['Helpful','Marked helpful']:['Upvote','Upvoted'];
function voteHTML(r,mine){
 if(r.visibility!=='public')return'';
 const n=r.votes.toLocaleString(),[W0,W1]=voteWords(r);
 const btn=mine?`<span class="btn vote" title="Upvotes from other painters" aria-disabled="true">${bottle(1)} ${n}</span>`
  :ME?`<button class="btn vote${r.voted?' on':''}" id="rVote" type="button" aria-pressed="${r.voted}">${bottle()}<span id="rVoteT">${r.voted?W1:W0} · ${n}</span></button>`
  :`<a class="btn vote" href="#/account" title="Sign in to ${W0.toLowerCase()}">${bottle()}${W0} · ${n}</a>`;
 const save=ME?`<button class="btn save${r.saved?' on':''}" id="rSave" type="button" aria-pressed="${r.saved}">${r.saved?'★ Saved':'☆ Save'}</button>`
  :`<a class="btn save" href="#/account" title="Sign in to save">☆ Save</a>`;
 return `<div class="row">${btn}${save}<button class="btn" id="rShare" type="button">Share</button><span class="n">${plural(r.views,'view')}</span><span class="s" id="rShM"></span></div>`}

/* ---------- one recipe / tutorial + comments ---------- */
async function renderRecipe(id){
 const el=$('v-recipe');el.innerHTML='<p class="s">Loading…</p>';
 let d;try{d=await api('/recipes/'+encodeURIComponent(id))}catch(e){el.innerHTML=`<p class="err">${esc(e.message)}</p><a class="bk" href="#/recipes">Back to recipes</a>`;return}
 const r=d.recipe;r.paints=r.paints.filter(k=>k!==WATER.k);const mine=ME&&ME.id===r.author.id,canMod=c=>ME&&(ME.id===c.author.id||mine||ME.admin);
 // A Showcase post reads as photos: the main one, any others under it, then what they wrote and the paints they tagged.
 const rvw=r.kind==='review',dsk=r.kind==='desk',rec=r.kind!=='tutorial'&&!dsk&&!rvw,pal=r.kind==='palette'||r.kind==='challenge',chl=r.kind==='challenge',K=kindOf(r),L=d.linked||{};
 // A recipe reads as one colour: a strip of its layers, then each layer's paints. A tutorial reads as a model, step by step.
 const layersHTML=(ls,cls='',W='Layer')=>`<ol class="layers ${cls}">${ls.map((s,i)=>{const h=layerHex(s.mix);return `<li><span class="lc"${h?` style="background:${h}"`:''}></span><div><b>${esc(s.title||W+' '+(i+1))}</b>${mixHTML(s.mix)}${s.text?`<div class="steps s">${linkify(s.text)}</div>`:''}${s.image?`<a href="${imgURL(s.image)}" target="_blank" data-big="${esc(s.image)}"><img class="ph" src="${imgURL(s.image)}" alt="${esc(s.title||'Layer '+(i+1))}" loading="lazy"></a>`:''}</div></li>`}).join('')}</ol>`;
 const linkHTML=id=>{const l=L[id];return l?`<div class="lrec"><a href="#/recipe/${esc(l.id)}">${stripHTML(l.layers.map(x=>x.mix))}<b>Recipe: ${esc(l.title)}</b> <span class="s">by ${esc(l.author.name)}</span></a>${layersHTML(l.layers,'sm')}</div>`:'<p class="s">This step used a recipe that is no longer shared.</p>'};
 const spec=rvw?d.spec||await revSpec().catch(()=>null):null;
 el.innerHTML=`<p>${dsk?'<a class="bk" href="#/recipes/desk">← Showcase</a>':rvw?'<a class="bk" href="#/recipes/review">← Reviews</a>':'<a class="bk" href="#/recipes">← Community</a>'}</p><h1>${esc(r.title)}</h1>
 <p class="s"><span class="tag ${K.c}">${K.t}</span><span class="tag">${r.visibility==='public'?'Public':'Private'}</span>${chl?chalTags(r.meta):rec||rvw?'':metaTags(r.meta)}by ${who(r.author)} · ${rvw?'':'updated '}${fmtDate(rvw?r.created_at:r.updated_at)}</p>
 ${rvw&&spec?rvTop(r,spec):''}
 ${rvw&&r.body?`<div class="panel"><div class="steps">${linkify(r.body)}</div></div>`:''}
 ${voteHTML(r,mine)}
 ${rec&&r.steps.length?stripHTML(r.steps.map(s=>s.mix),'tall'):''}
 ${r.cover&&!rvw?`<a href="${imgURL(r.cover)}" target="_blank" data-big="${esc(r.cover)}"><img class="ph cover${rec&&!chl?' rcov':''}" src="${imgURL(r.cover)}" alt="${esc(r.title)}"></a>`:''}
 ${dsk&&r.steps.length?`<div class="dgal">${r.steps.filter(s=>s.image).map((s,i)=>`<a href="${imgURL(s.image)}" target="_blank" data-big="${esc(s.image)}"><img class="ph" src="${imgURL(s.image)}" alt="${esc(r.title)}, photo ${i+2}" loading="lazy"></a>`).join('')}</div>`:''}
 ${r.summary&&!dsk&&!rvw?`<p>${linkify(r.summary)}</p>`:''}
 ${dsk&&r.body?`<div class="panel"><div class="steps">${linkify(r.body)}</div></div>`:''}
 ${r.link?videoEmbed(r.link):''}
 ${rec&&r.steps.length?`<div class="panel"><h2>${chl?'The palette they were given':pal?'Colours':'Layers'}</h2>${layersHTML(r.steps,'',pal?'Colour':'Layer')}</div>`:''}
 ${rec&&r.steps.length&&r.paints.every(k=>r.steps.some(s=>s.mix.some(m=>m.k===k)))?(r.paints.length?'<div class="row"><button class="btn" id="rWheel" type="button">Show these paints on the wheel</button>'+(ME?`<a class="btn" href="#/paints?plan=rec:${esc(r.id)}">Plan it with my paints</a>`:'')+(chl&&!mine?'<button class="btn pri" id="rTake" type="button">🎲 Take this challenge</button>':'')+'</div>':'')
  :rvw||(dsk&&!r.paints.length)?'':`<div class="panel"><h2>${rec&&r.steps.length?'Other paints':'Paints used'}</h2><div class="chips" id="rp">${r.paints.map(k=>pchip(k)).join('')||'<span class="s">No paints listed.</span>'}</div>
 ${r.paints.length?'<button class="btn" id="rWheel" type="button">Show these paints on the wheel</button>':''}</div>`}
 ${rec||dsk||rvw?'':r.steps.map((s,i)=>`<div class="panel step"><h2>Step ${i+1}${s.title?' · '+esc(s.title):''}</h2>
  ${s.image?`<a href="${imgURL(s.image)}" target="_blank" data-big="${esc(s.image)}"><img class="ph" src="${imgURL(s.image)}" alt="Step ${i+1}" loading="lazy"></a>`:''}
  ${s.recipe?linkHTML(s.recipe):''}${mixHTML(s.mix)}${s.text?`<div class="steps">${linkify(s.text)}</div>`:''}</div>`).join('')}
 ${r.body&&!dsk&&!rvw?`<div class="panel"><h2>${r.steps.length?'Notes':rec?'How to paint it':'Steps'}</h2><div class="steps">${linkify(r.body)}</div></div>`:''}
 ${rec&&d.usedIn?.length?`<div class="panel"><h2>Used in tutorials</h2><ul class="used">${d.usedIn.map(t=>`<li><a href="#/recipe/${esc(t.id)}">${esc(t.title)}</a></li>`).join('')}</ul></div>`:''}
 ${mine||ME?.admin?`<div class="row">${mine?`<a class="btn" href="#/recipe/${esc(r.id)}/edit">Edit</a>`:''}<button class="btn dan" id="rDel" type="button">Delete</button></div>`:''}
 ${r.visibility==='public'&&!mine?`<p><button class="lnk rpb" type="button" id="rRep">⚑ Report this ${dsk?'post':K.t.toLowerCase()}</button></p>`:''}
 ${r.visibility==='public'?`<div class="panel"><h2>Discussion</h2><div id="cms">${d.comments.map(c=>cmHTML(c,canMod(c))).join('')||'<p class="s" id="nocm">No comments yet.</p>'}</div>
  ${ME?`<label class="f"><span>Add a comment</span><textarea id="cBody" maxlength="2000" style="min-height:70px" class="inp"></textarea></label>${CM_ON()?'<div class="pgal ed mpics" id="cImgs"></div>':''}<div class="row"><button class="btn pri" id="cGo" type="button">Post comment</button>${CM_ON()?`<label class="btn" title="Add photos (up to ${CM_PICS}), or paste one into the comment">📷 Add photo<input type="file" accept="image/*" multiple hidden id="cFile"></label>`:''}<span class="err" id="cErr" role="alert"></span></div>`:signInLink('Registered painters can join the discussion.')}</div>`
  :(mine?'<p class="s">This is private, so only you can see it. Make it public to share it and open the discussion.</p>':'')}`;
 el.querySelectorAll('#rp .chip,.mix .chip[data-k],.rvprod[data-k]').forEach(c=>c.onclick=()=>{const p=BYKEY.get(c.dataset.k);if(p)paintLook(p)});
 // Show on wheel opens the view the post came from: a recipe's layers as a blend, a challenge on its scheme with the main colour
 // picked, a palette or tutorial with its first colour picked.
 if($('rWheel'))$('rWheel').onclick=()=>{const ks=r.steps.map(s=>(s.mix.find(m=>m.k!=='water')||{}).k).filter(Boolean),
  main=chl&&(r.steps.find(s=>/^main$/i.test((s.title||'').split(':')[0].trim()))||{}).mix;
  showOnWheel(r.paints,rec&&!pal&&ks.length>1?{sel:ks[0],blend:ks}:chl?{sel:main&&main[0]?[main[0].k,...ks]:ks,sch:r.meta&&r.meta.scheme}:{sel:ks.length?ks:r.paints})};
 if($('rTake'))$('rTake').onclick=()=>chalTake(r);
 if($('rShare'))$('rShare').onclick=async()=>{const m=await pdShare({title:r.title,text:`${r.title} by ${r.author.name} on The Painters Desk`,url:shareURL(r.id)});$('rShM').textContent=m==='copied'?'Link copied.':m==='fail'?'Could not share here.':''};
 if($('rRep'))$('rRep').onclick=()=>openReport('recipe',r.id,r.title);
 countView(r);
 if($('rSave'))$('rSave').onclick=async()=>{const b=$('rSave');b.disabled=true;
  try{const v=await api(`/recipes/${r.id}/save`,{method:'PUT',body:{on:!r.saved}});r.saved=v.saved;r.voted=v.voted;r.votes=v.votes;
   b.classList.toggle('on',r.saved);b.setAttribute('aria-pressed',r.saved);b.textContent=r.saved?'★ Saved':'☆ Save';showVote()}
  catch(e){b.title=e.message}b.disabled=false};
 function showVote(){const b=$('rVote');if(b){b.classList.toggle('on',r.voted);b.setAttribute('aria-pressed',r.voted);$('rVoteT').textContent=`${voteWords(r)[r.voted?1:0]} · ${r.votes.toLocaleString()}`}}
 if($('rVote'))$('rVote').onclick=async()=>{const b=$('rVote');b.disabled=true;
  try{const v=await api(`/recipes/${r.id}/vote`,{method:'PUT',body:{on:!r.voted}});r.voted=v.voted;r.votes=v.votes;showVote()}
  catch(e){b.title=e.message}b.disabled=false};
 if($('rDel'))$('rDel').onclick=async()=>{if($('rDel').dataset.c){await api('/recipes/'+r.id,{method:'DELETE'});location.hash=dsk?'#/recipes/desk':'#/recipes'}else{$('rDel').dataset.c=1;$('rDel').textContent='Click again to delete for good'}};
 const wireDel=()=>el.querySelectorAll('[data-dc]').forEach(b=>b.onclick=async()=>{await api('/comments/'+b.dataset.dc,{method:'DELETE'});b.closest('.cm').remove()});
 wireDel();
 if($('cGo'))wireComment(r.id,wireDel)}
// Comment box: text and, once the server has comment photos (cmPhotos), up to CM_PICS photos.
// One post at a time: a second click or Ctrl+Enter while the first is still sending does nothing.
const CM_PICS=4,CM_ON=()=>!!(INFO&&INFO.cmPhotos);
function wireComment(rid,wireDel){
 const T=$('cBody'),G=$('cGo'),E=$('cErr'),imgs=[];let up=0,sending=false;
 const draw=()=>{const B=$('cImgs');if(!B)return;
  B.innerHTML=imgs.map((id,i)=>`<div><img src="${imgURL(id)}" alt="Photo ${i+1}"><button class="x" type="button" data-xi="${i}" title="Remove photo" aria-label="Remove photo">×</button></div>`).join('');
  B.querySelectorAll('[data-xi]').forEach(b=>b.onclick=()=>{imgs.splice(+b.dataset.xi,1);draw()})};
 if($('cFile'))$('cFile').onchange=async e=>{const fs=[...e.target.files];e.target.value='';
  for(const f of fs){if(imgs.length>=CM_PICS){E.className='err';E.textContent=`Up to ${CM_PICS} photos a comment.`;break}
   up++;E.className='s';E.textContent='Uploading photo…';
   try{imgs.push(await uploadPhoto(f));draw();E.textContent=''}catch(err){E.className='err';E.textContent=err.message}up--}};
 const post=async()=>{const t=T.value.trim();if(sending||(!t&&!imgs.length))return;
  if(up){E.className='s';E.textContent='Wait for the photo to finish uploading.';return}
  sending=true;G.disabled=true;E.className='err';E.textContent='';
  try{const c=(await api(`/recipes/${rid}/comments`,{method:'POST',body:{body:t,images:imgs}})).comment;$('nocm')?.remove();$('cms').insertAdjacentHTML('beforeend',cmHTML(c,true));T.value='';imgs.length=0;draw();wireDel()}
  catch(e){E.textContent=e.message}sending=false;G.disabled=false};
 G.onclick=post;T.onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();post()}}}
const cmHTML=(c,del)=>`<div class="cm"><div class="who"><b>${who(c.author)}</b> · ${fmtDate(c.created_at)}${del?` <button class="lnk" data-dc="${esc(c.id)}" type="button">delete</button>`:''}</div>${c.body?`<p>${linkify(c.body)}</p>`:''}${c.images&&c.images.length?`<div class="cimgs">${c.images.map((id,i)=>`<a href="${imgURL(id)}" target="_blank" rel="noopener" data-big="${esc(id)}"><img src="${imgURL(id)}" alt="Photo ${i+1}" loading="lazy"></a>`).join('')}</div>`:''}</div>`;

/* ---------- create / edit ---------- */
const STEP_NAMES=['Prime','Zenithal','Base coat','Wash / shade','Layer','Highlight','Edge highlight','Glaze','Drybrush','Details','Freehand','Weathering','Basing','Varnish'];
const LAYER_NAMES=['Base','Shade','Wash','Recess','Mid tone','Layer','Highlight','Edge highlight','Glaze','Drybrush'];
// Recipes a tutorial step can use: yours and saved ones up front, public ones as you type. Each is {id,title,author,cols}.
const recPick=l=>({id:l.id,title:l.title,author:l.author,layers:l.layers.map(x=>x.mix||x)});
async function renderEdit(id,kind){
 const el=$('v-edit');
 if(!ME){el.innerHTML=kind==='desk'?'<h1>Post a model</h1>'+signInLink('Models you post are kept on your account and shown on your profile.'):'<h1>New '+kind+'</h1>'+signInLink(KIND[kind].t+'s are saved to your account.');return}
 let r={kind,title:'',summary:'',body:'',link:'',paints:[],steps:[],cover:'',meta:{},visibility:'private'},REC={};
 if(id){try{const d=await api('/recipes/'+encodeURIComponent(id));r=d.recipe;Object.values(d.linked||{}).forEach(l=>REC[l.id]=recPick(l))}catch(e){el.innerHTML=`<p class="err">${esc(e.message)}</p>`;return}}
 else if(NMM_DRAFT){r={...r,...NMM_DRAFT,steps:(NMM_DRAFT.steps||[]).map(x=>({...x,mix:pdExpandMix(x.mix||[])}))};NMM_DRAFT=null} // a ramp or recipe started from the wheel
 if(!id&&kind==='challenge'){if(!CHAL){el.innerHTML='<h1>Post your challenge model</h1><p class="s">You don\'t have a challenge palette yet. <a href="#/recipes/challenge">Get one on the Challenges tab</a>.</p>';return}
  r={...r,steps:chalSteps(CHAL),meta:{scheme:CHAL.s},visibility:'public'}}
 if(!id&&kind==='desk')r.visibility='public';
 r.meta={level:'',time:'',model:'',...(r.meta||{})};
 const steps=r.steps.length?r.steps.map(s=>({recipe:'',...s,mix:s.mix.map(m=>({...m}))})):[{title:'',text:'',image:'',mix:[],recipe:''}];
 let cover=r.cover,busy=0;
 // Paints listed before steps existed (or outside any step) are kept as "other paints".
 const inSteps=new Set(steps.flatMap(s=>s.mix.map(m=>m.k)));let extra=r.paints.filter(k=>!inSteps.has(k));
 // Paints that came in with a linked recipe aren't "other paints"; the server adds them back from the recipe.
 const fromRec=new Set(Object.values(REC).flatMap(l=>l.layers.flat().map(m=>m.k)));extra=extra.filter(k=>!fromRec.has(k));
 const back=id?'#/recipe/'+esc(id):'#/recipes';
 // My recipes and saved recipes, for the "use a recipe" picker. Loaded the first time it opens.
 let myRecs=null;const loadMine=async()=>{if(myRecs)return myRecs;
  const [a,b]=await Promise.all(['mine','saved'].map(sc=>api(`/recipes?scope=${sc}&kind=recipe`).then(d=>d.recipes).catch(()=>[])));
  const seen=new Set();return myRecs=[...a,...b].filter(x=>!seen.has(x.id)&&seen.add(x.id)&&x.id!==id)};

 function draw(){const pal=r.kind==='palette',rec=r.kind==='recipe'||pal,T=KIND[r.kind].t.toLowerCase();
 el.innerHTML=`<p><a class="bk" href="${back}">← Back</a></p><h1>${id?'Edit':'New'} ${T}</h1><div class="panel">
 <div class="f"><span>What are you making?</span><div class="kpick">
  <label class="${rec&&!pal?'on':''}"><input type="radio" name="eKind" value="recipe"${rec&&!pal?' checked':''}><b><span class="tag trec">Recipe</span> One colour</b><small>The paints for one look, like bone or purple robes, as a short list of layers from base to highlight.</small></label>
  <label class="${rec?'':'on'}"><input type="radio" name="eKind" value="tutorial"${rec?'':' checked'}><b><span class="tag ttut">Tutorial</span> A whole model</b><small>Step by step with photos and video. A step can use one of your recipes.</small></label>
  <label class="${pal?'on':''}"><input type="radio" name="eKind" value="palette"${pal?' checked':''}><b><span class="tag tpal">Palette</span> Colours of a photo</b><small>A set of paints for a scene, artwork or mood. From a photo on the colour wheel fills one in for you.</small></label></div></div>
 <label class="f"><span>Title</span><input type="text" id="eTitle" maxlength="120" placeholder="${pal?'e.g. Desert sunset':rec?'e.g. Weathered bone':'e.g. Painting a Space Marine captain'}"></label>
 <label class="f"><span>Short summary</span><input type="text" id="eSum" maxlength="300" placeholder="${pal?'e.g. Warm dusk colours for a desert army':rec?'e.g. Warm bone for skulls, horns and parchment':'What this is for'}"></label>
 <div class="f"><span>${pal?'The photo it comes from (optional, shown on the card)':rec?'Photo of the colour on a model (optional)':'Main photo (the finished model)'}</span><div id="eCover"></div></div>
 ${rec?'':`<div class="row tmeta"><label class="f"><span>Level</span><select id="eLevel"><option value="">Any</option>${Object.entries(LEVEL).map(([k,t])=>`<option value="${k}">${t}</option>`).join('')}</select></label>
  <label class="f"><span>Time it takes</span><input type="text" id="eTime" maxlength="40" placeholder="e.g. 3 hours"></label>
  <label class="f"><span>Model or army</span><input type="text" id="eModel" maxlength="120" placeholder="e.g. Ultramarines captain"></label></div>
 <label class="f"><span>Video link (optional; YouTube and Vimeo play in the page)</span><input type="url" id="eLink" maxlength="500" placeholder="https://youtube.com/watch?v=…"></label>`}</div>
 <h2 style="font-size:16px;margin-top:16px">${pal?'Colours':rec?'Layers':'Steps'}</h2><p class="s">${pal?'One colour per paint, e.g. Sky, Sand, Shadow. A colour can also be a mix of paints with their ratio.':rec?'One layer per paint stage, in painting order, e.g. Base, Shade, Highlight. Add the paints with their ratio (add Water to show thinning).':'One step per stage, e.g. Base coat, then Edge highlight. Pick a recipe for a step, or add the paints you used with their ratio (add Water to show thinning, e.g. 1:2 for a glaze), a photo of the result, and any details.'}</p>
 ${rec?'<div id="eStrip"></div>':''}<div id="eSteps"></div><button class="btn" id="eAdd" type="button">+ Add ${pal?'colour':rec?'layer':'step'}</button>${pal&&window.pdWheelPick?' <button class="btn" id="eWpk" type="button">🎡 Pick colours from the wheel</button>':''}
 <div class="panel" style="margin-top:14px"><div class="f"><span>Other paints used (not in a ${pal?'colour':rec?'layer':'step'})</span><div id="eX"></div></div>
 <label class="f"><span>Notes (optional)</span><textarea id="eBody" maxlength="20000" style="min-height:90px" placeholder="Anything else: brushes, tips, thinning"></textarea></label>
 <div class="f"><span>Who can see it</span><label><input type="radio" name="eVis" value="private"> Private, only me</label><br><label><input type="radio" name="eVis" value="public"> Public, anyone can view and registered users can comment</label></div>
 <div class="row"><button class="btn pri" id="eSave" type="button">Save</button><a class="btn" href="${back}">Cancel</a><span class="err" id="eErr"></span></div></div>
 <datalist id="stepNames">${(pal?[]:rec?LAYER_NAMES:STEP_NAMES).map(n=>`<option value="${n}">`).join('')}</datalist>`;
 const bind=(eid,get,set)=>{const e=$(eid);if(e){e.value=get();e.oninput=e.onchange=()=>set(e.value)}};
 bind('eTitle',()=>r.title,v=>r.title=v);bind('eSum',()=>r.summary,v=>r.summary=v);bind('eBody',()=>r.body,v=>r.body=v);bind('eLink',()=>r.link,v=>r.link=v);
 bind('eLevel',()=>r.meta.level,v=>r.meta.level=v);bind('eTime',()=>r.meta.time,v=>r.meta.time=v);bind('eModel',()=>r.meta.model,v=>r.meta.model=v);
 el.querySelector(`input[name=eVis][value=${r.visibility}]`).checked=true;
 el.querySelectorAll('input[name=eVis]').forEach(x=>x.onchange=()=>r.visibility=x.value);
 el.querySelectorAll('input[name=eKind]').forEach(x=>x.onchange=()=>{r.kind=x.value;draw()});
 photoSlot($('eCover'),()=>cover,v=>cover=v,rec?'Add photo':'Add main photo');
 // The photo picked in From a photo stays on the device until the painter chooses to add it here.
 if(pal&&!cover&&window.pdPhotoFile){const b=document.createElement('button');b.type='button';b.className='btn';b.textContent='Add the photo you used';$('eCover').querySelector('.row').prepend(b);
  b.onclick=async()=>{b.disabled=true;b.textContent='Uploading…';busy++;try{cover=await uploadPhoto(window.pdPhotoFile);busy--;draw()}catch(e){busy--;b.textContent=e.message}}}
 drawExtra();drawSteps();
 $('eAdd').onclick=()=>{steps.push({title:'',text:'',image:'',mix:[],recipe:''});drawSteps();$('eSteps').lastElementChild.querySelector('[data-f=title]').focus()};
 // Palette: each paint picked on the wheel becomes a colour, filling blank colours first (30 steps at most, as the server allows).
 if($('eWpk'))$('eWpk').onclick=()=>{const blank=x=>!x.mix.length&&!x.title.trim()&&!x.text.trim()&&!x.image;
  pdWheelPick({title:'Pick colours for your palette',have:steps.flatMap(x=>x.mix.map(m=>m.k)),max:30-steps.filter(x=>!blank(x)).length,
   add:ks=>{ks.forEach(k=>{const e=steps.find(blank);if(e)e.mix.push({k,parts:1});else steps.push({title:'',text:'',image:'',mix:[{k,parts:1}],recipe:''})});drawSteps()}})};
 $('eSave').onclick=save}

 // A photo slot: shows the picture with Replace/Remove, or an upload button.
 function photoSlot(box,get,set,label){
  const draw=()=>{const v=get();box.innerHTML=(v?`<img class="ph" src="${imgURL(v)}" alt="">`:'')+`<div class="row"><label class="btn">${v?'Replace photo':label}<input type="file" accept="image/*" hidden></label>${v?'<button class="btn dan" type="button" data-rm>Remove</button>':''}<span class="s" data-st></span></div>`;
   box.querySelector('input').onchange=async e=>{const f=e.target.files[0];if(!f)return;const st=box.querySelector('[data-st]');st.textContent='Uploading…';busy++;
    try{set(await uploadPhoto(f));draw()}catch(err){st.textContent=err.message;st.className='err'}busy--};
   const rm=box.querySelector('[data-rm]');if(rm)rm.onclick=()=>{set('');draw()}};
  draw()}

 function drawExtra(){const box=$('eX');box.innerHTML=`<div class="chips">${extra.map(k=>pchip(k,1)).join('')}</div><div></div>`;
  box.querySelectorAll('.x').forEach(x=>x.onclick=()=>{extra=extra.filter(k=>k!==x.closest('.chip').dataset.k);drawExtra()});
  paintSearch(box.lastElementChild,()=>extra,k=>{if(extra.length<(r.kind==='desk'?40:60))extra.push(k);drawExtra();box.querySelector('input[type=search]').focus()})}

 // The recipe slot on a tutorial step: the chosen recipe as a strip, or a search over your, saved and public recipes.
 function recSlot(box,s){
  const l=s.recipe&&REC[s.recipe];
  if(s.recipe){box.innerHTML=`<div class="lrec ed">${l?stripHTML(l.layers):''}<b>Recipe: ${l?esc(l.title):'(not available)'}</b>${l?` <span class="s">by ${esc(l.author.name)}</span>`:''} <button class="btn dan" type="button" data-rr>Remove</button></div>`;
   box.querySelector('[data-rr]').onclick=()=>{s.recipe='';drawSteps()};return}
  box.innerHTML=`<button class="btn" type="button" data-ro>Use a recipe</button>`;
  box.querySelector('[data-ro]').onclick=async()=>{
   box.innerHTML=`<input class="inp" type="search" placeholder="Search your, saved and public recipes"><div class="res"><p class="s" style="padding:6px 10px">Loading…</p></div>`;
   const q=box.querySelector('input'),R=box.querySelector('.res');q.focus();
   const mine=await loadMine();let t=0;
   const show=list=>{R.innerHTML=list.length?list.slice(0,30).map(x=>`<div class="pi rpi" data-rid="${esc(x.id)}">${stripHTML(x.layers||[])}<span><b>${esc(x.title)}</b> <em>${esc(x.author.name)}</em></span></div>`).join('')
     :`<p class="s" style="padding:6px 10px">${q.value?'No recipes match.':'You have no recipes yet. Make one from + New recipe, or search public ones.'}</p>`;
    R.querySelectorAll('[data-rid]').forEach(e=>e.onclick=()=>{const x=list.find(y=>y.id===e.dataset.rid);REC[x.id]=recPick(x);s.recipe=x.id;if(!s.title)s.title=x.title;drawSteps()})};
   const go=async()=>{const v=q.value.trim().toLowerCase(),own=mine.filter(x=>!v||x.title.toLowerCase().includes(v));
    let pub=[];if(v.length>1)try{pub=(await api(`/recipes?kind=recipe&q=${encodeURIComponent(v)}&limit=30`)).recipes.filter(x=>x.id!==id&&!own.some(y=>y.id===x.id))}catch(e){}
    show([...own,...pub])};
   q.oninput=()=>{clearTimeout(t);t=setTimeout(go,200)};go()}}

 function drawSteps(){const S=$('eSteps'),pal=r.kind==='palette',rec=r.kind==='recipe'||pal,W=pal?'Colour':rec?'Layer':'Step';
  if(rec){$('eStrip').innerHTML=stripHTML(steps.map(s=>s.mix),'tall')}
  S.innerHTML=steps.map((s,i)=>`<div class="panel step" data-i="${i}"><div class="row" style="margin:0">${rec?`<span class="lc" style="background:${layerHex(s.mix)||'transparent'}"></span>`:''}<b>${W} ${i+1}</b><span style="flex:1"></span>
   <button class="btn" type="button" data-mv="-1" ${i?'':'disabled'} title="Move up">↑</button><button class="btn" type="button" data-mv="1" ${i<steps.length-1?'':'disabled'} title="Move down">↓</button><button class="btn dan" type="button" data-del title="Remove ${W.toLowerCase()}">✕</button></div>
   <label class="f"><span>${W} name</span><input type="text" list="stepNames" maxlength="80" data-f="title" placeholder="${pal?'e.g. Sky':rec?'e.g. Base':'e.g. Base coat'}"></label>
   ${rec?'':'<div class="f"><span>Recipe for this step (optional)</span><div data-rec></div></div>'}
   <div class="f"><span>${!rec&&s.recipe?'Other paints in this step':'Paints and mix ratio'}</span><div class="mixed">${s.mix.map((m,j)=>{const p=mixP(m.k);return `<div class="mrow"><i style="background:${p?p.h:'#888'}"></i><span>${p===WATER?'💧 Water <em>for thinning</em>':p?esc(p.n)+' <em>'+esc(GL[p.g])+'</em>':'Unknown paint'}</span><input type="number" min="1" max="20" value="${m.parts}" data-parts="${j}" title="Parts" aria-label="Parts"><span class="s">part${m.parts>1?'s':''}</span><span class="x" data-rmix="${j}" title="Remove">×</span></div>`}).join('')}</div>
    ${s.mix.length>1?`<p class="s" data-ratio>Ratio ${s.mix.map(m=>m.parts).join(':')}</p>`:''}<div data-ps></div>${s.mix.length<8&&window.pdWheelPick?'<button class="btn" type="button" data-wpk title="Choose paints by colour on a colour wheel">🎡 Pick from wheel</button> ':''}${s.mix.some(m=>m.k===WATER.k)||s.mix.length>=8?'':'<button class="btn" type="button" data-water title="Add water to show a thinning ratio, e.g. 1:2 paint to water for a glaze">+ 💧 Water</button>'}</div>
   <label class="f"><span>${rec?'Tip (optional)':'Details'}</span><textarea maxlength="4000" data-f="text" style="min-height:${rec?44:70}px" placeholder="${rec?'e.g. Thin coats, only on the raised edges':'e.g. Two thin coats, thinned with a drop of medium'}"></textarea></label>
   ${!rec||s.image?`<div class="f"><span>Photo of this ${W.toLowerCase()}</span><div data-ph></div></div>`:''}</div>`).join('');
  S.querySelectorAll('.step').forEach(box=>{const i=+box.dataset.i,s=steps[i];
   box.querySelectorAll('[data-f]').forEach(inp=>{inp.value=s[inp.dataset.f];inp.oninput=()=>s[inp.dataset.f]=inp.value});
   box.querySelectorAll('[data-parts]').forEach(inp=>inp.oninput=()=>{s.mix[+inp.dataset.parts].parts=Math.min(20,Math.max(1,+inp.value||1));const rt=box.querySelector('[data-ratio]');if(rt)rt.textContent='Ratio '+s.mix.map(m=>m.parts).join(':');if(rec)$('eStrip').innerHTML=stripHTML(steps.map(s=>s.mix),'tall')});
   box.querySelectorAll('[data-rmix]').forEach(x=>x.onclick=()=>{s.mix.splice(+x.dataset.rmix,1);drawSteps()});
   box.querySelectorAll('[data-mv]').forEach(b=>b.onclick=()=>{const j=i+ +b.dataset.mv;[steps[i],steps[j]]=[steps[j],steps[i]];drawSteps()});
   box.querySelector('[data-del]').onclick=()=>{steps.splice(i,1);if(!steps.length)steps.push({title:'',text:'',image:'',mix:[],recipe:''});drawSteps()};
   paintSearch(box.querySelector('[data-ps]'),()=>s.mix.map(m=>m.k),k=>{if(s.mix.length<8)s.mix.push({k,parts:1});drawSteps();S.querySelector(`.step[data-i="${i}"] [data-ps] input[type=search]`).focus()},true);
   const wp=box.querySelector('[data-wpk]');if(wp)wp.onclick=()=>pdWheelPick({title:`Pick paints for ${W.toLowerCase()} ${i+1}`,have:s.mix.map(m=>m.k),max:8-s.mix.length,add:ks=>{ks.forEach(k=>{if(s.mix.length<8)s.mix.push({k,parts:1})});drawSteps()}});
   const wb=box.querySelector('[data-water]');if(wb)wb.onclick=()=>{s.mix.push({k:WATER.k,parts:1});drawSteps();S.querySelector(`.step[data-i="${i}"] [data-parts="${s.mix.length-1}"]`).focus()};
   const rs=box.querySelector('[data-rec]');if(rs)recSlot(rs,s);
   const ph=box.querySelector('[data-ph]');if(ph)photoSlot(ph,()=>s.image,v=>s.image=v,'Add photo')})}

 // A challenge post: the palette is fixed (it's what the painter was given), so the form only asks for the photo and a few words.
 function drawChal(){const sc=window.pdChal&&pdChal.scheme(r.meta.scheme);
  el.innerHTML=`<p><a class="bk" href="${id?back:'#/recipes/challenge'}">← Back</a></p><h1>${id?'Edit your':'Post your'} challenge model</h1><div class="panel">
  <h2 style="font-size:16px">The palette you were given${sc?': '+esc(sc.n):''}</h2>${stripHTML(r.steps.map(s=>s.mix),'tall')}
  <div class="chips">${r.steps.map(s=>s.mix[0]?pchip(s.mix[0].k):'').join('')}</div>
  <div class="f"><span>Photo of your finished model (needed)</span><div id="eCover"></div></div>
  <label class="f"><span>Title</span><input type="text" id="eTitle" maxlength="120" placeholder="e.g. Triadic challenge: plague knight"></label>
  <label class="f"><span>Model or army</span><input type="text" id="eModel" maxlength="120" placeholder="e.g. Stormcast Liberator"></label>
  <label class="f"><span>A few words (optional)</span><input type="text" id="eSum" maxlength="300" placeholder="e.g. The highlight was the hardest part"></label>
  <label class="f"><span>How you used the paints (optional)</span><textarea id="eBody" maxlength="20000" style="min-height:90px" placeholder="Which paint went where, any mixes, what you would change"></textarea></label>
  <div class="f"><span>Who can see it</span><label><input type="radio" name="eVis" value="public"> Public, in Community › Challenges</label><br><label><input type="radio" name="eVis" value="private"> Private, only me</label></div>
  <div class="row"><button class="btn pri" id="eSave" type="button">${id?'Save':'Post it'}</button><a class="btn" href="${id?back:'#/recipes/challenge'}">Cancel</a><span class="err" id="eErr"></span></div></div>`;
  const bind=(eid,get,set)=>{const e=$(eid);e.value=get();e.oninput=()=>set(e.value)};
  bind('eTitle',()=>r.title,v=>r.title=v);bind('eSum',()=>r.summary,v=>r.summary=v);bind('eBody',()=>r.body,v=>r.body=v);bind('eModel',()=>r.meta.model||'',v=>r.meta.model=v);
  el.querySelector(`input[name=eVis][value=${r.visibility}]`).checked=true;
  el.querySelectorAll('input[name=eVis]').forEach(x=>x.onchange=()=>r.visibility=x.value);
  el.querySelectorAll('.chip[data-k]').forEach(c=>c.onclick=()=>{const p=BYKEY.get(c.dataset.k);if(p)paintLook(p)});
  photoSlot($('eCover'),()=>cover,v=>cover=v,'Add photo');
  $('eSave').onclick=async()=>{const er=$('eErr');if(busy){er.textContent='Please wait for the photo to finish uploading.';return}
   if(!cover){er.textContent='Add a photo of your finished model first.';return}
   $('eSave').disabled=true;er.textContent='';
   const b={kind:'challenge',title:r.title.trim()||`${sc?sc.n:'Random palette'} challenge`,summary:r.summary,body:r.body,link:'',cover,
    meta:{scheme:r.meta.scheme||'',model:r.meta.model||''},steps:r.steps,paints:[],visibility:r.visibility};
   try{const d=await api(id?'/recipes/'+id:'/recipes',{method:id?'PUT':'POST',body:b});if(!id){CHAL=null;chalSave()}showSaved('#/recipe/'+d.recipe.id,id)}
   catch(e){er.textContent=e.message;$('eSave').disabled=false}}}
 async function save(){if(busy){$('eErr').textContent='Please wait for photos to finish uploading.';return}
  $('eSave').disabled=true;$('eErr').textContent='';
  const rec=r.kind!=='tutorial';
  // A recipe or palette keeps no video, tutorial extras or recipe links (the server drops them too).
  const b={kind:r.kind,title:r.title,summary:r.summary,body:r.body,link:rec?'':r.link.trim(),cover,meta:rec?{}:r.meta,
   steps:steps.map(s=>({title:s.title,text:s.text,image:s.image,mix:s.mix,recipe:rec?'':s.recipe})),paints:extra,visibility:r.visibility};
  try{const d=await api(id?'/recipes/'+id:'/recipes',{method:id?'PUT':'POST',body:b});RFOR.clear();showSaved('#/recipe/'+d.recipe.id,id)}
  catch(e){$('eErr').textContent=e.message;$('eSave').disabled=false}}

 // Showcase: only a photo is needed. Up to 6 photos (the first leads), and an optional title, model, description and paint tags.
 const DESK_MAX=6;let dph=r.kind==='desk'||r.kind==='review'?[r.cover,...r.steps.map(s=>s.image)].filter(Boolean):[];
 function drawDesk(){const bk=id?back:'#/recipes/desk';
  el.innerHTML=`<p><a class="bk" href="${bk}">← Back</a></p><h1>${id?'Edit your post':'Post a model'}</h1><p class="s">Show something from your desk: a finished model, one still in progress, a whole army. Only the photo is needed; everything else is up to you.</p><div class="panel">
  <div class="f"><span>Photos (the first one leads, up to ${DESK_MAX})</span><div id="dPh"></div></div>
  <label class="f"><span>Title (optional)</span><input type="text" id="eTitle" maxlength="120" placeholder="e.g. Finally finished my warboss"></label>
  <label class="f"><span>Model or army (optional)</span><input type="text" id="eModel" maxlength="120" placeholder="e.g. Ork Warboss"></label>
  <label class="f"><span>Description (optional)</span><textarea id="eBody" maxlength="20000" style="min-height:90px" placeholder="How you painted it, what you'd do differently, anything you like"></textarea></label>
  <div class="f"><span>Paints you used (optional)</span><div id="eX"></div></div>
  <div class="f"><span>Who can see it</span><label><input type="radio" name="eVis" value="public"> Public, in Community › Showcase and on your profile</label><br><label><input type="radio" name="eVis" value="private"> Private, only me</label></div>
  <div class="row"><button class="btn pri" id="eSave" type="button">${id?'Save':'Post it'}</button><a class="btn" href="${bk}">Cancel</a><span class="err" id="eErr"></span></div></div>`;
  const bind=(eid,get,set)=>{const e=$(eid);e.value=get();e.oninput=()=>set(e.value)};
  bind('eTitle',()=>r.title,v=>r.title=v);bind('eBody',()=>r.body,v=>r.body=v);bind('eModel',()=>r.meta.model||'',v=>r.meta.model=v);
  el.querySelector(`input[name=eVis][value=${r.visibility}]`).checked=true;
  el.querySelectorAll('input[name=eVis]').forEach(x=>x.onchange=()=>r.visibility=x.value);
  drawExtra();drawPh();
  $('eSave').onclick=async()=>{const er=$('eErr');if(busy){er.textContent='Please wait for the photos to finish uploading.';return}
   if(!dph.length){er.textContent='Add a photo of your model first.';return}
   $('eSave').disabled=true;er.textContent='';
   const t=r.body.trim().replace(/\s+/g,' '),sum=t.length>300?t.slice(0,297).replace(/\s+\S*$/,'')+'…':t;
   const b={kind:'desk',title:r.title.trim(),summary:sum,body:r.body,link:'',cover:dph[0],meta:{model:r.meta.model||''},
    steps:dph.slice(1).map(image=>({title:'',text:'',image,mix:[]})),paints:extra,visibility:r.visibility};
   try{const d=await api(id?'/recipes/'+id:'/recipes',{method:id?'PUT':'POST',body:b});showSaved('#/recipe/'+d.recipe.id,id)}
   catch(e){er.textContent=e.message;$('eSave').disabled=false}}}
 // The photo row: each photo with ◀ ▶ to change the order and × to take it off, then Add photos (several at once is fine).
 function drawPh(){const box=$('dPh');if(!box)return;
  box.innerHTML=`<div class="dphs">${dph.map((p,i)=>`<div class="dph"><img src="${imgURL(p)}" alt="Photo ${i+1}">${i?'':'<span class="dn">Main</span>'}<div class="dphb">${i?`<button type="button" class="btn sm" data-mv="${i}" data-d="-1" title="Move earlier">◀</button>`:''}${i<dph.length-1?`<button type="button" class="btn sm" data-mv="${i}" data-d="1" title="Move later">▶</button>`:''}<button type="button" class="btn sm dan" data-rm="${i}" title="Remove">×</button></div></div>`).join('')}</div>
  <div class="row">${dph.length<DESK_MAX?`<label class="btn${dph.length?'':' pri'}">📷 ${dph.length?'Add more photos':'Add photos'}<input type="file" accept="image/*" multiple hidden></label>`:''}<span class="s" data-st></span></div>`;
  box.querySelectorAll('[data-mv]').forEach(b=>b.onclick=()=>{const i=+b.dataset.mv,j=i+ +b.dataset.d;[dph[i],dph[j]]=[dph[j],dph[i]];drawPh()});
  box.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{dph.splice(+b.dataset.rm,1);drawPh()});
  const inp=box.querySelector('input[type=file]');if(inp)inp.onchange=async e=>{const fs=[...e.target.files].slice(0,DESK_MAX-dph.length),st=box.querySelector('[data-st]');if(!fs.length)return;
   busy++;let err='';inp.disabled=true;
   for(const[n,f]of fs.entries()){st.className='s';st.textContent=`Uploading ${fs.length>1?(n+1)+' of '+fs.length:''}…`;try{dph.push(await uploadPhoto(f))}catch(x){err=x.message}}
   busy--;drawPh();if(err){const s2=$('dPh').querySelector('[data-st]');s2.className='err';s2.textContent=err}}}
 // Review: 1 what (a paint, or a boxed set), 2 stars and optional detail ratings, 3 photos, 4 headline, details, quick tags.
 // A paint page's Write a review link opens it with the paint picked (#/new/review?paint=<key>).
 async function drawReview(){let spec;try{spec=await revSpec()}catch(e){el.innerHTML=`<p class="err">${esc(e.message)}</p>`;return}
  const m=r.meta;m.aspects={...(m.aspects||{})};m.tags=[...(m.tags||[])];m.used=[...(m.used||[])];m.had=m.had||'';
  // A paint or gear page's Write a review: #/new/review?paint=<key>, ?gear=<id> or ?type=gear (the /gear list).
  const hp=n=>{const x=location.hash.match(new RegExp('[?&]'+n+'=([^&]+)'));try{return x?decodeURIComponent(x[1]):''}catch(e){return ''}};
  if(!id){const k=hp('paint');if(BYKEY.get(k))r.paints=[k];r.visibility='public';const g=hp('gear');
   if(g){try{const it=(await gearList()).items.find(x=>x.id===g);if(it)m.gear={id:it.id,n:it.n,b:it.b,c:it.c,...(it.pending?{pending:1}:{})}}catch(e){}}}
  let type=m.gear?'gear':m.set?'set':!id&&hp('type')==='gear'?'gear':'paint',dupe=null,gCat='';const bk=id?back:'#/recipes/review';
  el.innerHTML=`<p><a class="bk" href="${bk}">← Back</a></p><h1>${id?'Edit your review':'Write a review'}</h1><div class="panel rvform">
  <section class="rvst1"><h2><span class="rvn">1</span>What are you reviewing?</h2><div class="rvseg" role="radiogroup" aria-label="Product type">${[['paint','A paint'],['set','A paint set'],['gear','A brush or tool']].map(([v,t])=>`<button type="button" role="radio" data-ty="${v}">${t}</button>`).join('')}</div><div id="rvP"></div><p class="s" id="rvDupe" hidden></p></section>
  <section><h2><span class="rvn">2</span>Your rating</h2><div class="rvsp" id="rvStars" role="radiogroup" aria-label="Stars"></div><p class="s" id="rvStarL"></p>
   <details class="rvdet" open><summary>Rate the details (optional)</summary><div id="rvAsp"></div></details></section>
  <section><h2><span class="rvn">3</span>Photos <span class="s">optional, up to ${DESK_MAX}: the pot, a swatch, a model</span></h2><div id="dPh"></div></section>
  <section><h2><span class="rvn">4</span>Tell other painters about it</h2>
   <label class="f"><span>Headline</span><input type="text" id="eTitle" maxlength="120" placeholder="e.g. Covers grey in two thin coats"></label>
   <label class="f"><span>Details (optional)</span><textarea id="eBody" maxlength="20000" style="min-height:110px" placeholder="What you painted, what it went over, how you thinned it, anything you'd warn someone about"></textarea></label>
   <div class="f"><span>Quick tags (optional)</span><div class="rvchips" id="rvTags"></div></div>
   <div class="f" id="rvUsedF"><span>I used it for (optional)</span><div class="rvchips" id="rvUsed"></div></div>
   <label class="f"><span>I've had it for</span><select id="rvHad" class="inp"><option value="">Not saying</option>${spec.had.map(([k,t])=>`<option value="${k}">${esc(t)}</option>`).join('')}</select></label>
   <div class="f"><span>Who can see it</span><label><input type="radio" name="eVis" value="public"> Public, in Community › Reviews, on its own page and on your profile</label><br><label><input type="radio" name="eVis" value="private"> Private, only me</label></div></section>
  <div class="row"><button class="btn pri" id="eSave" type="button">${id?'Save':'Post review'}</button><a class="btn" href="${bk}">Cancel</a><span class="err" id="eErr" role="alert"></span></div></div>`;
  const prod=()=>type==='set'?(m.set&&m.set.n?{set:m.set}:null):type==='gear'?(m.gear&&m.gear.id?{gear:m.gear}:null):(r.paints[0]&&BYKEY.get(r.paints[0])?{k:r.paints[0]}:null);
  const prodP=pr=>rvProd({paints:pr.k?[pr.k]:[],meta:pr.set?{set:pr.set}:pr.gear?{gear:pr.gear}:{}});
  const same=(a,b)=>!!a&&!!b&&(a.k?a.k===b.k:a.gear&&b.gear?a.gear.id===b.gear.id:false);
  // Already reviewed this paint or gear? Point to that review instead of letting them write a second one.
  async function checkDupe(){const D=$('rvDupe');dupe=null;D.hidden=true;const pr=prod();if(!pr||pr.set)return;
   try{const x=(await api(`/recipes?scope=mine&kind=review&${pr.k?'paint='+encodeURIComponent(pr.k):'gear='+encodeURIComponent(pr.gear.id)}&limit=5`)).recipes.find(y=>y.id!==id&&(pr.gear||!(y.meta||{}).set));
    if(x&&same(prod(),pr)){dupe=x;D.hidden=false;D.innerHTML=`You've already reviewed this. <a href="#/recipe/${esc(x.id)}/edit">Edit that review</a> instead.`}}catch(e){}}
  function drawProd(){el.querySelectorAll('[data-ty]').forEach(b=>{b.setAttribute('aria-checked',b.dataset.ty===type);b.classList.toggle('on',b.dataset.ty===type)});
   const box=$('rvP'),pr=prod();$('rvUsedF').hidden=type==='gear';
   if(pr){const P=prodP(pr);
    box.innerHTML=`<div class="rvpick">${P.gear?`<span class="rvbig gic">${P.ic}</span>`:`<span class="rvbig" style="background:${P.h}"></span>`}<span><b>${esc(P.n)}</b><span class="s">${esc(P.sub)}</span></span>${pr.k&&OWN.has(pr.k)||pr.gear&&MYG&&MYG.has(pr.gear.id)?'<span class="rvown">✓ In your collection</span>':''}<button class="btn sm" type="button" id="rvChg">Change</button></div>${pr.gear&&pr.gear.pending?'<p class="s">You suggested this. Until it\'s checked and added to the list, your review shows only to you.</p>':''}`;
    $('rvChg').onclick=()=>{if(type==='set')m.set=null;else if(type==='gear')m.gear=null;else r.paints=[];drawProd();drawAsp()};return}
   if(type==='gear'){drawGear(box);return}
   if(type==='paint'){paintSearch(box,()=>[],k=>{r.paints=[k];drawProd();checkDupe()});box.querySelector('input[type=search]').placeholder=`Search ${P.length.toLocaleString()} paints by name or code`;return}
   box.innerHTML=`<input class="inp" type="search" id="rvSQ" placeholder="Search ${SG_SETS.length} boxed sets by name, code or brand"><div class="res" id="rvSR" hidden></div>`;
   const q=$('rvSQ'),R=$('rvSR');q.oninput=()=>{const w=sq(q.value.trim()).split(/\s+/).filter(Boolean);if(!w.length){R.hidden=true;return}
    const hits=SG_SETS.filter(x=>{const h=sq([x.n,x.c||'',x.b].join(' '));return w.every(t=>h.includes(t))}).slice(0,30);R.hidden=false;
    R.innerHTML=hits.map(x=>`<div class="pi" data-si="${SG_SETS.indexOf(x)}"><i style="background:${BYKEY.get(sgSetPaints(x)[0]?.k)?.h||'#999'}"></i><span>${esc(x.n)} <em>${esc(x.b.split(' / ')[0])}${x.c?' · '+esc(x.c):''} · ${sgSetPaints(x).length} paints</em></span></div>`).join('')||'<div class="s" style="padding:6px">No sets match.</div>';
    R.querySelectorAll('[data-si]').forEach(d=>d.onclick=()=>{const x=SG_SETS[+d.dataset.si];m.set={n:x.n,b:x.b,c:x.c||''};drawProd()})};q.focus()}
  // Gear: kind chips, a search box and the list, with "Not listed? Suggest it" for anything missing.
  async function drawGear(box){box.innerHTML='<p class="s">Loading the gear list…</p>';let L;try{L=await gearList()}catch(e){box.innerHTML=`<p class="err">${esc(e.message)}</p>`;return}
   if(type!=='gear'||prod())return;
   box.innerHTML=`<div class="rvchips" id="rvGC">${[['','All'],...L.cats.map(([k,t,i])=>[k,i+' '+t])].map(([k,t])=>`<button type="button" data-gc="${k}" class="${k===gCat?'on':''}" aria-pressed="${k===gCat}">${esc(t)}</button>`).join('')}</div>
    <input class="inp" type="search" id="rvGQ" placeholder="Search ${L.items.length} brushes and tools by name or brand"><div class="res" id="rvGR"></div>
    ${L.suggest?`<p class="s">Not listed? <button type="button" class="btn sm" id="rvGS">Suggest it</button></p><div class="rvgf" id="rvGF" hidden><label class="f"><span>Name</span><input class="inp" id="rvGN" maxlength="100" placeholder="e.g. Series 7 Miniature"></label><label class="f"><span>Brand</span><input class="inp" id="rvGB" maxlength="60" placeholder="e.g. Winsor & Newton"></label><label class="f"><span>Kind</span><select class="inp" id="rvGK">${L.cats.map(([k,t])=>`<option value="${k}"${k===gCat?' selected':''}>${esc(t)}</option>`).join('')}</select></label><div class="row"><button class="btn pri sm" type="button" id="rvGA">Add and review it</button><span class="err" id="rvGE" role="alert"></span></div><p class="s">It's checked before it shows to everyone. Your review stays visible only to you until then.</p></div>`:'<p class="s">Not listed? Tell us with the Feedback button and we\'ll add it.</p>'}`;
   const pick=it=>{m.gear={id:it.id,n:it.n,b:it.b,c:it.c,...(it.pending?{pending:1}:{})};drawProd();drawAsp();checkDupe()};
   const list=()=>{const w=sq($('rvGQ').value.trim()).split(/\s+/).filter(Boolean);
    const hits=L.items.filter(x=>(!gCat||x.c===gCat)&&w.every(t=>sq(x.n+' '+x.b).includes(t))).sort((a,b)=>(a.b+a.n).localeCompare(b.b+b.n)).slice(0,60);
    $('rvGR').innerHTML=hits.map(x=>`<div class="pi" data-gi="${esc(x.id)}"><i class="gic">${(GEAR_C[x.c]||GEAR_C.other)[1]}</i><span>${esc(x.n)} <em>${esc(x.b)}${x.pending?' · waiting for approval':''}</em></span></div>`).join('')||'<div class="s" style="padding:6px">Nothing matches. Suggest it below.</div>';
    $('rvGR').querySelectorAll('[data-gi]').forEach(d=>d.onclick=()=>pick(L.items.find(x=>x.id===d.dataset.gi)))};
   $('rvGQ').oninput=list;list();
   $('rvGC').onclick=e=>{const b=e.target.closest('[data-gc]');if(!b)return;gCat=b.dataset.gc;$('rvGC').querySelectorAll('button').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});if($('rvGK')&&gCat)$('rvGK').value=gCat;list()};
   if($('rvGS'))$('rvGS').onclick=()=>{$('rvGF').hidden=false;$('rvGN').value=$('rvGQ').value.trim();$('rvGN').focus()};
   if($('rvGA'))$('rvGA').onclick=async()=>{const b=$('rvGA'),E=$('rvGE');E.textContent='';b.disabled=true;
    try{const d=await api('/gear',{method:'POST',body:{n:$('rvGN').value,b:$('rvGB').value,c:$('rvGK').value}});GEAR_L=null;pick(d.item)}catch(e){E.textContent=e.message;b.disabled=false}}}
  // The star buttons are made once; hovering only recolours them, so a tap always lands on the button it started on.
  $('rvStars').innerHTML=[1,2,3,4,5].map(i=>`<button type="button" role="radio" aria-label="${i} star${i>1?'s':''}" data-st="${i}">★</button>`).join('');
  function drawStars(n){$('rvStars').querySelectorAll('button').forEach((b,i)=>{b.classList.toggle('on',i<n);b.setAttribute('aria-checked',i+1===m.rating)});$('rvStarL').textContent=n?`${n} · ${spec.stars[n]}`:'Tap a star'}
  function drawAsp(){const S={...spec[type]};if(type==='gear')S.tags=S.tags.filter(t=>!t[3]||(m.gear&&t[3].includes(m.gear.c)));
   Object.keys(m.aspects).forEach(k=>{if(!S.aspects.some(a=>a[0]===k))delete m.aspects[k]});m.tags=m.tags.filter(k=>S.tags.some(t=>t[0]===k));
   $('rvAsp').innerHTML=S.aspects.map(([k,l,h])=>`<div class="rvasp"><span><b>${esc(l)}</b>${h?`<em>${esc(h)}</em>`:''}</span><span class="rvdots" data-a="${k}">${[1,2,3,4,5].map(i=>`<button type="button" data-v="${i}" class="${m.aspects[k]===i?'on':''}" aria-label="${esc(l)} ${i} of 5" aria-pressed="${m.aspects[k]===i}">${i}</button>`).join('')}</span></div>`).join('');
   $('rvTags').innerHTML=S.tags.map(([k,l,pro])=>`<button type="button" class="${pro?'pro':'con'}${m.tags.includes(k)?' on':''}" data-tg="${k}" aria-pressed="${m.tags.includes(k)}">${pro?'+':'−'} ${esc(l)}</button>`).join('')}
  $('rvUsed').innerHTML=spec.used.map(([k,l])=>`<button type="button" class="${m.used.includes(k)?'on':''}" data-us="${k}" aria-pressed="${m.used.includes(k)}">${esc(l)}</button>`).join('');
  el.querySelectorAll('[data-ty]').forEach(b=>b.onclick=()=>{if(type===b.dataset.ty)return;type=b.dataset.ty;drawProd();drawAsp();checkDupe()});
  $('rvStars').onclick=e=>{const b=e.target.closest('[data-st]');if(b){m.rating=+b.dataset.st;drawStars(m.rating)}};
  $('rvStars').onmouseover=e=>{const b=e.target.closest('[data-st]');if(b)drawStars(+b.dataset.st)};$('rvStars').onmouseleave=()=>drawStars(m.rating||0);
  $('rvAsp').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;const k=b.parentNode.dataset.a,v=+b.dataset.v;if(m.aspects[k]===v)delete m.aspects[k];else m.aspects[k]=v;
   b.parentNode.querySelectorAll('button').forEach(x=>{const on=+x.dataset.v===m.aspects[k];x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)})};
  const tog=(a,k)=>{const i=a.indexOf(k);if(i<0)a.push(k);else a.splice(i,1)};
  $('rvTags').onclick=e=>{const b=e.target.closest('[data-tg]');if(b){tog(m.tags,b.dataset.tg);b.classList.toggle('on');b.setAttribute('aria-pressed',b.classList.contains('on'))}};
  $('rvUsed').onclick=e=>{const b=e.target.closest('[data-us]');if(b){tog(m.used,b.dataset.us);b.classList.toggle('on');b.setAttribute('aria-pressed',b.classList.contains('on'))}};
  const bind=(eid,get,set)=>{const e=$(eid);e.value=get();e.oninput=e.onchange=()=>set(e.value)};
  bind('eTitle',()=>r.title,v=>r.title=v);bind('eBody',()=>r.body,v=>r.body=v);bind('rvHad',()=>m.had,v=>m.had=v);
  el.querySelector(`input[name=eVis][value=${r.visibility}]`).checked=true;el.querySelectorAll('input[name=eVis]').forEach(x=>x.onchange=()=>r.visibility=x.value);
  drawProd();drawStars(m.rating||0);drawAsp();drawPh();checkDupe();
  $('eSave').onclick=async()=>{const er=$('eErr'),pr=prod();
   if(!pr){er.textContent=type==='set'?'Pick the paint set you are reviewing.':type==='gear'?'Pick the brush or tool you are reviewing.':'Pick the paint you are reviewing.';return}
   if(dupe){er.textContent="You've already reviewed this. Edit that review instead.";return}
   if(!m.rating){er.textContent='Give it a rating from 1 to 5 stars.';$('rvStars').querySelector('button').focus();return}
   if(busy){er.textContent='Please wait for the photos to finish uploading.';return}
   $('eSave').disabled=true;er.textContent='';
   const t=r.body.trim().replace(/\s+/g,' '),sum=t.length>300?t.slice(0,297).replace(/\s+\S*$/,'')+'…':t,P=prodP(pr);
   const b={kind:'review',title:r.title.trim()||P.n,summary:sum,body:r.body,link:'',cover:dph[0]||'',steps:dph.slice(1).map(image=>({title:'',text:'',image,mix:[]})),
    paints:pr.k?[pr.k]:[],meta:{rating:m.rating,aspects:m.aspects,tags:m.tags,used:pr.gear?[]:m.used,had:m.had,...(pr.set?{set:pr.set}:{}),...(pr.gear?{gear:{id:pr.gear.id}}:{})},visibility:r.visibility};
   try{const d=await api(id?'/recipes/'+id:'/recipes',{method:id?'PUT':'POST',body:b});showSaved('#/recipe/'+d.recipe.id,id)}
   catch(e){er.textContent=e.message;$('eSave').disabled=false}}}
 if(r.kind==='challenge')drawChal();else if(r.kind==='desk')drawDesk();else if(r.kind==='review')drawReview();else draw()}

/* ---------- community photos of a paint ---------- */
// Tutorial step photos (steps that mix the paint), Showcase models, challenge entries and other public posts that use
// the paint, from /api/paint-photos (worker/photos.js). Small copies load from /photos/<id>/s, only when scrolled to.
const PFOR=new Map(),PH_KIND={review:'Review',tutorial:'Tutorial',desk:'Showcase',challenge:'Challenge',palette:'Palette',recipe:'Recipe'};
function paintPhotosInto(el,k,name,o={}){
 if(!API||!el)return;const box=document.createElement('div');box.className='mt pphs';box.hidden=true;
 if(o.before)el.insertBefore(box,o.before);else el.appendChild(box);
 const show=list=>{if(!box.isConnected||!list.length)return;box.hidden=false;
  box.innerHTML=`<${o.h||'h2'}>Painted with ${esc(name)}</${o.h||'h2'}><ul class="ppstrip">${list.map(x=>`<li><a class="ppimg" href="#/recipe/${esc(x.post)}" title="${esc(x.title)}"><img src="/photos/${esc(x.img)}/s" alt="${esc(name+' on '+x.title+(x.step?', '+x.step:'')+', by '+x.author)}" loading="lazy" decoding="async"></a><b><a href="#/recipe/${esc(x.post)}">${esc(x.title)}</a></b><em>${PH_KIND[x.kind]||'Post'}${x.step?': '+esc(x.step):''} · <a href="#/u/${esc(x.author_id)}">${esc(x.author)}</a></em></li>`).join('')}</ul>`;
  if(o.onGo)box.querySelectorAll('a').forEach(a=>a.addEventListener('click',o.onGo))};
 if(PFOR.has(k)){show(PFOR.get(k));return}
 api('/paint-photos?paint='+encodeURIComponent(k)).then(d=>{PFOR.set(k,d.photos||[]);show(d.photos||[])}).catch(()=>box.remove())}

/* ---------- wheel: recipes using the selected paint ---------- */
// The wheel's side panel calls this after showing a paint. Results are cached per paint, so redraws don't refetch.
const RFOR=new Map();
window.pdRecipesFor=p=>{
 if(!API)return;const el=$('sel');if(!el)return;
 if(!p.mix)paintPhotosInto(el,p.k,p.n);
 const box=document.createElement('div');box.className='mt rfor';el.appendChild(box);
 const show=list=>{if(!box.isConnected)return;
  box.innerHTML=`<h2>Recipes using this paint</h2>${list.length?`<div class="rcl">${list.slice(0,6).map(r=>`<a class="rcm" href="#/recipe/${esc(r.id)}">${stripHTML(r.layers||[])}<b>${esc(r.title)}</b><span>${esc(r.author.name)} · ${bottle(1)} ${r.votes}</span></a>`).join('')}</div>`:'<p class="s">No public recipes use this paint yet.</p>'}
  ${list.length>6?`<button type="button" data-rall>See all ${list.length}</button>`:''}${ME?'<button type="button" data-rnew>+ New recipe with this paint</button>':''}`;
  const a=box.querySelector('[data-rall]');if(a)a.onclick=()=>{rScope='public';rKind='recipe';rPaint=p.k;location.hash='#/recipes/recipe'};
  const n=box.querySelector('[data-rnew]');if(n)n.onclick=()=>{NMM_DRAFT={kind:'recipe',title:'',steps:[{title:'Base',text:'',image:'',mix:[{k:p.k,parts:1}]}]};location.hash='#/new/recipe'}};
 if(RFOR.has(p.k)){show(RFOR.get(p.k));return}
 box.innerHTML='<h2>Recipes using this paint</h2><p class="s">Loading…</p>';
 api(`/recipes?kind=recipe&paint=${encodeURIComponent(p.k)}&limit=100`).then(d=>{RFOR.set(p.k,d.recipes);show(d.recipes)}).catch(()=>box.remove())};

/* ---------- commission painters ---------- */
// Painters who take commissions list themselves from their account page. The list lives under Recipes & tutorials,
// and each painter's listing (photos, prices, links, message form) shows at the top of their public profile.
const linkLabel=l=>l.replace(/^https?:\/\/(www\.)?/i,'').replace(/\/$/,'');
const openTag=c=>c.open?'<span class="tag topen">Taking commissions</span>':'<span class="tag">Commissions closed</span>';
let cmOpen=false;
async function renderPainters(){
 const el=$('v-painters');
 el.innerHTML=`${commHead('commissions')}
 <div class="row"><a class="btn" href="#/people">All painters</a><a class="btn pri" href="#/painters" aria-current="page">🖌 Takes commissions</a></div>
 <p class="s ctl">Painters who'll paint your models for you. Open a painter to see their work, prices and tutorials, and send them a message. Agreements, payment and shipping are between you and the painter: The Painters Desk doesn't take part or check painters.</p>
 <div class="row"><label><input type="checkbox" id="cmOpen"${cmOpen?' checked':''}> Only painters taking commissions now</label><span class="sp" style="flex:1"></span><a class="btn${ME?' pri':''}" href="#/account?commission">${ME?'List yourself as a painter':'Sign in to list yourself'}</a></div>
 <div class="bar"><input id="cmq" type="search" placeholder="Search names, styles and descriptions"></div><div id="cmlist" class="cards"><p class="s">Loading…</p></div>`;
 $('cmOpen').onchange=e=>{cmOpen=e.target.checked;load()};
 let t=0;$('cmq').oninput=()=>{clearTimeout(t);t=setTimeout(load,250)};
 const card=p=>`<a class="card pcard" href="#/u/${esc(p.id)}">${p.photos[0]?`<img class="thumb" src="${imgURL(p.photos[0])}" alt="" loading="lazy">`:''}
  ${p.photos.length>1?`<div class="pmini">${p.photos.slice(1,5).map(id=>`<img src="${imgURL(id)}" alt="" loading="lazy">`).join('')}</div>`:''}
  <h3>${avHTML(p)}${esc(p.name)}</h3>${openTag(p)}${p.tutorials?`<span class="tag ttut">${p.tutorials} tutorial${p.tutorials===1?'':'s'}</span>`:''}
  ${p.styles?`<div class="n"><b>Styles:</b> ${esc(p.styles)}</div>`:''}${p.price?`<div class="n"><b>Prices:</b> ${esc(p.price)}</div>`:''}
  <div class="s pclip">${esc(p.pitch)}</div></a>`;
 async function load(){const L=$('cmlist');
  try{const d=await api(`/painters?open=${cmOpen?1:0}&q=${encodeURIComponent($('cmq').value)}`);
   L.innerHTML=d.painters.map(card).join('')||`<p class="s">${$('cmq').value||cmOpen?'No painters match.':'No commission painters listed yet. Paint for others? List yourself from your account page.'}</p>`}
  catch(e){L.innerHTML=`<p class="err">${esc(e.message)}</p>`}}
 load()}

// The listing panel at the top of a public profile.
function commissionHTML(c,p,mine){
 return `<div class="panel cmp"><h2>Commissions ${openTag(c)}</h2>
 ${c.pitch?`<div class="steps">${linkify(c.pitch)}</div>`:''}
 <dl class="cmf">${c.styles?`<dt>Styles</dt><dd>${linkify(c.styles)}</dd>`:''}${c.price?`<dt>Prices</dt><dd>${linkify(c.price)}</dd>`:''}${c.turnaround?`<dt>Turnaround</dt><dd>${linkify(c.turnaround)}</dd>`:''}</dl>
 ${c.photos.length?`<div class="pgal">${c.photos.map(id=>`<a href="${imgURL(id)}" target="_blank" rel="noopener" data-big="${esc(id)}"><img src="${imgURL(id)}" alt="Painted by ${esc(p.name)}" loading="lazy"></a>`).join('')}</div>`:''}
 <div class="row">${mine?'<a class="btn" href="#/account?commission">Edit your listing</a>':c.contact?(ME?`<button class="btn pri" type="button" id="cmMsg">✉ Message ${esc(p.name)}</button>`:`<a class="btn pri" href="#/account">Sign in to message ${esc(p.name)}</a>`):''}
 ${c.links.map(l=>`<a class="btn" href="${esc(l)}" target="_blank" rel="noopener nofollow ugc">${socialSvg(socialOf(l))}${esc(linkLabel(l))} ↗</a>`).join('')}</div>
 <p class="s">Agreements, payment and shipping are between you and the painter. The Painters Desk doesn't take part or check painters.</p></div>`}

// The message form: sent to the painter's email with Reply-To set to the sender's, so neither address is shown here.
let CMTO=null;
function openMessage(p){const D=$('cmDlg');CMTO=p;$('cmForm').reset();$('cmErr').textContent='';$('cmBody').hidden=false;$('cmSend').hidden=false;$('cmSend').disabled=false;$('cmNo').textContent='Cancel';$('cmDone').hidden=true;
 $('cmWho').textContent=p.name;$('cmMe').textContent=ME.email||'';D.showModal();$('cmText').focus()}
$('cmNo').onclick=()=>$('cmDlg').close();
$('cmForm').onsubmit=async e=>{e.preventDefault();$('cmErr').textContent='';$('cmSend').disabled=true;
 try{await api('/painters/'+encodeURIComponent(CMTO.id)+'/message',{method:'POST',body:{message:$('cmText').value,website:$('cmWeb').value}});
  $('cmBody').hidden=true;$('cmSend').hidden=true;$('cmDone').hidden=false;$('cmNo').textContent='Close';$('cmNo').focus()}
 catch(err){$('cmErr').textContent=err.message;$('cmSend').disabled=false}};

// Account page: the painter's own listing. Photos upload straight away (with the usual checks) and are kept on Save.
const CM_PHOTOS=12,CM_ISSUE={mail:'The site can\'t send email yet, so the message form is hidden for now.',noemail:'Add an email to your account (under Signing in) so messages can reach you.',unconfirmed:'Confirm your email (under Signing in) so messages can reach you.'};
async function commissionPanel(){
 const box=$('cmP');let d;try{d=await api('/me/commission')}catch(e){box.innerHTML=`<h2>Commission painting</h2><p class="err">${esc(e.message)}</p>`;return}
 if(d.unavailable){box.hidden=true;return}
 const c=d.commission||{listed:false,open:true,pitch:'',styles:'',price:'',turnaround:'',links:[],photos:[],contact:true};
 let photos=[...c.photos],busy=0;
 box.innerHTML=`<h2>Commission painting</h2><p class="s">Paint for other people? List yourself in <a href="#/painters">Commission painters</a>. Your listing shows on your public profile with photos of your work, and people can message you through the site (your email isn't shown to them).</p>
 <p><label><input type="checkbox" id="cmL"${c.listed?' checked':''}> <b>List me as a commission painter</b></label></p>
 <p><label><input type="checkbox" id="cmO"${c.open?' checked':''}> Taking new commissions right now</label></p>
 <label class="f"><span>About your commissions</span><textarea id="cmPi" maxlength="1500" style="min-height:100px" placeholder="What you paint, the standard you paint to, how to order, whether you build and prime models…"></textarea></label>
 <div class="tmeta row"><label class="f"><span>Styles</span><input type="text" id="cmS" maxlength="200" placeholder="e.g. tabletop, display, NMM, armies"></label>
 <label class="f"><span>Prices</span><input type="text" id="cmPr" maxlength="200" placeholder="e.g. from £8 a 28mm infantry model"></label>
 <label class="f"><span>Turnaround</span><input type="text" id="cmT" maxlength="100" placeholder="e.g. 2 to 4 weeks"></label></div>
 <div class="f"><span>Photos of your work (up to ${CM_PHOTOS}; the first one leads your card)</span><div id="cmPh"></div></div>
 <label class="f"><span>Links (optional, one per line, up to 4: shop, Instagram, website)</span><textarea id="cmLk" maxlength="1300" style="min-height:70px" placeholder="https://"></textarea></label>
 <p><label><input type="checkbox" id="cmC"${c.contact?' checked':''}> Let people message me through the site</label></p>
 <p class="s">Messages are emailed to you with the sender's email as the reply address, so you can answer them straight from your inbox. They'll see your email once you reply.${d.contactIssue?' <b>'+esc(CM_ISSUE[d.contactIssue])+'</b>':''}</p>
 <div class="row"><button class="btn pri" id="cmSave" type="button">Save listing</button>${c.listed?'<a class="btn" href="#/u/'+esc(ME.id)+'">See it on your profile</a>':''}<span class="s" id="cmM"></span></div>`;
 // 'Taking new commissions' only means something once you're listed, so it's greyed out until then.
 {const L=$('cmL'),O=$('cmO'),dim=()=>{O.disabled=!L.checked;O.closest('label').style.opacity=L.checked?'':'.5'};L.addEventListener('change',dim);dim()}
 $('cmPi').value=c.pitch;$('cmS').value=c.styles;$('cmPr').value=c.price;$('cmT').value=c.turnaround;$('cmLk').value=c.links.join('\n');
 const msg=(t,err)=>{$('cmM').className=err?'err':'s';$('cmM').textContent=t};
 const draw=()=>{const ph=$('cmPh');
  ph.innerHTML=`<div class="pgal ed">${photos.map((id,i)=>`<div><img src="${imgURL(id)}" alt=""><button type="button" class="x" data-rm="${i}" title="Remove" aria-label="Remove photo">×</button>${i?`<button type="button" class="lnk" data-first="${i}">Make first</button>`:''}</div>`).join('')}</div>
  ${photos.length<CM_PHOTOS?'<label class="btn">Add photos<input type="file" accept="image/*" multiple hidden></label>':''} <span class="s" data-st></span>`;
  ph.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{photos.splice(+b.dataset.rm,1);draw();msg('Press Save listing to keep this change.')});
  ph.querySelectorAll('[data-first]').forEach(b=>b.onclick=()=>{photos.unshift(...photos.splice(+b.dataset.first,1));draw();msg('Press Save listing to keep this change.')});
  const inp=ph.querySelector('input[type=file]');
  if(inp)inp.onchange=async e=>{const fs=[...e.target.files].slice(0,CM_PHOTOS-photos.length),st=ph.querySelector('[data-st]');busy++;
   for(const f of fs){st.className='s';st.textContent='Uploading…';try{photos.push(await uploadPhoto(f));draw()}catch(err){draw();const s2=$('cmPh').querySelector('[data-st]');s2.className='err';s2.textContent=err.message;break}}
   busy--;if(!$('cmPh').querySelector('[data-st]').textContent)msg('Press Save listing to keep the new photos.')}};
 draw();
 $('cmSave').onclick=async()=>{if(busy){msg('Please wait for the photos to finish uploading.',1);return}
  $('cmSave').disabled=true;msg('Saving…');
  try{await api('/me/commission',{method:'PUT',body:{listed:$('cmL').checked,open:$('cmO').checked,pitch:$('cmPi').value,styles:$('cmS').value,price:$('cmPr').value,turnaround:$('cmT').value,
    links:$('cmLk').value.split(/\s*\n\s*/).map(s=>s.trim()).filter(Boolean),photos,contact:$('cmC').checked}});
   await commissionPanel();msg($('cmL').checked?'Saved. You\'re listed in Commission painters.':'Saved. You\'re not listed.')}
  catch(e){msg(e.message,1);$('cmSave').disabled=false}};
 if(/commission/.test(location.hash))box.scrollIntoView({block:'start'})}

/* ---------- reports & moderation ---------- */
// A photo a moderator hid or deleted answers 404: drop it (and the link around it) instead of showing a broken image.
document.addEventListener('error',e=>{const i=e.target;if(i.tagName==='IMG'&&/\/api\/images\//.test(i.src)&&!i.closest('#v-admin')){const a=i.closest('a[target],.dtile');(a||i).hidden=true}},true);
// The Report button on public recipes, tutorials, palettes and profiles. Anyone can report, signed in or not.
let REP=null;
function openReport(kind,id,name){const D=$('rpDlg'),F=$('rpForm');REP={kind,id};F.reset();
 $('rpErr').textContent='';$('rpBody').hidden=false;$('rpSend').hidden=false;$('rpSend').disabled=false;$('rpNo').textContent='Cancel';$('rpDone').hidden=true;
 $('rpWhat').textContent=kind==='user'?`the profile of ${name}`:kind==='message'?`this message from ${name}`:kind==='forum'?`a post in "${name}"`:kind==='chat'?`a chat message in ${name}`:`"${name}"`;D.showModal()}
$('rpNo').onclick=()=>$('rpDlg').close();
$('rpForm').onsubmit=async e=>{e.preventDefault();const F=$('rpForm');$('rpErr').textContent='';$('rpSend').disabled=true;
 try{await api('/reports',{method:'POST',body:{kind:REP.kind,id:REP.id,reason:F.rpReason.value,note:$('rpNote').value,website:$('rpWeb').value}});
  $('rpBody').hidden=true;$('rpSend').hidden=true;$('rpDone').hidden=false;$('rpNo').textContent='Close';$('rpNo').focus()}
 catch(err){$('rpErr').textContent=err.message;$('rpSend').disabled=false}};

// Admin: open reports and the newest photos. A photo can be hidden (and shown again) or deleted; an account can be blocked.
const SCAN={ok:'',unchecked:'<span class="tag warn" title="The automatic check could not run on this photo">not checked</span>','':'<span class="tag" title="Uploaded before the automatic check">before checks</span>'};
async function renderAdmin(){
 const el=$('v-admin');
 if(!ME?.admin){el.innerHTML='<h1>Moderation</h1><p class="s">Admins only.</p>';return}
 el.innerHTML='<h1>Moderation</h1><p class="s">Loading…</p>';
 let d,G;try{[d,G]=await Promise.all([api('/admin/moderation'),api('/admin/gear').catch(()=>null)])}catch(e){el.innerHTML=`<h1>Moderation</h1><p class="err">${esc(e.message)}</p>`;return}
 const pers=u=>u?`<a href="#/u/${esc(u.id)}">${esc(u.name)}</a>${u.blocked?' <span class="tag dang">blocked</span>':''}${u.unconfirmed?' <span class="tag">email not confirmed</span>':''}`:'';
 const blockBtn=u=>u&&u.id!==ME.id&&u.name!=='(deleted account)'?`<button class="btn sm${u.blocked?'':' dan'}" type="button" data-blk="${esc(u.id)}" data-on="${u.blocked?0:1}">${u.blocked?'Unblock':'Block'} ${esc(u.name)}</button>`:'';
 const where=w=>w.type==='message'?(w.kind==='feedback'?`<a href="#/inbox/${esc(w.id)}/team">feedback conversation</a>`:'private message'):w.type==='chat'?`chat message in <a href="#/chat/${esc(w.id)}?m=${esc(w.msg)}"># ${esc(w.title)}</a>`:w.type==='forum'?`forum thread <a href="#/forum/t/${esc(w.id)}">${esc(w.title)}</a>`:w.type==='icon'?`<a href="#/u/${esc(w.id)}">profile icon</a>`:w.type==='backlog'?`backlog photo: ${esc(w.title)} (<a href="#/u/${esc(w.id)}">owner</a>)`:w.type==='portfolio'?`<a href="#/u/${esc(w.id)}">commission portfolio</a>`:w.type==='swatch'?`painted swatch of ${w.id?`<a href="${esc(w.id)}#swatches">${esc(w.title)}</a>`:esc(w.title)}`:`<a href="#/recipe/${esc(w.id)}">${esc(w.title)}</a> <span class="s">(${esc(w.kind)}, ${esc(w.visibility)})</span>`;
 const imgCard=i=>`<div class="mimg${i.hidden?' hid':''}" data-img="${esc(i.id)}"><a href="${imgURL(i.id)}" target="_blank"><img src="${imgURL(i.id)}" alt="" loading="lazy"></a>
  <div class="s">${i.hidden?'<span class="tag dang">hidden</span>':''}${SCAN[i.scan]??''} ${pers(i.user)} · ${fmtDate(i.created_at)}</div>
  <div class="s">${i.used.length?'Used in '+i.used.map(where).join(', '):'Not used anywhere yet'}</div>
  <div class="row"><button class="btn sm" type="button" data-hide="${i.hidden?0:1}">${i.hidden?'Show again':'Hide'}</button><button class="btn sm dan" type="button" data-delimg>Delete</button></div></div>`;
 const what=r=>r.kind==='upload'?`A photo by ${pers(r.user)} was refused at upload: ${esc(r.note)}`
  :r.kind==='user'?`Profile of ${pers(r.user)}`
  :r.kind==='forum'?(r.post?`Forum ${r.post.first?'opening post':'reply'} in <a href="#/forum/t/${esc(r.post.thread.id)}?p=${esc(r.post.id)}">${esc(r.post.thread.title)}</a> by ${pers(r.user)||'a deleted account'}${r.post.hidden?' <span class="tag dang">removed</span>':''}`:'A forum post that has since been deleted')
  :r.kind==='chat'?(r.chat?`Chat message in <a href="#/chat/${esc(r.chat.room.id)}?m=${esc(r.chat.id)}"># ${esc(r.chat.room.name)}</a> by ${pers(r.user)||'a deleted account'}${r.chat.hidden?' <span class="tag dang">removed</span>':''}${r.user?.muted?` <span class="tag warn">muted until ${new Date(r.user.muted).toLocaleString()}</span>`:''}`:'A chat message that has since been deleted')
  :r.kind==='swatch'?(r.swatch?`Painted swatch of ${r.swatch.paint.url?`<a href="${esc(r.swatch.paint.url)}#swatches">${esc(r.swatch.paint.name)}</a>`:esc(r.swatch.paint.name)} by ${pers(r.user)||'a deleted account'} <i class="sw" style="display:inline-block;width:14px;height:14px;border-radius:50%;border:2px solid var(--ink);vertical-align:-2px;background:${esc(r.swatch.hex)}"></i> ${esc(r.swatch.hex)}${r.swatch.note?' · “'+esc(r.swatch.note)+'”':''}`:'A painted swatch that has since been deleted')
  :r.kind==='message'?(r.message?`Private message from ${pers(r.user)||'a deleted account'}`:'A message that has since been deleted')
  :r.target?`<a href="#/recipe/${esc(r.target.id)}">${esc(r.target.title)}</a> (${esc(r.target.kind)}, ${esc(r.target.visibility)}) by ${pers(r.user)}`:'A recipe that has since been deleted';
 const by=r=>r.kind==='upload'?'':r.reporter?` · reported by ${pers(r.reporter)}`:' · reported by someone not signed in';
 const repCard=r=>`<div class="panel mrep" data-rep="${esc(r.id)}"><h3>${esc(r.label)}</h3>
  <p class="s">${what(r)} · ${fmtDate(r.created_at)}${by(r)}</p>
  ${r.message?`<div class="msg them">${linkify(r.message.body)}</div>${r.note?'<p class="s">Reporter\'s note:</p>':''}`:''}
  ${r.post?.body?`<div class="msg them">${linkify(r.post.body)}</div>${r.note?'<p class="s">Reporter\'s note:</p>':''}`:''}
  ${r.chat?.body?`<div class="msg them">${linkify(r.chat.body)}</div>${r.note?'<p class="s">Reporter\'s note:</p>':''}`:''}
  ${r.kind!=='upload'&&r.note?`<div class="steps">${linkify(r.note)}</div>`:''}
  ${r.images.length?`<div class="mgrid">${r.images.map(imgCard).join('')}</div>`:''}
  <div class="row">${r.post?`<button class="btn sm${r.post.hidden?'':' dan'}" type="button" data-fhide="${esc(r.post.id)}" data-on="${r.post.hidden?0:1}">${r.post.hidden?'Restore post':'Remove post'}</button>`:''}${r.chat?`<button class="btn sm${r.chat.hidden?'':' dan'}" type="button" data-chide="${esc(r.chat.id)}" data-on="${r.chat.hidden?0:1}">${r.chat.hidden?'Restore message':'Remove message'}</button>${r.user&&r.user.id!==ME.id?`<button class="btn sm" type="button" data-cmute="${esc(r.user.id)}" data-h="${r.user.muted?0:24}">${r.user.muted?'Lift chat mute':'Mute in chat for a day'}</button>`:''}`:''}${r.swatch?`<button class="btn sm dan" type="button" data-delsw="${esc(r.swatch.id)}">Delete this swatch</button>`:''}${r.kind==='recipe'&&r.target?`<button class="btn sm dan" type="button" data-delrec="${esc(r.target.id)}">Delete this ${esc(r.target.kind)}</button>`:''}${blockBtn(r.user)}<button class="btn sm pri" type="button" data-done>Mark as dealt with</button></div></div>`;
 // Gear painters suggested for reviews: approve (fixing the name if needed), merge into a listed item, or refuse.
 const gearCats=Object.entries(GEAR_C),gearCard=g=>`<div class="panel mgear" data-gear="${esc(g.id)}"><div class="row"><input class="inp" data-gf="n" value="${esc(g.n)}" maxlength="100" aria-label="Name"><input class="inp" data-gf="b" value="${esc(g.b)}" maxlength="60" aria-label="Brand" placeholder="Brand"><select class="inp" data-gf="c" aria-label="Kind">${gearCats.map(([k,[t]])=>`<option value="${k}"${k===g.c?' selected':''}>${esc(t)}</option>`).join('')}</select></div>
  <p class="s">Suggested by ${pers(g.user)||'a deleted account'} · ${fmtDate(g.created_at)} · ${g.reviews} review${g.reviews===1?'':'s'} waiting on it</p>
  <div class="row"><button class="btn sm pri" type="button" data-gok>Approve</button><select class="inp" data-ginto aria-label="Merge into"><option value="">Merge into…</option>${G.items.filter(x=>!x.pending).map(x=>`<option value="${esc(x.id)}">${esc((x.b?x.b+' ':'')+x.n)}</option>`).join('')}</select><button class="btn sm" type="button" data-gmerge>Merge</button><button class="btn sm dan" type="button" data-gno>Refuse</button></div></div>`;
 const gearHTML=G&&G.suggest?`<h2>Gear suggestions (${G.pending.length})</h2><p class="s">Brushes and tools painters added when writing a review. Until you approve one, its reviews show only to their author. Merging moves its reviews onto the item you pick.</p>${G.pending.map(gearCard).join('')||'<p class="s">Nothing waiting.</p>'}`:'';
 el.innerHTML=`<h1>Moderation</h1>${INFO.messages?'<p><a class="btn" href="#/inbox?team">Read and answer feedback</a></p>':''}<p class="s">Hiding a photo stops it loading for everyone but admins, and you can show it again later. Removing a forum post or chat message hides it from everyone but admins, and you can restore it. Muting someone in chat lets them read but not write until it runs out. Deleting is for good. Blocking an account makes all its recipes private, hides its picture, profile text and comments, and stops it uploading, commenting or sharing.</p>
 <h2>Open reports (${d.reports.length})</h2>${d.reports.map(repCard).join('')||'<p class="s">No open reports.</p>'}
 ${gearHTML}
 <h2>Newest photos</h2><div class="mgrid">${d.images.map(imgCard).join('')||'<p class="s">No photos yet.</p>'}</div>`;
 const act=async(b,fn)=>{b.disabled=true;try{await fn();renderAdmin()}catch(e){b.disabled=false;b.parentElement.insertAdjacentHTML('beforeend',`<span class="err">${esc(e.message)}</span>`)}};
 // Deleting and blocking ask for a second click.
 const twice=(b,t)=>{if(b.dataset.c)return true;b.dataset.c=1;b.textContent=t;return false};
 const imgOf=b=>b.closest('[data-img]').dataset.img;
 el.querySelectorAll('[data-hide]').forEach(b=>b.onclick=()=>act(b,()=>api('/admin/images/'+imgOf(b),{method:'PUT',body:{hidden:b.dataset.hide==='1'}})));
 el.querySelectorAll('[data-delimg]').forEach(b=>b.onclick=()=>twice(b,'Click again to delete')&&act(b,()=>api('/admin/images/'+imgOf(b),{method:'DELETE'})));
 el.querySelectorAll('[data-delsw]').forEach(b=>b.onclick=()=>twice(b,'Click again to delete')&&act(b,()=>api('/swatches/'+b.dataset.delsw,{method:'DELETE'})));
 el.querySelectorAll('[data-delrec]').forEach(b=>b.onclick=()=>twice(b,'Click again to delete for good')&&act(b,()=>api('/recipes/'+b.dataset.delrec,{method:'DELETE'})));
 el.querySelectorAll('[data-blk]').forEach(b=>b.onclick=()=>(b.dataset.on!=='1'||twice(b,'Click again to block'))&&act(b,()=>api('/admin/users/'+b.dataset.blk,{method:'PUT',body:{blocked:b.dataset.on==='1'}})));
 el.querySelectorAll('[data-chide]').forEach(b=>b.onclick=()=>act(b,()=>api('/chat/messages/'+b.dataset.chide,{method:'PUT',body:{hidden:b.dataset.on==='1'}})));
 el.querySelectorAll('[data-cmute]').forEach(b=>b.onclick=()=>act(b,()=>api('/chat/mutes/'+b.dataset.cmute,{method:'PUT',body:{hours:+b.dataset.h}})));
 el.querySelectorAll('[data-fhide]').forEach(b=>b.onclick=()=>act(b,()=>api('/forum/posts/'+b.dataset.fhide,{method:'PUT',body:{hidden:b.dataset.on==='1'}})));
 const gOf=b=>b.closest('[data-gear]'),gf=(b,f)=>gOf(b).querySelector(`[data-gf="${f}"]`).value;
 el.querySelectorAll('[data-gok]').forEach(b=>b.onclick=()=>act(b,()=>api('/admin/gear/'+gOf(b).dataset.gear,{method:'PUT',body:{action:'ok',n:gf(b,'n'),b:gf(b,'b'),c:gf(b,'c')}}).then(()=>{GEAR_L=null})));
 el.querySelectorAll('[data-gmerge]').forEach(b=>b.onclick=()=>{const into=gOf(b).querySelector('[data-ginto]').value;if(!into){b.parentElement.insertAdjacentHTML('beforeend','<span class="err">Pick an item to merge into.</span>');return}act(b,()=>api('/admin/gear/'+gOf(b).dataset.gear,{method:'PUT',body:{action:'merge',into}}).then(()=>{GEAR_L=null}))});
 el.querySelectorAll('[data-gno]').forEach(b=>b.onclick=()=>twice(b,'Click again to refuse')&&act(b,()=>api('/admin/gear/'+gOf(b).dataset.gear,{method:'PUT',body:{action:'no'}})));
 el.querySelectorAll('[data-done]').forEach(b=>b.onclick=()=>act(b,()=>api('/admin/reports/'+b.closest('[data-rep]').dataset.rep,{method:'PUT',body:{status:'done'}})))}

/* ---------- painters list ---------- */
// #/people: everyone who shares on the site, searchable by name. Most active (most public work) or newest first.
let pSort='active',pRel='';
async function renderPeople(){
 if(!(ME&&INFO.follows))pRel='';
 const el=$('v-people'),sb=(k,t)=>`<button class="btn${!pRel&&pSort===k?' pri':''}" data-ps="${k}" type="button">${t}</button>`,rb=(k,t)=>`<button class="btn${pRel===k?' pri':''}" data-pr="${k}" type="button">${t}</button>`;
 el.innerHTML=`${commHead('people')}
 <p class="s ctl">Painters sharing on The Painters Desk. Open a profile to see their tutorials, recipes and favourite paints${INFO.messages?', or send them a message':''}.${ME?' You can hide yourself from this list on your <a href="#/account">account page</a>.':''}</p>
 <div class="row">${sb('active','Most active')}${sb('new','Newest')}${ME&&INFO.follows?rb('following','Following')+rb('followers','Followers'):''}<a class="btn" href="#/painters">🖌 Takes commissions</a></div>
 <div class="bar"><input id="pq" type="search" placeholder="Search by name" aria-label="Search painters by name"></div><div id="plist" class="cards"><p class="s">Loading…</p></div>
 <div class="row" id="pMoreR" hidden><button class="btn" type="button" id="pMore">Show more</button></div>`;
 el.querySelectorAll('[data-ps]').forEach(b=>b.onclick=()=>{pSort=b.dataset.ps;pRel='';renderPeople()});
 el.querySelectorAll('[data-pr]').forEach(b=>b.onclick=()=>{pRel=b.dataset.pr;renderPeople()});
 const n=(c,w)=>c?`<span class="tag">${c} ${w}${c===1?'':'s'}</span>`:'';
 const card=p=>`<a class="card ppl" href="#/u/${esc(p.id)}"><h3>${avHTML(p)}${esc(p.name)}</h3>
  ${n(p.tutorials,'tutorial')}${n(p.recipes,'recipe')}${n(p.palettes,'palette')}${p.commissions?'<span class="tag topen">Takes commissions</span>':''}
  ${p.bio?`<div class="s pclip">${esc(p.bio)}</div>`:''}<div class="s">Joined ${fmtDate(p.created_at)}</div></a>`;
 let off=0,seq=0;
 async function load(more){const L=$('plist'),my=++seq;if(!more)off=0;
  try{const d=await api(`/people?sort=${pSort}&rel=${pRel}&offset=${off}&q=${encodeURIComponent($('pq').value)}`);if(my!==seq)return;
   const h=d.people.map(card).join('');L.innerHTML=more?L.innerHTML+h:(h||`<p class="s">${$('pq').value?'No painters match that name.':pRel==='following'?'You aren\'t following anyone yet. Open a painter and press Follow.':pRel==='followers'?'Nobody follows you yet. Share a tutorial or recipe to get noticed.':'No painters yet.'}</p>`);
   off+=d.people.length;$('pMoreR').hidden=!d.more}
  catch(e){L.innerHTML=`<p class="err">${esc(e.message)}</p>`}}
 let t=0;$('pq').oninput=()=>{clearTimeout(t);t=setTimeout(()=>load(false),250)};
 $('pMore').onclick=()=>load(true);
 load(false)}

/* ---------- messages ---------- */
// One inbox for replies to feedback and private messages between painters. #/inbox lists them, #/inbox/<id> opens
// one, #/inbox/u/<user id> starts or continues one with that painter, and #/inbox?team (admins) lists all feedback.
let UNREAD=0,TEAMN=0,FORUMN=0,CHATN=0;
async function unread(){
 const show=!!(INFO&&INFO.messages&&(ME||fbToken()));$('inb').hidden=!show;
 if(!show){UNREAD=TEAMN=FORUMN=CHATN=0;drawBadge();return}
 try{const d=await api('/inbox/unread');UNREAD=d.n;TEAMN=d.team;FORUMN=d.forum||0;CHATN=d.chat||0}catch(e){}drawBadge()}
/* ---------- Notifications (the bell) ---------- */
// The Worker works the list out from comments, upvotes, saves, follows and followed painters' posts (GET /api/notes);
// the unread count comes with the page's first /api/me?boot=1 and is refreshed every 5 minutes while the tab is open.
// Opening #/notes marks everything read (POST /api/notes/seen). Settings: kinds to leave out, and the weekly email.
function noteBadge(){const b=$('ntb'),on=!!(ME&&INFO&&INFO.notes);b.hidden=!on;if(!on)return;const n=$('ntbN');n.hidden=!NOTEN;n.textContent=NOTEN>99?'99+':NOTEN;b.title=NOTEN?`Notifications (${NOTEN} new)`:'Notifications';b.setAttribute('aria-label',b.title)}
setInterval(()=>{if(document.visibilityState!=='visible'||!ME||!INFO||!INFO.notes||location.hash.startsWith('#/notes'))return;api('/notes').then(d=>{if(d.unavailable)return;NOTEN=d.unread;noteBadge()}).catch(()=>{})},300000);
const NOTE_K={comment:'Comments on your posts',reply:'Replies after your comments',vote:'Upvotes and saves',follow:'New followers',post:'New posts from painters you follow'};
const NOTE_POST={tutorial:'tutorial',recipe:'recipe',palette:'palette',challenge:'challenge',desk:'Showcase post'};
function noteText(n){const w=n.who,nm=x=>`<a href="#/u/${esc(x.id)}">${esc(x.name)}</a>`;
 const who=w.length>2?`${nm(w[0])} and ${w.length-1} others`:w.map(nm).join(' and ');
 const post=n.rid?`<a href="#/recipe/${esc(n.rid)}">${esc(n.title||'Untitled')}</a>`:'',kind=NOTE_POST[n.rkind]||'post';
 return n.k==='comment'?`${who} commented on your ${kind} ${post}`:n.k==='reply'?`${who} also commented on ${post}`:
  n.k==='vote'?`${who} ${n.saves?(n.saves===w.length?'saved':'upvoted or saved'):'upvoted'} your ${kind} ${post}`:n.k==='follow'?`${who} started following you`:`${who} posted a new ${kind}: ${post}`}
async function renderNotes(){const el=$('v-notes');
 if(!ME){el.innerHTML='<h1>Notifications</h1>'+signInLink('Sign in to see comments, upvotes and new followers.');return}
 el.innerHTML='<h1>Notifications</h1><div class="panel"><p class="s">Loading…</p></div>';
 let d;try{d=await api('/notes')}catch(e){el.innerHTML='<h1>Notifications</h1><div class="panel"><p class="err">'+esc(e.message||'Could not load')+'</p></div>';return}
 if(d.unavailable){el.innerHTML='<h1>Notifications</h1><div class="panel"><p class="s">Notifications aren\'t switched on yet.</p></div>';return}
 const off=new Set(d.off||[]);
 el.innerHTML=`<h1>Notifications</h1><div class="panel">${d.notes.length?`<ul class="ntl">${d.notes.map(n=>`<li class="${n.unread?'un':''}">${avHTML(n.who[0])}<div class="ntx"><span>${noteText(n)}</span>${n.x?`<q>${esc(n.x)}</q>`:''}<span class="s">${ago(n.t)}</span></div>${n.unread?'<i class="ntd" title="New"></i>':'<span></span>'}</li>`).join('')}</ul>`:
  '<p class="s">Nothing yet. When someone comments on, upvotes or saves your tutorials, recipes, palettes and Showcase posts, follows you, or a painter you follow posts something new, it shows here.</p>'}
 <p class="s">Shows the last 30 days.</p></div>
 <details class="panel ntset"><summary><b>Settings</b></summary><p class="s">Show me:</p>${d.kinds.map(k=>`<label><input type="checkbox" data-ntk="${k}"${off.has(k)?'':' checked'}> ${NOTE_K[k]||k}</label>`).join('')}
 <p class="s" style="margin-top:10px">Email:</p><label><input type="checkbox" id="ntDg"${d.digest?' checked':''}${d.mail?'':' disabled'}> Send me a weekly email of new notifications (Mondays, only when there's something new)</label>${d.mail?'':'<p class="s">Confirm your email on your <a href="#/account">account page</a> to get the weekly email.</p>'}
 <div class="row"><button class="btn pri" type="button" id="ntSave">Save settings</button><span class="s" id="ntMsg" role="status"></span></div></details>`;
 $('ntSave').onclick=async()=>{const b=$('ntSave');b.disabled=true;try{await api('/notes/prefs',{method:'PUT',body:{off:[...el.querySelectorAll('[data-ntk]')].filter(x=>!x.checked).map(x=>x.dataset.ntk),digest:$('ntDg').checked}});$('ntMsg').textContent='Saved.';setTimeout(renderNotes,600)}catch(e){$('ntMsg').textContent=e.message||'Could not save'}finally{b.disabled=false}};
 if(d.unread){NOTEN=0;noteBadge();api('/notes/seen',{method:'POST'}).catch(()=>{})}}
function drawBadge(){const n=UNREAD+TEAMN+FORUMN+CHATN,b=$('inbN');b.hidden=!n;b.textContent=n>99?'99+':n;$('inb').title=n?`Messages (${n} new)`:'Messages'}
setInterval(()=>{if(document.visibilityState==='visible'&&!$('inb').hidden)unread()},120000);
const ago=t=>{const d=(Date.now()-t)/60000;return d<1?'just now':d<60?Math.floor(d)+' min ago':d<1440?Math.floor(d/60)+' h ago':fmtDate(t)};
const convWho=c=>c.other?.team?{name:c.other.name,avatar:c.other.avatar}:c.other||{name:'(deleted account)'};
async function renderInbox(id,sub){
 const el=$('v-inbox');
 if(id==='u')return inboxWith(sub);
 if(id&&id!=='team')return inboxConv(id,sub==='team');
 const team=id==='team';
 if(team&&!ME?.admin){el.innerHTML='<h1>Feedback</h1><p class="s">Admins only.</p>';return}
 el.innerHTML=`<h1>${team?'Feedback':'Messages'}</h1><p class="s">Loading…</p>`;
 let d;try{d=await api('/inbox'+(team?'?team=1':''))}catch(e){el.innerHTML=`<h1>Messages</h1><p class="err">${esc(e.message)}</p>`;return}
 const tabs=ME?.admin?`<div class="row"><a class="btn${team?'':' pri'}" href="#/inbox">My messages${UNREAD?` (${UNREAD} new)`:''}</a><a class="btn${team?' pri':''}" href="#/inbox?team">Site feedback${TEAMN?` (${TEAMN} new)`:''}</a></div>`:'';
 const tags=c=>c.kind==='feedback'?`<span class="tag">${esc(c.feedback.kind)}</span>${team?(c.status==='done'?'<span class="tag">dealt with</span>':'<span class="tag warn">open</span>'):''}`:'';
 const row=c=>{const w=convWho(c);return `<a class="conv${c.unread?' new':''}" href="#/inbox/${esc(c.id)}${team?'/team':''}">${avHTML(w)}<span class="cv"><b>${esc(team?w.name:c.kind==='feedback'?'Your feedback':w.name)}</b> ${tags(c)}${c.unread?'<span class="tag dang">new</span>':''}
  <span class="s">${c.last?(c.last.mine?'You: ':'')+esc(c.last.body):''}</span></span><span class="s cvt">${ago(c.updated_at)}</span></a>`};
 const intro=team?'Everything sent with the Feedback button, open ones first. Replies show in the sender\'s Messages, and go by email when they gave one.'
  :ME?'Replies to your feedback, and conversations with other painters. To message a painter, <a href="#/people">find them</a> and press Message on their profile.'
  :'Replies to feedback you sent from this browser. <a href="#/account">Sign in</a> to message other painters and keep your replies on every device.';
 el.innerHTML=`<h1>${team?'Feedback':'Messages'}</h1>${tabs}<p class="s">${intro}</p>${!team&&ME&&INFO.chat?'<div id="cUpd"></div>':''}${!team&&ME&&INFO.forum?'<div id="fUpd"></div>':''}<div class="convs">${d.conversations.map(row).join('')||`<p class="s">${team?'No feedback yet.':'Nothing here yet.'}</p>`}</div>`;
 // Chat messages that @mention you, then new replies in forum threads you follow, sit above the conversations.
 if($('cUpd'))api('/chat/mentions').then(c=>{const B=$('cUpd');if(!B||!c.mentions.length)return;
  B.innerHTML=`<h2>Chat mentions</h2><div class="convs">${c.mentions.map(m=>`<a class="conv new" href="#/chat/${esc(m.room)}?m=${esc(m.id)}">${avHTML(m.author)}<span class="cv"><b>${esc(m.author.name)}</b><span class="tag fcat"># ${esc(m.room_name)}</span><span class="s">${esc(m.body||'(photo)')}</span></span><span class="s cvt">${ago(m.created_at)}</span></a>`).join('')}</div><p><button class="lnk" type="button" id="cUpdR">Mark all as read</button></p>`;
  $('cUpdR').onclick=async()=>{try{await api('/chat/mentions',{method:'POST'});B.innerHTML='';unread()}catch(e){}}}).catch(()=>{});
 // New replies in forum threads you follow.
 if($('fUpd'))api('/forum/updates').then(f=>{const B=$('fUpd');if(!B||!f.threads.length)return;
  B.innerHTML=`<h2>Forum replies</h2><div class="convs">${f.threads.map(threadRow).join('')}</div><p><button class="lnk" type="button" id="fUpdR">Mark all as read</button> · <a href="#/forum/following">All threads I follow</a></p>`;
  $('fUpdR').onclick=async()=>{try{await api('/forum/updates',{method:'POST'});B.innerHTML='';unread()}catch(e){}}}).catch(()=>{})}
async function inboxWith(uid){
 const el=$('v-inbox');
 if(!ME){el.innerHTML='<h1>Messages</h1>'+signInLink('You need an account to message other painters.');return}
 el.innerHTML='<h1>Messages</h1><p class="s">Loading…</p>';
 let d;try{d=await api('/conversations/with/'+encodeURIComponent(uid))}catch(e){el.innerHTML=`<h1>Messages</h1><p class="err">${esc(e.message)}</p>`;return}
 if(d.id){history.replaceState(history.state,'','#/inbox/'+d.id);return inboxConv(d.id)}
 el.innerHTML=`<p><a class="bk" href="#/inbox">← All messages</a></p><div class="prof">${avHTML(d.other,'av big')}<div><h1>${esc(d.other.name)}</h1><p><a href="#/u/${esc(d.other.id)}">See their profile</a></p></div></div>
 ${d.why?`<p class="s">${esc(d.why)}</p>`:composeHTML(`Your first message to ${d.other.name}. Be kind, and keep to the <a href="terms" target="_blank">site rules</a>: they can block or report you.`)}`;
 wireCompose(async(text,images)=>{const r=await api('/conversations/with/'+encodeURIComponent(uid),{method:'POST',body:{message:text,images,website:$('mWeb').value}});history.replaceState(history.state,'','#/inbox/'+r.id);inboxConv(r.id)})}
// Photos can go with a message once the server has them switched on (msgPhotos) and the writer is signed in,
// since uploads need an account. Up to M_PHOTOS a message, shrunk and checked like every other upload.
const M_PHOTOS=4,msgPhotosOn=()=>!!(INFO&&INFO.msgPhotos&&ME);
const composeHTML=hint=>`<form id="mForm" class="panel"><label class="f"><span>Message</span><textarea id="mText" maxlength="2000"></textarea></label>
 <label class="fbhp" aria-hidden="true">Website<input type="text" id="mWeb" tabindex="-1" autocomplete="off"></label>
 ${msgPhotosOn()?'<div class="pgal ed mpics" id="mImgs"></div>':''}
 <div class="row"><button class="btn pri" type="submit" id="mSend">Send</button>${msgPhotosOn()?'<label class="btn" title="Add photos (up to 4)">📷 Add photo<input type="file" accept="image/*" multiple hidden id="mFile"></label>':''}<span class="err" id="mErr" role="alert"></span></div>${hint?`<p class="s">${hint}</p>`:''}</form>`;
function wireCompose(send){const F=$('mForm');if(!F)return;
 const imgs=[],E=$('mErr');let busy=0;
 const draw=()=>{const G=$('mImgs');if(!G)return;
  G.innerHTML=imgs.map((id,i)=>`<div><img src="${imgURL(id)}" alt="Photo ${i+1}"><button class="x" type="button" data-xi="${i}" title="Remove photo" aria-label="Remove photo">×</button></div>`).join('');
  G.querySelectorAll('[data-xi]').forEach(b=>b.onclick=()=>{imgs.splice(+b.dataset.xi,1);draw()})};
 if($('mFile'))$('mFile').onchange=async e=>{const fs=[...e.target.files];e.target.value='';
  for(const f of fs){if(imgs.length>=M_PHOTOS){E.className='err';E.textContent=`Up to ${M_PHOTOS} photos a message.`;break}
   busy++;E.className='s';E.textContent='Uploading photo…';$('mSend').disabled=true;
   try{imgs.push(await uploadPhoto(f));draw();E.textContent=''}catch(err){E.className='err';E.textContent=err.message}
   busy--;$('mSend').disabled=!!busy}};
 let sending=false;
 F.onsubmit=async e=>{e.preventDefault();if(sending)return;E.className='err';E.textContent='';
  if(busy){E.className='s';E.textContent='Wait for the photo to finish uploading.';return}
  if(!$('mText').value.trim()&&!imgs.length){E.textContent=msgPhotosOn()?'Write a message or add a photo.':'Write a message.';$('mText').focus();return}
  $('mSend').disabled=true;sending=true;
  try{await send($('mText').value,imgs.slice())}catch(err){E.className='err';E.textContent=err.message;$('mSend').disabled=false}sending=false};
 $('mText').onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))F.requestSubmit()}}
// asTeam: an admin opened this from the feedback list, so they act as the team (even on feedback they sent).
async function inboxConv(id,asTeam){
 const el=$('v-inbox'),q=asTeam?'?team=1':'';
 let d;try{d=await api('/conversations/'+encodeURIComponent(id)+q)}catch(e){el.innerHTML=`<h1>Messages</h1><p class="err">${esc(e.message)}</p><a href="#/inbox">All messages</a>`;return}
 const c=d.conversation,w=convWho(c),team=c.kind==='feedback'&&d.side==='b',fb=c.kind==='feedback',direct=c.kind==='direct';
 const back=team?'#/inbox?team':'#/inbox';
 const title=fb&&!team?'Your feedback':w.name;
 const info=team?`<p class="s">${esc(c.feedback.kind)}${c.feedback.page?' · sent from '+esc(c.feedback.page):''}${c.other.id&&!c.other.gone?` · <a href="#/u/${esc(c.other.id)}">profile</a>`:''}${c.feedback.email?' · email: '+esc(c.feedback.email):''}</p>
  <p class="s">${c.other.id?'They see your reply in Messages when they visit, signed as The Painters Desk team.':c.feedback.onSite?'Sent without signing in. They see your reply in Messages on the browser they used.':'Sent without signing in.'}${c.feedback.email?' Each reply is also emailed to them'+(c.other.id?' if they have no confirmed account email':'')+'.':''}</p>`
  :fb?'<p class="s">You sent this with the Feedback button. Replies come from The Painters Desk team.</p>':direct&&w.id&&!w.gone?`<p><a href="#/u/${esc(w.id)}">See their profile</a></p>`:'';
 const pics=m=>m.images&&m.images.length?`<div class="mpg">${m.images.map((id,i)=>`<a href="${imgURL(id)}" target="_blank" rel="noopener" data-big="${esc(id)}"><img src="${imgURL(id)}" alt="Photo ${i+1}" loading="lazy"></a>`).join('')}</div>`:'';
 const msg=m=>`<div class="msg ${m.mine?'me':'them'}">${linkify(m.body)}${pics(m)}<span class="mtm">${m.mine?'You':esc(fb&&!team?'The Painters Desk team':w.name)} · ${ago(m.created_at)}${direct&&!m.mine?` · <button class="lnk" type="button" data-rep="${esc(m.id)}">Report</button>`:''}</span></div>`;
 el.innerHTML=`<p><a class="bk" href="${back}">← ${team?'All feedback':'All messages'}</a></p><div class="prof">${avHTML(w,'av big')}<div><h1>${esc(title)}</h1>${team?(c.status==='done'?'<span class="tag">dealt with</span>':'<span class="tag warn">open</span>'):''}</div></div>${info}
 <div class="msgs" id="mList">${d.messages.map(msg).join('')}</div>
 ${d.why?`<p class="s">${esc(d.why)}</p>`:composeHTML('')}
 <div class="row">${team?`<button class="btn" type="button" id="mDone">${c.status==='done'?'Reopen':'Mark as dealt with'}</button>`:''}
 ${direct&&w.id&&!w.gone?`<button class="btn${d.blockedByMe?'':' dan'}" type="button" id="mBlock">${d.blockedByMe?'Unblock':'Block'} ${esc(w.name)}</button>`:''}
 ${team?'':'<button class="btn" type="button" id="mHide">Delete conversation</button>'}<span class="s" id="mAct"></span></div>`;
 const L=$('mList');L.lastElementChild?.scrollIntoView({block:'nearest'});
 unread();
 wireCompose(async(text,images)=>{await api('/conversations/'+encodeURIComponent(id)+q,{method:'POST',body:{message:text,images,website:$('mWeb').value}});inboxConv(id,asTeam)});
 L.querySelectorAll('[data-rep]').forEach(b=>b.onclick=()=>openReport('message',b.dataset.rep,w.name));
 const act=async(fn,after)=>{try{await fn();after()}catch(e){$('mAct').className='err';$('mAct').textContent=e.message}};
 if($('mDone'))$('mDone').onclick=()=>act(()=>api('/conversations/'+id+q,{method:'PUT',body:{status:c.status==='done'?'open':'done'}}),()=>c.status==='done'?inboxConv(id,asTeam):(location.hash='#/inbox?team'));
 if($('mBlock'))$('mBlock').onclick=e=>{const b=e.target;
  if(!d.blockedByMe&&!b.dataset.c){b.dataset.c=1;b.textContent=`Click again to block ${w.name}`;$('mAct').className='s';$('mAct').textContent="They won't be able to message you, and won't be told.";return}
  act(()=>api('/blocks/'+w.id,{method:'PUT',body:{blocked:!d.blockedByMe}}),()=>inboxConv(id))};
 if($('mHide'))$('mHide').onclick=e=>{const b=e.target;if(!b.dataset.c){b.dataset.c=1;b.textContent='Click again to delete';$('mAct').className='s';$('mAct').textContent='It comes back if a new message arrives.';return}
  act(()=>api('/conversations/'+id,{method:'PUT',body:{hidden:true}}),()=>location.hash='#/inbox')}}
// Account page: message settings and the painters you blocked.
async function msgPanel(){
 const save=async()=>{$('mMsg').className='s';$('mMsg').textContent='Saving…';
  try{ME=(await api('/me/messages',{method:'PUT',body:{dm:$('mDm').checked,dm_mail:$('mMail').checked}})).user;INFO.user=ME;$('mMsg').textContent='Saved.'}
  catch(e){$('mMsg').className='err';$('mMsg').textContent=e.message}};
 $('mDm').onchange=$('mMail').onchange=save;
 const draw=async()=>{let d;try{d=await api('/blocks')}catch(e){return}const B=$('mBlk');if(!B)return;
  B.innerHTML=d.blocks.length?`<h3>Blocked</h3>${d.blocks.map(b=>`<div class="row">${who(b)}<button class="btn sm" type="button" data-ub="${esc(b.id)}">Unblock</button></div>`).join('')}`:'';
  B.querySelectorAll('[data-ub]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await api('/blocks/'+b.dataset.ub,{method:'PUT',body:{blocked:false}});draw()}catch(e){b.disabled=false}})};
 draw()}

/* ---------- forum ---------- */
// #/forum lists the categories and the latest threads, with a search box. #/forum/c/<id> is one category,
// #/forum/t/<id> one thread, #/forum/new/<category> starts a thread, and #/forum/following lists the threads you follow.
const F_PHOTOS=6,F_PAINTS=12,F_RECIPES=3;
const nReplies=n=>`${n.toLocaleString()} ${n===1?'reply':'replies'}`;
const fNotOpen='<h1>Forum</h1><p class="s">The forum isn\'t open yet. Check back soon.</p>';
let fCats=null;
async function forumCats(){if(!fCats)fCats=(await api('/forum')).categories;return fCats}
// One thread in a list: its first photo (else the author's picture), title, tags and the latest activity.
const threadRow=t=>`<a class="conv fth${t.unread?' new':''}" href="#/forum/t/${esc(t.id)}">${t.photo?`<img class="fthumb" src="${imgURL(t.photo)}" alt="" loading="lazy">`:avHTML(t.author)}<span class="cv"><b>${esc(t.title)}</b>
 ${t.pinned?'<span class="tag tpin">📌 Pinned</span>':''}${t.locked?'<span class="tag">🔒 Locked</span>':''}<span class="tag fcat">${esc(t.category.name)}</span>${t.unread?'<span class="tag dang">new replies</span>':''}
 <span class="s">by ${esc(t.author.name)} · ${nReplies(t.replies)} · ${bottle(1)} ${t.votes}${t.replies&&t.last_name?` · last reply by ${esc(t.last_name)}`:''}</span>${t.hit?`<span class="s fhit">${esc(t.hit)}</span>`:''}</span><span class="s cvt">${ago(t.last_at)}</span></a>`;
async function renderForum(id,sub){
 const el=$('v-forum');
 if(!INFO.forum){el.innerHTML=fNotOpen;return}
 if(id==='t')return forumThread(sub);
 if(id==='new')return forumNew(sub);
 if(id==='c'||id==='following')return forumList(id==='c'?sub:'',id==='following');
 el.innerHTML='<h1>Forum</h1><p class="s">Loading…</p>';
 let d;try{d=await api('/forum');fCats=d.categories}catch(e){el.innerHTML=`<h1>Forum</h1><p class="err">${esc(e.message)}</p>`;return}
 if(d.unavailable){el.innerHTML=fNotOpen;return}
 const cat=c=>`<a class="conv fcrow" href="#/forum/c/${esc(c.id)}"><span class="cv"><b>${esc(c.name)}</b><span class="s">${esc(c.description)}</span></span><span class="s cvt">${plural(c.threads,'thread')}${c.last_at?'<br>'+ago(c.last_at):''}</span></a>`;
 const pend=c=>`<div class="row" data-pc="${esc(c.id)}"><b>${esc(c.name)}</b><span class="s">${esc(c.description)}${c.by?` · suggested by <a href="#/u/${esc(c.by.id)}">${esc(c.by.name)}</a>`:''}</span>
  <button class="btn sm pri" type="button" data-ok>Approve</button><button class="btn sm dan" type="button" data-no>Decline</button></div>`;
 el.innerHTML=`<h1>Forum</h1>
 <p class="s">Talk paint with other painters: show your work, ask for help with a colour scheme, compare brands and swap techniques. Be kind, and keep to the <a href="terms" target="_blank">site rules</a>.${INFO.chat?' Want a quick answer? Try the <a href="#/chat">live chat</a>.':''}</p>
 <div class="row">${ME?'<a class="btn pri" href="#/forum/new">+ New thread</a><a class="btn" href="#/forum/following">★ Threads I follow</a>':'<a class="btn" href="#/account">Sign in to post</a>'}</div>
 <div class="bar"><input id="fq" type="search" placeholder="Search the forum" aria-label="Search the forum"></div>
 <div id="fRes" hidden></div>
 <div id="fMain">
 ${d.pending?.length?`<div class="panel"><h2>Suggested categories <span class="tag">admin</span></h2>${d.pending.map(pend).join('')}</div>`:''}
 <h2>Categories</h2><div class="convs">${d.categories.map(cat).join('')}</div>
 ${ME?.admin?'<p><button class="btn" type="button" id="fMan">Manage categories</button></p><div id="fManP"></div>':ME?'<p><button class="lnk" type="button" id="fSug">Missing a category? Suggest one</button></p><div id="fSugP"></div>':''}
 <h2>Latest</h2><div class="convs">${d.threads.map(threadRow).join('')||'<p class="s">No threads yet. Start the first one.</p>'}</div></div>`;
 let t=0,seq=0;$('fq').oninput=()=>{clearTimeout(t);t=setTimeout(async()=>{const q=$('fq').value.trim(),R=$('fRes'),my=++seq;
  R.hidden=q.length<2;$('fMain').hidden=!R.hidden;if(R.hidden)return;R.innerHTML='<p class="s">Searching…</p>';
  try{const r=await api('/forum/search?q='+encodeURIComponent(q));if(my!==seq)return;R.innerHTML=`<h2>Results</h2><div class="convs">${r.threads.map(threadRow).join('')||'<p class="s">Nothing matches that. Try other words.</p>'}</div>`}
  catch(e){R.innerHTML=`<p class="err">${esc(e.message)}</p>`}},300)};
 el.querySelectorAll('[data-pc]').forEach(r=>{const id=r.dataset.pc,act=async(b,fn)=>{b.disabled=true;try{await fn();fCats=null;renderForum()}catch(e){b.disabled=false;r.insertAdjacentHTML('beforeend',`<span class="err">${esc(e.message)}</span>`)}};
  r.querySelector('[data-ok]').onclick=e=>act(e.target,()=>api('/forum/categories/'+id,{method:'PUT',body:{status:'live'}}));
  r.querySelector('[data-no]').onclick=e=>act(e.target,()=>api('/forum/categories/'+id,{method:'DELETE'}))});
 const catForm=(box,admin)=>{box.innerHTML=`<form class="panel"><h3>${admin?'Add a category':'Suggest a category'}</h3><label class="f"><span>Name</span><input class="inp" id="fcN" maxlength="50" required></label>
  <label class="f"><span>What goes in it</span><input class="inp" id="fcD" maxlength="200"></label><label class="fbhp" aria-hidden="true">Website<input type="text" id="fcW" tabindex="-1" autocomplete="off"></label>
  <div class="row"><button class="btn pri" type="submit">${admin?'Add':'Send suggestion'}</button><span class="s" id="fcM"></span></div>${admin?'':'<p class="s">An admin looks at each suggestion before it appears.</p>'}</form>`;
  box.querySelector('form').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;$('fcM').className='s';
   try{await api('/forum/categories',{method:'POST',body:{name:$('fcN').value,description:$('fcD').value,website:$('fcW').value}});
    if(admin){fCats=null;renderForum()}else box.innerHTML='<p class="ok">Thanks! Your suggestion has been sent to the admins.</p>'}
   catch(err){$('fcM').className='err';$('fcM').textContent=err.message;b.disabled=false}}};
 if($('fSug'))$('fSug').onclick=()=>catForm($('fSugP'),false);
 if($('fMan'))$('fMan').onclick=()=>{const P=$('fManP');$('fMan').hidden=true;
  P.innerHTML=`<div class="panel"><h2>Manage categories <span class="tag">admin</span></h2><p class="s">Lower numbers come first. A category can only be removed once it has no threads.</p>
  ${d.categories.map(c=>`<div class="row fman" data-mc="${esc(c.id)}"><input class="inp" value="${esc(c.sort)}" type="number" aria-label="Order" style="width:80px"><input class="inp" value="${esc(c.name)}" maxlength="50" aria-label="Name" style="flex:1 1 160px"><input class="inp" value="${esc(c.description)}" maxlength="200" aria-label="Description" style="flex:3 1 240px">
   <button class="btn sm pri" type="button" data-sv>Save</button>${c.threads?'':'<button class="btn sm dan" type="button" data-rm>Remove</button>'}<span class="s" data-m></span></div>`).join('')}<div id="fAdd"></div></div>`;
  catForm($('fAdd'),true);
  P.querySelectorAll('[data-mc]').forEach(r=>{const id=r.dataset.mc,[so,nm,ds]=r.querySelectorAll('input'),m=r.querySelector('[data-m]');
   r.querySelector('[data-sv]').onclick=async()=>{m.className='s';m.textContent='Saving…';try{await api('/forum/categories/'+id,{method:'PUT',body:{sort:so.value,name:nm.value,description:ds.value}});fCats=null;m.textContent='Saved.'}catch(e){m.className='err';m.textContent=e.message}};
   const rm=r.querySelector('[data-rm]');if(rm)rm.onclick=async()=>{if(!rm.dataset.c){rm.dataset.c=1;rm.textContent='Click again to remove';return}try{await api('/forum/categories/'+id,{method:'DELETE'});fCats=null;r.remove()}catch(e){m.className='err';m.textContent=e.message}}})}}

let fSort='active';
async function forumList(cid,following){
 const el=$('v-forum');
 if(following&&!ME){el.innerHTML='<h1>Threads I follow</h1>'+signInLink('Follow threads to keep up with new replies.');return}
 el.innerHTML='<p class="s">Loading…</p>';
 const sb=(k,t)=>`<button class="btn${fSort===k?' pri':''}" data-fs="${k}" type="button">${t}</button>`;
 let off=0,first=true;
 async function load(more){
  let d;try{d=await api(`/forum/threads?c=${encodeURIComponent(cid)}&sort=${fSort}&offset=${off}${following?'&following=1':''}`)}
  catch(e){el.innerHTML=`<p><a class="bk" href="#/forum">← Forum</a></p><p class="err">${esc(e.message)}</p>`;return}
  if(first){first=false;const c=d.category;
   el.innerHTML=`<p><a class="bk" href="#/forum">← Forum</a></p><h1>${following?'Threads I follow':esc(c.name)}</h1>${c?.description?`<p class="s">${linkify(c.description)}</p>`:''}
   ${following?'<p class="s">You follow threads you start or reply to, and any you press Follow on. New replies show in Messages.</p>':''}
   <div class="row">${sb('active','Latest activity')}${sb('new','Newest')}${sb('top','Most upvoted')}<span class="sp" style="flex:1"></span>${ME?`<a class="btn pri" href="#/forum/new${c?'/'+esc(c.id):''}">+ New thread</a>`:'<a class="btn" href="#/account">Sign in to post</a>'}</div>
   <div class="convs" id="fList"></div><div class="row" id="fMoreR" hidden><button class="btn" type="button" id="fMore">Show more</button></div>`;
   el.querySelectorAll('[data-fs]').forEach(b=>b.onclick=()=>{fSort=b.dataset.fs;forumList(cid,following)});
   $('fMore').onclick=()=>load(true)}
  const L=$('fList'),h=d.threads.map(threadRow).join('');
  L.innerHTML=more?L.innerHTML+h:(h||`<p class="s">${following?'You aren\'t following any threads yet.':'No threads here yet. Start the first one.'}</p>`);
  off+=d.threads.length;$('fMoreR').hidden=!d.more}
 load(false)}

// The writing box for a new thread, a reply or an edit: text, photos, tagged paints and tagged recipes.
// init: {body,images,paints,recipes}; opts: {title, cats, cat, label, cancel}. send(data) posts it.
function forumComposer(box,init,opts,send){
 const st={images:[...(init.images||[])],paints:[...(init.paints||[])],recipes:[...(init.recipes||[])]};let busy=0;
 box.innerHTML=`<form class="panel fcomp">${opts.cats?`<label class="f"><span>Category</span><select class="inp fcs" required><option value="">Pick a category</option>${opts.cats.map(c=>`<option value="${esc(c.id)}"${c.id===opts.cat?' selected':''}>${esc(c.name)}</option>`).join('')}</select></label>`:''}
 ${opts.title!==undefined?`<label class="f"><span>Title</span><input class="inp fti" maxlength="120" required value="${esc(opts.title)}"></label>`:''}
 <label class="f"><span>${opts.label||'Your post'}</span><textarea class="inp fbody" maxlength="8000">${esc(init.body||'')}</textarea></label>
 <div class="pgal ed fph"></div><div class="chips fpc"></div><div class="frc"></div>
 <div class="row"><label class="btn fupl">📷 Add photos<input type="file" accept="image/*" multiple hidden></label><button class="btn" type="button" data-tp>🎨 Tag paints</button><button class="btn" type="button" data-tr>🧪 Tag a recipe</button></div>
 <div class="fps" hidden></div>
 <div class="frs" hidden><input class="inp" type="search" placeholder="Search public recipes, tutorials and palettes"><div class="res" hidden></div></div>
 <label class="fbhp" aria-hidden="true">Website<input type="text" class="fweb" tabindex="-1" autocomplete="off"></label>
 <div class="row"><button class="btn pri" type="submit">${opts.go||'Post'}</button>${opts.cancel?'<button class="btn" type="button" data-cx>Cancel</button>':''}<span class="s fmsg" role="alert"></span></div>
 <p class="s">Up to ${F_PHOTOS} photos, ${F_PAINTS} paints and ${F_RECIPES} recipes. Photos are checked automatically when they upload.</p></form>`;
 const q=s=>box.querySelector(s),msg=(t,err)=>{const m=q('.fmsg');m.className=err?'err fmsg':'s fmsg';m.textContent=t};
 const draw=()=>{
  q('.fph').innerHTML=st.images.map((id,i)=>`<div><img src="${imgURL(id)}" alt=""><button class="x" type="button" data-xi="${i}" title="Remove photo">×</button></div>`).join('');
  q('.fpc').innerHTML=st.paints.map(k=>pchip(k,true)).join('');
  q('.frc').innerHTML=st.recipes.map((r,i)=>`<span class="chip"><span class="tag ${kindOf(r).c}">${kindOf(r).t}</span>${esc(r.title)} <span class="x" data-xr="${i}" title="Remove">×</span></span>`).join('');
  q('.fph').querySelectorAll('[data-xi]').forEach(b=>b.onclick=()=>{st.images.splice(+b.dataset.xi,1);draw()});
  q('.fpc').querySelectorAll('.x').forEach(x=>x.onclick=()=>{st.paints=st.paints.filter(k=>k!==x.closest('.chip').dataset.k);draw()});
  q('.frc').querySelectorAll('[data-xr]').forEach(x=>x.onclick=()=>{st.recipes.splice(+x.dataset.xr,1);draw()})};
 draw();
 q('.fupl input').onchange=async e=>{const fs=[...e.target.files];e.target.value='';
  for(const f of fs){if(st.images.length>=F_PHOTOS){msg(`Up to ${F_PHOTOS} photos a post.`,1);break}
   busy++;msg('Uploading photo…');try{st.images.push(await uploadPhoto(f));draw();msg('')}catch(err){msg(err.message,1)}busy--}};
 q('[data-tp]').onclick=()=>{const b=q('.fps');b.hidden=!b.hidden;if(!b.hidden&&!b.firstChild)paintSearch(b,()=>st.paints,k=>{if(st.paints.length>=F_PAINTS){msg(`Up to ${F_PAINTS} paints a post.`,1);return}st.paints.push(k);draw();b.querySelector('input[type=search]').value='';b.querySelector('.res').hidden=true});if(!b.hidden)b.querySelector('input').focus()};
 q('[data-tr]').onclick=()=>{const b=q('.frs');b.hidden=!b.hidden;if(!b.hidden)b.querySelector('input').focus()};
 {const I=q('.frs input'),R=q('.frs .res');let t=0;
  I.oninput=()=>{clearTimeout(t);t=setTimeout(async()=>{const s=I.value.trim();if(!s){R.hidden=true;return}
   try{const d=await api('/recipes?scope=public&limit=10&q='+encodeURIComponent(s));R.hidden=false;
    R.innerHTML=d.recipes.map(r=>`<div class="pi" data-rid="${esc(r.id)}">${r.cover?`<img src="${imgURL(r.cover)}" alt="" class="fri">`:stripHTML(r.layers||[],'mini')}<span>${esc(r.title)} <em>${kindOf(r).t} by ${esc(r.author.name)}</em></span></div>`).join('')||'<div class="s" style="padding:6px">No public recipes match.</div>';
    R.querySelectorAll('[data-rid]').forEach(x=>x.onclick=()=>{const r=d.recipes.find(y=>y.id===x.dataset.rid);
     if(st.recipes.length>=F_RECIPES){msg(`Up to ${F_RECIPES} recipes a post.`,1);return}
     if(!st.recipes.some(y=>y.id===r.id))st.recipes.push({id:r.id,kind:r.kind,title:r.title,author:r.author.name,layers:r.layers||[],cover:r.cover});I.value='';R.hidden=true;draw()})}catch(e){}},250)}}
 if(q('[data-cx]'))q('[data-cx]').onclick=opts.cancel;
 q('.fbody').onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))q('form').requestSubmit()};
 let sending=false;
 q('form').onsubmit=async e=>{e.preventDefault();if(sending)return;if(busy){msg('Please wait for the photos to finish uploading.',1);return}
  const b=e.submitter||q('[type=submit]');b.disabled=true;sending=true;msg(opts.going||'Posting…');
  try{await send({category:q('.fcs')?.value,title:q('.fti')?.value,body:q('.fbody').value,images:st.images,paints:st.paints,recipes:st.recipes.map(r=>r.id),website:q('.fweb').value})}
  catch(err){msg(err.message,1);b.disabled=false}sending=false};
 return box}

async function forumNew(cid){
 const el=$('v-forum');
 if(!ME){el.innerHTML='<h1>New thread</h1>'+signInLink('Threads are posted from your account.');return}
 let cats;try{cats=await forumCats()}catch(e){el.innerHTML=`<p class="err">${esc(e.message)}</p>`;return}
 el.innerHTML=`<p><a class="bk" href="#/forum${cid?'/c/'+esc(cid):''}">← ${cid?esc(cats.find(c=>c.id===cid)?.name||'Forum'):'Forum'}</a></p><h1>New thread</h1><div id="fNew"></div>`;
 forumComposer($('fNew'),{},{cats,cat:cid,title:'',label:'What do you want to say?',go:'Post thread'},async d=>{const r=await api('/forum/threads',{method:'POST',body:d});fCats=null;showSaved('#/forum/t/'+r.id)})}

// One post: who and when, the text, photos, tagged paints and recipes, then upvote and the author/moderator buttons.
function postHTML(p,th){
 const head=`<div class="fwho">${p.author.id?who(p.author):`<b>${esc(p.author.name)}</b>`} · <span class="s" title="${new Date(p.created_at).toLocaleString()}">${ago(p.created_at)}</span>${p.edited_at?' <span class="s">(edited)</span>':''}</div>`;
 if(p.deleted)return `<div class="fpost gone" data-p="${esc(p.id)}">${head}<p class="s">${p.first?'The opening post was deleted.':'This post was deleted.'}</p></div>`;
 if(p.removed)return `<div class="fpost gone" data-p="${esc(p.id)}"><p class="s">This post was removed by a moderator.</p></div>`;
 const vote=p.mine?`<span class="btn sm vote" aria-disabled="true" title="Upvotes from other painters">${bottle(1)} ${p.votes}</span>`
  :ME?`<button class="btn sm vote${p.voted?' on':''}" type="button" data-vt aria-pressed="${p.voted}">${bottle()}<span>${p.voted?'Upvoted':'Upvote'} · ${p.votes}</span></button>`
  :`<a class="btn sm vote" href="#/account" title="Sign in to upvote">${bottle()}Upvote · ${p.votes}</a>`;
 const mod=ME?.admin?(p.hiddenByMod?'<span class="tag dang">removed</span> ':'')+(p.authorBlocked?'<span class="tag dang">author blocked</span> ':''):'';
 const content=`${mod}${p.body?`<div class="fbody">${linkify(p.body)}</div>`:''}
  ${p.images.length?`<div class="pgal">${p.images.map(id=>`<a href="${imgURL(id)}" target="_blank" data-big="${esc(id)}"><img src="${imgURL(id)}" alt="Photo" loading="lazy"></a>`).join('')}</div>`:''}
  ${p.paints.length?`<div class="chips fpp">${p.paints.map(k=>pchip(k)).join('')}</div>`:''}
  ${p.recipes.map(r=>`<a class="lrec frec" href="#/recipe/${esc(r.id)}">${r.kind==='tutorial'?(r.cover?`<img class="rthumb" src="${imgURL(r.cover)}" alt="" loading="lazy">`:''):stripHTML(r.layers)}<span class="tag ${kindOf(r).c}">${kindOf(r).t}</span><b>${esc(r.title)}</b> <span class="s">by ${esc(r.author)}</span></a>`).join('')}`;
 return `<div class="fpost${p.first?' first':''}" data-p="${esc(p.id)}" id="post-${esc(p.id)}">${head}
 ${p.blockedByMe?`<p class="s">From a painter you blocked. <button class="lnk" type="button" data-sh>Show it anyway</button></p><div hidden data-bc>${content}</div>`:content}
 <div class="row">${vote}${p.mine&&!(th.locked&&!ME.admin)?'<button class="lnk" type="button" data-ed>Edit</button>':''}${p.mine||ME?.admin?'<button class="lnk" type="button" data-dl>Delete</button>':''}
 ${ME?.admin?`<button class="lnk" type="button" data-hd="${p.hiddenByMod?0:1}">${p.hiddenByMod?'Restore':'Remove'}</button>`:''}${!p.mine?'<button class="lnk rpb" type="button" data-rp>⚑ Report</button>':''}<span class="err" data-er></span></div></div>`}

async function forumThread(id){
 const el=$('v-forum');
 let d;try{d=await api('/forum/threads/'+encodeURIComponent(id))}catch(e){el.innerHTML=`<p><a class="bk" href="#/forum">← Forum</a></p><p class="err">${esc(e.message)}</p>`;return}
 const th=d.thread,own=ME&&th.author.id===ME.id,admin=!!ME?.admin,F=d.follow;
 const replies=d.posts.filter(p=>!p.first).length;
 el.innerHTML=`<p><a class="bk" href="#/forum/c/${esc(th.category.id)}">← ${esc(th.category.name)}</a></p>
 <h1 id="fTt">${esc(th.title)}</h1>
 <p class="s">${th.pinned?'<span class="tag tpin">📌 Pinned</span>':''}${th.locked?'<span class="tag">🔒 Locked</span>':''}<span class="tag fcat">${esc(th.category.name)}</span>started ${fmtDate(th.created_at)} · ${nReplies(replies)}</p>
 <div class="row">${ME?`<button class="btn${F?' on':''}" type="button" id="fFol" aria-pressed="${!!F}">${F?'★ Following':'☆ Follow thread'}</button>${d.mail&&ME.email?`<label class="s" id="fMailL"${F?'':' hidden'}><input type="checkbox" id="fMail"${F?.mail?' checked':''}> Email me about new replies</label>`:''}`:'<a class="btn" href="#/account">☆ Sign in to follow</a>'}
  ${own||admin?'<button class="btn" type="button" id="fEdT">Edit title</button>':''}
  ${admin?`<button class="btn" type="button" id="fPin">${th.pinned?'Unpin':'📌 Pin'}</button><button class="btn" type="button" id="fLock">${th.locked?'Unlock':'🔒 Lock'}</button>`:''}
  ${own||admin?`<select class="inp" id="fMove" aria-label="Move to category" style="width:auto"></select>`:''}
  ${admin||(own&&!replies)?'<button class="btn dan" type="button" id="fDelT">Delete thread</button>':''}<span class="s" id="fAct"></span></div>
 <div id="fPosts">${d.posts.map(p=>postHTML(p,th)).join('')}</div>
 <div id="fReply"></div>`;
 const act=async(fn,after)=>{try{await fn();after()}catch(e){$('fAct').className='err';$('fAct').textContent=e.message}};
 const R=$('fReply');
 if(d.why==='signin')R.innerHTML=signInLink('Registered painters can reply.');
 else if(d.why)R.innerHTML=`<p class="s">${esc(d.why)}</p>`;
 else forumComposer(R,{},{label:'Reply',go:'Post reply'},async x=>{await api(`/forum/threads/${id}/posts`,{method:'POST',body:x});await forumThread(id);$('fPosts').lastElementChild?.scrollIntoView({block:'center'});unread()});
 unread();
 // Following, and whether it emails.
 if($('fFol'))$('fFol').onclick=()=>act(async()=>{const r=await api(`/forum/threads/${id}/follow`,{method:'PUT',body:{on:!d.follow,mail:true}});d.follow=r.follow},()=>{
  const b=$('fFol'),on=!!d.follow;b.textContent=on?'★ Following':'☆ Follow thread';b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);
  if($('fMailL')){$('fMailL').hidden=!on;$('fMail').checked=!!d.follow?.mail}$('fAct').className='s';$('fAct').textContent=on?'New replies will show in Messages.':''});
 if($('fMail'))$('fMail').onchange=()=>act(()=>api(`/forum/threads/${id}/follow`,{method:'PUT',body:{on:true,mail:$('fMail').checked}}),()=>{$('fAct').className='s';$('fAct').textContent=$('fMail').checked?'One email per thread until you open it again.':'No emails for this thread.'});
 if($('fEdT'))$('fEdT').onclick=()=>{const h=$('fTt');h.innerHTML=`<input class="inp" id="fTi" maxlength="120" value="${esc(th.title)}"> <button class="btn pri" type="button" id="fTs">Save</button>`;$('fTi').focus();
  $('fTs').onclick=()=>act(()=>api('/forum/threads/'+id,{method:'PUT',body:{title:$('fTi').value}}),()=>forumThread(id))};
 if($('fPin'))$('fPin').onclick=()=>act(()=>api('/forum/threads/'+id,{method:'PUT',body:{pinned:!th.pinned}}),()=>forumThread(id));
 if($('fLock'))$('fLock').onclick=()=>act(()=>api('/forum/threads/'+id,{method:'PUT',body:{locked:!th.locked}}),()=>forumThread(id));
 if($('fMove'))forumCats().then(cs=>{const S=$('fMove');if(!S)return;S.innerHTML=cs.map(c=>`<option value="${esc(c.id)}"${c.id===th.category.id?' selected':''}>${c.id===th.category.id?'In: ':'Move to: '}${esc(c.name)}</option>`).join('');
  S.onchange=()=>act(()=>api('/forum/threads/'+id,{method:'PUT',body:{category:S.value}}),()=>{fCats=null;forumThread(id)})}).catch(()=>{});
 if($('fDelT'))$('fDelT').onclick=e=>{const b=e.target;if(!b.dataset.c){b.dataset.c=1;b.textContent='Click again to delete the whole thread';return}
  act(()=>api('/forum/threads/'+id,{method:'DELETE'}),()=>{fCats=null;location.hash='#/forum/c/'+th.category.id})};
 // The buttons on each post.
 $('fPosts').querySelectorAll('[data-p]').forEach(P=>{const pid=P.dataset.p,p=d.posts.find(x=>x.id===pid),q=s=>P.querySelector(s),err=t=>{const e=q('[data-er]');if(e)e.textContent=t};
  if(q('[data-sh]'))q('[data-sh]').onclick=e=>{e.target.parentElement.hidden=true;q('[data-bc]').hidden=false};
  P.querySelectorAll('.fpp .chip').forEach(c=>c.onclick=()=>{const k=BYKEY.get(c.dataset.k);if(k)paintLook(k)});
  if(q('[data-vt]'))q('[data-vt]').onclick=async e=>{const b=e.currentTarget;b.disabled=true;
   try{const v=await api(`/forum/posts/${pid}/vote`,{method:'PUT',body:{on:!p.voted}});p.voted=v.voted;p.votes=v.votes;b.classList.toggle('on',p.voted);b.setAttribute('aria-pressed',p.voted);b.querySelector('span').textContent=`${p.voted?'Upvoted':'Upvote'} · ${p.votes}`}
   catch(x){err(x.message)}b.disabled=false};
  if(q('[data-rp]'))q('[data-rp]').onclick=()=>openReport('forum',pid,th.title);
  if(q('[data-hd]'))q('[data-hd]').onclick=e=>act(()=>api('/forum/posts/'+pid,{method:'PUT',body:{hidden:e.target.dataset.hd==='1'}}),()=>forumThread(id));
  if(q('[data-dl]'))q('[data-dl]').onclick=async e=>{const b=e.target;if(!b.dataset.c){b.dataset.c=1;b.textContent=p.first&&!replies?'Click again to delete the post and thread':'Click again to delete';return}
   try{const r=await api('/forum/posts/'+pid,{method:'DELETE'});if(r.thread==='deleted'){fCats=null;location.hash='#/forum/c/'+th.category.id}else forumThread(id)}catch(x){err(x.message)}};
  if(q('[data-ed]'))q('[data-ed]').onclick=()=>{const box=document.createElement('div');P.replaceWith(box);
   forumComposer(box,{body:p.body,images:p.images,paints:p.paints,recipes:p.recipes},{label:'Edit your post',go:'Save',going:'Saving…',cancel:()=>forumThread(id)},
    async x=>{await api('/forum/posts/'+pid,{method:'PUT',body:x});forumThread(id)})}});
 const h=location.hash.match(/[?&]p=([\w-]+)/);if(h)document.getElementById('post-'+h[1])?.scrollIntoView({block:'center'})}

/* ---------- live chat ---------- */
// Chat is a popup over whatever page you're on, opened and closed with 💬 in the nav. It stays open from page to page
// until it is closed. Links to #/chat/<room>?m=<message> (from Messages) open it on that message and leave the page as it was.
// Every signed-in page keeps one live connection to the site. It brings new messages, edits and reactions in any room,
// and says who is online: everyone signed in with the site open. They're active (green) when it was used in the last
// ACTIVE_MS and away (amber) otherwise, or when the tab has been hidden for over HIDDEN_MS; closing the site takes them
// off the list. While the connection is down, the open popup fetches new messages every 5 seconds instead.
const C_PHOTOS=4,C_PAINTS=6,CHK='pd-chat',CHO='pd-chat-open',ACTIVE_MS=15*60000,HIDDEN_MS=5*60000;
const CT={ready:false,open:false,pending:null,ws:null,poll:0,rooms:[],room:null,msgs:[],pins:[],more:false,online:[],blocks:new Set(),emoji:[],why:'',live:false,
 reply:null,images:[],paints:[],ment:new Map(),cache:new Map(),boxFor:null,pre:false,busy:0,readT:0,seq:0,act:Date.now(),hidAt:0,state:'active'};
const chatTime=t=>{const d=new Date(t),hm=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});return d.toDateString()===new Date().toDateString()?hm:d.toLocaleDateString([],{month:'short',day:'numeric'})+', '+hm};
// The text with links, and the painters it mentions picked out (you in yellow).
function chatBody(m){return linkify(m.body).split(/(<a [^>]*>.*?<\/a>)/).map((h,i)=>{if(i%2)return h;for(const x of m.mentions){const t='@'+esc(x.name);h=h.split(t).join(`<span class="at${x.id===ME.id?' me':''}">${t}</span>`)}return h}).join('')}
// One message. A message straight after another from the same painter (within 5 minutes) drops the name and picture.
function chatMsgHTML(m,prev){
 const mine=m.author.id===ME.id,grp=prev&&prev.author.id===m.author.id&&!m.reply&&m.created_at-prev.created_at<300000,atme=m.mentions.some(x=>x.id===ME.id);
 const rx=Object.entries(m.reactions).map(([e,ids])=>`<button class="crx${ids.includes(ME.id)?' on':''}" type="button" data-rx="${e}" aria-pressed="${ids.includes(ME.id)}" title="${ids.length} ${ids.length===1?'reaction':'reactions'}">${e} ${ids.length}</button>`).join('');
 const content=`${m.reply?`<button class="crep" type="button" data-jump="${esc(m.reply.id)}">↪ ${m.reply.gone?'<i>a deleted message</i>':`<b>${esc(m.reply.name)}</b> ${esc(m.reply.body)}`}</button>`:''}
  ${m.body?`<div class="cbody">${chatBody(m)}${m.edited_at?' <span class="s">(edited)</span>':''}</div>`:''}
  ${m.images.length?`<div class="cimgs">${m.images.map(id=>`<a href="${imgURL(id)}" target="_blank" data-big="${esc(id)}"><img src="${imgURL(id)}" alt="Photo" loading="lazy"></a>`).join('')}</div>`:''}
  ${m.paints.length?`<div class="chips cpp">${m.paints.map(k=>pchip(k)).join('')}</div>`:''}
  ${rx?`<div class="crxs">${rx}</div>`:''}`;
 const b=(a,t,i)=>`<button type="button" data-a="${a}" aria-label="${t}">${i}</button>`;
 const acts=(CT.why?'':b('reply','Reply','↪')+b('react','React','☺'))+(mine&&!CT.why?b('edit','Edit','✎'):'')+(mine||ME.admin?b('del','Delete','🗑'):'')
  +(ME.admin?b('pin',m.pinned?'Unpin':'Pin','📌')+b('hide',m.hiddenByMod?'Restore':'Remove for everyone',m.hiddenByMod?'↺':'⊘')+(!mine&&m.author.id?b('mute','Mute in chat','🔇'):''):'')
  +(!mine&&m.author.id?b('report','Report','⚑'):'');
 const av=m.author.id?`<a class="cav" href="#/u/${esc(m.author.id)}" tabindex="-1">${avHTML(m.author)}</a>`:`<span class="cav">${avHTML(m.author)}</span>`;
 return `<div class="cmsg${grp?' grp':''}${atme?' atme':''}${m.hiddenByMod||m.authorBlocked?' rem':''}" data-m="${esc(m.id)}" id="cm-${esc(m.id)}">${grp?'<span></span>':av}<div class="cc">
 ${grp?'':`<div class="cwho">${m.author.id?`<a href="#/u/${esc(m.author.id)}"><b>${esc(m.author.name)}</b></a>`:`<b>${esc(m.author.name)}</b>`}<span class="s" title="${new Date(m.created_at).toLocaleString()}">${chatTime(m.created_at)}</span>${m.pinned?' <span class="tag tpin">📌 pinned</span>':''}${m.hiddenByMod?' <span class="tag dang">removed</span>':''}${m.authorBlocked?' <span class="tag dang">author blocked</span>':''}</div>`}
 ${CT.blocks.has(m.author.id)?`<p class="s">From a painter you blocked. <button class="lnk" type="button" data-sh>Show it</button></p><div hidden data-bc>${content}</div>`:content}
 <div class="cact">${acts}</div><div data-x></div></div></div>`}

const nearEnd=L=>L.scrollHeight-L.scrollTop-L.clientHeight<80;
// Redraw the messages, keeping the reader where they were (or at the bottom if they were there).
function chatDraw(stick){
 const L=$('chList');if(!L||!CT.room)return;const end=stick||nearEnd(L),fromEnd=L.scrollHeight-L.scrollTop;
 L.innerHTML=(CT.more?'<p style="text-align:center"><button class="btn sm" type="button" id="chOld">Load older messages</button></p>':'')
  +(CT.msgs.length?CT.msgs.map((m,i)=>chatMsgHTML(m,CT.msgs[i-1])).join(''):`<p class="s" style="padding:0 14px">No messages in #${esc(CT.room.name)} yet. Say hello!</p>`)
  +'<button class="btn sm pri cnew" type="button" id="chNew" hidden>New messages ↓</button>';
 L.scrollTop=end?L.scrollHeight:L.scrollHeight-fromEnd;CT.stick=end;
 if($('chOld'))$('chOld').onclick=()=>chatOlder()}
function chatPins(){const B=$('chPinB'),P=$('chPins');if(!B)return;B.hidden=!CT.pins.length;B.textContent=`📌 ${CT.pins.length}`;B.title=`${CT.pins.length} pinned`;
 P.innerHTML=CT.pins.map(m=>`<button type="button" data-jump="${esc(m.id)}"><b>${esc(m.author.name)}:</b> ${esc(m.body||'(photo)')}</button>`).join('');if(!CT.pins.length)P.hidden=true}
function chatOnline(){const O=$('chOn'),B=$('chOnB');if(!O)return;
 // An older hub sends no active flag: everyone it lists is active.
 const on=CT.online,act=on.filter(u=>u.active!==false),away=on.filter(u=>u.active===false),row=u=>`<a class="u${u.active===false?' away':''}" href="#/u/${esc(u.id)}" title="${u.active===false?'Away: site open but not used for a while':'Active now'}">${avHTML(u)}<span>${esc(u.name)}</span></a>`;
 O.innerHTML=`<h2>${away.length?'Active':'Online now'} · ${act.length}</h2>${act.map(row).join('')}${away.length?`<h2>Away · ${away.length}</h2>${away.map(row).join('')}`:''}${on.length?'':`<p class="s">${CT.live?'Connecting…':'Live updates are off, so new messages arrive every few seconds.'}</p>`}`;
 B.textContent=`● ${on.length} online`;B.title=away.length?`${act.length} active, ${away.length} away`:''}
function chatRooms(){const R=$('chRooms');if(!R)return;
 R.innerHTML=CT.rooms.filter(r=>!r.archived||ME.admin).map(r=>`<button type="button" class="croom${r.id===CT.room?.id?' on':''}${r.unread&&r.id!==CT.room?.id?' new':''}${r.archived?' arch':''}" data-room="${esc(r.id)}"><span># ${esc(r.name)}</span>${r.id!==CT.room?.id&&r.mentions?`<b class="bdg" title="Mentions you">${r.mentions}</b>`:r.unread&&r.id!==CT.room?.id?'<i title="New messages"></i>':''}</button>`).join('')}
function chatTop(){const r=CT.room,T=$('chTopic');if(!T||!r)return;
 $('chName').textContent='# '+r.name;T.innerHTML=linkify((r.topic||'')+(r.slow?` · slow mode: one message every ${r.slow} s`:'')+(r.archived?' · archived':''));T.title=T.textContent}
// The 💬 button shows how many messages mention you, or a dot when a room has something new.
function chatBadge(){const D=$('chatD');if(!D)return;const rs=CT.rooms.filter(r=>!r.archived&&!(CT.open&&r.id===CT.room?.id)),n=rs.reduce((a,r)=>a+(r.mentions||0),0),u=rs.some(r=>r.unread);
 D.hidden=!n&&!u;D.textContent=n?(n>99?'99+':n):'';D.classList.toggle('dot',!n&&u);$('chatN').title=n?`Chat (${n} mention${n===1?'':'s'})`:u?'Chat (new messages)':'Chat'}

// Add or replace messages (from the server, the live connection or a catch-up), oldest first.
function chatMerge(list){let added=false;for(const m of list){const i=CT.msgs.findIndex(x=>x.id===m.id);if(i>=0)CT.msgs[i]=m;else{CT.msgs.push(m);added=true}}
 if(added)CT.msgs.sort((a,b)=>a.created_at-b.created_at);return added}
function chatIncoming(list){const L=$('chList');if(!L)return;const end=nearEnd(L),mine=list.every(m=>m.author.id===ME.id);
 if(!chatMerge(list))return chatDraw();chatDraw(end||mine);
 if(!(end||mine))$('chNew').hidden=false,$('chNew').onclick=()=>{L.scrollTop=L.scrollHeight;$('chNew').hidden=true};
 chatSeen()}
// The room counts as read while the popup shows it and the page is visible (sent at most every few seconds).
function chatSeen(){if(!CT.open||document.visibilityState!=='visible'||!CT.room)return;const r=CT.rooms.find(x=>x.id===CT.room.id);if(r){r.unread=false;r.mentions=0}chatBadge();
 const t=Date.now();if(t-CT.readT<4000)return;CT.readT=t;api(`/chat/rooms/${CT.room.id}/read`,{method:'PUT'}).then(()=>unread()).catch(()=>{})}
async function chatCatchUp(){const s=CT.seq,last=CT.msgs[CT.msgs.length-1];if(!CT.open||!CT.room)return;
 try{const d=await api(`/chat/rooms/${CT.room.id}/messages${last?'?after='+last.created_at:''}`);if(s===CT.seq&&d.messages.length)chatIncoming(d.messages)}catch(e){}}
function chatPolling(on){clearInterval(CT.poll);CT.poll=on?setInterval(chatCatchUp,5000):0}
// The page of messages before the oldest one shown (ignored if the reader has moved to another room meanwhile).
async function chatOlder(){const first=CT.msgs[0],id=CT.room?.id;if(!first)return;
 const d=await api(`/chat/rooms/${id}/messages?before=${first.created_at}`);if(CT.room?.id!==id)return;
 CT.more=d.more;CT.msgs=[...d.messages,...CT.msgs.filter(m=>!d.messages.some(x=>x.id===m.id))];
 const L=$('chList'),fromEnd=L.scrollHeight-L.scrollTop;chatDraw();L.scrollTop=L.scrollHeight-fromEnd}
// Scroll to a message, loading older pages until it turns up (up to 10 pages back).
async function chatJump(id){for(let i=0;i<10&&!CT.msgs.some(m=>m.id===id)&&CT.more;i++)try{await chatOlder()}catch(e){break}
 const el=document.getElementById('cm-'+id);if(!el){$('chE').textContent='That message is no longer here.';return}
 el.scrollIntoView({block:'center'});el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),2000)}

// The site-wide live connection, reconnecting with a growing wait.
function chatConnect(tries=0){
 if(!CT.live||!ME)return chatPolling(true);
 let ws;try{ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/api/chat/ws`)}catch(e){return chatPolling(true)}
 CT.ws=ws;let ping=0;
 ws.onopen=()=>{tries=0;chatPolling(false);ping=setInterval(()=>{try{ws.send('ping')}catch(e){}},30000);if(CT.state!=='active')ws.send(CT.state);chatCatchUp()};
 ws.onmessage=e=>{if(e.data==='pong')return;let d;try{d=JSON.parse(e.data)}catch(x){return}
  const here=CT.open&&d.room===CT.room?.id;
  if(d.type==='presence'){CT.online=d.users;chatOnline()}
  else if(d.type==='msg'){if(here)return chatIncoming([d.m]);const c=CT.cache.get(d.room);if(c&&!c.msgs.some(x=>x.id===d.m.id))c.msgs.push(d.m);const r=CT.rooms.find(x=>x.id===d.room);if(!r||d.m.author.id===ME.id)return;
   r.unread=true;if(d.m.mentions.some(x=>x.id===ME.id)){r.mentions=(r.mentions||0)+1;unread()}chatRooms();chatBadge()}
  else if(!here){if(d.type==='room'){const i=CT.rooms.findIndex(r=>r.id===d.room);if(i>=0){CT.rooms[i]={...CT.rooms[i],...d.room};chatRooms()}}}
  else if(d.type==='update'){chatMerge([d.m]);CT.pins=CT.pins.filter(x=>x.id!==d.m.id);if(d.m.pinned)CT.pins.unshift(d.m);chatPins();chatDraw()}
  else if(d.type==='delete'){CT.msgs=CT.msgs.filter(x=>x.id!==d.id);CT.pins=CT.pins.filter(x=>x.id!==d.id);chatPins();chatDraw()}
  else if(d.type==='react'){const m=CT.msgs.find(x=>x.id===d.id);if(m){m.reactions=d.reactions;chatDraw()}}
  else if(d.type==='room'){CT.room=d.room;const i=CT.rooms.findIndex(r=>r.id===d.room.id);if(i>=0)CT.rooms[i]={...CT.rooms[i],...d.room};chatTop();chatRooms()}};
 ws.onclose=()=>{clearInterval(ping);if(CT.ws!==ws)return;CT.ws=null;CT.online=[];chatOnline();chatPolling(true);
  CT.retry=setTimeout(()=>{if(CT.ws===null&&ME)chatConnect(tries+1)},Math.min(30000,1000*2**tries))}}
function chatDisconnect(){clearTimeout(CT.retry);chatPolling(false);const ws=CT.ws;CT.ws=null;if(ws){ws.onclose=ws.onmessage=null;try{ws.close()}catch(e){}}}
// Active or away: any click, key, scroll or touch counts as activity.
function chatState(){const t=Date.now(),s=(document.hidden&&t-CT.hidAt>HIDDEN_MS)||t-CT.act>ACTIVE_MS?'idle':'active';
 if(s!==CT.state){CT.state=s;try{CT.ws?.readyState===1&&CT.ws.send(s)}catch(e){}}}
['pointerdown','keydown','scroll','touchstart','mousemove'].forEach(ev=>addEventListener(ev,()=>{CT.act=Date.now();if(CT.state!=='active')chatState()},{passive:true,capture:true}));
document.addEventListener('visibilitychange',()=>{if(document.hidden)CT.hidAt=Date.now();else{CT.act=Date.now();chatSeen()}chatState()});
setInterval(chatState,20000);

// After sign-in (or sign-out): the rooms and the 💬 badge, the live connection, and the popup if it was left open.
async function chatStart(){
 chatDisconnect();CT.ready=false;CT.cache.clear();CT.boxFor=null;CT.pre=false;
 $('chatN').hidden=!(INFO&&INFO.chat&&API);$('wChat').hidden=$('chatN').hidden;
 if(!ME||!INFO?.chat){CT.rooms=[];chatBadge();if(CT.open||CT.pending){CT.pending=null;chatShell()}return}
 // The first load after sign-in uses the rooms and blocks that came with the account (/api/me?boot=1).
 const B=BOOT||{};BOOT=null;
 try{const [d,bl]=await Promise.all([B.chat||api('/chat'),INFO.messages?(B.blocks||api('/blocks')):null]);if(d.unavailable)return chatFail();Object.assign(CT,{rooms:d.rooms,emoji:d.emoji,live:d.live,why:d.why});
  if(bl)CT.blocks=new Set(bl.blocks.map(b=>b.id))}catch(e){return chatFail()}
 CT.ready=true;chatBadge();chatConnect();
 let open=false;try{open=localStorage.getItem(CHO)==='1'}catch(e){}
 if(CT.pending){const p=CT.pending;CT.pending=null;chatShow(p.room,p.m)}else if(open)chatShow()}

// Open the popup (on a room, and scrolled to a message), or close it.
// While the account or the rooms are still loading, the popup opens at once with a loading note and fills in when they arrive.
function chatShow(room,m){
 if(!INFO||(!CT.ready&&ME&&INFO.chat)){CT.pending={room,m};chatLoading();return}
 CT.open=true;try{localStorage.setItem(CHO,'1')}catch(e){}document.body.classList.add('chat-on');$('chatN').classList.add('on');
 chatShell();if(ME&&CT.ready)chatRoom(room||CT.room?.id,m)}
function chatFail(){if(!CT.pending)return;CT.pending=null;const M=$('chatPop').querySelector('.cpmsg');if(M&&!$('chatPop').dataset.on)M.innerHTML='<p class="err">Chat couldn\'t load. Please try again in a moment.</p>'}
function chatLoading(){const P=$('chatPop');if(P.dataset.on)return;P.hidden=false;document.body.classList.add('chat-on');$('chatN').classList.add('on');
 P.innerHTML='<div class="cphead"><b class="cpn">💬 Chat</b><span class="sp"></span><button class="cpx" type="button" id="chX" aria-label="Close chat">×</button></div><div class="cpmsg"><p class="s">Loading…</p></div>';
 $('chX').onclick=()=>{CT.pending=null;chatHide()}}
function chatHide(){CT.open=false;CT.seq++;try{localStorage.setItem(CHO,'0')}catch(e){}$('chatPop').hidden=true;document.body.classList.remove('chat-on');$('chatN').classList.remove('on');
 if(!CT.ws)chatPolling(false);chatBadge()}
window.pdChat=()=>CT.open||CT.pending?(CT.pending=null,chatHide()):chatShow();
// The popup's frame: header, rooms, messages and the writing box (filled in by chatRoom).
function chatShell(){const P=$('chatPop');P.hidden=false;
 if(!ME||!INFO?.chat){P.innerHTML=`<div class="cphead"><b class="cpn">💬 Chat</b><span class="sp"></span><button class="cpx" type="button" id="chX" aria-label="Close chat">×</button></div>
  <div class="cpmsg">${INFO?.chat?`<p>Live chat rooms for painters: ask quick questions, share what's on your desk and see who's around.</p>${signInLink('Chat is for members.')}`:'<p class="s">Chat isn\'t open yet. Check back soon.</p>'}</div>`;
  delete P.dataset.on;CT.boxFor=null;$('chX').onclick=chatHide;$('chatPop').querySelector('a')?.addEventListener('click',chatHide);return}
 if(P.dataset.on)return;P.dataset.on=1;CT.boxFor=null;
 P.innerHTML=`<div class="cphead"><b class="cpn" id="chName">💬 Chat</b><span class="s cptp" id="chTopic"></span><span class="sp"></span><button class="btn sm" type="button" id="chPinB" hidden></button>
 <button class="btn sm" type="button" id="chOnB" aria-controls="chOn"></button><button class="cpx" type="button" id="chX" aria-label="Close chat" title="Close chat">×</button></div>
 <div class="cpbody"><aside class="crooms"><div id="chRooms"></div>${ME.admin?'<button class="lnk" type="button" id="chManB">Manage rooms</button>':''}</aside>
 <section class="cmain"><div class="cpins" id="chPins" hidden></div><div class="clist" id="chList" aria-live="polite"><p class="s" style="padding:0 14px">Loading…</p></div><div class="cbox" id="chBox"></div></section></div>
 <aside class="conl" id="chOn"></aside><div class="cman" id="chMan" hidden></div>`;
 chatRooms();chatOnline();
 $('chX').onclick=chatHide;
 $('chPinB').onclick=()=>{$('chPins').hidden=!$('chPins').hidden};
 $('chOnB').onclick=e=>{e.stopPropagation();const O=$('chOn'),H=$('chatPop').querySelector('.cphead');if(!O.classList.contains('open')&&H)O.style.top=(H.offsetTop+H.offsetHeight+6)+'px';O.classList.toggle('open')};
 $('chOn').onclick=e=>{if(e.target.closest('a'))$('chOn').classList.remove('open')};
 $('chPins').onclick=e=>{const b=e.target.closest('[data-jump]');if(b)chatJump(b.dataset.jump)};
 $('chRooms').onclick=e=>{const b=e.target.closest('[data-room]');if(b)chatRoom(b.dataset.room)};
 $('chList').onclick=chatClick;
 // Photos finish loading after the list is drawn: keep a reader who was at the bottom there.
 {const L=$('chList');L.onscroll=()=>{CT.stick=nearEnd(L)};L.addEventListener('load',e=>{if(e.target.tagName==='IMG'&&CT.stick)L.scrollTop=L.scrollHeight},true)}
 if($('chManB'))$('chManB').onclick=()=>chatManage()}
// Show a room: its newest messages, pins and the writing box. Rooms seen before (or fetched in the background once
// chat opens) show straight away from a saved copy while a fresh copy loads; that then replaces it in place.
async function chatRoom(id,mid){
 let last='';try{last=localStorage.getItem(CHK)||''}catch(e){}
 const room=CT.rooms.find(r=>r.id===id)||CT.rooms.find(r=>r.id===last&&!r.archived)||CT.rooms.find(r=>!r.archived);
 if(!room){$('chList').innerHTML='<p class="s" style="padding:0 14px">There are no chat rooms yet.</p>';return}
 try{localStorage.setItem(CHK,room.id)}catch(e){}
 const s=++CT.seq;
 if(CT.room?.id!==room.id){chatKeep();Object.assign(CT,{reply:null,images:[],paints:[],ment:new Map(),readT:0});
  const c=CT.cache.get(room.id);
  if(c){chatOpen(c,mid);mid=null}
  else{Object.assign(CT,{room,msgs:[],more:false,pins:[]});CT.boxFor=null;chatRooms();chatTop();chatPins();
   $('chList').innerHTML='<p class="s" style="padding:0 14px">Loading…</p>';$('chBox').innerHTML=''}}
 let c;try{c=await chatFetch(room.id)}catch(e){if(s===CT.seq&&CT.boxFor!==room.id)$('chList').innerHTML=`<p class="err" style="padding:0 14px">${esc(e.message)}</p>`;return}
 if(s!==CT.seq)return;
 chatOpen(c,mid);
 if(!CT.ws)chatPolling(true);
 chatPrefetch()}
const chatFetch=id=>api(`/chat/rooms/${id}/messages`).then(m=>{const c={room:m.room,msgs:m.messages,more:m.more,pins:m.pins,why:m.why};CT.cache.set(id,c);return c});
// Save the room being left, as it stands (with any older pages loaded and live messages), for coming back to.
function chatKeep(){if(CT.room&&CT.boxFor===CT.room.id)CT.cache.set(CT.room.id,{room:CT.room,msgs:CT.msgs,more:CT.more,pins:CT.pins,why:CT.why})}
// Once a room is open, fetch the other rooms one at a time so the first switch to each is instant too.
async function chatPrefetch(){if(CT.pre)return;CT.pre=true;
 for(const r of CT.rooms)if(!r.archived&&!CT.cache.has(r.id)){if(!CT.open)break;try{await chatFetch(r.id)}catch(e){}}}
// Put a room on screen. The first time it is drawn (a switch) it scrolls to the bottom and builds the writing box; a
// fresh copy of the room already showing keeps older pages, newer live messages, the scroll and anything being typed.
function chatOpen(c,mid){
 const first=CT.boxFor!==c.room.id,why=CT.why;let msgs=c.msgs,more=c.more;
 if(!first&&msgs.length){const a=msgs[0].created_at,z=msgs[msgs.length-1].created_at,old=CT.msgs.filter(x=>x.created_at<a);
  msgs=[...old,...msgs,...CT.msgs.filter(x=>x.created_at>z)];if(old.length)more=CT.more}
 Object.assign(CT,{room:c.room,msgs,more,pins:c.pins,why:c.why});
 chatRooms();chatTop();chatPins();chatDraw(first);chatSeen();
 if(first||CT.why!==why){CT.boxFor=c.room.id;chatBox()}
 if(mid)chatJump(mid);else if(first&&matchMedia('(hover: hover)').matches)$('chT')?.focus()}
function chatBox(){
 $('chBox').innerHTML=CT.why?`<p class="s">${esc(CT.why)}</p><p class="s" id="chE" role="alert"></p>`:`<div class="creply" id="chRep" hidden></div><div class="catt"><div class="pgal ed" id="chImgs"></div><div class="chips" id="chPcs"></div></div>
  <div class="fps" id="chPs" hidden></div><div class="cemo" id="chEm" role="group" aria-label="Emoji" hidden></div><div class="res cat" id="chAt" hidden></div>
  <div class="cin"><label class="btn sm" title="Add a photo" aria-label="Add a photo">📷<input type="file" accept="image/*" multiple hidden id="chF"></label><button class="btn sm" type="button" id="chPB" title="Tag a paint" aria-label="Tag a paint">🎨</button><button class="btn sm" type="button" id="chEB" title="Add an emoji" aria-label="Add an emoji" aria-expanded="false">😀</button>
  <textarea id="chT" rows="1" maxlength="1000" placeholder="Message #${esc(CT.room.name)}" aria-label="Message"></textarea><button class="btn pri" type="button" id="chS">Send</button></div>
  <p class="s" id="chE" role="alert"></p>`;
 if(!CT.why)chatComposer()}
// Photos in chat open large over the page; a tap anywhere (or Esc) closes them.
$('chImg').onclick=()=>$('chImg').close();
// Any photo link marked data-big opens in the lightbox instead of a new tab. Ctrl/Cmd/middle-click still open a tab.
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[data-big]');if(!a||e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const d=$('chImg');if(!d||d.open)return;e.preventDefault();$('chImgI').src=imgURL(a.dataset.big);$('chImgI').alt=a.querySelector('img')?.alt||'Photo';d.showModal()});
// On phones the popup covers the page, so following a link out of it (a profile) closes it.
// The online list sits below the header (never over the close button) and closes on any tap outside it or Escape.
$('chatPop').addEventListener('click',e=>{const O=$('chOn');if(O?.classList.contains('open')&&!e.target.closest('#chOn,#chOnB'))O.classList.remove('open')});
$('chatPop').addEventListener('keydown',e=>{if(e.key==='Escape'&&$('chOn')?.classList.contains('open')){e.stopPropagation();$('chOn').classList.remove('open')}});
$('chatPop').addEventListener('click',e=>{if(innerWidth<=700&&e.target.closest('a[href^="#/"]'))chatHide()});

// The writing box: text with @mentions, a photo or two, paint chips, and the message being replied to.
// The chat composer's emoji picker: everyday faces and hands first, then the hobby bench.
const CHAT_EMOJI=['😀','😄','😂','🤣','😊','😍','🥰','😎','🤩','🤔','😮','😢','😭','😅','🙃','😴','🤯','🥳','👍','👎','👏','🙌','🙏','💪','👀','✌️','🤞','👋','❤️','🧡','💛','💚','💙','💜','🖤','🤍','🔥','✨','💯','⭐','🎉','✅','❌','⚠️','🎨','🖌️','🖍️','🧪','💧','🎲','⚔️','🛡️','🐉','💀','🧙','🏰','🤖','👾','🌈','☕'];
function chatComposer(){
 const T=$('chT'),A=$('chAt'),E=$('chE');
 const grow=()=>{T.style.height='auto';T.style.height=Math.min(160,T.scrollHeight+6)+'px'};
 const draw=()=>{
  $('chImgs').innerHTML=CT.images.map((id,i)=>`<div><img src="${imgURL(id)}" alt=""><button class="x" type="button" data-xi="${i}" title="Remove photo">×</button></div>`).join('');
  $('chPcs').innerHTML=CT.paints.map(k=>pchip(k,true)).join('');
  $('chImgs').querySelectorAll('[data-xi]').forEach(b=>b.onclick=()=>{CT.images.splice(+b.dataset.xi,1);draw()});
  $('chPcs').querySelectorAll('.x').forEach(x=>x.onclick=()=>{CT.paints=CT.paints.filter(k=>k!==x.closest('.chip').dataset.k);draw()});
  const R=$('chRep');R.hidden=!CT.reply;if(CT.reply){R.innerHTML=`<span>↪ Replying to <b>${esc(CT.reply.author.name)}</b>: ${esc(CT.reply.body)}</span><button class="lnk" type="button">Cancel</button>`;R.querySelector('button').onclick=()=>{CT.reply=null;draw()}}};
 CT.drawBox=draw;draw();
 $('chF').onchange=async e=>{const fs=[...e.target.files];e.target.value='';
  for(const f of fs){if(CT.images.length>=C_PHOTOS){E.textContent=`Up to ${C_PHOTOS} photos a message.`;break}
   CT.busy++;E.className='s';E.textContent='Uploading photo…';try{CT.images.push(await uploadPhoto(f));draw();E.textContent=''}catch(err){E.className='err';E.textContent=err.message}CT.busy--}};
 $('chPB').onclick=()=>{const b=$('chPs');b.hidden=!b.hidden;if(!b.hidden&&!b.firstChild)paintSearch(b,()=>CT.paints,k=>{if(CT.paints.length>=C_PAINTS){E.textContent=`Up to ${C_PAINTS} paints a message.`;return}CT.paints.push(k);draw();b.hidden=true;b.querySelector('input[type=search]').value='';b.querySelector('.res').hidden=true;T.focus()});if(!b.hidden)b.querySelector('input').focus()};
 // Emoji go in at the caret; the picker stays open for a few in a row and keeps the caret in the box.
 const EP=$('chEm'),EB=$('chEB'),emo=on=>{EP.hidden=!on;EB.setAttribute('aria-expanded',on);if(on&&!EP.firstChild)EP.innerHTML=CHAT_EMOJI.map(em=>`<button type="button" data-em="${em}" aria-label="${em}">${em}</button>`).join('')};
 EB.onclick=()=>{emo(EP.hidden);T.focus()};
 EP.onmousedown=e=>e.preventDefault();
 EP.onclick=e=>{const b=e.target.closest('[data-em]');if(!b)return;T.focus();T.setRangeText(b.dataset.em,T.selectionStart,T.selectionEnd,'end');grow()};
 // @mentions: painters online or recently talking here first, then anyone on the Painters list.
 let at=null,hits=[],pick=0,seq=0,tm=0;
 const close=()=>{at=null;A.hidden=true};
 const show=()=>{if(!hits.length){A.hidden=true;return}A.hidden=false;A.innerHTML=hits.map((u,i)=>`<div class="pi${i===pick?' on':''}" data-i="${i}" style="${i===pick?'background:var(--yel);color:var(--on-yel)':''}">${avHTML(u)}<span>${esc(u.name)}</span></div>`).join('');
  A.querySelectorAll('[data-i]').forEach(x=>x.onmousedown=e=>{e.preventDefault();choose(+x.dataset.i)})};
 const choose=i=>{const u=hits[i];if(!u||!at)return;const v=T.value,c=T.selectionStart;T.value=v.slice(0,at.start)+'@'+u.name+' '+v.slice(c);CT.ment.set(u.id,u.name);
  const p=at.start+u.name.length+2;T.setSelectionRange(p,p);close();T.focus()};
 const lookup=()=>{const v=T.value.slice(0,T.selectionStart),mt=v.match(/(^|\s)@([^\s@]{0,30})$/);if(!mt)return close();
  const q=mt[2].toLowerCase();at={start:v.length-mt[2].length-1};pick=0;
  const seen=new Map();[...CT.online,...CT.msgs.slice().reverse().map(m=>m.author)].forEach(u=>{if(u.id&&u.id!==ME.id&&!seen.has(u.id))seen.set(u.id,u)});
  hits=[...seen.values()].filter(u=>u.name.toLowerCase().startsWith(q)).slice(0,6);show();
  clearTimeout(tm);if(q.length>=2){const my=++seq;tm=setTimeout(async()=>{try{const d=await api('/people?q='+encodeURIComponent(q));if(my!==seq||!at)return;
   for(const p of d.people||[])if(p.id!==ME.id&&!hits.some(h=>h.id===p.id)&&hits.length<8)hits.push({id:p.id,name:p.name,avatar:p.avatar});show()}catch(e){}},250)}};
 T.oninput=()=>{grow();lookup()};
 T.onblur=()=>setTimeout(close,150);
 T.onkeydown=e=>{
  if(!A.hidden&&hits.length){if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();pick=(pick+(e.key==='ArrowDown'?1:hits.length-1))%hits.length;show();return}
   if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();choose(pick);return}if(e.key==='Escape'){close();return}}
  if(e.key==='Escape'&&!EP.hidden){emo(false);return}
  if(e.key==='Escape'&&CT.reply){CT.reply=null;draw();return}
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}};
 let sending=false;
 const send=async()=>{if(sending)return;if(CT.busy){E.className='err';E.textContent='Please wait for the photo to finish uploading.';return}
  const body=T.value.trim();if(!body&&!CT.images.length)return;
  const mentions=[...CT.ment].filter(([,n])=>body.includes('@'+n)).map(([id])=>id);
  sending=true;$('chS').disabled=true;E.className='s';E.textContent='';
  try{const r=await api(`/chat/rooms/${CT.room.id}/messages`,{method:'POST',body:{body,images:CT.images,paints:CT.paints,mentions,reply_to:CT.reply?.id||null}});
   T.value='';grow();emo(false);CT.images=[];CT.paints=[];CT.reply=null;CT.ment=new Map();draw();chatIncoming([r.message])}
  catch(err){E.className='err';E.textContent=err.message}
  sending=false;$('chS').disabled=false;T.focus()};
 $('chS').onclick=send}

// Clicks on messages: reactions, replies, the action buttons, paint chips and "show it" on blocked painters.
async function chatClick(e){
 const t=e.target,M=t.closest('[data-m]');
 const j=t.closest('[data-jump]');if(j){chatJump(j.dataset.jump);return}
 if(!M)return;const id=M.dataset.m,m=CT.msgs.find(x=>x.id===id),X=M.querySelector('[data-x]'),E=$('chE');if(!m)return;
 const fail=x=>{E.className='err';E.textContent=x.message};
 if(t.closest('[data-sh]')){t.closest('p').hidden=true;M.querySelector('[data-bc]').hidden=false;return}
 const big=t.closest('[data-big]');if(big){e.preventDefault();$('chImgI').src=imgURL(big.dataset.big);$('chImg').showModal();return}
 const ch=t.closest('.cpp .chip');if(ch){const p=BYKEY.get(ch.dataset.k);if(p)paintLook(p,{onWheel:()=>{if(innerWidth<=700)chatHide()}});return}
 const react=async em=>{const on=!(m.reactions[em]||[]).includes(ME.id);try{const r=await api(`/chat/messages/${id}/react`,{method:'PUT',body:{emoji:em,on}});m.reactions=r.reactions;chatDraw()}catch(x){fail(x)}};
 const rx=t.closest('[data-rx]');if(rx){if(!CT.why)react(rx.dataset.rx);return}
 const pk=t.closest('[data-pk]');if(pk){react(pk.dataset.pk);return}
 const b=t.closest('[data-a]');
 if(!b){if(matchMedia('(hover: none)').matches){document.querySelectorAll('.cmsg.act').forEach(x=>x!==M&&x.classList.remove('act'));M.classList.toggle('act')}return}
 const a=b.dataset.a,twice=txt=>{if(b.dataset.c)return true;b.dataset.c=1;b.classList.add('cf');b.textContent=txt;setTimeout(()=>{if(b.isConnected){delete b.dataset.c;b.classList.remove('cf')}},4000);return false};
 if(a==='reply'){CT.reply=m;CT.drawBox&&CT.drawBox();$('chT')?.focus()}
 else if(a==='react')X.innerHTML=X.innerHTML?'':`<div class="cpick">${CT.emoji.map(em=>`<button type="button" data-pk="${em}" aria-label="React ${em}">${em}</button>`).join('')}</div>`;
 else if(a==='report')openReport('chat',id,'#'+CT.room.name);
 else if(a==='del'){if(twice('Sure?'))try{await api('/chat/messages/'+id,{method:'DELETE'});CT.msgs=CT.msgs.filter(x=>x.id!==id);CT.pins=CT.pins.filter(x=>x.id!==id);chatPins();chatDraw()}catch(x){fail(x)}}
 else if(a==='pin')try{const r=await api('/chat/messages/'+id,{method:'PUT',body:{pinned:!m.pinned}});chatMerge([r.message]);CT.pins=CT.pins.filter(x=>x.id!==id);if(r.message.pinned)CT.pins.unshift(r.message);chatPins();chatDraw()}catch(x){fail(x)}
 else if(a==='hide')try{const r=await api('/chat/messages/'+id,{method:'PUT',body:{hidden:!m.hiddenByMod}});chatMerge([r.message]);chatDraw()}catch(x){fail(x)}
 else if(a==='mute'){X.innerHTML=`<div class="row" style="margin:4px 0"><span class="s">Mute ${esc(m.author.name)} in every room for</span>${[[1,'1 hour'],[24,'1 day'],[168,'1 week'],[0,'Lift mute']].map(([h,l])=>`<button class="btn sm${h?' dan':''}" type="button" data-mh="${h}">${l}</button>`).join('')}<span class="s" data-mm></span></div>`;
  X.querySelectorAll('[data-mh]').forEach(x=>x.onclick=async()=>{try{const r=await api('/chat/mutes/'+m.author.id,{method:'PUT',body:{hours:+x.dataset.mh}});X.querySelector('[data-mm]').textContent=r.until?'Muted until '+new Date(r.until).toLocaleString()+'.':'Mute lifted.'}catch(err){fail(err)}})}
 else if(a==='edit'){const C=M.querySelector('.cbody')||M.querySelector('.cc');
  X.innerHTML=`<div class="cin" style="margin:4px 0"><textarea maxlength="1000" aria-label="Edit message">${esc(m.body)}</textarea><button class="btn sm pri" type="button" data-sv>Save</button><button class="btn sm" type="button" data-cx>Cancel</button></div>`;
  if(M.querySelector('.cbody'))C.hidden=true;const TA=X.querySelector('textarea');TA.focus();
  const save=async()=>{try{const r=await api('/chat/messages/'+id,{method:'PUT',body:{body:TA.value,images:m.images,paints:m.paints,mentions:m.mentions.map(x=>x.id)}});chatMerge([r.message]);chatDraw()}catch(x){fail(x)}};
  X.querySelector('[data-sv]').onclick=save;X.querySelector('[data-cx]').onclick=()=>chatDraw();
  TA.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();save()}else if(e.key==='Escape')chatDraw()}}}

// Admins: add, rename, reorder, set slow mode on and archive rooms.
function chatManage(){const P=$('chMan');if(!P.hidden){P.hidden=true;return}P.hidden=false;
 P.innerHTML=`<div class="row"><h2 style="flex:1">Manage rooms <span class="tag">admin</span></h2><button class="cpx" type="button" id="chManX" aria-label="Close">×</button></div><p class="s">Lower numbers come first. Slow mode is the seconds each member waits between messages (0 = off). Archived rooms leave the list and take no new messages; only admins can still open them.</p>
 ${CT.rooms.map(r=>`<div class="row fman" data-rm="${esc(r.id)}"><input class="inp" value="${esc(r.sort)}" type="number" aria-label="Order" style="width:70px"><input class="inp" value="${esc(r.name)}" maxlength="30" aria-label="Name" style="flex:1 1 140px"><input class="inp" value="${esc(r.topic)}" maxlength="120" aria-label="Topic" style="flex:3 1 220px">
  <label class="s">Slow <input class="inp" value="${esc(r.slow)}" type="number" min="0" max="3600" aria-label="Slow mode seconds" style="width:70px"></label><label class="s"><input type="checkbox"${r.archived?' checked':''}> Archived</label><button class="btn sm pri" type="button" data-sv>Save</button><span class="s" data-m></span></div>`).join('')}
 <form class="row" id="chAdd"><input class="inp" id="chAN" maxlength="30" placeholder="New room name" required style="flex:1 1 140px"><input class="inp" id="chAT" maxlength="120" placeholder="Topic" style="flex:3 1 220px"><button class="btn" type="submit">Add room</button><span class="s" id="chAM"></span></form>`;
 $('chManX').onclick=()=>{P.hidden=true};
 P.querySelectorAll('[data-rm]').forEach(r=>{const id=r.dataset.rm,[so,nm,tp,sl]=r.querySelectorAll('.inp'),ar=r.querySelector('[type=checkbox]'),m=r.querySelector('[data-m]');
  r.querySelector('[data-sv]').onclick=async()=>{m.className='s';m.textContent='Saving…';try{const x=await api('/chat/rooms/'+id,{method:'PUT',body:{sort:so.value,name:nm.value,topic:tp.value,slow:sl.value,archived:ar.checked}});
   const i=CT.rooms.findIndex(y=>y.id===id);CT.rooms[i]={...CT.rooms[i],...x.room};if(CT.room.id===id){CT.room=x.room;chatTop()}chatRooms();m.textContent='Saved.'}catch(e){m.className='err';m.textContent=e.message}}});
 $('chAdd').onsubmit=async e=>{e.preventDefault();try{const x=await api('/chat/rooms',{method:'POST',body:{name:$('chAN').value,topic:$('chAT').value}});CT.rooms.push({...x.room,unread:false,mentions:0});P.hidden=true;chatRoom(x.room.id)}catch(err){$('chAM').className='err';$('chAM').textContent=err.message}}}

/* ---------- feedback ---------- */
// Tester checklist (#/testing): app testers tick what works or report a problem per item; answers stay on this
// device until sent, then go to the team as one feedback message (same inbox and email as the Feedback button).
const TESTS=[
 ['Install and sign in',[
  ['inst','Installed the app from Google Play (or the App Store) and opened it'],
  ['icon','The home-screen icon is the ink-brush colour wheel'],
  ['load','The app loads in about 5 seconds, with no blank or white screen'],
  ['look','Picked a look (theme) and it applied everywhere'],
  ['sign','Signed in and landed back in the app, signed in'],
  ['stay','Closed the app fully, reopened it, still signed in']]],
 ['The colour wheel',[
  ['pick','Change paints: ticked my brands and they appeared on the wheel'],
  ['tap','Tapping a paint shows its complements, neighbours and matches'],
  ['zoom','Pinch to zoom, drag, reset, and tapping a paint while zoomed'],
  ['sch','Scheme (complementary, triadic and so on) changes the picks'],
  ['types','Paint types: hiding and showing metallics, washes or inks'],
  ['photo','From a photo suggests sensible paints'],
  ['scroll','Scrolling up and down: no blank boxes, flicker or stuck areas']]],
 ['Matches, ramps and blends',[
  ['match','Matches for a paint I know well look right'],
  ['ramp','Ramps: built a skin, NMM or OSL ramp and the preview updates'],
  ['swap','The swap button on a ramp step tries the next nearest paint'],
  ['blend','Blends: two paints and the steps between them look right'],
  ['save','Saved a ramp or blend as a recipe and found it in Community']]],
 ['My paints and account',[
  ['own','Ticked paints I own and the count updates'],
  ['undo','Unticking 5 or more asks first, and Undo works'],
  ['sug','Suggested paints make sense for my collection'],
  ['sync','Signed in on another device and my paints match'],
  ['prof','Edited my profile name or picture']]],
 ['Community, chat and feedback',[
  ['browse','Browsed tutorials, recipes and palettes; upvoted or saved one'],
  ['pal','Made a palette (New palette or From a photo)'],
  ['chat','Posted in chat; the online list opens and closes'],
  ['pics','Added a photo to chat or a palette; it opens full size']]],
 ['Phone checks',[
  ['back','The back button goes to the previous screen'],
  ['rot','Turning the phone sideways: nothing cut off'],
  ['kbd','Typing: the box stays visible and the page doesn\'t zoom in'],
  ['off','Airplane mode: the wheel still loads, and syncs after'],
  ['links','Links to guides and paint pages open inside the app'],
  ['font','Larger system text size: buttons and labels still fit']]]];
const TKEY='pd-test',tLoad=()=>{try{return JSON.parse(localStorage.getItem(TKEY))||{}}catch(e){return {}}},tSave=d=>{try{localStorage.setItem(TKEY,JSON.stringify(d))}catch(e){}};
function renderTesting(){
 const el=$('v-testing'),d=tLoad();d.s=d.s||{};d.n=d.n||{};
 const all=TESTS.flatMap(x=>x[1]);
 const tally=()=>{const v=Object.values(d.s);return {done:v.filter(x=>x==='ok'||x==='bad').length,bad:v.filter(x=>x==='bad').length}};
 const item=([k,t])=>`<div class="tci" data-k="${k}"><p>${esc(t)}</p><div class="fbk" role="radiogroup" aria-label="${esc(t)}">${[['ok','Works'],['bad','Problem'],['skip','Skipped']].map(([v,l])=>`<label><input type="radio" name="t-${k}" value="${v}"${d.s[k]===v?' checked':''}><span>${l}</span></label>`).join('')}</div><textarea class="inp" maxlength="500" placeholder="What happened? Which screen?"${d.s[k]==='bad'?'':' hidden'}>${esc(d.n[k]||'')}</textarea></div>`;
 el.innerHTML=`<h1>Tester checklist</h1>
 <div class="panel"><p>Thanks for testing! Try these over your 14 days, a few at a time. Your answers save on this device, so you can come back later, then press <b>Send</b> once at the end (or any time you find a problem).</p>
 <p class="s">Please stay opted in to the test for the full 14 days. Google counts testers before the app can go on the Play Store.</p>
 <label class="f"><span>Your phone (make and model)</span><input type="text" class="inp" id="tPhone" maxlength="80" placeholder="e.g. Pixel 7, Galaxy S23, iPhone 13" value="${esc(d.phone||'')}"></label></div>
 <p class="tcbar" id="tBar"></p>
 ${TESTS.map(([h,its])=>`<div class="panel"><h2>${esc(h)}</h2>${its.map(item).join('')}</div>`).join('')}
 <div class="panel"><h2>Anything else?</h2><label class="f"><span>What did you like, what confused you, what would you add?</span><textarea class="inp" id="tMore" maxlength="1500">${esc(d.more||'')}</textarea></label>
 <label class="f"><span>Email (optional, for our reply)</span><input type="email" class="inp" id="tEmail" maxlength="200" autocomplete="email" value="${esc(d.email||ME?.email||'')}"></label>
 <input type="text" id="tWeb" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
 <div class="row"><button class="btn pri" type="button" id="tSend">Send to the team</button><span class="s" id="tMsg"></span></div></div>`;
 const bar=()=>{const t=tally();$('tBar').textContent=`${t.done} of ${all.length} tried`+(t.bad?` · ${t.bad} problem${t.bad>1?'s':''} noted`:'')};bar();
 el.querySelectorAll('.tci').forEach(r=>{const k=r.dataset.k,ta=r.querySelector('textarea');
  r.querySelectorAll('input').forEach(i=>i.onchange=()=>{d.s[k]=i.value;ta.hidden=i.value!=='bad';if(i.value==='bad')ta.focus();tSave(d);bar()});
  ta.oninput=()=>{d.n[k]=ta.value;tSave(d)}});
 $('tPhone').oninput=e=>{d.phone=e.target.value;tSave(d)};$('tMore').oninput=e=>{d.more=e.target.value;tSave(d)};$('tEmail').oninput=e=>{d.email=e.target.value;tSave(d)};
 $('tSend').onclick=async()=>{const t=tally();
  if(!t.done&&!$('tMore').value.trim()){$('tMsg').className='err';$('tMsg').textContent='Mark at least one item, or write a comment, first.';return}
  const bad=all.filter(([k])=>d.s[k]==='bad').map(([k,x])=>'- '+x+(d.n[k]?.trim()?': '+d.n[k].trim():'')),ok=all.filter(([k])=>d.s[k]==='ok').map(([,x])=>'- '+x);
  let msg=`Tester checklist: ${t.done} of ${all.length} tried, ${t.bad} problem${t.bad===1?'':'s'}\nPhone: ${$('tPhone').value.trim()||'not given'}\n`;
  if(bad.length)msg+=`\nPROBLEMS\n${bad.join('\n')}\n`;
  if($('tMore').value.trim())msg+=`\nCOMMENTS\n${$('tMore').value.trim()}\n`;
  const w=`\nWORKED (${ok.length})\n${ok.join('\n')}`;msg+=(msg.length+w.length<=4000?w:`\nWORKED: ${ok.length} items`);
  $('tSend').disabled=true;$('tMsg').className='s';$('tMsg').textContent='Sending…';
  try{if(!ME&&INFO.messages)newFbToken();
   await api('/feedback',{method:'POST',body:{kind:t.bad?'bug':'other',message:msg.slice(0,4000),email:$('tEmail').value.trim(),website:$('tWeb').value,page:'#/testing'}});
   d.sent=Date.now();tSave(d);$('tMsg').className='ok';$('tMsg').textContent='Sent, thank you! You can keep testing and send again later.';unread()}
  catch(e){$('tMsg').className='err';$('tMsg').textContent=e.message}
  $('tSend').disabled=false}}

// The floating Feedback button on every page opens this popup; messages go to /api/feedback.
{const D=$('fbDlg'),F=$('fbForm');let sent=false;
 const reset=()=>{sent=false;F.reset();$('fbErr').textContent='';$('fbBody').hidden=false;$('fbSend').hidden=false;$('fbSend').disabled=false;$('fbNo').textContent='Cancel';const m=D.querySelector('#fbDone');if(m)m.remove()};
 $('fbBtn').onclick=()=>{if(sent)reset();if(ME&&!$('fbEmail').value)$('fbEmail').value=ME.email||'';D.showModal();$('fbMsg').focus()};
 $('fbNo').onclick=()=>D.close();
 F.onsubmit=async e=>{e.preventDefault();$('fbErr').textContent='';$('fbSend').disabled=true;
  try{if(!ME&&INFO.messages)newFbToken();
   const d=await api('/feedback',{method:'POST',body:{kind:F.fbKind.value,message:$('fbMsg').value,email:$('fbEmail').value.trim(),website:$('fbWeb').value,page:location.hash||'#/'}});
   sent=true;$('fbBody').hidden=true;$('fbSend').hidden=true;$('fbNo').textContent='Close';
   const where=d.conversation?` Our reply will show in <a href="#/inbox/${esc(d.conversation)}">Messages</a>${ME?'':' on this browser'}${$('fbEmail').value.trim()?', and by email':''}.`:'';
   $('fbT').insertAdjacentHTML('afterend',`<p class="ok" id="fbDone">Thanks! Your feedback has been sent.${where}</p>`);D.querySelector('#fbDone a')?.addEventListener('click',()=>D.close());unread();$('fbNo').focus()}
  catch(err){$('fbErr').textContent=err.message;$('fbSend').disabled=false}}}

// What's new: within each day, group entries by the area they touch (li data-a). Untagged lines go under "Other".
(function clGroup(){
 const AREAS=[['wheel','Colour wheel'],['mypaints','My paints'],['paints','Paints & swatches'],['recipes','Tutorials, recipes & palettes'],['guides','Guides & paint pages'],['community','Painters & chat'],['themes','Themes'],['account','Account & emails'],['site','Pop-ups & site-wide'],['','Other']];
 document.querySelectorAll('#v-changelog .cl > ul').forEach(ul=>{
  const lis=[...ul.children].filter(e=>e.tagName==='LI');if(lis.length<2)return;
  const by={};lis.forEach(li=>{const a=AREAS.some(x=>x[0]===li.dataset.a)?li.dataset.a:'';(by[a]=by[a]||[]).push(li)});
  const frag=document.createDocumentFragment();
  AREAS.forEach(([k,n])=>{const g=by[k];if(!g)return;const h=document.createElement('h3');h.className='cla';h.textContent=n+(g.length>1?' ('+g.length+')':'');const u=document.createElement('ul');g.forEach(li=>u.appendChild(li));frag.append(h,u)});
  ul.replaceWith(frag);
 });
})();

if(FIRST)route();
loadMe().then(route);
// For the iPhone app's sign-in hand-off below: a short-lived token that adds the new sign-in to the signed-in account.
window.pdLinkToken=async()=>ME?(await api('/auth/link-token',{method:'POST'})).token:'';
})();

// A recipe, tutorial or palette's share link: /r/<id> shows its own title and swatch picture in link previews, then opens it here.
// The phone apps share the website's address.
window.shareURL=id=>{const C=window.Capacitor,o=C&&C.isNativePlatform&&C.isNativePlatform()||!/^https?:$/.test(location.protocol)?'https://paintersdesk.com':location.origin;return o+'/r/'+encodeURIComponent(id)};
// Share a link: the iPhone app's share sheet, else the browser's (phones), else copy it.
window.pdShare=async d=>{const C=window.Capacitor;
 try{if(C&&C.isNativePlatform&&C.isNativePlatform()&&C.nativePromise){await C.nativePromise('Share','share',{...d,dialogTitle:'Share'});return 'shared'}
  if(navigator.share){await navigator.share(d);return 'shared'}}catch(e){if(e&&(e.name==='AbortError'||/cancel/i.test(e.message||'')))return 'cancelled'}
 try{await navigator.clipboard.writeText(d.url);return 'copied'}catch(e){return 'fail'}};
// A light tap felt when picking a paint in the iPhone app; nothing on the web.
window.pdHaptic=()=>{const C=window.Capacitor;if(C&&C.isNativePlatform&&C.isNativePlatform()&&C.nativePromise)C.nativePromise('Haptics','impact',{style:'LIGHT'}).catch(()=>{})};

// iPhone app (Capacitor shell): Google and others refuse to sign in inside an app's web view, so sign-in services open
// in a system browser sheet. The site sends back paintersdesk://auth?code=…, and the app swaps that one-time code,
// with the secret verifier only this web view knows, for a normal session at /api/auth/app.
(()=>{
 const C=window.Capacitor;if(!(C&&C.isNativePlatform&&C.isNativePlatform()))return;
 // The site doesn't load Capacitor's JS package, so C.Plugins is empty here: talk to the native plugins through the
 // bridge's own nativePromise/addListener, which the app injects into every page.
 const KEY='pd-app-verifier',enc=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const call=(p,m,o)=>C.nativePromise(p,m,o||{});
 // Full screen, not 'popover': on iPad a popover stays a small centred box and the sign-in page in it comes up blank
 // (iPhone already turned the popover into a full-screen sheet, so nothing changes there).
 let busy=false;
 document.addEventListener('click',async e=>{
  const a=e.target.closest&&e.target.closest('a[href^="/api/auth/login/"]');if(!a||!C.nativePromise)return;
  e.preventDefault();e.stopPropagation();
  if(busy)return;busy=true;setTimeout(()=>busy=false,1500);
  const v=enc(crypto.getRandomValues(new Uint8Array(32))),ch=enc(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));
  try{localStorage.setItem(KEY,v)}catch(_){}
  let link='';try{const t=await window.pdLinkToken();if(t)link='&link='+encodeURIComponent(t)}catch(_){}
  call('Browser','open',{url:location.origin+a.getAttribute('href')+'&app='+ch+link,presentationStyle:'fullscreen'}).catch(err=>{busy=false;console.warn('Could not open sign-in',err)});
 },true);
 C.addListener&&C.addListener('App','appUrlOpen',d=>{
  let u;try{u=new URL(d&&d.url)}catch(_){return}
  if(u.protocol!=='paintersdesk:'||u.host!=='auth')return;
  let v='';try{v=localStorage.getItem(KEY)||'';localStorage.removeItem(KEY)}catch(_){}
  call('Browser','close').catch(()=>{});
  const q=new URLSearchParams({code:u.searchParams.get('code')||'',verifier:v,return:u.searchParams.get('return')||'/'});
  location.href='/api/auth/app?'+q;
 });
})();
