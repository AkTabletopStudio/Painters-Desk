const AB={Dark:'Dk',Bright:'Br',Yellow:'Yel',Orange:'Orng',Green:'Grn',Brown:'Brn',Burnt:'Brnt',Fluorescent:'Fluor',Golden:'Gld',Magenta:'Mag',Turquoise:'Turq',Ultramarine:'Ultram.',Pyrrole:'Pyr.',Shadow:'Shdw',Advanced:'Adv.',Petroleum:'Petrol.',Burgundy:'Burg.',Crimson:'Crim.',Mahogany:'Mahog.',Emerald:'Emer.',Neutral:'Neut.',Titanium:'Ti',Heavy:'Hvy',Faded:'Fdd',Wash:'Wsh',Flesh:'Flsh',Yellow_:''};
// Painter's (RYB) wheel: W is the paint's place on the wheel, the screen (HSL) hue H bent piecewise so red sits opposite green, yellow
// opposite purple and blue opposite orange, as on the colour wheels painters learn. Complements, neighbours and schemes all use W.
// hslH() turns a wheel angle back into a screen hue (for the wheel's background colours). Mirrored in worker/seo.js.
const RYB_K=[[0,0],[30,60],[60,120],[120,180],[180,210],[240,240],[280,300],[320,330],[360,360]],
 rybMap=(h,i,j)=>{h=(h%360+360)%360;for(let k=1;k<RYB_K.length;k++){const a=RYB_K[k-1][i],b=RYB_K[k][i];if(h<=b){const x=RYB_K[k-1][j],y=RYB_K[k][j];return x+(h-a)/(b-a)*(y-x)}}return h},
 rybH=h=>rybMap(h,0,1),hslH=w=>rybMap(w,1,0);
// 'Wheel' picker (#trad, localStorage pd-trad): '' painter's wheel (default), '1' traditional screen-hue wheel, 'ok' perceptual OKLab wheel,
// 'ch' chroma wheel: OKLab hue angles, but the distance from the centre is OKLCH chroma (greyed colours in the middle, vivid at the rim).
// OKLab: W is the paint's OKLCH hue, turned so pure red sits at the top like the other wheels (a turn keeps every angle between paints).
// OKLab spaces hues the way eyes see them, so opposite and evenly spaced points (complements, triads) fall on balanced colours.
let TRAD=false,OKW=false,CHW=false;try{const v=localStorage.getItem('pd-trad');TRAD=v==='1';OKW=v==='ok'||v==='ch';CHW=v==='ch'}catch(e){}
// OKLab from a hex colour (also used by the centre disc blends).
const okLab=h=>{const n=parseInt(h.slice(1),16),l=[n>>16,n>>8&255,n&255].map(v=>{v/=255;return v>.04045?((v+.055)/1.055)**2.4:v/12.92}),
 L=Math.cbrt(.4122214708*l[0]+.5363325363*l[1]+.0514459929*l[2]),M=Math.cbrt(.2119034982*l[0]+.6806995451*l[1]+.1073969566*l[2]),S=Math.cbrt(.0883024619*l[0]+.2817188376*l[1]+.6299787005*l[2]);
 return[.2104542553*L+.793617785*M-.0040720468*S,1.9779984951*L-2.428592205*M+.4505937099*S,.0259040371*L+.7827717662*M-.808675766*S]};
const OK_R=29.23,okW=hex=>{const[,a,b]=okLab(hex);return((Math.atan2(b,a)*180/Math.PI-OK_R)%360+360)%360},
 // Screen colour for an OKLab wheel angle at lightness L and chroma C (chroma eased down until it fits the screen's colours).
 okCol=(w,L,C)=>{const h=(w+OK_R)*Math.PI/180;for(let c=C;;c*=.92){const a=c*Math.cos(h),b=c*Math.sin(h),l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3,
  v=[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s];
  if(c<.005||v.every(x=>x>=-.001&&x<=1.001))return'#'+v.map(x=>{x=Math.min(1,Math.max(0,x));x=x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055;return Math.round(x*255).toString(16).padStart(2,'0')}).join('')}};
// OKLCH of a hex colour: [L 0-1, C, h degrees]. okTxt gives the CSS-style notation shown in the paint pop-up and the wheel panel.
const okLch=hex=>{const[L,a,b]=okLab(hex),C=Math.hypot(a,b);return[L,C,C<.002?null:(Math.atan2(b,a)*180/Math.PI+360)%360]},
 okTxt=hex=>{const[L,C,h]=okLch(hex);return`oklch(${(L*100).toFixed(1)}% ${C.toFixed(3)} ${h==null?'none':h.toFixed(1)})`};
// Wheel radius for a paint (135 = centre disc edge, 455 = rim): lightness, or OKLCH chroma on the chroma wheel. rk is the paint's rank (0-1)
// among the wheel's paints by the same measure; mixing it in spreads the dots out. Without rk (greys on a ramp) only the measure counts.
const CH_MAX=.22,wRad=(p,rk)=>{const v=CHW?Math.min(1,okLch(p.h)[1]/CH_MAX):Math.min(1,Math.max(0,(p.L-.1)/.85));return 135+(rk==null?v:.55*rk+.45*v)*320},
 wRank=ps=>{const v=new Map(ps.map(p=>[p,CHW?okLch(p.h)[1]:p.L]));return new Map([...ps].sort((a,b)=>v.get(a)-v.get(b)).map((p,i)=>[p,i/Math.max(1,ps.length-1)]))};
const wH=(h,hex)=>OKW&&hex?okW(hex):TRAD?h:rybH(h),wHsl=w=>TRAD?w:hslH(w),
 // Background colour for a wheel angle: l is 0-1 lightness (shade .28, pure .5, tint .74).
 wCol=(w,l,sat)=>OKW?okCol(w,.2+l*.9,l<.3?.09:l>.65?.1:.15):`hsl(${Math.round(wHsl(((w%360)+360)%360))} ${sat||(l<.3?70:85)}% ${Math.round(l*100)}%)`;
// One 10° hue slice of the wheel background. On the chroma wheel it fades from grey (centre) to the hue's most vivid colour (rim).
const wSec=(CX,CY,a0,a1,r,R,h)=>{const sec=(r,R,f,o)=>`<path d="M${CX+r*Math.cos(a0)} ${CY+r*Math.sin(a0)}L${CX+R*Math.cos(a0)} ${CY+R*Math.sin(a0)}A${R} ${R} 0 0 1 ${CX+R*Math.cos(a1)} ${CY+R*Math.sin(a1)}L${CX+r*Math.cos(a1)} ${CY+r*Math.sin(a1)}A${r} ${r} 0 0 0 ${CX+r*Math.cos(a0)} ${CY+r*Math.sin(a0)}Z" fill="${f}" opacity="${o}"/>`;
 if(!CHW)return sec(r,R,wCol(h,.5,65),.16);let s='';for(let k=0;k<5;k++)s+=sec(r+k*(R-r)/5,r+(k+1)*(R-r)/5+.6,okCol(h,.7,.03+k*.05),.22);return s};
let g='M';const P=[];
RAW.split('\n').forEach(l=>{if(l[0]==='#'){g=l[1];return}const[n,c,h]=l.split('|');const r=parseInt(h.slice(1,3),16)/255,gg=parseInt(h.slice(3,5),16)/255,b=parseInt(h.slice(5,7),16)/255;
const mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),d=mx-mn,L=(mx+mn)/2;let H=0;
if(d){H=mx===r?((gg-b)/d)%6:mx===gg?(b-r)/d+2:(r-gg)/d+4;H=(H*60+360)%360}
const S=d?d/(1-Math.abs(2*L-1)):0;
P.push({n,c,h,g,H,W:wH(H,h),S,L,lum:.299*r+.587*gg+.114*b,k:g+'|'+c+'|'+n,i:P.length})});
// Signed-in user's paint collection (set of paint keys), filled in by account.js. null when signed out.
let OWN=null,ONLY_MINE=false;const own=p=>!!p.mix||!!OWN&&OWN.has(p.k),star=p=>own(p)?'<b class="own" title="In your collection">★</b> ':'';
let CH=[],NE=[],U=h=>h;const on={p:1},CX=500,CY=500;
// Empty details panel on the wheel (Colours mode, nothing selected): what to do first.
const SEL0='<b>Nothing selected yet</b><ol class="wtips"><li><span>Tap a paint on the wheel. Its <b>complements</b> sit opposite and its <b>neighbours</b> either side.</span></li><li><span><b>Matches</b> from other brands, and mixes from your own paints, show up here.</span></li><li><span>Switch to <b>Ramps</b> or <b>Blends</b> to build a shadow-to-highlight ramp or your own blend.</span></li></ol><p class="s" style="margin-top:10px">Rim = lighter, centre = darker. Each shape is a paint type, see the key under the wheel. Greys and whites are under <b>Neutrals</b>. <a href="guides/colour-theory">How to read the wheel</a></p>';
// Metallics: the metallic ranges (incl. Vallejo TMM, Turbo Dork, AK 3rd Gen), anything labelled Met./Metallic, and metal names
// in other ranges unless the name is a pigment colour (Chrome Oxide Green, Steel Legion Drab, Bronze Green...).
const MET_G=new Set(['ɚ','ɞ','Ɉ','ɉ','ɍ','Ƀ','Ⱦ','ȹ','Ⱥ','ȸ','ȷ','ȵ','ȳ','ȱ','ȩ','ȫ','Ȯ','Ƞ','ȣ','Ȟ','ș','Ȕ','ȕ','Ȗ','Ȃ','Ȅ','ǭ','ā','Ą','Ǩ','ǩ','ƚ','ƛ','Ɯ','ƞ','Ɨ','Ɠ','ɓ','ſ','ƃ','ƈ','Ɖ','Ǝ','Ň','Ĕ','D','I','Q','Ş','X','u','m','L','q','%','+','}','Ø','Ö']),MET_RX=/metal|\bgold\b|silver|bronze|brass|copper|steel|\biron\b|chrome|leadbelcher|retributor|balthasar|warplock|screaming bell|stormhost|liberator|auric|gehenna|sycorax|necron|runefang|ironbreaker|canoptek|fulgurite|hashut|skullcrusher|aluminium|aluminum|pewter|platinum|nickel/i;
// Metallics whose names don't say so: they sit in each range's metallic block (Citadel Grey Knights Steel, Army Painter coloured metallics).
const MET_K=new Set(['Ǻ|Silver','Ǻ|Gold','Ǻ|Burnt Iron','Ǻ|Steel','Ƿ|Bluish Titanium','Ǫ|Auryn','Ǫ|Gold Eclipse','Ǫ|Silver','Ǫ|Gun Metal','Ŷ|Skeleton Key','Ŷ|Drow Silver','Ŷ|Cursed Gold','Ŷ|Reliquary Gold','Ź|Gun Metal','Ź|Aluminium','Ź|Wheel Rim Gold','Ź|Fork Gold','Ÿ|Cold Iron','Ÿ|Crusader Silver','Ÿ|Keleshite Gold','Ÿ|Valeros Gold','Ÿ|Brevoy Copper','Ÿ|Clockwork Brass','Ÿ|Brigh Bronze','Ÿ|Adamantine','Ŷ|Dragon Copper','Ŷ|Dragon Bronze','Ŷ|Dragon Gold','Ŷ|Dwarven Gold','Ŷ|Blade Steel','Ŷ|Filigree Silver','Ŷ|Shining Mithril','Ű|Polished Silver','Ű|Chainmail','Ű|Bright Gold','Ű|Copper','Ś|Mithril Silver','Ś|Chainmail','Ś|Boltgun Metal','Ś|Burnished Gold','Ś|Shining Gold','Ś|Brazen Brass','Ś|Glistening Green','Ś|Polished Blue','Ś|Beaten Copper','Ś|Dwarf Bronze','Ś|Tin Bitz','Ś|Amethyst Purple','Ŕ|Shining Gold','Ŕ|Mithril Silver','Ŕ|Chainmail','Ŕ|Brazen Brass','Ŕ|Boltgun Metal','Ŕ|Tin Bitz','Ŕ|Polished Blue','Ŕ|Burnished Gold','Ŕ|Dwarf Bronze','Ŕ|Amethyst Purple','Ŕ|Beaten Copper','Ŕ|Glistening Green','Ï|Steel','Ï|Silver','Ï|Copper','Ï|Bronze','Ï|Gold','Ï|Brass','b|Grey Knights Steel','a|Grey Knights Steel','A|Mithril','A|Dark Emerald','A|Glittering Green','A|Gemstone Red','R|Fairy Dust','R|Night Scales','R|Elven Armour','R|Azure Magic','R|Glittering Green','R|Zephyr Pink','R|Gemstone Red','R|Royal Purple','S|Glittering Loot','S|Golden Armour','_|Aotake Green','_|Aotake Blue','?|Super Italian Red']);
const isMet=p=>!'ȑȒȓɋɌ'.includes(p.g)&&(MET_G.has(p.g)||MET_K.has(p.g+'|'+p.n)||/anodized|^candy /i.test(p.n)&&p.g!=='Û'&&p.g!=='Ə'||/\bmet(al|allic)?\b/i.test(p.n+' '+p.c)||/gunmetal/i.test(p.n)||p.c==='70.877'||MET_RX.test(p.n)&&!/yellow|green|brown|grey|oxide|drab|blue|wolf/i.test(p.n)&&p.g!=='8'&&p.g!=='Ë'&&p.g!=='Ê'&&p.g!=='Ü'&&p.g!=='Ï'&&p.g!=='Ý'&&p.g!=='Ű'&&p.g!=='{'&&p.g!=='Ŷ'&&p.g!=='Ÿ'&&p.g!=='Ź'&&!'ƘƙƟƠơǴǹȤȦȧȨȪȭȲȴȼȽɀɁɄɝ'.includes(p.g));
// Dry weathering pigments (Vallejo Pigment FX, AK and AMMO pigments) are never metallic, even Dark Steel and Metal Slag: they stay with Technical.
// Paint types: everything that isn't an opaque base/layer/air paint. The ranges say most of it; mixed ranges are sorted by name or code
// (Warpaints Fanatic and Historical washes are named '... Tone').
const PT_G={'ɛ':'con','ɏ':'tech','Ɏ':'tech','Ɇ':'fx','Ɋ':'tech','ɋ':'tech','Ɍ':'tech','ɂ':'fx','ȿ':'wash','Ȼ':'wash','Ȭ':'ink','ȯ':'ink','ȡ':'ink','Ț':'ink','ȑ':'tech','Ȓ':'tech','ȓ':'tech','Ȍ':'ink','ȃ':'ink','ȅ':'fx','Ȇ':'tech','Ă':'ink','ă':'wash','Ɵ':'fx','Ɩ':'fx','ƒ':'wash','Ɣ':'tech','ɖ':'con','ɔ':'tech','ɒ':'fx','ɑ':'wash','*':'ink','@':'fx',c:'con',S:'con',x:'con','1':'con','9':'con',W:'wash',s:'wash',w:'wash',z:'wash',n:'ink',i:'ink',T:'ink',r:'ink',F:'fx',f:'fx','!':'fx','^':'con','=':'ink',t:'tech',P:'tech',G:'tech',B:'tech','[':'ink','Ê':'ink','Ô':'ink','Û':'ink','Ý':'ink','ǹ':'ink','ǻ':'wash','ǽ':'ink','Ǿ':'wash','Ď':'op','Ł':'con','Ņ':'ink','Ő':'ink','Œ':'ink','Ō':'fx','Ŏ':'ink','Ž':'wash','ƀ':'fx','Ɓ':'ink','Ƅ':'fx','ƅ':'wash','Ɔ':'tech','Ɗ':'wash','ƍ':'fx','Ə':'ink'};
// Pearls: pearlescent and iridescent paints (Tamiya Pearl sprays, AK Pearl), their own type so they can be hidden apart from metal.
const isPearl=p=>p.g==='Ɲ'||p.g==='Ǯ'||/\bpearl\b|iridescent|^interference /i.test(p.n)&&!/skin/i.test(p.n)&&p.g!=='Ï'&&p.g!=='Ş';
const legacyOf=p=>{const l=p.g==='Ŵ'&&(MT[p.i]||[]).find(m=>m[1]==='L');return l?P[l[0]]:null};
const paintType=p=>p.pt||(p.pt=legacyOf(p)?paintType(legacyOf(p)):isPearl(p)?'pearl':isMet(p)?'met':p.g==='Ê'&&/^fluorescent /i.test(p.n)?'fx':/ glaze$|^transparent /i.test(p.n)?'ink':PT_G[p.g]||(/speedpaint|contrast/i.test(p.c)?'con':/\bwash$/i.test(p.c)||/\bwash\b|\bshade$/i.test(p.n)||(p.g==='A'||p.g==='Ħ')&&/ tone$/i.test(p.n)?'wash':/\bink$/i.test(p.n)||/ ink$/i.test(p.c)?'ink':/fluo|^neon|effects$/i.test(p.n+'|'+p.c)?'fx':/^matt .*primer$|varnish$|^(shading|blending|chipping) medium$/i.test(p.n)?'tech':'op'));
const CUS_TL={op:'Opaque (base / layer)',met:'Metallic',pearl:'Pearl',con:'Contrast / speedpaint',wash:'Wash / shade',ink:'Ink / glaze',fx:'Fluorescent / effect',tech:'Technical / medium'};
const mkPoly=(n,x,y,r,rot,r2=r)=>{let d='';for(let i=0;i<n;i++){const a=rot+i*2*Math.PI/n,q=i%2?r2:r;d+=(i?'L':'M')+(x+q*Math.cos(a)).toFixed(1)+' '+(y+q*Math.sin(a)).toFixed(1)}return d+'Z'};
const mkDrop=(x,y,r)=>{r*=.98;return`M${x} ${y-r*1.45}C${x+r*.55} ${y-r*.85} ${x+r} ${y-r*.35} ${x+r} ${y+r*.15}A${r} ${r} 0 0 1 ${x-r} ${y+r*.15}C${x-r} ${y-r*.35} ${x-r*.55} ${y-r*.85} ${x} ${y-r*1.45}Z`};
const PT_MARK={op:{d:(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`},
 met:{d:(x,y,r)=>mkPoly(6,x,y,r*1.12,0)},
 pearl:{d:(x,y,r)=>mkPoly(4,x,y,r*1.28,-Math.PI/2)},
 con:{d:(x,y,r)=>{const k=r*.92,c=r*.35;return`M${x-k+c} ${y-k}H${x+k-c}Q${x+k} ${y-k} ${x+k} ${y-k+c}V${y+k-c}Q${x+k} ${y+k} ${x+k-c} ${y+k}H${x-k+c}Q${x-k} ${y+k} ${x-k} ${y+k-c}V${y-k+c}Q${x-k} ${y-k} ${x-k+c} ${y-k}Z`}},
 wash:{d:mkDrop,o:()=>'stroke="#fff" stroke-dasharray="3 3"'},
 ink:{d:mkDrop},
 fx:{d:(x,y,r)=>mkPoly(16,x,y,r*1.22,-Math.PI/2,r*.98),o:p=>`stroke="${p.h}" style="filter:drop-shadow(0 0 6px ${p.h})"`},
 tech:{d:(x,y,r)=>mkPoly(8,x,y,r*1.05,Math.PI/8)}};
const mkT=p=>p.cus||p.mix?'op':paintType(p);
const markD=(p,x,y,r)=>PT_MARK[mkT(p)].d(x,y,r);
const markSt=p=>p.cus?'stroke="#1b1b1b" stroke-dasharray="1 4" stroke-linecap="round"':p.mix?'stroke="#1b1b1b" stroke-dasharray="7 4"':PT_MARK[paintType(p)].o?.(p)||'stroke="#1b1b1b"';
const markTitle=p=>p.cus||p.mix?'':' · '+CUS_TL[paintType(p)];
const PTYPES=[['met','Metallics','Metal paints, shifts and metallic effects'],['pearl','Pearls','Pearlescent and iridescent paints'],['con','Contrast & speedpaints','Contrast, Speedpaint, Xpress, 1-Step and Instant Colors one-coat paints'],['wash','Washes & shades','Recess shades, they only show over a basecoat'],['ink','Inks, glazes & transparents','Tint whatever is under them'],['fx','Fluorescents & special FX','Fluoro, blood, rust, corrosion and other effects'],['tech','Technical, primers & mediums','Texture, technical, primers, pigments, varnish and mediums']];
// Hidden types live in pd-types; first visit hides the types that rarely help colour theory (metallics follow the old Hide metallics setting).
let HIDE_T=new Set(['wash','ink','fx','tech','pearl']);try{const s=localStorage.getItem('pd-types');if(s!==null)HIDE_T=new Set(JSON.parse(s));else if(localStorage.getItem('pd-met')==='1')HIDE_T.add('met')}catch(e){}
// Pearls came later: hide them once for people who already saved their types (pd-ty-pearl marks it done).
try{if(localStorage.getItem('pd-ty-pearl')===null){HIDE_T.add('pearl');localStorage.setItem('pd-ty-pearl','1')}}catch(e){}
const shown=p=>!HIDE_T.has(paintType(p));
// On the wheel: HSL saturation 0.14+, or Lab chroma 8+ so dull but clearly tinted paints (Wyvern Green) aren't listed as neutrals.
// On the wheel when the paint has real colour: Lab chroma 6.5+ (HSL saturation isn't used, it shoots up near black and white, which put
// greys like Corvus Black on the wheel while Dark Ivory missed out), and not near-black / near-white (Lab L 3-98). Metallic swatches are
// greyish estimates, so metallics keep the older HSL rule. Mirrored in worker/seo.js onWheel.
const onWheel=p=>p.g!=='B'&&(/^(met|pearl)$/.test(paintType(p))?(p.S>=.14||Math.hypot(p.lab[1],p.lab[2])>=8)&&p.L>.07&&p.L<.95:Math.hypot(p.lab[1],p.lab[2])>=6.5&&p.lab[0]>3&&p.lab[0]<98);
// Dot spacing (MD) shrinks as more paints are shown so they fit in the ring between the centre disc and the rim (radius 125-455),
// and push-apart can't move a dot more than LCAP (18°) round from its own hue, so a busy wheel still puts every paint at its colour.
let WMD=54;const LCAP=18*Math.PI/180;
// While the account loads, the saved wheel and the custom paints/mixes each asked for a layout; holding them gives one (~0.6 s on a phone with 400 paints shown).
let LHOLD=0,LWANT=false;
window.pdHoldLayout=()=>{LHOLD++;let done=false;const r=()=>{if(done)return;done=true;if(!--LHOLD&&LWANT){LWANT=false;layout()}};setTimeout(r,0);return r};
// A tick that adds or removes a few paints starts from the last positions and settles in LWARM rounds instead of laying the whole wheel out again.
let LPREV=null,LKEY='';const LWARM=60;
function layout(){if(LHOLD){LWANT=true;return}const vis=p=>p.on&&shown(p),prev=LPREV,key=''+CHW+OKW+TRAD;CH=P.filter(p=>vis(p)&&onWheel(p));const chs=new Set(CH);
let warm=!!prev&&key===LKEY;if(warm){let n=0;for(const p of CH)if(!prev.has(p)&&++n>8)break;for(const p of prev)if(!chs.has(p))n++;warm=n<=8}LPREV=chs;LKEY=key;NE=P.filter(p=>vis(p)&&!chs.has(p)).sort((a,b)=>a.L-b.L);
const N=CH.length;WMD=N>140?Math.max(14,Math.min(44,.85*Math.sqrt(601e3/(.866*N)))):54;const MD=WMD,IT=warm?LWARM:N>2000?200:N>800?300:500;const rks=wRank(CH);CH.forEach(p=>p.rk=rks.get(p));
U=h=>h;
CH.forEach(p=>{const a=U(p.W)*Math.PI/180-Math.PI/2,r=wRad(p,p.rk);p.a0=a;p.ox=CX+r*Math.cos(a);p.oy=CY+r*Math.sin(a);if(!warm||!prev.has(p)){p.x=p.ox;p.y=p.oy}});
// Push-apart only checks dots in the same or neighbouring grid cells (cell = MD), so it scales with the number of dots, not its square.
const G=Math.ceil(1000/MD)+3,cell=new Map(),ck=(x,y)=>(Math.floor(x/MD)+1)*G+Math.floor(y/MD)+1;
for(let it=0;it<IT;it++){cell.clear();CH.forEach((p,i)=>{const k=ck(p.x,p.y),c=cell.get(k);if(c)c.push(i);else cell.set(k,[i])});
for(let i=0;i<CH.length;i++){const a=CH[i],k0=ck(a.x,a.y);for(let gx=-G;gx<=G;gx+=G)for(let gy=-1;gy<=1;gy++){const c=cell.get(k0+gx+gy);if(c)for(const j of c){if(j<=i)continue;const b=CH[j];let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||.01;if(d<MD){const k=(MD-d)/2/d;a.x-=dx*k;a.y-=dy*k;b.x+=dx*k;b.y+=dy*k}}}
a.x+=(a.ox-a.x)*.008;a.y+=(a.oy-a.y)*.008;
// Keep the dot in the ring and within LCAP of its hue angle (this also stops dots being pushed across the centre to the other side).
const dx=a.x-CX,dy=a.y-CY,d=Math.min(455,Math.max(125,Math.hypot(dx,dy))),an=Math.atan2(dy,dx),da=Math.atan2(Math.sin(an-a.a0),Math.cos(an-a.a0)),aa=Math.abs(da)>LCAP?a.a0+Math.sign(da)*LCAP:an;
a.x=CX+d*Math.cos(aa);a.y=CY+d*Math.sin(aa)}}}
function lines(n){let w=n.split(' ').map(x=>AB[x]||x);if(w.length===1)return w;let best=1,bm=1e9;for(let k=1;k<w.length;k++){const m=Math.max(w.slice(0,k).join(' ').length,w.slice(k).join(' ').length);if(m<bm){bm=m;best=k}}return[w.slice(0,best).join(' '),w.slice(best).join(' ')]}
function hd(a,b){const d=Math.abs(a-b)%360;return d>180?360-d:d}
// Neighbour / complement ranking: hue distance plus how far apart the two paints' saturation (Lab chroma) is, so a muted paint such as
// an ivory or bone gets muted partners instead of strong yellows or pure blues that only share its (unsteady) hue angle.
// The chroma term fades out for strong colours (full below chroma 15, none from 40), where the hue is steady and hue-only picks give a fuller light-to-dark spread.
const chr=p=>Math.hypot(p.lab[1],p.lab[2]),hcS=(p,t,b)=>{const cb=chr(b);return hd(p.W,t)+Math.abs(chr(p)-cb)*Math.max(0,Math.min(1,(40-cb)/25))};
// Partner score = hcS, plus a big penalty for a different kind of paint (metallics partner metallics, opaque partners opaque; a Contrast
// paint may also take opaque partners), so other kinds only fill in when the hue window has too few. A strong colour (chroma 25+) ranks
// near-greys (chroma under 10) lower, since their hue angle says little. For complements (cm), a muted pick
// also prefers partners of similar lightness, so a pale grey-blue gets pale browns rather than near-blacks (fades out for strong colours, like hcS).
const tyK=p=>{const t=paintType(p);return t==='pearl'?'met':t==='ink'?'wash':t},tyPen=(p,b)=>{const a=tyK(b),c=tyK(p);return a===c||a==='con'&&c==='op'?0:100};
const ptS=(p,t,b,cm)=>hcS(p,t,b)+tyPen(p,b)+(chr(b)>=25&&chr(p)<10?20:0)+(cm?.35*Math.abs(p.lab[0]-b.lab[0])*Math.max(0,Math.min(1,(40-chr(b))/25)):0);
// The first n of a ranked list, keeping one paint per brand and swatch (Citadel Air copies, Pro Acryl primers and Army Painter Legacy
// paints share their twin's swatch) and skipping twins of the selected paint b.
const swK=p=>BR_OF[p.g]+'|'+p.h,uniqSw=(l,b,n)=>{const s=new Set([swK(b)]),o=[];for(const p of l){const k=swK(p);if(s.has(k))continue;s.add(k);o.push(p);if(o.length>=n)break}return o};
/* ---------- Ramp mode (NMM, OSL, gems, skin, zenithal, edge highlights, glazes, drybrushing, underpainting) ----------
   Tap a paint and it builds a light ramp for the chosen technique. Each technique sets its own stops in Lab/LCh
   (how dark and light it goes, how chroma and hue drift, and what the optional tint does). Each stop then takes the
   nearest ticked opaque paint by ΔE (lightness weighted, since value contrast is what sells a ramp). Swatches are estimates. */
let MODE='col',NB=null,nmmSkip=[],NMM_DRAFT=null;const NMO={n:7,t:false,q:'nmm',v:{},l:''};
// Objects each technique's preview can be shown on (first = default). Keys the object art doesn't draw fall back to the technique's own preview.
const PV={nmm:[['sword','Sword'],['axe','Axe'],['shield','Shield'],['armour','Armour'],['helmet','Helmet'],['goblet','Goblet']],
osl:[['glow','Glow'],['lantern','Lantern'],['lens','Eye lenses']],gem:[['round','Round'],['tear','Teardrop'],['square','Square cut']],
skin:[['face','Face'],['hand','Hand'],['arm','Arm'],['forms','Basic forms'],['steps','Steps']],zen:[['figure','Cloaked figure'],['rock','Rock'],['cube','Cube'],['steps','Steps']],
edge:[['plate','Armour plate'],['pauldron','Pauldron'],['hull','Tank panel'],['steps','Steps']],glaze:[['cloak','Cloak'],['panel','Flat panel'],['steps','Steps']]};
const pvGet=()=>{const l=PV[NMO.q];return l?(l.some(x=>x[0]===NMO.v[NMO.q])?NMO.v[NMO.q]:l[0][0]):''};
const nmmSave=()=>{try{localStorage.setItem('pd-nmm',JSON.stringify({m:MODE,n:NMO.n,t:NMO.t,q:NMO.q,v:NMO.v,l:NMO.l}))}catch(e){}};
// Ramps are built with opaque layer paints. paintType alone decides, so a paint's wheel shape and its ramp use always agree.
const nmmOK=p=>paintType(p)==='op';
const lch=p=>[p.lab[0],Math.hypot(p.lab[1],p.lab[2]),(Math.atan2(p.lab[2],p.lab[1])*180/Math.PI+360)%360];
const lab3=(L,C,h)=>[L,C*Math.cos(h*Math.PI/180),C*Math.sin(h*Math.PI/180)];
const hdS=(a,b)=>(b-a+540)%360-180;
// Shared shape: darker roles from Ld up to the base, the base, then lighter roles from the base toward Lt.
// sC/sH give shadow chroma and hue (t runs 0→1 toward the base), lC/lH the same for lights (t runs 0→1 away from it), then the top stop.
function rampOf(b,o){const[L0,C0,h0]=lch(b),out=[];
o.dk.forEach((r,k)=>{const t=k/o.dk.length;out.push({r,t:lab3(o.Ld+(L0-o.Ld)*t,o.sC(C0,t),o.sH(h0,t))})});
out.push({r:o.baseName||'Base',t:b.lab,base:1});
o.lt.forEach((r,k)=>{const t=(k+1)/(o.lt.length+1);out.push({r,t:lab3(L0+(o.Lt-L0)*t,o.lC(C0,t),o.lH(h0,t))})});
out.push({r:o.top,t:lab3(o.topL,o.topC(C0),o.topH?o.topH(h0):o.lH(h0,1))});
return out}
const tintAt=(out,L,C,h)=>{out[0].t=lab3(L,C,h);out[0].tint=1;return out};
const L7=()=>NMO.n===7;
const TQ={
nmm:{name:'NMM',full:'Non-metallic metal',sum:'Non-metallic metal ramp built on the Painters Desk wheel.',prev:'blade',tint:'Tint the deepest shadow',
 hint:'Tap a paint on the wheel or in the neutrals list to build its NMM ramp.',
 targets(b){const[L0,C0,h0]=lch(b),warm=C0>12&&h0>20&&h0<110,sh=warm?hdS(h0,45)*.6:0,hl=warm?hdS(h0,95)*.5:0;
  const out=rampOf(b,{dk:L7()?['Deep shadow','Shadow','Dark mid']:['Deep shadow','Shadow'],lt:L7()?['Highlight','Bright highlight']:['Highlight'],Ld:9,Lt:96,top:'Glint',topL:98,topC:()=>3,topH:h=>h,
   sC:(C,t)=>C*(.3+.6*t),sH:(h,t)=>h+sh*(1-t),lC:(C,t)=>C*(1-.6*t),lH:(h,t)=>h+hl*t});
  // Tinted shadow: purple under warm metals, warm brown under greys/steel, otherwise the complement.
  return NMO.t?tintAt(out,12,Math.max(14,C0*.45),warm?305:C0<12?60:(h0+180)%360):out},
 tip:{'Deep shadow':'Thin coats into the deepest recesses and the side facing away from the light.','Shadow':'Most of the shaded half. Keep the edge against the base fairly crisp.','Dark mid':'Blend the shadow into the base.','Base':'The colour the metal reads as. Cover the lit half.','Highlight':'Narrower band where light falls, leaving base showing around it.','Bright highlight':'A smaller band inside the highlight.','Glint':'Tiny dots or a sharp line where the light hits hardest.'}},
osl:{name:'OSL',full:'Object source lighting',sum:'Object source lighting ramp built on the Painters Desk wheel.',prev:'osl',nolight:1,tint:'Cool the unlit surface',
 hint:'Tap the colour of the light (the glow) to build an OSL ramp.',
 targets(b){const[L0,C0,h0]=lch(b);
  const out=rampOf(b,{dk:L7()?['Unlit surface','Falloff','Glow edge']:['Unlit surface','Glow edge'],lt:L7()?['Bright glow','Hot core']:['Hot core'],Ld:16,Lt:94,baseName:'Glow',top:'Light source',topL:97,topC:()=>4,
   sC:(C,t)=>Math.min(10,C*.25)+(C*1.05-Math.min(10,C*.25))*t,sH:h=>h,lC:(C,t)=>C*(1-.6*t*t),lH:(h,t)=>h+hdS(h,95)*.25*t});
  // The surface away from the light keeps its own cool shadow: lean it toward the glow's complement.
  return NMO.t?tintAt(out,16,12,(h0+180)%360):out},
 tip:{'Unlit surface':'The surface beyond the glow\'s reach. Paint the area around the light in this first.','Falloff':'Where the light fades out. Feather it softly into the unlit surface.','Glow edge':'A saturated ring of the light colour on the nearest surfaces.','Glow':'The light colour on the surfaces facing the source.','Bright glow':'Closer in and on edges that face the source.','Hot core':'Right around the source, kept small.','Light source':'The source itself: the brightest point on the model.'}},
gem:{name:'Gems',full:'Gems and lenses',sum:'Gem and lens ramp built on the Painters Desk wheel.',prev:'gem',tint:'Cool the deepest shadow',
 hint:'Tap a paint to build a gem or lens ramp.',
 targets(b){const[L0,C0,h0]=lch(b);
  const out=rampOf(b,{dk:L7()?['Deep shadow','Shadow','Dark mid']:['Deep shadow','Shadow'],lt:L7()?['Reflected light','Bright reflection']:['Reflected light'],Ld:8,Lt:86,top:'Glint',topL:98,topC:()=>2,
   sC:(C,t)=>C*(.7+.3*t),sH:h=>h,lC:(C,t)=>C*(1-.35*t),lH:h=>h});
  return NMO.t?tintAt(out,10,Math.max(14,C0*.6),h0+hdS(h0,290)*.5):out},
 tip:{'Deep shadow':'Fill the whole gem, then keep this on the side nearest the light.','Shadow':'A crescent blending away from the deep shadow.','Dark mid':'Blend toward the middle of the gem.','Base':'The middle band of the gem.','Reflected light':'The side away from the light: light passes through and comes out here.','Bright reflection':'A smaller crescent inside the reflected light.','Glint':'A white dot on the side nearest the light, opposite the reflection.'}},
skin:{name:'Skin',full:'Skin tones',sum:'Skin tone ramp built on the Painters Desk wheel.',prev:'bands',tint:'Cool or purple deepest shadow',
 hint:'Tap a skin colour (or any colour for alien skin) to build a skin ramp.',
 targets(b){const[L0,C0,h0]=lch(b),sh=hdS(h0,35)*.5;
  const out=rampOf(b,{dk:L7()?['Deep shadow','Shadow','Dark mid']:['Deep shadow','Shadow'],lt:L7()?['Highlight','Bright highlight']:['Highlight'],Ld:18,Lt:90,top:'Top highlight',topL:91,topC:C=>C*.22,
   sC:(C,t)=>C*(.85+.15*t),sH:(h,t)=>h+sh*(1-t),lC:(C,t)=>C*(1-.5*t),lH:(h,t)=>h+hdS(h,80)*.4*t});
  return NMO.t?tintAt(out,17,Math.max(14,C0*.5),310):out},
 tip:{'Deep shadow':'Deepest creases: under the brow, nose, chin and between fingers.','Shadow':'The recesses and the underside of muscles.','Dark mid':'Blend the shadow up into the base.','Base':'The skin colour. Cover all of the skin.','Highlight':'Raised areas: brow, cheekbones, nose, knuckles.','Bright highlight':'Smaller, on the highest points of those areas.','Top highlight':'Tiny points: tip of the nose, top of the cheekbones, lower lip.'}},
zen:{name:'Zenithal',full:'Zenithal and volumetric highlights',sum:'Zenithal / volumetric highlight ramp built on the Painters Desk wheel.',prev:'bands',tint:'Lean the deepest shadow to the complement',
 hint:'Tap a base colour to build stepped highlights from it.',
 targets(b){const[L0,C0,h0]=lch(b),hl=L7()?['Highlight 1','Highlight 2','Highlight 3']:['Highlight'];
  const out=rampOf(b,{dk:['Deep shadow','Shadow'],lt:hl,Ld:Math.max(6,L0*.35),Lt:92,top:'Top highlight',topL:Math.min(95,L0+(95-L0)*.85),topC:C=>C*.35,
   sC:(C,t)=>C*(.6+.4*t),sH:h=>h,lC:(C,t)=>C*(1-.45*t),lH:h=>h});
  return NMO.t?tintAt(out,Math.max(8,L0*.35),Math.max(10,C0*.35),(h0+180)%360):out},
 tip:{'Deep shadow':'The underside of each panel or fold, facing the ground.','Shadow':'Blend the shadow up into the base.','Base':'Cover the whole area.','Highlight':'The upper half of each panel or fold, facing the light.','Highlight 1':'The upper two thirds of each panel or fold.','Highlight 2':'The upper third, on the tops of folds and panels.','Highlight 3':'The highest ridges and the tops of the upper panels.','Top highlight':'Only the highest points, nearest the light.'}},
edge:{name:'Edges',full:'Edge highlights',sum:'Edge highlight steps built on the Painters Desk wheel.',prev:'bands',tint:'',steps:['2 edges','3 edges'],
 hint:'Tap a base colour to get its edge highlights.',
 targets(b){return rampOf(b,{dk:[],lt:L7()?['Edge 1','Edge 2']:['Edge'],Ld:0,Lt:90,top:'Fine edge',topL:lch(b)[0]+(96-lch(b)[0])*.85,topC:C=>C*.35,
   sC:C=>C,sH:h=>h,lC:(C,t)=>C*(1-.4*t),lH:h=>h})},
 tip:{'Base':'The base colour, already painted.','Edge':'Along every edge and raised line with the side of the brush.','Edge 1':'Along every edge and raised line with the side of the brush.','Edge 2':'A thinner line on the edges that face the light.','Fine edge':'Dots on corners and the sharpest, highest edges.'}},
glaze:{name:'Glazes',full:'Glazing blend',sum:'Glazing blend built on the Painters Desk wheel, with a water ratio for each step.',prev:'bands',tint:'Lean the deepest glaze to the complement',glaze:1,
 hint:'Tap a base colour to build a glazing blend with water ratios.',
 targets(b){const[L0,C0,h0]=lch(b),w=L7()?[5,4,1,3,4,5,6]:[4,1,3,4,5];
  const out=rampOf(b,{dk:L7()?['Deep glaze','Shadow glaze']:['Shadow glaze'],lt:L7()?['Glaze 1','Glaze 2','Glaze 3']:['Glaze 1','Glaze 2'],Ld:Math.max(8,L0*.4),Lt:L0+(90-L0)*.85,top:'Final glaze',topL:L0+(90-L0)*.85,topC:C=>C*.5,
   sC:(C,t)=>C*(.75+.25*t),sH:h=>h,lC:(C,t)=>C*(1-.4*t),lH:h=>h});
  out.forEach((x,i)=>x.w=w[i]);
  return NMO.t?tintAt(out,Math.max(8,L0*.4),Math.max(10,C0*.4),(h0+180)%360):out},
 tip:{'Deep glaze':'Very thin, built up in the deepest recesses over several coats.','Shadow glaze':'Thin coats over the shaded areas, letting each dry.','Base':'Thinned a little so it goes on smooth. Cover the whole area.','Glaze 1':'Thin coats over the lit two thirds. Wipe most of the paint off the brush first.','Glaze 2':'Thinner, over a smaller area inside the last.','Glaze 3':'Thinner again, over a smaller area.','Final glaze':'The thinnest, only on the highest points. Several coats build it up.'}},
dry:{name:'Drybrush',full:'Drybrushing',sum:'Drybrushing layers built on the Painters Desk wheel.',prev:'rocks',tint:'My pick is the first drybrush layer',steps:['2 layers','3 layers'],
 hint:'Tap your basecoat to build drybrush layers over it.',
 targets(b){const L0=lch(b)[0],warm=(h,t)=>h+hdS(h,85)*.15*t,lay=L7()?['Drybrush 1','Drybrush 2']:['Drybrush'];
  // Each layer lighter, softer and a touch warmer, ending in a pale final dusting at a third of the saturation.
  const o={Ld:0,Lt:82,top:'Final dusting',topL:L0+(92-L0)*.8,topC:C=>C*.33,sC:C=>C,sH:h=>h,lC:(C,t)=>C*(1-.45*t),lH:warm,topH:h=>warm(h,1)};
  if(!NMO.t)return rampOf(b,{...o,dk:[],lt:lay,baseName:'Basecoat'});
  // The pick is the first drybrush layer, over a darker, slightly duller basecoat.
  return rampOf(b,{...o,dk:['Basecoat'],lt:lay.slice(1),baseName:lay[0],Ld:Math.max(8,L0*.45),sC:C=>C*.85})},
 tip:{'Basecoat':'The dark colour the recesses stay. Cover the whole area and let it dry (a dark wash over it helps).','Drybrush':'Wipe almost all the paint off, then flick across the area to catch every raised texture.','Drybrush 1':'Wipe almost all the paint off, then flick across the area to catch every raised texture.','Drybrush 2':'Drier brush, lighter strokes: only the higher ridges and edges.','Final dusting':'Barely any paint, only on the highest points that face the light.'}},
under:{name:'Underpainting',full:'Underpainting and glazes',sum:'Value underpainting with colour glazes over it, built on the Painters Desk wheel.',prev:'under',tint:'Underpaint in the complement',glaze:1,
 hint:'Tap the colour you want the area to end up to build a value underpainting and the glazes over it.',
 targets(b){const[L0,C0,h0]=lch(b),uC=NMO.t?Math.min(18,Math.max(8,C0*.35)):0,uH=(h0+180)%360,
  u=(r,L)=>({r,t:lab3(L,uC,uH),u:1,tint:NMO.t?1:0}),dL=Math.max(8,L0*.35),tL=L0+(95-L0)*.85;
  // Values first: the shadows, mid tone and lights in grey (or a dull complement), so the light and shade are worked out before any colour.
  // Then thin glazes of the pick over everything, a darker glaze into the shadows, and one opaque highlight to finish.
  const out=L7()?[u('Shadow value',dL),u('Mid value',L0),u('Light value',L0+(92-L0)*.55),u('Highlight value',tL)]:[u('Shadow value',dL),u('Mid value',L0),u('Light value',L0+(92-L0)*.65)];
  out.push({r:'Colour glaze',t:b.lab,base:1,w:3});
  if(L7())out.push({r:'Shadow glaze',t:lab3(Math.max(8,L0*.55),C0*1.05,h0),w:4});
  out.push({r:'Final highlight',t:lab3(L0+(92-L0)*.7,C0*.45,h0+hdS(h0,85)*.1)});
  return out},
 tip:{'Shadow value':'Block in every recess and the side away from the light. Work out the shading now, not the colour.','Mid value':'The middle tone over most of the area, matching how light the finished colour is.','Light value':'The lit planes and raised areas, blended into the mid value.','Highlight value':'Small, on the highest points. These stay the brightest spots once glazed.','Colour glaze':'Thin coats of your colour over the whole area. The values show through and do the shading. Let each coat dry.','Shadow glaze':'Thin coats into the shadows only, to deepen and enrich them.','Final highlight':'Opaque, on the very highest points, to sharpen the lights the glazes softened.'}}};
// Ramp techniques with their own /guides page (worker/seo.js GUIDES).
const TQ_GUIDE={nmm:'best-paints-for-nmm',osl:'best-paints-for-osl',skin:'best-paints-for-skin-tones',gem:'best-paints-for-gems',zen:'zenithal-highlighting',edge:'edge-highlighting',glaze:'glazing',dry:'drybrushing'};
const TQK=Object.keys(TQ),TQN=()=>TQ[NMO.q];
// The light on the model, shared by Ramps and Blends: Lab hues the highlights (lh) and shadows (sh) lean to. A warmer lh (80) turned blue paints' highlights pink.
const LIGHT={'':{name:'Neutral light'},warm:{name:'Warm sunlight',lh:95,sh:290,note:'highlights lean yellow, shadows lean blue-violet.'},cool:{name:'Cool moonlight',lh:245,sh:320,note:'highlights lean blue, shadows lean purple.'}};
// OSL ramps skip it (nolight): their light is the glow the painter picked.
const lightNow=()=>LIGHT[MODE==='nmm'&&TQN().nolight?'':NMO.l];
// Leans a target colour toward the light, more the further its lightness is from the base's (L0).
function lightCast(t,L0){const l=lightNow(),d=t[0]-L0;if(!l.note||!d)return t;
const[,a,b]=d>0?lab3(0,14*Math.min(1,d/Math.max(10,100-L0)),l.lh):lab3(0,10*Math.min(1,-d/Math.max(10,L0)),l.sh);return[t[0],t[1]+a,t[2]+b]}
const lightNote=()=>{const l=lightNow();return l.note?`<p class="s"><b>${l.name}:</b> ${l.note}</p>`:''},lightSum=()=>{const l=lightNow();return l.note?` Lit by ${l.name.toLowerCase()}.`:''};
/* ---------- Blend mode ----------
   The painter taps two paints. The first is the base; both are fixed picks, placed dark to light. The steps between
   them, and one step past each end, are filled with the nearest real paints (owned paints first). The painter then swaps, adds, removes and reorders steps by tapping paints on the
   wheel or in the neutrals, and can mix any step with the base. Mixed colours are estimates (Lab average by parts). */
let BL=null,ACT=null;const MXR=[[1,0],[2,1],[1,1],[1,2]],MXN=['Pure','2:1 with base','1:1 with base','1:2 with base'];
function autoPicks(b){if(!CH.includes(b))return{comp:[],ana:[]};const th=(b.W+180)%360,c=CH.filter(p=>p!==b);
return{comp:uniqSw(c.filter(p=>hd(p.W,th)<=22).sort((x,y)=>ptS(x,th,b,1)-ptS(y,th,b,1)),b,6),ana:uniqSw(c.filter(p=>hd(p.W,b.W)<=25).sort((x,y)=>ptS(x,b.W,b)-ptS(y,b.W,b)),b,6)}}
// First tap: the base, waiting for the second paint.
function blendSeed(b){BL={b,s:[{p:b,base:1}],wait:1};ACT=null}
// Second tap: base and second pick fixed, darker one on the shadow side, BN steps between and one past each end.
const BN=2;function blendTwo(b,c){const A={p:b,base:1},B={p:c,sp:c,m:0,man:1},au=()=>({p:null,sp:null,m:0}),mid=Array.from({length:BN},au);
BL={b,b2:c,s:c.L<b.L?[au(),B,...mid,A,au()]:[au(),A,...mid,B,au()]};ACT=null}
// Steps the painter didn't pick (auto) are refilled on every draw. Between two fixed steps (the base or a pick) an auto step
// aims at the colour part-way between them; past the outermost fixed step it carries on the same way (clamped). With only the
// base fixed, auto steps keep their last paint. Each target takes the nearest unused ticked opaque paint, lightness weighted
// like ramps, with paints the painter owns preferred unless another is clearly closer.
function blendAuto(){const st=BL.s,fx=x=>x.base||x.man,A=st.map((x,i)=>fx(x)?i:-1).filter(i=>i>=0),used=new Set(st.filter(fx).map(x=>x.p)),
pool=P.filter(p=>p.on&&nmmOK(p)&&(!ONLY_MINE||own(p))),todo=[];
const near=t=>{let b=null,bd=1e9;for(const q of pool){if(used.has(q))continue;const d=Math.hypot(1.6*(q.lab[0]-t[0]),q.lab[1]-t[1],q.lab[2]-t[2])+(own(q)?0:4);if(d<bd){bd=d;b=q}}return b};
st.forEach((x,i)=>{if(fx(x))return;const lo=A.filter(a=>a<i).pop(),hi=A.find(a=>a>i);
 if(A.length<2){if(!x.sp)x.sp=x.p;if(x.sp){x.p=used.has(x.sp)?near(x.sp.lab)||x.sp:x.sp;used.add(x.p)}return}
 let t;if(lo!=null&&hi!=null){const L=mixLab(st[lo]),H=mixLab(st[hi]),f=(i-lo)/(hi-lo);t=L.map((v,k)=>v+(H[k]-v)*f)}
 else{const a=lo!=null?lo:hi,b2=lo!=null?A.filter(z=>z<a).pop():A.find(z=>z>a),Aa=mixLab(st[a]),Ab=mixLab(st[b2]),k=Math.abs(i-a)/Math.abs(a-b2);
  t=Aa.map((v,j)=>v+(v-Ab[j])*k);t[0]=Math.max(4,Math.min(97,t[0]))}
 todo.push([x,lightCast(t,BL.b.lab[0])])});
todo.forEach(([x,t])=>{const q=near(t);if(q){x.p=q;used.add(q);if(!x.sp)x.sp=q}x.t=t});BL.s=st.filter(x=>x.p)}
const mixLab=x=>{if(x.base||!x.m)return x.p.lab;const[r0,r1]=MXR[x.m],b=BL.b.lab;return x.p.lab.map((v,i)=>(v*r0+b[i]*r1)/(r0+r1))};
const mixHex=x=>x.base||!x.m?x.p.h:labHex(mixLab(x));
const blendTag=p=>{const b=BL.b;if(!CH.includes(b)||!CH.includes(p))return'Neutral';if(hd(p.W,(b.W+180)%360)<=30)return'Complement';if(hd(p.W,b.W)<=30)return'Neighbour';return'Other hue'};
function blendFill(p){if(BL&&BL.wait&&MODE==='mix'&&BL.b===NB){if(p===BL.b)return false;blendTwo(BL.b,p);draw();return true}
if(!ACT||!BL)return false;if(p!==BL.b){if(ACT.ins)BL.s.splice(ACT.i,0,{p,sp:p,m:0,man:1});else BL.s[ACT.i]={...BL.s[ACT.i],p,man:1}}ACT=null;draw();return true}
// Wheel overlay: the blend as a path through its paints on the wheel, and the centre disc as the blend in the painter's order.
function blendWheel(){const st=BL.s;let s=stepLine(st.map(x=>x.p),BL.b);
const b=BL.b,ax=(CH.includes(b)?b.W:0)*Math.PI/180-Math.PI/2,ux=Math.cos(ax)/2,uy=Math.sin(ax)/2;
return s+`<defs><linearGradient id="bg" x1="${.5-ux}" y1="${.5-uy}" x2="${.5+ux}" y2="${.5+uy}">${st.map((x,i)=>`<stop offset="${(i/Math.max(1,st.length-1)).toFixed(3)}" stop-color="${mixHex(x)}"/>`).join('')}</linearGradient></defs><circle id="cgd" cx="${CX}" cy="${CY}" r="96" fill="url(#bg)" stroke="#1b1b1b" stroke-width="3"><title>Your blend</title></circle>`}
function blendPanel(){const el=document.getElementById('sel'),b=BL.b,st=BL.s,i0=st.findIndex(x=>x.base),esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const add=(i,t)=>`<button type="button" class="badd${ACT&&ACT.ins&&ACT.i===i?' on':''}" data-ma="${i}">${ACT&&ACT.ins&&ACT.i===i?'Now tap a paint on the wheel…':t}</button>`;
const rows=st.map((x,i)=>{const act=ACT&&!ACT.ins&&ACT.i===i;
 if(x.base)return`<div class="nrow brow nbase"><div class="nrole">Base</div><span class="nsw" style="background:${b.h}"></span><div class="nnm"><b>${star(b)}${esc(b.n)}</b><span>${esc(GL[b.g])}${b.c?' · '+esc(b.c):''}</span></div><span></span><span></span></div>`;
 return`<div class="nrow brow${act?' bact':''}"><div class="nrole">${i<i0?'Shadow side':'Light side'}</div><button type="button" class="nsw bsw" data-mr="${i}" style="background:${mixHex(x)}" title="Replace this paint" aria-label="Replace ${esc(x.p.n)}">${x.m?`<i style="background:${x.p.h}" title="${esc(x.p.n)} before mixing"></i>`:''}</button><div class="nnm"><b>${act?'Now tap a paint on the wheel…':star(x.p)+esc(x.p.n)+(x.p.c?' <em>'+esc(x.p.c)+'</em>':'')}</b><span>${x.man?'<u class="bpin">Your pick</u>':'Auto'} · ${blendTag(x.p)} · ${esc(GL[x.p.g])}</span></div><select class="nsel bmx" data-mm="${i}" aria-label="Mix with base">${MXN.map((t,k)=>`<option value="${k}"${k===x.m?' selected':''}>${t}</option>`).join('')}</select><span class="bbt"><button type="button" class="nsk bpk${x.man?' on':''}" data-mp="${i}" aria-pressed="${!!x.man}" title="${x.man?'Pinned: tap to let the wheel choose this step again':'Pin this paint so it stops changing'}" aria-label="Pin">📌</button><button type="button" class="nsk" data-mu="${i}" title="Move toward the shadow end" aria-label="Move up"${i?'':' disabled'}>↑</button><button type="button" class="nsk" data-md="${i}" title="Move toward the light end" aria-label="Move down"${i<st.length-1?'':' disabled'}>↓</button><button type="button" class="nsk" data-mx="${i}" title="Remove this step" aria-label="Remove">×</button></span></div>`}).join('');
const w=292/st.length,ch=p=>`<span class="chip"><i style="background:${p.h}"></i>${star(p)}${esc(p.n)} <span style="color:var(--mut)">${esc(p.c)}</span></span>`;
if(BL.wait){el.innerHTML=`<b>First paint:</b> <div class="chips">${ch(b)}</div><p class="s bwait"><b>Now tap a second paint</b> on the wheel or in the Neutrals. The blend fills in the steps between your two paints and carries on a little past each end.</p>`;return}
el.innerHTML=`<b>Your blend between:</b> <div class="chips">${ch(b)}${BL.b2&&st.some(x=>x.p===BL.b2)?ch(BL.b2):''}</div>
<p class="s">The steps between your two paints, and one past each end, are the nearest real paints${ONLY_MINE?' from your collection':', with paints you own first'}. Tap a swatch, then any paint on the wheel or in the neutrals, to swap it in. Steps marked Auto then recalculate to blend smoothly around your picks. 📌 pins or unpins a step, ↑ ↓ reorder, × removes. Tap a paint on the wheel with no step chosen to start a new blend.</p>
${add(0,'+ Add a step on the shadow side')}<div class="nrows">${rows}</div>${add(st.length,'+ Add a step on the light side')}${lightNote()}
<svg class="blade" viewBox="0 0 300 96" role="img" aria-label="Blend preview"><defs><linearGradient id="bp" x1="0" x2="1">${st.map((x,i)=>`<stop offset="${(i/Math.max(1,st.length-1)).toFixed(3)}" stop-color="${mixHex(x)}"/>`).join('')}</linearGradient></defs>${st.map((x,i)=>`<rect x="${(4+i*w).toFixed(1)}" y="6" width="${w.toFixed(1)}" height="40" fill="${mixHex(x)}"/>`).join('')}<rect x="4" y="6" width="292" height="40" rx="6" fill="none" stroke="#1b1b1b" stroke-width="3"/><rect x="4" y="54" width="292" height="36" rx="18" fill="url(#bp)" stroke="#1b1b1b" stroke-width="3"/></svg>
<p class="s">Top: each step as painted. Bottom: how they blend. Mixed colours and swatches are estimates, so test the blend on the model.</p>
<div class="row"><button class="btn" type="button" id="blTut">Save as recipe</button><button class="btn" type="button" id="blReset" title="Go back to just your two paints with fresh steps between and around them">Reset steps</button><button class="btn" type="button" id="blNew">Pick two new paints</button></div>`;
el.querySelectorAll('[data-ma]').forEach(e=>e.onclick=()=>{const i=+e.dataset.ma;ACT=ACT&&ACT.ins&&ACT.i===i?null:{i,ins:1};draw()});
el.querySelectorAll('[data-mr]').forEach(e=>e.onclick=()=>{const i=+e.dataset.mr;ACT=ACT&&!ACT.ins&&ACT.i===i?null:{i};draw()});
el.querySelectorAll('[data-mu],[data-md]').forEach(e=>e.onclick=()=>{const i=+(e.dataset.mu??e.dataset.md),j=e.dataset.mu!=null?i-1:i+1;[st[i],st[j]]=[st[j],st[i]];ACT=null;draw()});
el.querySelectorAll('[data-mp]').forEach(e=>e.onclick=()=>{const x=st[+e.dataset.mp];x.man=x.man?0:1;if(!x.man&&!x.sp)x.sp=x.p;ACT=null;draw()});
el.querySelectorAll('[data-mx]').forEach(e=>e.onclick=()=>{st.splice(+e.dataset.mx,1);ACT=null;draw()});
el.querySelectorAll('[data-mm]').forEach(e=>e.onchange=()=>{st[+e.dataset.mm].m=+e.value;draw()});
document.getElementById('blReset').onclick=()=>{BL.b2?blendTwo(b,BL.b2):blendSeed(b);draw()};
document.getElementById('blNew').onclick=()=>{BL=null;sel=null;NB=null;ACT=null;draw()};
// Recipe order: the base first, then the shadow side working outward from it, then the light side.
document.getElementById('blTut').onclick=()=>{const sh=st.slice(0,i0).reverse(),li=st.slice(i0+1),mx=x=>x.m?[{k:x.p.k,parts:MXR[x.m][0]},{k:b.k,parts:MXR[x.m][1]}]:[{k:x.p.k,parts:1}];
 NMM_DRAFT={kind:'recipe',title:'Blend: '+b.n.trim(),summary:'Custom blend built on the Painters Desk wheel.'+lightSum(),
 steps:[{title:'Base',text:'Cover the whole area.',image:'',mix:[{k:b.k,parts:1}]}].concat(sh.map((x,k)=>({title:'Shadow '+(k+1),text:k?'Thinner, into the deepest recesses inside the last.':'Thinned, into the recesses and blended out toward the base.',image:'',mix:mx(x)})),li.map((x,k)=>({title:'Highlight '+(k+1),text:k?'Over a smaller area inside the last, on the highest points.':'On the raised areas, blended back into the base.',image:'',mix:mx(x)})))};location.hash='#/new'}}

try{const o=JSON.parse(localStorage.getItem('pd-nmm'));if(o){MODE=o.m==='nmm'||o.m==='mix'?o.m:'col';NMO.n=o.n===5?5:7;NMO.t=!!o.t;NMO.q=TQ[o.q]?o.q:'nmm';NMO.l=LIGHT[o.l]?o.l:'';NMO.v=typeof o.v==='string'?{nmm:o.v}:o.v&&typeof o.v==='object'?o.v:{}}}catch(e){}
const nmmTargets=b=>TQN().targets(b).map(x=>x.base||x.tint||x.u?x:{...x,t:lightCast(x.t,b.lab[0])});
function nmmRamp(b){const pool=P.filter(p=>p.on&&nmmOK(p)&&(!ONLY_MINE||own(p))),used=new Set(),ok=nmmOK(b)&&(!ONLY_MINE||own(b));
const w=(a,c)=>Math.hypot(1.6*(a[0]-c[0]),a[1]-c[1],a[2]-c[2]),d76=(a,c)=>Math.hypot(a[0]-c[0],a[1]-c[1],a[2]-c[2]);
if(ok)used.add(b);
return nmmTargets(b).map((x,i)=>{if(x.base&&ok)return{...x,p:b,d:0,pick:1};
const c=pool.filter(q=>!used.has(q)).map(q=>({q,d:w(q.lab,x.t)})).sort((a,c)=>a.d-c.d);if(!c.length)return{...x,p:null};
const m=c[(nmmSkip[i]||0)%Math.min(c.length,8)].q;used.add(m);return{...x,p:m,d:de00(m.lab,x.t),alt:c.length>1}})}
const labHex=([L,A,B])=>{const fy=(L+16)/116,iv=t=>t**3>.008856?t**3:(t-16/116)/7.787,X=iv(fy+A/500)*.95047,Y=iv(fy),Z=iv(fy-B/200)*1.08883;
const s=v=>{v=v>.0031308?1.055*v**(1/2.4)-.055:12.92*v;return Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')};
return'#'+s(3.2406*X-1.5372*Y-.4986*Z)+s(-.9689*X+1.8758*Y+.0415*Z)+s(.0557*X-.204*Y+1.057*Z)};
// Gradient stops, lightest first. OSL draws radially (source in the middle); the rest top (light) to bottom (dark).
const rampStops=R=>{const st=R.filter(x=>x.p).reverse();return st.map((x,i)=>`<stop offset="${(i/Math.max(1,st.length-1)).toFixed(3)}" stop-color="${x.p.h}"/>`).join('')};
const rampGrad=(id,R,rad)=>rad?`<radialGradient id="${id}" cx=".5" cy=".5" r=".5">${rampStops(R)}</radialGradient>`:`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${rampStops(R)}</linearGradient>`;
// Greys and whites have no hue, so a ramp or blend step that uses one gets a dashed dot on the base paint's spoke, placed by lightness
// like the rest of the wheel (dark in the middle, light at the rim). OFF holds those dots for draw(); stepPts gives every step a point.
let OFF=[];
function stepPts(ps,b){const h=CH.includes(b)?b.W:(ps.find(p=>CH.includes(p))||{W:0}).W,a=U(h)*Math.PI/180-Math.PI/2,o=[];
 ps.forEach(p=>{if(!CH.includes(p)&&!o.some(x=>x.p===p))o.push({p,r:wRad(p)})});
 o.sort((x,y)=>x.r-y.r).forEach((x,i)=>{if(i)x.r=Math.max(x.r,o[i-1].r+44)});
 OFF=o.map(x=>[x.p,CX+x.r*Math.cos(a),CY+x.r*Math.sin(a)]);
 return ps.map(p=>{if(CH.includes(p))return[p.x,p.y];const q=OFF.find(x=>x[0]===p);return[q[1],q[2]]})}
const stepLine=(ps,b)=>{const q=stepPts(ps,b);return q.length>1?`<polyline points="${q.map(x=>x.join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" opacity=".6"/>`:''};
// Wheel overlay: the ramp as a path through its paints (greys and whites on the base paint's spoke), and the centre disc painted as the ramp.
function nmmWheel(R){const T=TQN();let s=stepLine(R.filter(x=>x.p).map(x=>x.p),NB);
return s+`<defs>${rampGrad('ng',T.prev==='under'?underFin(R):R,T.prev==='osl')}</defs><circle id="cgd" cx="${CX}" cy="${CY}" r="96" fill="url(#ng)" stroke="#1b1b1b" stroke-width="3"><title>${T.full} ramp</title></circle>`}
// Underpainting: the colour steps (glazes and final highlight) dark to light, which is how the finished area reads.
const underFin=R=>R.filter(x=>!x.u&&x.p).sort((a,b)=>a.p.lab[0]-b.p.lab[0]);
// NMM preview objects. st runs dark to light; the last step is the glint.
const objPick=()=>{const l=PV[NMO.q],v=pvGet();return l?`<div class="nvw" role="group" aria-label="Show the ramp on">${l.map(([k,t])=>`<button type="button" class="btn sm${v===k?' pri':''}" data-nv="${k}" aria-pressed="${v===k}">${t}</button>`).join('')}</div>`:''};
function prevObj(st){if(!st.length)return'';const S=[...st].sort((a,b)=>a.p.lab[0]-b.p.lab[0]).map(x=>x.p.h),n=S.length,L=[...S].reverse(),off=(i,m)=>(i/Math.max(1,m)).toFixed(3),
// pk(f): the step a fraction f of the way from darkest to lightest. g: a gradient through any colour list, first colour at (x1,y1).
pk=f=>S[Math.round(Math.max(0,Math.min(1,f))*(n-1))],g=(id,C,a,b,c,d)=>`<linearGradient id="${id}" x1="${a}" y1="${b}" x2="${c}" y2="${d}">${C.map((h,i)=>`<stop offset="${off(i,C.length-1)}" stop-color="${h}"/>`).join('')}</linearGradient>`,
// lin: lightest at (x1,y1). rev: darkest there. cyl: dark edges with a light stripe at pk, like a polished tube.
lin=(id,a,b,c,d,r)=>`<linearGradient id="${id}" x1="${a}" y1="${b}" x2="${c}" y2="${d}">${(r?S:L).map((h,i)=>`<stop offset="${off(i,n-1)}" stop-color="${h}"/>`).join('')}</linearGradient>`,
cyl=(id,pk=.32)=>`<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">${S.map((h,i)=>`<stop offset="${(pk*i/Math.max(1,n-1)).toFixed(3)}" stop-color="${h}"/>`).join('')}${L.slice(1).map((h,i)=>`<stop offset="${(pk+(1-pk)*(i+1)/Math.max(1,n-1)).toFixed(3)}" stop-color="${h}"/>`).join('')}</linearGradient>`,
rad=(id,cx,cy,r)=>`<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${L.map((h,i)=>`<stop offset="${off(i,n-1)}" stop-color="${h}"/>`).join('')}</radialGradient>`,
gl=(x,y,r=7)=>`<path d="M${x} ${y-r}L${x+r*.25} ${y-r*.25}L${x+r} ${y}L${x+r*.25} ${y+r*.25}L${x} ${y+r}L${x-r*.25} ${y+r*.25}L${x-r} ${y}L${x-r*.25} ${y-r*.25}Z" fill="${S[n-1]}"/>`,
O='stroke="#1b1b1b" stroke-width="3" stroke-linejoin="round"',o2='stroke="#1b1b1b" stroke-width="2" stroke-linejoin="round"',sv=(lab,h,b)=>`<svg class="blade" viewBox="0 0 300 ${h}" role="img" aria-label="Ramp preview on ${lab}">${b}</svg>`,v=pvGet(),E=S[Math.min(2,n-1)];
if(v==='axe')return sv('an axe',110,`<defs>${lin('nxa',0,0,.3,1)}${lin('nxb',0,0,.3,1,1)}${cyl('nxc')}</defs><rect x="12" y="70" width="270" height="12" rx="5" fill="#5a3a1a" stroke="#1b1b1b" stroke-width="2.5"/><rect x="4" y="66" width="14" height="20" rx="4" fill="url(#nxc)" ${O}/><path d="M236 64Q226 46 194 32Q240 0 296 18Q270 40 260 64Z" fill="url(#nxa)" ${O}/><path d="M194 32Q240 0 296 18L289 27Q244 12 205 38Z" fill="url(#nxb)" stroke="#1b1b1b" stroke-width="2" stroke-linejoin="round"/><path d="M241 88L248 106L255 88Z" fill="url(#nxa)" ${O}/><rect x="232" y="62" width="30" height="28" rx="4" fill="url(#nxc)" ${O}/>${gl(222,24)}${gl(240,70,4)}`);
if(v==='shield')return sv('a shield',124,`<defs>${lin('nsa',0,0,.9,1)}${lin('nsb',0,0,.9,1,1)}${rad('nsc',.35,.3,.75)}</defs><path d="M92 8H208Q211 76 150 118Q89 76 92 8Z" fill="url(#nsb)" ${O}/><path d="M104 19H196Q197 72 150 104Q103 72 104 19Z" fill="url(#nsa)" ${O}/><path d="M150 19V104M104 50H195" stroke="#1b1b1b" stroke-width="2" opacity=".35"/><circle cx="150" cy="52" r="15" fill="url(#nsc)" ${O}/>${gl(118,30)}${gl(145,46,4)}`);
if(v==='armour')return sv('a breastplate',124,`<defs><clipPath id="nac"><path d="M96 12Q150 30 204 12L220 44Q210 78 200 96H100Q90 78 80 44Z"/></clipPath>${lin('naa',1,0,0,1)}${lin('nab',0,1,1,0)}${cyl('nad')}${cyl('nan',.4)}</defs><g clip-path="url(#nac)"><rect x="70" y="0" width="80" height="100" fill="url(#naa)"/><rect x="150" y="0" width="80" height="100" fill="url(#nab)"/></g><path d="M96 12Q150 30 204 12L220 44Q210 78 200 96H100Q90 78 80 44Z" fill="none" ${O}/><path d="M150 22V96" stroke="#1b1b1b" stroke-width="2"/><path d="M118 8Q150 22 182 8L186 16Q150 34 114 16Z" fill="url(#nan)" ${O}/><rect x="98" y="94" width="104" height="13" rx="3" fill="url(#nad)" ${O}/><rect x="104" y="105" width="92" height="13" rx="3" fill="url(#nad)" ${O}/>${gl(146,30,6)}${gl(112,44)}`);
if(v==='helmet')return sv('a helmet',108,`<defs>${rad('nha',.36,.28,.8)}${cyl('nhb')}${lin('nhc',0,0,0,1)}</defs><path d="M94 88Q92 14 150 12Q208 14 206 88Z" fill="url(#nha)" ${O}/><path d="M146 12H154V60H146Z" fill="url(#nhc)" stroke="#1b1b1b" stroke-width="2"/><path d="M110 56H190V68H110Z" fill="${S[0]}" ${O}/><path d="M145 56H155V96H145Z" fill="url(#nhc)" stroke="#1b1b1b" stroke-width="2.5"/><rect x="84" y="84" width="132" height="16" rx="7" fill="url(#nhb)" ${O}/>${gl(124,32)}${gl(110,90,4)}`);
if(v==='goblet')return sv('a goblet',124,`<defs>${cyl('nga')}${cyl('ngb',.36)}</defs><path d="M108 14H192Q192 64 150 74Q108 64 108 14Z" fill="url(#nga)" ${O}/><ellipse cx="150" cy="14" rx="42" ry="7" fill="${S[0]}" ${O}/><path d="M108 34Q150 46 192 34" fill="none" stroke="#1b1b1b" stroke-width="2"/><rect x="143" y="72" width="14" height="26" fill="url(#ngb)" ${O}/><ellipse cx="150" cy="84" rx="13" ry="5" fill="url(#ngb)" ${O}/><path d="M118 116Q122 100 150 98Q178 100 182 116Z" fill="url(#ngb)" ${O}/>${gl(124,26)}${gl(127,108,4)}`);
// Skin: shadows in the sockets, under the nose and chin; highlights on brow, nose, cheekbones and knuckles.
if(v==='face')return sv('a face',130,`<defs>${rad('nfa',.5,.36,.7)}${lin('nfb',0,0,0,1)}${cyl('nfc',.45)}</defs><path d="M92 130Q98 110 132 106H168Q202 110 208 130Z" fill="url(#nfb)" ${O}/><rect x="133" y="84" width="34" height="28" fill="${pk(.2)}" ${o2}/><ellipse cx="111" cy="58" rx="7" ry="11" fill="url(#nfc)" ${o2}/><ellipse cx="189" cy="58" rx="7" ry="11" fill="url(#nfc)" ${o2}/><ellipse cx="150" cy="56" rx="38" ry="48" fill="url(#nfa)" ${O}/><ellipse cx="135" cy="52" rx="10" ry="6" fill="${pk(.2)}"/><ellipse cx="165" cy="52" rx="10" ry="6" fill="${pk(.2)}"/><circle cx="135" cy="52" r="2.6" fill="#1b1b1b"/><circle cx="165" cy="52" r="2.6" fill="#1b1b1b"/><path d="M124 43Q135 38 145 42M155 42Q165 38 176 43" stroke="${pk(.85)}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M150 50V66" stroke="${pk(.9)}" stroke-width="3" stroke-linecap="round"/><path d="M143 72Q150 76 157 72" stroke="${pk(.15)}" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="126" cy="66" rx="7" ry="4" fill="${pk(.8)}"/><ellipse cx="174" cy="66" rx="7" ry="4" fill="${pk(.8)}"/><path d="M139 85Q150 90 161 85" stroke="${pk(.25)}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M130 100Q150 108 170 100" stroke="${pk(.85)}" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="150" cy="24" rx="16" ry="6" fill="${pk(.9)}" opacity=".8"/>`);
if(v==='hand')return sv('a hand',130,`<defs>${cyl('nka',.4)}</defs><rect x="124" y="98" width="52" height="32" fill="url(#nka)" ${O}/>${[[112,22],[132,12],[152,14],[172,26]].map(([x,y])=>`<rect x="${x}" y="${y}" width="18" height="${76-y}" rx="9" fill="url(#nka)" ${O}/>`).join('')}<rect x="110" y="52" width="82" height="56" rx="18" fill="url(#nka)" ${O}/><path d="M112 72Q90 64 80 46Q76 38 84 36Q92 36 98 46L116 62Z" fill="url(#nka)" ${O}/>${[121,141,161,181].map(x=>`<ellipse cx="${x}" cy="60" rx="6" ry="3.5" fill="${S[n-1]}"/>`).join('')}<path d="M112 84Q150 92 190 84" stroke="${pk(.3)}" stroke-width="2" fill="none" opacity=".7"/>`);
// Basic forms: a ball (head), an egg (face) and a cylinder (limb), lit from the top left. Each lighter step is smaller and nearer the light.
if(v==='forms'){const fm=(id,x,y,rx,ry)=>`<clipPath id="${id}"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/></clipPath><g clip-path="url(#${id})">${S.map((c,k)=>{const f=1-k*(.78/Math.max(1,n-1));return`<ellipse cx="${(x-k*rx*.9/n).toFixed(1)}" cy="${(y-k*ry*1.1/n).toFixed(1)}" rx="${(rx*f).toFixed(1)}" ry="${(ry*f).toFixed(1)}" fill="${c}"/>`}).join('')}</g><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" ${O}/>`,
 cw=60,cb=S.map((c,k)=>{const w=cw*(1-k*(.82/Math.max(1,n-1)));return`<rect x="${(214+(cw-w)*.38).toFixed(1)}" y="20" width="${w.toFixed(1)}" height="110" fill="${c}"/>`}).join('');
 return sv('a ball, an egg and a cylinder',140,`<ellipse cx="62" cy="132" rx="40" ry="5" fill="#000" opacity=".25"/><ellipse cx="150" cy="132" rx="32" ry="5" fill="#000" opacity=".25"/><ellipse cx="244" cy="132" rx="34" ry="5" fill="#000" opacity=".25"/>${fm('nfa',62,80,46,46)}${fm('nfb',150,76,32,48)}<clipPath id="nfc"><rect x="214" y="20" width="${cw}" height="110" rx="8"/></clipPath><g clip-path="url(#nfc)">${cb}</g><rect x="214" y="20" width="${cw}" height="110" rx="8" fill="none" ${O}/>`)}
if(v==='arm')return sv('an arm',110,`<defs><linearGradient id="nma" x1="0" y1="0" x2="0" y2="1">${[pk(.35),pk(.7),S[n-1],pk(.6),pk(.3),S[0]].map((h,i)=>`<stop offset="${[0,.12,.28,.55,.8,1][i]}" stop-color="${h}"/>`).join('')}</linearGradient></defs><path d="M8 34Q60 14 112 26Q150 36 176 48Q228 50 286 46L290 84Q226 88 176 86Q140 94 108 98Q56 104 8 92Z" fill="url(#nma)" ${O}/><path d="M176 50Q170 68 176 86" stroke="${pk(.15)}" stroke-width="3" fill="none"/><ellipse cx="80" cy="34" rx="30" ry="6" fill="${S[n-1]}" opacity=".75"/><ellipse cx="236" cy="54" rx="22" ry="4" fill="${pk(.9)}" opacity=".7"/>`);
// Zenithal: light from straight above, so tops catch it and undersides fall to the darkest step.
if(v==='figure')return sv('a cloaked figure',130,`<defs>${lin('nza',.5,0,.5,1)}${rad('nzb',.5,.15,.9)}</defs><ellipse cx="150" cy="124" rx="62" ry="5" fill="${S[0]}"/><path d="M128 40Q110 80 96 124H204Q190 80 172 40Z" fill="url(#nza)" ${O}/><path d="M140 50Q132 90 124 124M160 50Q168 90 176 124M150 58V124" stroke="#1b1b1b" stroke-width="2" opacity=".3" fill="none"/><path d="M124 40Q150 50 176 40Q170 56 150 58Q130 56 124 40Z" fill="${pk(.75)}" ${o2}/><circle cx="150" cy="30" r="22" fill="url(#nzb)" ${O}/><ellipse cx="150" cy="36" rx="11" ry="13" fill="${S[0]}" ${o2}/>`);
if(v==='rock')return sv('a rock',120,`<ellipse cx="156" cy="112" rx="96" ry="6" fill="${S[0]}"/><path d="M70 110L90 60L120 66L130 110Z" fill="${pk(.4)}" ${O}/><path d="M120 66L170 62L182 110H130Z" fill="${pk(.55)}" ${O}/><path d="M170 62L230 56L244 110H182Z" fill="${pk(.2)}" ${O}/><path d="M90 60L130 34L190 28L230 56L170 62L120 66Z" fill="${pk(.88)}" ${O}/><path d="M130 34L190 28" stroke="${S[n-1]}" stroke-width="3" stroke-linecap="round"/>`);
if(v==='cube')return sv('a cube',124,`<defs>${g('nca',[pk(.6),pk(.1)],0,0,0,1)}${g('ncb',[pk(.4),S[0]],0,0,0,1)}</defs><ellipse cx="150" cy="116" rx="70" ry="6" fill="${S[0]}"/><path d="M150 10L208 36L150 62L92 36Z" fill="${S[n-1]}" ${O}/><path d="M92 36L150 62V116L92 90Z" fill="url(#nca)" ${O}/><path d="M150 62L208 36V90L150 116Z" fill="url(#ncb)" ${O}/>`);
// Edges: the base colour everywhere, then each lighter edge line thinner and only on the top and outer edges.
if(v==='plate')return sv('an armour plate',110,`<path d="M40 10H260L284 34V100H16V34Z" fill="${S[0]}" ${O}/><path d="M52 22H248L270 40V90H30V40Z" fill="none" stroke="#1b1b1b" stroke-width="2" opacity=".4"/><path d="M18 98V34L41 11H259L282 34" fill="none" stroke="${S[1]}" stroke-width="5" stroke-linejoin="round"/><path d="M20 60V35L42 13H258L280 35" fill="none" stroke="${E}" stroke-width="2"/>${[[40,40],[260,40],[40,80],[260,80]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="6" fill="${S[0]}" ${o2}/><circle cx="${x-2}" cy="${y-2}" r="2" fill="${E}"/>`).join('')}${gl(41,12,5)}${gl(259,12,5)}`);
if(v==='pauldron')return sv('a pauldron',120,`<path d="M88 100Q88 20 150 16Q212 20 212 100Z" fill="${S[0]}" ${O}/><path d="M96 92Q96 30 150 24Q170 25 186 34" fill="none" stroke="${S[1]}" stroke-width="5" stroke-linecap="round"/><path d="M104 64Q110 32 150 26" fill="none" stroke="${E}" stroke-width="2.5" stroke-linecap="round"/><rect x="80" y="96" width="140" height="18" rx="7" fill="${S[0]}" ${O}/><path d="M86 99H214" stroke="${S[1]}" stroke-width="4" stroke-linecap="round"/><path d="M90 99H150" stroke="${E}" stroke-width="2" stroke-linecap="round"/>${gl(150,25,5)}${gl(88,100,4)}`);
if(v==='hull')return sv('a tank panel',110,`<path d="M10 52L54 18H290V100H10Z" fill="${S[0]}" ${O}/><path d="M54 18V100M180 18V100M10 70H290" stroke="#1b1b1b" stroke-width="2" opacity=".45"/><path d="M12 52L55 20H288" fill="none" stroke="${S[1]}" stroke-width="5" stroke-linejoin="round"/><path d="M14 52L56 22H120" fill="none" stroke="${E}" stroke-width="2"/><ellipse cx="236" cy="44" rx="30" ry="13" fill="${S[0]}" ${O}/><path d="M208 42Q236 28 264 42" fill="none" stroke="${E}" stroke-width="2.5"/>${[[100,40],[140,52],[220,82],[60,84]].map(([x,y],i)=>`<path d="M${x} ${y}l6 -3 5 4 -4 4 -7 -1z" fill="${i%2?S[n-1]:S[1]}"/>`).join('')}${gl(55,20,5)}`);
// Glazes: folds of cloth blended through the ramp, and a panel with each glaze covering less than the one under it.
if(v==='cloak'){const k=6,C=[];for(let i=0;i<k;i++){S.forEach(h=>C.push(h));L.slice(1,-1).forEach(h=>C.push(h))}C.push(S[0]);
 return sv('a cloak',124,`<defs>${g('nla',C,0,0,1,0)}</defs><path d="M70 14H230L240 112Q225 120 210 112Q195 120 180 112Q165 120 150 112Q135 120 120 112Q105 120 90 112Q75 120 60 112Z" fill="url(#nla)" ${O}/><rect x="62" y="8" width="176" height="10" rx="5" fill="#5a3a1a" ${o2}/>`)}
if(v==='panel')return sv('a flat panel',110,`<rect x="40" y="8" width="220" height="94" rx="8" fill="${S[0]}"/>${S.slice(1).map((h,i)=>{const f=1-(i+1)/n;return`<rect x="40" y="8" width="${(220*(.35+.65*f)).toFixed(1)}" height="${(94*(.35+.65*f)).toFixed(1)}" rx="${(8+40*(1-f)).toFixed(1)}" fill="${h}" opacity=".75"/>`}).join('')}<rect x="40" y="8" width="220" height="94" rx="8" fill="none" ${O}/>`);
// Gems: dark on the side facing the light, light pooling on the far side, glint on the near corner.
if(v==='tear'){const C=S.slice(0,-1);return sv('a teardrop gem',120,`<defs>${g('nta',C,.2,0,.8,1)}</defs><path d="M150 4Q194 58 186 84A36 36 0 0 1 114 84Q106 58 150 4Z" fill="#7a6a4a" ${O}/><path d="M150 16Q184 62 178 84A28 28 0 0 1 122 84Q116 62 150 16Z" fill="url(#nta)" ${O}/>${gl(140,52,6)}`)}
if(v==='square')return sv('a square cut gem',120,`<defs>${g('nqa',S.slice(0,-1),0,0,1,1)}</defs><rect x="98" y="8" width="104" height="104" rx="6" fill="#7a6a4a" ${O}/><path d="M108 18H192L172 38H128Z" fill="${S[0]}" ${o2}/><path d="M108 18L128 38V82L108 102Z" fill="${pk(.25)}" ${o2}/><path d="M192 18V102L172 82V38Z" fill="${pk(.7)}" ${o2}/><path d="M108 102H192L172 82H128Z" fill="${pk(.9)}" ${o2}/><rect x="128" y="38" width="44" height="44" fill="url(#nqa)" ${o2}/>${gl(134,44,6)}`);
// OSL: a lit spot fading into the unlit surface, with the source itself in the lightest step.
if(v==='lantern')return sv('a lantern lighting a wall',120,`<defs><radialGradient id="noa" cx=".36" cy=".42" r=".6">${L.map((h,i)=>`<stop offset="${off(i,n-1)}" stop-color="${h}"/>`).join('')}</radialGradient></defs><rect x="4" y="4" width="292" height="112" rx="14" fill="url(#noa)" ${O}/><path d="M4 92H296" stroke="#1b1b1b" stroke-width="2" opacity=".35"/><path d="M108 8V24" stroke="#1b1b1b" stroke-width="3"/><path d="M96 30Q108 18 120 30" fill="none" stroke="#1b1b1b" stroke-width="3"/><rect x="94" y="30" width="28" height="8" rx="2" fill="#2b2b2b" ${o2}/><rect x="96" y="38" width="24" height="30" rx="3" fill="${S[n-1]}" ${O}/><path d="M108 38V68" stroke="#1b1b1b" stroke-width="2"/><rect x="92" y="68" width="32" height="8" rx="2" fill="#2b2b2b" ${o2}/>`);
// Eye lenses: the lens blends like a gem (darker glow at the top, brightest at the bottom edge) with a white hot spot and glint; the light it casts fades out across the dark faceplate.
if(v==='lens'){const fp='M92 10H208Q220 60 198 112H102Q80 60 92 10Z',G=L.slice(1),m=Math.max(1,G.length-1),
 glow=(id,x)=>`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="56" r="46">${G.map((h,j)=>`<stop offset="${(j/m).toFixed(3)}" stop-color="${h}" stop-opacity="${(.85*(1-j/m)).toFixed(2)}"/>`).join('')}</radialGradient>`,
 lens=S.slice(1,-1),lg=`<linearGradient id="nel" x1=".3" y1="0" x2=".7" y2="1">${lens.map((h,i)=>`<stop offset="${off(i,lens.length-1)}" stop-color="${h}"/>`).join('')}</linearGradient>`,
 eye=(d,hx,hy,gx,gy)=>`<path d="${d}" fill="url(#nel)" ${o2}/><ellipse cx="${hx}" cy="${hy}" rx="4.5" ry="1.4" fill="${S[n-1]}" opacity=".8"/><circle cx="${gx}" cy="${gy}" r="1.6" fill="${S[n-1]}"/>`;
 return sv('glowing eye lenses',120,`<defs><clipPath id="nec"><path d="${fp}"/></clipPath>${glow('nea',128)}${glow('neb',172)}${lg}</defs><path d="${fp}" fill="${S[0]}"/><g clip-path="url(#nec)"><rect x="80" y="0" width="140" height="120" fill="url(#nea)"/><rect x="80" y="0" width="140" height="120" fill="url(#neb)"/><path d="M150 10V48" stroke="#1b1b1b" stroke-width="2" opacity=".5"/><path d="M100 42Q150 30 200 42" fill="none" stroke="#1b1b1b" stroke-width="2.5" opacity=".55"/></g><path d="${fp}" fill="none" ${O}/>${eye('M114 50L140 45L138 60L116 60Z',127,57.5,121,50)}${eye('M186 50L160 45L162 60L184 60Z',173,57.5,167,48.8)}${[124,138,152,166].map(x=>`<rect x="${x}" y="84" width="10" height="16" rx="2" fill="#1b1b1b" opacity=".5"/>`).join('')}`)}
if(v!=='sword')return'';
return sv('a sword blade',90,`<defs>${rampGrad('nb',st)}</defs><rect x="6" y="38" width="44" height="14" rx="3" fill="#5a3a1a" stroke="#1b1b1b" stroke-width="2.5"/><rect x="48" y="20" width="12" height="50" rx="3" fill="url(#nb)" stroke="#1b1b1b" stroke-width="2.5"/><path d="M60 26 L262 26 L294 45 L262 64 L60 64 Z" fill="url(#nb)" stroke="#1b1b1b" stroke-width="3" stroke-linejoin="round"/>`)}
// Small preview of the ramp on a shape that suits the technique.
function rampPrev(R,T){return rampArt(R,T)+objPick()}
function rampArt(R,T){const st=R.filter(x=>x.p),ob=prevObj(st);if(ob)return ob;
if(T.prev==='under'){const U=R.filter(x=>x.u&&x.p),F=underFin(R),pan=(x,id,rows,lab)=>rows.length?`<rect x="${x}" y="6" width="138" height="78" rx="8" fill="url(#${id})" stroke="#1b1b1b" stroke-width="3"/><text x="${x+69}" y="102" text-anchor="middle" font-size="13" fill="currentColor">${lab}</text>`:'';
 // Left: the value underpainting. Right: the same area once the glazes and final highlight are on.
 return`<svg class="blade" viewBox="0 0 300 110" role="img" aria-label="Underpainting next to the glazed result"><defs>${rampGrad('nbu',U)}${rampGrad('nbf',F)}</defs>${pan(6,'nbu',U,'Underpainting')}<text x="150" y="51" text-anchor="middle" font-size="18" fill="currentColor">›</text>${pan(156,'nbf',F,'After glazes')}</svg>`}
if(T.prev==='osl')return`<svg class="blade" viewBox="0 0 300 120" role="img" aria-label="Ramp preview as light spreading from a source"><defs>${rampGrad('nb',R,1)}</defs><rect x="4" y="4" width="292" height="112" rx="14" fill="${st[0].p.h}" stroke="#1b1b1b" stroke-width="3"/><ellipse cx="150" cy="60" rx="120" ry="54" fill="url(#nb)"/><circle cx="150" cy="60" r="7" fill="${st[st.length-1].p.h}" stroke="#1b1b1b" stroke-width="2"/></svg>`;
if(T.prev==='gem'){const lin=st.map((x,i)=>`<stop offset="${(i/Math.max(1,st.length-2)).toFixed(3)}" stop-color="${x.p.h}"/>`).slice(0,-1).join('');
 return`<svg class="blade" viewBox="0 0 300 110" role="img" aria-label="Ramp preview on a round gem"><defs><linearGradient id="nb" x1=".2" y1="0" x2=".8" y2="1">${lin}</linearGradient></defs><circle cx="150" cy="55" r="46" fill="#7a6a4a" stroke="#1b1b1b" stroke-width="3"/><circle cx="150" cy="55" r="38" fill="url(#nb)" stroke="#1b1b1b" stroke-width="3"/><circle cx="137" cy="40" r="5" fill="${st[st.length-1].p.h}"/></svg>`}
if(T.prev==='rocks'){const rk=[[50,66,42,30],[128,58,40,40],[206,70,36,26],[262,62,30,34]];
 // Rocks: the basecoat, then each drybrush layer catching less of the top of each rock.
 return`<svg class="blade" viewBox="0 0 300 110" role="img" aria-label="Ramp preview as drybrush layers on rocks"><defs>${rk.map(([x,y,rx,ry],i)=>`<clipPath id="nr${i}"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/></clipPath>`).join('')}</defs><rect x="4" y="80" width="292" height="26" rx="6" fill="${st[0].p.h}" stroke="#1b1b1b" stroke-width="3"/>${rk.map(([x,y,rx,ry],i)=>`<g clip-path="url(#nr${i})">${st.map((s,k)=>`<ellipse cx="${x-k*rx*.12}" cy="${y-k*ry*.42}" rx="${rx}" ry="${ry}" fill="${s.p.h}"/>`).join('')}</g><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="#1b1b1b" stroke-width="3"/>`).join('')}</svg>`}
const w=292/st.length;return`<svg class="blade" viewBox="0 0 300 60" role="img" aria-label="Ramp preview as stepped bands">${st.map((x,i)=>`<rect x="${(4+i*w).toFixed(1)}" y="6" width="${w.toFixed(1)}" height="48" fill="${x.p.h}"/>`).join('')}<rect x="4" y="6" width="292" height="48" rx="6" fill="none" stroke="#1b1b1b" stroke-width="3"/></svg>`}
function nmmPanel(b,R){const el=document.getElementById('sel'),T=TQN(),esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const q=mq,metal=!nmmOK(b),wt=x=>T.glaze&&x.w?`<span class="nwt" title="Paint to water">1:${x.w} 💧</span>`:'';
const rows=R.map((x,i)=>{const role=x.r+(x.tint?' · tinted':'');if(!x.p)return`<div class="nrow"><div class="nrole">${role}</div><span class="nsw" style="background:${labHex(x.t)}"></span><div class="nnm"><b>No ticked paint left</b><span>Tick more ranges to fill this step</span></div></div>`;
const [qc,ql]=x.pick?['pick','Your pick']:q(x.d);
return`<div class="nrow${x.base?' nbase':''}"><div class="nrole">${role}</div><span class="nsw" style="background:${x.p.h}" title="Paint"><i style="background:${labHex(x.t)}" title="Ramp target"></i></span><div class="nnm"><b>${star(x.p)}${esc(x.p.n)}</b><span>${esc(GL[x.p.g])}${x.p.c?' · '+esc(x.p.c):''}</span>${wt(x)}</div><span class="nq ${qc}" title="${x.pick?'':'ΔE '+x.d.toFixed(1)+' from the ramp target'}">${ql}</span>${x.alt?`<button type="button" class="nsk" data-sk="${i}" title="Try the next nearest paint" aria-label="Swap ${esc(x.r)} paint">↻</button>`:'<span></span>'}</div>`}).join('');
el.innerHTML=`<b>${esc(T.full)} ramp from:</b> <div class="chips"><span class="chip"><i style="background:${b.h}"></i>${star(b)}${esc(b.n)} <span style="color:var(--mut)">${esc(b.c)}</span></span></div>`+
(metal?'<p class="s">That\'s a metallic or effect paint, so the base uses the nearest opaque paint instead.</p>':'')+
`<div class="nrows">${rows}</div>${lightNote()}<div id="nPrev">${rampPrev(R,T)}</div>
<p class="s">Small dot = the colour the ramp asks for; big dot = the nearest of your ticked paints (${ONLY_MINE?'from your collection only':'tick more ranges for closer matches'}). ${MQ_TXT}. ↻ swaps a step for the next nearest paint.${T.glaze?' 1:4 💧 = one part paint to four parts water; thinner glazes need more coats.':''} Swatches are estimates, so check the ramp on the model.</p>
<div class="row"><button class="btn" type="button" id="nmmTut">Save as recipe</button></div>`;
el.querySelector('#nPrev').onclick=e=>{const k=e.target.closest('[data-nv]');if(!k)return;NMO.v[NMO.q]=k.dataset.nv;nmmSave();e.currentTarget.innerHTML=rampPrev(R,T)};
el.querySelectorAll('[data-sk]').forEach(e=>e.onclick=()=>{const i=+e.dataset.sk;nmmSkip[i]=(nmmSkip[i]||0)+1;draw()});
document.getElementById('nmmTut').onclick=()=>{NMM_DRAFT={kind:'recipe',title:T.name+' '+b.n.trim(),summary:T.sum+lightSum(),
 steps:R.filter(x=>x.p).map(x=>({title:x.r,text:T.tip[x.r]||'',image:'',mix:[{k:x.p.k,parts:1}].concat(T.glaze&&x.w?[{k:'water',parts:x.w}]:[])}))};location.hash='#/new'}}
function nmmUI(){try{schUI()}catch(e){}const n=MODE==='nmm',T=TQN(),ss=T.steps||['5','7'];[['mCol','col'],['mNmm','nmm'],['mMix','mix']].forEach(([id,m])=>{const e=document.getElementById(id);e.classList.toggle('pri',MODE===m);e.setAttribute('aria-pressed',MODE===m)});document.getElementById('nmmOpt').hidden=!n;
document.getElementById('nLight').value=NMO.l;document.getElementById('nLightL').hidden=MODE==='col'||n&&!!T.nolight;
document.getElementById('nTech').value=NMO.q;const o=document.getElementById('nSteps').options;o[0].textContent=ss[0];o[1].textContent=ss[1];
document.getElementById('nSteps').value=String(NMO.n);document.getElementById('nTint').checked=NMO.t;document.getElementById('nTintL').hidden=!T.tint;document.getElementById('nTintT').textContent=T.tint;
const gl=document.getElementById('nGuide'),gs=TQ_GUIDE[NMO.q];gl.hidden=!gs;if(gs){gl.href='guides/'+gs;gl.textContent=T.name+' guide →'}}
function setMode(m){MODE=m;nmmSave();nmmUI();nmmSkip=[];ACT=null;if(m==='nmm'||m==='mix')NB=NB&&!CH.includes(NB)&&!sel?NB:sel;else if(NB&&!CH.includes(NB)){const p=NB;NB=null;draw();neutralShow(p);return}draw()}
document.getElementById('nTech').innerHTML=TQK.map(k=>`<option value="${k}">${TQ[k].full}</option>`).join('');
document.getElementById('mCol').onclick=()=>setMode('col');document.getElementById('mNmm').onclick=()=>setMode('nmm');document.getElementById('mMix').onclick=()=>setMode('mix');
document.getElementById('nTech').onchange=e=>{NMO.q=TQ[e.target.value]?e.target.value:'nmm';nmmSkip=[];nmmSave();nmmUI();draw()};
document.getElementById('nSteps').onchange=e=>{NMO.n=+e.target.value;nmmSkip=[];nmmSave();draw()};
document.getElementById('nLight').innerHTML=Object.entries(LIGHT).map(([k,l])=>`<option value="${k}">${l.name}</option>`).join('');
document.getElementById('nLight').onchange=e=>{NMO.l=e.target.value;nmmSkip=[];nmmSave();draw()};
document.getElementById('nTint').onchange=e=>{NMO.t=e.target.checked;nmmSkip=[];nmmSave();draw()};
nmmUI();
// Centre disc: two shade-matched ramps laid along the complement→selected axis. The complements are one ramp and the selected paint plus its
// neighbours the other; each runs evenly dark to light, and at each shade its colour is the paints of about that shade averaged (the selected
// paint counts triple), so muted and bright paints of the same shade blend instead of striping. The two ramps meet where their shades are closest.
// Colours are mixed in OKLab (like blended paint, not muddy RGB) and big colour changes get more room on the disc.
const okHex=([L,a,b])=>{const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
 return'#'+[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s].map(v=>{v=Math.max(0,Math.min(1,v));v=v>.0031308?1.055*v**(1/2.4)-.055:12.92*v;return Math.round(v*255).toString(16).padStart(2,'0')}).join('')};
const okD=(a,b,w)=>Math.hypot(w*(a[0]-b[0]),a[1]-b[1],a[2]-b[2]);
const DISC_X=.25;
function discStops(sel,comp,ana){
 const ramp=g=>{const q=g.map(p=>[okLab(p.h),p===sel?3:1]);if(!q.length)return[];const Ls=q.map(x=>x[0][0]),lo=Math.min(...Ls),hi=Math.max(...Ls),sg=Math.max(.04,(hi-lo)/5),n=Math.round((hi-lo)/.03)+1,out=[];
  for(let i=0;i<n;i++){const L=n<2?lo:lo+(hi-lo)*i/(n-1);let W=0,A=0,B=0;q.forEach(([c,w])=>{w*=Math.exp(-.5*((c[0]-L)/sg)**2);W+=w;A+=w*c[1];B+=w*c[2]});out.push([L,A/W,B/W])}return out};
 const C=ramp(comp),F=ramp([sel,...ana]);let pick=[[],F];
 if(C.length){let bd=1e9;for(const c of[C,[...C].reverse()])for(const f of[F,[...F].reverse()]){const d=Math.abs(c[c.length-1][0]-f[0][0]);if(d<bd){bd=d;pick=[c,f]}}}
 // The crossover from the complements to the selected side always gets DISC_X of the disc, so it reads as a blend rather than a line.
 const seq=[...pick[0],...pick[1]],jx=pick[0].length,g=[];for(let i=1;i<seq.length;i++)g.push(.04+okD(seq[i-1],seq[i],1.5));
 if(jx&&g.length>1){const o=g.reduce((s,v,i)=>i===jx-1?s:s+v,0);g.forEach((v,i)=>g[i]=i===jx-1?DISC_X:v/o*(1-DISC_X))}
 const d=[0];g.forEach(v=>d.push(d[d.length-1]+v));const off=d.map(v=>seq.length<2?0:v/d[d.length-1]),out=[];
 seq.forEach((c,i)=>{out.push([okHex(c),off[i]]);if(i<seq.length-1){const K=i===jx-1?16:6;for(let k=1;k<K;k++){const t=k/K;out.push([okHex(c.map((v,j)=>v+(seq[i+1][j]-v)*t)),off[i]+(off[i+1]-off[i])*t])}}});
 return out}
const svg=document.getElementById('w');let sel=null;
/* ---------- Colour harmony schemes (Colours mode) ----------
   The Scheme button picks how the wheel answers a tapped paint. Complementary is the original view (complements + neighbours).
   The others mark a hue band for each colour in the scheme (offset from the paint's hue, ± the hue width), join the bands with
   the scheme's shape, and suggest one paint per role: closest hue, then closest lightness to the paint you picked.
   The centre disc shows those picks in rough proportion (60/30/10 style); Monochrome shows a dark-to-light ramp instead. */
const HSC={
 comp:{n:'Complementary',offs:[0,180],why:'Opposites on the wheel. The strongest contrast you can get.'},
 split:{n:'Split complementary',offs:[0,150,210],roles:['Main','Split A','Split B'],prop:[60,25,15],
  why:'The main colour plus the two hues either side of its opposite.',
  tip:'Softer than straight complements and easier to balance. Put one split on cloth, the other on small details.'},
 ana:{n:'Analogous',offs:[-30,0,30],roles:['Neighbour A','Main','Neighbour B'],prop:[25,60,15],
  why:'Neighbours on the wheel. Calm and natural, low contrast.',
  tip:'Good for smooth glazes and transitions. Shade toward one neighbour and highlight toward the other for a richer ramp.'},
 triad:{n:'Triadic',offs:[0,120,240],roles:['Main','Triad 2','Triad 3'],prop:[60,30,10],
  why:'Three hues spaced evenly around the wheel. Bright and balanced.',
  tip:'Let one colour dominate. Mute the second with a grey, and keep the third for small accents so the model doesn\'t look like a toy.'},
 rect:{n:'Rectangle',offs:[0,60,180,240],roles:['Main','Partner','Complement','Partner\'s complement'],prop:[45,25,20,10],
  why:'Two complementary pairs, 60° apart. Lots of colour to work with.',
  tip:'Pick one warm pair member to lead. Works well for squads where each unit role gets its own colour.'},
 square:{n:'Square',offs:[0,90,180,270],roles:['Main','Quarter','Complement','Three-quarter'],prop:[45,25,20,10],
  why:'Four hues evenly spaced. The busiest scheme.',
  tip:'Hard to keep calm on one figure. Try it across a diorama or warband instead, one hue per area.'},
 mono:{n:'Monochrome',offs:[0],roles:['Main'],prop:[100],
  why:'One hue, many values. Every paint here sits close to the main hue, darkest to lightest.',
  tip:'Contrast comes from value alone, so push the darkest shadows and brightest highlights further than feels natural. A neutral grey or a single complement dot keeps it from going flat.'}};
// HANC {p,w}: Show on wheel can turn a scheme a little off the selected paint's own hue (to w) so a set's paints land in its bands;
// it applies only while p stays selected.
let SCH='comp',HTOL=20,HANC=null;try{const o=JSON.parse(localStorage.getItem('pd-scheme'));if(o){if(HSC[o.s])SCH=o.s;if(o.t>=10&&o.t<=30)HTOL=+o.t}}catch(e){}
const schSave=()=>{try{localStorage.setItem('pd-scheme',JSON.stringify({s:SCH,t:HTOL}))}catch(e){}};
const hAng=h=>U(h)*Math.PI/180-Math.PI/2;
function harmony(b){const sc=HSC[SCH],tol=SCH==='mono'?Math.min(HTOL,14):HTOL,mine=p=>!ONLY_MINE||own(p);
const A=HANC&&HANC.p===b?HANC.w:b.W,groups=sc.offs.map((o,k)=>{const t=(A+o+360)%360,main=o===0;let l=CH.filter(p=>p!==b&&hd(p.W,t)<=tol);const band=[b,...l].filter(p=>hd(p.W,t)<=tol||p===b);
if(SCH==='mono')l=[b,...uniqSw(l.sort((x,y)=>x.lab[0]-y.lab[0]),b,11)].sort((x,y)=>x.lab[0]-y.lab[0]);
else{l.sort((x,y)=>ptS(x,t,b,!main)-ptS(y,t,b,!main));l=main?[b,...uniqSw(l,b,4)]:uniqSw(l,b,6)}
const sc2=p=>ptS(p,t,b)+28*Math.abs(p.L-b.L)+(mine(p)?0:1000),pk=main?b:[...l].sort((x,y)=>sc2(x)-sc2(y))[0]||null;
return{t,off:o,role:sc.roles[k],l,pk,prop:sc.prop[k],bl:pk&&SCH!=='mono'?hBlend(pk,band.filter(p=>p===pk||nmmOK(p)),mine):null}});return{sc,groups,tol}}
// A 3-step blend for one scheme colour: the pick as the mid tone, plus the paints in its hue band closest to ~18 Lab L darker and lighter
// (at least 8 apart, owned paints first when 'Only my paints' is on). A step stays empty when the band has nothing dark or light enough.
function hBlend(m,band,mine){const L=m.lab[0],f=(dir)=>{const c=band.filter(p=>p!==m&&(dir<0?p.lab[0]<=L-8:p.lab[0]>=L+8));if(!c.length)return null;
 const tg=L+dir*18,sc=p=>Math.abs(p.lab[0]-tg)+.5*hd(p.W,m.W)+(mine(p)?0:1000);return c.sort((x,y)=>sc(x)-sc(y))[0]};return[f(-1),m,f(1)]}
// Opens Blends with the colour's 3-step blend fixed in place (shadow and highlight count as the painter's own picks).
function hOpenBlend(bl){const[sh,m,hi]=bl;sel=m;NB=m;BL={b:m,s:[...(sh?[{p:sh,sp:sh,m:0,man:1}]:[]),{p:m,base:1},...(hi?[{p:hi,sp:hi,m:0,man:1}]:[])]};setMode('mix');document.getElementById('w').scrollIntoView({block:'start'})}
function hArc(t,tol,r0,r1){const a0=hAng(t-tol),a1=hAng(t+tol),L=tol*2>180?1:0;
return`M${CX+r0*Math.cos(a0)} ${CY+r0*Math.sin(a0)}L${CX+r1*Math.cos(a0)} ${CY+r1*Math.sin(a0)}A${r1} ${r1} 0 ${L} 1 ${CX+r1*Math.cos(a1)} ${CY+r1*Math.sin(a1)}L${CX+r0*Math.cos(a1)} ${CY+r0*Math.sin(a1)}A${r0} ${r0} 0 ${L} 0 ${CX+r0*Math.cos(a0)} ${CY+r0*Math.sin(a0)}Z`}
// Bands and the joining shape go under the dots.
function hUnder(HS,b){const {groups,tol}=HS;let s='';
groups.forEach(g=>s+=`<path d="${hArc(g.t,tol,112,470)}" fill="currentColor" opacity="${g.off===0?.09:.06}" stroke="currentColor" stroke-opacity=".45" stroke-width="2" stroke-dasharray="8 6"/>`);
const V=groups.map(g=>[CX+300*Math.cos(hAng(g.t)),CY+300*Math.sin(hAng(g.t)),g.t]);
if(V.length===2)s+=`<line x1="${V[0][0]}" y1="${V[0][1]}" x2="${V[1][0]}" y2="${V[1][1]}" stroke="currentColor" stroke-width="4" opacity=".7"/>`;
else if(V.length>2){const o=SCH==='ana'?V:[...V].sort((x,y)=>x[2]-y[2]);s+=`<${SCH==='ana'?'polyline':'polygon'} points="${o.map(v=>v[0].toFixed(1)+','+v[1].toFixed(1)).join(' ')}" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" opacity=".7"/>`}
else{const a=hAng(b.W);s+=`<line x1="${CX+112*Math.cos(a)}" y1="${CY+112*Math.sin(a)}" x2="${CX+470*Math.cos(a)}" y2="${CY+470*Math.sin(a)}" stroke="currentColor" stroke-width="4" opacity=".6" stroke-dasharray="2 8" stroke-linecap="round"/>`}
return s}
// Numbered role badges and the palette disc go over the dots (they don't take taps).
function hOver(HS){const {groups}=HS;let s='<g pointer-events="none">';
if(SCH!=='mono')groups.forEach((g,k)=>{const a=hAng(g.t),x=CX+300*Math.cos(a),y=CY+300*Math.sin(a);
 s+=`<circle cx="${x}" cy="${y}" r="13" fill="${g.pk?g.pk.h:'#888'}" stroke="currentColor" stroke-width="3"/><text x="${x}" y="${y+4.5}" text-anchor="middle" font-size="13" font-weight="700" fill="${g.pk&&g.pk.lum>.55?'#111':'#fff'}">${k+1}</text>`});
if(SCH==='mono'){const K=groups[0].l.map(p=>okLab(p.h)),lo=Math.min(...K.map(k=>k[0])),hi=Math.max(...K.map(k=>k[0])),sd=Math.max(.02,(hi-lo)/5),M=7,
 st=Array.from({length:M},(_,i)=>{const T=lo+(hi-lo)*i/(M-1);let w=0,c=[0,0,0];K.forEach(k=>{const x=Math.exp(-(((k[0]-T)/sd)**2));w+=x;c=c.map((v,j)=>v+k[j]*x)});return okHex(c.map(v=>v/w))});
 s+=`<defs><radialGradient id="hmg">${st.map((h,k)=>`<stop offset="${(k/(M-1)).toFixed(3)}" stop-color="${h}"/>`).join('')}</radialGradient></defs><circle cx="${CX}" cy="${CY}" r="96" fill="url(#hmg)"/>`}
else s+=hDisc(groups.filter(g=>g.pk));
return s+`<circle cx="${CX}" cy="${CY}" r="96" fill="none" stroke="#1b1b1b" stroke-width="3"/><title>${HSC[SCH].n} palette</title></g>`}
// Centre disc for a scheme: the picks blend smoothly round the disc (OKLab), each holding its own colour across the middle
// of its share (shares = the palette strip's rough proportions) and blending into its neighbours over the rest.
function hDisc(gp){if(!gp.length)return'';if(gp.length===1)return`<circle cx="${CX}" cy="${CY}" r="96" fill="${gp[0].pk.h}"/>`;
const tot=gp.reduce((a,g)=>a+g.prop,0),N=180,HOLD=.45;let acc=0;const C=gp.map(g=>{const w=g.prop/tot*360,c={a:acc+w/2,w,k:okLab(g.pk.h)};acc+=w;return c});
const col=f=>{for(let i=0;i<C.length;i++){const A=C[i],B=C[(i+1)%C.length],a0=A.a,a1=B.a+(i===C.length-1?360:0);let x=f;if(x<a0)x+=360;if(x>=a0&&x<a1){
 const h0=a0+A.w*HOLD/2,h1=a1-B.w*HOLD/2,u=x<=h0?0:x>=h1?1:(x-h0)/(h1-h0),e=u*u*(3-2*u);return okHex(A.k.map((v,j)=>v+(B.k[j]-v)*e))}}return gp[0].pk.h};
let s='';for(let i=0;i<N;i++){const f0=i*360/N,f1=(i+1)*360/N+.6,A=(f0-90)*Math.PI/180,B=(f1-90)*Math.PI/180,c=col(f0+180/N);
 s+=`<path d="M${CX} ${CY}L${(CX+96*Math.cos(A)).toFixed(2)} ${(CY+96*Math.sin(A)).toFixed(2)}A96 96 0 0 1 ${(CX+96*Math.cos(B)).toFixed(2)} ${(CY+96*Math.sin(B)).toFixed(2)}Z" fill="${c}" stroke="${c}" stroke-width="1.2" stroke-linejoin="round"/>`}return s}
function hChip(p,pk){return`<button type="button" class="chip hch${pk?' hsel':''}" data-i="${p.i}" title="Make this the main colour"><i style="background:${p.h}"></i>${star(p)}${p.n} <span style="color:var(--mut)">${p.c}</span></button>`}
function hPanel(HS,b){const {sc,groups}=HS;let h=`<b>Selected:</b> <div class="chips"><span class="chip"><i style="background:${b.h}"></i>${star(b)}${b.n} <span style="color:var(--mut)">${b.c}</span></span></div><h2>${sc.n}</h2><p class="s">${sc.why}</p>`;
if(SCH==='mono'){const l=groups[0].l;h+=`<h3 class="hh">Value ramp <small>darkest to lightest, ${l.length} paint${l.length===1?'':'s'}</small></h3><div class="hramp">${l.map(p=>`<button type="button" data-i="${p.i}" style="background:${p.h}" title="${p.n} (${p.c})" aria-label="${p.n}"></button>`).join('')}</div><div class="chips">${l.map(p=>hChip(p,p===b)).join('')}</div>`}
else{const gp=groups.filter(g=>g.pk),tot=gp.reduce((a,g)=>a+g.prop,0);
h+=`<h3 class="hh">Suggested palette <small>rough share of the model</small></h3><div class="hpal">${gp.map(g=>`<div style="flex:${g.prop};background:${g.pk.h};color:${g.pk.lum>.55?'#111':'#fff'}">${Math.round(g.prop/tot*100)}%</div>`).join('')}</div>
<h3 class="hh">Blend for each colour <small>shadow, mid tone, highlight</small></h3><div class="hbl">${groups.map((g,k)=>`<div class="hbr"><b class="hbn">${k+1}. ${g.role}</b>${g.bl?`<span class="hbs">${g.bl.map((p,j)=>p?`<button type="button" class="hch hbsw" data-i="${p.i}" title="${['Shadow','Mid tone','Highlight'][j]}: ${p.n} (${p.c})"><i style="background:${p.h}"></i><span>${star(p)}${p.n}</span></button>`:`<span class="hbsw hbx" title="Nothing ${j?'lighter':'darker'} in this hue band"><i></i><span>${j?'no lighter paint':'no darker paint'}</span></span>`).join('')}</span><button type="button" class="btn hbo" data-g="${k}" title="Open this blend in Blends mode to swap, add or mix steps">Open in Blends</button>`:'<span class="s">No paint on the wheel for this colour.</span>'}</div>`).join('')}</div>`;
groups.forEach((g,k)=>{const d=g.off>180?g.off-360:g.off,oth=g.off===0?g.l.filter(p=>p!==b):g.l;
h+=`<h3 class="hh">${k+1}. ${g.role} <small>${Math.round(g.t)}° hue${d?`, ${d>0?'+':''}${d}°`:''}</small></h3><div class="chips">${
 g.off===0?(oth.length?oth.map(p=>hChip(p,false)).join(''):'<span class="s">No other paints this close in hue.</span>')
 :(g.l.length?g.l.map(p=>hChip(p,p===g.pk)).join(''):`<span class="s">Nothing on the wheel within ±${HS.tol}°. Widen the hue band in Scheme, tick more ranges, or mix one.</span>`)}</div>`})}
h+=`<p class="s"><b>Painting tip.</b> ${sc.tip}</p>`;HBL=groups.map(g=>g.bl);return h}
let HBL=[];
function hIcon(offs){const pts=offs.map(o=>[12+8*Math.cos((o-60)*Math.PI/180),12+8*Math.sin((o-60)*Math.PI/180)]);
let s=`<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".45"/>`;
if(pts.length===1)s+=`<line x1="12" y1="12" x2="${pts[0][0]}" y2="${pts[0][1]}" stroke="currentColor" stroke-width="2"/>`;
else if(pts.length===2)s+=`<line x1="${pts[0][0]}" y1="${pts[0][1]}" x2="${pts[1][0]}" y2="${pts[1][1]}" stroke="currentColor" stroke-width="2"/>`;
else s+=`<polygon points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`;
const C=['#f2545b','#3a86ff','#ffd23f','#2ec4b6'];pts.forEach((p,i)=>s+=`<circle cx="${p[0]}" cy="${p[1]}" r="2.8" fill="${C[i]}" stroke="#1b1b1b" stroke-width="1"/>`);return s+'</svg>'}
function schUI(){const b=document.getElementById('hSch');b.innerHTML=hIcon(HSC[SCH].offs)+'Scheme: '+HSC[SCH].n.replace(' complementary','');b.hidden=MODE!=='col'}
(()=>{const d=document.getElementById('schDlg'),t=document.getElementById('schTol'),tv=document.getElementById('schTolV');
document.getElementById('schList').innerHTML=Object.keys(HSC).map(k=>`<label class="tyr"><input type="radio" name="sch" value="${k}"${k===SCH?' checked':''}>${hIcon(HSC[k].offs)}<span><b>${HSC[k].n}</b><small>${HSC[k].why}</small></span></label>`).join('');
t.value=HTOL;tv.textContent='±'+HTOL+'°';
document.getElementById('hSch').onclick=()=>d.showModal();
d.addEventListener('change',e=>{if(e.target.name==='sch'){SCH=e.target.value;schUI()}schSave();draw()});
t.oninput=()=>{HTOL=+t.value;tv.textContent='±'+HTOL+'°';schSave();draw()};
document.getElementById('sel').addEventListener('click',e=>{const o=e.target.closest('.hbo');if(o){const bl=HBL[+o.dataset.g];if(bl)hOpenBlend(bl);return}const c=e.target.closest('.hch,.hramp button');if(!c)return;const p=P[+c.dataset.i];if(p&&CH.includes(p)){sel=p;NB=p;draw()}})})();
/* ---------- Random palette challenge ----------
   Picks a random colour scheme and a random main paint, then fills each colour in the scheme with a random paint from that
   hue band (±20°, wider only when the band is empty), so the set is random but still follows colour theory. The main colour also
   gets a shade and a highlight, and the set gets a dark and a light neutral, and sometimes a metal and a wash.
   Paints come from the painter's collection; signed out (or with too few paints) they come from every paint.
   window.pdChal is used by the Challenges tab (account.js). */
const CHAL_S={comp:3,split:3,ana:3,triad:2,rect:1,square:1};
const chRnd=a=>a[Math.floor(Math.random()*a.length)];
function chalPool(all){const ps=P.filter(p=>!p.mix&&(all||own(p)));
 return{ch:ps.filter(p=>nmmOK(p)&&onWheel(p)),ne:ps.filter(p=>nmmOK(p)&&!onWheel(p)),met:ps.filter(p=>paintType(p)==='met'),wash:ps.filter(p=>paintType(p)==='wash')}}
// Lab chroma: picks lean on clearly coloured paints so the scheme reads, falling back to duller ones when a band has nothing else.
const chC=p=>Math.hypot(p.lab[1],p.lab[2]),chBest=(c,m)=>{const v=c.filter(p=>chC(p)>=m);return v.length?v:c};
function chalDE(a,b){return Math.hypot(a.lab[0]-b.lab[0],a.lab[1]-b.lab[1],a.lab[2]-b.lab[2])}
// One random paint for an item, skipping paints already in the set. Returns null when nothing fits.
function chalPick(pool,it,used,base){const free=p=>!used.has(p.k);let c=[];
 if(it.t==='hue'){for(const tol of [20,30,40]){c=pool.ch.filter(p=>free(p)&&hd(p.W,it.h)<=tol);if(c.length)break}c=chBest(c,18)}
 else if(it.t==='sh'||it.t==='hi'){const L=base.lab[0],up=it.t==='hi',tg=L+(up?20:-20);
  c=pool.ch.filter(p=>free(p)&&hd(p.W,base.W)<=25&&(up?p.lab[0]>=L+8:p.lab[0]<=L-8)&&chC(p)>=Math.min(10,chC(base)*.5)).sort((x,y)=>Math.abs(x.lab[0]-tg)-Math.abs(y.lab[0]-tg)).slice(0,4)}
 else if(it.t==='dk')c=pool.ne.filter(p=>free(p)&&p.lab[0]<35);
 else if(it.t==='lt')c=pool.ne.filter(p=>free(p)&&p.lab[0]>70);
 // Metals: plain silvers and steels go with anything; coloured metals (gold, copper, candy) only when near one of the palette's hues.
 else if(it.t==='met')c=pool.met.filter(p=>free(p)&&(Math.hypot(p.lab[1],p.lab[2])<10||(it.hs||[]).some(h=>hd(p.W,h)<=30)));
 else if(it.t==='wash'){const tg={lab:[base.lab[0]*.45,base.lab[1]*.6,base.lab[2]*.6]};c=pool.wash.filter(free).sort((x,y)=>chalDE(x,tg)-chalDE(y,tg)).slice(0,4)}
 return c.length?chRnd(c):null}
function chalMake(all,want){const pool=chalPool(all);if(pool.ch.length<4)return null;
 const ks=Object.keys(CHAL_S),bag=ks.flatMap(k=>Array(CHAL_S[k]).fill(k));
 for(let n=0;n<60;n++){const s=want&&HSC[want]&&want!=='mono'?want:chRnd(bag),sc=HSC[s],base=chRnd(chBest(pool.ch,25)),used=new Set([base.k]),items=[];
  const roles=s==='comp'?['Main','Complement']:sc.roles;let ok=true;
  sc.offs.forEach((o,i)=>{if(!ok)return;const h=(base.W+o+360)%360,it={r:roles[i],t:'hue',h:Math.round(h)};
   const p=o===0?base:chalPick(pool,it,used,base);if(!p){ok=false;return}used.add(p.k);items.push({...it,k:p.k})});
  if(!ok)continue;
  const add=(r,t,chance=1)=>{if(Math.random()>chance)return;const it={r,t},p=chalPick(pool,it,used,base);if(p){used.add(p.k);items.push({...it,k:p.k})}};
  const mi=items.findIndex(x=>x.k===base.k);
  add('Main shade','sh');add('Main highlight','hi');add('Dark neutral','dk');add('Light neutral','lt');if(Math.random()<.6){const it={r:'Metal',t:'met',hs:items.filter(x=>x.t==='hue').map(x=>x.h)},p=chalPick(pool,it,used,base);if(p){used.add(p.k);items.push({...it,k:p.k})}}add('Wash','wash',.5);
  // Keep the main colour's shade and highlight next to it.
  const sh=items.find(x=>x.t==='sh'),hi=items.find(x=>x.t==='hi'),rest=items.filter(x=>x!==sh&&x!==hi),m=rest.splice(mi,1)[0];
  rest.splice(mi,0,...[sh,m,hi].filter(Boolean));
  return{s,b:base.k,items:rest,all:!!all,at:Date.now(),acc:0}}
 return null}
// Swap one paint for another random one that fills the same role. Returns false when there is no other paint for it.
function chalSwap(c,i){const pool=chalPool(c.all),it=c.items[i],used=new Set(c.items.map(x=>x.k)),base=BYKEY_A(c.b);
 if(!base)return false;const p=chalPick(pool,it,used,base);if(!p)return false;if(it.k===c.b)c.b=p.k;c.items[i]={...it,k:p.k};return true}
const BYKEY_A=k=>P.find(p=>p.k===k)||null;
window.pdChal={make:chalMake,swap:chalSwap,enough:()=>!!OWN&&chalPool(false).ch.length>=12,name:s=>(HSC[s]||{}).n||'',scheme:s=>HSC[s]||null,
 schemes:()=>Object.keys(CHAL_S).map(k=>[k,HSC[k].n]),icon:s=>HSC[s]?hIcon(HSC[s].offs):''};
schUI();

function draw(){let s='';OFF=[];
for(let h=0;h<360;h+=10){const a0=U(h-5)*Math.PI/180-Math.PI/2,a1=U(h+5)*Math.PI/180-Math.PI/2,R=480,r=110;
s+=wSec(CX,CY,a0,a1,r,R,h)}
[.2,.5,.8].forEach(l=>s+=`<circle cx="${CX}" cy="${CY}" r="${140+l*300}" fill="none" stroke="currentColor" opacity=".18" stroke-dasharray="4 6"/>`);
if(!sel)s+=`<text x="${CX}" y="${CY-8}" text-anchor="middle" fill="currentColor" opacity=".5" font-size="15">${CHW?'greyer ←':'darker ←'}</text><text x="${CX}" y="${CY+14}" text-anchor="middle" fill="currentColor" opacity=".5" font-size="15">${CHW?'→ more vivid (rim)':'→ lighter (rim)'}</text>`;
const hn=OKW?{0:'Red',24:'Orange',81:'Yellow',113:'Green',166:'Cyan',235:'Blue',278:'Violet',321:'Magenta'}:TRAD?{0:'Red',30:'Orange',60:'Yellow',120:'Green',180:'Cyan',240:'Blue',280:'Violet',320:'Magenta'}:{0:'Red',60:'Orange',120:'Yellow',180:'Green',240:'Blue',300:'Violet',330:'Magenta'};
for(const h in hn){const a=U(+h)*Math.PI/180-Math.PI/2;s+=`<text x="${CX+492*Math.cos(a)}" y="${CY+492*Math.sin(a)+4}" text-anchor="middle" font-size="13" fill="currentColor" opacity=".6">${hn[h]}</text>`}
let comp=[],ana=[];const NBp=MODE==='nmm'?NB:null,R=NBp?nmmRamp(NBp):null,MB=MODE==='mix'?NB:null;
if(MB&&(!BL||BL.b!==MB))blendSeed(MB);if(MB)blendAuto();const MX=MB?BL.s.map(x=>x.p):null;
const HS=sel&&!R&&!MX&&MODE==='col'&&SCH!=='comp'?harmony(sel):null,HIN=HS?new Set(HS.groups.flatMap(g=>g.l)):null,HPK=HS&&SCH!=='mono'?new Set(HS.groups.map(g=>g.pk).filter(Boolean)):new Set();
if(HS)s+=hUnder(HS,sel);
if(sel&&!R&&!MX&&!HS){const th=(sel.W+180)%360;const cands=CH.filter(p=>p!==sel);comp=uniqSw(cands.filter(p=>hd(p.W,th)<=HTOL).sort((a,b)=>ptS(a,th,sel,1)-ptS(b,th,sel,1)),sel,6);
ana=uniqSw(cands.filter(p=>hd(p.W,sel.W)<=25).sort((a,b)=>ptS(a,sel.W,sel)-ptS(b,sel.W,sel)),sel,6);
const a=th*Math.PI/180-Math.PI/2,b=sel.W*Math.PI/180-Math.PI/2;
s+=`<line x1="${sel.x}" y1="${sel.y}" x2="${CX+440*Math.cos(U(th)*Math.PI/180-Math.PI/2)}" y2="${CY+440*Math.sin(U(th)*Math.PI/180-Math.PI/2)}" stroke="currentColor" stroke-width="2" stroke-dasharray="6 5" opacity=".55"/>`}
if(R)s+=nmmWheel(R);
if(MX)s+=blendWheel();
if(sel&&!R&&!MX&&!HS){const ax=sel.W*Math.PI/180-Math.PI/2,ux=Math.cos(ax)/2,uy=Math.sin(ax)/2;
s+=`<defs><linearGradient id="cg" x1="${.5-ux}" y1="${.5-uy}" x2="${.5+ux}" y2="${.5+uy}">${discStops(sel,comp,ana).map(([h,o])=>`<stop offset="${o.toFixed(4)}" stop-color="${h}"/>`).join('')}</linearGradient></defs><circle id="cgd" cx="${CX}" cy="${CY}" r="96" fill="url(#cg)" stroke="#1b1b1b" stroke-width="3"><title>Complements → ${sel.n} → neighbours</title></circle>`}
const R0=WMD>=54?26:Math.round(WMD*4.6)/10,kk=R0/26,show=document.getElementById('lab').checked&&R0>=12;
CH.forEach(p=>{const on=MX?ACT||BL.wait||MX.includes(p):R?R.some(x=>x.p===p):HS?HIN.has(p):!sel||p===sel||comp.includes(p)||ana.includes(p);const ls=lines(p.n),tc=p.lum>.55?'#111':'#fff';
const st=markSt(p);
const sw=p===sel?5:comp.includes(p)?4:2;
s+=`<g class="dot" data-i="${p.i}" opacity="${on?1:.2}"><path d="${markD(p,p.x,p.y,R0)}" fill="${p.h}" ${st} stroke-width="${p===sel?4:2}"${comp.includes(p)||(R&&p!==sel&&R.some(x=>x.p===p))||(MX&&p!==sel&&MX.includes(p))||(HPK.has(p)&&p!==sel)?' stroke="#fff" stroke-width="4"':''}/>`+
(show?`<g transform="translate(${p.x} ${p.y}) scale(${kk}) translate(${-p.x} ${-p.y})">`+ls.map((t,i)=>`<text x="${p.x}" y="${p.y-(ls.length*8-4)/1+i*8.5-2+4}" font-size="7.5" fill="${tc}">${t}</text>`).join('')+`<text x="${p.x}" y="${p.y+20-(ls.length>1?1:-3)-(ls.length>1?0:0)}" font-size="6.5" fill="${tc}" opacity=".8">${p.c}</text></g>`:'')+`<title>${p.n} (${p.c})${markTitle(p)}</title></g>`});
OFF.forEach(([p,x,y])=>{const ls=lines(p.n),tc=p.lum>.55?'#111':'#fff';s+=`<g class="dot ndot" data-i="${p.i}"><circle cx="${x}" cy="${y}" r="${R0+3}" fill="none" stroke="#1b1b1b" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${R0}" fill="${p.h}" stroke="#fff" stroke-width="4" stroke-dasharray="5 4"/>`+
 (show?`<g transform="translate(${x} ${y}) scale(${kk}) translate(${-x} ${-y})">`+ls.map((t,i)=>`<text x="${x}" y="${y-(ls.length*8-4)+i*8.5+2}" font-size="7.5" fill="${tc}">${t}</text>`).join('')+`<text x="${x}" y="${y+20-(ls.length>1?1:-3)}" font-size="6.5" fill="${tc}" opacity=".8">${p.c}</text></g>`:'')+`<title>${p.n} (${p.c}) · a grey or white from the Neutrals list</title></g>`});
if(HS)s+=hOver(HS);
svg.innerHTML=s;
const ty=new Set(CH.map(mkT));document.getElementById('wleg').innerHTML=Object.keys(PT_MARK).filter(t=>ty.has(t)).map(t=>`<span><svg viewBox="-15 -15 30 30" aria-hidden="true"><path d="${markD({pt:t},0,0,9)}" fill="${t==='fx'?'#c8f03c':'#a39d92'}" ${markSt({pt:t,h:'#c8f03c'})} stroke-width="1.5"/></svg>${CUS_TL[t]}</span>`).join('');
svg.querySelectorAll('.dot').forEach(e=>e.onclick=()=>e.classList.contains('ndot')?neutralShow(P[+e.dataset.i]):pick(P[+e.dataset.i]));
neuMark(MX?'blend':'ramp');
const chip=p=>`<span class="chip"><i style="background:${p.h}"></i>${star(p)}${p.n} <span style="color:var(--mut)">${p.c}</span></span>`;
if(R){nmmPanel(NBp,R);return}
if(MX){blendPanel();return}
if(MODE==='nmm'){document.getElementById('sel').innerHTML='<b>'+TQN().hint+'</b>';return}
if(HS){document.getElementById('sel').innerHTML=hPanel(HS,sel)+matchHTML(sel);wireMatch(sel);window.pdRecipesFor&&pdRecipesFor(sel);return}
if(MODE==='mix'){document.getElementById('sel').innerHTML='<b>Tap the first paint of your blend, then a second.</b> The blend fills in the steps between them and a little past each end, using real paints (yours first).';return}
document.getElementById('sel').innerHTML=sel?`<b>Selected:</b> <div class="chips">${chip(sel)}</div><p class="s okl" title="OKLCH: lightness, chroma (how vivid) and hue angle, worked out from the swatch estimate">${okTxt(sel.h)}</p><h2>Complements (opposite on the wheel)</h2><div class="chips">${comp.length?comp.map(chip).join(''):'<span class="s">Neutral: no true opposite. Try a cool or warm grey.</span>'}</div><h2>Analogous neighbors</h2><div class="chips">${ana.map(chip).join('')}</div><p class="s">Underpainting tip: complements make strong shadow or contrast underlayers and tone down saturation; analogous neighbors make smooth glazes and transitions.</p>`+matchHTML(sel):SEL0;if(sel){wireMatch(sel);window.pdRecipesFor&&pdRecipesFor(sel)}}
function pick(p){window.pdHaptic&&pdHaptic();if(MODE==='mix'&&blendFill(p))return;sel=p===sel?null:p;NB=sel;nmmSkip=[];draw()}
document.getElementById('lab').onchange=draw;
// Labels button (Show row) drives the hidden #lab checkbox that the drawing reads.
document.getElementById('labB').onclick=e=>{const c=document.getElementById('lab'),b=e.currentTarget;c.checked=!c.checked;b.classList.toggle('pri',c.checked);b.setAttribute('aria-pressed',c.checked);c.dispatchEvent(new Event('change'))};
(()=>{const t=document.getElementById('trad');if(!t)return;t.value=CHW?'ch':OKW?'ok':TRAD?'1':'';t.onchange=()=>{const v=t.value;TRAD=v==='1';OKW=v==='ok'||v==='ch';CHW=v==='ch';try{v?localStorage.setItem('pd-trad',v):localStorage.removeItem('pd-trad')}catch(e){}P.forEach(p=>p.W=wH(p.H,p.h));layout();draw()}})();
function renderNeu(){document.getElementById('neu').innerHTML=NE.map((p,i)=>`<span class="chip" data-i="${p.i}"><i style="background:${p.h}"></i>${star(p)}${p.n} <span style="color:var(--mut)">${p.c}</span></span>`).join('');
document.querySelectorAll('#neu .chip').forEach(e=>e.onclick=()=>neutralShow(P[+e.dataset.i]));neuMark()}
// Marks the neutrals list chips that the ramp or blend on the wheel uses, and counts them in the panel header.
function neuMark(w){const ins=new Set(OFF.map(x=>x[0].i));let n=0;document.querySelectorAll('#neu .chip').forEach(e=>{const h=ins.has(+e.dataset.i);e.classList.toggle('inr',h);n+=h});
document.getElementById('neuN').textContent=(NE.length===1?'(1 paint':`(${NE.length} paints`)+(n?` · ${n} in this ${w||'ramp'})`:')')}
function tyUI(){const b=document.getElementById('hTy'),n=HIDE_T.size;b.innerHTML=n?`<span class="wlg">Paint types (${n} hidden)</span><span class="wsh" aria-hidden="true">Types · ${n} off</span>`:'<span class="wlg">Paint types</span><span class="wsh" aria-hidden="true">Types</span>';b.setAttribute('aria-pressed',n>0)}
(()=>{const d=document.getElementById('tyDlg'),cnt={};P.forEach(p=>{if(p.g==='B'||p.mix)return;const t=paintType(p);cnt[t]=(cnt[t]||0)+1});
document.getElementById('tyList').innerHTML=`<label class="tyr"><input type="checkbox" checked disabled><span><b>Base & layer paints</b> <em>${cnt.op}</em><small>Opaque paints, always shown</small></span></label>`+
 PTYPES.map(([k,t,h])=>`<label class="tyr"><input type="checkbox" data-ty="${k}"${HIDE_T.has(k)?'':' checked'}><span><b>${t}</b> <em>${cnt[k]||0}</em><small>${h}</small></span></label>`).join('');
document.getElementById('hTy').onclick=()=>d.showModal();
d.addEventListener('change',e=>{const k=e.target.dataset.ty;if(!k)return;e.target.checked?HIDE_T.delete(k):HIDE_T.add(k);try{localStorage.setItem('pd-types',JSON.stringify([...HIDE_T]))}catch(e){}tyUI();
 if(sel&&!shown(sel))sel=null;if(NB&&!shown(NB))NB=null;layout();renderNeu();draw()})})();tyUI();
{const d=document.getElementById('neud');try{d.open=localStorage.getItem('pd-neu')==='1'}catch(e){}d.ontoggle=()=>{try{localStorage.setItem('pd-neu',d.open?'1':'0')}catch(e){}}}
const GL={'µ':'My mix','ɏ':'3rd Gen Effects','Ʌ':'Airbrush Paints','Ɇ':'Airbrush Fluor','ɇ':'Flexible Paints','Ɉ':'Chrome & Metal Color','ɉ':'Chameleon & Chrome Sprays','Ɋ':'Primers & Sprays','ɋ':'Liquid Pigments','Ɍ':'Pigments','ɍ':'Pure Metal Pigments','Ʉ':'Mini Colour','Ɂ':'Colours','ɂ':'Fluo','Ƀ':'Metallics','Ȳ':'Base Colours','ȳ':'Base Metallics','ȴ':'Federal Standard (UA)','ȵ':'Alclad II Lacquer','ȶ':'IONIC Drybrush','ȷ':'Xtreme Metal','ȸ':'True Metal','ȹ':'Molten Metals','Ⱥ':'Gemstones','Ȼ':'Washes','ȼ':'Military Range','Ƚ':'Fantasy Range','Ⱦ':'Metallics','ȿ':'Washes','ɀ':'WWII Range','Ȱ':'Hataka Colours','ȱ':'Hataka Metallics','Ȥ':'Panzer Aces','Ȧ':'Matt','ȧ':'Gloss','Ȩ':'Satin','ȩ':'Metallic','Ȫ':'Aqua Color','ȫ':'Aqua Color Metallic','Ȭ':'Aqua Color Clear','ȭ':'Email Color','Ȯ':'Email Color Metallic','ȯ':'Email Color Clear','ȟ':'LP Lacquer','Ƞ':'LP Lacquer Metallic','ȡ':'LP Lacquer Clear','Ȣ':'Dry Brush','ȣ':'Dry Brush Metallic','ȝ':'Paint System','Ȟ':'Paint System Metallics','Ș':'Dark Arts','ș':'Dark Arts Metallics','Ț':'Dark Arts Inks','ȑ':'Pigment FX','Ȓ':'Pigments','ȓ':'Pigments','Ȉ':'Heavy Body Acrylic','ȉ':'Soft Body Acrylic','Ȋ':'Acrylic Gouache','ȋ':'Spray Paint','Ȍ':'Acrylic Ink','ȍ':'Acrylic Marker','Ȏ':'Basics Acrylic','ȏ':'Basics Acrylic Fluid','Ȑ':'Bio-Based Heavy Acrylic','Ȁ':'Mission Paints','ȁ':'Pearls & Iridescents','Ȃ':'Color Change','ȃ':'Transparents','Ȅ':'Metallics & Chrome','ȅ':'Weathering','Ȇ':'Primers & Chrome Bases','¤':'My custom paint',A:'Warpaints Fanatic',C:'John Blanche Vol. 1-4',R:'Warpaints Air',S:'Speedpaint 2.0','Ħ':'Warpaints Historical','Ŵ':'Warpaints Legacy','Ǥ':'Gamemaster','Ŧ':'Glow Precision Fluor','Ť':'Color Punch','Ź':'Real Colors','Ǫ':'Dual Exo','ǫ':'Artist Dense Acrylic','Ā':'WizKids Premium Paints','ā':'WizKids Metallics','Ă':'WizKids Inks','ă':'WizKids Washes','Ą':'The Shifters',b:'Colour: Base',s:'Colour: Shade',l:'Colour: Layer',c:'Colour: Contrast',t:'Colour: Technical',a:'Colour: Air',d:'Colour: Dry',p:'Tone Pro','Ɏ':'Colour: Spray',M:'Standard / Signature / AMP',W:'Washes',F:'Fluorescents',T:'Transparents',X:'Metallics','1':'1-Step',E:'Expert Acrylics',P:'Primers',G:'Weathering pigments',B:'Basing textures (list only)',K:'AK Quick Gen',e:'3rd Gen Standard',g:'3rd Gen Intense',j:'3rd Gen Pastel',m:'3rd Gen Metallic',n:'3rd Gen Ink',o:'3rd Gen AFV Series',v:'3rd Gen Figure Series',y:'3rd Gen Air Series',V:'Game Color',u:'Game Color Metallic',i:'Game Color Ink',f:'Game Color Special FX / Fluo',x:'Xpress Color',w:'Game Color Wash',L:'True Metallic Metal',Y:'Model Air',Z:'Model Color',H:'Triads: highlights',N:'Triads: midtones',O:'Triads: shadows',J:'Brights',q:'Metallics',z:'Washes',r:'Glazes',D:'Metallic',I:'TurboShift',Q:'ZeniShift','Ǩ':'Overdrive Metallics','ǩ':'Overdrive TurboShifts',U:'XF Flat Acrylic',h:'X Gloss Acrylic','2':'AS Spray (aircraft)','3':'PS Spray (polycarbonate)','4':'TS Spray','7':'Scalecolor','8':'Fantasy & Games','9':'Instant Colors','0':'Scalecolor Artist','%':"Metal n' Alchemy",'Ƕ':'War Front','Ƿ':'Acrylic Colors','Ǹ':'Rail Center','*':'Inktensity','@':'FX Fluor','Ş':'Prism Effect','Ď':'Drop & Paint','Ŀ':'Layer','Ł':'Antithesis','Ń':'Onecoat','Ņ':'Glazes','Ő':'Transparents','Œ':'Inkredible Inks','Ň':'Metallics','Ō':'Fluorescents','Ŏ':'Gems','Ŕ':"Nostalgia '88",'Ś':"Nostalgia '94",'Ű':'Rackham','Ż':'Pearlescents','Ž':'Shade','Ɛ':'Acrylic Paints','Ƒ':'Model Paint','ƒ':'Model Paint Wash','Ɠ':'Model Paint Metallic','Ɣ':'Special Color','ɐ':'Model Paint: newer sets','ɑ':'Model Paint Wash & Shade','ɒ':'Model Paint Fluorescent','ɓ':'Model Paint Metallic: newer sets','ɔ':'Special Color: newer sets','ɖ':'Fast Contrast','ƕ':'Airbrush Paint','ɘ':'Basic Acrylic Paint','ə':'Face & Skin Tones','ɚ':'Metallic Model Paint','ɛ':'Contrast Paint','ɜ':'NMM Master Series','ɝ':'Game Color','ɞ':'Game Color Metallic','Ɩ':'Airbrush Fluorescent','Ɨ':'Airbrush Metallic','Ƙ':'Matte','ƙ':'Multi-Surface','ƚ':'Multi-Surface Metallic','ƛ':'Metallic','Ɯ':'Color Shift','Ɲ':'Perle','ƞ':'Treasure Gold','Ɵ':'Neon','Ơ':'Glossy','ơ':'Flat','Ĕ':'Drop & Paint Metallics','5':'Acrylic Colors','6':'Opaque Colors','!':'Fluor Paints','+':'Metallic & Colorshift','~':'Washes & Intensity Inks','^':'Dipping Inks','=':'Acrylic Inks','_':'ATOM','?':'Mr. Color',':':'Aqueous Hobby Color',';':'Acrysion','Ǭ':'Mr. Color GX & Specials','ǭ':'Super & Ultra Metallic','Ǯ':'Mr. Crystal Color','ǯ':'Lascivus','Ǳ':'Color Modulation','ǲ':'Gundam Color','ǳ':'Aqueous Gundam Color','Ǵ':'Acrysion Base & Brush','ǵ':'Aqueous Specials','{':'Master Series Paints','}':'MSP Metallics','[':'MSP Clears & Inks','Ŷ':'Bones','Ÿ':'Pathfinder','ȗ':'MSP HD','Å':'Formula P3','Ø':'P3 Metallics','Æ':'P3 Inks & Washes','Ç':'Pure Pigments','Ð':'Signature Series','Ý':'Velvet Inks','ǹ':'Velvet Light Blender','Ǻ':'Gundam Assemble Color','Ǽ':'Acrylic Weathering Gouache','ǽ':'The Inks','Ǿ':'Acrylic Washes','ǿ':'ABT 502 Oils','ǻ':'Gundam Assemble Shade','Ë':'Heavy Body Acrylics','Ê':'High Flow','Ñ':'N-Paint Basic','Ö':'N-Paint Metal','Ô':'N-Paint Ink','Õ':'Fantasy-Pro','ž':'Squidmar Color','ſ':'Squidmar Metallic','ƀ':'Squidmar Fluorescent','Ɓ':'Squidmar Ink','Ƃ':'Mecha Color','Ƅ':'Mecha Fluorescent','ƃ':'Mecha Metallic','ƅ':'Mecha Weathering Wash','Ɔ':'Mecha Weathering Effects','Ƈ':'Game Air','ƈ':'Metal Color','Ɖ':'Liquid Metal','Ɗ':'Wash FX','Ƌ':'Hobby Paint Spray','ƌ':'Premium Color','ƍ':'Premium Fluorescent','Ǝ':'Premium Metallic','Ə':'Premium Candy','Ü':'Bear Cavalry Paints','Ï':'IONIC Smart Colors','Ȕ':'IONIC Real Heavy Metal Base','ȕ':'IONIC Real Heavy Metal Wash','Ȗ':'IONIC Real Heavy Metal Highlight','Ò':'Acrylic Colors for Figures','Ó':'Oilbrusher','Ú':'Dio Drybrush','Û':'Shaders'};
const BRANDS=[['Army Painter',['A','C','R','S','Ħ','Ŵ','Ǥ']],['Citadel / Warhammer',['b','s','l','c','t','a','d','p','Ɏ']],['Pro Acryl',['M','W','F','T','X','1','E','P','G','B']],['Vallejo',['V','u','i','f','x','w','Y','Z','L','Õ','ž','ſ','ƀ','Ɓ','Ƃ','Ƅ','ƃ','ƅ','Ɔ','Ƈ','ƈ','Ɖ','Ɗ','Ƌ','ƌ','ƍ','Ǝ','Ə','Ā','ā','Ă','ă','Ą','ȑ','Ȥ']],['AK Interactive',['K','e','g','j','m','n','o','v','y','Ŧ','Ť','Ź','Ǫ','ǫ','Ǽ','ǽ','Ǿ','ǿ','Ȓ','ȷ','ȸ','ɏ']],['Two Thin Coats',['H','N','O','J','q','z','r','Ș','ș','Ț']],['Turbo Dork',['D','I','Q','Ǩ','ǩ']],['Tamiya',['U','h','2','3','4','ȟ','Ƞ','ȡ']],['Scale75',['7','8','9','0','Ƕ','%','*','@','Ş','Ď','Ĕ']],['Green Stuff World',['5','6','!','+','~','^','=','Ȣ','ȣ','Ʌ','Ɇ','ɇ','Ɉ','ɉ','Ɋ','ɋ','Ɍ','ɍ']],['AMMO by Mig',['_','Ƿ','Ǹ','Ï','Ȕ','ȕ','Ȗ','Ò','Ó','Ú','ȶ','Û','ȓ','ȵ']],['Mr. Hobby',['?',':',';','Ǭ','ǭ','Ǯ','ǯ','Ǳ','ǲ','ǳ','Ǵ','ǵ','Ǻ','ǻ']],['Reaper',['{','}','[','Ŷ','Ÿ','ȗ']],['Formula P3',['Å','Ø','Æ']],['Kimera Kolors',['Ç','Ð','Ý','ǹ']],['Golden',['Ë','Ê']],['Nocturna Models',['Ñ','Ö','Ô']],['Bear Cavalry',['Ü']],['Warcolours',['Ŀ','Ł','Ń','Ņ','Ő','Œ','Ň','Ō','Ŏ','Ŕ','Ś','Ű','Ż','Ž']],['Gilded Goblin',['Ɛ']],['NicPro',['Ƒ','ƒ','Ɠ','Ɣ','ɐ','ɑ','ɒ','ɓ','ɔ','ɖ']],['Meeden',['ƕ','Ɩ','Ɨ']],['Golden Maple',['ɘ','ə','ɚ','ɛ','ɜ','ɝ','ɞ']],['FolkArt',['Ƙ','ƙ','ƚ','ƛ','Ɯ','Ɲ','ƞ','Ɵ','Ơ','ơ']],['Mission Models',['Ȁ','ȁ','Ȃ','ȃ','Ȅ','ȅ','Ȇ']],['Liquitex',['Ȉ','ȉ','Ȋ','ȋ','Ȍ','ȍ','Ȏ','ȏ','Ȑ']],['Wargames Foundry',['ȝ','Ȟ']],['Humbrol',['Ȧ','ȧ','Ȩ','ȩ']],['Revell',['Ȫ','ȫ','Ȭ','ȭ','Ȯ','ȯ']],['Hataka',['Ȱ','ȱ']],['Lifecolor',['Ȳ','ȳ','ȴ']],['Darkstar',['ȹ','Ⱥ','Ȼ']],['Coat d’Arms',['ȼ','Ƚ','Ⱦ','ȿ','ɀ']],['Ultracryl',['Ɂ','ɂ','Ƀ']],['Mini Colour',['Ʉ']]];
// Amazon Associates: "Buy on Amazon" links are tagged Amazon searches for a paint or set (no prices shown).
// No tag = no links or notice anywhere. worker/seo.js reads this line too, so keep it as one quoted string.
// The store apps (html.native, set in index.html) never show them: Amazon needs a separate approval for apps.
const AMZ_TAG='paintersdesk-20';
document.documentElement.classList.toggle('amzon',!!AMZ_TAG);
// Search words: brand + range + name, plus the code where shops list it (Vallejo 70.950, AK11001, XF-1...).
const AMZ_CODE=/^(?:\d{2}\.\d{3}|AK\d{3,}|RC\d{3,}|A\.MIG-\d+|ATOM-\d+|XF?-\d+|\d{5})$/;
const amzURL=q=>AMZ_TAG?'https://www.amazon.com/s?k='+encodeURIComponent(q.replace(/\s+/g,' ').trim())+'&tag='+encodeURIComponent(AMZ_TAG):'';
const amzPaint=p=>!p||p.mix||p.cus||p.g==='B'||!(p.g in BR_OF)?'':amzURL([BRANDS[BR_OF[p.g]][0].split(' / ')[0],GL[p.g]||'',p.n,AMZ_CODE.test(p.c||'')?p.c:''].join(' '));
const amzSet=s=>amzURL([s.b.split(' / ')[0],s.n,s.c||''].join(' '));
const amzA=(u,t='🛒 Buy on Amazon',c='')=>u?`<a class="amz${c?' '+c:''}" href="${u}" target="_blank" rel="sponsored nofollow noopener" aria-label="Buy on Amazon (paid link)" title="Paid link: we may earn from qualifying purchases">${t}</a>`:'';
window.pdAmz={paint:amzPaint,set:amzSet,a:amzA};

const BR_OF={};BRANDS.forEach(([bn,gs],bi)=>gs.forEach(g=>BR_OF[g]=bi));
// Paint tree sections (wheel and My paints). A brand whose metallics or pearls are spread over mixed ranges gets one Metallics and one
// Pearls section at the end, with a sub-heading per original range; pure metallic ranges of that brand fold in. Paints keep their range (p.g),
// so collections, saved wheels and recipes are untouched. SETS: section or sub-heading id -> {l: label, w: sub-heading name in prompts, ps: paint indices}.
const BYG={};P.forEach(p=>(BYG[p.g]=BYG[p.g]||[]).push(p));
const SETS={},TREE=BRANDS.map(([bn,gs],bi)=>{const of=g=>BYG[g]||[],kd=p=>{const t=paintType(p);return t==='met'||t==='pearl'?t:''};
 const pure=(g,t)=>of(g).every(p=>kd(p)===t),pull={};['met','pearl'].forEach(t=>pull[t]=gs.some(g=>!pure(g,t)&&of(g).some(p=>kd(p)===t)));
 const out=[],X={met:{id:'met'+bi,l:'Metallics',subs:[]},pearl:{id:'pearl'+bi,l:'Pearls',subs:[]}};
 gs.forEach(g=>{const keep=[];of(g).forEach(p=>{const t=kd(p);if(t&&pull[t]){const ss=X[t].subs;let u=ss.find(u=>u.g===g);if(!u)ss.push(u={id:X[t].id+'.'+g,g,l:GL[g],w:GL[g]+' '+X[t].l.toLowerCase(),ps:[]});u.ps.push(p.i)}else keep.push(p.i)});
  if(keep.length)out.push({id:g,l:GL[g],ps:keep})});
 ['met','pearl'].forEach(t=>{const x=X[t];if(!x.subs.length)return;x.ps=x.subs.flatMap(u=>u.ps);out.push(x);x.subs.forEach(u=>SETS[u.id]=u)});
 out.forEach(x=>SETS[x.id]=x);return[bn,out]});
const treeRow=i=>{const p=P[i],e=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));return`<label class="pi" data-i="${i}"><input type="checkbox" data-i="${i}"><i style="background:${p.h}"></i><span>${e(p.n)}${p.c?' <em>'+e(p.c)+'</em>':''}</span></label>`};
// ca: attribute for the per-section count spans; ba: attribute (value = brand index) for the brand total; op(bi): open that brand.
const treeHTML=(ca,ba,op,only)=>TREE.map(([bn,ss],bi)=>only!=null&&bi!==only?'':`<details class="br"${op&&op(bi)?' open':''}><summary><b>${bn}</b> <span class="n" ${ba}="${bi}"></span></summary>`+ss.map(s=>`<details class="rg" data-g="${s.id}"><summary><input type="checkbox" data-r="${s.id}"> ${s.l} <span class="n" ${ca}="${s.id}"></span></summary><div class="pl">`+(s.subs?s.subs.map(u=>`<div class="sub"><label class="sh"><input type="checkbox" data-r="${u.id}"> ${u.l} <span class="n" ${ca}="${u.id}"></span></label>`+u.ps.map(treeRow).join('')+'</div>').join(''):s.ps.map(treeRow).join(''))+'</div></details>').join('')+'</details>').join('');
const hexLab=h=>rgbLab(parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16));
function rgbLab(r,g,b){const f=v=>{v/=255;return v>.04045?Math.pow((v+.055)/1.055,2.4):v/12.92};
r=f(r);g=f(g);b=f(b);
let x=(.4124*r+.3576*g+.1805*b)/.95047,y=.2126*r+.7152*g+.0722*b,z=(.0193*r+.1192*g+.9505*b)/1.08883;const t=v=>v>.008856?Math.cbrt(v):7.787*v+16/116;
return[116*t(y)-16,500*(t(x)-t(y)),200*(t(y)-t(z))]}
P.forEach(p=>p.lab=hexLab(p.h));
// Colour difference between two paints: CIEDE2000 (ΔE2000). It tracks how different two colours look far better than the plain
// Lab distance (CIE76), which overstates gaps between saturated blues, greens and yellows. de00 takes two Lab arrays. Mirrored in worker/seo.js.
const de00=(l1,l2)=>{const[L1,a1,b1]=l1,[L2,a2,b2]=l2,R=Math.PI/180,C7=c=>{const c7=c**7;return Math.sqrt(c7/(c7+6103515625))};
const Cb=(Math.hypot(a1,b1)+Math.hypot(a2,b2))/2,G=.5*(1-C7(Cb)),A1=(1+G)*a1,A2=(1+G)*a2,c1=Math.hypot(A1,b1),c2=Math.hypot(A2,b2);
const h1=c1?(Math.atan2(b1,A1)/R+360)%360:0,h2=c2?(Math.atan2(b2,A2)/R+360)%360:0;let dh=h2-h1;if(dh>180)dh-=360;else if(dh<-180)dh+=360;if(!c1||!c2)dh=0;
const dL=L2-L1,dC=c2-c1,dH=2*Math.sqrt(c1*c2)*Math.sin(dh*R/2),Lb=(L1+L2)/2,cb=(c1+c2)/2;
const hb=!c1||!c2?h1+h2:Math.abs(h1-h2)<=180?(h1+h2)/2:h1+h2<360?(h1+h2+360)/2:(h1+h2-360)/2;
const T=1-.17*Math.cos((hb-30)*R)+.24*Math.cos(2*hb*R)+.32*Math.cos((3*hb+6)*R)-.2*Math.cos((4*hb-63)*R);
const SL=1+.015*(Lb-50)**2/Math.sqrt(20+(Lb-50)**2),SC=1+.045*cb,SH=1+.015*cb*T,RT=-2*C7(cb)*Math.sin(60*Math.exp(-(((hb-275)/25)**2))*R);
return Math.sqrt((dL/SL)**2+(dC/SC)**2+(dH/SH)**2+RT*(dC/SC)*(dH/SH))};
const dE=(a,b)=>de00(a.lab,b.lab);
// Match closeness scale (ΔE between two swatch estimates), shared by every tag on the site; worker/seo.js closeness() uses the same cut-offs.
const MQS=[[1.5,'perfect','Perfect'],[4,'vclose','Very close'],[7,'close','Close'],[11,'fair','Fair'],[15,'loose','Loose'],[22,'vloose','Very loose'],[1/0,'poor','Poor']],
 mq=d=>{const r=MQS.find(x=>d<x[0]);return[r[1],r[2]]},MQ_TXT='ΔE2000: Perfect = under 1.5, Very close under 4, Close under 7, Fair under 11, Loose under 15, Very loose under 22, Poor 22 or more';
const MSRC={w:'Army Painter Historical to Fanatic chart',L:'Army Painter Warpaints Fanatic conversion chart',G:'Army Painter Gamemaster to Fanatic chart'};
// Metallic and pearl paints only match each other, and other paints only match other paints: a gold is never a yellow's match.
// The other finish is listed apart (Metallic matches / Non-metallic colours), one nearest per brand.
const isMetT=p=>{const t=paintType(p);return t==='met'||t==='pearl'};
// Matches in other ranges (ΔE2000), by swatch colour only. Short list (default): per brand, the nearest paint of the same type within ΔE 9,
// same hue first for a tinted paint. MATCH_ALL (Show all button) brings back the 3 nearest per brand, no limit. Same split by finish
// either way (xnear = the metallic vs non-metallic section).
let MATCH_ALL=false;const M_NEAR=9,tyG=t=>t==='ink'?'wash':t;
// Varnishes, mediums and thinners only match each other (mirrored in worker/seo.js clearOf).
const CLEAR=/\b(varnish|thinner|retarder|flow improver|(matt|matte|gloss|satin|glaze|glazing|airbrush|lahmian|contrast|wash|blending|texture|pouring|speedpaint|metallic|shading|chipping) medium)\b/i,clearOf=q=>CLEAR.test(q.n);
// Hue check (mirrored in worker/seo.js hueOff): a paint with a clear tint (Lab chroma 8+, the wheel's own rule) gets a same-hue paint
// (within 30°, not a grey) as its ≈ nearest when one is close enough; otherwise the nearest is still shown, tagged 'different hue'.
const chrOf=p=>Math.hypot(p.lab[1],p.lab[2]),hueAt=p=>(Math.atan2(p.lab[2],p.lab[1])*180/Math.PI+360)%360,
 hueOff=(p,q)=>{if(chrOf(p)<8)return false;if(chrOf(q)<4)return true;const d=Math.abs(hueAt(p)-hueAt(q));return Math.min(d,360-d)>30},
 hueFirst=(p,a)=>a.find(m=>!hueOff(p,m.p))||a[0];
function matchData(p,all=MATCH_ALL){const mt=isMetT(p),ty=tyG(paintType(p)),mine=q=>!ONLY_MINE||own(q),out=[];
BRANDS.forEach(([bn],bi)=>{if(BR_OF[p.g]===bi)return;
const pool=P.filter(q=>BR_OF[q.g]===bi&&q.g!=='B'&&mine(q)&&clearOf(q)===clearOf(p)).map(q=>({p:q,d:dE(p,q)})).sort((a,b)=>a.d-b.d);
let near,xnear;if(all){near=pool.filter(m=>isMetT(m.p)===mt).slice(0,3);xnear=pool.filter(m=>isMetT(m.p)!==mt).slice(0,1)}
else{const pick=a=>{const m=hueFirst(p,a.filter(m=>m.d<=M_NEAR));return m?[m]:[]};
 near=pick(pool.filter(m=>isMetT(m.p)===mt&&(mt||tyG(paintType(m.p))===ty)));xnear=pick(pool.filter(m=>isMetT(m.p)!==mt))}
out.push({bn,near,xnear})});return out}
const mCount=md=>md.reduce((a,o)=>a+o.near.length+o.xnear.length,0);
// Links from a selected paint to its own paint page (the Worker's /paints/find looks up the page by paint key) and to a conversion chart for its brand.
const CONV_G={'Citadel / Warhammer':['guides','Conversion charts'],'Army Painter':['guides/army-painter-to-citadel','Army Painter to Citadel chart'],'Vallejo':['guides/vallejo-to-citadel','Vallejo to Citadel chart'],
 'Pro Acryl':['guides/pro-acryl-to-citadel','Pro Acryl to Citadel chart'],'AK Interactive':['guides/citadel-to-ak-interactive','Citadel to AK chart'],'Scale75':['guides/citadel-to-scale75','Citadel to Scale75 chart']};
// Brands without a two-brand chart link to the all-brands chart, opened on their own brand (slug as worker/seo.js makes it).
const brSlug=n=>n==='Citadel / Warhammer'?'citadel':n.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
function guideLinks(p){if(p.g==='B'||p.mix)return'';const bn=BRANDS[BR_OF[p.g]][0],cv=CONV_G[bn]||['guides/conversion-chart?from='+brSlug(bn),'Conversion chart for '+bn.replace(' / Warhammer','')],o=window.pdOwnBtn?pdOwnBtn(p):'',w=window.pdWantBtn?pdWantBtn(p):'';
 return`<p class="s glinks">${o?o+'<br>':''}${w?w+' · ':''}${amzPaint(p)?amzA(amzPaint(p))+'<span class="amz"> · </span>':''}<a href="paints/find?k=${encodeURIComponent(p.g+'|'+p.c+'|'+p.n)}">Paint page for ${p.n.replace(/[&<>"]/g,'')} →</a>${window.pdCompare?` · <a href="#" onclick="pdCompare(P[${p.i}]);return false">⇄ Compare with another paint →</a>`:''}${cv?` · <a href="${cv[0]}">${cv[1]} →</a>`:''}</p>`}
// Warpaints Fanatic Flexible Triads: Army Painter's 27 six-paint colour families, each dark to light (sold as WP3217P-WP3243P).
// data.js lists the first 162 Fanatic paints (group A) in triad order, six at a time, so a paint's triad is its place in group A.
// Old Warpaints, Historical and Gamemaster names follow their chart link (MT L / w / G) to the Fanatic paint inside the bottle.
const FT_N=['Black & Greys','Warm Greys & White','Desaturated Blue-Greys','Strong Pale Blues','Vivid Blues','Deep Green-Blues','Turquoises','Teals','Deep Greens','Vibrant Greens','Desaturated Cool Greens','Olive Greens','Browns','Ochres & Tans','Light Neutrals','Yellows','Oranges','Warm Reds','Ruddy Browns','Cool Reds','Pinks','Purples','Magentas','Desaturated Violets','Rose Skin Tones','Warm Skin Tones','Deep Skin Tones'];
let FT_A;
function triadOf(p){let f=p;if(p.g!=='A'){const t=(MT[p.i]||[]).find(m=>/^[LwG]$/.test(m[1])&&P[m[0]].g==='A');if(!t)return null;f=P[t[0]]}
 FT_A=FT_A||P.filter(q=>q.g==='A');const k=FT_A.indexOf(f);if(k<0||k>=FT_N.length*6)return null;const b=k-k%6;return{n:FT_N[b/6],s:k%6+1,f,ps:FT_A.slice(b,b+6)}}
// Army Painter's three ways to use a triad (their Teals triad guide): the dark three, the light three, or steps 1, 3 and 6 for high contrast.
function triadRamps(){return[['Dark triad',[0,1,2]],['Light triad',[3,4,5]],['High contrast',[0,2,5]]]}
function triadHTML(p){const t=triadOf(p);if(!t)return'';const esc=x=>x.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
 const ch=q=>`<span class="chip${q===t.f?' cur':''}" data-mi="${q.i}" title="Step ${t.ps.indexOf(q)+1} of 6"><i style="background:${q.h}"></i>${esc(q.n)}</span>`;
 return`<div class="mt ftri"><h2>Flexible Triad: ${esc(t.n)}</h2><p class="s">Army Painter sorts Warpaints Fanatic into 27 Flexible Triads of six paints, dark to light. ${t.f===p?`${esc(p.n)} is step ${t.s} of 6.`:`Army Painter names Warpaints Fanatic ${esc(t.f.n)} as the Fanatic version of ${esc(p.n)}. It is step ${t.s} of 6.`} Army Painter's guide uses three of them at a time: the dark three, the light three, or steps 1, 3 and 6 for high contrast. Tap a paint to add it to the wheel.</p><div class="chips">${t.ps.map(ch).join('')}</div>`+
 triadRamps(t).map(([l,ix])=>`<div class="br2"><div class="bl">${l}</div><div class="chips">${ix.map(j=>ch(t.ps[j])).join('')}<button type="button" data-ftr="${ix.join(',')}">Add these 3</button></div></div>`).join('')+'</div>'}
// ⇄ next to a match: opens the Compare pop-up (account.js pdCompare) with the two paints side by side. Inside another pop-up it closes that one first.
const cmpOK=p=>p&&!p.mix&&p.g!=='B',cmpBtn=(a,b)=>!cmpOK(a)||!cmpOK(b)?'':`<button type="button" class="cmpx" data-cmp="${a.i},${b.i}" title="Compare side by side" aria-label="Compare ${a.n.replace(/[&<>"]/g,'')} with ${b.n.replace(/[&<>"]/g,'')}">⇄</button>`,
 cmpPair=(chip,a,b)=>{const x=cmpBtn(a,b);return x?`<span class="mpair">${chip}${x}</span>`:chip};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-cmp]');if(!b||!window.pdCompare)return;e.preventDefault();e.stopPropagation();
 const [a,c]=b.dataset.cmp.split(',').map(Number),d=b.closest('dialog');if(d&&d.id!=='cmpDlg')d.close();pdCompare(P[a],P[c])});
function matchHTML(p){return guideLinks(p)+mixHTML(p)+triadHTML(p)+mtHTML(p)}
function mtHTML(p){const md=matchData(p);let h='<div class="mt"><h2>Matches in other ranges</h2><p class="s">≈ = closest swatch colour, with its ΔE (colour difference: '+MQ_TXT+'). For a tinted paint the ≈ pick keeps its hue where it can; one marked <i>different hue</i> is only closest in lightness and strength. Swatches are estimates, so even a Perfect match is worth checking in person. Tap a chip to add it to the wheel, or ⇄ to compare the two paints side by side.</p>'+(MATCH_ALL?'<p class="s">Showing every match, including loose ones.</p>':'<p class="s">Showing the best match from each range: the nearest paint of the same type within ΔE '+M_NEAR+'.</p>');
const c=(m,k)=>cmpPair(`<span class="chip" data-mi="${m.p.i}" title="${k?MSRC[m.s]+' · ':''}${GL[m.p.g]} · ΔE ${m.d.toFixed(1)} · ${mq(m.d)[1]} match${hueOff(p,m.p)?' · different hue: the nearest by lightness and strength, not by tint':''}"><i style="background:${m.p.h}"></i>${k?'':'≈ '}${star(m.p)}${m.p.n} <em>${GL[m.p.g]} · ΔE ${m.d.toFixed(0)}${hueOff(p,m.p)?' · different hue':''}</em></span>`,p,m.p);
const rows=a=>md.map(o=>!o[a].length?'':`<div class="br2"><div class="bl">${o.bn}</div><div class="chips">${o[a].map(m=>c(m,0)).join('')}</div></div>`).join('');
// Warpaints Historical paints that the Historical to Fanatic chart says are the same paint under another name (MT source 'w').
const same=(MT[p.i]||[]).filter(([j,s])=>s==='w').map(([j,s])=>({p:P[j],s,d:dE(p,P[j])}));if(same.length)h+=`<div class="br2"><div class="bl">Same paint as</div><div class="chips">${same.map(m=>c(m,1)).join('')}</div></div>`;
// Old Warpaints names and the Warpaints Fanatic paint that replaced them, from Army Painter's Fanatic conversion chart (MT source 'L').
const leg=(MT[p.i]||[]).filter(([j,s])=>s==='L').map(([j,s])=>({p:P[j],s,d:dE(p,P[j])}));if(leg.length)h+=`<div class="br2"><div class="bl">${p.g==='Ŵ'?'Replaced by':'Old Warpaints name'}</div><div class="chips">${leg.map(m=>c(m,1)).join('')}</div></div>`;
const mt=isMetT(p),x=rows('xnear');h+=(mt?'<p class="s"><b>Metallic matches</b> (metallic and pearl paints only)</p>':'')+rows('near');
if(x)h+=`<details class="mxd"${MATCH_ALL?' open':''}><summary><h3 class="mx">${mt?'Non-metallic colours':'Metallic matches'}</h3></summary><p class="s">${mt?'The nearest non-metallic paint in each brand, for non-metallic metal (NMM) or a matt alternative. A different finish, so not a straight swap.':'The nearest metallic paint in each brand. A different finish, so not a straight swap.'}</p>`+x+'</details>';
if(!mCount(md))h+=ONLY_MINE?'<p class="s">None of your paints from other ranges match this one closely.</p>':'<p class="s">No close matches in other ranges.</p>';const full=MATCH_ALL?0:mCount(matchData(p,true));return h+'<button type="button" id="mAddAll">Add all matches shown</button>'+(MATCH_ALL?'<button type="button" id="mMore">Show best matches only</button>':full>mCount(md)?`<button type="button" id="mMore">Show all ${full} matches</button>`:'')+'</div>'}
// Mix it from your paints: when the selected paint isn't in the painter's collection, look for 2- and 3-paint mixes of opaque paints
// they own that come close. Mixing is pigment-style (one-constant Kubelka-Munk per RGB channel, so blue + yellow heads toward green,
// not grey) on the swatch estimates, so every mix is a starting point. Metallics, pearls, washes, inks, contrast, glazes, fluo and
// technical paints are left out of the pool (nmmOK), and only opaque target paints get suggestions.
const KSv=h=>[1,3,5].map(o=>{let v=parseInt(h.slice(o,o+2),16)/255;v=v>.04045?((v+.055)/1.055)**2.4:v/12.92;v=Math.min(.998,Math.max(.002,v));return(1-v)**2/(2*v)});
const ksLab=ks=>rgbLab(...ks.map(k=>{let v=1+k-Math.sqrt(k*k+2*k);v=v>.0031308?1.055*v**(1/2.4)-.055:12.92*v;return Math.max(0,Math.min(1,v))*255}));
const gcd=(a,b)=>b?gcd(b,a%b):a,MX2=[],MX3=[];
for(let a=1;a<=5;a++)for(let b=1;b<=5;b++)if(a+b<=6&&gcd(a,b)===1)MX2.push([a,b]);
for(let a=1;a<=4;a++)for(let b=1;b<=4;b++)for(let c=1;c<=4;c++)if(a+b+c<=7&&gcd(gcd(a,b),c)===1)MX3.push([a,b,c]);
const mixRate=d=>mq(d)[1];
let MIXC=null;
// The k-th smallest value of a (k from 0), reordering a. Picks the pair cut-off in linear time instead of sorting every pair.
function kth(a,k){let l=0,r=a.length-1;while(l<r){const x=a[(l+r)>>1];let i=l,j=r;
 while(i<=j){while(a[i]<x)i++;while(a[j]>x)j--;if(i<=j){const t=a[i];a[i]=a[j];a[j]=t;i++;j--}}
 if(k<=j)r=j;else if(k>=i)l=i;else break}return a[k]}
// Puts the indexes of the 6 lowest scores in r into o[0..5], lowest first (ties by index), without sorting them all.
function low6(r,o){let n=0;for(let z=0;z<r.length;z++){const x=r[z];if(n===6&&x>=r[o[5]])continue;let p=n<6?n++:5;while(p>0&&r[o[p-1]]>x){o[p]=o[p-1];p--}o[p]=z}}
function mixFor(p){if(MIXC&&MIXC.p===p&&MIXC.o===OWN)return MIXC.r;
const t=p.lab,pool=P.filter(q=>own(q)&&!q.mix&&q!==p&&q.g!=='B'&&nmmOK(q));pool.forEach(q=>{if(!q.ks)q.ks=KSv(q.h)});
const T=KSv(p.h),W=T.map(k=>1/(k+.08)**2),dl=l=>de00(l,t),n=pool.length;
const near=pool.map(q=>({q,d:dE(p,q)})).sort((a,b)=>a.d-b.d),one=near[0]||null;
// Quick pass: for every pair, the best straight-line fit in K/S space (where pigment mixing is linear), weighted toward the target.
// Scores go in a typed array and only the best 400 pairs are sorted: with a few hundred paints owned there are tens of thousands of
// pairs, and building and sorting one object per pair was most of the time the Paints tab took to settle on phones.
const np=n*(n-1)/2,R=new Float64Array(np);let z=0;
const KS=new Float64Array(n*3);pool.forEach((q,i)=>{KS[i*3]=q.ks[0];KS[i*3+1]=q.ks[1];KS[i*3+2]=q.ks[2]});
const[W0,W1,W2]=W,[T0,T1,T2]=T;
for(let i=0;i<n;i++){const a0=KS[i*3],a1=KS[i*3+1],a2=KS[i*3+2],d0=T0-a0,d1=T1-a1,d2=T2-a2;for(let j=i+1;j<n;j++){
 const u0=KS[j*3]-a0,u1=KS[j*3+1]-a1,u2=KS[j*3+2]-a2,num=W0*u0*d0+W1*u1*d1+W2*u2*d2,den=W0*u0*u0+W1*u1*u1+W2*u2*u2,f=den?Math.min(.9,Math.max(.1,num/den)):.5;
 const e0=f*u0-d0,e1=f*u1-d1,e2=f*u2-d2;R[z++]=W0*e0*e0+W1*e1*e1+W2*e2*e2}}
const lim4=np>400?kth(R.slice(),399):Infinity,cand=[];z=0;
for(let i=0;i<n;i++)for(let j=i+1;j<n;j++,z++)if(R[z]<=lim4)cand.push([R[z],i,j]);
cand.sort((a,b)=>a[0]-b[0]);
const two=cand.slice(0,400).map(([,i,j])=>{const A=pool[i].ks,B=pool[j].ks;let best=null;
 for(const[a,b]of MX2){const d=dl(ksLab([0,1,2].map(k=>(a*A[k]+b*B[k])/(a+b))));if(!best||d<best.d)best={m:[[pool[i],a],[pool[j],b]],d}}return best}).sort((a,b)=>a.d-b.d);
// Three paints: the paints that turn up in the best pairs plus the nearest singles, every trio of them, small whole-number parts.
const top=[...new Set([...two.slice(0,30).flatMap(x=>x.m.map(y=>y[0])),...near.slice(0,8).map(x=>x.q)])].slice(0,22),three=[];
// Each trio first scores its part splits with the same cheap K/S-space fit as the pairs, and only its 6 best splits get the full
// colour check (about a tenth of the work, which made a big collection slow on phones).
const r3=new Float64Array(MX3.length),o3=MX3.map((w,z)=>z);
for(let i=0;i<top.length;i++)for(let j=i+1;j<top.length;j++)for(let k=j+1;k<top.length;k++){const q=[top[i],top[j],top[k]],a=q[0].ks,b=q[1].ks,c=q[2].ks;let best=null;
 for(let z=0;z<MX3.length;z++){const w=MX3[z],s=w[0]+w[1]+w[2];let r=0;for(let h=0;h<3;h++){const e=(w[0]*a[h]+w[1]*b[h]+w[2]*c[h])/s-T[h];r+=W[h]*e*e}r3[z]=r}
 low6(r3,o3);
 for(let u=0;u<6;u++){const w=MX3[o3[u]],s=w[0]+w[1]+w[2],d=dl(ksLab([0,1,2].map(h=>(w[0]*a[h]+w[1]*b[h]+w[2]*c[h])/s)));if(!best||d<best.d)best={m:q.map((x,z)=>[x,w[z]]),d}}three.push(best)}
three.sort((a,b)=>a.d-b.d);
// Keep mixes that beat the closest paint they already own, no pair twice, the larger share first. A 3-paint mix has to earn its place.
const out=[],seen=new Set(),lim=one?one.d-.8:99;
for(const x of two){if(out.length>=3)break;const key=x.m.map(y=>y[0].n.trim().toLowerCase()).sort().join('|');if(x.d>=lim||x.d>18||seen.has(key))continue;seen.add(key);out.push(x)}
const b3=three[0];if(b3&&b3.d<lim&&b3.d<18&&(!out.length||b3.d<out[0].d-1.2))out.push(b3);
out.forEach(x=>x.m.sort((a,b)=>b[1]-a[1]));out.sort((a,b)=>a.d-b.d);
const r={n,one,mixes:out};MIXC={p,o:OWN,r};return r}
function kmHex(m){const s=m.reduce((a,x)=>a+x[1],0);return labHex(ksLab([0,1,2].map(c=>m.reduce((a,x)=>a+x[1]*x[0].ks[c],0)/s)))}
function mixHTML(p){const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
if(p.cus){const x=p.cus;return`<div class="mixs"><h2>Your custom paint</h2><div class="mxr"><span class="mxsw">${x.photo?`<img class="cuph" src="/api/images/${esc(x.photo)}" alt="">`:''}<i style="background:${p.h}"></i></span><div class="mxt"><b>${esc(p.n)}</b><span class="s">${esc(x.brand||'No brand')} · ${esc(CUS_TL[p.pt]||'')} · ${esc(p.h)}. Only you can see it. The colour is your own estimate.</span></div>${window.pdCustomEdit?`<button type="button" class="mxsv" data-cued="${esc(x.id)}">Edit</button>`:''}</div></div>`}
if(p.mix)return`<div class="mixs"><h2>Your mix</h2><div class="mxr"><span class="mxsw"><i style="background:${p.h}"></i></span><div class="mxt"><b>${mixParts(p.mix.m,esc)}</b><span class="s">Saved in your paints. The colour is worked out from the swatch estimates, so it's approximate.</span></div><button type="button" class="mxsv" data-mxdel="${esc(p.mix.id)}">Remove mix</button></div></div>`;
if(p.g==='B'||paintType(p)!=='op')return'';
const box=b=>`<div class="mixs"><h2>Mix it from your paints</h2>${b}</div>`;
if(!OWN)return window.pdApi&&pdApi()?box('<p class="s">Missing this paint? Sign in and tick the paints you own on My paints, and this shows how to mix it from them.</p>'):'';
if(own(p))return'';const r=mixFor(p);
if(r.n<2)return box('<p class="s">Add a few opaque paints to your collection on My paints to see mixes for paints you don\'t have.</p>');
const one=r.one?`<p class="s">Closest paint you own: ${cmpPair(`<span class="chip"><i style="background:${r.one.q.h}"></i>${esc(r.one.q.n)} <em>${esc(GL[r.one.q.g])} · ΔE ${r.one.d.toFixed(0)}</em></span>`,p,r.one.q)}</p>`:'';
if(!r.mixes.length)return box(`<p class="s">${r.one&&r.one.d<4?'You don\'t own this paint, but you have one that is already very close.':'You don\'t own this paint, and no mix of your opaque paints beats the closest one you have.'}</p>`+one);
return box(`<p class="s">You don't own this paint. These mixes of opaque paints in your collection come closest (metallics, washes, inks and contrast paints are left out). Swatches are estimates and real paints mix less predictably, so mix a little, let it dry and compare first.</p>`+
r.mixes.map((x,z)=>`<div class="mxr"><span class="mxsw" title="Left: ${esc(p.n)}. Right: the mix."><i style="background:${p.h}"></i><i style="background:${kmHex(x.m)}"></i></span><div class="mxt"><b>${mixParts(x.m,esc)}</b><span class="s">ΔE ${x.d.toFixed(1)} · ${mixRate(x.d)}</span></div><span class="mxb">${window.pdMixOK&&pdMixOK()?(mixHave(x.m)?'<span class="s">In your paints ✓</span>':`<button type="button" class="mxsv" data-mxa="${z}">Add to my paints</button>`):''}${window.pdApi&&pdApi()?`<button type="button" class="mxsv" data-mxs="${z}">Save as recipe</button>`:''}</span></div>`).join('')+one)}
function wireMix(p){
document.querySelectorAll('#sel [data-mxa]').forEach(e=>e.onclick=async()=>{const x=mixFor(p).mixes[+e.dataset.mxa];if(!x)return;e.disabled=true;e.textContent='Adding…';
 try{await pdAddMix({name:p.n.trim()+' mix',parts:x.m.map(([q,k])=>({k:q.k,parts:k})),hex:kmHex(x.m)})}catch(er){e.disabled=false;e.textContent=er.message||'Could not add'}});
document.querySelectorAll('#sel [data-cued]').forEach(e=>e.onclick=()=>window.pdCustomEdit&&pdCustomEdit(e.dataset.cued));
document.querySelectorAll('#sel [data-mxdel]').forEach(e=>e.onclick=async()=>{e.disabled=true;try{await pdDelMix(e.dataset.mxdel)}catch(er){e.disabled=false;e.textContent=er.message||'Could not remove'}});
document.querySelectorAll('#sel [data-mxs]').forEach(e=>e.onclick=()=>{const x=mixFor(p).mixes[+e.dataset.mxs];if(!x)return;
 NMM_DRAFT={kind:'recipe',title:'Mix for '+p.n.trim(),summary:`A mix to stand in for ${p.n.trim()} (${GL[p.g]}) from paints I own. Worked out on the Painters Desk wheel from swatch estimates (ΔE ${x.d.toFixed(1)}), so test it first.`,
 steps:[{title:'Mix',text:'Mix the parts together well on the palette, then thin as usual.',image:'',mix:x.m.map(([q,k])=>({k:q.k,parts:k}))}]};location.hash='#/new/recipe'})}
// Saved mixes ('My mix', group µ): account.js hands over the user's mixes and they join P as extra paints at the end, always on the wheel,
// always 'owned', never in the paint tree, matches lists, suggestions or other mixes. Colour = the same pigment-style mix of the parts.
const mixParts=(m,esc)=>m.map(([q,k])=>`<span class="mxp"><i style="background:${q.h}"></i>${k} part${k>1?'s':''} ${esc(q.n)} <em>${esc(GL[q.g])}</em></span>`).join('');
const mixSig=m=>m.map(([q,k])=>q.k+'*'+k).sort().join('|'),mixHave=m=>{const g=mixSig(m);return P.some(q=>q.mix&&mixSig(q.mix.m)===g)};
const P0=P.length,KEY={};P.forEach(p=>{if(!KEY[p.k])KEY[p.k]=p});
// Custom paints ('My custom paint', group ¤): the user's own paints that aren't in the catalogue (homemade, unlisted brands), from
// account.js. Like mixes they join P at the end, always on the wheel and always 'owned', and stay out of the paint tree, matches
// lists, suggestions and mixes. p.mix is set (with no parts) so every place that leaves mixes out leaves these out too; p.cus holds
// the saved record. Their colour is the painter's own estimate and never changes a catalogue swatch.
let MIXL=[],CUSL=[];const CUS_T=['op','met','pearl','con','wash','ink','fx','tech'];
function extraPaint(x,h,o){const r=parseInt(h.slice(1,3),16)/255,gg=parseInt(h.slice(3,5),16)/255,b=parseInt(h.slice(5,7),16)/255,mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),d=mx-mn,L=(mx+mn)/2;
 let H=0;if(d){H=mx===r?((gg-b)/d)%6:mx===gg?(b-r)/d+2:(r-gg)/d+4;H=(H*60+360)%360}
 const p={h,H,W:wH(H,h),S:d?d/(1-Math.abs(2*L-1)):0,L,lum:.299*r+.587*gg+.114*b,i:P.length,lab:hexLab(h),...o};
 Object.defineProperty(p,'on',{get:()=>true,set(){},enumerable:true});P.push(p);return p}
// Both lists in one go, so loading the account lays the wheel out once; with nothing before and nothing now there is nothing to redo.
window.pdSetExtras=(mixes,cus)=>{mixes=mixes||[];cus=cus||[];if(!mixes.length&&!cus.length&&!MIXL.length&&!CUSL.length)return;MIXL=mixes;CUSL=cus;extraBuild()};
window.pdSetMixes=list=>pdSetExtras(list,CUSL);
window.pdSetCustom=list=>pdSetExtras(MIXL,list);
function extraBuild(){P.length=P0;const list=MIXL;
 (list||[]).forEach(x=>{const m=(x.parts||[]).map(y=>[KEY[y.k],y.parts]).filter(y=>y[0]);if(m.length<2)return;m.forEach(([q])=>{if(!q.ks)q.ks=KSv(q.h)});
  extraPaint(x,m.length===x.parts.length?kmHex(m):x.hex,{n:x.name,c:'My mix',g:'µ',k:'µ|'+x.id+'|'+x.name,mix:{id:x.id,m}})});
 // A custom paint keeps its key when renamed or recoloured (the key has no name), so a selection of it survives an edit.
 CUSL.forEach(x=>{if(!/^#[0-9a-f]{6}$/i.test(x.hex||''))return;const k='¤|'+x.id+'|',was=sel&&sel.k===k;
  const p=extraPaint(x,x.hex.toLowerCase(),{n:x.name,c:x.brand||'Custom paint',g:'¤',k,pt:CUS_T.includes(x.type)?x.type:'op',mix:{id:'c'+x.id,m:[]},cus:x});if(was)sel=p});
 const same=q=>q&&q.mix&&P.find(z=>z.k===q.k);if(sel&&sel.mix&&!P.includes(sel))sel=same(sel)||null;if(NB&&NB.mix&&!P.includes(NB))NB=same(NB)||null;
 const gone=q=>q&&q.mix&&!P.includes(q);if(gone(sel))sel=null;if(gone(NB))NB=null;if(BL&&(gone(BL.b)||BL.s.some(x=>gone(x.p))))BL=null;
 MIXC=null;layout();renderNeu();draw()};
// Recipes are shared, so a step that uses a saved mix is written out as the mix's own paints (parts multiplied through).
window.pdExpandMix=mix=>{const out=[];mix.forEach(it=>{const q=typeof it.k==='string'&&it.k[0]==='µ'&&P.find(z=>z.k===it.k);
 (q&&q.mix?q.mix.m.map(([z,k])=>({k:z.k,parts:k*(it.parts||1)})):[it]).forEach(y=>{const o=out.find(z=>z.k===y.k);if(o)o.parts+=y.parts;else out.push({...y})})});return out};
function addOn(list,p){list.forEach(q=>q.on=true);layout();renderNeu();boxes();showP(p);remember()}
function showP(p){if(MODE==='nmm'){NB=p;sel=CH.includes(p)?p:null;draw()}else if(CH.includes(p)){sel=p;draw()}else{sel=null;draw();neutralShow(p)}}
function wireMatch(p){wireMix(p);wireMt(p)}
function wireMt(p){const el=document.getElementById('sel');
el.querySelectorAll('.mt .chip').forEach(e=>e.onclick=()=>{const q=P[+e.dataset.mi];addOn([q],q)});
el.querySelectorAll('[data-ftr]').forEach(e=>e.onclick=()=>{const t=triadOf(p);if(t)addOn(e.dataset.ftr.split(',').map(j=>t.ps[+j]),p)});
const md=matchData(p),b=document.getElementById('mAddAll');
if(b)b.onclick=()=>addOn(md.flatMap(o=>[...o.near,...o.xnear].map(m=>m.p)),p);
const mo=document.getElementById('mMore');if(mo)mo.onclick=()=>{MATCH_ALL=!MATCH_ALL;const t=el.querySelector('.mt:not(.ftri)');if(t){t.outerHTML=mtHTML(p);wireMt(p)}}}
function neutralShow(p){if(MODE==='mix'&&blendFill(p))return;if(MODE==='nmm'||MODE==='mix'){sel=null;NB=p;nmmSkip=[];draw();return}document.getElementById('sel').innerHTML=`<b>Selected:</b> <div class="chips"><span class="chip"><i style="background:${p.h}"></i>${p.n} <span style="color:var(--mut)">${p.c}</span></span></div><p class="s">Neutral paint: it sits outside the hue wheel. Use it to dull a neighboring color or set value in an underpainting; warm greys pair with oranges and flesh, cool greys with blues.</p>`+matchHTML(p);wireMatch(p);window.pdRecipesFor&&pdRecipesFor(p)}
// Last wheel selection: {t,g:[fully ticked ranges],k:[other ticked paint keys]}, kept in this browser and (via account.js) on the account.
const WK='pd-wheel',GS=[...new Set(P.map(p=>p.g))];
function selNow(){const g=GS.filter(x=>BYG[x].every(p=>p.on)),gs=new Set(g);return{t:Date.now(),g,k:P.filter(p=>p.on&&!p.mix&&!gs.has(p.g)).map(p=>p.k)}}
function selLocal(){try{const w=JSON.parse(localStorage.getItem(WK));return w&&w.t?w:null}catch(e){return null}}
// The 42 Two Thin Coats triad paints that were range 'k' until 22 Oct 2026 keep a selection saved under their old keys.
const K0=P.findIndex(p=>p.n==='Doom Death Black'),wasK=p=>p.i>=K0&&p.i<K0+42;
// Paints renamed after people saved a selection: new key -> old key.
const WAS={'S||Tidal Wave':'S||Tidal Navy','d||Golgfag Brown':'d||Golfag Brown','u|72.060|Tinny Tin':'u|72.060|','6|4112|Dead Flesh':'6|4112|Dead Flush','K|AK17074|US Olive Uniform':'K|AK17074|Us Olive Uniform'};
function selApply(w){const g=new Set(w.g||[]),k=new Set(w.k||[]);P.forEach(p=>p.on=g.has(p.g)||k.has(p.k)||k.has(WAS[p.k])||wasK(p)&&(g.has('k')||k.has('k'+p.k.slice(1))))}
// u = the account a saved selection belongs to ('' = picked while signed out), so signing in can tell guest picks from the account's own.
let onSelSave=null,SEL_U='';
// What the wheel shows. Only 'picks' is the painter's saved selection; the others are views that never write to it.
// {kind:'picks'} | {kind:'coll'} (My paints) | {kind:'tmp',name,from,keys} (one slot: a new set replaces the old one). Not kept over a reload.
let VIEW={kind:'picks'},PICKS=null,TMP=null;// TMP = the temporary tab; it stays until ✕ or Make these my picks, so you can flip between it and your picks// PICKS = selNow() taken when leaving 'picks', put back on return
function remember(){if(VIEW.kind!=='picks')return;const w=selNow();w.u=SEL_U;try{localStorage.setItem(WK,JSON.stringify(w))}catch(e){}if(onSelSave)onSelSave(w)}
// keep: the set on the wheel becomes the painter's picks (Make these my picks) instead of putting the old picks back.
function setView(v,keep){
 if(VIEW.kind==='picks'&&v.kind!=='picks')PICKS=selNow();
 if(VIEW.kind==='tmp'&&v!==VIEW)VIEW.keys=P.filter(p=>p.on&&!p.mix).map(p=>p.k);// paints added while looking stay with the temporary tab
 if(v.kind==='picks'){if(!keep&&PICKS)selApply(PICKS);PICKS=null}
 else{const s=new Set(v.kind==='coll'?OWN:v.keys);P.forEach(p=>p.on=s.has(p.k))}
 // The note above the wheel (Clear's Undo, the sign-in merge) acts on the picks, so it goes when they are put away.
 if(v.kind!=='picks')document.getElementById('wNote').hidden=true;
 if(v.kind==='tmp')TMP=v;VIEW=v;boxes();refresh();if(keep)remember()}
const W0=selLocal();if(W0){selApply(W0);if(W0.u)SEL_U=W0.u}else P.forEach(p=>p.on=!!on[p.g]);
// The Change paints list (every paint, tens of thousands of elements) is only built the first time the pop-up opens:
// building it with the page made every page slow to open on phones.
// TR keeps its elements so a tick updates them without searching the list: ps = [checkbox, paint], bc = brand counts, r = section id -> [checkbox, count].
const tree=document.getElementById('tree');let TR=null;
const treeBuild=()=>{if(TR)return;tree.innerHTML=treeHTML('data-gc','data-bc',bi=>TREE[bi][1].some(x=>x.ps.some(i=>on[P[i].g])));
 const r={};tree.querySelectorAll('input[data-r]').forEach(e=>r[e.dataset.r]=[e]);tree.querySelectorAll('[data-gc]').forEach(e=>r[e.dataset.gc].push(e));
 TR={ps:[...tree.querySelectorAll('input[data-i]')].map(e=>[e,P[+e.dataset.i]]),bc:[...tree.querySelectorAll('[data-bc]')],r}};
const put=(e,t)=>{if(e.textContent!==t)e.textContent=t};
// Search text without apostrophes, so 'Tau Light Ochre' finds T'au Light Ochre.
const sq=t=>t.toLowerCase().replace(/['’‘`]/g,''),qv=()=>sq(document.getElementById('q').value.trim()),match=(p,q)=>sq(p.n+' '+p.c).includes(q);
const refresh=()=>{sel=null;NB=null;layout();renderNeu();draw()};
function boxes(){
 let tot=0;const bo=TREE.map(([bn,ss])=>{let n=0;ss.forEach(x=>x.ps.forEach(i=>{if(P[i].on)n++}));tot+=n;return n});
 if(TR){const q=qv();TR.ps.forEach(([e,p])=>{if(e.checked!==p.on)e.checked=p.on});TR.bc.forEach((e,bi)=>put(e,bo[bi]?'('+bo[bi]+' selected)':''));
  for(const id in SETS){const[cb,gc]=TR.r[id],ps=SETS[id].ps;let o=0,mm=0,mo=0;ps.forEach(i=>{const p=P[i];if(p.on)o++;if(!q||match(p,q)){mm++;if(p.on)mo++}});
   cb.checked=mm>0&&mo===mm;cb.indeterminate=mo>0&&mo<mm;put(gc,o+'/'+ps.length)}}
 document.getElementById('cnt').textContent=tot+' selected';wChips(tot)}
function sync(){boxes();refresh();remember()}
/* "Showing:" bar above the wheel: one chip per fully ticked range, one per brand for loose paints, ✕ unticks them.
   Change paints opens the paint list (#pickd) as a pop-up; the wheel updates behind it as you tick. */
const WCH_MAX=5,wEsc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let WCH=[];
function wChips(tot){
 WCH=[];
 TREE.forEach(([bn,ss])=>{const b=bn.split(' / ')[0],all=ss.flatMap(x=>x.ps);
  if(all.every(i=>P[i].on)){WCH.push({l:b+' (all)',ps:all});return}
  let loose=[];ss.forEach(x=>{const on=x.ps.filter(i=>P[i].on);if(!on.length)return;if(on.length===x.ps.length)WCH.push({l:b+' '+x.l,ps:x.ps});else loose=loose.concat(on)});
  if(loose.length)WCH.push({l:b+' · '+loose.length+(loose.length>1?' paints':' paint'),ps:loose})});
 const el=document.getElementById('wchips');
 el.innerHTML=WCH.length?WCH.slice(0,WCH_MAX).map((c,j)=>`<span class="wchip">${wEsc(c.l)}<button type="button" data-wc="${j}" aria-label="Take ${wEsc(c.l)} off the wheel" title="Take off the wheel">✕</button></span>`).join('')+(WCH.length>WCH_MAX?`<button type="button" class="wchip more" id="wMore">+${WCH.length-WCH_MAX} more</button>`:''):'<span class="s">no paints yet. Tap Change paints to pick some.</span>';
 document.getElementById('wClr').hidden=!tot;
 document.getElementById('cnt2').textContent=tot?tot+(tot>1?' paints':' paint'):'';
 const m=document.getElementById('wMore');if(m)m.onclick=openPick;
 // Screen readers hear what the wheel actually shows (the default is Citadel Tone Pro, not a fixed brand).
 const ls=WCH.slice(0,3).map(c=>c.l).join(', ')+(WCH.length>3?' and more':'');
 svg.setAttribute('aria-label',tot?'Colour wheel: '+tot+(tot>1?' paints':' paint')+' ('+ls+') arranged by hue and lightness':'Colour wheel, no paints picked yet');
 renderWShow(tot)}
/* Tabs over the wheel: My picks, My collection (signed in) and one temporary set (a palette, tutorial, compare...) with ✕.
   Hidden when My picks would be the only tab. The picks row (chips, Clear) shows only on My picks. */
const nPaints=n=>n+(n===1?' paint':' paints');
function renderWShow(tot){const k=VIEW.kind,$=id=>document.getElementById(id),on=(id,v)=>{const b=$(id);b.classList.toggle('on',v);b.setAttribute('aria-pressed',v)};
 $('wtabs').hidden=!OWN&&!TMP;$('wtC').hidden=!OWN;$('wtT').hidden=!TMP;
 let np=tot;if(k!=='picks'){const g=new Set(PICKS?PICKS.g:[]),ks=new Set(PICKS?PICKS.k:[]);np=P.filter(p=>!p.mix&&(g.has(p.g)||ks.has(p.k))).length}
 put($('wtPn'),nPaints(np));on('wtP',k==='picks');
 if(OWN){put($('wtCn'),nPaints(P.filter(p=>!p.mix&&OWN.has(p.k)).length));on('wtC',k==='coll')}
 if(TMP){put($('wtTn'),TMP.name);put($('wtTf'),'from '+TMP.from);$('wtTb').title=TMP.name+' ('+nPaints(TMP.keys.length)+')';$('wtT').classList.toggle('on',k==='tmp');$('wtTb').setAttribute('aria-pressed',k==='tmp');$('wtX').setAttribute('aria-label','Close '+TMP.name+' and go back to my picks')}
 $('wshow').classList.toggle('wview',k!=='picks');$('wKeep').hidden=k!=='tmp'}
document.getElementById('wtP').onclick=()=>{if(VIEW.kind!=='picks')setView({kind:'picks'})};
document.getElementById('wtX').onclick=()=>{TMP=null;setView({kind:'picks'})};
document.getElementById('wtTb').onclick=()=>{if(TMP&&VIEW!==TMP)setView(TMP)};
document.getElementById('wKeep').onclick=()=>{TMP=null;setView({kind:'picks'},true)};
document.getElementById('wchips').addEventListener('click',e=>{const b=e.target.closest('[data-wc]');if(!b)return;WCH[+b.dataset.wc].ps.forEach(i=>P[i].on=false);sync()});
const pickDlg=document.getElementById('pickDlg');
function openPick(){if(VIEW.kind!=='picks')setView({kind:'picks'});if(!TR){treeBuild();boxes()}pickDlg.showModal();document.getElementById('q').focus()}
document.getElementById('pickBtn').onclick=openPick;
document.getElementById('pickOk').onclick=()=>pickDlg.close();

/* ---------- Wheel zoom ----------
   Zooming only changes the SVG viewBox, so nothing is re-laid out or redrawn and the dots stay sharp.
   Touch: pinch with two fingers to zoom, drag with one finger to move once zoomed (one finger scrolls the page when not zoomed).
   Mouse/trackpad: Ctrl+scroll or trackpad pinch to zoom, drag to move. +/− buttons and a reset button in the corner.
   A drag never counts as a tap, so tapping a paint still selects it. */
(()=>{const W=1000,MAXZ=6,el=svg,bIn=document.getElementById('wzIn'),bOut=document.getElementById('wzOut'),bR=document.getElementById('wzR'),hint=document.getElementById('wzh');
 let z=1,vx=0,vy=0,moved=false,ht=0;const pts=new Map();let g=null;
 const clamp=()=>{z=Math.min(MAXZ,Math.max(1,z));const w=W/z;vx=Math.min(W-w,Math.max(0,vx));vy=Math.min(W-w,Math.max(0,vy))};
 const apply=()=>{clamp();const w=W/z;el.setAttribute('viewBox',`${+vx.toFixed(2)} ${+vy.toFixed(2)} ${+w.toFixed(2)} ${+w.toFixed(2)}`);
  const zm=z>1.001;el.classList.toggle('zm',zm);bOut.disabled=!zm;bIn.disabled=z>=MAXZ-.001;bR.hidden=!zm};
 // wheel units per screen pixel, and a screen point as a wheel point
 const upp=()=>W/z/el.getBoundingClientRect().width;
 const toW=(cx,cy)=>{const r=el.getBoundingClientRect();return[vx+(cx-r.left)*W/z/r.width,vy+(cy-r.top)*W/z/r.height]};
 // zoom by factor f keeping the wheel point under (cx,cy) where it is
 const zoomAt=(f,cx,cy)=>{const[px,py]=toW(cx,cy),r=el.getBoundingClientRect();z*=f;clamp();vx=px-(cx-r.left)*W/z/r.width;vy=py-(cy-r.top)*W/z/r.height;apply()};
 const zoomMid=f=>{const r=el.getBoundingClientRect();zoomAt(f,r.left+r.width/2,r.top+r.height/2)};
 const say=t=>{hint.textContent=t;hint.hidden=false;clearTimeout(ht);ht=setTimeout(()=>hint.hidden=true,1800)};
 bIn.onclick=()=>zoomMid(1.6);bOut.onclick=()=>zoomMid(1/1.6);bR.onclick=()=>{z=1;vx=vy=0;apply()};
 el.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey){e.preventDefault();const k=e.deltaMode?0.05:Math.abs(e.deltaY)<50?0.01:0.0025;zoomAt(Math.exp(-e.deltaY*k),e.clientX,e.clientY);return}
  if(z<=1.001)return;
  // zoomed in: plain scrolling moves around the wheel, until it reaches an edge, then the page scrolls as usual
  const ox=vx,oy=vy,u=upp(),m=e.deltaMode?16:1;vx+=e.deltaX*u*m;vy+=e.deltaY*u*m;apply();if(vx!==ox||vy!==oy)e.preventDefault()},{passive:false});
 // a plain mouse-wheel over the unzoomed wheel scrolls the page; tell desktop users once how to zoom
 let told=false;el.addEventListener('wheel',e=>{if(!told&&z<=1.001&&!e.ctrlKey&&!e.metaKey&&matchMedia('(pointer:fine)').matches){told=true;say('Ctrl + scroll to zoom the wheel')}},{passive:true});
 const pageZoomed=()=>!!window.visualViewport&&visualViewport.scale>1.01;
 const mid=()=>{const a=[...pts.values()];return a.length<2?[a[0].x,a[0].y,0]:[(a[0].x+a[1].x)/2,(a[0].y+a[1].y)/2,Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)]};
 el.addEventListener('pointerdown',e=>{if(e.button>0)return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pts.size===1)moved=false;
  if(pts.size>2)return;const[mx,my,d]=mid();g={mx,my,d,z,id:e.pointerId}});
 el.addEventListener('pointermove',e=>{const pt=pts.get(e.pointerId);if(!pt||!g)return;pt.x=e.clientX;pt.y=e.clientY;
  const[mx,my,d]=mid();
  if(pts.size>=2&&pageZoomed())return; // page is zoomed: let this pinch zoom the page out
  if(pts.size>=2&&g.d>0&&d>0){moved=true;el.classList.add('drag');try{for(const id of pts.keys())el.setPointerCapture(id)}catch(_){}
   const f=(g.z*d/g.d)/z;const r=el.getBoundingClientRect(),[px,py]=toW(g.mx,g.my);z*=f;clamp();vx=px-(mx-r.left)*W/z/r.width;vy=py-(my-r.top)*W/z/r.height;g.mx=mx;g.my=my;apply();return}
  if(z<=1.001)return; // not zoomed: leave one-finger drags to the page
  if(!moved&&Math.hypot(mx-g.mx,my-g.my)<6)return;
  if(!moved){moved=true;el.classList.add('drag');try{el.setPointerCapture(e.pointerId)}catch(_){}}
  const u=upp();vx-=(mx-g.mx)*u;vy-=(my-g.my)*u;g.mx=mx;g.my=my;apply()});
 const up=e=>{if(!pts.delete(e.pointerId))return;if(pts.size){const[mx,my,d]=mid();g={mx,my,d,z}}else{g=null;el.classList.remove('drag')}};
 el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
 // after a drag or pinch, swallow the click so it doesn't select the paint under the finger
 el.addEventListener('click',e=>{if(moved){moved=false;e.stopPropagation();e.preventDefault()}},true);
 // two fingers on the wheel zoom the wheel, not the page (iOS ignores touch-action for pinch),
 // unless the page itself is zoomed in: then a pinch on the wheel zooms the page back out instead of leaving it stuck
 el.addEventListener('touchmove',e=>{if(pageZoomed()&&e.touches.length>1)return;if(e.touches.length>1||z>1.001)e.preventDefault()},{passive:false});
 el.addEventListener('gesturestart',e=>{if(!pageZoomed())e.preventDefault()});
 apply();
 window.wheelZoomReset=()=>{z=1;vx=vy=0;apply()}})();
// One-time tip pointing at the wheel, until the first paint is tapped or the tip is closed.
(()=>{let seen=false;try{seen=!!localStorage.getItem('pd-tip')}catch(e){}if(seen)return;
 const st=document.querySelector('#v-wheel .stage'),t=document.createElement('div');t.className='wtip';t.setAttribute('role','note');
 t.innerHTML='👆 Tap any paint on the wheel to see what goes with it<button type="button" aria-label="Close tip">✕</button>';st.appendChild(t);
 const done=()=>{t.remove();try{localStorage.setItem('pd-tip','1')}catch(e){}};
 t.querySelector('button').onclick=done;document.getElementById('w').addEventListener('click',e=>{if(e.target.closest('.dot'))done()})})();
tree.addEventListener('change',e=>{const t=e.target;
 if(t.dataset.r){const q=qv();SETS[t.dataset.r].ps.forEach(i=>{const p=P[i];if(!q||match(p,q))p.on=t.checked})}
 else if(t.dataset.i!==undefined)P[+t.dataset.i].on=t.checked;
 sync()});
// Clear all (here and on the wheel bar) is wired in account.js, which asks first when it would drop a lot of paints.
document.getElementById('clr').onclick=()=>window.pdClearWheel?pdClearWheel():(P.forEach(p=>p.on=false),sync());
document.getElementById('q').oninput=()=>{treeBuild();const q=qv();
 tree.querySelectorAll('label.pi').forEach(l=>l.hidden=!!q&&!match(P[+l.dataset.i],q));
 tree.querySelectorAll('.sub').forEach(d=>d.hidden=!!q&&!d.querySelector('label.pi:not([hidden])'));
 tree.querySelectorAll('details.rg').forEach(d=>{const v=!!d.querySelector('label.pi:not([hidden])');d.hidden=!!q&&!v;d.open=!!q&&v});
 tree.querySelectorAll('details.br').forEach(d=>{d.hidden=!!q&&!d.querySelector('details.rg:not([hidden])');if(q)d.open=true});boxes()};
boxes();refresh();
/* ---------- Suggested paints (My paints page) ----------
   Finds holes in a collection two ways: technique ramps (the Ramps targets above, at 7 steps with no tint) whose steps have
   no owned paint near them, and colour areas (hue × lightness, plus greys) with no owned paint at all. A greedy pass then picks
   the paints that close the most gaps, from the brands already owned first, then other brands for what's left. Swatches are estimates. */
const SG_FIX=[['nmm','Gold','#b08a3a'],['nmm','Steel','#8c9196'],['osl','Green glow','#3fbf4a'],['osl','Fire glow','#f07a1a'],['osl','Blue glow','#3a8fe0'],
['gem','Red gem','#b01e24'],['gem','Green gem','#1f8a3a'],['gem','Blue gem','#1f4fb0'],['skin','Pale skin','#e8b89a'],['skin','Mid skin','#c08060'],['skin','Dark skin','#6a4030']];
// Wheel hues split where paint names change (HSL degrees), so 'blue' means what painters call blue.
const SG_HUE=['red','orange','yellow','lime','green','teal','sky blue','blue','violet','purple','pink'],SG_CUT=[15,40,70,95,150,185,215,250,285,320,345],SG_BAND=['dark','mid','light'],SG_GREY=['black','dark grey','mid grey','light grey','white'];
const SG_NAME={c1_0:'brown',c1_2:'peach',c2_0:'olive',c2_1:'ochre'},sgHue=H=>{const i=SG_CUT.findIndex(c=>H<c);return i<0?0:i};
const d76=(a,c)=>Math.hypot(a[0]-c[0],a[1]-c[1],a[2]-c[2]),sgOK=p=>!p.mix&&nmmOK(p)&&p.g!=='B'&&!/\bclear\b/i.test(p.n);
// Colour area a paint falls in: 11 wheel hues × dark/mid/light, or one of five greys for low-saturation paints.
function sgCell(p){const L=p.lab[0];if(p.S>=.14&&Math.hypot(p.lab[1],p.lab[2])>=10)return'c'+sgHue(p.H)+'_'+(L<38?0:L<62?1:2);return'n'+(L<20?0:L<40?1:L<60?2:L<85?3:4)}
const sgCellName=c=>SG_NAME[c]||(c[0]==='n'?SG_GREY[+c[1]]:SG_BAND[+c.split('_')[1]]+' '+SG_HUE[+c.slice(1).split('_')[0]]);
// Owned paints for each step of a ramp, nearest first by the same lightness-weighted distance the wheel uses, no repeats.
function sgFit(T,own){const used=new Set(),w=(a,c)=>Math.hypot(1.6*(a[0]-c[0]),a[1]-c[1],a[2]-c[2]);
return T.map(x=>{let m=null,md=1e9;own.forEach(q=>{if(used.has(q))return;const d=w(q.lab,x.t);if(d<md){md=d;m=q}});if(m)used.add(m);return{...x,p:m,d:m?d76(m.lab,x.t):99}})}
function sgTargets(q,b){const o={...NMO};NMO.n=7;NMO.t=false;try{return TQ[q].targets(b)}finally{NMO.n=o.n;NMO.t=o.t}}
// Essentials the colour grid can't see (washes, metals, contrast) plus a true black and white. Each has a test for paints that count
// and a typical colour, so the suggestion is the nearest paint of the right kind.
const SG_ESS=[['bwash','Brown wash','#4a3524',p=>/wash|ink/.test(paintType(p))&&p.lab[2]>6&&p.lab[1]>0&&p.lab[0]<55],
['kwash','Black or dark wash','#2a2a2c',p=>/wash|ink/.test(paintType(p))&&p.lab[0]<32&&Math.hypot(p.lab[1],p.lab[2])<12],
['silver','Silver metallic','#a8acb0',p=>paintType(p)==='met'&&Math.hypot(p.lab[1],p.lab[2])<10&&p.lab[0]>50],
['gold','Gold metallic','#c09a45',p=>{if(paintType(p)!=='met')return false;const[,C,h]=lch(p);return C>18&&h>55&&h<100}],
['con','Contrast or speedpaint','#7a5030',p=>paintType(p)==='con'],
['black','Pure black','#111111',p=>paintType(p)==='op'&&p.lab[0]<15&&Math.hypot(p.lab[1],p.lab[2])<8],
['white','Pure white','#f6f6f4',p=>paintType(p)==='op'&&p.lab[0]>90&&Math.hypot(p.lab[1],p.lab[2])<8]];
function sgEss(ownSet,pref,hide){const pool=P.filter(p=>!p.mix&&p.g!=='B');
 return SG_ESS.map(([id,name,h,ok])=>{const t=hexLab(h),have=pool.filter(p=>ownSet.has(p.k)&&ok(p));if(have.length)return{id,name,have};
  const c=pool.filter(p=>!ownSet.has(p.k)&&!hide.has(p.k)&&ok(p)).sort((a,b)=>(pref(b)-pref(a))||d76(a.lab,t)-d76(b.lab,t));return{id,name,have,p:c[0]||null,alt:c.slice(1,3).filter(q=>pref(q)===pref(c[0]))}})}
// The mix check is the slow part, so the Paints tab runs it a row at a time (opt.noMix, then sgMixOne per row and sgMixSort).
function sgMixOne(o){const m=mixFor(o.p).mixes[0];if(m&&m.d<8)o.mix=m}
const sgMixSort=l=>[...l.filter(o=>!o.mix),...l.filter(o=>o.mix)];
// opt: n = how many suggestions, noMix = leave out the mix check, brand = only shop from this brand (index into BRANDS), hide = paint keys marked Not interested.
function suggestPaints(ownSet,opt={}){const all=P.filter(sgOK),own=all.filter(p=>ownSet.has(p.k)),hide=opt.hide||new Set(),N=opt.n||10;if(!own.length)return null;
// Ramps: fixed bases for NMM, OSL, gems and skin; zenithal and edge highlights on the most saturated owned mid/dark paint of each hue.
const bases=SG_FIX.map(([q,n,h])=>({q,n,b:{lab:hexLab(h),h}})),pk={};
own.forEach(p=>{const[L,C]=lch(p);if(L<25||L>62||C<20||p.S<.14)return;const s=Math.round(p.H/45)%8;if(!pk[s]||C>lch(pk[s])[1])pk[s]=p});
Object.values(pk).forEach(p=>['zen','edge','glaze','dry','under'].forEach(q=>bases.push({q,n:p.n,b:p,own:1})));
// Grade: weak with 3+ loose steps (ΔE 12+), fair with one or two, otherwise good. Only loose steps count as gaps.
const ramps=bases.map(x=>{const R=sgFit(sgTargets(x.q,x.b),own),loose=R.filter(s=>s.d>=12).length,fair=R.filter(s=>s.d>=6&&s.d<12).length;
 return{...x,tech:TQ[x.q],R,loose,fair,grade:loose>=3?'weak':loose?'fair':'good'}});
const gaps=[];ramps.forEach(r=>r.R.forEach(s=>{if(s.d>=12)gaps.push({kind:'ramp',g:r.tech.name+' · '+r.n,role:s.r,t:s.t,d:s.d})}));
// Colour areas: the database's opaque paints say which areas exist (4+ paints) and give each a typical colour (median Lab).
const cells={};all.forEach(p=>{const c=sgCell(p);(cells[c]=cells[c]||{c,ps:[],own:[]}).ps.push(p);if(ownSet.has(p.k))cells[c].own.push(p)});
const med=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]};
Object.values(cells).forEach(c=>{c.ok=c.ps.length>=4;c.t=[0,1,2].map(i=>med(c.ps.map(p=>p.lab[i])));c.name=sgCellName(c.c);
 c.best=c.own.slice().sort((a,b)=>d76(a.lab,c.t)-d76(b.lab,c.t))[0]||null;if(c.ok&&!c.own.length)gaps.push({kind:'cov',g:'Colour gap',role:c.name,cell:c.c,t:c.t})});
// Untouched copy of the gaps for the paint set check (the greedy pick below marks the ones it closes).
const gap0=gaps.map(x=>({...x}));
// How much a candidate closes a gap: a ramp step counts if it lands close (ΔE under 7) and clearly beats what's owned; a colour area counts if the paint is in it.
const gain=(p,x,c)=>x.kind==='cov'?(c===x.cell?12+Math.max(0,8-d76(p.lab,x.t))/2:0):(()=>{const d=d76(p.lab,x.t);return d<7&&d<x.d-4?Math.min(x.d,25)-d:0})();
// Paints from a range the user already has get a small lead, and a paint name is only suggested once (some ranges repeat names).
const myG=new Set(own.map(p=>p.g)),taken=new Set(own.map(p=>p.n.trim().toLowerCase()));
// What each candidate would close is worked out once (it doesn't change between rounds); each round only skips the gaps already closed.
// Gaps that can't score are skipped before gain(): another colour area, or a ramp step 7+ apart in lightness alone (so ΔE 7+).
function pick(gs,cands,n){const out=[],GN=new Map();cands.forEach(p=>{const c=sgCell(p),L=p.lab[0],l=[];for(const x of gs){if(x.kind==='cov'?x.cell!==c:Math.abs(L-x.t[0])>=7)continue;const v=gain(p,x,c);if(v)l.push(x,v)}if(l.length)GN.set(p,l)});
 for(let r=0;r<n;r++){let best=null,bs=0,bf=[];
 GN.forEach((l,p)=>{if(taken.has(p.n.trim().toLowerCase()))return;let s=0,f=[];for(let z=0;z<l.length;z+=2){const x=l[z];if(x.done)continue;s+=l[z+1];f.push(x)}if(myG.has(p.g))s*=1.25;if(s>bs){bs=s;best=p;bf=f}});
 if(!best||bs<5)break;bf.forEach(x=>x.done=1);taken.add(best.n.trim().toLowerCase());
 // A couple of alternatives that close most of the same gaps.
 const an=new Set(),alt=cands.filter(p=>!taken.has(p.n.trim().toLowerCase())).map(p=>{const c=sgCell(p),L=p.lab[0];return{p,s:bf.reduce((a,x)=>x.kind==='cov'?x.cell!==c?a:a+gain(p,x,c):Math.abs(L-x.t[0])>=7?a:a+gain(p,x,c),0)}}).filter(a=>a.s>=bs*.6).sort((a,b)=>b.s-a.s).filter(a=>{const k=a.p.n.trim().toLowerCase();return!an.has(k)&&an.add(k)}).slice(0,2).map(a=>a.p);
 const by={};bf.forEach(x=>(by[x.g]=by[x.g]||[]).push(x.role));out.push({p:best,fills:Object.entries(by).map(([g,r])=>({g,r:[...new Set(r)]})),alt})}
 return out}
const myB=new Set(own.map(p=>BR_OF[p.g])),hn=new Set(P.filter(p=>hide.has(p.k)).map(p=>p.n.trim().toLowerCase())),cand=all.filter(p=>!ownSet.has(p.k)&&!hide.has(p.k)&&!hn.has(p.n.trim().toLowerCase())),one=opt.brand!=null&&BRANDS[opt.brand];
const mine=pick(gaps,cand.filter(p=>one?BR_OF[p.g]===opt.brand:myB.has(BR_OF[p.g])),N),other=one?[]:pick(gaps,cand.filter(p=>!myB.has(BR_OF[p.g])),Math.ceil(N/2));
// A suggestion you can already mix closely (ΔE under 8) from your own paints says so and moves to the end of its list.
const mx=l=>{l.forEach(sgMixOne);return sgMixSort(l)};
const pref=p=>one?(BR_OF[p.g]===opt.brand?2:0):(myG.has(p.g)?2:myB.has(BR_OF[p.g])?1:0);
// An essential that one of the suggestions already covers is tagged on that suggestion instead of getting its own row.
const ess=sgEss(ownSet,pref,new Set([...hide,...P.filter(p=>taken.has(p.n.trim().toLowerCase())).map(p=>p.k)]));
ess.forEach(x=>{if(x.have.length)return;const ok=SG_ESS.find(e=>e[0]===x.id)[3],o=[...mine,...other].find(o=>ok(o.p));if(o){o.fills.push({g:'Essential',r:[x.name]});x.by=o.p;x.p=null}});
return{ramps,cells,gaps:gap0,gain,mine:opt.noMix?mine:mx(mine),other:opt.noMix?other:mx(other),ess,left:gaps.filter(x=>!x.done).length,brands:one?[one[0]]:[...myB].map(i=>BRANDS[i][0]),one:!!one}}
/* ---------- Paint sets that fill gaps (My paints, under Suggested paints) ----------
   Real boxed sets, each list copied from a product page that prints the box contents (src), or with no src, read off the box
   photos the owner sent (kept in project files data/paint-sets). A paint the site doesn't have yet is named on the card
   (s.un) and left out of the scoring. g = the paint groups to look names up in; an entry matches a paint's code or name. */
const SG_SETS=[
{n:'Warpaints Fanatic Starter Set',b:'Army Painter',c:'WP8066',g:'A',src:'https://www.dickblick.com/items/the-army-painter-warpaint-fanatics-acrylic-paints-set-of-11-starter-set-18-ml-bottles/',
 x:'plus a brush-on primer, brush and miniature',p:['Matt Black','Matt White','Leather Brown','Ultramarine Blue','Greenskin','Daemonic Yellow','Pure Red','Plate Mail Metal','Greedy Gold','Strong Tone']},
{n:'Speedpaint Starter Set 2.0',b:'Army Painter',c:'WP8059',g:'S',src:'https://www.dickblick.com/items/the-army-painter-acrylic-speedpaints-set-of-10-starter-2-0/',
 x:'plus a brush',p:['Grim Black','Beowulf Blue','Orc Skin','Pallid Bone','Zealot Yellow','Slaughter Red','Purple Swarm','Peachy Flesh','Satchel Brown','Broadsword Silver']},
{n:'Speedpaint Most Wanted Set 2.0',b:'Army Painter',g:'S',x:'plus Speedpaint Medium and a brush',
 p:['Grim Black','Gravelord Grey','Holy White','Beowulf Blue','Tidal Wave','Plasmatic Bolt','Absolution Green','Shamrock Green','Forest Sprite','Pallid Bone','Zealot Yellow','Nuclear Sunrise','Bright Red','Slaughter Red','Murder Scene','Familiar Pink','Purple Swarm','Crusader Skin','Warrior Skin','Dark Wood','Desolate Brown','Hoplite Gold','Broadsword Silver']},
{n:'Speedpaint Mega Set 2.0',b:'Army Painter',g:'S',x:'plus Speedpaint Medium and a brush',
 p:['Grim Black','Occultist Cloak','Burnt Moss','Battleship Grey','Ashen Stone','Tyrian Navy','Warrior Skin','Bony Matter','Desolate Brown','Familiar Pink','Peachy Flesh','Goddess Glow','Aged Hide','Forest Sprite','Noble Skin','Fire Drake','Brownish Decay','Satchel Brown','Ruddy Fur','Slaughter Red','Ghoul Green','Gunner Camo','Ghillie Dew','Shamrock Green','Orc Skin','Purple Swarm','Murder Scene','Carmine Dragon','Poppy Red','Algae Green','Ancient Honey','Maize Yellow','Moody Mauve','Moonlake Coral','Beowulf Blue','Royal Robes','Caribbean Ocean','Bright Red','Nuclear Sunrise','Ochre Clay','Charming Chartreuse','Dusk Red','Magic Blue','Tidal Wave','Periwinkle Purple','Raging Sea','Hoplite Gold','Talos Bronze','Broadsword Silver']},
{n:'Speedpaint Complete Set 2.0',b:'Army Painter',g:'S',x:'plus a large Speedpaint Medium and brushes',
 p:['Grim Black','Gravelord Grey','Ashen Stone','Holy White','Blinding Light','Burnt Moss','Mummified Grime','Howling Sand','Occultist Cloak','Tyrian Navy','Cloudburst Blue','Runic Grey','Battleship Grey','Beowulf Blue','Royal Robes','Highlord Blue','Magic Blue','Tidal Wave','Caribbean Ocean','Raging Sea','Lizardfolk Cyan','Plasmatic Bolt','Thunderbird Blue','Ghoul Green','Absolution Green','Gunner Camo','Orc Skin','Shamrock Green','Forest Sprite','Camo Cloak','Algae Green','Ghillie Dew','Charming Chartreuse','Malignant Green','Maggot Skin','Rigor Mortis','Ochre Clay','Pallid Bone','Bony Matter','Maize Yellow','Ancient Honey','Zealot Yellow','Sand Golem','Nuclear Sunrise','Fire Giant Orange','Fire Drake','Bright Red','Blood Red','Poppy Red','Slaughter Red','Carmine Dragon','Murder Scene','Purple Alchemy','Familiar Pink','Moonlake Coral','Moody Mauve','Hive Dweller Purple','Purple Swarm','Periwinkle Purple','Peachy Flesh','Crusader Skin','Warrior Skin','Aged Hide','Goddess Glow','Noble Skin','Dark Wood','Satchel Brown','Dusk Red','Burnished Red','Ruddy Fur','Hardened Leather','Brownish Decay','Desolate Brown','Pastel Yellow','Pastel Salmon','Princess Pink','Pastel Lavender','Pastel Indigo','Pastel Seafoam','Hoplite Gold','Talos Bronze','Hoard Bronze','Golden Armour','Polished Silver','Broadsword Silver','Brazen Copper','Glittering Loot','Enchanted Steel','Aztec Gold']},
{n:'Speedpaint Metallics Set 2.0',b:'Army Painter',g:'S',x:'plus a brush',
 p:['Hoplite Gold','Talos Bronze','Hoard Bronze','Golden Armour','Polished Silver','Broadsword Silver','Brazen Copper','Glittering Loot','Enchanted Steel','Aztec Gold']},
// The colour chart prints 'Tidal Navy'; the box and range have Tidal Wave, so that's used.
{n:'Speedpaint Wargamers Mega Set 2.0',b:'Army Painter',g:'S',x:'plus Speedpaint Medium and a brush',
 p:['Grim Black','Occultist Cloak','Burnt Moss','Battleship Grey','Ashen Stone','Tyrian Navy','Warrior Skin','Bony Matter','Desolate Brown','Familiar Pink','Peachy Flesh','Goddess Glow','Aged Hide','Forest Sprite','Noble Skin','Fire Drake','Brownish Decay','Satchel Brown','Ruddy Fur','Slaughter Red','Ghoul Green','Gunner Camo','Ghillie Dew','Shamrock Green','Orc Skin','Purple Swarm','Murder Scene','Carmine Dragon','Poppy Red','Algae Green','Ancient Honey','Maize Yellow','Moody Mauve','Moonlake Coral','Beowulf Blue','Royal Robes','Caribbean Ocean','Bright Red','Nuclear Sunrise','Ochre Clay','Charming Chartreuse','Dusk Red','Magic Blue','Tidal Wave','Periwinkle Purple','Raging Sea','Blinding Light','Howling Sand','Pastel Yellow','Thunderbird Blue','Mummified Grime','Burnished Red','Dark Wood','Pallid Bone','Runic Grey','Enchanted Steel','Hoplite Gold','Talos Bronze','Broadsword Silver']},
{n:'Speedpaint Marker Introductory Set',b:'Army Painter',g:'S',x:'as markers (same colours as the bottles)',
 p:['Blood Red','Zealot Yellow','Orc Skin']},
{n:'Speedpaint Marker Starter Set',b:'Army Painter',g:'S',x:'as markers (same colours as the bottles), plus 10 replacement tips',
 p:['Grim Black','Gravelord Grey','Pallid Bone','Magic Blue','Orc Skin','Zealot Yellow','Blood Red','Fire Giant Orange','Hardened Leather','Polished Silver']},
{n:'Speedpaint Marker Expansion Set',b:'Army Painter',c:'BNDL212',g:'S',x:'as markers (same colours as the bottles)',
 p:['Holy White','Caribbean Ocean','Runic Grey','Crusader Skin','Dark Wood','Purple Swarm','Familiar Pink','Sand Golem','Absolution Green','Hoplite Gold']},
{n:'Speedpaint Marker Metallics Set',b:'Army Painter',g:'S',x:'as markers (same colours as the bottles), plus 10 replacement tips',
 p:['Golden Armour','Talos Bronze','Brazen Copper','Hoplite Gold','Glittering Loot','Polished Silver','Enchanted Steel','Hoard Bronze','Aztec Gold','Broadsword Silver']},
{n:'Warpaints Air Starter Set',b:'Army Painter',c:'AW8001',g:'R',x:'plus a 100 ml Matt Grey Air primer',
 p:['Matt Black','Matt White','Uniform Grey','Pure Red','Daemonic Yellow','Barbarian Flesh','Alien Purple','Ultramarine Blue','Greenskin','Leather Brown','Skeleton Bone','Plate Mail Metal']},
{n:'Warpaints Air Mega Set',b:'Army Painter',c:'AW8002',g:'R',
 p:['Regiment Grey','Rawhide Brown','Magnolia Brown','Traitor Red','Encarmine Red','Molten Orange','Incursion Orange','Nomad Flesh','Uniform Grey','Leather Brown','Oak Brown','Chaotic Red','Pure Red','Lava Orange','Daemonic Yellow','Barbarian Flesh','Cadre Grey','Bullwhack Brown','Cypress Brown','Rebel Red','Archangel Red','Orange Magma','Imp Yellow','Wildling Flesh','Savage Green','Unforgiven Green','Majestic Fortress','Sapphire Gem','Omega Blue','Broodmother Purple','Fairy Pink','Charred Bone','Greenskin','Angel Green','Elemental Bolt','Crystal Blue','Ultramarine Blue','Alien Purple','Pixie Pink','Skeleton Bone','Feral Green','Exile Green','Psychic Shock','Ionic Blue','Consul Blue','Coven Purple','Fey Pink','Bleached Bone','Glittering Green','Gemstone Red','Elven Armour','Tainted Gold','Shining Silver','Plate Mail Metal','Rough Iron','True Copper','Greedy Gold','Matt Black','Matt White','Gauss Green']},
{n:'Warpaints Air Complete Set',b:'Army Painter',g:'R',x:'plus a painting guide',
 p:['Matt Black','Regiment Grey','Shark White','Iron Wolf','Thunder Storm','Unforgiven Green','Majestic Fortress','Ruinous Spell','Hazardous Smog','Ocean Depths','Militia Green','Raven Black','Uniform Grey','Yeti White','Wolf Grey','Dark Sky','Angel Green','Elemental Bolt','Wizards Orb','Toxic Mist','Hydra Turquoise','Army Green','Crow Hue','Cadre Grey','Matt White','Storm Wolf','Twilight Sky','Exile Green','Psychic Shock','Potion Green','Leviathan Light','Phantasmal Blue','Drab Green','Savage Green','Gremlin Green','Undergrowth Green','Pestilent Flesh','Traitor Red','Chimera Red','Encarmine Red','Molten Orange','Incursion Orange','Meteor Rock','Barren Yellow','Greenskin','Goblin Green','Jungle Green','Necrotic Flesh','Chaotic Red','Dragon Red','Pure Red','Lava Orange','Daemonic Yellow','Moon Dust','Desert Yellow','Feral Green','Bogey Green','Canopy Green','Zombie Flesh','Rebel Red','Wyrmling Red','Archangel Red','Orange Magma','Imp Yellow','Cosmic Dust','Yellow Dune','Magnolia Brown','Rawhide Brown','Husk Brown','Charred Bone','Gnome Cheeks','Nomad Flesh','Brethil Blush','Omega Blue','Sapphire Gem','Witchbane Plum','Fairy Pink','Oak Brown','Leather Brown','Fur Brown','Skeleton Bone','Kobold Skin','Barbarian Flesh','Elven Flesh','Ultramarine Blue','Crystal Blue','Warlock Purple','Pixie Pink','Cypress Brown','Bullwhack Brown','Viper Brown','Bleached Bone','Hobgoblin Hue','Wildling Flesh','Feywild Glow','Consul Blue','Ionic Blue','Talisman Purple','Fey Pink','Broodmother Purple','Plate Mail Metal','Evil Chrome','True Copper','Weapon Bronze','Greedy Gold','Bright Gold','Night Scales','Violet Volt','Gauss Green','Safety Orange','Alien Purple','Shining Silver','Royal Purple','Zephyr Pink','Glittering Green','Azure Magic','Elven Armour','Hot Pink','Blue Flux','Neon Yellow','Coven Purple','Fairy Dust','Rough Iron','Tainted Gold','Gun Metal','Gemstone Red']},
// Gamemaster terrain kit: its bottles carry terrain names (Tundra Base etc.); the box chart names the Warpaints colour behind each,
// which is what's listed. Fairy Dust is only on the site as Warpaints Air, so g includes R (Fanatic is found first for the rest).
{n:'Gamemaster Snow & Tundra Terrain Kit',b:'Army Painter',c:'GM4002',g:'AR',x:'plus terrain primer, snow, tufts, sand and razor wire',
 p:['Matt White','Hydra Turquoise','Fairy Dust','Green Tone','Blue Tone']},
{n:'Gamemaster Desert & Arid Wastes Terrain Kit',b:'Army Painter',c:'GM4001',g:'AŴ',x:'plus terrain primer, tufts, sand and razor wire',
 p:['Troll Claws','Dry Rust','Brainmatter Beige','Corpse Pale','Mid Brown']},
// Gamemaster role-playing sets: their own paints are group Ǥ; bottles that share a Warpaints Fanatic name use the Fanatic paint.
{n:'Gamemaster Adventure Starter Role-Playing Paint Set',b:'Army Painter',g:'AǤ',x:'plus brush-on primer, 5 miniatures and a brush',
 p:['Chaotic Black','Lawful White','Soft Leather','Neutral Red','Wildfire Orange','Fresh Blood','Kraken Blue','Orc Grey','Rosy Skin','Elven Green','Angelic Yellow','Dwarf Gold','Plate Mail Metal','Strong Tone']},
{n:'Gamemaster Wandering Monsters Role-Playing Paint Set',b:'Army Painter',g:'AǤ',x:'plus brush-on primer, a miniature and a brush',
 p:['Rigid Leather','Magic Missile','Skeleton Bones','Zombie Flesh','Warlock Hex','Copper Coin','Mutant Purple','Dungeon Fungus','Gorgon Skin','Lycanthrope Grey','Phantasmal Illusion','Cursed Weapon','Dark Tone','True Rust']},
{n:'Gamemaster Wilderness Adventures Role-Playing Paint Set',b:'Army Painter',g:'AǤ',x:'plus brush-on primer, 2 miniatures, a painting guide and a drybrush',
 p:['Bear Brown','Polymorph Green','Poisoned Leaf','Aesir Gem','Wyrm Blood','Swamp Tone','Carnelian Skin','Topaz Skin','Fire Dragon','Dryad Green','Hobgoblin Yellow','Meteorite Metal','Rust Tone','Cauldron Ooze']},
// John Blanche Masterclass: each volume's 10 paints, as printed on its box; the bundle is Volumes 1-4 plus a pin badge.
{n:'John Blanche Masterclass Volume 1',b:'Army Painter',g:'C',
 p:['The Darkness','Ivory White','Moonbeam Yellow','Ironclad Grey','Blighted Green','Banshee Brown','Bloodmoon Red','Warm Skin Shade','Grimdark Shadow','Emperor Gold']},
{n:'John Blanche Masterclass Volume 2',b:'Army Painter',g:'C',
 p:['Fiery Vermilion','Blanched Berry','Sunburst Ochre','Midnight Olive','Tainted Garden','Ruddy Terra','Turnbull Turquoise','Voodoo Shade','Grim Rust','Heavy Metal']},
{n:'John Blanche Masterclass Volume 3',b:'Army Painter',g:'C',
 p:['Frostveil','Skyshard','Moonpetal','Ashroot','Shadow Thorn','Bramble Grove','Dewpath','Iceborn','Pine Hollow Shade','Nightroot Shade']},
{n:'John Blanche Masterclass Volume 4',b:'Army Painter',g:'C',
 p:['Emberveil','Gladeshard','Sunpetal','Umberroot','Blood Thorn','Thicket Grove','Rootpath','Hearthborn','Grove Hollow Shade','Vineroot Shade']},
{n:'John Blanche Masterclass Bundle (Volumes 1-4)',b:'Army Painter',g:'C',x:'plus a John Blanche pin badge',
 p:['The Darkness','Ivory White','Moonbeam Yellow','Ironclad Grey','Blighted Green','Banshee Brown','Bloodmoon Red','Warm Skin Shade','Grimdark Shadow','Emperor Gold','Fiery Vermilion','Blanched Berry','Sunburst Ochre','Midnight Olive','Tainted Garden','Ruddy Terra','Turnbull Turquoise','Voodoo Shade','Grim Rust','Heavy Metal','Frostveil','Skyshard','Moonpetal','Ashroot','Shadow Thorn','Bramble Grove','Dewpath','Iceborn','Pine Hollow Shade','Nightroot Shade','Emberveil','Gladeshard','Sunpetal','Umberroot','Blood Thorn','Thicket Grove','Rootpath','Hearthborn','Grove Hollow Shade','Vineroot Shade']},
{n:'Warpaints Fanatic Mega Set',b:'Army Painter',g:'A',x:'plus a paint station and a brush',
 p:['Matt Black','Deep Grey','Ash Grey','Matt White','Dorado Skin','Barbarian Flesh','Topaz Skin','Onyx Skin','Thunderous Blue','Wolf Grey','Ultramarine Blue','Imperial Navy','Crystal Blue','Bright Sapphire','Abyssal Blue','Hydra Turquoise','Marine Mist','Pharaoh Guard','Aqua Alchemy','Angel Green','Greenskin','Rainforest','Autumn Sage','Army Green','Necrotic Flesh','Desert Yellow','Daemonic Yellow','Ice Yellow','Ancient Stone','Oak Brown','Fur Brown','Pure Red','Lava Orange','Wicked Pink','Pixie Pink','Alien Purple','Magecast Magenta','Mulled Berry','Basilisk Red','Wyvern Fury','Weapon Bronze','Greedy Gold','Plate Mail Metal','True Blood','Fresh Rust','Oozing Vomit','Dark Tone','Strong Tone','Soft Tone','Strong Skin Shade']},
{n:'Warpaints Fanatic Metallics Set',b:'Army Painter',g:'A',
 p:['Rough Iron','Red Copper','True Copper','Weapon Bronze','Greedy Gold','Bright Gold','Cobalt Metal','Shining Silver','Plate Mail Metal','Gun Metal']},
{n:'Warpaints Fanatic Most Wanted Set',b:'Army Painter',g:'A',x:'plus a brush-on primer and a miniature',
 p:['Uniform Grey','Brainmatter Beige','Night Sky','Baron Blue','Talisman Teal','Wild Green','Olive Drab','Skeleton Bone','Warped Yellow','Burning Ore','Basilisk Red','Dragon Red','Cultist Purple','Warlock Magenta','Jasper Skin','Onyx Skin','Dark Skin Shade','Disgusting Slime','Dry Blood','True Copper','Gun Metal']},
{n:'Combat Se7ens: Looted War Gear',b:'Army Painter',c:'BNDL352CS',g:'A',src:'https://thearmypainter.com/products/combat-se7ens-looted-war-gear',x:'plus a miniature (sold online only)',
 p:['Greenskin','Leather Brown','Wild Green','Resplendent Red','Daemonic Yellow','Gun Metal','Dark Tone']},
{n:'Combat Se7ens: Noble Relic Armour',b:'Army Painter',c:'BNDL353CS',g:'A',src:'https://thearmypainter.com/products/combat-se7ens-noble-relic-armour',x:'plus a miniature (sold online only)',
 p:['Ultramarine Blue','Baron Blue','Ancient Stone','Angelic Red','Greedy Gold','Gun Metal','Dark Blue Tone']},
// Combat Se7ens: the other 12 boxes on thearmypainter.com/pages/combatsevens (checked 2026-12-29). Lists read from the bottle
// labels in each product photo. Ironclad Grey, Grimdark Shadow, The Darkness and Emperor Gold sit in group C (John Blanche).
{n:'Combat Se7ens: Purple Xenos Flesh',b:'Army Painter',c:'WP8114P',g:'A',src:'https://thearmypainter.com/products/warpaints-fanatic-combat-se7ens-purple-xenos-flesh-wp8114p',
 p:['Basilisk Red','Terrestrial Titan','Cultist Purple','Ruby Skin','Pearl Skin','Purple Tone','Magenta Tone']},
{n:'Combat Se7ens: Black Relic Armour',b:'Army Painter',c:'WP8115P',g:'A',src:'https://thearmypainter.com/products/warpaints-fanatic-combat-se7ens-black-relic-armour-wp8115p',
 p:['Dragon Red','Bootstrap Brown','Stratos Blue','Skeleton Bone','Strong Tone','Weapon Bronze','Gun Metal']},
{n:'Combat Se7ens: Monastic Green Relic Armour',b:'Army Painter',c:'WP8116P',g:'A',src:'https://thearmypainter.com/products/warpaints-fanatic-combat-se7ens-monastic-green-relic-armour-wp8116p',
 p:['Greenskin','Angel Green','Bony Spikes','Resplendent Red','Sepia Tone','Bright Gold','Gun Metal']},
{n:'Combat Se7ens: Auric Gold Relic Armour',b:'Army Painter',c:'WP8117P',g:'A',src:'https://thearmypainter.com/products/warpaints-fanatic-combat-se7ens-auric-gold-relic-armour-wp8117p',
 p:['Dragon Red','Agate Skin','Shieldwall Blue','Oak Brown','Strong Tone','Mithril','Greedy Gold']},
{n:'Combat Se7ens: Advanced Battlesuit Armour',b:'Army Painter',c:'WP8118P',g:'A',src:'https://thearmypainter.com/products/warpaints-fanatic-combat-se7ens-advanced-battlesuit-armour-wp8118p',
 p:['Stratos Blue','Tidal Blue','Uniform Grey','Resplendent Red','Brigandine Brown','Weapon Bronze','Light Tone']},
{n:'Combat Se7ens: Field Gear Green',b:'Army Painter',c:'WP8119P',g:'A',src:'https://thearmypainter.com/products/warpaints-fanatic-combat-se7ens-field-gear-green-wp8119p',
 p:['Woodland Camo','Camouflage Green','Great Hall Grey','Thunderous Blue','Tree Ancient','Plate Mail Metal','Strong Tone']},
{n:'Combat Se7ens: Sanctified Silver Relic Armour',b:'Army Painter',c:'WP8120P',g:'A',src:'https://thearmypainter.com/products/warpaints-fanatic-combat-se7ens-sanctified-silver-relic-armour-wp8120p',
 p:['Bony Spikes','Dragon Red','Cobalt Metal','Greedy Gold','Shining Silver','Soft Tone','Dark Blue Tone']},
{n:'Combat Se7ens: Awakened Ancient Alloy',b:'Army Painter',c:'WP8121P',g:'A',src:'https://thearmypainter.com/products/warpaints-fanatic-combat-se7ens-awakened-ancient-alloy-wp8121p',
 p:['Data System Glow','Angel Green','Weapon Bronze','Gun Metal','Rough Iron','Strong Skin Shade','Dark Tone']},
{n:'Combat Se7ens: Crimson Relic Armour',b:'Army Painter',c:'WP8122P',g:'A',src:'https://thearmypainter.com/products/warpaints-fanatic-combat-se7ens-crimson-relic-armour-wp8122p',
 p:['Pure Red','Raging Rose','Ancient Stone','Greedy Gold','Plate Mail Metal','Dark Red Tone','Soft Tone']},
{n:'Combat Se7ens: Frost Grey Relic Armour',b:'Army Painter',c:'WP8123P',g:'A',src:'https://thearmypainter.com/products/warpaints-fanatic-combat-se7ens-frost-grey-relic-armour-wp8123p',
 p:['Wolf Grey','Frost Blue','Daemonic Yellow','Dragon Red','Ancient Stone','Gun Metal','Strong Tone']},
{n:'Combat Se7ens: Industrial Field Gear',b:'Army Painter',c:'BNDL350',g:'AC',src:'https://thearmypainter.com/products/combat-se7ens-industrial-field-gear',
 p:['Molten Lava','Lava Orange','Dryad Brown','Alpha Blue','Ironclad Grey','Gun Metal','Grimdark Shadow']},
{n:'Combat Se7ens: High Fantasy Relic Armour',b:'Army Painter',c:'BNDL351',g:'AC',src:'https://thearmypainter.com/products/combat-se7ens-high-fantasy-relic-armour',
 p:['Deep Azure','Aquamarine','Carnelian Skin','The Darkness','Strong Skin Shade','Cobalt Metal','Emperor Gold']},
{n:'Warpaints Fanatic Colour Scheme: Free State of Prussia',b:'Army Painter',g:'CĦ',x:'plus a miniature (sold online only)',
 p:['Moonbeam Yellow','Fiery Vermilion','Mid Feldgrau','Banshee Brown','Mid Khaki Drill','Emperor Gold','Grimdark Shadow']},
// Pro Acryl 1-Step sets: names as printed on the boxes; codes 500-523 are the 1-Step range's own numbers, so g is '1' only.
{n:'Pro Acryl 1-Step Set One',b:'Pro Acryl',g:'1',
 p:['Blue','Royal Purple','Crimson','Dark Blue Black','Warm Yellow','Dark Green','Shadow Flesh','Graphite Green','Graphite Grey','Dark Green Brown','Warm Brown','Orange']},
{n:'Pro Acryl 1-Step Set Two',b:'Pro Acryl',g:'1',
 p:['Rust','Scarlet Red','Olive Yellow','Dark Purple','Dark Brown','Dark Green Blue','Bright Slate Grey','Yellow Green','Deep Blue','Bronze Yellow','Dark Turquoise','Black']},
// Warpaints Fanatic Flexible Triads WP3217P-WP3243P: six paints each, dark to light. Group A's first 162 paints are in triad order.
{n:'Flexible Triad: Black & Greys',b:'Army Painter',c:'WP3217P',g:'A',p:['Matt Black','Deep Grey','Uniform Grey','Ash Grey','Company Grey','Brigade Grey']},
{n:'Flexible Triad: Warm Greys & White',b:'Army Painter',c:'WP3218P',g:'A',p:['Grey Castle','Gargoyle Grey','Great Hall Grey','Worn Stone','Brainmatter Beige','Matt White']},
{n:'Flexible Triad: Desaturated Blue-Greys',b:'Army Painter',c:'WP3219P',g:'A',p:['Night Sky','Thunderous Blue','Stratos Blue','Wolf Grey','Runic Cobalt','Frost Blue']},
{n:'Flexible Triad: Strong Pale Blues',b:'Army Painter',c:'WP3220P',g:'A',p:['Triumphant Navy','Gothic Blue','Ultramarine Blue','Alpha Blue','Baron Blue','Augur Blue']},
{n:'Flexible Triad: Vivid Blues',b:'Army Painter',c:'WP3221P',g:'A',p:['Imperial Navy','Regal Blue','Royal Blue','Crystal Blue','Arctic Gem','Bright Sapphire']},
{n:'Flexible Triad: Deep Green-Blues',b:'Army Painter',c:'WP3222P',g:'A',p:['Deep Ocean Blue','Abyssal Blue','Tidal Blue','Phalanx Blue','Shieldwall Blue','Aegis Aqua']},
{n:'Flexible Triad: Turquoises',b:'Army Painter',c:'WP3223P',g:'A',p:['Deep Azure','Hydra Turquoise','Turquoise Siren','Aquamarine','Neptune Glow','Marine Mist']},
{n:'Flexible Triad: Teals',b:'Army Painter',c:'WP3224P',g:'A',p:['Scarab Green','Temple Gate Teal','Pharaoh Guard','Talisman Teal','Aqua Alchemy','Amulet Aqua']},
{n:'Flexible Triad: Deep Greens',b:'Army Painter',c:'WP3225P',g:'A',p:['Angel Green','Guardian Green','Greenskin','Eternal Hunt','Wild Green','Ferocious Green']},
{n:'Flexible Triad: Vibrant Greens',b:'Army Painter',c:'WP3226P',g:'A',p:['Emerald Forest','Leafy Green','Rainforest','Electric Lime','Vivid Volt','Afterglow']},
{n:'Flexible Triad: Desaturated Cool Greens',b:'Army Painter',c:'WP3227P',g:'A',p:['Evergreen Fog','Medieval Forest','Patagon Pine','Autumn Sage','Forest Faun','Mossy Green']},
{n:'Flexible Triad: Olive Greens',b:'Army Painter',c:'WP3228P',g:'A',p:['Woodland Camo','Army Green','Camouflage Green','Olive Drab','Necrotic Flesh','Grotesque Green']},
{n:'Flexible Triad: Browns',b:'Army Painter',c:'WP3229P',g:'A',p:['Brigandine Brown','Bootstrap Brown','Leather Brown','Paratrooper Tan','Command Khaki','Urban Buff']},
{n:'Flexible Triad: Ochres & Tans',b:'Army Painter',c:'WP3230P',g:'A',p:['Tundra Taupe','Prairie Ochre','Desert Yellow','Wasteland Clay','Burnt Turf','Barren Dune']},
{n:'Flexible Triad: Light Neutrals',b:'Army Painter',c:'WP3231P',g:'A',p:['Dusty Skull','Tomb King Tan','Skeleton Bone','Ancient Stone','Bony Spikes','Pale Sand']},
{n:'Flexible Triad: Yellows',b:'Army Painter',c:'WP3232P',g:'A',p:['Demigod Flames','Fiendish Yellow','Daemonic Yellow','Warped Yellow','Space Dust','Ice Yellow']},
{n:'Flexible Triad: Oranges',b:'Army Painter',c:'WP3233P',g:'A',p:['Molten Lava','Burning Ore','Lava Orange','Flickering Flame','Glowing Inferno','Inner Light']},
{n:'Flexible Triad: Warm Reds',b:'Army Painter',c:'WP3234P',g:'A',p:['Resplendent Red','Angelic Red','Legendary Red','Sacred Scarlet','Violent Vermillion','Raging Rouge']},
{n:'Flexible Triad: Ruddy Browns',b:'Army Painter',c:'WP3235P',g:'A',p:['Oak Brown','Tree Ancient','Dryad Brown','Fur Brown','Ruddy Umber','Buffed Hide']},
{n:'Flexible Triad: Cool Reds',b:'Army Painter',c:'WP3236P',g:'A',p:['Basilisk Red','Wyvern Fury','Dragon Red','Pure Red','Blood Chalice','Raging Rose']},
{n:'Flexible Triad: Pinks',b:'Army Painter',c:'WP3237P',g:'A',p:['Wicked Pink','Impish Rouge','Pixie Pink','Weird Elixir','Pink Potion','Doomfire Drab']},
{n:'Flexible Triad: Purples',b:'Army Painter',c:'WP3238P',g:'A',p:['Terrestrial Titan','Alien Purple','Cultist Purple','Hexed Violet','Violet Coven','Kraken Lavender']},
{n:'Flexible Triad: Magentas',b:'Army Painter',c:'WP3239P',g:'A',p:['Diabolic Plum','Magecast Magenta','Warlock Magenta','Spellbound Fuchsia','Enchanted Pink','Diviner Light']},
{n:'Flexible Triad: Desaturated Violets',b:'Army Painter',c:'WP3240P',g:'A',p:['Mulled Berry','Moldy Wine','Elder Flower','Forbidden Fruit','Figgy Pink','Wilted Rose']},
{n:'Flexible Triad: Rose Skin Tones',b:'Army Painter',c:'WP3241P',g:'A',p:['Moonstone Skin','Agate Skin','Barbarian Flesh','Ruby Skin','Opal Skin','Pearl Skin']},
{n:'Flexible Triad: Warm Skin Tones',b:'Army Painter',c:'WP3242P',g:'A',p:['Carnelian Skin','Tiger’s Eye Skin','Topaz Skin','Jasper Skin','Tourmaline Skin','Leopard Stone Skin']},
{n:'Flexible Triad: Deep Skin Tones',b:'Army Painter',c:'WP3243P',g:'A',p:['Obsidian Skin','Onyx Skin','Mocca Skin','Amber Skin','Dorado Skin','Quartz Skin']},
{n:'Pro Acryl Expansion Set #2',b:'Pro Acryl',g:'T',
 p:['Transparent Blue','Transparent Red','Transparent Green','Transparent Yellow','Transparent Orange','Transparent Purple','Transparent Brown','Transparent Black','Transparent White']},
{n:'Pro Acryl Expansion Set #3',b:'Pro Acryl',g:'M',
 p:['Turquoise','Grey Blue','Blue Black','Black Green','Bright Pale Green','Burnt Sienna','Pale Yellow','Dark Golden Brown','Faded Plum']},
{n:'Pro Acryl Expansion Set #4',b:'Pro Acryl',g:'M',
 p:['Khaki','Yellow Green','Faded Green','Bright Jade','Dark Flesh','Burgundy','Plum','Pink','Warm Yellow','Warm Flesh','Warm Grey','Neutral Grey']},
{n:'Pro Acryl Expansion Set Metallics',b:'Pro Acryl',g:'X',
 p:['Silver','Light Bronze','Copper','Rich Gold','White Gold','Dark Silver','Bright Gold','Bronze','Metallic Medium']},
{n:'Pro Acryl Fluorescents Set',b:'Pro Acryl',g:'F',
 p:['Fluorescent Red','Fluorescent Orange','Fluorescent Yellow','Fluorescent Green','Fluorescent Purple','Fluorescent Pink']},
{n:'Pro Acryl Intro Set',b:'Pro Acryl',g:'MXW',x:'plus a black brush-on primer and 3 brushes',
 p:['Bold Titanium White','Coal Black','Burnt Red','Dark Grey Blue','Dark Golden Brown','Yellow Green','Tan Flesh','Yellow Ochre','Silver','Burnt Orange','Black Wash']},
// Pro Acryl Mega Set (online only): Monument's description lists Base Set + Expansions 1, 3, 4 + Metallics + Brown, Black and Flesh Wash.
{n:'Pro Acryl Mega Set',b:'Pro Acryl',g:'MXW',x:'sold online only',
 p:['Bold Titanium White','Coal Black','Bold Pyrrole Red','Green','Blue','Golden Yellow','Orange','Burnt Red','Mahogany','Purple','Magenta','Sky Blue','Faded Ultramarine','Dark Grey Blue','Bright Warm Grey','Dark Warm Grey','Golden Brown','Light Umber','Dark Umber','Camo Green','Jade','Bright Ivory','Ivory','Tan Flesh','Dark Purple','Dark Blue','Burnt Orange','Yellow Ochre','Dark Neutral Grey','Bright Neutral Grey','Black Brown','Shadow Flesh','Olive Flesh','Pale Pink','Bright Yellow Green','Dark Camo Green','Turquoise','Grey Blue','Blue Black','Black Green','Bright Pale Green','Burnt Sienna','Pale Yellow','Dark Golden Brown','Faded Plum','Khaki','Yellow Green','Faded Green','Bright Jade','Dark Flesh','Burgundy','Plum','Pink','Warm Yellow','Warm Flesh','Warm Grey','Neutral Grey','Silver','Light Bronze','Copper','Rich Gold','White Gold','Dark Silver','Bright Gold','Bronze','Metallic Medium','Brown Wash','Black Wash','Flesh Wash']},
{n:'Pro Acryl Expert Acrylics Set #1',b:'Pro Acryl',g:'E',
 p:['Titanium White','Primary Yellow','Nickel Azo Yellow','Pyrrole Orange','Pyrrole Red','Primary Magenta','Burnt Sienna','Burnt Umber','Primary Cyan','Prussian Blue','Permanent Green Light','Sap Green','Sepia','Dioxazine Violet','Payne’s Grey','Carbon Black']},
{n:'Pro Acryl Expert Acrylics Set #2',b:'Pro Acryl',g:'E',
 p:['Chrome Oxide Green','Red Oxide Tint','Phthalo Turquoise Light','Quinacridone Magenta','Arylide Yellow Deep','Alizarin Crimson Hue']},
{n:'Pro Acryl Signature Series Set 1 (Vince Venturella)',b:'Pro Acryl',g:'M',
 p:['Dark Jade','Payne’s Grey','Royal Purple','White Blue','Beige Red','Dark Yellow Green']},
{n:'Pro Acryl Signature Series Set 2 (Ninjon)',b:'Pro Acryl',g:'M',
 p:['Dark Ivory','Dark Warm Flesh','Warm Brown','Dark Magenta','Dark Plum','Red Grey']},
{n:'Pro Acryl Signature Series Set 3 (Ben Komets)',b:'Pro Acryl',g:'M',
 p:['Dark Sea Ben','Petroleum Brown','Dark Burgundy','Green Oxide','Advanced Flesh Tone','Heavy Warm White']},
{n:'Pro Acryl Signature Series Set 4 (Matt Cexwish)',b:'Pro Acryl',g:'MX',
 p:['Dark Crimson','Dark Emerald','Heavy Titanium White','Brown Grey','Bone','Dark Bronze']},
{n:'Pro Acryl Signature Series Set 5 (Flameon Miniatures)',b:'Pro Acryl',g:'M',
 p:['Dark Green Brown','Dark Orange Brown','Orange Brown','Caramel Brown','Bright Yellow Ochre','Bright Pale Yellow']},
{n:'Pro Acryl Signature Series Set 6 (Rogue Hobbies)',b:'Pro Acryl',g:'MX',
 p:['Orange Red','Dark Hot Pink','Bright Green','Dark Turquoise','Ultramarine','Bismuth Yellow']},
{n:'Pro Acryl AdeptiCon Paint Set (Spray Team)',b:'Pro Acryl',g:'MWX',
 p:['Red Oxide','Orange Oxide','Satin Black','Drab Brown','Bright Shadow Flesh','Magnesium']},
{n:'Pro Acryl AMP Colors Cosmic Paint Set #1',b:'Pro Acryl',g:'MW',
 p:['Cool Grey','Black Red','Dark Navy Blue','Beige Grey','Orange Yellow','Peach Flesh','Bright Green Blue','Magenta Wash','Petroleum Brown Wash']},
{n:'Pro Acryl AMP Colors Cosmic Paint Set #2',b:'Pro Acryl',g:'MWX',
 p:['Slate Grey','Red Orange','Burnt Umber','Green Brown','Bright Brown Grey','Grey Green','Steel','Brown Grey Wash','Payne’s Grey Wash']},
{n:'Pro Acryl 1-Step Set Three',b:'Pro Acryl',g:'1',
 p:['Dark Golden Brown','Khaki','Burnt Orange','Camo Green','Dark Plum','Faded Lavender','Dark Grey Blue','Jade','Bright Brown Grey','Tan Flesh','Magenta','Faded Green']},
{n:'AK Quick Gen Winter Blue Soldiers',b:'AK Interactive',c:'AK17524',g:'K',x:'Limited edition',
 p:['Wolf Blue Grey','Dirty Yellow','Space Red','Old Gold']},
{n:'AK Quick Gen German Uniforms WWII',b:'AK Interactive',c:'AK17501',g:'K',x:'Recommended for Bolt Action',
 p:['Field Grey','Black','German Grey']},
{n:'AK Quick Gen DAK Uniforms WWII',b:'AK Interactive',c:'AK17502',g:'K',x:'Recommended for Bolt Action',
 p:['Dak Green','Desert Sand','Leather']},
{n:'AK Quick Gen British Uniforms WWII',b:'AK Interactive',c:'AK17503',g:'K',x:'Recommended for Bolt Action',
 p:['British Uniform','Desert Sand','Camel Brown']},
{n:'AK Quick Gen Soviet Uniforms WWII',b:'AK Interactive',c:'AK17504',g:'K',x:'Recommended for Bolt Action',
 p:['Russian Uniform','Russian Blue','Brown Black']},
{n:'AK Quick Gen Human Flesh',b:'AK Interactive',c:'AK17506',g:'K',
 p:['Pink Flesh','Reddish Flesh','Human Flesh','Dark Flesh']},
{n:'AK Quick Gen Green Skins',b:'AK Interactive',c:'AK17507',g:'K',
 p:['Rotten Green','Orc Flesh','Dark Steel','Leather']},
{n:'AK Quick Gen Zombies',b:'AK Interactive',c:'AK17508',g:'K',
 p:['Purple Flesh','Necromancer Purple','Putrid White','Vampire Flesh']},
{n:'AK Quick Gen Demons',b:'AK Interactive',c:'AK17509',g:'K',
 p:['Demon Purple','Orange','Infernal Red','Blue Black']},
{n:'AK Quick Gen Dwarfs',b:'AK Interactive',c:'AK17510',g:'K',
 p:['Turquoise Blue','Dwarf Flesh','Grey Shadow','Dark Leather']},
{n:'AK Quick Gen Skeletons',b:'AK Interactive',c:'AK17511',g:'K',
 p:['White Shadow','Brown Black','Bone Brown','Light Leather']},
{n:'AK Quick Gen Elves',b:'AK Interactive',c:'AK17512',g:'K',
 p:['Light Yellow','Turquoise Green','Vivid Flesh','Light Grey Shadow']},
{n:'AK Quick Gen Forest and Jungle',b:'AK Interactive',c:'AK17513',g:'K',
 p:['Forest Green','Leaf Green','Wood']},
{n:'AK Quick Gen Desert',b:'AK Interactive',c:'AK17514',g:'K',
 p:['Orange Brown','Camel Brown','Desert Yellow']},
{n:'AK Quick Gen Dark Soldiers',b:'AK Interactive',c:'AK17515',g:'K',
 p:['Black','Night Blood','Soft Black','Dark Steel']},
{n:'AK Quick Gen Blue Soldiers',b:'AK Interactive',c:'AK17516',g:'K',
 p:['Power Blue','Ultramarine Blue','Space Red','Gold']},
{n:'AK Quick Gen Green Soldiers',b:'AK Interactive',c:'AK17517',g:'K',
 p:['Space Green','Night Black','Dark Steel','Old Gold']},
{n:'AK Quick Gen Red Soldiers',b:'AK Interactive',c:'AK17518',g:'K',
 p:['Infernal Red','Black','Dark Steel','Bronze']},
{n:'AK Quick Gen Yellow Soldiers',b:'AK Interactive',c:'AK17519',g:'K',
 p:['Space Yellow','Space Red','Dirty Grey','Black']},
{n:'AK Quick Gen Creatures and Witches',b:'AK Interactive',c:'AK17520',g:'K',
 p:['Space Magenta','Turquoise Blue','White Shadow','Wood']},
{n:'AK Quick Gen Rocks',b:'AK Interactive',c:'AK17521',g:'K',
 p:['Strong Grey','Space Grey','Brown Black']},
{n:'AK Quick Gen Metallic Colors',b:'AK Interactive',c:'AK17522',g:'K',
 p:['Gold','Copper','Dark Steel','Old Gold','Bronze','Cold Steel']},
{n:'AK Quick Gen Purple Soldiers',b:'AK Interactive',c:'AK17523',g:'K',
 p:['Necromancer Purple','Pink Flesh','Space Green','Black']},
{n:'AK Quick Gen Quick Starter Set',b:'AK Interactive',c:'AK17525',g:'K',x:'plus Quick Gen Medium (AK17080) and a round brush',
 p:['Space Magenta','Warm Yellow','Vivid Green','Power Blue','Vivid Flesh','Infernal Red','Black','Dark Steel']},
{n:'AK The Inks: Primary Colors',b:'AK Interactive',c:'AK16021',g:'ǽ',p:['AK16002','AK16003','AK16006']},
{n:'AK The Inks: Secondary Colors',b:'AK Interactive',c:'AK16022',g:'ǽ',p:['AK16004','AK16008','AK16012']},
{n:'AK The Inks: Darkness',b:'AK Interactive',c:'AK16023',g:'ǽ',p:['AK16004','AK16005','AK16011']},
{n:'AK The Inks: Radiance & Fire',b:'AK Interactive',c:'AK16024',g:'ǽ',p:['AK16006','AK16012','AK16013']},
{n:'AK The Inks: Nature',b:'AK Interactive',c:'AK16025',g:'ǽ',p:['AK16008','AK16009','AK16014']},
{n:'AK The Inks: Materials',b:'AK Interactive',c:'AK16026',g:'ǽ',p:['AK16001','AK16007','AK16010']},
{n:'AK The Inks: Energy',b:'AK Interactive',c:'AK16027',g:'ǽ',p:['AK16042','AK16043','AK16044']},
{n:'AK The Inks: Magic',b:'AK Interactive',c:'AK16028',g:'ǽ',p:['AK16041','AK16045','AK16046']},
{n:'AK The Inks: Spell',b:'AK Interactive',c:'AK16029',g:'ǽ',p:['AK16051','AK16048','AK16050']},
{n:'AK The Inks: Elixir',b:'AK Interactive',c:'AK16030',g:'ǽ',p:['AK16052','AK16049','AK16054']},
{n:'AK The Inks: Timber',b:'AK Interactive',c:'AK16031',g:'ǽ',p:['AK16047','AK16053','AK16052']},
{n:'AK The Inks Special Box (full range)',b:'AK Interactive',c:'AK16055',g:'ǽ',p:['AK16001','AK16002','AK16003','AK16004','AK16005','AK16006','AK16007','AK16008','AK16009','AK16010','AK16011','AK16012','AK16013','AK16014','AK16041','AK16042','AK16043','AK16044','AK16045','AK16046','AK16047','AK16048','AK16049','AK16050','AK16051','AK16052','AK16053','AK16054']},
{n:'AK Master Acrylic Wash Set',b:'AK Interactive',c:'AK19300',g:'Ǿ',p:['AK19301','AK19302','AK19303','AK19304','AK19305','AK19306','AK19307','AK19308','AK19309','AK19310','AK19311','AK19312','AK19313','AK19314','AK19315','AK19316','AK19317','AK19318']},
{n:'AK Gouache Weathering Effects Set',b:'AK Interactive',c:'AKG25',g:'Ǽ',p:['AKG01','AKG02','AKG09','AKG10','AKG11','AKG12']},
{n:'AK Gouache Nature Weathering Effects Set',b:'AK Interactive',c:'AKG26',g:'Ǽ',p:['AKG03','AKG04','AKG05','AKG06','AKG07','AKG08']},
{n:'AK Quick Gen Quick Paint Set (36)',b:'AK Interactive',c:'AK17601',g:'K',x:'plus a flat brush and a round brush',
 p:['Space Magenta','Pink Flesh','Demon Purple','Space Yellow','Plague Yellow','Space Green','Leaf Green','Orc Flesh','Ice Blue','Night Blue','Ultramarine Blue','Turquoise Blue','Dwarf Flesh','Orange','Space Red','Vivid Flesh','Infernal Red','Bluish Grey','Strong Grey','Space Grey','Brown Black','Dark Leather','Black','Soft Black','Night Black','Leather','Orange Brown','Putrid White','Reddish Flesh','Human Flesh','Camel Brown','Light Leather','Dark Flesh','Vampire Flesh','Gold','Dark Steel']},
{n:'AK Quick Gen Quick Paint Set (72)',b:'AK Interactive',c:'AK17602',g:'K',x:'plus a flat brush and a round brush',
 p:['Space Magenta','Pink Flesh','Purple Flesh','Lavender','Necromancer Purple','Demon Purple','Dirty Yellow','Bile Yellow','Warm Orange','Warm Yellow','Space Yellow','Solar Yellow','Plague Yellow','Light Yellow','Jade Green','Spectral Green','Space Green','Vivid Green','Space Dark Green','Leaf Green','Forest Green','Rotten Green','Orc Flesh','Ice Blue','Night Blue','Power Blue','Ultramarine Blue','Spectral Blue','Turquoise Blue','Turquoise Green','Crimson Red','Dwarf Flesh','Orange','Space Red','Reddish Orange','Vivid Flesh','Infernal Red','Night Blood','Light Grey Shadow','Grey Shadow','Winter Grey','Bluish Grey','White Shadow','Strong Grey','Space Grey','Dirty Grey','Brown Black','Dark Leather','Black','Soft Black','Blue Black','Night Black','Leather','Orange Brown','Putrid White','Reddish Flesh','Human Flesh','Bone Brown','Camel Brown','Light Leather','Dark Flesh','Wood','Desert Yellow','Vampire Flesh','Gold','Copper','Dark Steel','Old Gold','Bronze','Cold Steel']},
// Quick Paint Combo: listed by code because Quick Gen and 3rd Gen both have a paint named Black.
{n:'AK Quick Paint Combo (Quick Gen + 3rd Gen)',b:'AK Interactive',c:'AK17603',g:'Kegj',x:'plus a flat, a round and a dry brush',
 p:['AK17001','AK17002','AK17003','AK17004','AK17005','AK17006','AK17007','AK17008','AK17009','AK17010','AK17011','AK17012','AK17013','AK17014','AK17015','AK17016','AK17017','AK17018','AK17019','AK17020','AK17021','AK17022','AK17023','AK17024','AK17025','AK17026','AK17027','AK17028','AK17029','AK17030','AK17031','AK17032','AK17033','AK17034','AK17035','AK17036','AK17037','AK17038','AK17039','AK17040','AK17041','AK17042','AK17043','AK17044','AK17045','AK17046','AK17047','AK17048','AK17049','AK17050','AK17051','AK17052','AK17053','AK17054','AK17055','AK17056','AK17057','AK17058','AK17059','AK17060','AK17061','AK17062','AK17063','AK17064','AK17065','AK17066','AK17067','AK17068','AK17069','AK17070','AK17071','AK17072','AK17073','AK17074','AK17075','AK17076','AK17077','AK17078','AK17079','AK11001','AK11004','AK11009','AK11029','AK11033','AK11036','AK11050','AK11052','AK11057','AK11069','AK11078','AK11088','AK11100','AK11109','AK11115','AK11122','AK11141','AK11161','AK11174','AK11185']},
{n:'AK Quick Gen Full Range',b:'AK Interactive',c:'AK17000',g:'K',x:'plus Quick Gen Medium (AK17080)',
 p:['Space Magenta','Pink Flesh','Purple Flesh','Lavender','Necromancer Purple','Demon Purple','Dirty Yellow','Bile Yellow','Warm Orange','Warm Yellow','Space Yellow','Solar Yellow','Plague Yellow','Light Yellow','Jade Green','Spectral Green','Space Green','Vivid Green','Space Dark Green','Leaf Green','Forest Green','Rotten Green','Orc Flesh','Ice Blue','Night Blue','Power Blue','Ultramarine Blue','Spectral Blue','Turquoise Blue','Turquoise Green','Crimson Red','Dwarf Flesh','Orange','Space Red','Reddish Orange','Vivid Flesh','Infernal Red','Night Blood','Light Grey Shadow','Grey Shadow','Winter Grey','Bluish Grey','White Shadow','Strong Grey','Space Grey','Dirty Grey','Brown Black','Dark Leather','Black','Soft Black','Blue Black','Night Black','Leather','Orange Brown','Putrid White','Reddish Flesh','Human Flesh','Bone Brown','Camel Brown','Light Leather','Dark Flesh','Wood','Desert Yellow','Vampire Flesh','Gold','Copper','Dark Steel','Old Gold','Bronze','Cold Steel','German Grey','Field Grey','Dak Green','US Olive Uniform','Ochre Green','British Uniform','Russian Uniform','Russian Blue','Desert Sand']},
{n:'AK Quick Gen U.S. Uniforms WWII',b:'AK Interactive',c:'AK17505',g:'K',x:'Recommended for Bolt Action',
 p:['US Olive Uniform','Ochre Green','Dark Leather']},
{n:'AK 3rd Gen Blue Armor',b:'AK Interactive',c:'AK1063',g:'egj',
 p:['AK11189','AK11182','AK11176','AK11168']},
{n:'AK 3rd Gen Green Plasma and Green Glowing Effects',b:'AK Interactive',c:'AK1064',g:'eg',
 p:['AK11146','AK11142','AK11048','AK11005']},
{n:'AK 3rd Gen Visceral Malformations',b:'AK Interactive',c:'AK1065',g:'ej',
 p:['AK11073','AK11084','AK11063','AK11060']},
{n:'AK 3rd Gen Frozen Flesh',b:'AK Interactive',c:'AK1066',g:'ej',
 p:['AK11173','AK11165','AK11174','AK11073']},
{n:'AK 3rd Gen Blue Plasma and Blue Glowing Effects',b:'AK Interactive',c:'AK1067',g:'ej',
 p:['AK11180','AK11177','AK11175','AK11131']},
{n:'AK 3rd Gen Magenta Plasma and Magenta Glowing Effects',b:'AK Interactive',c:'AK1068',g:'egj',
 p:['AK11096','AK11067','AK11065','AK11037']},
{n:'AK 3rd Gen Bones, Skeletons and Dead Army Effects',b:'AK Interactive',c:'AK1069',g:'eg',
 p:['AK11112','AK11125','AK11009','AK11004']},
{n:'AK 3rd Gen Eternal Darkness',b:'AK Interactive',c:'AK1070',g:'e',
 p:['AK11026','AK11096','AK11017','AK11008']},
{n:'AK 3rd Gen Fire Effects and Orange Energy Intensity',b:'AK Interactive',c:'AK1071',g:'eg',
 p:['AK11087','AK11078','AK11046','AK11036']},
{n:'AK 3rd Gen Lava Effects',b:'AK Interactive',c:'AK1072',g:'e',
 p:['AK11026','AK11095','AK11081','AK11043']},
{n:'AK 3rd Gen Non Metallic Metal Silver',b:'AK Interactive',c:'AK1073',g:'eg',
 p:['AK11190','AK11166','AK11174','AK11001']},
{n:'AK 3rd Gen Stone and Rock Effects',b:'AK Interactive',c:'AK1074',g:'e',
 p:['AK11007','AK11003','AK11019','AK11026']},
{n:'AK 3rd Gen Basic Skin Colors',b:'AK Interactive',c:'AK1075',g:'eg',
 p:['AK11093','AK11102','AK11055','AK11052']},
{n:'AK 3rd Gen Zombie Skin and Decomposed Flesh',b:'AK Interactive',c:'AK1076',g:'ej',
 p:['AK11073','AK11125','AK11058','AK11057']},
{n:'AK 3rd Gen Non Metallic Metal Gold',b:'AK Interactive',c:'AK1077',g:'e',
 p:['AK11098','AK11127','AK11042','AK11004']},
{n:'AK 3rd Gen Emeralds and Green Gems',b:'AK Interactive',c:'AK1078',g:'egj',
 p:['AK11160','AK11144','AK11131','AK11001']},
{n:'AK 3rd Gen Orcs and Green Models',b:'AK Interactive',c:'AK11600',g:'eg',
 p:['AK11133','AK11146','AK11142','AK11141','AK11147','AK11139']},
{n:'AK 3rd Gen Leather and Buckles',b:'AK Interactive',c:'AK11620',g:'egm',
 p:['AK11110','AK11078','AK11058','AK11026','AK11193','AK11210']},
{n:'AK 3rd Gen Flesh and Skin',b:'AK Interactive',c:'AK11621',g:'v',
 p:['AK11405','AK11404','AK11401','AK11402','AK11403','AK11406']},
{n:'AK 3rd Gen Panzer Crew Uniforms',b:'AK Interactive',c:'AK11622',g:'ev',
 p:['AK11029','AK11407','AK11021','AK11013','AK11062','AK11006']},
{n:'AK 3rd Gen Pea Dot Pattern / Dot44 (Erbsenmuster)',b:'AK Interactive',c:'AK11623',g:'gv',
 p:['AK11112','AK11408','AK11119','AK11411','AK11409','AK11410']},
{n:'AK 3rd Gen Splittertarnmuster Uniforms',b:'AK Interactive',c:'AK11624',g:'ev',
 p:['AK11414','AK11016','AK11033','AK11415','AK11419','AK11158']},
{n:'AK 3rd Gen Oak Leaf, Palm Tree and Plane Tree Patterns (Autumn/Winter)',b:'AK Interactive',c:'AK11625',g:'egv',
 p:['AK11418','AK11416','AK11017','AK11112','AK11417','AK11100']},
{n:'AK 3rd Gen Wehrmacht (Heer) Field Grey Uniforms',b:'AK Interactive',c:'AK11627',g:'ev',
 p:['AK11153','AK11425','AK11424','AK11025','AK11423','AK11426']},
{n:'AK 3rd Gen DAK Soldier Uniform Colors',b:'AK Interactive',c:'AK11628',g:'egv',
 p:['AK11109','AK11440','AK11116','AK11153','AK11427','AK11428']},
{n:'AK 3rd Gen WWI German Uniforms',b:'AK Interactive',c:'AK11629',g:'eg',
 p:['AK11153','AK11133','AK11135','AK11104','AK11040','AK11026']},
{n:'AK 3rd Gen Modern Desert Uniform Colors',b:'AK Interactive',c:'AK11630',g:'egv',
 p:['AK11003','AK11057','AK11418','AK11120','AK11435','AK11424']},
{n:'AK 3rd Gen IDF Uniform Colors',b:'AK Interactive',c:'AK11631',g:'eov',
 p:['AK11412','AK11147','AK11344','AK11436','AK11422','AK11418']},
{n:'AK 3rd Gen Woodland and Flecktarn Camouflage',b:'AK Interactive',c:'AK11632',g:'egv',
 p:['AK11411','AK11412','AK11418','AK11149','AK11114','AK11434']},
{n:'AK 3rd Gen WWII French Uniform Colors',b:'AK Interactive',c:'AK11633',g:'gv',
 p:['AK11427','AK11436','AK11435','AK11422','AK11111','AK11120']},
{n:'AK 3rd Gen WWII US Army Soldier Uniform Colors',b:'AK Interactive',c:'AK11634',g:'v',
 p:['AK11421','AK11422','AK11434','AK11433','AK11435','AK11436']},
{n:'AK 3rd Gen WWII Soviet Uniform Colors',b:'AK Interactive',c:'AK11635',g:'ev',
 p:['AK11159','AK11430','AK11429','AK11432','AK11431','AK11092']},
{n:'AK 3rd Gen German Dunkelgelb Modulation',b:'AK Interactive',c:'AK11640',g:'egjo',
 p:['AK11111','AK11124','AK11318','AK11037']},
{n:'AK 3rd Gen WWII British Uniform Colors',b:'AK Interactive',c:'AK11636',g:'ev',
 p:['AK11413','AK11126','AK11150','AK11434','AK11437','AK11058']},
{n:'AK 3rd Gen WWI French Uniforms',b:'AK Interactive',c:'AK11637',g:'egv',
 p:['AK11439','AK11162','AK11190','AK11110']},
{n:'AK 3rd Gen WWI British Uniforms',b:'AK Interactive',c:'AK11638',g:'gv',
 p:['AK11437','AK11438','AK11111','AK11110']},
{n:'AK 3rd Gen 4BO Russian Green Modulation',b:'AK Interactive',c:'AK11639',g:'eo',
 p:['AK11153','AK11159','AK11368','AK11374']},
{n:'AK 3rd Gen German Red Primer Modulation',b:'AK Interactive',c:'AK11641',g:'eg',
 p:['AK11108','AK11106','AK11102','AK11100']},
{n:'AK 3rd Gen German Panzer Grey Modulation',b:'AK Interactive',c:'AK11642',g:'e',
 p:['AK11026','AK11024','AK11019','AK11010']},
{n:'AK 3rd Gen US Olive Drab Modulation',b:'AK Interactive',c:'AK11643',g:'eo',
 p:['AK11339','AK11334','AK11151','AK11345']},
{n:'AK 3rd Gen WWI British Khaki Brown Modulation',b:'AK Interactive',c:'AK11644',g:'ego',
 p:['AK11111','AK11301','AK11122','AK11115']},
{n:'AK 3rd Gen German Standard Colors 1937-43',b:'AK Interactive',c:'AK11645',g:'o',
 p:['AK11315','AK11316','AK11372']},
{n:'AK 3rd Gen British Desert Colors 1940-43',b:'AK Interactive',c:'AK11646',g:'o',
 p:['AK11374','AK11375','AK11377','AK11378','AK11381','AK11382']},
{n:'AK 3rd Gen Vehicle and Tank Accessories',b:'AK Interactive',c:'AK11647',g:'egm',
 p:['AK11190','AK11194','AK11212','AK11109','AK11031','AK11092']},
{n:'AK 3rd Gen Middle East War Colors',b:'AK Interactive',c:'AK11648',g:'o',
 p:['AK11355','AK11352','AK11356','AK11354','AK11353']},
{n:'AK 3rd Gen AUSCAM Australian Disruptive Pattern Camouflage',b:'AK Interactive',c:'AK11649',g:'eo',
 p:['AK11348','AK11347','AK11028']},
{n:'AK 3rd Gen IDF AFV Colors',b:'AK Interactive',c:'AK11650',g:'o',
 p:['AK11352','AK11353','AK11354']},
{n:'AK 3rd Gen Afrika Korps Colors 1941-43',b:'AK Interactive',c:'AK11652',g:'o',
 p:['AK11331','AK11317','AK11327','AK11316','AK11313']},
{n:'AK 3rd Gen MERDC Camouflage Colors',b:'AK Interactive',c:'AK11653',g:'go',
 p:['AK11342','AK11335','AK11343','AK11344','AK11337','AK11346','AK11338','AK11001']},
{n:'AK 3rd Gen 1945 Panzer Colors',b:'AK Interactive',c:'AK11654',g:'o',
 p:['AK11318','AK11319','AK11309','AK11328','AK11330','AK11372']},
{n:'AK 3rd Gen Iraq and Afghanistan',b:'AK Interactive',c:'AK11655',g:'o',
 p:['AK11361','AK11362','AK11349','AK11326','AK11325','AK11323']},
{n:'AK 3rd Gen 1937-44 Panzer Colors',b:'AK Interactive',c:'AK11656',g:'o',
 p:['AK11315','AK11316','AK11318','AK11309','AK11310','AK11330']},
{n:'AK 3rd Gen WWII Soviet Tank Colors',b:'AK Interactive',c:'AK11657',g:'o',
 p:['AK11368','AK11369','AK11370','AK11387','AK11371','AK11372']},
{n:'Foundry Lemon Palette',b:'Wargames Foundry',c:'COL001',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Lemon 1A','Lemon 1B','Lemon 1C']},
{n:'Foundry Yellow Palette',b:'Wargames Foundry',c:'COL002',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Yellow 2A','Yellow 2B','Yellow 2C']},
{n:'Foundry Orange Palette',b:'Wargames Foundry',c:'COL003',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Orange 3A','Orange 3B','Orange 3C']},
{n:'Foundry Ochre Palette',b:'Wargames Foundry',c:'COL004',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Ochre 4A','Ochre 4B','Ochre 4C']},
{n:'Foundry Flesh Palette',b:'Wargames Foundry',c:'COL005',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Flesh 5A','Flesh 5B','Flesh 5C']},
{n:'Foundry Dusky Flesh Palette',b:'Wargames Foundry',c:'COL006',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Dusky Flesh 6A','Dusky Flesh 6B','Dusky Flesh 6C']},
{n:'Foundry Buff Leather Palette',b:'Wargames Foundry',c:'COL007',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Buff Leather 7A','Buff Leather 7B','Buff Leather 7C']},
{n:'Foundry Canvas Palette',b:'Wargames Foundry',c:'COL008',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Canvas 8A','Canvas 8B','Canvas 8C']},
{n:'Foundry Bone Yard Palette',b:'Wargames Foundry',c:'COL009',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Bone Yard 9A','Bone Yard 9B','Bone Yard 9C']},
{n:'Foundry Base Sand Palette',b:'Wargames Foundry',c:'COL010',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Base Sand 10A','Base Sand 10B','Base Sand 10C']},
{n:'Foundry Rawhide Palette',b:'Wargames Foundry',c:'COL011',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Rawhide 11A','Rawhide 11B','Rawhide 11C']},
{n:'Foundry Drab Palette',b:'Wargames Foundry',c:'COL012',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Drab 12A','Drab 12B','Drab 12C']},
{n:'Foundry Spearshaft Palette',b:'Wargames Foundry',c:'COL013',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Spearshaft 13A','Spearshaft 13B','Spearshaft 13C']},
{n:'Foundry Tan Palette',b:'Wargames Foundry',c:'COL014',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Tan 14A','Tan 14B','Tan 14C']},
{n:'Foundry Bright Red Palette',b:'Wargames Foundry',c:'COL015',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Bright Red 15A','Bright Red 15B','Bright Red 15C']},
{n:'Foundry Nipple Pink Palette',b:'Wargames Foundry',c:'COL016',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Nipple Pink 16A','Nipple Pink 16B','Nipple Pink 16C']},
{n:'Foundry Wine Stain Red Palette',b:'Wargames Foundry',c:'COL017',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Wine Stain Red 17A','Wine Stain Red 17B','Wine Stain Red 17C']},
{n:'Foundry Shadow Pink Palette',b:'Wargames Foundry',c:'COL018',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Shadow Pink 18A','Shadow Pink 18B','Shadow Pink 18C']},
{n:'Foundry Royal Purple Palette',b:'Wargames Foundry',c:'COL019',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Royal Purple 19A','Royal Purple 19B','Royal Purple 19C']},
{n:'Foundry Deep Blue Palette',b:'Wargames Foundry',c:'COL020',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Deep Blue 20A','Deep Blue 20B','Deep Blue 20C']},
{n:'Foundry Sky Blue Palette',b:'Wargames Foundry',c:'COL021',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Sky Blue 21A','Sky Blue 21B','Sky Blue 21C']},
{n:'Foundry Vivid Blue Palette',b:'Wargames Foundry',c:'COL022',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Vivid Blue 22A','Vivid Blue 22B','Vivid Blue 22C']},
{n:'Foundry Tomb Blue Palette',b:'Wargames Foundry',c:'COL023',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Tomb Blue 23A','Tomb Blue 23B','Tomb Blue 23C']},
{n:'Foundry Teal Blue Palette',b:'Wargames Foundry',c:'COL024',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Teal Blue 24A','Teal Blue 24B','Teal Blue 24C']},
{n:'Foundry Bright Green Palette',b:'Wargames Foundry',c:'COL025',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Bright Green 25A','Bright Green 25B','Bright Green 25C']},
{n:'Foundry Forest Green Palette',b:'Wargames Foundry',c:'COL026',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Forest Green 26A','Forest Green 26B','Forest Green 26C']},
{n:'Foundry Storm Green Palette',b:'Wargames Foundry',c:'COL027',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Storm Green 27A','Storm Green 27B','Storm Green 27C']},
{n:'Foundry Phlegm Green Palette',b:'Wargames Foundry',c:'COL028',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Phlegm Green 28A','Phlegm Green 28B','Phlegm Green 28C']},
{n:'Foundry Moss Palette',b:'Wargames Foundry',c:'COL029',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Moss 29A','Moss 29B','Moss 29C']},
{n:'Foundry Raw Linen Palette',b:'Wargames Foundry',c:'COL030',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Raw Linen 30A','Raw Linen 30B','Raw Linen 30C']},
{n:'Foundry Granite Palette',b:'Wargames Foundry',c:'COL031',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Granite 31A','Granite 31B','Granite 31C']},
{n:'Foundry Slate Grey Palette',b:'Wargames Foundry',c:'COL032',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Slate Grey 32A','Slate Grey 32B','Slate Grey 32C']},
{n:'Foundry Arctic Grey Palette',b:'Wargames Foundry',c:'COL033',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Arctic Grey 33A','Arctic Grey 33B','White 33C']},
{n:'Foundry Charcoal Black Palette',b:'Wargames Foundry',c:'COL034',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Black 34A','Charcoal Black 34B','Charcoal Black 34C']},
{n:'Foundry Armour Palette',b:'Wargames Foundry',c:'COL035',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Chainmail 35A','Armour 35B','Spearpoint 35C']},
{n:'Foundry Gold Palette',b:'Wargames Foundry',c:'COL036',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Brazen 36A','Gold 36B','Shiny 36C']},
{n:'Foundry Terracotta Palette',b:'Wargames Foundry',c:'COL037',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Terracotta 37A','Terracotta 37B','Terracotta 37C']},
{n:'Foundry Scarlet Palette',b:'Wargames Foundry',c:'COL038',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Scarlet 38A','Scarlet 38B','Scarlet 38C']},
{n:'Foundry Storm Blue Palette',b:'Wargames Foundry',c:'COL039',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Storm Blue 39A','Storm Blue 39B','Storm Blue 39C']},
{n:'Foundry Violet Palette',b:'Wargames Foundry',c:'COL040',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Violet 40A','Violet 40B','Violet 40C']},
{n:'Foundry Bright Bottle Green Palette',b:'Wargames Foundry',c:'COL041',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Bright Bottle Green 41A','Bright Bottle Green 41B','Bright Bottle Green 41C']},
{n:'Foundry Bay Brown Palette',b:'Wargames Foundry',c:'COL042',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Bay Brown 42A','Bay Brown 42B','Bay Brown 42C']},
{n:'Foundry Burnished Copper Palette',b:'Wargames Foundry',c:'COL043',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Burnished Copper 43A','Burnished Copper 43B','Burnished Copper 43C']},
{n:'Foundry Burning Gold Palette',b:'Wargames Foundry',c:'COL044',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Burning Gold 44A','Burning Gold 44B','Burning Gold 44C']},
{n:'Foundry Deep Brown Leather Palette',b:'Wargames Foundry',c:'COL045',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Deep Brown Leather 45A','Deep Brown Leather 45B','Deep Brown Leather 45C']},
{n:'Foundry Cadaverous Green Palette',b:'Wargames Foundry',c:'COL046',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Cadaverous Green 46A','Cadaverous Green 46B','Cadaverous Green 46C']},
{n:'Foundry Chestnut Palette',b:'Wargames Foundry',c:'COL053',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Chestnut 53A','Chestnut 53B','Chestnut 53C']},
{n:'Foundry Conker Brown Palette',b:'Wargames Foundry',c:'COL054',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Conker Brown 54A','Conker Brown 54B','Conker Brown 54C']},
{n:'Foundry Butter Fudge Palette',b:'Wargames Foundry',c:'COL055',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Butter Fudge 55A','Butter Fudge 55B','Butter Fudge 55C']},
{n:'Foundry Palomino Palette',b:'Wargames Foundry',c:'COL056',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Palomino 56A','Palomino 56B','Palomino 56C']},
{n:'Foundry Stone Palette',b:'Wargames Foundry',c:'COL057',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Stone 57A','Stone 57B','Stone 57C']},
{n:'Foundry Deep Mauve Palette',b:'Wargames Foundry',c:'COL058',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Deep Mauve 58A','Deep Mauve 58B','Deep Mauve 58C']},
{n:'Foundry Madder Red Palette',b:'Wargames Foundry',c:'COL060',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Madder Red 60A','Madder Red 60B','Madder Red 60C']},
{n:'Foundry Peaty Brown Palette',b:'Wargames Foundry',c:'COL061',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Peaty Brown 61A','Peaty Brown 61B','Peaty Brown 61C']},
{n:'Foundry Night Sky Palette',b:'Wargames Foundry',c:'COL062',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Night Sky 62A','Night Sky 62B','Night Sky 62C']},
{n:'Foundry Quagmire Palette',b:'Wargames Foundry',c:'COL063',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Quagmire 63A','Quagmire 63B','Quagmire 63C']},
{n:'Foundry Deep Maroon Palette',b:'Wargames Foundry',c:'COL064',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Deep Maroon 64A','Deep Maroon 64B','Deep Maroon 64C']},
{n:'Foundry French Blue Palette',b:'Wargames Foundry',c:'COL065',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['French Blue 65A','French Blue 65B','French Blue 65C']},
{n:'Foundry Prussian Blue Palette',b:'Wargames Foundry',c:'COL066',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Prussian Blue 66A','Prussian Blue 66B','Prussian Blue 66C']},
{n:'Foundry Austrian White Palette',b:'Wargames Foundry',c:'COL067',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Austrian White 67A','Austrian White 67B','Austrian White 67C']},
{n:'Foundry British Redcoat Palette',b:'Wargames Foundry',c:'COL068',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['British Redcoat 68A','British Redcoat 68B','British Redcoat 68C']},
{n:'Foundry Russian Green Palette',b:'Wargames Foundry',c:'COL069',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Russian Green 69A','Russian Green 69B','Russian Green 69C']},
{n:'Foundry French Dragoon Green Palette',b:'Wargames Foundry',c:'COL070',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['French Dragoon Green 70A','French Dragoon Green 70B','French Dragoon Green 70C']},
{n:'Foundry French Chasseur A Cheval Green Palette',b:'Wargames Foundry',c:'COL071',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['French Chasseur A Cheval Green 71A','French Chasseur A Cheval Green 71B','French Chasseur A Cheval Green 71C']},
{n:'Foundry Musket Stock Brown Palette',b:'Wargames Foundry',c:'COL072',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Musket Stock Brown 72A','Musket Stock Brown 72B','Musket Stock Brown 72C']},
{n:'Foundry Bavarian Cornflower Blue Palette',b:'Wargames Foundry',c:'COL073',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Bavarian Cornflower Blue 73A','Bavarian Cornflower Blue 73B','Bavarian Cornflower Blue 73C']},
{n:'Foundry British Royal Blue Palette',b:'Wargames Foundry',c:'COL074',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['British Royal Blue 74A','British Royal Blue 74B','British Royal Blue 74C']},
{n:'Foundry British Blue Grey Palette',b:'Wargames Foundry',c:'COL075',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['British Blue Grey 75A','British Blue Grey 75B','British Blue Grey 75C']},
{n:'Foundry French Hussar Sky Blue Palette',b:'Wargames Foundry',c:'COL076',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['French Hussar Sky Blue 76A','French Hussar Sky Blue 76B','French Hussar Sky Blue 76C']},
{n:'Foundry German Early Field Grey Palette',b:'Wargames Foundry',c:'COL077',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['German Early Field Grey 77A','German Early Field Grey 77B','German Early Field Grey 77C']},
{n:'Foundry German Late Field Grey Palette',b:'Wargames Foundry',c:'COL078',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['German Late Field Grey 78A','German Late Field Grey 78B','German Late Field Grey 78C']},
{n:'Foundry Soviet Summer Tan Palette',b:'Wargames Foundry',c:'COL079',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Soviet Summer Tan 79A','Soviet Summer Tan 79B','Soviet Summer Tan 79C']},
{n:'Foundry Soviet Summer Drab Palette',b:'Wargames Foundry',c:'COL080',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Soviet Summer Drab 80A','Soviet Summer Drab 80B','Soviet Summer Drab 80C']},
{n:'Foundry Soviet Equipment Green Palette',b:'Wargames Foundry',c:'COL081',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Soviet Equipment Green 81A','Soviet Equipment Green 81B','Soviet Equipment Green 81C']},
{n:'Foundry Soviet Helmet Green Palette',b:'Wargames Foundry',c:'COL082',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Soviet Helmet Green 82A','Soviet Helmet Green 82B','Soviet Helmet Green 82C']},
{n:'Foundry German Splinter Brown Palette',b:'Wargames Foundry',c:'COL083',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['German Splinter Brown 83A','German Splinter Brown 83B','German Splinter Brown 83C']},
{n:'Foundry German Splinter Green Palette',b:'Wargames Foundry',c:'COL084',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['German Splinter Green 84A','German Splinter Green 84B','German Splinter Green 84C']},
{n:'Foundry German Splinter Tan Palette',b:'Wargames Foundry',c:'COL085',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['German Splinter Tan 85A','German Splinter Tan 85B','German Splinter Tan 85C']},
{n:'Foundry German Oak Leaf Orange Palette',b:'Wargames Foundry',c:'COL086',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['German Oak Leaf Orange 86A','German Oak Leaf Orange 86B','German Oak Leaf Orange 86C']},
{n:'Foundry German Pea Pattern Green Palette',b:'Wargames Foundry',c:'COL087',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['German Pea Pattern Green 87A','German Pea Pattern Green 87B','German Pea Pattern Green 87C']},
{n:'Foundry German Pea Pattern Tan Palette',b:'Wargames Foundry',c:'COL088',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['German Pea Pattern Tan 88A','German Pea Pattern Tan 88B','German Pea Pattern Tan 88C']},
{n:'Foundry British Equipment Tan Palette',b:'Wargames Foundry',c:'COL089',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['British Equipment Tan 89A','British Equipment Tan 89B','British Equipment Tan 89C']},
{n:'Foundry British Equipment Canvas Palette',b:'Wargames Foundry',c:'COL090',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['British Equipment Canvas 90A','British Equipment Canvas 90B','British Equipment Canvas 90C']},
{n:'Foundry British Blanco Green Palette',b:'Wargames Foundry',c:'COL091',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['British Blanco Green 91A','British Blanco Green 91B','British Blanco Green 91C']},
{n:'Foundry American Tan Palette',b:'Wargames Foundry',c:'COL092',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['American Tan 92A','American Tan 92B','American Tan 92C']},
{n:'Foundry American Green Palette',b:'Wargames Foundry',c:'COL093',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['American Green 93A','American Green 93B','American Green 93C']},
{n:'Foundry American Olive Green Palette',b:'Wargames Foundry',c:'COL094',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['American Olive Green 94A','American Olive Green 94B','American Olive Green 94C']},
{n:'Foundry Soviet Winter Brown Palette',b:'Wargames Foundry',c:'COL095',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Soviet Winter Brown 95A','Soviet Winter Brown 95B','Soviet Winter Brown 95C']},
{n:'Foundry Soviet Winter Green Palette',b:'Wargames Foundry',c:'COL096',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Soviet Winter Green 96A','Soviet Winter Green 96B','Soviet Winter Green 96C']},
{n:'Foundry British Denison Brown Palette',b:'Wargames Foundry',c:'COL097',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['British Denison Brown 97A','British Denison Brown 97B','British Denison Brown 97C']},
{n:'Foundry British Denison Green Palette',b:'Wargames Foundry',c:'COL098',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['British Denison Green 98A','British Denison Green 98B','British Denison Green 98C']},
{n:'Foundry British Denison Tan Palette',b:'Wargames Foundry',c:'COL099',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['British Denison Tan 99A','British Denison Tan 99B','British Denison Tan 99C']},
{n:'Foundry British Uniform Brown Palette',b:'Wargames Foundry',c:'COL100',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['British Uniform Brown 100A','British Uniform Brown 100B','British Uniform Brown 100C']},
{n:'Foundry Equipment Black Palette',b:'Wargames Foundry',c:'COL101',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Equipment Black 101A','Equipment Black 101B','Equipment Black 101C']},
{n:'Foundry Red Oxide Palette',b:'Wargames Foundry',c:'COL102',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Red Oxide 102A','Red Oxide 102B','Red Oxide 102C']},
{n:'Foundry Bronze Barrel Palette',b:'Wargames Foundry',c:'COL103',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Bronze Barrel 103A','Bronze Barrel 103B','Bronze Barrel 103C']},
{n:'Foundry Gun Metal Palette',b:'Wargames Foundry',c:'COL104',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Gun Metal 104A','Gun Metal 104B','Gun Metal 104C']},
{n:'Foundry Blackened Barrel Palette',b:'Wargames Foundry',c:'COL105',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Blackened Barrel 105A','Blackened Barrel 105B','Blackened Barrel 105C']},
{n:'Foundry Prussian Gun Mid Blue Palette',b:'Wargames Foundry',c:'COL106',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Prussian Gun Mid Blue 106A','Prussian Gun Mid Blue 106B','Prussian Gun Mid Blue 106C']},
{n:'Foundry Austrian Gun Ochre Palette',b:'Wargames Foundry',c:'COL107',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Austrian Gun Ochre 107A','Austrian Gun Ochre 107B','Austrian Gun Ochre 107C']},
{n:'Foundry British Gun Grey Palette',b:'Wargames Foundry',c:'COL108',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['British Gun Grey 108A','British Gun Grey 108B','British Gun Grey 108C']},
{n:'Foundry French Gun Olive Green Palette',b:'Wargames Foundry',c:'COL109',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['French Gun Olive Green 109A','French Gun Olive Green 109B','French Gun Olive Green 109C']},
{n:'Foundry Russian Gun Apple Green Palette',b:'Wargames Foundry',c:'COL110',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Russian Gun Apple Green 110A','Russian Gun Apple Green 110B','Russian Gun Apple Green 110C']},
{n:'Foundry Union Blue Palette',b:'Wargames Foundry',c:'COL111',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Union Blue 111A','Union Blue 111B','Union Blue 111C']},
{n:'Foundry Union Trouser Blue Palette',b:'Wargames Foundry',c:'COL112',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Union Trouser Blue 112A','Union Trouser Blue 112B','Union Trouser Blue 112C']},
{n:'Foundry Rich Butternut Palette',b:'Wargames Foundry',c:'COL115',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Rich Butternut 115A','Rich Butternut 115B','Rich Butternut 115C']},
{n:'Foundry Drab Butternut Palette',b:'Wargames Foundry',c:'COL116',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Drab Butternut 116A','Drab Butternut 116B','Drab Butternut 116C']},
{n:'Foundry Confederate Grey Palette',b:'Wargames Foundry',c:'COL117',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Confederate Grey 117A','Confederate Grey 117B','Confederate Grey 117C']},
{n:'Foundry Rebel Grey Palette',b:'Wargames Foundry',c:'COL118',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Rebel Grey 118A','Rebel Grey 118B','Rebel Grey 118C']},
{n:'Foundry South American Flesh Palette',b:'Wargames Foundry',c:'COL119',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['South American Flesh 119A','South American Flesh 119B','South American Flesh 119C']},
{n:'Foundry Native American Flesh Palette',b:'Wargames Foundry',c:'COL120',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Native American Flesh 120A','Native American Flesh 120B','Native American Flesh 120C']},
{n:'Foundry Dark African Flesh Palette',b:'Wargames Foundry',c:'COL121',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Dark African Flesh 121A','Dark African Flesh 121B','Dark African Flesh 121C']},
{n:'Foundry East Asian Flesh Palette',b:'Wargames Foundry',c:'COL122',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['East Asian Flesh 122A','East Asian Flesh 122B','East Asian Flesh 122C']},
{n:'Foundry Near Eastern Flesh Palette',b:'Wargames Foundry',c:'COL123',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Near Eastern Flesh 123A','Near Eastern Flesh 123B','Near Eastern Flesh 123C']},
{n:'Foundry North African Flesh Palette',b:'Wargames Foundry',c:'COL124',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['North African Flesh 124A','North African Flesh 124B','North African Flesh 124C']},
{n:'Foundry Mediterranean Flesh Palette',b:'Wargames Foundry',c:'COL125',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Mediterranean Flesh 125A','Mediterranean Flesh 125B','Mediterranean Flesh 125C']},
{n:'Foundry African Flesh Palette',b:'Wargames Foundry',c:'COL126',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['African Flesh 126A','African Flesh 126B','African Flesh 126C']},
{n:'Foundry Expert Flesh Palette',b:'Wargames Foundry',c:'COL127',g:'ȝȞ',src:'https://www.wargamesfoundry.com/collections/paint',
 p:['Expert Flesh 127A','Expert Flesh 127B','Expert Flesh 127C','Expert Flesh 127D','Expert Flesh 127E','Expert Flesh 127F']},
{n:'Two Thin Coats Starter Paint Set',b:'Two Thin Coats',g:'HNOJqzr',x:'Christmas limited edition',
 p:['Sanguine Scarlet','Skulker Yellow','Marine Blue','Fanatic Orange','Emerald Green','Amethyst Rayne','Doom Death Black','White Star','Scorched Earth','Sir Coates Silver',"Dragon's Gold",'Battle Mud Wash']},
{n:'Two Thin Coats Dark Arts',b:'Two Thin Coats',c:'TWC-TRA-35001',g:'ȘșȚ',x:'29 of 30 (Ancient Brass not listed yet)',src:'https://sarissa-precision.com/products/dark-arts-paint-set',
 p:['Blood Red Sky','Flayer Red','Diablo Red','Archon Orange','Pustule Ochre','Abhorrent Ochre','Malign Yellow','Cultmaster Green','Betrayer Green','Diabolical Green','Crypt Grey','Altar Ivory','Grindhouse Orange','Masque Flesh','Noir Brown','Cinderborn Brown','Dystopian Dust','Blight Cream','Divination White','Animus Black','Cherubic White','Old Brown Metal','Ironclad Silver','Brown Ink','Warm Brown Ink','Deep Red Ink','Tobacco Ink','Black Ink','White Ink']},
{n:'Two Thin Coats Wave 1',b:'Two Thin Coats',g:'HNOJqzr',
 p:['Berserker Red','Sanguine Scarlet','Demon Red','Dark Sun Yellow','Skulker Yellow','Yellow Flame','Marine Blue','Elysium Blue','Celestial Blue','Rust Orange','Fanatic Orange','Orange Flare','Wyvern Green','Emerald Green','Ethereal Green','Amethyst Rayne',"Sorcerer's Cloak",'Runic Purple','Doom Death Black','Death Reaper','Dungeon Stone Grey','Wizard Grey','Carcharodon Grey','White Star','Barbarian Brawn','Dwarven Skin','Elven Skin','Cuirass Leather','Boar Hide','Fur Cloak','Dragon Fang','Skeleton Legion','Vampire Fang','Griffon Claw','Ivory Tusk','Trooper White','Dust Bowl','Sandstone','Temple Stone','Sir Coates Silver','Plate Armour','Mythril Blade','Spartan Bronze',"Dragon's Gold",'Glistening Gold','Royal Cloak','Sword Hilt Burgundy','Glistening Gums','Cold Corpse Blue','Wolf Grey','Gravestone Blue','Scorched Earth','Ancient Forest','Wasteland Brown','Oblivion Black Wash','Battle Mud Wash','Flesh Wash','Orc Flesh Wash','Necrosis Green Wash','Archaic Sepia Wash']},
{n:'Two Thin Coats Wave 2',b:'Two Thin Coats',g:'HNOJqzr',
 p:['Perisher Pink','Hot Pink','Neo Pink','Dread Red','Asmodeus Red','Evil Eye Red','Sentient Turquoise','Cursed Blue','Ray Gun Glow','Abyss Blue','Witching Hour Blue','Leviathan Blue','Orc Hide','Goblinoid Green','Troll Snot Green','Field Grey','Ranger Cloak','Kobold Grey','Fury Green','Gung-Ho Green','Green Beret','Hydra Green','Jade Green','Ghoul Green','Ashen Grey','Eidolon Grey','Rodent Grey','Noble Steed Brown','Dry Rust Brown','Satyr Brown','Gyzmo Fur','Manticore Ochre','Cerberus Brown','Argonaut Skin','Kronos Flesh','Ares Flesh','Druid Flesh','Paladin Flesh','Bard Skin','Hellspawn Red','Craven Yellow','Gigawatt Blue','Flaming Forge Orange','Talisman Green','Amulet Purple','Dwarven Iron','Battle Axe Brass','Steampunk Copper','Overlord Brass','Top Brass','Platinum Crown','Red Glaze','Yellow Glaze','Blue Glaze','Orange Glaze','Green Glaze','Purple Glaze','Hellion Red Wash','Tempest Blue Wash','Magi Purple Wash']},
{n:'Two Thin Coats Wave 3',b:'Two Thin Coats',g:'HNOJqzr',x:'plus Satin Varnish and Gloss Varnish',
 p:['Amphora Red','Emperor Red','Centurion Red','Red Rage','Apocalypse Sky','Inferno Orange','Panzer Yellow','Flak Gun Yellow','Ambush Yellow','Serpent Eye Yellow','Sun Bleach Yellow','Twin Suns Yellow','War Master Green','Traitor Green','Legion Green','Contagion Green','Zombie Rot','Pestilence Green','Oxidation Green','Antiquity Green','Mythic Turquoise','Eldar Robe','Relic Blue','Seafarer Blue','Faust Blue','Shadow Blue','Frost Blue','Von Evile Purple','Enchantress Purple','Spectral Purple','Incubus Purple','Enticing Purple','Decadent Purple','Scabbard Brown','Boot Strap Brown','Vambrace Brown','Cyber Pink','Elixir Green','Solar Flare','Ion Blue','Septic Green','Pale Skin','Scarab Red','Omega Blue','Enchantment Blue',"Emperor's Purple",'Carapace Green','Fire Opal','Ancient Gold','Doom Metal','Chaos Bronze','Blue Steel','Heirloom Gold',"Bitz O'Tin",'Smoke Grey Wash','Hazard Yellow Wash','Aztec Turquoise Wash','Bone Wash']},
{n:'TurboShift Starter Set',b:'Turbo Dork',g:'DIQ',
 p:['Ground Is Lava','3D Glasses','Dark Net','Ice To Never','Miami Sunset']},
{n:'Metallics Starter Set',b:'Turbo Dork',g:'DIQ',
 p:['Redrum','Gordian Knot','Cool Ranch','Silver Fox','Bullion']},
{n:'ZeniShift Starter Set',b:'Turbo Dork',g:'DIQ',
 p:['Bubblegum Crisis','Fae Wylds','Hemogoblin','Midnight City','Prism Power','Romeo/Juliet','Twin Sons']},
{n:'Overdrive Metallics Box 1',b:'Turbo Dork',g:'DIQǨǩ',
 p:['Sunburst','Minty Fresh','Knight Night','New Game Plus','Violet Tendencies']},
{n:'Overdrive Metallics Box 2',b:'Turbo Dork',g:'DIQǨǩ',
 p:['Sandstorm','Oxidaze','Lead Balloon','Gilty Pleasure','Krillionaire']},
{n:'Overdrive TurboShifts Box 1',b:'Turbo Dork',g:'DIQǨǩ',
 p:['Viridian Seas','Heatwave','Selkie','Draconic Tonic','Jabberwonky']},
{n:'Overdrive TurboShifts Box 2',b:'Turbo Dork',g:'DIQǨǩ',
 p:['Data Stream','Firewatch','Warm Wishes','Rockafire','Zero Chill']},
{n:'Everything Overdrive Bundle',b:'Turbo Dork',g:'DIQǨǩ',
 p:['Sunburst','Minty Fresh','Knight Night','New Game Plus','Violet Tendencies','Sandstorm','Oxidaze','Lead Balloon','Gilty Pleasure','Krillionaire','Viridian Seas','Heatwave','Selkie','Draconic Tonic','Jabberwonky','Data Stream','Firewatch','Warm Wishes','Rockafire','Zero Chill']},
{n:'All the TurboShifts Bundle',b:'Turbo Dork',g:'DIQǨǩ',
 p:['3D Glasses','4D Glasses','Afterburner','Blue Raspberry','Cloud Nine','Cold Open','Crystal Cavern','Cyberia','Dark Net','Dark Ritual','Dream On','Electrum','Forrest Flux','Galaxia','Grave Robber','Ground Is Lava','Ice To Never','Laserface','Let Them Eat Cake','Leviathan','Lunar Eclipse','Miami Sunset','Molten Mantle','Motherlode','Peacock','Radium','Rainbow Roll','Scarab','Shell Shocked','Shifting Sands','Skyrat','Sugar Rush','Wavelength','Bubblegum Crisis','Fae Wylds','Hemogoblin','Midnight City','Prism Power','Romeo/Juliet','Twin Sons','Viridian Seas','Heatwave','Selkie','Draconic Tonic','Jabberwonky','Data Stream','Firewatch','Warm Wishes','Rockafire','Zero Chill']},
{n:'All the Metallics Bundle',b:'Turbo Dork',g:'DIQǨǩ',
 p:['Absinthe','All That Glitters','Appleseed','Bees Knees','Black Ice','Blue Steel','Box Wine','Bullion','Cartridge Family','Cool Ranch','Curacao','Da Ba Dee','Death By','Dork','Fahrenheit','Gold Rush','Gordian Knot','Hotline','Life On Mars','Maguro','Malum Malus','Multipass','Orange You Glad','Pearly Gates','People Eater','Pucker','Purl Grey','Red Queen','Redrum','Sakura','Silver Fox','Six Shooter','Sparkle Motion','Spicy Meatball','Summoning Sickness','Syringa','Taro','Tinstar','Turbo','Two Cents','Sunburst','Minty Fresh','Knight Night','New Game Plus','Violet Tendencies','Sandstorm','Oxidaze','Lead Balloon','Gilty Pleasure','Krillionaire']},
{n:'The Everything Bundle',b:'Turbo Dork',g:'DIQǨǩ',x:'plus Thinning Medium, 2 silicone palettes, mixing sticks and the Fauxlinsky brush set',
 p:['Absinthe','All That Glitters','Appleseed','Bees Knees','Black Ice','Blue Steel','Box Wine','Bullion','Cartridge Family','Cool Ranch','Curacao','Da Ba Dee','Death By','Dork','Fahrenheit','Gold Rush','Gordian Knot','Hotline','Life On Mars','Maguro','Malum Malus','Multipass','Orange You Glad','Pearly Gates','People Eater','Pucker','Purl Grey','Red Queen','Redrum','Sakura','Silver Fox','Six Shooter','Sparkle Motion','Spicy Meatball','Summoning Sickness','Syringa','Taro','Tinstar','Turbo','Two Cents','3D Glasses','4D Glasses','Afterburner','Blue Raspberry','Cloud Nine','Cold Open','Crystal Cavern','Cyberia','Dark Net','Dark Ritual','Dream On','Electrum','Forrest Flux','Galaxia','Grave Robber','Ground Is Lava','Ice To Never','Laserface','Let Them Eat Cake','Leviathan','Lunar Eclipse','Miami Sunset','Molten Mantle','Motherlode','Peacock','Radium','Rainbow Roll','Scarab','Shell Shocked','Shifting Sands','Skyrat','Sugar Rush','Wavelength','Bubblegum Crisis','Fae Wylds','Hemogoblin','Midnight City','Prism Power','Romeo/Juliet','Twin Sons','Sunburst','Minty Fresh','Knight Night','New Game Plus','Violet Tendencies','Sandstorm','Oxidaze','Lead Balloon','Gilty Pleasure','Krillionaire','Viridian Seas','Heatwave','Selkie','Draconic Tonic','Jabberwonky','Data Stream','Firewatch','Warm Wishes','Rockafire','Zero Chill']},
{n:'Turbo Dork x Pathfinder Series 1 Paint Set',b:'Turbo Dork',g:'DIQǨǩ',
 p:['Electrum','Gold Rush','Red Queen','Silver Fox','Midnight City']},
{n:'Turbo Dork x Starfinder Series 1 Paint Set',b:'Turbo Dork',g:'DIQǨǩ',
 p:['People Eater','Curacao','Tinstar','Afterburner','Prism Power']},
{n:'AK Real Colors 110 Colors for Aircraft',b:'AK Interactive',c:'RCS302',g:'Ź',x:'plus the 3 varnishes RC801-RC803',
 p:['RC804','RC805','RC806','RC808','RC809','RC810','RC811','RC812','RC813','RC815','RC816','RC818','RC819','RC820','RC821','RC822','RC823','RC826','RC888','RC889','RC890','RC891','RC895','RC897','RC898','RC899','RC900','RC901','RC902','RC903','RC904','RC905','RC906','RC907','RC908','RC909','RC910','RC911','RC912','RC913','RC914','RC915','RC916','RC917','RC918','RC919','RC920','RC921','RC922','RC923','RC924','RC925','RC926','RC927','RC928','RC929','RC930','RC931','RC932','RC933','RC934','RC935','RC936','RC937','RC938','RC939','RC940','RC941','RC942','RC943','RC944','RC945','RC946','RC947','RC948','RC949','RC950','RC951','RC952','RC953','RC954','RC955','RC956','RC957','RC958','RC959','RC960','RC961','RC962','RC963','RC964','RC965','RC966','RC967','RC968','RC969','RC970','RC971','RC972','RC973','RC974','RC975','RC976','RC977','RC978','RC979','RC980']},
{n:'AK Real Colors 68 Colors for AFV',b:'AK Interactive',c:'RCS301',g:'Ź',x:'plus the 3 varnishes RC801-RC803',
 p:['RC804','RC805','RC806','RC807','RC809','RC810','RC811','RC813','RC815','RC818','RC819','RC820','RC821','RC822','RC823','RC824','RC851','RC852','RC853','RC854','RC855','RC856','RC857','RC858','RC859','RC860','RC861','RC862','RC863','RC864','RC865','RC866','RC867','RC868','RC869','RC870','RC871','RC872','RC873','RC874','RC875','RC876','RC877','RC878','RC879','RC880','RC881','RC882','RC883','RC884','RC885','RC886','RC887','RC888','RC892','RC893','RC894','RC896','RC897','RC900','RC901','RC905','RC906','RC908','RC981']},
{n:'AK Real Colors US Army MERDC Camouflage Colors',b:'AK Interactive',g:'Ź',
 p:['RC905','RC906','RC896','RC894','RC981','RC900','RC893','RC891']},
{n:'AK 3rd Gen Acrylics Full Range (236 Generic Colors)',b:'AK Interactive',g:'egjmnŤ',x:'plus 3 effects (blood, corrosion, chipping) and 5 mediums',
 p:['AK11001','AK11002','AK11003','AK11004','AK11005','AK11006','AK11007','AK11008','AK11009','AK11010','AK11011','AK11012','AK11013','AK11014','AK11015','AK11016','AK11017','AK11018','AK11019','AK11020','AK11021','AK11022','AK11023','AK11024','AK11025','AK11026','AK11027','AK11028','AK11029','AK11030','AK11031','AK11032','AK11033','AK11034','AK11035','AK11036','AK11037','AK11038','AK11039','AK11040','AK11041','AK11042','AK11043','AK11044','AK11045','AK11046','AK11047','AK11048','AK11049','AK11050','AK11051','AK11052','AK11053','AK11054','AK11055','AK11056','AK11057','AK11058','AK11059','AK11060','AK11061','AK11062','AK11063','AK11064','AK11065','AK11066','AK11067','AK11068','AK11069','AK11070','AK11071','AK11072','AK11073','AK11074','AK11075','AK11076','AK11077','AK11078','AK11079','AK11080','AK11081','AK11082','AK11083','AK11084','AK11085','AK11086','AK11087','AK11088','AK11089','AK11090','AK11091','AK11092','AK11093','AK11094','AK11095','AK11096','AK11097','AK11098','AK11099','AK11100','AK11101','AK11102','AK11103','AK11104','AK11105','AK11106','AK11107','AK11108','AK11109','AK11110','AK11111','AK11112','AK11113','AK11114','AK11115','AK11116','AK11117','AK11118','AK11119','AK11120','AK11121','AK11122','AK11123','AK11124','AK11125','AK11126','AK11127','AK11128','AK11129','AK11130','AK11131','AK11132','AK11133','AK11134','AK11135','AK11136','AK11137','AK11138','AK11139','AK11140','AK11141','AK11142','AK11143','AK11144','AK11145','AK11146','AK11147','AK11148','AK11149','AK11150','AK11151','AK11152','AK11153','AK11154','AK11155','AK11156','AK11157','AK11158','AK11159','AK11160','AK11161','AK11162','AK11163','AK11164','AK11165','AK11166','AK11167','AK11168','AK11169','AK11170','AK11171','AK11172','AK11173','AK11174','AK11175','AK11176','AK11177','AK11178','AK11179','AK11180','AK11181','AK11182','AK11183','AK11184','AK11185','AK11186','AK11187','AK11188','AK11189','AK11190','AK11191','AK11192','AK11193','AK11194','AK11195','AK11196','AK11197','AK11198','AK11199','AK11200','AK11201','AK11202','AK11203','AK11204','AK11205','AK11206','AK11207','AK11208','AK11209','AK11210','AK11211','AK11212','AK11213','AK11214','AK11215','AK11216','AK11217','AK11218','AK11270','AK11271','AK11272','AK11273','AK11274','AK11275','AK11276','AK11277','AK11278','AK11279']},
{n:'AK 3rd Gen Air Series Full Range (120 colours)',b:'AK Interactive',g:'y',
 p:['AK11801','AK11802','AK11803','AK11804','AK11805','AK11806','AK11807','AK11808','AK11809','AK11810','AK11811','AK11812','AK11813','AK11814','AK11815','AK11816','AK11817','AK11818','AK11819','AK11820','AK11821','AK11822','AK11823','AK11824','AK11825','AK11826','AK11827','AK11828','AK11829','AK11830','AK11831','AK11832','AK11833','AK11834','AK11835','AK11836','AK11837','AK11838','AK11839','AK11840','AK11841','AK11842','AK11843','AK11844','AK11845','AK11846','AK11847','AK11848','AK11849','AK11850','AK11851','AK11852','AK11853','AK11854','AK11855','AK11856','AK11857','AK11858','AK11859','AK11860','AK11861','AK11862','AK11863','AK11864','AK11865','AK11866','AK11867','AK11868','AK11869','AK11870','AK11871','AK11872','AK11873','AK11874','AK11875','AK11876','AK11877','AK11878','AK11879','AK11880','AK11881','AK11882','AK11883','AK11884','AK11885','AK11886','AK11887','AK11888','AK11889','AK11890','AK11891','AK11892','AK11893','AK11894','AK11895','AK11896','AK11897','AK11898','AK11899','AK11900','AK11901','AK11902','AK11903','AK11904','AK11905','AK11906','AK11907','AK11908','AK11909','AK11910','AK11911','AK11912','AK11913','AK11914','AK11915','AK11916','AK11917','AK11918','AK11919','AK11920']},
{n:'AK 3rd Gen AFV Series Full Range (80 colours)',b:'AK Interactive',g:'o',
 p:['AK11301','AK11302','AK11303','AK11304','AK11305','AK11306','AK11307','AK11308','AK11309','AK11310','AK11311','AK11312','AK11313','AK11314','AK11315','AK11316','AK11317','AK11318','AK11319','AK11320','AK11323','AK11325','AK11326','AK11327','AK11328','AK11329','AK11330','AK11331','AK11333','AK11334','AK11335','AK11336','AK11337','AK11338','AK11339','AK11340','AK11341','AK11342','AK11343','AK11344','AK11345','AK11346','AK11347','AK11348','AK11349','AK11350','AK11351','AK11352','AK11353','AK11354','AK11355','AK11356','AK11357','AK11358','AK11359','AK11360','AK11361','AK11362','AK11363','AK11364','AK11365','AK11366','AK11367','AK11368','AK11369','AK11370','AK11371','AK11372','AK11373','AK11374','AK11375','AK11377','AK11378','AK11381','AK11382','AK11383','AK11384','AK11385','AK11386','AK11387']},
{n:'AK 3rd Gen Figure Series Full Range (40 colours)',b:'AK Interactive',g:'v',
 p:['AK11401','AK11402','AK11403','AK11404','AK11405','AK11406','AK11407','AK11408','AK11409','AK11410','AK11411','AK11412','AK11413','AK11414','AK11415','AK11416','AK11417','AK11418','AK11419','AK11420','AK11421','AK11422','AK11423','AK11424','AK11425','AK11426','AK11427','AK11428','AK11429','AK11430','AK11431','AK11432','AK11433','AK11434','AK11435','AK11436','AK11437','AK11438','AK11439','AK11440']},
{n:'AK 3rd Gen The Best 120 Colors for Figures',b:'AK Interactive',c:'AK11704',g:'egjmnv',
 p:['AK11401','AK11402','AK11403','AK11404','AK11405','AK11406','AK11407','AK11408','AK11409','AK11410','AK11411','AK11412','AK11413','AK11414','AK11415','AK11416','AK11417','AK11418','AK11419','AK11420','AK11421','AK11422','AK11423','AK11424','AK11425','AK11426','AK11427','AK11428','AK11429','AK11430','AK11431','AK11432','AK11433','AK11434','AK11435','AK11436','AK11437','AK11438','AK11439','AK11440','AK11001','AK11003','AK11004','AK11006','AK11009','AK11013','AK11016','AK11017','AK11020','AK11021','AK11025','AK11029','AK11032','AK11033','AK11035','AK11036','AK11040','AK11043','AK11045','AK11050','AK11051','AK11052','AK11053','AK11054','AK11055','AK11057','AK11062','AK11067','AK11069','AK11071','AK11072','AK11075','AK11085','AK11088','AK11092','AK11098','AK11100','AK11104','AK11109','AK11110','AK11111','AK11112','AK11113','AK11114','AK11115','AK11116','AK11118','AK11119','AK11120','AK11123','AK11126','AK11127','AK11133','AK11135','AK11139','AK11146','AK11147','AK11148','AK11149','AK11150','AK11153','AK11154','AK11155','AK11156','AK11157','AK11158','AK11159','AK11160','AK11164','AK11165','AK11166','AK11171','AK11180','AK11186','AK11189','AK11192','AK11193','AK11196','AK11210','AK11212']},
{n:'AK 3rd Gen The Best 120 Colors for AFV',b:'AK Interactive',c:'AK11705',g:'egjmno',
 p:['AK11301','AK11302','AK11303','AK11304','AK11305','AK11306','AK11307','AK11308','AK11309','AK11310','AK11311','AK11312','AK11313','AK11314','AK11315','AK11316','AK11317','AK11318','AK11319','AK11320','AK11323','AK11325','AK11326','AK11327','AK11328','AK11329','AK11330','AK11331','AK11333','AK11334','AK11335','AK11336','AK11337','AK11338','AK11339','AK11340','AK11341','AK11342','AK11343','AK11344','AK11345','AK11346','AK11347','AK11348','AK11349','AK11350','AK11351','AK11352','AK11353','AK11354','AK11355','AK11356','AK11357','AK11358','AK11359','AK11360','AK11361','AK11362','AK11363','AK11364','AK11365','AK11366','AK11367','AK11368','AK11369','AK11370','AK11371','AK11372','AK11373','AK11374','AK11375','AK11377','AK11378','AK11381','AK11382','AK11383','AK11384','AK11385','AK11386','AK11387','AK11029','AK11001','AK11002','AK11005','AK11010','AK11018','AK11031','AK11032','AK11033','AK11035','AK11045','AK11080','AK11088','AK11100','AK11103','AK11105','AK11107','AK11110','AK11111','AK11113','AK11115','AK11116','AK11121','AK11123','AK11124','AK11132','AK11135','AK11148','AK11155','AK11156','AK11158','AK11159','AK11210','AK11211','AK11212','AK11213','AK11214','AK11215','AK11216','AK11218']},
{n:'AK 3rd Gen The Best 120 Colors for Aircraft',b:'AK Interactive',c:'AK11706',g:'y',
 p:['AK11801','AK11802','AK11803','AK11804','AK11805','AK11806','AK11807','AK11808','AK11809','AK11810','AK11811','AK11812','AK11813','AK11814','AK11815','AK11816','AK11817','AK11818','AK11819','AK11820','AK11821','AK11822','AK11823','AK11824','AK11825','AK11826','AK11827','AK11828','AK11829','AK11830','AK11831','AK11832','AK11833','AK11834','AK11835','AK11836','AK11837','AK11838','AK11839','AK11840','AK11841','AK11842','AK11843','AK11844','AK11845','AK11846','AK11847','AK11848','AK11849','AK11850','AK11851','AK11852','AK11853','AK11854','AK11855','AK11856','AK11857','AK11858','AK11859','AK11860','AK11861','AK11862','AK11863','AK11864','AK11865','AK11866','AK11867','AK11868','AK11869','AK11870','AK11871','AK11872','AK11873','AK11874','AK11875','AK11876','AK11877','AK11878','AK11879','AK11880','AK11881','AK11882','AK11883','AK11884','AK11885','AK11886','AK11887','AK11888','AK11889','AK11890','AK11891','AK11892','AK11893','AK11894','AK11895','AK11896','AK11897','AK11898','AK11899','AK11900','AK11901','AK11902','AK11903','AK11904','AK11905','AK11906','AK11907','AK11908','AK11909','AK11910','AK11911','AK11912','AK11913','AK11914','AK11915','AK11916','AK11917','AK11918','AK11919','AK11920']},
{n:'AK 3rd Gen The Best 120 Colors for Wargames, Fantasy & Sci-Fi',b:'AK Interactive',c:'AK11707',g:'egjmn',
 p:['AK11001','AK11003','AK11004','AK11005','AK11007','AK11008','AK11009','AK11011','AK11012','AK11016','AK11019','AK11024','AK11026','AK11029','AK11030','AK11032','AK11034','AK11035','AK11036','AK11039','AK11040','AK11041','AK11042','AK11044','AK11046','AK11048','AK11049','AK11050','AK11051','AK11052','AK11053','AK11054','AK11055','AK11057','AK11058','AK11060','AK11062','AK11065','AK11066','AK11068','AK11069','AK11070','AK11071','AK11072','AK11075','AK11077','AK11079','AK11080','AK11081','AK11082','AK11083','AK11084','AK11087','AK11089','AK11095','AK11097','AK11098','AK11100','AK11102','AK11103','AK11105','AK11106','AK11110','AK11112','AK11115','AK11116','AK11117','AK11118','AK11119','AK11120','AK11121','AK11124','AK11126','AK11128','AK11129','AK11130','AK11131','AK11133','AK11135','AK11136','AK11139','AK11140','AK11141','AK11142','AK11143','AK11144','AK11146','AK11150','AK11152','AK11156','AK11160','AK11161','AK11162','AK11163','AK11164','AK11165','AK11167','AK11168','AK11170','AK11172','AK11174','AK11175','AK11176','AK11179','AK11180','AK11183','AK11184','AK11188','AK11191','AK11192','AK11193','AK11194','AK11195','AK11196','AK11197','AK11198','AK11206','AK11210','AK11211','AK11212']},
{n:'AK Dual Exo Full Range',b:'AK Interactive',g:'Ǫ',x:'plus Dual Exo Thinner (AK1566)',
 p:['AK1501','AK1502','AK1503','AK1504','AK1505','AK1506','AK1507','AK1508','AK1509','AK1510','AK1511','AK1512','AK1513','AK1514','AK1515','AK1516','AK1517','AK1518','AK1519','AK1520','AK1521','AK1522','AK1523','AK1524','AK1525','AK1526','AK1527','AK1528','AK1529','AK1530','AK1531','AK1532','AK1533','AK1534','AK1535','AK1536','AK1537','AK1538','AK1539','AK1540','AK1541','AK1542']},
{n:'Dual Exo Set 1: Xtreme White & Robot White',b:'AK Interactive',c:'AK1543',g:'Ǫ',p:['AK1501','AK1502']},
{n:'Dual Exo Set 2: Solar Yellow & Pluto Stone',b:'AK Interactive',c:'AK1544',g:'Ǫ',p:['AK1503','AK1504']},
{n:'Dual Exo Set 3: Power Yellow & Fusion Orange',b:'AK Interactive',c:'AK1545',g:'Ǫ',p:['AK1505','AK1506']},
{n:'Dual Exo Set 4: Pure Orange & Faded Orange',b:'AK Interactive',c:'AK1546',g:'Ǫ',p:['AK1507','AK1508']},
{n:'Dual Exo Set 5: Supernova Red & Dirty Red',b:'AK Interactive',c:'AK1547',g:'Ǫ',p:['AK1509','AK1510']},
{n:'Dual Exo Set 6: Oxide Red & Propeller Fire',b:'AK Interactive',c:'AK1548',g:'Ǫ',p:['AK1511','AK1512']},
{n:'Dual Exo Set 7: Light Brown & Asteroid Brown',b:'AK Interactive',c:'AK1549',g:'Ǫ',p:['AK1513','AK1514']},
{n:"Dual Exo Set 8: Twinkle Pink & Char's Pink",b:'AK Interactive',c:'AK1550',g:'Ǫ',p:['AK1515','AK1516']},
{n:'Dual Exo Set 9: Ranger Pink & Laser Magenta',b:'AK Interactive',c:'AK1551',g:'Ǫ',p:['AK1517','AK1518']},
{n:'Dual Exo Set 10: Purple Nebula & Purple Andromeda',b:'AK Interactive',c:'AK1554',g:'Ǫ',p:['AK1519','AK1520']},
{n:'Dual Exo Set 11: Ghost Green & Rebel Green',b:'AK Interactive',c:'AK1555',g:'Ǫ',p:['AK1521','AK1522']},
{n:'Dual Exo Set 12: Alien Green & Viridian Green',b:'AK Interactive',c:'AK1556',g:'Ǫ',p:['AK1523','AK1524']},
{n:'Dual Exo Set 13: Galaxy Green & Chaos Green',b:'AK Interactive',c:'AK1557',g:'Ǫ',p:['AK1525','AK1526']},
{n:'Dual Exo Set 14: Uranus Blue & Cobalt Blue',b:'AK Interactive',c:'AK1558',g:'Ǫ',p:['AK1527','AK1528']},
{n:'Dual Exo Set 15: Ultra Blue & Almirant Blue',b:'AK Interactive',c:'AK1559',g:'Ǫ',p:['AK1529','AK1530']},
{n:'Dual Exo Set 16: Blue Bolt & Turbo Blue',b:'AK Interactive',c:'AK1560',g:'Ǫ',p:['AK1531','AK1532']},
{n:'Dual Exo Set 17: Graphite Blue & Lunar Blue',b:'AK Interactive',c:'AK1561',g:'Ǫ',p:['AK1533','AK1534']},
{n:'Dual Exo Set 18: Starship Grey & NCC Grey',b:'AK Interactive',c:'AK1562',g:'Ǫ',p:['AK1535','AK1536']},
{n:'Dual Exo Set 19: Cosmic Dust & Infinity Black',b:'AK Interactive',c:'AK1563',g:'Ǫ',p:['AK1537','AK1538']},
{n:'Dual Exo Set 20: Auryn & Gold Eclipse',b:'AK Interactive',c:'AK1564',g:'Ǫ',p:['AK1539','AK1540']},
{n:'Dual Exo Set 21: Silver & Gun Metal',b:'AK Interactive',c:'AK1565',g:'Ǫ',p:['AK1541','AK1542']},
{n:'AK Artist Dense Acrylic Full Range (AKAD100 + AKAD110)',b:'AK Interactive',g:'ǫ',
 p:['AKAD001','AKAD002','AKAD003','AKAD004','AKAD005','AKAD006','AKAD007','AKAD008','AKAD009','AKAD010','AKAD011','AKAD012','AKAD013','AKAD014','AKAD015','AKAD016','AKAD017','AKAD018','AKAD019','AKAD020','AKAD021','AKAD022','AKAD023','AKAD024','AKAD025','AKAD026','AKAD027','AKAD028','AKAD029','AKAD030','AKAD031','AKAD032','AKAD033','AKAD034','AKAD035','AKAD036']},
{n:'AK Artist Dense Acrylic 18 Basic Colors',b:'AK Interactive',c:'AKAD100',g:'ǫ',
 p:['AKAD001','AKAD002','AKAD003','AKAD004','AKAD005','AKAD006','AKAD007','AKAD008','AKAD009','AKAD010','AKAD011','AKAD012','AKAD013','AKAD014','AKAD015','AKAD016','AKAD017','AKAD018']},
{n:'AK Artist Dense Acrylic Expansion 01',b:'AK Interactive',c:'AKAD110',g:'ǫ',
 p:['AKAD019','AKAD020','AKAD021','AKAD022','AKAD023','AKAD024','AKAD025','AKAD026','AKAD027','AKAD028','AKAD029','AKAD030','AKAD031','AKAD032','AKAD033','AKAD034','AKAD035','AKAD036']},
{n:'AK Artist Dense Acrylic Primary & Secondary Set',b:'AK Interactive',c:'AKAD102',g:'ǫ',
 p:['AKAD004','AKAD005','AKAD006','AKAD007','AKAD008','AKAD009']},
{n:'AK Artist Dense Acrylic Figures Special Set',b:'AK Interactive',c:'AKAD103',g:'ǫ',
 p:['AKAD011','AKAD012','AKAD013','AKAD014','AKAD015','AKAD017']},
{n:'AK Artist Dense Acrylic Black & White Color Set',b:'AK Interactive',c:'AKAD104',g:'ǫ',
 p:['AKAD001','AKAD002','AKAD003','AKAD018','AKAD019','AKAD020']},
{n:'AK Artist Dense Acrylic Flesh Color Set',b:'AK Interactive',c:'AKAD105',g:'ǫ',
 p:['AKAD007','AKAD013','AKAD017','AKAD021','AKAD022','AKAD023']},
{n:'AK Artist Dense Acrylic Yellow Color Set',b:'AK Interactive',c:'AKAD106',g:'ǫ',
 p:['AKAD006','AKAD010','AKAD016','AKAD024','AKAD025','AKAD026']},
{n:'AK Artist Dense Acrylic Red Color Set',b:'AK Interactive',c:'AKAD107',g:'ǫ',
 p:['AKAD005','AKAD009','AKAD014','AKAD015','AKAD027','AKAD028']},
{n:'AK Artist Dense Acrylic Blue Color Set',b:'AK Interactive',c:'AKAD108',g:'ǫ',
 p:['AKAD004','AKAD012','AKAD029','AKAD030','AKAD031','AKAD032']},
{n:'AK Artist Dense Acrylic Green Color Set',b:'AK Interactive',c:'AKAD109',g:'ǫ',
 p:['AKAD008','AKAD011','AKAD033','AKAD034','AKAD035','AKAD036']},
{n:'True Metallic Metal Full Collection',b:'Vallejo',c:'77.250',g:'L',p:['77.101 Light','77.102 Light','77.103 Light','77.104 Light','77.105 Light','77.106 Light','77.107 Light','77.108 Light','77.109 Light','77.110 Light','77.111 Light','77.112 Light','77.113 Light','77.114 Light','77.115 Light','77.116 Light','77.117 Light','77.118 Light','77.119 Light','77.120 Light','77.121 Base','77.122 Base','77.123 Base','77.124 Base','77.125 Base','77.126 Base','77.127 Base','77.128 Base','77.129 Base','77.130 Base','77.131 Base','77.132 Base','77.133 Base','77.134 Base','77.135 Base','77.136 Base','77.137 Base','77.138 Base','77.139 Base','77.140 Base','77.141 Shade','77.142 Shade','77.143 Shade','77.144 Shade','77.145 Shade','77.146 Shade','77.147 Shade','77.148 Shade','77.149 Shade','77.150 Shade','77.151 Shade','77.152 Shade','77.153 Shade','77.154 Shade','77.155 Shade','77.156 Shade','77.157 Shade','77.158 Shade','77.159 Shade','77.160 Shade','77.161 Airbrush','77.162 Airbrush','77.163 Airbrush','77.164 Airbrush','77.165 Airbrush','77.166 Airbrush','77.167 Airbrush','77.168 Airbrush','77.169 Airbrush','77.170 Airbrush','77.171 Airbrush','77.172 Airbrush','77.173 Airbrush','77.174 Airbrush','77.175 Airbrush','77.176 Airbrush','77.177 Airbrush','77.178 Airbrush','77.179 Airbrush','77.180 Airbrush']},
{n:'The Shifters Magic Dust',b:'Vallejo',c:'77.090',g:'Ą',p:['77.001','77.006','77.007','77.011','77.012','77.015']},
{n:'The Shifters Space Dust',b:'Vallejo',c:'77.091',g:'Ą',p:['77.003','77.004','77.005','77.013','77.014','77.016']},
{n:'The Shifters Galaxy Dust',b:'Vallejo',c:'77.092',g:'Ą',p:['77.002','77.008','77.009','77.010','77.017','77.018']},
{n:'True Metallic Metal Starter Set',b:'Vallejo',c:'77.272',g:'L',x:'plus an exclusive miniature, a Detail no. 1 brush and a step-by-step leaflet',p:['77.101 Light','77.121 Base','77.141 Shade','77.103 Light','77.123 Base','77.143 Shade','77.105 Light','77.125 Base','77.145 Shade','77.112 Light','77.132 Base','77.152 Shade']},
{n:'True Metallic Metal Core Set',b:'Vallejo',c:'77.273',g:'L',p:['77.101 Light','77.102 Light','77.103 Light','77.104 Light','77.105 Light','77.106 Light','77.107 Light','77.108 Light','77.109 Light','77.110 Light','77.111 Light','77.112 Light','77.113 Light','77.114 Light','77.115 Light','77.116 Light','77.117 Light','77.118 Light','77.119 Light','77.120 Light','77.121 Base','77.122 Base','77.123 Base','77.124 Base','77.125 Base','77.126 Base','77.127 Base','77.128 Base','77.129 Base','77.130 Base','77.131 Base','77.132 Base','77.133 Base','77.134 Base','77.135 Base','77.136 Base','77.137 Base','77.138 Base','77.139 Base','77.140 Base','77.141 Shade','77.142 Shade','77.143 Shade','77.144 Shade','77.145 Shade','77.146 Shade','77.147 Shade','77.148 Shade','77.149 Shade','77.150 Shade','77.151 Shade','77.152 Shade','77.153 Shade','77.154 Shade','77.155 Shade','77.156 Shade','77.157 Shade','77.158 Shade','77.159 Shade','77.160 Shade']},
{n:'True Metallic Metal Sterling Silver Paint Set',b:'Vallejo',c:'77.251',g:'L',p:['77.101 Light','77.121 Base','77.141 Shade','77.161 Airbrush']},
{n:'True Metallic Metal Imperial Gold Paint Set',b:'Vallejo',c:'77.252',g:'L',p:['77.103 Light','77.123 Base','77.143 Shade','77.163 Airbrush']},
{n:'True Metallic Metal Ancient Copper Paint Set',b:'Vallejo',c:'77.253',g:'L',p:['77.104 Light','77.124 Base','77.144 Shade','77.164 Airbrush']},
{n:'True Metallic Metal Ruby Red Paint Set',b:'Vallejo',c:'77.254',g:'L',p:['77.106 Light','77.126 Base','77.146 Shade','77.166 Airbrush']},
{n:'True Metallic Metal Amethyst Purple Paint Set',b:'Vallejo',c:'77.255',g:'L',p:['77.108 Light','77.128 Base','77.148 Shade','77.168 Airbrush']},
{n:'True Metallic Metal Sapphire Blue Paint Set',b:'Vallejo',c:'77.256',g:'L',p:['77.111 Light','77.131 Base','77.151 Shade','77.171 Airbrush']},
{n:'True Metallic Metal Dusken Green Paint Set',b:'Vallejo',c:'77.257',g:'L',p:['77.114 Light','77.134 Base','77.154 Shade','77.174 Airbrush']},
{n:'True Metallic Metal Aged Metal Paint Set',b:'Vallejo',c:'77.258',g:'L',p:['77.119 Light','77.139 Base','77.159 Shade','77.179 Airbrush']},
{n:'True Metallic Metal Radiant Yellow Paint Set',b:'Vallejo',c:'77.259',g:'L',p:['77.102 Light','77.122 Base','77.142 Shade','77.162 Airbrush']},
{n:'True Metallic Metal Forged Red Paint Set',b:'Vallejo',c:'77.260',g:'L',p:['77.105 Light','77.125 Base','77.145 Shade','77.165 Airbrush']},
{n:'True Metallic Metal Crimson Magenta Paint Set',b:'Vallejo',c:'77.261',g:'L',p:['77.107 Light','77.127 Base','77.147 Shade','77.167 Airbrush']},
{n:'True Metallic Metal Celestial Violet Paint Set',b:'Vallejo',c:'77.262',g:'L',p:['77.109 Light','77.129 Base','77.149 Shade','77.169 Airbrush']},
{n:'True Metallic Metal Ultramarine Blue Paint Set',b:'Vallejo',c:'77.263',g:'L',p:['77.110 Light','77.130 Base','77.150 Shade','77.170 Airbrush']},
{n:'True Metallic Metal Hydra Turquoise Paint Set',b:'Vallejo',c:'77.264',g:'L',p:['77.112 Light','77.132 Base','77.152 Shade','77.172 Airbrush']},
{n:'True Metallic Metal Beetle Green Paint Set',b:'Vallejo',c:'77.265',g:'L',p:['77.113 Light','77.133 Base','77.153 Shade','77.173 Airbrush']},
{n:'True Metallic Metal Amber Green Paint Set',b:'Vallejo',c:'77.266',g:'L',p:['77.115 Light','77.135 Base','77.155 Shade','77.175 Airbrush']},
{n:'True Metallic Metal Greenish Gold Paint Set',b:'Vallejo',c:'77.267',g:'L',p:['77.116 Light','77.136 Base','77.156 Shade','77.176 Airbrush']},
{n:'True Metallic Metal Arcane Gold Paint Set',b:'Vallejo',c:'77.268',g:'L',p:['77.117 Light','77.137 Base','77.157 Shade','77.177 Airbrush']},
{n:'True Metallic Metal Rusty Metal Paint Set',b:'Vallejo',c:'77.269',g:'L',p:['77.118 Light','77.138 Base','77.158 Shade','77.178 Airbrush']},
{n:'True Metallic Metal Obsidian Black Paint Set',b:'Vallejo',c:'77.270',g:'L',p:['77.120 Light','77.140 Base','77.160 Shade','77.180 Airbrush']},
{n:'Squidmar Color The Essentials',b:'Vallejo',c:'74.303',g:'žſ',p:['74.201','74.203','74.204','74.207','74.208','74.210','74.212','74.214','74.217','74.220','74.221','74.225','74.226','74.229','74.230','74.232','74.234','74.235','74.239','74.240','74.241','74.243','74.244','74.246','74.248','74.250','74.251','74.253','74.254','74.255']},
{n:'Squidmar Color Mega Set',b:'Vallejo',c:'74.302',g:'žſƀƁ',p:['74.201','74.202','74.203','74.204','74.205','74.206','74.207','74.208','74.209','74.210','74.211','74.212','74.213','74.214','74.215','74.216','74.217','74.218','74.219','74.220','74.221','74.222','74.223','74.224','74.225','74.226','74.227','74.228','74.229','74.230','74.231','74.232','74.233','74.234','74.235','74.236','74.237','74.238','74.239','74.240','74.241','74.242','74.243','74.244','74.245','74.246','74.247','74.248','74.249','74.250','74.251','74.252','74.253','74.254','74.255','74.256','74.257','74.258','74.259','74.260','74.261','74.262','74.263','74.264','74.265','74.266','74.267','74.268','74.269','74.270','74.271','74.272']},
{n:'Squidmar Color Steel NMM Set',b:'Vallejo',c:'74.311',g:'žſƀƁ',p:['74.208','74.229','74.246','74.248']},
{n:'Squidmar Color Gold NMM Set',b:'Vallejo',c:'74.310',g:'žſƀƁ',p:['74.208','74.210','74.240','74.243']},
{n:'Squidmar Color Leather Set',b:'Vallejo',c:'74.309',g:'žſƀƁ',p:['74.235','74.240','74.242','74.243']},
{n:'Squidmar Color Demon Skin Set',b:'Vallejo',c:'74.308',g:'žſƀƁ',p:['74.216','74.217','74.219','74.220']},
{n:'Squidmar Color Ork Skin Set',b:'Vallejo',c:'74.307',g:'žſƀƁ',p:['74.202','74.232','74.233','74.234']},
{n:'Squidmar Color Fairy Skin Set',b:'Vallejo',c:'74.306',g:'žſƀƁ',p:['74.203','74.205','74.207','74.214']},
{n:'Squidmar Color Dark Skin Set',b:'Vallejo',c:'74.305',g:'žſƀƁ',p:['74.203','74.215','74.240','74.243']},
{n:'Squidmar Color Elven Skin Set',b:'Vallejo',c:'74.304',g:'žſƀƁ',p:['74.202','74.204','74.206','74.244']},
{n:'KaronKids Velociraptor Kit',b:'Vallejo',g:'Z',x:'plus 70.510 Gloss Varnish, a 3D-printed Velociraptor, two brushes and a wooden box',p:['70.820','70.915','70.961','70.950']},
{n:'Squidmar Special FX Paint Set',b:'Vallejo',c:'72.207',g:'Vufixw',p:['72.156','72.158','72.104','72.161','72.455','72.479','72.086','72.087','72.084','72.089','72.091','72.094']},
{n:'Color BSL System Paint Set (Giráldez)',b:'Vallejo',c:'72.183',g:'Vu',x:'plus 3 brushes and a miniature',p:['72.001','72.098','72.003','72.100','72.107','72.108','72.099','72.004','72.071','72.109','72.005','72.006','72.007','72.110','72.008','72.009','72.106','72.011','72.112','72.013','72.014','72.113','72.114','72.076','72.015','72.116','72.019','72.118','72.021','72.020','72.096','72.119','72.024','72.120','72.121','72.025','72.026','72.027','72.122','72.032','72.123','72.028','72.042','72.124','72.045','72.049','72.155','72.051']},
{n:'Squidmar Dark Future Set',b:'Vallejo',c:'72.202',g:'ZVxu',x:'plus a miniature',p:['70.858','72.006','72.112','70.945','70.812','70.898','70.808','72.024','72.417','72.042','72.052','72.054']},
{n:'Squidmar Essential Paint Set',b:'Vallejo',c:'72.201',g:'ZVi',x:'plus a miniature',p:['70.951','70.928','72.099','70.845','72.093','72.044','70.814','72.083','70.771','70.986','70.923','70.950']},
{n:'Ultimate Miniature Set: Paint & Brushes (with Escoda)',b:'Vallejo',c:'72.206',g:'Vw',x:'plus 5 Escoda brushes',p:['72.001','72.006','72.106','72.021','72.051','73.200']},
{n:'Squidmar Fantasy Paint Set',b:'Vallejo',c:'72.203',g:'ZVu',x:'plus a miniature',p:['70.918','72.005','72.009','72.106','72.011','70.954','70.827','72.032','72.067','72.028','72.056','72.060']},
{n:'Sci-Fi Paint Set by Ángel Giráldez',b:'Vallejo',c:'72.313',g:'Vf',x:'plus a miniature',p:['72.001','72.005','72.009','72.106','72.113','72.021','72.024','72.026','72.148','72.051','72.158','72.104']},
{n:'WizKids Premium Paints Champions of the Realm',b:'Vallejo',c:'80.250',g:'ĀāĂă',p:['80.034','80.040','80.042','80.054','80.154','80.203','80.200','80.201']},
{n:'WizKids Premium Paints Dungeon Depths',b:'Vallejo',c:'80.251',g:'ĀāĂă',p:['80.034','80.132','80.153','80.133','80.049','80.144','80.200','80.201']},
{n:'WizKids Premium Paints Protectors of Virtue',b:'Vallejo',c:'80.252',g:'ĀāĂă',p:['80.101','80.052','80.023','80.056','80.044','80.200','80.207','80.201']},
{n:'WizKids Premium Paints Shadow Warriors',b:'Vallejo',c:'80.253',g:'ĀāĂă',p:['80.106','80.141','80.153','80.102','80.054','80.155','80.203','80.201']},
{n:'WizKids Premium Paints Woodland Creatures',b:'Vallejo',c:'80.254',g:'ĀāĂă',p:['80.101','80.061','80.037','80.042','80.043','80.154','80.203','80.201']},
{n:'WizKids Premium Paints Defenders of the Wild',b:'Vallejo',c:'80.255',g:'ĀāĂă',p:['80.040','80.045','80.031','80.030','80.146','80.054','80.200','80.201']},
{n:'WizKids Premium Paints Wood & Steel',b:'Vallejo',c:'80.256',g:'ĀāĂă',p:['80.037','80.131','80.042','80.154','80.136','80.052','80.054','80.201']},
{n:'WizKids Premium Paints Masters of the Arcane',b:'Vallejo',c:'80.257',g:'ĀāĂă',p:['80.008','80.106','80.141','80.056','80.023','80.021','80.143','80.201']},
{n:'WizKids Premium Paints Arcane Elements',b:'Vallejo',c:'80.258',g:'ĀāĂă',p:['80.097','80.085','80.013','80.086','80.089','80.023','80.088','80.087']},
{n:'WizKids Premium Paints Fleshtones',b:'Vallejo',c:'80.259',g:'ĀāĂă',p:['80.003','80.099','80.140','80.044','80.154','80.042','80.204','80.201']},
{n:'WizKids Premium Paints Basic Starter Case',b:'Vallejo',c:'80.260',g:'ĀāĂă',x:'plus a brush',p:['80.001','80.101','80.034','80.097','80.007','80.003','80.099','80.008','80.013','80.014','80.106','80.141','80.140','80.153','80.040','80.037','80.056','80.042','80.154','80.061','80.033','80.032','80.030','80.146','80.095','80.023','80.021','80.143','80.047','80.048','80.054','80.142','80.051','80.204','80.206','80.203','80.200','80.205','80.207','80.201']},
{n:'WizKids Premium Paints Intermediate Case',b:'Vallejo',c:'80.261',g:'ĀāĂă',x:'plus 80.510 Gloss Varnish, 80.520 Matt Varnish and a brush',p:['80.130','80.055','80.150','80.100','80.041','80.066','80.131','80.132','80.057','80.043','80.059','80.044','80.133','80.060','80.045','80.035','80.031','80.134','80.067','80.136','80.135','80.024','80.102','80.019','80.052','80.049','80.144','80.050','80.053','80.155','80.015','80.085','80.086','80.087','80.088','80.089','80.090','80.092']},
{n:'Game Color White Color Set',b:'Vallejo',c:'72.386',g:'V',p:['72.001','72.101','72.034','72.061']},
{n:'Game Color Dark Skin Set',b:'Vallejo',c:'72.387',g:'V',p:['72.107','72.066','72.044','72.124']},
{n:'Game Color Magenta Color Set',b:'Vallejo',c:'72.388',g:'V',p:['72.013','72.014','72.113','72.112']},
{n:'Game Color Ultramarine Color Set',b:'Vallejo',c:'72.389',g:'V',p:['72.095','72.117','72.022','72.016']},
{n:'Game Color Turquoise Color Set',b:'Vallejo',c:'72.390',g:'V',p:['72.096','72.119','72.024','72.120']},
{n:'Game Color Ork Skin Set',b:'Vallejo',c:'72.391',g:'V',p:['72.122','72.032','72.123','72.028']},
{n:'Game Color Dead Flesh Set',b:'Vallejo',c:'72.392',g:'V',p:['72.035','72.031','72.067','72.028']},
{n:'Game Color Black Color Set',b:'Vallejo',c:'72.393',g:'V',p:['72.101','72.050','72.155','72.051']},
{n:'Game Color Silver NMM Set',b:'Vallejo',c:'72.394',g:'V',p:['72.001','72.049','72.019','72.155']},
{n:'Game Color Gold NMM Set',b:'Vallejo',c:'72.395',g:'V',p:['72.101','72.109','72.007','72.042']},
{n:'Game Color Blue Color Set',b:'Vallejo',c:'72.376',g:'V',p:['72.118','72.021','72.020','72.019']},
{n:'Game Color Red Color Set',b:'Vallejo',c:'72.377',g:'V',p:['72.110','72.106','72.011','72.112']},
{n:'Game Color Yellow Color Set',b:'Vallejo',c:'72.378',g:'V',p:['72.109','72.005','72.006','72.007']},
{n:'Game Color Pale Skin Set',b:'Vallejo',c:'72.379',g:'V',p:['72.003','72.100','72.107','72.108']},
{n:'Game Color Tanned Skin Set',b:'Vallejo',c:'72.380',g:'V',p:['72.098','72.099','72.004','72.071']},
{n:'Game Color Orange Color Set',b:'Vallejo',c:'72.381',g:'V',p:['72.110','72.008','72.009','72.106']},
{n:'Game Color Purple Color Set',b:'Vallejo',c:'72.382',g:'V',p:['72.114','72.076','72.015','72.116']},
{n:'Game Color Cold Green Color Set',b:'Vallejo',c:'72.383',g:'V',p:['72.121','72.025','72.026','72.027']},
{n:'Game Color Green Color Set',b:'Vallejo',c:'72.384',g:'V',p:['72.121','72.029','72.123','72.028']},
{n:'Game Color Leather Set',b:'Vallejo',c:'72.385',g:'V',p:['72.110','72.042','72.115','72.124']},
{n:'Game Color Starter Value Set',b:'Vallejo',c:'72.215',g:'Viu',x:'plus a brush and a miniature',p:['72.001','72.100','72.005','72.106','72.021','72.032','72.062','72.051','72.091','72.052']},
{n:'Game Color Wash',b:'Vallejo',c:'72.190',g:'w',p:['73.208','73.204','73.206','73.209','73.207','73.203','73.200','73.201']},
{n:'Game Color Skin Tones',b:'Vallejo',c:'72.187',g:'Vi',p:['72.098','72.003','72.004','72.107','72.035','72.036','72.044','72.093']},
{n:'Game Color Inks',b:'Vallejo',c:'72.296',g:'i',p:['72.093','72.085','72.086','72.087','72.088','72.089','72.090','72.094']},
{n:'Game Color Metallic Colors',b:'Vallejo',c:'72.303',g:'u',p:['72.052','72.053','72.055','72.056','72.057','72.058','72.059','72.060']},
{n:'Game Color Specialist',b:'Vallejo',c:'72.188',g:'Vfu',x:'plus 70.596 Glaze Medium and 72.651 Matt Polyurethane Varnish',p:['72.003','72.012','72.023','72.029','72.067','72.061','72.063','72.062','72.115','72.066','72.609','72.047','72.057','72.058']},
{n:'Game Color Non Death Chaos',b:'Vallejo',c:'72.191',g:'Vi',p:['72.003','72.086','72.016','72.024','72.122','72.035','72.091','72.048']},
{n:'Game Color Orcs & Goblins',b:'Vallejo',c:'72.192',g:'Vi',p:['72.099','72.085','72.106','72.016','72.122','72.030','72.029','72.028']},
{n:'Game Color Fire Dragons',b:'Vallejo',c:'72.196',g:'VY',p:['72.001','72.004','72.007','72.008','72.009','71.082','72.012','72.019']},
{n:'Game Color Fluorescent Color Set',b:'Vallejo',c:'72.214',g:'f',p:['72.103','72.156','72.157','72.158','72.159','72.160','72.104','72.161']},
{n:'Game Color Non Metallic Metal',b:'Vallejo',c:'72.193',g:'Vi',p:['72.001','72.019','72.024','72.062','72.043','72.091','72.050','72.051']},
{n:'Game Color Inspiration Color Set',b:'Vallejo',c:'72.182',g:'Vuifwx',x:'plus 71.261 Airbrush Thinner, 72.650 Gloss Polyurethane Varnish, 3 brushes and a user guide',p:['72.001','72.034','72.107','72.099','72.004','72.071','72.109','72.006','72.008','72.106','72.111','72.112','72.014','72.015','72.116','72.117','72.022','72.019','72.021','72.096','72.024','72.027','72.032','72.029','72.028','72.035','72.040','72.115','72.045','72.047','72.102','72.051','72.053','72.056','72.087','72.091','72.158','72.104','73.203','73.201','72.601','72.610','72.404','72.407','72.412','72.417']},
{n:'Model Color Rust, Stain & Streaking',b:'Vallejo',c:'70.183',g:'ZY',p:['70.872','70.822','70.771','70.981','70.818','71.130','71.077','74.505 Light Rust']},
{n:'Model Air Basic Colors',b:'Vallejo',c:'71.174',g:'Y',p:['71.001','71.002','71.003','71.004','71.007','71.057','71.063','71.066']},
{n:'Model Air Basic Colors (16)',b:'Vallejo',c:'71.178',g:'Y',p:['71.001','71.002','71.003','71.004','71.005','71.007','71.008','71.013','71.027','71.031','71.033','71.036','71.037','71.040','71.050','71.057']},
{n:'Model Air Starter Set',b:'Vallejo',c:'71.647',g:'Y',x:'plus 70.601 Grey primer, 71.261 Airbrush Thinner, an exclusive Nova Wing I sci-fi miniature and a step-by-step guide',p:['71.119','71.244','71.078','71.269','71.042','71.006','71.004','71.063','71.072','71.057']},
{n:'Model Air Star Fighters Colors',b:'Vallejo',c:'71.612',g:'YƇ',p:['71.002','71.103','71.119','71.296','71.269','71.065','71.073','76.047']},
{n:'Game Color Purple Dragons',b:'Vallejo',c:'72.194',g:'Vi',x:'plus a step-by-step guide by Ángel Giráldez',p:['72.099','72.007','72.011','72.087','72.015','72.020','72.095','72.051']},
{n:'Game Color Aztec Dragons',b:'Vallejo',c:'72.195',g:'Vi',x:'plus a step-by-step guide by Ángel Giráldez',p:['72.098','72.100','72.006','72.011','72.014','72.029','72.061','72.094']},
{n:'Premium Color Opaque Basics',b:'Vallejo',c:'62.101',g:'ƌ',p:['62.001','62.003','62.005','62.010','62.020']},
{n:'Game Color Leather and Metal',b:'Vallejo',c:'72.189',g:'Viu',p:['72.098','72.061','72.063','72.062','72.036','72.042','72.044','72.091','72.094','72.052','72.053','72.054','72.055','72.056','72.057','72.060']},
{n:'Premium Color Fluorescent Colors',b:'Vallejo',c:'62.102',g:'ƍ',p:['62.031','62.036','62.037','62.038','62.039']},
{n:'Premium Color Metallic Colors',b:'Vallejo',c:'62.103',g:'Ǝ',p:['62.042','62.044','62.046','62.048','62.053']},
{n:'Premium Color Candy Colors',b:'Vallejo',c:'62.104',g:'Ə',p:['62.071','62.074','62.075','62.076','62.079']},
{n:'Model Color Wargames Basics',b:'Vallejo',c:'70.260',g:'Z',p:['70.951','70.927','70.957','70.963','70.891','70.940','70.950','70.997']},
{n:'Model Color Wargame Special',b:'Vallejo',c:'70.257',g:'Zf',p:['70.951','70.928','70.927','70.958','70.811','70.827','70.846','70.905','70.950','70.997','70.996','72.103','72.156','72.158','72.160','72.104']},
{n:'Model Color Napoleonic Colors French & British 1789-1815',b:'Vallejo',c:'70.149',g:'Z',p:['70.951','70.820','70.955','70.953','70.947','70.957','70.899','70.891','70.896','70.976','70.940','70.836','70.950','70.865','70.878','70.801']},
{n:'WWII Soviet Armour & Infantry',b:'Vallejo',c:'70.202',g:'Z',p:['70.886','70.924','70.890','70.894','70.988','70.880']},
{n:'WWII American Armour & Infantry',b:'Vallejo',c:'70.203',g:'Z',p:['70.886','70.893','70.988','70.887','70.879','70.873']},
{n:'WWII British Armour & Infantry',b:'Vallejo',c:'70.204',g:'Z',p:['70.897','70.924','70.988','70.921','70.914','70.983']},
{n:'WWII German Armour',b:'Vallejo',c:'70.205',g:'Z',p:['70.890','70.978','70.976','70.872','70.940','70.995']},
{n:'WWII German Infantry',b:'Vallejo',c:'70.206',g:'Z',p:['70.979','70.823','70.886','70.830','70.821','70.826']},
{n:'WWII German Waffen SS',b:'Vallejo',c:'70.207',g:'Z',p:['70.929','70.833','70.979','70.824','70.822','70.825']},
{n:'WWII Desert British & German Armour & Infantry',b:'Vallejo',c:'70.208',g:'Z',p:['70.884','70.988','70.881','70.879','70.847','70.819']},
{n:'Utility Paint Set WWII & WWIII',b:'Vallejo',c:'70.201',g:'Zw',p:['70.819','70.875','70.955','70.801','70.984','70.865','73.200','73.201']},
{n:'Model Air WWII USAAF Aircraft',b:'Vallejo',c:'71.185',g:'Y',p:['71.016','71.031','71.051','71.057','71.062','71.097','71.107','71.108','71.124','71.125','71.137','71.139','71.140','71.294','71.296','71.316']},
{n:'Model Air WWII British RAF & FAA',b:'Vallejo',c:'71.189',g:'Y',p:['71.031','71.057','71.062','71.078','71.108','71.109','71.110','71.126','71.273','71.279','71.302','71.307','71.309','71.323','71.324','71.407 Sky Grey']},
{n:'Model Air RLM Colors',b:'Vallejo',c:'71.193',g:'Y',p:['71.055','71.258','71.259','71.257','71.264','71.022','71.011','71.103','71.042','71.104','71.260','71.255','71.021','71.015','71.044','71.078']},
{n:'Model Air Soviet/Russian Su-27 Flanker',b:'Vallejo',c:'71.602',g:'Y',p:['71.317','71.333','71.334','71.335','71.337','71.343','71.344','71.345']},
{n:'Model Air Israeli Air Force (IAF) Post 1967 to Present',b:'Vallejo',c:'71.203',g:'Y',p:['71.125','71.327','71.126','71.321','71.328','71.277','71.120','70.615']},
{n:'Model Air USAF Vietnam War Scheme SEA',b:'Vallejo',c:'71.204',g:'Y',p:['71.125','71.294','71.289','71.329','71.023','71.296','71.057','71.279']},
{n:'Model Air Soviet/Russian Combat Helicopters',b:'Vallejo',c:'71.601',g:'Y',p:['71.023','71.049','71.092','71.244','71.247','71.298','71.332','71.338']},
{n:'Model Air US Army Air Corps ETO WWII',b:'Vallejo',c:'71.182',g:'Y',p:['71.316','71.051','71.097','71.137','71.124','71.016','71.107','71.062']},
{n:'Model Air US Army Air Corps MTO WWII',b:'Vallejo',c:'71.183',g:'Y',p:['71.316','71.051','71.108','71.137','71.031','71.140','71.139','71.107']},
{n:'Model Air US Army Air Corps CBI Pacific WWII',b:'Vallejo',c:'71.184',g:'Y',p:['71.125','71.294','71.296','71.051','71.137','71.124','71.016','71.062']},
{n:'Model Air Imperial Japanese Navy (IJN) pre-war to 1945',b:'Vallejo',c:'71.169',g:'Y',p:['71.325','71.322','71.310','71.311','71.312','71.418 IJN Medium Brown','71.419 Aotake Translucent Blue','71.062']},
{n:'Model Air Luftwaffe 1941 to end-war',b:'Vallejo',c:'71.166',g:'Y',p:['71.055','71.258','71.259','71.257','71.264','71.022','71.011','71.103']},
{n:'Model Air Luftwaffe pre-war to 1941',b:'Vallejo',c:'71.165',g:'Y',p:['71.042','71.104','71.260','71.255','71.021','71.015','71.044','71.078']},
{n:'Model Air RAF Day Fighters 1941-1945 & P.R.U.',b:'Vallejo',c:'71.162',g:'Y',p:['71.273','71.324','71.307','71.302','71.109','71.408 PRU Pink','71.057','71.279']},
{n:'Model Air RAF Desert Scheme & M.T.O. 1940-1945',b:'Vallejo',c:'71.163',g:'Y',p:['71.306','71.108','71.113','71.313','71.324','71.323','71.302','71.031']},
{n:'Model Air Luftwaffe Maritime & Tropical',b:'Vallejo',c:'71.164',g:'Y',p:['71.255','71.263','71.256','71.101','71.278','71.265','71.044','71.055']},
{n:'Model Air US Navy & USMC 1940-1945',b:'Vallejo',c:'71.157',g:'Y',p:['71.109','71.298','71.279','71.295','71.299','71.121','71.277','71.300']},
{n:'Model Air USAF Grey Schemes 70s to present',b:'Vallejo',c:'71.156',g:'Y',p:['71.277','71.097','71.273','71.274','71.275','71.120','70.615','71.276']},
{n:'Model Air US Navy & USMC 70s to present',b:'Vallejo',c:'71.155',g:'Y',p:['71.279','71.121','71.114','71.097','71.277','71.120','70.615','71.276']},
{n:'Model Air FAA Fleet Air Arm 1939-1945',b:'Vallejo',c:'71.147',g:'Y',p:['71.110','71.309','71.405 BS Dark Sea Grey','71.406 Light Slate Grey','71.407 Sky Grey','71.302','71.057','71.279']},
{n:'Model Air RAF Coastal Command 1939-1945',b:'Vallejo',c:'71.148',g:'Y',p:['71.323','71.324','71.110','71.309','71.302','71.306','71.057','71.279']},
{n:'Model Air Imperial Japanese Army (IJA) pre-war to 1945',b:'Vallejo',c:'71.152',g:'Y',p:['71.285','71.286','71.287','71.416 IJA Dark Beige','71.326','71.321','71.417 Aotake Translucent Green','71.062']},
{n:'Model Air RAF SEAC 1942-1945',b:'Vallejo',c:'71.146',g:'Y',p:['71.323','71.324','71.273','71.307','71.302','71.306','71.057','71.279']},
{n:'Model Air RAF Bomber & Training Command 1939-1945',b:'Vallejo',c:'71.145',g:'Y',p:['71.323','71.324','71.057','71.307','71.302','71.305','71.126','71.078']},
{n:'Model Air RAF special Battle of Britain',b:'Vallejo',c:'71.144',g:'Y',p:['71.323','71.324','71.302','71.009','71.404 No.1 Sky Blue Duck Egg Blue','71.057','71.126','71.305']},
{n:'Fantasy Color Series Elves & Gnomes',b:'Vallejo',c:'70.242',g:'ZV',x:'plus a step-by-step guide by Ángel Giráldez and José González',p:['70.918','70.845','70.909','70.963','70.877','70.814','70.990','72.019']},
{n:'Fantasy Color Series Face Painting',b:'Vallejo',c:'72.204',g:'Ƈ',x:'plus a step-by-step guide by Ángel Giráldez',p:['76.003','76.100','76.107','76.004','76.071','76.111','76.116','76.043']},
{n:'Fantasy Color Series Fire Fury',b:'Vallejo',c:'70.243',g:'ZVY',x:'plus a step-by-step guide by Ángel Giráldez and José González',p:['70.918','70.858','72.005','71.083','70.909','70.985']},
{n:'Xpress Color Starter Set',b:'Vallejo',c:'72.209',g:'x',x:'plus an exclusive primed miniature, a synthetic brush and a painting guide',p:['72.401','72.403','72.405','72.407','72.411','72.415','72.417','72.421','72.461','72.463','72.474','72.484']},
{n:'Model Air Color Selection',b:'Vallejo',c:'71.171',g:'Y',x:'plus 70.510 Gloss, 70.520 Matt and 70.522 Satin Varnish, 71.261 Airbrush Thinner, 71.262 Flow Improver and 73.214 Chipping Medium',p:['71.001','71.002','71.003','71.004','71.005','71.006','71.007','71.008','71.009','71.010','71.011','71.012','71.013','71.014','71.015','71.016','71.017','71.018','71.019','71.020','71.021','71.022','71.023','71.024','71.025','71.026','71.027','71.028','71.029','71.030','71.031','71.032','71.033','71.034','71.035','71.036','71.037','71.038','71.039','71.040','71.041','71.042','71.043','71.044','71.045','71.046','71.047','71.048','71.049','71.050','71.051','71.052','71.053','71.054','71.055','71.056','71.057','71.062','71.063','71.064','71.065','71.066','71.067','71.068','71.069','71.070','71.071','71.072','71.075','71.088','71.093','71.122','71.129','71.270']},
{n:'Game Air Creative Full Collection',b:'Vallejo',c:'72.185',g:'Ƈ',x:'plus 7 Surface Primers (70.600, 70.629, 70.632, 70.625, 70.630, 70.631, 70.602), 71.261 Airbrush Thinner and 71.262 Flow Improver',p:['76.001','76.034','76.003','76.100','76.107','76.004','76.071','76.109','76.005','76.006','76.007','76.008','76.010','76.012','76.111','76.013','76.014','76.114','76.076','76.016','76.116','76.022','76.019','76.118','76.023','76.021','76.020','76.024','76.120','76.121','76.026','76.027','76.122','76.032','76.123','76.028','76.035','76.031','76.063','76.062','76.036','76.040','76.043','76.042','76.115','76.045','76.047','76.048','76.049','76.050','76.051']},
{n:'Xpress Color Artist\'s Selection Case',b:'Vallejo',c:'72.184',g:'x',x:'plus 72.448 Xpress Medium, a colour chart and the Game Color User\'s Guide',p:['72.401','72.402','72.403','72.404','72.405','72.406','72.407','72.408','72.409','72.410','72.411','72.412','72.413','72.414','72.415','72.416','72.417','72.418','72.419','72.420','72.421','72.422','72.423','72.449','72.450','72.451','72.452','72.453','72.454','72.455','72.456','72.457','72.458','72.459','72.460','72.461','72.462','72.463','72.464','72.465','72.466','72.467','72.468','72.469','72.470','72.471','72.472','72.473','72.474','72.475','72.476','72.477','72.478','72.479','72.480','72.481','72.482','72.483','72.484']},
{n:'Model Color Combination Case',b:'Vallejo',c:'70.254',g:'Z',p:['70.919','70.918','70.928','70.835','70.944','70.745','70.845','70.843','70.746','70.858','70.949','70.953','70.911','70.851','70.956','70.909','70.908','70.926','70.817','70.957','70.859','70.748','70.945','70.812','70.749','70.811','70.960','70.751','70.901','70.962','70.809','70.925','70.752','70.961','70.841','70.808','70.966','70.754','70.838','70.969','70.970','70.954','70.827','70.922','70.975','70.741','70.986','70.821','70.763','70.806','70.978','70.881','70.887','70.976','70.923','70.921','70.872','70.819','70.873','70.822','70.769','70.983','70.984','70.877','70.981','70.982','70.985','70.943','70.816','70.994','70.989','70.869','70.774','70.950','70.997','70.864','70.863','70.996','70.998','70.801']},
{n:'Model Color Basic Case',b:'Vallejo',c:'70.252',g:'Z',x:'plus 70.521 Metal Medium, 70.520 Matt, 70.510 Gloss and 70.522 Satin Varnish and 70.524 Thinner',p:['70.951','70.919','70.820','70.918','70.815','70.845','70.843','70.876','70.955','70.927','70.952','70.953','70.956','70.909','70.908','70.926','70.817','70.957','70.959','70.811','70.965','70.899','70.930','70.961','70.963','70.970','70.980','70.895','70.920','70.891','70.827','70.850','70.886','70.830','70.924','70.893','70.890','70.988','70.941','70.887','70.882','70.879','70.921','70.889','70.917','70.914','70.824','70.872','70.847','70.983','70.940','70.846','70.984','70.913','70.981','70.818','70.982','70.993','70.883','70.971','70.907','70.989','70.992','70.870','70.991','70.866','70.995','70.950','70.861','70.997','70.863','70.878','70.998','70.801','70.999']},
{n:'Military Model Color Case',b:'Vallejo',c:'70.253',g:'Z',x:'plus 70.520 Matt Varnish, 70.524 Thinner, 73.212 Decal Softener and 73.213 Decal Fix',p:['70.951','70.955','70.766','70.837','70.953','70.947','70.965','70.754','70.756','70.980','70.757','70.895','70.897','70.758','70.979','70.967','70.922','70.823','70.975','70.886','70.830','70.759','70.896','70.924','70.893','70.890','70.894','70.741','70.821','70.988','70.762','70.763','70.740','70.941','70.881','70.887','70.976','70.764','70.923','70.879','70.921','70.914','70.880','70.847','70.767','70.761','70.765','70.874','70.873','70.871','70.822','70.977','70.769','70.875','70.983','70.940','70.846','70.984','70.981','70.982','70.814','70.985','70.971','70.906','70.972','70.772','70.816','70.867','70.773','70.866','70.868','70.995','70.950','70.997','70.863','70.801']},
{n:'Game Color Foundation Case',b:'Vallejo',c:'72.180',g:'V',x:'plus a colour chart and the Game Color User\'s Guide',p:['72.001','72.101','72.098','72.034','72.003','72.100','72.107','72.108','72.099','72.004','72.071','72.109','72.005','72.006','72.007','72.038','72.110','72.008','72.009','72.106','72.010','72.012','72.011','72.111','72.112','72.013','72.014','72.113','72.114','72.076','72.015','72.016','72.116','72.117','72.022','72.019','72.118','72.023','72.021','72.020','72.096','72.119','72.024','72.120','72.121','72.025','72.026','72.027','72.122','72.032','72.030','72.029','72.123','72.028','72.035','72.031','72.145','72.067','72.061','72.063','72.062','72.036','72.039','72.040','72.043','72.042','72.115','72.124','72.066','72.044','72.045','72.047','72.095','72.102','72.048','72.148','72.049','72.050','72.155','72.051']},
{n:'Mecha Color Basic Case',b:'Vallejo',c:'69.990',g:'ƂƄƃƅƆ',x:'plus 5 Mecha primers (70.640-70.644), 69.701-69.703 Mecha varnishes, 71.261 Airbrush Thinner, 71.262 Flow Improver, 73.212 Decal Softener, 73.214 Chipping Medium and a user\'s guide',p:['69.001','69.002','69.003','69.004','69.005','69.006','69.007','69.008','69.009','69.010','69.011','69.012','69.013','69.014','69.015','69.016','69.017','69.018','69.019','69.020','69.021','69.022','69.023','69.024','69.025','69.026','69.027','69.028','69.029','69.030','69.031','69.032','69.033','69.034','69.035','69.036','69.037','69.038','69.039','69.040','69.041','69.042','69.054','69.055','69.056','69.057','69.058','69.059','69.060','69.061','69.062','69.063','69.064','69.065','69.066','69.067','69.068','69.505','69.507','69.515','69.518','69.521','69.522','69.813','69.814','69.817','69.818','69.821']},
{n:'Panzer Colors',b:'Vallejo',c:'70.108',g:'Z',p:['70.890','70.978','70.879','70.880','70.872','70.916','70.862','70.865']},
{n:'Face & Skin Tones',b:'Vallejo',c:'70.124',g:'Z',p:['70.928','70.815','70.835','70.803','70.845','70.955','70.927','70.860']},
{n:'Allied Forces WWII',b:'Vallejo',c:'70.109',g:'Z',p:['70.951','70.860','70.837','70.895','70.891','70.922','70.924','70.893','70.894','70.988','70.921','70.889','70.874','70.873','70.950','70.863']},
{n:'German Camouflage WWII',b:'Vallejo',c:'70.114',g:'Z',p:['70.835','70.969','70.833','70.979','70.823','70.830','70.896','70.821','70.826','70.824','70.871','70.822','70.825','70.964','70.816','70.801']},
{n:'Naval (Steam Era)',b:'Vallejo',c:'70.146',g:'Z',p:['70.820','70.948','70.911','70.926','70.930','70.961','70.974','70.970','70.941','70.916','70.913','70.985','70.907','70.989','70.862','70.801']},
{n:'Face Painting',b:'Vallejo',c:'70.119',g:'Z',p:['70.928','70.815','70.804','70.876','70.859','70.812','70.814','70.950']},
{n:'Black & White',b:'Vallejo',c:'70.151',g:'Z',p:['70.951','70.918','70.986','70.821','70.983','70.994','70.992','70.950']},
{n:'Waffen-SS Camouflage',b:'Vallejo',c:'70.180',g:'Z',p:['70.845','70.967','70.741','70.740','70.872','70.822','70.940','70.981']},
{n:'German Field Grey',b:'Vallejo',c:'70.181',g:'Z',p:['70.845','70.897','70.885','70.830','70.892','70.905','70.868','70.950']},
{n:'Folkestone Basics',b:'Vallejo',c:'70.101',g:'Z',p:['70.951','70.915','70.851','70.908','70.926','70.899','70.901','70.850','70.975','70.875','70.984','70.981','70.989','70.950','70.997','70.996']},
{n:'Basic Colors USA',b:'Vallejo',c:'70.140',g:'Z',p:['70.951','70.955','70.952','70.956','70.957','70.959','70.902','70.962','70.968','70.890','70.976','70.984','70.913','70.950','70.997','70.996']},
{n:'Medieval Colors',b:'Vallejo',c:'70.142',g:'Z',p:['70.951','70.843','70.860','70.915','70.947','70.859','70.810','70.809','70.838','70.884','70.921','70.872','70.950','70.997','70.996','70.998']},
{n:'American Civil War',b:'Vallejo',c:'70.256',g:'Z',p:['70.951','70.845','70.908','70.807','70.899','70.844','70.898','70.896','70.872','70.877','70.981','70.943','70.990','70.950','70.865','70.801']},
{n:'Face & Skin Tones (16 colours)',b:'Vallejo',c:'70.258',g:'Z',p:['70.928','70.815','70.803','70.845','70.876','70.860','70.929','70.858','70.909','70.859','70.810','70.899','70.941','70.921','70.906','70.950']},
{n:'American Revolution',b:'Vallejo',c:'70.259',g:'Z',p:['70.951','70.845','70.929','70.817','70.965','70.970','70.968','70.986','70.976','70.921','70.871','70.846','70.992','70.950','70.997','70.996']},
{n:'German Camouflage Uniforms WWII',b:'Vallejo',c:'70.261',g:'Z',p:['70.955','70.756','70.758','70.967','70.893','70.741','70.821','70.740','70.822','70.875','70.940','70.846','70.984','70.913','70.981','70.985']},
{n:'Metallic Colors',b:'Vallejo',c:'70.118',g:'Z',p:['70.997','70.863','70.996','70.878','70.998','70.801','70.999','70.800']},
{n:'Wood & Leather',b:'Vallejo',c:'70.182',g:'Z',p:['70.923','70.872','70.847','70.983','70.981','70.950','70.828','70.939']},
{n:'Rust & Corrosion',b:'Vallejo',c:'70.262',g:'ZY',p:['70.981','70.985','71.129','71.080','71.042','74.506','74.513','74.521']},
{n:'Winter Weathering',b:'Vallejo',c:'70.263',g:'YZ',p:['71.001','71.279','71.080','74.501','74.506','74.521','70.981','73.214']},
{n:'Railroad Weathering',b:'Vallejo',c:'70.264',g:'ZY',p:['70.981','71.042','74.506','74.513','74.521','76.813','76.817','76.818']},
{n:'Earth Tones',b:'Vallejo',c:'70.141',g:'Z',p:['70.820','70.918','70.911','70.886','70.986','70.884','70.987','70.941','70.887','70.882','70.879','70.819','70.916','70.875','70.856','70.994']},
{n:'German AFV Colors WWII',b:'Vallejo',c:'70.255',g:'Z',p:['70.766','70.897','70.979','70.890','70.762','70.764','70.879','70.847','70.767','70.761','70.814','70.985','70.883','70.868','70.995','70.950']},
{n:'Liquid Metal Metallic Set',b:'Vallejo',c:'70.199',g:'Ɖ',p:['70.790','70.791','70.792','70.793']},
{n:'Metallic Colors',b:'Vallejo',c:'71.176',g:'Y',p:['71.063','71.065','71.066','71.067','71.068','71.071','71.072','71.073']},
{n:'German WWII Europe & Africa',b:'Vallejo',c:'71.208',g:'Y',p:['71.115','71.019','71.056','71.075','71.268','71.025','71.041','71.092','71.057','71.271','71.119','71.272','71.116','71.117','71.118','71.270']},
{n:'Metallic Effects',b:'Vallejo',c:'71.181',g:'Y',p:['71.062','71.063','71.064','71.065','71.066','71.067','71.068','71.069','71.070','71.071','71.072','71.073','71.077','71.080','71.082','71.097']},
{n:'Allied Forces WWII',b:'Vallejo',c:'71.180',g:'Y',p:['71.007','71.009','71.012','71.014','71.016','71.017','71.026','71.028','71.029','71.039','71.043','71.045','71.047','71.049','71.051','71.054']},
{n:'German/Allied WWII',b:'Vallejo',c:'71.190',g:'Y',p:['71.001','71.011','71.012','71.015','71.016','71.017','71.024','71.025','71.028','71.039','71.040','71.041','71.043','71.057','71.081','71.096']},
{n:'Railway Colors (Europe)',b:'Vallejo',c:'71.191',g:'Y',p:['71.001','71.014','71.019','71.028','71.037','71.039','71.049','71.057','70.522','71.062','71.069','71.076','71.078','71.080','71.084','71.090']},
{n:'Building Colors',b:'Vallejo',c:'71.192',g:'Y',p:['71.001','71.002','71.004','71.006','71.007','71.010','71.027','71.029','71.036','71.042','71.050','71.057','70.510','71.072','71.073','71.085']},
{n:'Weathering Colors',b:'Vallejo',c:'71.194',g:'Y',p:['71.001','71.015','71.028','71.029','71.036','71.044','71.050','71.053','71.056','71.057','71.069','71.073','71.076','71.079','71.080','70.520']},
{n:'Kriegsmarine WWII German Colors',b:'Vallejo',c:'71.615',g:'Y',p:['71.012','71.049','71.050','71.051','71.084','71.119','71.121','70.522']},
{n:'Titanic Colors',b:'Vallejo',c:'71.646',g:'Y',p:['71.270','71.288','71.078','71.443','71.442','71.027','71.444','71.057']},
{n:'Ruins & Rubble',b:'Vallejo',c:'71.214',g:'Y',p:['71.029','71.031','71.074','71.077','71.079','71.112','71.131','71.133']},
{n:'Rust & Chipping Effects',b:'Vallejo',c:'71.186',g:'Y',p:['70.605','71.042','71.080','71.129','71.130','71.033','73.214','70.520']},
{n:'Old & New Wood Effects',b:'Vallejo',c:'71.187',g:'Y',p:['71.075','71.141','71.027','71.077','71.032','71.131','70.614','74.517']},
{n:'IJA Colors Early/Late 1937-1945',b:'Vallejo',c:'71.160',g:'Y',p:['70.611','71.136','71.134','71.035','71.135','70.610','71.093','71.042']},
{n:'Soviet WWII Camo Colors',b:'Vallejo',c:'71.188',g:'Y',p:['70.609','71.281','71.043','71.012','71.283','71.282','71.057','71.119']},
{n:'MERDC Camo Colors',b:'Vallejo',c:'71.202',g:'Y',p:['71.057','71.137','71.138','71.139','71.279','71.289','71.294','70.522']},
{n:'German Colors 1927-1941',b:'Vallejo',c:'71.205',g:'Y',p:['71.420','71.038','71.019','71.115','71.056','71.042','71.268','71.075']},
{n:'German Colors 1940-1945',b:'Vallejo',c:'71.206',g:'Y',p:['71.075','71.056','71.025','71.041','71.092','71.019','71.271','71.119']},
{n:'Russian Greens (1928 to Present)',b:'Vallejo',c:'71.613',g:'Y',p:['71.010','71.012','71.013','71.017','71.018','71.081','71.247','71.281']},
{n:'WWII British Colors UK/BEF/Europe 1939-1945',b:'Vallejo',c:'71.614',g:'Y',p:['71.005','71.038','71.039','71.284','71.316','71.324','71.330','70.607']},
{n:'WWII British Colors Africa 1939-1943',b:'Vallejo',c:'71.622',g:'Y',p:['71.400','71.143','71.031','71.030','71.309','71.012','71.043','71.057']},
{n:'WWII US Army Europe & North Africa 1942-1945',b:'Vallejo',c:'71.625',g:'Y',p:['71.001','71.132','71.075','71.138','71.137','71.289','71.303','71.043']},
{n:'WWII USMC Colors Sand Patterns 1942-1945',b:'Vallejo',c:'71.624',g:'Y',p:['71.075','71.037','71.293','71.290','71.043','71.057']},
{n:'DAK Colors 1941-1944',b:'Vallejo',c:'71.207',g:'Y',p:['71.117','71.272','71.116','71.118','71.092','71.056']},
{n:'US Modern Desert Colors',b:'Vallejo',c:'71.209',g:'Y',p:['71.029','71.140','71.291','71.122','71.075','71.132']},
{n:'IDF Colors',b:'Vallejo',c:'71.210',g:'Y',p:['71.043','70.614','71.141','71.142','71.023','70.522']},
{n:'British Caunter Colors',b:'Vallejo',c:'71.211',g:'Y',p:['71.288','71.143','71.401','71.012','71.330','71.402']},
{n:'MERDC Desert Colors',b:'Vallejo',c:'71.212',g:'Y',p:['71.291','71.138','71.293','71.139','71.057','70.522']},
{n:'Wheels & Tracks',b:'Vallejo',c:'71.213',g:'Y',p:['71.075','71.080','71.315','71.042','71.057','71.072']},
{n:'Metallic Panel',b:'Vallejo',c:'77.601',g:'ƈ',p:['77.701','77.703','77.712','77.724']},
{n:'Jet Exhaust',b:'Vallejo',c:'77.602',g:'ƈ',p:['77.701','77.704','77.711','77.713']},
{n:'Aluminium Dope',b:'Vallejo',c:'77.603',g:'ƈ',p:['77.706','77.707','77.716','77.717']},
{n:'Engine',b:'Vallejo',c:'77.604',g:'ƈ',p:['77.702','77.710','77.720','77.723']},
{n:'Matte Classics (The Essentials)',b:'FolkArt',c:'5211',g:'Ƙ',x:'12 bottles, two of each colour',p:['Titanium White','Apple Red','Yellow Lemon','Green','True Blue','Licorice']},
{n:'Multi-Surface Basics',b:'FolkArt',c:'7508',g:'ƙƚ',p:['Wicker White','Engine Red','Daffodil Yellow','Bright Green','Ink Spot','Lavender','Camel','Bark Brown','Dove Gray','Licorice']},
{n:'Multi-Surface Brights',b:'FolkArt',c:'7507',g:'ƙƚ',p:['Baby Pink','Pink Melon','Vivid Orange','Moon Yellow','Lime Green','Patina','Cayman Blue','Medium Blue','Light Lavender','Lavender']},
{n:'Multi-Surface Celebrations',b:'FolkArt',c:'7510',g:'ƙƚ',p:['Wicker White','Baby Pink','Apple Red','Pure Orange','Daffodil Yellow','Bright Green','Light Lavender','Teddy Bear Brown','14K Gold','Silver Sterling']},
{n:'Multi-Surface Artisan',b:'FolkArt',c:'36684',g:'ƙƚ',p:['Vintage White','Fire Coral','Magenta','Canyon Sunset','Moon Yellow','Fresh Cut Grass','Thicket','Blue Peacock','Juneberry','Licorice']},
{n:'Color Modulation Set Olive Drab Version',b:'Mr. Hobby',c:'CS581',g:'Ǳ',p:['Olive Drab 2','OD Highlight 1','OD Highlight 2','OD Shadow']},
{n:'Color Modulation Set Dark Yellow Version',b:'Mr. Hobby',c:'CS582',g:'Ǳ',p:['Dark Yellow','DY Highlight 1','DY Highlight 2','DY Shadow']},
{n:'Color Modulation Set German Gray Version',b:'Mr. Hobby',c:'CS583',g:'Ǳ',p:['German Gray','GG Highlight 1','GG Highlight 2','GG Shadow']},
{n:'Color Modulation Set Russian Green Version',b:'Mr. Hobby',c:'CS584',g:'Ǳ',p:['RG CM Base','RG Highlight 1','RG Highlight 2','RG Shadow']},
{n:'Bishoujo Figure Flesh Set',b:'Mr. Hobby',c:'CS551',g:'ǯ',p:['Pale Orange','Carrot Orange','Milky Peach','Coral Pink']},
{n:'Scalecolor Collection (all 63 colours)',b:'Scale75',g:'7',p:['SC00','SC01','SC02','SC03','SC04','SC05','SC06','SC07','SC08','SC09','SC10','SC11','SC12','SC13','SC14','SC15','SC16','SC17','SC18','SC19','SC20','SC21','SC22','SC23','SC24','SC25','SC26','SC27','SC28','SC29','SC30','SC31','SC32','SC33','SC34','SC35','SC36','SC37','SC38','SC39','SC40','SC41','SC42','SC43','SC44','SC45','SC46','SC47','SC48','SC49','SC50','SC51','SC52','SC53','SC54','SC55','SC56','SC57','SC58','SC59','SC60','SC61','SC62']},
{n:'Fantasy & Games Collection (all 48 colours)',b:'Scale75',g:'8',p:['SFG00','SFG01','SFG02','SFG03','SFG04','SFG05','SFG06','SFG07','SFG08','SFG09','SFG10','SFG11','SFG12','SFG13','SFG14','SFG15','SFG16','SFG17','SFG18','SFG19','SFG20','SFG21','SFG22','SFG23','SFG24','SFG25','SFG26','SFG27','SFG28','SFG29','SFG30','SFG31','SFG32','SFG33','SFG34','SFG35','SFG36','SFG37','SFG38','SFG39','SFG40','SFG41','SFG42','SFG43','SFG44','SFG45','SFG46','SFG47']},
{n:"Metal n' Alchemy Collection",b:'Scale75',c:'SSE-130',g:'%',x:'Plus 3 painting tutorial booklets',p:['SC63','SC64','SC65','SC66','SC67','SC68','SC69','SC70','SC71','SC72','SC73','SC74','SC75','SC76','SC77','SC78','SC87','SC88','SC89','SC90','SC91','SC92','SC93','SC94']},
{n:'Color Forge (Metallics, Fluor & Inks, 48 colours)',b:'Scale75',g:'%*@',x:'Plus a wooden tray',p:['SC63','SC64','SC65','SC66','SC67','SC68','SC69','SC70','SC71','SC72','SC73','SC74','SC75','SC76','SC77','SC78','SC87','SC88','SC89','SC90','SC91','SC92','SC93','SC94','SC79','SC80','SC81','SC82','SC83','SC84','SC85','SC86','SC95','SC96','SC97','SC98','SC99','SC100','SC101','SC102','SFX00','SFX01','SFX02','SFX03','SFX04','SFX05','SFX06','SFX07']},
{n:"Metal n' Alchemy Copper Series",b:'Scale75',c:'SSE-021',g:'%',p:['SC87','SC88','SC89','SC90','SC91','SC92','SC93','SC94']},
{n:"Metal n' Alchemy Golden Series",b:'Scale75',c:'SSE-010',g:'%',p:['SC71','SC72','SC73','SC74','SC75','SC76','SC77','SC78']},
{n:"Metal n' Alchemy Steel Series",b:'Scale75',c:'SSE-009',g:'%',p:['SC63','SC64','SC65','SC66','SC67','SC68','SC69','SC70']},
{n:'War Front Collection (all 64 colours)',b:'Scale75',g:'Ƕ',p:['SW00','SW01','SW02','SW03','SW04','SW05','SW06','SW07','SW08','SW09','SW10','SW11','SW12','SW13','SW14','SW15','SW16','SW17','SW18','SW19','SW20','SW21','SW22','SW23','SW24','SW25','SW26','SW27','SW28','SW29','SW30','SW31','SW32','SW33','SW34','SW35','SW36','SW37','SW38','SW39','SW40','SW41','SW42','SW43','SW44','SW45','SW46','SW47','SW48','SW49','SW50','SW51','SW52','SW53','SW54','SW55','SW56','SW57','SW58','SW59','SW60','SW61','SW62','SW63']},
{n:'NMM Paint Set (Non Metallic Metal, steel)',b:'Scale75',c:'SSE-001',g:'7',p:['SC01','SC02','SC03','SC04','SC05','SC06','SC07','SC08']},
{n:'NMM Paint Set (Non Metallic Metal, gold)',b:'Scale75',c:'SSE-002',g:'7',p:['SC09','SC10','SC11','SC12','SC13','SC14','SC15','SC16']},
{n:'Flesh Paint Set',b:'Scale75',c:'SSE-003',g:'7',p:['SC17','SC18','SC19','SC20','SC21','SC22','SC23','SC24']},
{n:'Wood and Leather Paint Set',b:'Scale75',c:'SSE-004',g:'7',p:['SC25','SC26','SC27','SC28','SC29','SC30','SC31','SC32']},
{n:'Blood and Fire Red Paint Set',b:'Scale75',c:'SSE-005',g:'7',p:['SC33','SC34','SC35','SC36','SC37','SC38','SC39','SC40']},
{n:'Colors of Nature Green Paint Set',b:'Scale75',c:'SSE-006',g:'7',p:['SC41','SC42','SC43','SC44','SC45','SC46','SC47','SC48']},
{n:'Sky and Ice Blue Paint Set',b:'Scale75',c:'SSE-007',g:'7',p:['SC49','SC50','SC51','SC52','SC53','SC54','SC55','SC56']},
{n:'Black & White Paint Set',b:'Scale75',c:'SSE-008',g:'7',p:['SC00','SC57','SC58','SC59','SC60','SC61','SC62','SC01']},
{n:'Human Eyes',b:'Scale75',c:'SSE-056',g:'8',x:'Plus a Paint Retarder (medium)',p:['SFG00','SFG01','SFG04','SFG17','SFG20','SFG26','SFG35']},
{n:'Velvet Skin',b:'Scale75',c:'SSE-059',g:'87',p:['SFG04','SFG14','SFG15','SFG19','SFG35','SFG40','SC17','SC18']},
{n:'Essentials Basic Colors Set',b:'Scale75',c:'SSE-075',g:'7',p:['SC00','SC01','SC13','SC20','SC28','SC36','SC40','SC51']},
{n:'Essentials 2 Basic Colors Set',b:'Scale75',c:'SSE-076',g:'7',p:['SC05','SC08','SC11','SC19','SC30','SC43','SC55','SC61']},
{n:'Highland Tartans Paint Set',b:'Scale75',g:'7',p:['SC37','SC42','SC54','SC11','SC00','SC41','SC52','SC35']},
{n:'Fantasy & Games Shades of Doom',b:'Scale75',g:'8',p:['SFG00','SFG42','SFG43','SFG44','SFG45','SFG46','SFG47','SFG01']},
{n:'Fantasy & Games Creatures from Hell',b:'Scale75',g:'8',p:['SFG02','SFG03','SFG04','SFG05','SFG06','SFG07','SFG08','SFG09']},
{n:'Fantasy & Games Unnatural Flesh',b:'Scale75',c:'SSE-015',g:'8',p:['SFG10','SFG11','SFG12','SFG13','SFG14','SFG15','SFG16','SFG17']},
{n:'Fantasy & Games Orcs and Goblins',b:'Scale75',g:'8',p:['SFG18','SFG19','SFG20','SFG21','SFG22','SFG23','SFG24','SFG25']},
{n:'Fantasy & Games Elven Colours',b:'Scale75',g:'8',p:['SFG26','SFG27','SFG28','SFG29','SFG30','SFG31','SFG32','SFG33']},
{n:'Fantasy & Games Steam and Punk',b:'Scale75',g:'8',p:['SFG34','SFG35','SFG36','SFG37','SFG38','SFG39','SFG40','SFG41']},
{n:'Fantasy & Games Makeup',b:'Scale75',g:'8',p:['SFG01','SFG04','SFG11','SFG16','SFG19','SFG32','SFG42','SFG46']},
{n:'Fantasy & Games Basic Colors',b:'Scale75',g:'8',p:['SFG00','SFG01','SFG03','SFG08','SFG14','SFG23','SFG30','SFG35']},
{n:'Fantasy & Games Basic Colors II',b:'Scale75',g:'8',p:['SFG06','SFG17','SFG19','SFG20','SFG26','SFG27','SFG33','SFG38']},
{n:'ATOM Modern USAF-Navy Colors',b:'AMMO by Mig',c:'ATOM-20700',g:'_',p:['ATOM-20001','ATOM-20051','ATOM-20074','ATOM-20077','ATOM-20124','ATOM-20129','ATOM-20131','ATOM-20133','ATOM-20134','ATOM-20138','ATOM-20148','ATOM-20162']},
{n:'ATOM Luftwaffe WWII Colors',b:'AMMO by Mig',c:'ATOM-20701',g:'_',p:['ATOM-20024','ATOM-20026','ATOM-20067','ATOM-20075','ATOM-20077','ATOM-20078','ATOM-20101','ATOM-20127','ATOM-20130','ATOM-20141','ATOM-20147','ATOM-20157']},
{n:'ATOM Metallic Colors',b:'AMMO by Mig',c:'ATOM-20702',g:'_',p:['ATOM-20164','ATOM-20165','ATOM-20166','ATOM-20167','ATOM-20169','ATOM-20170','ATOM-20171','ATOM-20172','ATOM-20173','ATOM-20174','ATOM-20175','ATOM-20176']},
{n:'ATOM Rust & Tracks',b:'AMMO by Mig',c:'ATOM-20703',g:'_',p:['ATOM-20047','ATOM-20051','ATOM-20052','ATOM-20053','ATOM-20054','ATOM-20055','ATOM-20056','ATOM-20057','ATOM-20058','ATOM-20060','ATOM-20063','ATOM-20064']},
{n:'ATOM German Tank Colors WWII',b:'AMMO by Mig',c:'ATOM-20704',g:'_',p:['ATOM-20002','ATOM-20005','ATOM-20010','ATOM-20012','ATOM-20046','ATOM-20062','ATOM-20067','ATOM-20080','ATOM-20081','ATOM-20144','ATOM-20160','ATOM-20177']},
{n:'ATOM Russian Tanks Colors WWII',b:'AMMO by Mig',c:'ATOM-20705',g:'_',p:['ATOM-20000','ATOM-20029','ATOM-20063','ATOM-20069','ATOM-20071','ATOM-20072','ATOM-20073','ATOM-20083','ATOM-20092','ATOM-20098','ATOM-20163','ATOM-20177']},
{n:'ATOM Basic Wargames Colors I',b:'AMMO by Mig',c:'ATOM-20706',g:'_',p:['ATOM-20000','ATOM-20018','ATOM-20027','ATOM-20029','ATOM-20033','ATOM-20041','ATOM-20051','ATOM-20055','ATOM-20084','ATOM-20110','ATOM-20151','ATOM-20163']},
{n:'ATOM Basic Wargames Colors II',b:'AMMO by Mig',c:'ATOM-20707',g:'_',p:['ATOM-20002','ATOM-20016','ATOM-20022','ATOM-20032','ATOM-20034','ATOM-20042','ATOM-20045','ATOM-20058','ATOM-20092','ATOM-20108','ATOM-20114','ATOM-20150']},
{n:'Pure Pigments Base Set',b:'Kimera Kolors',g:'Ç',x:'Plus a Satin medium',p:['The White','Carbon Black','Violet','Phthalo Green','Phthalo Blue GS','Phthalo Blue RS','Magenta','The Red','Red Oxide','Yellow Oxide','Orange','Warm Yellow','Cold Yellow']},
{n:'Pure Pigments Expansion Set 1: Colors of Nature',b:'Kimera Kolors',g:'Ç',x:'Plus a 24-page booklet with mixing charts and a skintone tutorial',p:['Oxide Brown Dark','Oxide Brown Medium','Oxide Brown Light','Mars Orange','Dark Ochre','Honey Moon Yellow','Diarylide Yellow','Alizarin Crimson','Royal Brown','Ultramarine Blue','Toluidine Red','Purple','Oxide Green','Cobalt Bluegreen']},
{n:'Pure Pigments Shifted Primaries',b:'Kimera Kolors',g:'Ç',p:['Turquoise Deep','Indigo','Perylene Violet','Scarlet','Permanent Yellow','Emerald Green']},
{n:'Velvet Primaries',b:'Kimera Kolors',g:'Ý',p:['Red','Yellow','Black','White','Blue','Magenta']},
{n:'Velvet Goldleaf',b:'Kimera Kolors',g:'Ý',p:['Rust','Rich Gold','Green Gold','Acid Green','Forest Green','Petroleum']},
{n:'Velvet Hot and Cold',b:'Kimera Kolors',g:'Ý',p:['Dark Ocean','Deep Turquoise','Phthalo Green','Tomato','Flame Orange','Egg Yolk']},
{n:'Velvet Purple Dusk',b:'Kimera Kolors',g:'Ý',p:['Indigo','Violet','Dark Purple','Perylene Violet','Wine','Carmine']},
{n:'Velvet Light Blender: Blushing Sun',b:'Kimera Kolors',g:'ǹ',p:['Vanilla','Champagne','Aged Linen','Porcelain','Melon','Apricot']},
{n:'Velvet Light Blender: Muted Moon',b:'Kimera Kolors',g:'ǹ',p:['Green Tea','Celeste','Uranian Sky','Lavender','Dusty Rose','Titan Buff']},
{n:'Signature: Danilo Cartacci, Never Without',b:'Kimera Kolors',g:'Ð',p:['Cartacci Red','Golden Brown','Kiwi Brown','Caucasian Skin','Samurai Green','Silver Grey']},
{n:'Signature: Michal Pisarski, Non Metallic Metal',b:'Kimera Kolors',g:'Ð',p:['Iron Hue','Cloudy Sky','Sun Ray','Ground Brown','Morning Sky','Fallen Grass']},
{n:'Signature: Fabrizio Russo, The Dark Side of Paint',b:'Kimera Kolors',g:'Ð',p:['Darkness','Deep Rusto','Viridian Grim','Poison Green','Bone Khaki','Dark Honey']},
{n:'Signature: Robert Karlsson, Dark Fairy Tales',b:'Kimera Kolors',g:'Ð',p:['Salmon Skin','Pink Skin','Fuchsia Skin','Sea Blue','Blue Black','Gold 79']},
{n:'Signature: Massimiliano Richiero, Pastel Notes',b:'Kimera Kolors',g:'Ð',p:['Dark Mud','Soft Green','Cold Armour','Cherry Wood','Peach Skin','Tooth and Nails']},
{n:'Signature: Marc Masclans, Skin Kolors',b:'Kimera Kolors',g:'Ð',p:['Pale Carmine Red','Middle Brown','Pumpkin','Shiny Skintone','Black Skintone','Ivory Light']},
// The site lists Speedpaint 2.0 only, so this original (1.0) set is matched to the 2.0 paints of the same names.
{n:'Speedpaint Mega Set (original 1.0)',b:'Army Painter',c:'WP8053',g:'S',x:'plus Speedpaint Medium and a brush',
 p:['Slaughter Red','Blood Red','Purple Alchemy','Hive Dweller Purple','Crusader Skin','Dark Wood','Fire Giant Orange','Zealot Yellow','Sand Golem','Hardened Leather','Pallid Bone','Malignant Green','Camo Cloak','Magic Blue','Highlord Blue','Plasmatic Bolt','Runic Grey','Grim Black','Gravelord Grey','Cloudburst Blue','Holy White','Orc Skin','Absolution Green']},
{n:'Warhammer Tone Pro Paint Starter Set',b:'Citadel / Warhammer',g:'p',p:['Blackstone Void|T1','Blackstone Void|T5','Blue Gorkshroom|T3','Ultramar Blue|T3','Bloodtoof Red|T3','Hawkshroud Yellow|T3','Megaboss Yellow|T3','Chotec Orange|T4','Hierotek Green|T3','Lustria Green|T3','Shading Medium','Blending Medium']},
{n:'Warhammer 40,000 Paints + Tools Set',b:'Citadel / Warhammer',g:'bslct',src:'https://www.waylandgames.co.uk/warhammer-40-000-paints-tools-set-52170199001',
 x:'plus clippers, mould line remover and brush',p:['Abaddon Black','Corax White','Wraithbone','Naggaroth Night','Macragge Blue','Leadbelcher','Balthasar Gold',"Bugman's Glow",'Mephiston Red','Thunderhawk Blue','Magos Purple','Agrax Earthshade','Armageddon Dust']},
{n:'Reaper Learn to Paint Kit: Core Skills',b:'Reaper',c:'08906',g:'{}[',x:'Plus 3 Bones miniatures, 2 brushes and a guide by Rhonda Bender',p:['09030','09037','09054','09200','09408','09413','09432','09433','09439','09452','09472']},
{n:'Reaper Learn to Paint Kit: Layer Up!',b:'Reaper',g:'{}[',x:'Plus 3 Bones miniatures, 2 brushes, an empty bottle and a guide by Rhonda Bender',p:['09007','09042','Heather Blue','Dragon Red','Bleached Linen','Ebony Flesh','Tawny Flesh','Dragon Bronze','Filigree Silver','Brilliant Red','Woodland Brown']},
{n:'Reaper Master Series Paints Starter Paint Set',b:'Reaper',c:'09984',g:'{}[',p:['Blood Red','Candlelight Yellow','Naga Green','Cyan Blue','Imperial Purple','Solid Black','Linen White','Cloudy Grey','Muddy Brown','Tanned Skin','Blade Steel','New Gold']},
{n:'Space Marines: Intercessors + Paints Set',b:'Citadel / Warhammer',g:'bslct',x:'Plus 2 Intercessors, 2 bases and a Starter Brush',p:['Abaddon Black','Macragge Blue','Mournfang Brown','Leadbelcher','Retributor Armour','Corax White']},
{n:'Orks: Boyz + Paints Set',b:'Citadel / Warhammer',g:'bslct',x:'Plus 2 Ork Boyz, 1 Gretchin, 3 bases and a Starter Brush',p:['Abaddon Black','Orruk Flesh','Mournfang Brown','Leadbelcher','Zandri Dust','Corax White']},
{n:'Stormcast Eternals Liberators + Paint Set',b:'Citadel / Warhammer',g:'bslct',x:'Plus 3 Liberators, 3 bases and a Starter Brush',p:['Retributor Armour','Kantor Blue','Corax White','Leadbelcher','Agrax Earthshade','Astrogranite']},
{n:'Stormcast Eternals Vindictors + Paint Set',b:'Citadel / Warhammer',g:'bslct',x:'Plus Vindictor miniatures, bases and a Starter Brush',p:['Retributor Armour','Kantor Blue','Corax White','Leadbelcher','Agrax Earthshade','Stirland Mud']},
{n:'Age of Sigmar Paints + Tools Set',b:'Citadel / Warhammer',g:'bslct',src:'https://www.wargamesusa.com/products/warhammer-age-of-sigmar-paints-and-tools-set-2024-version',
 x:'plus tools',p:['Corax White','Abaddon Black','Averland Sunset','Leadbelcher','Kantor Blue','Khorne Red','Rakarth Flesh','Retributor Armour','Waaagh! Flesh',"Bugman's Glow",'Steel Legion Drab','Astrogranite','Agrax Earthshade']},
{n:'Pro Acryl Base Set',b:'Pro Acryl',c:'MPA-SET-BASE',g:'M',src:'https://www.miniaturemarket.com/Monument-Hobbies-Pro-Acryl-Base-Set/MH-MPA-SET-BASE',
 p:['Bold Titanium White','Coal Black','Bold Pyrrole Red','Green','Blue','Golden Yellow','Orange','Burnt Red','Mahogany','Purple','Magenta','Sky Blue','Faded Ultramarine','Dark Grey Blue','Bright Warm Grey','Dark Warm Grey','Golden Brown','Light Umber','Dark Umber','Camo Green','Jade','Bright Ivory','Ivory','Tan Flesh']},
{n:'Pro Acryl Expansion Set #1',b:'Pro Acryl',c:'MPA-SET-001',g:'M',src:'https://www.miniaturemarket.com/Monument-Hobbies-Pro-Acryl-Expansion-Set-1/MH-MPA-SET-001',
 p:['Dark Purple','Dark Blue','Burnt Orange','Yellow Ochre','Dark Neutral Grey','Bright Neutral Grey','Black Brown','Shadow Flesh','Olive Flesh','Pale Pink','Bright Yellow Green','Dark Camo Green']},
{n:'Game Color Intro Set',b:'Vallejo',c:'72.299',g:'Vu',src:'https://www.hobbyco.com.au/products/vallejo-72299-game-colour-introduction-16-colour-set-acrylic-paint',
 p:['72.001','72.006','72.008','72.010','72.022','72.028','72.030','72.034','72.036','72.040','72.043','72.049','72.051','72.052','72.054','72.055']},
{n:'Game Color Advanced Set',b:'Vallejo',c:'72.298',g:'Vu',src:'https://www.dickblick.com/items/vallejo-game-color-acrylic-paint-set-of-16-advanced-colors-18-ml/',
 p:['72.004','72.005','72.011','72.015','72.016','72.019','72.021','72.026','72.035','72.039','72.044','72.045','72.050','72.056','72.059','72.060']},
// Mission Models sets (owner's set listings, 2026-12-08). Each also has MMA-001 Polyurethane Mix Additive and MMA-002 Thinner.
{n:'Royal Air Force (RAF) WWII Paint Set #1',b:'Mission Models',g:'Ȁ',x:'plus Polyurethane Mix Additive and Thinner',p:['MMP-077','MMP-078','MMP-079','MMP-080']},
{n:'Royal Air Force (RAF) WWII Paint Set #2',b:'Mission Models',g:'Ȁ',x:'plus Polyurethane Mix Additive and Thinner',p:['MMP-076','MMP-092','MMP-093','MMP-094']},
{n:'German Afrika Korps AFV Paint Set',b:'Mission Models',g:'Ȁȅ',x:'plus Polyurethane Mix Additive and Thinner',p:['MMP-008','MMP-010','MMP-014','MMP-016','MMP-017','MMW-006']},
{n:'German AFV WWII Early - Mid War Paint Set',b:'Mission Models',g:'Ȁ',x:'plus Polyurethane Mix Additive and Thinner',p:['MMP-009','MMP-011','MMP-012','MMP-013','MMP-014','MMP-082']},
{n:'German AFV WWII Late War Paint Set',b:'Mission Models',g:'Ȁ',x:'plus Polyurethane Mix Additive and Thinner',p:['MMP-012','MMP-013','MMP-015','MMP-018','MMP-019','MMP-105']},
{n:'US Army WWII Olive Drab Paint Set',b:'Mission Models',g:'Ȁ',x:'plus Polyurethane Mix Additive and Thinner',p:['MMP-021','MMP-022','MMP-023','MMP-024','MMP-025','MMP-026','MMP-040']},
{n:'Primary Colors Paint Set',b:'Mission Models',g:'Ȁ',x:'plus Transparent Medium',p:['MMP-047','MMP-048','MMP-002','MMP-004','MMP-005','MMP-003','MMP-007','MMP-001','MMP-006']},
// Liquitex sets (owner's box photos, 2026-12-09).
{n:'Bio-Based Heavy Acrylic Mixing Set',b:'Liquitex',g:'Ȑ',p:['412','110','316','432']},
{n:'Bio-Based Heavy Acrylic Explore Set',b:'Liquitex',g:'Ȑ',p:['500','570','660','432']},
{n:'Acrylic Gouache 12 Essentials Set',b:'Liquitex',g:'Ȋ',p:['410','905','415','186','382','420','450','398','416','127','276','432']},
{n:'Acrylic Gouache Fluorescents Set',b:'Liquitex',g:'Ȋ',p:['986','987','982','981','983','985']},
{n:'Acrylic Gouache 6 Primaries Set',b:'Liquitex',g:'Ȋ',p:['410','415','420','450','276','432']},
{n:'Soft Body Acrylic 12 Essentials Set',b:'Liquitex',g:'ȉ',p:['412','294','110','186','382','470','317','416','129','333','432','244']},
{n:'Acrylic Ink Metallics Set',b:'Liquitex',g:'Ȍ',p:['236','234','229','230','337','432']},
{n:'Acrylic Ink Essentials Set',b:'Liquitex',g:'Ȍ',p:['412','292','316','333','337','432']},
{n:'Acrylic Ink Pouring Technique Deep Colours Set',b:'Liquitex',g:'Ȍ',p:['234','115','561']},
{n:'Heavy Body Acrylic Pro Starter Set',b:'Liquitex',g:'Ȉ',p:['411','620','294','381','127','276','432']},
{n:'Heavy Body Acrylic Classics 12 Set',b:'Liquitex',g:'Ȉ',p:['411','294','114','186','316','570','450','317','530','244','432']},
{n:'Heavy Body Acrylic Classics 6 Set',b:'Liquitex',g:'Ȉ',p:['411','292','380','317','276','432']},
{n:'Heavy Body Acrylic 4 Mixing Set',b:'Liquitex',g:'Ȉ',p:['412','110','316','432']},
{n:'Heavy Body Acrylic Vibrants 6 Set',b:'Liquitex',g:'Ȉ',p:['411','620','500','590','770','740']},
{n:'Heavy Body Acrylic 12 Essentials Set',b:'Liquitex',g:'Ȉ',p:['412','294','110','186','382','470','317','416','129','333','244','432']},
{n:'Heavy Body Acrylic Muted Collection + White Set',b:'Liquitex',g:'Ȉ',p:['502','503','504','505','501','432']},
{n:'Soft Body Acrylic Muted Collection + White Set',b:'Liquitex',g:'ȉ',p:['502','503','504','505','501','432']},
{n:'Acrylic Ink Muted Collection + White Set',b:'Liquitex',g:'Ȍ',p:['502','503','504','505','501','432']},
{n:'Acrylic Marker Vibrants Set (Fine or Wide)',b:'Liquitex',g:'ȍ',p:['159','720','500','590','770','740']},
{n:'Iridescent Pouring Medium Set (Soft Body)',b:'Liquitex',g:'ȉ',p:['412','292','316']},
{n:'Matte Pouring Medium Set (Soft Body)',b:'Liquitex',g:'ȉ',p:['411','500','660']},
{n:'Acrylic Marker Iridescents 3 Set',b:'Liquitex',g:'ȍ',p:['128','237','239']},
{n:'Acrylic Marker Favorites 3 Set',b:'Liquitex',g:'ȍ',p:['830','151','381']},
{n:'Acrylic Marker Monochromes 3 Set',b:'Liquitex',g:'ȍ',p:['5599','432','337']},
{n:'Acrylic Marker Fluorescents Set (Fine or Wide)',b:'Liquitex',g:'ȍ',p:['981','982','983','987','984','985']},
{n:'Acrylic Ink Transparents 3 Set',b:'Liquitex',g:'Ȍ',p:['332','129','130']},
{n:'Acrylic Ink Essentials 3 Set',b:'Liquitex',g:'Ȍ',p:['159','292','470']},
{n:'Acrylic Ink Iridescents 3 Set',b:'Liquitex',g:'Ȍ',p:['236','234','230']},
{n:'Acrylic Marker Classics Set (Fine or Wide)',b:'Liquitex',g:'ȍ',p:['830','151','570','450','337','432']},
{n:'Heavy Body Acrylic Mixing 6 Set',b:'Liquitex',g:'Ȉ',p:['412','110','316','244','430','432']},
{n:'Heavy Body Acrylic 6 Iridescents Set',b:'Liquitex',g:'Ȉ',p:['234','227','239','229','238','338']},
{n:'Heavy Body Acrylic 24 Essentials Set',b:'Liquitex',g:'Ȉ',p:['411','412','890','892','294','110','590','186','382','320','470','770','317','740','416','330','128','434','432','310','244','236','234']},
{n:'Acrylic Ink Pouring Technique Primary Colors Set',b:'Liquitex',g:'Ȍ',p:['412','114','316']},
{n:'Heavy Body Acrylic 6 Fluorescents Set',b:'Liquitex',g:'Ȉ',p:['981','982','983','987','984','985']},
// Pigment sets with their contents printed in the makers' catalogues (Vallejo 2026 p.133-134, AK Catalogue 2026 p.57).
{n:'Pigment FX Dust & Dirt',b:'Vallejo',c:'73.190',g:'ȑ',x:'plus a step-by-step guide by Chema Cabrero',p:['73.103','73.110','73.115','73.121']},
{n:'Pigment FX Mud & Sand',b:'Vallejo',c:'73.191',g:'ȑ',x:'plus a step-by-step guide by Chema Cabrero',p:['73.102','73.104','73.109','73.113']},
{n:'Pigment FX Stone & Cement',b:'Vallejo',c:'73.192',g:'ȑ',x:'plus a step-by-step guide by Chema Cabrero',p:['73.104','73.105','73.114','73.121']},
{n:'Pigment FX Soot & Ashes',b:'Vallejo',c:'73.193',g:'ȑ',x:'plus a step-by-step guide by Chema Cabrero',p:['73.101','73.111','73.113','73.116']},
{n:'Pigment FX Rust & Corrosion',b:'Vallejo',c:'73.194',g:'ȑ',x:'plus a step-by-step guide by Chema Cabrero',p:['73.108','73.117','73.118','73.120']},
{n:'Pigment FX AFV Effects',b:'Vallejo',c:'73.187',g:'ȑ',x:'plus a step-by-step guide by Chema Cabrero',p:['73.104','73.113','73.124','73.128']},
{n:'Pigment FX Soil & Nature',b:'Vallejo',c:'73.188',g:'ȑ',x:'plus a step-by-step guide by Chema Cabrero',p:['73.125','73.126','73.127','73.129']},
{n:'Burnt Vehicles',b:'AK Interactive',c:'AK4120',g:'Ȓ',x:'plus AK048 Pigment Fixer',p:['AK039','AK142','AK143','AK144']},
{n:'Exhaust Stains Weathering Set',b:'AK Interactive',c:'AK2037',g:'Ȓ',x:'plus AK2040 Exhaust Wash',p:['AK2038','AK2041','AK2042','AK2043']},
{n:'Earth Effects (Rally Set)',b:'AK Interactive',c:'AK4089',g:'Ȓ',x:'plus AK8085 Stirred Earth Splatter Effects',p:['AK042','AK081']},
{n:'Asphalt Effects (Race Set)',b:'AK Interactive',c:'AK4090',g:'Ȓ',x:'plus AK8086 Dirt Splatter Effects',p:['AK145','AK146']},
// AMMO IONIC Real Heavy Metal sets (IONIC-0580..0599): Base + Metallic Wash + Highlight of one colour, 3 x 20 ml, contents from migjimenez.com set pages.,
{n:'Bright Silver Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0580',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Bright Silver Base','Bright Silver Metallic Wash','Bright Silver Highlight']},
{n:'Luminous Yellow Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0581',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Luminous Yellow Base','Luminous Yellow Metallic Wash','Luminous Yellow Highlight']},
{n:'Hollow Crown Gold Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0582',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Hollow Crown Gold Base','Hollow Crown Gold Metallic Wash','Hollow Crown Gold Highlight']},
{n:'Weathered Copper Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0583',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Weathered Copper Base','Weathered Copper Metallic Wash','Weathered Copper Highlight']},
{n:'Molten Red Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0584',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Molten Red Base','Molten Red Metallic Wash','Molten Red Highlight']},
{n:'Scarlet Red Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0585',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Scarlet Red Base','Scarlet Red Metallic Wash','Scarlet Red Highlight']},
{n:'Deep Magenta Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0586',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Deep Magenta Base','Deep Magenta Metallic Wash','Deep Magenta Highlight']},
{n:'Royal Purple Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0587',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Royal Purple Base','Royal Purple Metallic Wash','Royal Purple Highlight']},
{n:'Astral Violet Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0588',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Astral Violet Base','Astral Violet Metallic Wash','Astral Violet Highlight']},
{n:'Royal Blue Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0589',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Royal Blue Base','Royal Blue Metallic Wash','Royal Blue Highlight']},
{n:'Crystal Blue Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0590',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Crystal Blue Base','Crystal Blue Metallic Wash','Crystal Blue Highlight']},
{n:'Mercury Turquoise Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0591',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Mercury Turquoise Base','Mercury Turquoise Metallic Wash','Mercury Turquoise Highlight']},
{n:'Shimmering Green Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0592',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Shimmering Green Base','Shimmering Green Metallic Wash','Shimmering Green Highlight']},
{n:'Boreal Green Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0593',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Boreal Green Base','Boreal Green Metallic Wash','Boreal Green Highlight']},
{n:'Auric Green Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0594',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Auric Green Base','Auric Green Metallic Wash','Auric Green Highlight']},
{n:'Olive Gold Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0595',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Olive Gold Base','Olive Gold Metallic Wash','Olive Gold Highlight']},
{n:'Antique Gold Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0596',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Antique Gold Base','Antique Gold Metallic Wash','Antique Gold Highlight']},
{n:'Worn Metal Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0597',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Worn Metal Base','Worn Metal Metallic Wash','Worn Metal Highlight']},
{n:'Tarnished Metal Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0598',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Tarnished Metal Base','Tarnished Metal Metallic Wash','Tarnished Metal Highlight']},
// NicPro sets: lists read off each set's colour chart on nicpro.com (tools/add_nicpro_2026.py).
{n:'Model Paint 100 Colors Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-100-colors-model-paint-set-with-10-thinners-5-specialty-bottles-20ml-ready-to-use-acrylic-modeling-paints-matte-metallic-wash-neon-effects-miniature-paint-kit-for-models-dioramas',x:'plus 10 thinners, gloss, satin and matte varnish and metal medium',
 p:['White','Ivory','Pale Grey Blue','Pale Green Grey','Skin Tone','Pale Sand','Buff','Lemon Yellow','Medium Flesh Tone','Medium Yellow','Ochre','Sunny Skin Tone','Orange','Vermilion','Red','Coral Rose','Pink','Magenta','Dusky Rose','Light Violet','Purple','Lavender','Royal Purple','Midnight Purple','Dark Prussian Blue','Prussian Blue','Medium Blue','Navy Blue','Ultramarine Blue','Cobalt Blue','Sky Blue','Sunrise Blue','Grey Blue','Ghost Green','Turquoise','Blue Green','Emerald Green','Grass Green','Lime Green','Goblin Green','Olive Green','Flat Green','Dark Green','Gunship Green','Black Green','Flat Flesh','Desert Sand','Bone White','Dark Beige','Beige','Middle Stone','Khaki','Green Brown','US Olive Drab','Military Green','Green Grey','Leather Brown','Cork Brown','Earth Brown','Field Drab','Orange Brown','Red Leather','Carmine Red','Deep Red','Gory Red','Burnt Sienna','Saddle Brown','Burnt Umber','Black Red','Camo Black Brown','Chocolate Brown','Medium Brown','Black','German Gray','Natural Gray','Deck Tan','White Grey','Silver Grey','Gray','Sky Grey','Metallic Gunmetal','Metallic Chainmail','Metallic Tinny Tin','Metallic Copper','Metallic Brass','Metallic Bronze','Metallic Gold','Metallic Silver','Fluorescent Green','Fluorescent Orange','Fluorescent Magenta','Fresh Blood','Orange Rust','Wood Effect','Dark Rust','Blue Wash','Flesh Wash','Umber Wash','Sepia Wash','Black Wash','Gloss Black']},
{n:'Model Paint 80 Colors Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-80-colors-model-paint-set-with-8-thinners-5-specialty-bottles-20ml-ready-to-use-acrylic-modeling-paints-matte-metallic-wash-effect-miniature-paint-kit-for-models-scale-figure-dioramas',x:'plus 8 thinners, gloss, satin and matte varnish and metal medium',
 p:['White','Ivory','Pale Grey Blue','Pale Green Grey','Skin Tone','Medium Flesh Tone','Buff','Lemon Yellow','Medium Yellow','Ochre','Sunny Skin Tone','Orange','Vermilion','Red','Pink','Magenta','Lavender','Purple','Royal Purple','Dark Prussian Blue','Prussian Blue','Navy Blue','Ultramarine Blue','Cobalt Blue','Sky Blue','Sunrise Blue','Grey Blue','Turquoise','Emerald Green','Lime Green','Grass Green','Flat Green','Olive Green','Dark Green','Gunship Green','Military Green','Black Green','US Olive Drab','Green Grey','Khaki','Green Brown','Dark Beige','Bone White','Desert Sand','Flat Flesh','Leather Brown','Earth Brown','Cork Brown','Orange Brown','Burnt Sienna','Saddle Brown','Burnt Umber','Red Leather','Deep Red','Gory Red','Black Red','Deck Tan','White Grey','Silver Grey','Sky Grey','Gray','Natural Gray','German Gray','Black','Chocolate Brown','Camo Black Brown','Gloss Black','Flesh Wash','Umber Wash','Sepia Wash','Black Wash','Metallic Gunmetal','Metallic Chainmail','Metallic Tinny Tin','Metallic Copper','Metallic Brass','Metallic Bronze','Metallic Gold','Metallic Silver','Orange Rust','Fresh Blood']},
{n:'Model Paint 72 Colors Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-72-colors-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-beginner-professional-on-model-figure-terrains-with-6-thinner',x:'plus 6 thinners',
 p:['White','Ivory','Skin Tone','Medium Flesh Tone','Buff','Lemon Yellow','Medium Yellow','Ochre','Sunny Skin Tone','Orange','Vermilion','Red','Pink','Magenta','Lavender','Purple','Royal Purple','Dark Prussian Blue','Prussian Blue','Navy Blue','Ultramarine Blue','Cobalt Blue','Sky Blue','Sunrise Blue','Grey Blue','Turquoise','Emerald Green','Olive Green','Military Green','Grass Green','Dark Green','Black Green','US Olive Drab','Green Grey','Flat Green','Lime Green','Khaki','Bone White','Desert Sand','Flat Flesh','Green Brown','Leather Brown','Earth Brown','Cork Brown','Orange Brown','Burnt Sienna','Saddle Brown','Burnt Umber','Chocolate Brown','Deep Red','Gory Red','Black Red','Deck Tan','White Grey','Silver Grey','Sky Grey','Gray','Natural Gray','German Gray','Black','Metallic Gunmetal','Metallic Chainmail','Metallic Tinny Tin','Metallic Copper','Metallic Brass','Metallic Bronze','Metallic Gold','Metallic Silver','Flesh Wash','Umber Wash','Sepia Wash','Black Wash']},
{n:'Model Paint 50 Colors Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-50-colors-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-beginner-professional-on-model-scale-figure-crafts-with-5-thinner',x:'plus 5 thinners',
 p:['White','Deck Tan','Skin Tone','Medium Flesh Tone','Pink','Buff','Lemon Yellow','Medium Yellow','Ochre','Orange','Red','Magenta','Purple','Royal Purple','Dark Prussian Blue','Navy Blue','Ultramarine Blue','Cobalt Blue','Sky Blue','Grey Blue','Turquoise','Olive Green','Grass Green','Dark Green','US Olive Drab','Lime Green','Khaki','Bone White','Desert Sand','Leather Brown','Earth Brown','Orange Brown','Burnt Sienna','Burnt Umber','Deep Red','Gory Red','Gray','Natural Gray','German Gray','Black','Metallic Gunmetal','Metallic Chainmail','Metallic Copper','Metallic Bronze','Metallic Gold','Metallic Silver','Flesh Wash','Umber Wash','Sepia Wash','Black Wash']},
{n:'Model Paint 36 Colors Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-36-colors-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-beginner-professional-on-model-scale-figure-crafts-with-4-thinner',x:'plus 4 thinners',
 p:['White','Skin Tone','Medium Flesh Tone','Pink','Buff','Lemon Yellow','Medium Yellow','Ochre','Orange','Red','Magenta','Purple','Navy Blue','Ultramarine Blue','Cobalt Blue','Sky Blue','Grey Blue','Turquoise','Olive Green','Grass Green','Dark Green','US Olive Drab','Bone White','Desert Sand','Leather Brown','Earth Brown','Orange Brown','Burnt Sienna','Burnt Umber','Deep Red','Gray','Black','Metallic Gunmetal','Metallic Bronze','Metallic Gold','Metallic Silver']},
{n:'Model Paint 30 Colors Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-30-colors-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-beginner-professional-on-model-scale-figure-crafts-with-3-thinner',x:'plus 3 thinners',
 p:['White','Skin Tone','Buff','Lemon Yellow','Ochre','Medium Yellow','Orange','Red','Pink','Magenta','Purple','Navy Blue','Ultramarine Blue','Cobalt Blue','Sky Blue','Turquoise','Olive Green','Grass Green','Dark Green','Deep Red','Burnt Sienna','Burnt Umber','Earth Brown','Bone White','Gray','Black','Metallic Gunmetal','Metallic Bronze','Metallic Gold','Metallic Silver']},
{n:'Model Paint 24 Colors Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-24-colors-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-beginner-professional-on-model-scale-figure-crafts-with-2-thinner',x:'plus 2 thinners',
 p:['White','Skin Tone','Buff','Lemon Yellow','Ochre','Orange','Red','Magenta','Purple','Navy Blue','Ultramarine Blue','Sky Blue','Olive Green','Grass Green','Dark Green','Burnt Sienna','Burnt Umber','Earth Brown','Gray','Black','Metallic Gunmetal','Metallic Bronze','Metallic Gold','Metallic Silver']},
{n:'Model Paint 18 Colors Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-18-colors-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints',x:'plus a thinner',
 p:['White','Skin Tone','Buff','Lemon Yellow','Ochre','Orange','Red','Purple','Ultramarine Blue','Sky Blue','Olive Green','Grass Green','Burnt Sienna','Burnt Umber','Gray','Black','Metallic Gold','Metallic Silver']},
{n:'Model Paint 12 Colors Starter Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-12-colors-model-paint-starter-set-20ml-acrylic-miniature-paint-kit-with-brush-on-gray-primer-umber-wash-thinner-3-brushes-ready-to-use-paints-for-wargame-figures-rpg-models-terrain',x:'plus Gray Primer, a thinner and 3 brushes',
 p:['White','Skin Tone','Bone White','Lemon Yellow','Red','Ultramarine Blue','Grass Green','Burnt Umber','Black','Metallic Gold','Metallic Silver','Umber Wash']},
{n:'Model Paint 20 Colors Starter Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔɖ',src:'https://www.nicpro.com/products/nicpro-20-colors-model-paint-starter-set-20ml-modeling-acrylic-paints-includes-base-layer-shade-and-contrast-style-colors-3-brushes-and-1-thinner-for-miniatures-gaming-figures-and-3d-prints',x:'plus a thinner and 3 brushes',
 p:['White','Bone White','Sunset Ochre','Deep Red','Night Violet','Royal Blue','Dark Green','Warm Flesh','Leather Brown','Gray','Metallic Gold','Metallic Gunmetal','Black','Earth','Nuln Oil','Metallic Silver','Thunder Blue','Vivid Green','Crimson Red','Mage Purple']},
{n:'Model Paint 36 Colors Advanced Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔɖ',src:'https://www.nicpro.com/products/nicpro-36-colors-model-paint-advanced-set-20ml-modeling-acrylic-paints-with-base-metallic-layer-shade-contrast-style-blood-effect-3-brushes-4-thinner-for-miniatures-figures-3d-prints',x:'plus 4 thinners and 3 brushes',
 p:['White','Bone White','Sunset Ochre','Deep Red','Magenta','Night Violet','Gray','Warm Gray','Combat Olive','Dark Green','Azure Blue','Royal Blue','Warm Flesh','Leather Brown','Dark Brown','Metallic Gunmetal','Metallic Bronze','Metallic Gold','Black','Nuln Oil','Earth','Sepia','Flesh','Green','Fresh Blood','Crimson Red','Mage Purple','True Blue','Skeleton Horde','Black Templar','Bone Sand','Bright Yellow','Flame Orange','Scarlet Red','Thunder Blue','Vivid Green','Metallic Silver']},
{n:'Model Paint 18 Colors Wargame Special Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-18-colors-wargame-special-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-fantasy-sci-fi-figures-models-with-thinner',x:'plus a thinner',
 p:['White','Fair Skin Tone','Dark Flesh','Fuchsia Pink','Red','Blue Violet','Lime Green','Mahogany Brown','Blue Grey Pale','Black','Metallic Gold','Metallic Silver','Metallic Gunmetal','Fluorescent Yellow','Fluorescent Orange','Fluorescent Magenta','Fluorescent Blue','Fluorescent Green']},
{n:'Model Paint 18 Colors U.S. Figure Basics Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-18-colors-u-s-figure-basics-model-paint-set-acrylic-figure-paints-with-thinner-20ml-brush-airbrush-miniature-paint-kit-for-historical-figures-wargaming-terrain-dioramas-3d-prints',x:'plus a thinner',
 p:['White','Flat Flesh','Lemon Yellow','Yellow Ochre','Beige','Orange','Flat Red','Purple','Azure Blue','Flat Blue','Flat Green','Refractive Green','Flat Brown','Black','Gray','Metallic Gunmetal','Metallic Gold','Metallic Silver']},
{n:'Model Paint 18 Colors Medieval Figure Basics Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-18-colors-medieval-figure-basics-model-paint-set-miniature-paint-with-thinner-20ml-brush-airbrush-acrylic-figure-paints-kit-for-knights-fantasy-figures-terrain-dioramas-3d-prints',x:'plus a thinner',
 p:['White','Medium Yellow','Medium Flesh Tone','Red','Royal Purple','Royal Blue','Emerald Green','English Uniform','Cork Brown','Stone Grey','Dark Crimson','Chocolate Brown','Black','Gray','Metallic Gunmetal','Antique Bronze','Metallic Gold','Metallic Silver']},
{n:'Model Paint 10 Colors WWII U.S. Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-10-colors-wwii-u-s-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-miniature-paint-for-american-armour-tank-vehicles-infantry-figure-with-thinner',x:'plus a thinner',
 p:['Sunny Skin Tone','Iraqi Sand','Green Grey','Dark Green','Khaki','Olive Drab','Green Brown','Field Drab','Flat Brown','Black']},
{n:'Model Paint 10 Colors Face & Skin Tones Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-10-colors-face-skin-tones-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-miniature-paint-set-for-beginners-pro-on-models-figures-busts-with-1-thinner',x:'plus a thinner',
 p:['Pale Flesh','Fair Skin Tone','Natural Skin Tone','Coral Rose','Dusky Rose','Sunny Flesh Tone','Golden Brown Flesh','Deep Tan Flesh','Mocha Brown','Chestnut Brown']},
{n:'Model Paint 10 Colors Wood & Leather Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-10-colors-wood-leather-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-set-for-beginner-pro-on-model-figure-with-1-thinner',x:'plus a thinner',
 p:['Leather Brown','Umber Brown','Olive Khaki','Chocolate Brown','Dark Sand','Flat Earth','Orange Brown','Black','Mahogany Brown','Smoked Brown']},
{n:'Model Paint 10 Colors Metallic Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-10-colors-metallic-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-for-beginner-pro-on-model-scale-figure-with-thinner',x:'plus a thinner',
 p:['Metallic Gold','Metallic Silver','Metallic Chainmail','Metallic Gunmetal','Metallic Deep Gold','Metallic Sahara Gold','Metallic Bronze','Metallic Brass','Metallic Copper','Metallic Tinny Tin']},
{n:'Model Paint 10 Colors Wash Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-10-colors-acrylic-model-wash-paint-set-20ml-ready-to-use-washes-brush-airbrush-compatible-miniature-paint-set-for-models-wargaming-figures-dioramas-terrain-weathering-with-1-thinner',x:'plus a thinner',
 p:['Yellow Wash','Red Wash','Violet Wash','Blue Wash','Green Wash','Flesh Wash','Umber Wash','Sepia Wash','Black Wash','Grey Wash']},
{n:'Model Paint 8 Colors Fluorescent Set',b:'NicPro',g:'ƑƒƓƔɐɑɒɓɔ',src:'https://www.nicpro.com/products/nicpro-8-colors-fluorescent-model-paint-set-20ml-ready-to-use-neon-modeling-acrylic-paints-brush-airbrush-compatible-miniature-paint-for-fantasy-sci-fi-wargaming-figure-with-thinner',x:'plus a thinner',
 p:['Fluorescent Yellow','Fluorescent Orange','Fluorescent Magenta','Fluorescent Red','Fluorescent Pink','Fluorescent Blue','Fluorescent Green','Fluorescent Purple']},
{n:'Fast Contrast 30 Colors Set',b:'NicPro',g:'ɖ',src:'https://www.nicpro.com/products/nicpro-30-colors-fast-contrast-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-with-2-thinners-brush-airbrush-miniature-paint-set-for-one-coat-effects-models-figures-terrain',x:'plus 2 thinners',
 p:['Pure White','True Yellow','Orange','Orange Red','True Red','Bright Red','Crimson Red','Dark Burgundy','Rose Pink','Purple','Dark Blue','Navy Blue','Royal Blue','True Blue','Teal','Dark Green','Bright Green','Olive Green','Bone White','Skin Tone','Deep Skin','Ochre','Leather Brown','Dark Brown','Desolate Brown','Light Grey','Stone Grey','Black','Silver','Gold']},
{n:'Fast Contrast 18 Colors Set',b:'NicPro',g:'ɖ',src:'https://www.nicpro.com/products/nicpro-18-colors-fast-contrast-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-with-thinner-brush-airbrush-miniature-paint-set-for-one-coat-effects-models-figures-terrain',x:'plus a thinner',
 p:['Pure White','True Yellow','Orange','Bright Red','Crimson Red','Purple','Dark Blue','Navy Blue','Dark Green','Bright Green','Bone White','Skin Tone','Leather Brown','Brown','Light Grey','Black','Silver','Gold']},
{n:'Fast Contrast 12 Colors Set',b:'NicPro',g:'ɖ',src:'https://www.nicpro.com/products/nicpro-12-colors-fast-contrast-model-paint-set-20ml-ready-to-use-modeling-acrylic-paints-with-thinner-brush-airbrush-miniature-paint-set-for-one-coat-effects-models-figures-terrain',x:'plus a thinner',
 p:['Pure White','True Yellow','Crimson Red','Purple','Navy Blue','Bright Green','Bone White','Skin Tone','Brown','Light Grey','Black','Silver']},
{n:'Burnished Metal Real Heavy Metal Set',b:'AMMO by Mig',c:'IONIC-0599',g:'ȔȕȖ',src:'https://www.migjimenez.com/en/783-real-heavy-metal-sets',p:['Burnished Metal Base','Burnished Metal Metallic Wash','Burnished Metal Highlight']},
{n:'Basic Acrylic Paint 18 Colors Set',b:'Golden Maple',c:'C-WS-YLX1801',g:'ɘ',src:'https://artgoldenmaple.com/products/miniature-paint-set-18-x-20ml-acrylic-paints-non-toxic-water-based-for-model-painting',
 p:['GM.001','GM.003','GM.053','GM.002','GM.949','GM.044','GM.808','GM.004','GM.118','GM.592','GM.828','GM.885','GM.115','GM.989','GM.836','GM.8001','GM.8006','GM.752']},
{n:'Face & Skin Tones Model Paint Set',b:'Golden Maple',c:'C-WS-YLBSC02',g:'ə',src:'https://artgoldenmaple.com/products/miniature-face-skin-acrylic-paint-set',
 p:['GM.S001','GM.S002','GM.S003','GM.S004','GM.S005','GM.S043','GM.S040','GM.S036','GM.S033','GM.S024']},
{n:'Metallic Model Paint Set',b:'Golden Maple',c:'C-WS-YLX1002',g:'ɚ',src:'https://artgoldenmaple.com/products/metallic-miniature-paint-set',
 p:['GM.M001','GM.M002','GM.M003','GM.M004','GM.M005','GM.M006','GM.M007','GM.M008','GM.M009','GM.M010']},
{n:'Contrast Paint Set',b:'Golden Maple',c:'C-WS-DBX1001',g:'ɛ',src:'https://artgoldenmaple.com/products/miniature-contrast-paint-set-10-bottles',
 p:['GM.C001','GM.C002','GM.C003','GM.C004','GM.C005','GM.C006','GM.C007','GM.C008','GM.C009','GM.C010']},
{n:'Gold NMM Paint Set (Master Series)',b:'Golden Maple',c:'C-WS-YLJNX01',g:'ɜ',src:'https://artgoldenmaple.com/products/gold-nmm-miniature-paint-set',
 p:['GMM.001','GMM.002','GMM.003','GMM.004','GMM.005','GMM.006']},
{n:'Non Metallic Metal Silver Set (Master Series)',b:'Golden Maple',c:'C-WS-YLB0601',g:'ɜ',src:'https://artgoldenmaple.com/products/silver-nmm-miniature-paint-set',
 p:['GMM.001','GMM.008','GMM.009','GMM.010','GMM.011','GMM.012']},
{n:'Game Color Paint Set Series 1: Medieval Fantasy Battlefield',b:'Golden Maple',c:'C-WS-YLX1601',g:'ɝɞ',src:'https://artgoldenmaple.com/products/series-1-game-color-miniature-paint-set',x:'plus 2 empty mixing bottles',
 p:['GM.G001','GM.G002','GM.G003','GM.G004','GM.G005','GM.G006','GM.G007','GM.G008','GM.G009','GM.G010','GM.G011','GM.G012','GM.G013','GM.G029','GM.G030','GM.G031']},
{n:'Game Color Paint Set Series 2: Fantastic Dungeons',b:'Golden Maple',c:'C-WS-YLX1602',g:'ɝɞ',src:'https://artgoldenmaple.com/products/series-2-game-color-miniature-paint-set',x:'plus 2 empty mixing bottles',
 p:['GM.G014','GM.G015','GM.G016','GM.G017','GM.G018','GM.G019','GM.G020','GM.G021','GM.G022','GM.G023','GM.G024','GM.G025','GM.G026','GM.G027','GM.G032','GM.G033']}];
// Entries with no paint on the site yet go in s.un, and the card names them.
// An entry is a code, a name, or 'Name|Code' when a range repeats names (Tone Pro tones T1-T5).
// Only the set's own ranges are searched (BYG), in catalogue order: searching all of P for every entry blocked the Paints tab for a second or more.
let SG_PI=null;
const sgSetPaints=s=>{if(s.ps)return s.ps;s.un=[];if(!SG_PI)SG_PI=new Map(P.map((p,i)=>[p,i]));
 const pool=[...new Set(s.g)].flatMap(g=>BYG[g]||[]).sort((a,b)=>SG_PI.get(a)-SG_PI.get(b));
 return s.ps=s.p.map(x=>{const[l,xc]=x.toLowerCase().split('|'),q=pool.find(q=>(xc?q.n.toLowerCase()===l&&q.c.toLowerCase()===xc:q.c===x||q.n.toLowerCase()===l));if(!q)s.un.push(x);return q}).filter(Boolean)};
// Scores each set by the gaps its paints you don't own would close: colour areas with nothing in them (the main thing), ramp steps with
// nothing close, and missing essentials. Sets from a brand you already use get the same small lead as single paints (×1.25).
// Ties go to the set with fewer paints you already own. r = suggestPaints() result.
// sgSetsScorer gives the sets to score, the score for one set and the final ranking, so the Paints tab can score a few sets
// at a time between taps (scoring them all at once was a half-second freeze on phones); suggestSets does it in one go.
function suggestSets(ownSet,r,brand){const z=sgSetsScorer(ownSet,r,brand);return z?z.done(z.list.map(z.one)):[]}
function sgSetsScorer(ownSet,r,brand){if(!r||!r.gaps)return null;const miss=r.ess.filter(x=>!x.have.length),myB=new Set(r.brands);
 return{list:SG_SETS.filter(s=>brand==null||s.b===BRANDS[brand][0]),one:s=>{const ps=sgSetPaints(s),nw=ps.filter(p=>!ownSet.has(p.k)),ok=nw.filter(sgOK);
  const cells=[],ramp=new Set();r.gaps.forEach(x=>{if(ok.some(p=>r.gain(p,x,sgCell(p))>0)){if(x.kind==='cov')cells.push(x.role);else ramp.add(x.g+'|'+x.role)}});
  const es=miss.filter(x=>{const t=SG_ESS.find(e=>e[0]===x.id)[3];return nw.some(t)}).map(x=>x.name);
  return{s,ps,nw,have:ps.length-nw.length,cells,ramp:ramp.size,es,score:(cells.length*12+ramp.size*2+es.length*8)*(myB.has(s.b)?1.25:1)}},
 // Ranked by gaps filled for the number of new paints (score ÷ √new), so a 126-paint complete set doesn't always win just by size.
 done:l=>l.filter(o=>o.score>0).map(o=>(o.rank=o.score/Math.sqrt(o.nw.length),o)).sort((a,b)=>b.rank-a.rank||a.have-b.have)}}
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));

// Site theme picker. The choice lives in localStorage pd-look; an inline script in index.html applies it before first paint.
// Japanese Ink (ink) is the default for anyone who hasn't picked; Paint Pot is stored as ''.
// On a first visit the same dialog opens as a picker: choices only preview until Confirm saves one.
{const LOOKS={'':null,cyber:'#0d0221',grim:'#14120f',forest:'#2f4a24',dwarf:'#0b1311',abyss:'#041416',arcane:'#3b2616',frost:'#10273f',infernal:'#0b0605',bench:'#1d6650',ink:'#f2ebdb',desert:'#8a4a24',lab:'#eef5f4',steam:'#1a110b',egypt:'#1c0d06',void:'#05070f',classic:['#f3f4f6','#1e1f22'],classicd:'#1e1f22'},DEF='ink',dlg=document.getElementById('thDlg'),opts=dlg.querySelectorAll('.tho');
// Each tile's font and picture (data-ff, data-bg) load only once the tile scrolls into view in the open pop-up, so a first visit
// doesn't fetch every theme's fonts and art. The theme in use loads its own as usual.
{const show=t=>{if(t.dataset.bg)t.style.background=t.dataset.bg;if(t.dataset.ff)t.style.fontFamily=t.dataset.ff;delete t.dataset.bg;delete t.dataset.ff},lazy=dlg.querySelectorAll('[data-bg],[data-ff]');
 if(window.IntersectionObserver){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){show(e.target);io.unobserve(e.target)}}),{root:dlg,rootMargin:'150px'});lazy.forEach(t=>io.observe(t))}else lazy.forEach(show)}
const ttl=document.getElementById('thT'),txt=document.getElementById('thP'),ok=document.getElementById('thOk'),T0=[ttl.textContent,txt.textContent,ok.textContent];
const metas=[...document.querySelectorAll('meta[name="theme-color"]')],orig=metas.map(m=>m.content);
const apply=l=>{if(!(l in LOOKS))l='';if(l)document.documentElement.dataset.look=l;else delete document.documentElement.dataset.look;
 {const c=LOOKS[l];metas.forEach((m,i)=>m.content=(Array.isArray(c)?c[i]:c)||orig[i])};opts.forEach(o=>o.setAttribute('aria-checked',o.dataset.look===l?'true':'false'));pdIcon()};
const saved=()=>{try{const s=localStorage.getItem('pd-look');if(s!==null)return s}catch(e){}return DEF},save=l=>{try{localStorage.setItem('pd-look',l)}catch(e){}};
let FV=false;apply(saved());
const open=()=>{dlg.showModal();(dlg.querySelector('.tho[aria-checked="true"]')||opts[0]).focus()};
document.getElementById('thBtn').onclick=open;
{const w=document.getElementById('wTheme');if(w)w.onclick=open}
opts.forEach(o=>o.onclick=()=>{apply(o.dataset.look);if(!FV)save(o.dataset.look)});
ok.onclick=()=>{if(FV)save((dlg.querySelector('.tho[aria-checked="true"]')||opts[0]).dataset.look);dlg.close()};
dlg.onclose=()=>{if(!FV)return;FV=false;[ttl.textContent,txt.textContent,ok.textContent]=T0;apply(saved())};
window.pdThemeFirst=()=>{FV=true;ttl.textContent='Pick a look';txt.textContent='Tap a theme to preview it, then confirm. Paint colours stay the same, and you can change it any time with the Theme button at the top.';ok.textContent='Confirm';open()}}

/* ---------- Palette from a photo ----------
   The photo is read in this browser only (canvas), never uploaded. It is shrunk to ~120px, its pixels clustered in Lab
   (k-means, fixed seed so the same photo gives the same palette), and each colour matched to the nearest paints by ΔE,
   using the paint types shown on the wheel and, if ticked, only the signed-in user's paints. Swatches are estimates. */
{const $=id=>document.getElementById(id),dlg=$('phDlg'),cv=$('phCv'),cx=cv.getContext('2d',{willReadFrequently:true});
let PX=null,COLS=[];
const hx=(r,g,b)=>'#'+[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function load(f){if(!f)return;window.pdPhotoFile=f;const u=URL.createObjectURL(f),im=new Image();
 im.onload=()=>{URL.revokeObjectURL(u);const s=Math.min(1,520/Math.max(im.width,im.height));cv.width=Math.max(1,Math.round(im.width*s));cv.height=Math.max(1,Math.round(im.height*s));
  cx.drawImage(im,0,0,cv.width,cv.height);const t=Math.min(1,120/Math.max(cv.width,cv.height)),c2=document.createElement('canvas');c2.width=Math.max(1,Math.round(cv.width*t));c2.height=Math.max(1,Math.round(cv.height*t));
  const x2=c2.getContext('2d');x2.drawImage(cv,0,0,c2.width,c2.height);const d=x2.getImageData(0,0,c2.width,c2.height).data;PX=[];
  for(let i=0;i<d.length;i+=4)if(d[i+3]>200)PX.push([d[i],d[i+1],d[i+2],rgbLab(d[i],d[i+1],d[i+2])]);
  $('phErr').textContent='';$('phImg').hidden=false;run()};
 im.onerror=()=>{URL.revokeObjectURL(u);$('phErr').textContent="That file couldn't be opened as a picture here. Try a JPG or PNG."};im.src=u}
function kmeans(k){let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,n=PX.length,d2=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
 if(!n)return[];const C=[PX[Math.floor(rnd()*n)][3].slice()],md=PX.map(p=>d2(p[3],C[0]));
 while(C.length<k){let t=rnd()*md.reduce((s,v)=>s+v,0),j=0;while(j<n-1&&(t-=md[j])>0)j++;C.push(PX[j][3].slice());PX.forEach((p,i)=>md[i]=Math.min(md[i],d2(p[3],C[C.length-1])))}
 const A=new Int16Array(n);for(let it=0;it<20;it++){let ch=0;PX.forEach((p,i)=>{let b=0,bd=1e9;C.forEach((c,j)=>{const v=d2(p[3],c);if(v<bd){bd=v;b=j}});if(A[i]!==b){A[i]=b;ch++}});
  const S=C.map(()=>[0,0,0,0]);PX.forEach((p,i)=>{const s=S[A[i]];s[0]+=p[3][0];s[1]+=p[3][1];s[2]+=p[3][2];s[3]++});S.forEach((s,j)=>{if(s[3])C[j]=[s[0]/s[3],s[1]/s[3],s[2]/s[3]]});if(!ch&&it)break}
 const R=C.map(c=>({lab:c,rgb:[0,0,0],n:0}));PX.forEach((p,i)=>{const r=R[A[i]];r.rgb[0]+=p[0];r.rgb[1]+=p[1];r.rgb[2]+=p[2];r.n++});
 return R.filter(r=>r.n).map(r=>({lab:r.lab,h:hx(...r.rgb.map(v=>v/r.n)),w:r.n/n})).sort((a,b)=>b.w-a.w)}
const cands=()=>P.filter(p=>!p.mix&&p.g!=='B'&&shown(p)&&!isMetT(p)&&(!$('phMine').checked||own(p)));
function match(){const C=cands(),used=new Set();COLS.forEach(c=>{c.m=C.map(p=>({p,d:dE(c,p)})).sort((a,b)=>a.d-b.d).slice(0,4);const f=c.m.find(m=>!used.has(m.p))||c.m[0];c.pick=f?f.p:null;if(c.pick)used.add(c.pick)});render()}
function run(){if(!PX)return;COLS=kmeans(+$('phK').value);match()}
function render(){const R=$('phRes');if(!COLS.length){R.innerHTML='';$('phGo').disabled=true;return}
 R.innerHTML=`<div class="phpal">${COLS.map(c=>`<i style="background:${c.h};flex:${Math.max(c.w,.04)}"></i>`).join('')}</div>`+COLS.map((c,ci)=>`<div class="phr"><span class="phs" style="background:${c.h}"></span><span class="phw">${c.w?Math.round(c.w*100)+'%':'tapped'}</span><div class="chips">`+
  (c.m.length?c.m.map(m=>`<button type="button" class="chip${m.p===c.pick?' on':''}" data-c="${ci}" data-i="${m.p.i}" aria-pressed="${m.p===c.pick}" title="${esc(GL[m.p.g])} · ΔE ${m.d.toFixed(1)}"><i style="background:${m.p.h}"></i><span>${star(m.p)}${esc(m.p.n)}<em>${esc(BRANDS[BR_OF[m.p.g]][0])} · ΔE ${m.d.toFixed(0)}</em></span></button>`).join(''):'<span class="s">No paints to match. Untick “My paints only” or show more paint types.</span>')+
  `</div><button type="button" class="phx" data-x="${ci}" aria-label="Remove this colour" title="Remove this colour">×</button></div>`).join('');
 $('phGo').disabled=$('phSave').disabled=!COLS.some(c=>c.pick)}
$('phRes').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.x!==undefined){COLS.splice(+b.dataset.x,1);render();return}
 const c=COLS[+b.dataset.c],p=P[+b.dataset.i];c.pick=c.pick===p?null:p;render()};
cv.onclick=e=>{if(!PX)return;const r=cv.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*cv.width),y=Math.floor((e.clientY-r.top)/r.height*cv.height),d=cx.getImageData(Math.max(0,x-1),Math.max(0,y-1),3,3).data;
 let s=[0,0,0],n=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>0){s[0]+=d[i];s[1]+=d[i+1];s[2]+=d[i+2];n++}if(!n)return;s=s.map(v=>v/n);
 const c={lab:rgbLab(...s),h:hx(...s),w:0},C=cands();c.m=C.map(p=>({p,d:dE(c,p)})).sort((a,b)=>a.d-b.d).slice(0,4);const u=new Set(COLS.map(x=>x.pick)),f=c.m.find(m=>!u.has(m.p))||c.m[0];c.pick=f?f.p:null;COLS.unshift(c);render()};
$('phFile').onchange=e=>load(e.target.files[0]);
$('phK').onchange=run;$('phMine').onchange=match;
$('phBtn').onclick=()=>{$('phMineL').hidden=!OWN||!OWN.size;$('phSave').hidden=false;if(!OWN)$('phMine').checked=false;dlg.showModal()};
// The Palettes tab of Tutorials & Community opens the same pop-up in place, without going to the wheel.
window.pdPhotoPalette=()=>$('phBtn').onclick();
$('phNo').onclick=()=>dlg.close();
// Save as palette card: opens the palette editor (account.js) filled with one colour per chosen paint. The photo is only uploaded if the painter adds it there.
$('phSave').onclick=()=>{const cs=COLS.filter(c=>c.pick);if(!cs.length)return;
 NMM_DRAFT={kind:'palette',title:'',steps:cs.map(c=>({title:'',text:'',image:'',recipe:'',mix:[{k:c.pick.k,parts:1}]}))};dlg.close();location.hash='#/new/palette'};
// Shows just these paints on the wheel (Colours mode) in a temporary tab, lbl={name,from}; the painter's picks are left alone.
// Also used by the Palettes page and the theory wheel.
// o (optional, see pdWheelFocus): which paint to select and which scheme or blend to open, so the wheel shows what the button came from.
window.pdShowSet=(ps,lbl,o)=>{if(MODE!=='col'&&!(o&&o.blend))setMode('col');setView({kind:'tmp',name:lbl.name,from:lbl.from,keys:ps.map(p=>p.k)});pdWheelFocus(o);
 document.getElementById('w').scrollIntoView({behavior:'smooth',block:'start'})};
$('phGo').onclick=()=>{const ps=[...new Set(COLS.map(c=>c.pick).filter(Boolean))];if(!ps.length)return;dlg.close();
 const go=()=>pdShowSet(ps,{name:'Your photo',from:'a photo'},{sel:ps[0]});
 if($('v-wheel').hidden){location.hash='#/';setTimeout(go,60)}else go()}}
/* Show on wheel focus: after a palette, recipe, challenge or theory-wheel set is put on the wheel, select its main paint and open
   the view it came from. o={sel:paint or [paints], sch:harmony scheme key, blend:[paints in layer order]}; all optional.
   - blend (2+ paints): Blends mode with exactly those paints as fixed steps, darkest to lightest, sel as the base.
   - sch: Colours mode on that harmony scheme (not saved as the painter's default scheme).
   - sel: selected like a tap, so its harmonies and matches show; a grey/neutral opens in the neutrals panel. */
function pdWheelFocus(o){if(!o)return;const ok=p=>p&&P.includes(p)&&p.on&&shown(p);
 // sel can be a list (a tutorial's or plan's paints in order): the first colourful one wins, else the first grey.
 if(Array.isArray(o.sel)){const l=o.sel.filter(ok);o={...o,sel:l.find(p=>CH.includes(p))||l[0]||null}}
 const bl=(o.blend||[]).filter((p,i,a)=>ok(p)&&a.indexOf(p)===i);
 if(bl.length>=2){const b=ok(o.sel)&&bl.includes(o.sel)?o.sel:bl[0];bl.sort((x,y)=>x.L-y.L);
  BL={b,b2:bl[bl[0]===b?bl.length-1:0],s:bl.map(p=>p===b?{p,base:1}:{p,sp:p,m:0,man:1})};sel=CH.includes(b)?b:null;NB=b;ACT=null;nmmSkip=[];
  if(MODE!=='mix')setMode('mix');else draw();return}
 if(o.sch&&HSC[o.sch]&&SCH!==o.sch){SCH=o.sch;schUI()}
 if(MODE!=='col')setMode('col');
 const p=ok(o.sel)?o.sel:null;if(!p){draw();return}
 // A set's paints rarely sit exactly on the scheme's angles, so widen the hue band (up to the slider's 30°, this visit only) until
 // each of its colourful paints falls in a role band; otherwise the scheme would say "no paint here" for a paint the set has.
 // Other schemes may also turn up to 30° off the main paint's hue (HANC), whichever angle fits the set best. Complementary
 // draws its own view from the paint's hue, so it only widens.
 HANC=null;
 if(o.sch&&SCH!=='mono'&&CH.includes(p)){const Q=CH.filter(q=>q!==p&&q.on&&paintType(q)!=='met'),F=HSC[SCH].offs,
  dev=w=>Math.max(hd(p.W,w),0,...Q.map(q=>Math.min(...F.map(f=>hd(q.W,(w+f+720)%360)))));
  let bw=p.W,need=dev(p.W);const R=SCH==='comp'?0:30;for(let d=-R;d<=R;d++){const w=(p.W+d+360)%360,v=dev(w);if(v<need-.5){need=v;bw=w}}
  if(bw!==p.W)HANC={p,w:bw};
  if(need>HTOL){HTOL=Math.min(30,Math.ceil(need));const t=document.getElementById('schTol'),tv=document.getElementById('schTolV');if(t)t.value=HTOL;if(tv)tv.textContent='±'+HTOL+'°'}}
 if(CH.includes(p)){sel=p;NB=p;nmmSkip=[];draw()}else{sel=null;draw();neutralShow(p)}}
window.pdWheelFocus=pdWheelFocus;
/* ---------- Inspiration palettes (Palettes tab of Tutorials & Community, #/palettes/<slug>) ----------
   Original themed palettes from palettes.js. Each colour is a target swatch with a job (main, accent, metal...), matched to the
   nearest opaque paints (metallic paints for a metal colour) by ΔE, from one brand or all, or only the painter's own paints.
   Picks can be changed per colour, shown on the wheel, opened in Blends or saved as a palette card. Swatches are estimates. */
{const $=id=>document.getElementById(id),esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const PL=typeof PALETTES==='undefined'?[]:PALETTES,TAGS=[...new Set(PL.flatMap(x=>x.t))];
PL.forEach(x=>x.c.forEach(c=>c.lab=hexLab(c.h)));
// Inspiration circles (MOODS in palettes.js): one harmony each with a lead colour, a support and an accent, each with its share of the model.
const MD=typeof MOODS==='undefined'?[]:MOODS;MD.forEach(x=>{x.mood=1;x.c.forEach(c=>c.lab=hexLab(c.h))});
const MD_TIP='Paint the lead colour on the biggest areas first, keep the support colour to the next biggest, and save the accent for the few small details you want people to look at.';
const MD_TIP2='With only two colours, paint the lead on most of the model and keep the second for the areas you want to stand out. Lighter and darker steps of each still count as the same colour.';
const MD_RYB=['#d7262b','#e5532a','#f08a24','#f6b42c','#f2d630','#9cc63b','#2f9e4a','#1f8f8a','#2a5ea8','#44439a','#6d3b93','#a8326e'];
const mdPt=(r,a)=>{const t=(a-90)*Math.PI/180;return[100+r*Math.cos(t),100+r*Math.sin(t)]},mdF=n=>n.toFixed(2),
 mdLum=h=>{const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));return .299*v[0]+.587*v[1]+.114*v[2]},
 mdArc=(r1,r2,a0,a1,fill,sw,op)=>{const L=a1-a0>180?1:0,[x0,y0]=mdPt(r2,a0),[x1,y1]=mdPt(r2,a1),[x2,y2]=mdPt(r1,a1),[x3,y3]=mdPt(r1,a0);
  return`<path d="M${mdF(x0)} ${mdF(y0)}A${r2} ${r2} 0 ${L} 1 ${mdF(x1)} ${mdF(y1)}L${mdF(x2)} ${mdF(y2)}A${r1} ${r1} 0 ${L} 0 ${mdF(x3)} ${mdF(y3)}Z" fill="${fill}" style="stroke:var(--ink)" stroke-width="${sw||1.2}"${op?` opacity="${op}"`:''}/>`};
// Ring centre name: one line, or two (split at the space nearest the middle) for long names, sized to fit inside the ring.
function mdName(n){let ls=[n];if(n.length>9&&n.includes(' ')){const sp=[...n].map((c,i)=>c===' '?i:-1).filter(i=>i>0),i=sp.sort((a,b)=>Math.abs(a-n.length/2)-Math.abs(b-n.length/2))[0];ls=[n.slice(0,i),n.slice(i+1)]}
 const fs=Math.min(20,Math.round(150/Math.max(...ls.map(l=>l.length))*10)/10),y0=ls.length>1?93-fs*.45:99;
 return`<text class="mdn" text-anchor="middle" font-size="${fs}" style="fill:var(--fg)">${ls.map((l,i)=>`<tspan x="100" y="${mdF(y0+i*fs*1.05)}">${esc(l)}</tspan>`).join('')}</text>`}
// Gallery card: a ring cut by each colour's share, with the name and harmony in the middle.
function mdRing(x){let a=0,s='',lab='';const sn=(HSC[x.sch]||{}).n||'';x.c.forEach(c=>{const w=c.q*3.6,[tx,ty]=mdPt(75,a+w/2);s+=mdArc(58,92,a+.8,a+w-.8,c.h);
  lab+=`<text x="${mdF(tx)}" y="${mdF(ty+4)}" text-anchor="middle" font-size="12" font-weight="700" fill="${mdLum(c.h)>150?'#16161a':'#fbf8f0'}">${c.q}%</text>`;a+=w});
 return`<svg viewBox="0 0 200 200" aria-hidden="true">${s}${lab}<circle cx="100" cy="100" r="54" style="fill:var(--card);stroke:var(--ink)"/>${mdName(x.n)}<text x="100" y="117" text-anchor="middle" font-size="${sn.length>14?8:9.5}" letter-spacing=".4" style="fill:var(--mut)">${esc(sn.toUpperCase())}</text></svg>`}
// Detail picture: a faint 12-slice painter's wheel with the harmony shape, a dot per colour at its hue sized by its share (the lead ringed),
// and a pie of the shares in the middle.
function mdWheel(x){let s='';for(let i=0;i<12;i++)s+=mdArc(70,92,i*30-15,i*30+15,MD_RYB[i],.6,.3);
 const mono=x.sch==='mono',U=x.c.map((c,i)=>({c,r:mono?[80,58,36][i]||80:(x.c.some((d,j)=>j<i&&d.a===c.a)?50:80)}));
 const poly=U.filter((u,i)=>U.findIndex(v=>v.c.a===u.c.a)===i).map(u=>mdPt(80,u.c.a));
 if(poly.length>1)s+=`<polygon points="${poly.map(p=>mdF(p[0])+','+mdF(p[1])).join(' ')}" fill="none" style="stroke:var(--ink)" stroke-width="1.4" stroke-dasharray="4 3"/>`;
 let a=0;s+=`<circle cx="100" cy="100" r="27" style="fill:var(--card);stroke:var(--ink)"/>`;x.c.forEach(c=>{const w=c.q*3.6;s+=mdArc(.01,26,a,a+w,c.h,.8);a+=w});
 [...U].sort((p,q)=>q.c.q-p.c.q).forEach(u=>{const[cx,cy]=mdPt(u.r,u.c.a),rr=5+Math.sqrt(u.c.q)*2.1;s+=`<circle cx="${mdF(cx)}" cy="${mdF(cy)}" r="${mdF(rr)}" fill="${u.c.h}" style="stroke:var(--ink)" stroke-width="1.6"><title>${esc(u.c.r+' '+u.c.q+'%')}</title></circle>`;
  if(u.c.r==='Lead')s+=`<circle cx="${mdF(cx)}" cy="${mdF(cy)}" r="${mdF(rr+4)}" fill="none" stroke="#c0332a" stroke-width="1.6"/>`});
 return`<svg viewBox="0 0 200 200" role="img" aria-label="${esc(x.n)} on the painter's colour wheel">${s}</svg>`}
let ST={b:'',mine:0,t:''},PK={},CUR=null;try{Object.assign(ST,JSON.parse(localStorage.getItem('pd-pal')||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem('pd-pal',JSON.stringify(ST))}catch(e){}};
const mine=()=>!!ST.mine&&!!OWN&&OWN.size>0;
const pool=c=>P.filter(p=>!p.mix&&p.g!=='B'&&(c.m?paintType(p)==='met':paintType(p)==='op')&&(ST.b===''||BR_OF[p.g]===+ST.b));
// Up to 4 nearest paints per colour; with "Use my paints" the owned paints within ΔE OWN_MAX come first, then the nearest others if fewer than 2.
// An owned paint far from the colour (a red for a green) is never picked just because it is owned.
const OWN_MAX=20;
function near(c){const seen=new Set(),all=pool(c).map(p=>({p,d:dE(c,p)})).sort((a,b)=>a.d-b.d).filter(m=>{const k=BR_OF[m.p.g]+'|'+m.p.n.trim().toLowerCase();return!seen.has(k)&&seen.add(k)});if(!mine())return all.slice(0,4);
 const o=all.filter(m=>own(m.p)&&m.d<=OWN_MAX).slice(0,4);return o.length>=2?o:[...o,...all.filter(m=>!own(m.p)).slice(0,4-o.length)]}
function matchAll(x){const used=new Set();return x.c.map((c,ci)=>{const m=near(c),k=(PK[x.s]||{})[ci];let pick=m.find(q=>q.p.k===k)||m.find(q=>!used.has(q.p))||m[0]||null;
 if(pick)used.add(pick.p);return{c,m:pick&&!m.includes(pick)?[pick,...m]:m,pick}})}
const strip=x=>`<div class="phpal">${x.c.map(c=>`<i style="background:${c.h};flex:${c.q||1}" title="${esc(c.r+': '+c.u)}"></i>`).join('')}</div>`;
function bar(){const o=BRANDS.map(([n],i)=>`<option value="${i}"${ST.b===String(i)?' selected':''}>${esc(n.split(' / ')[0])}</option>`).join('');
 return`<div class="row plbar"><label>Paints from <select id="plB" class="nsel"><option value="">All brands</option>${o}</select></label>`+
  (OWN&&OWN.size?`<label><input type="checkbox" id="plMine"${ST.mine?' checked':''}> Use my paints</label>`:'')+`</div>`}
// The gallery is a section of the Palettes tab in Tutorials & Community (#/recipes/palette, account.js), above the palette
// cards painters have shared. Shows 8 cards until 'Show all' (or a theme filter) is used.
let ALL=false;
function gallery(el){const xs=PL.filter(x=>!ST.t||x.t.includes(ST.t)),sh=ALL||ST.t?xs:xs.slice(0,8);
 el.innerHTML=(MD.length?`<h2>Inspiration</h2><p class="s">${MD.length} sets of colours that work together, each built on a colour harmony with one colour leading: the lead covers most of the model, a support colour less and an accent just the small details. The percentages are a guide, not a rule. Tap one for paints to match.</p><div id="mdBox"></div>`:'')+
 `<h2>Themed palettes</h2><p class="s">${PL.length} colour schemes to get you started, our own ideas made for The Painters Desk. Pick one and every colour is matched to the nearest paints, from the brands you like or the paints you already own. Paint matches come from swatch estimates, so check the real paints first.</p>`+
 `<div class="chips pltags" role="group" aria-label="Filter by theme">${['',...TAGS].map(t=>`<button type="button" class="chip${ST.t===t?' on':''}" data-t="${esc(t)}" aria-pressed="${ST.t===t}">${t?esc(t):'All'}</button>`).join('')}</div>`+
 `<div class="plg">${sh.map(x=>`<a class="plc panel" href="#/palettes/${x.s}">${strip(x)}<h3>${esc(x.n)}</h3><p>${esc(x.b)}</p><span class="s">${x.t.map(esc).join(' · ')}</span></a>`).join('')}</div>`+
 (sh.length<xs.length?`<p><button type="button" class="btn" id="plAll">Show all ${xs.length} palettes</button></p>`:'');
 el.querySelector('.pltags').onclick=e=>{const b=e.target.closest('[data-t]');if(!b)return;ST.t=b.dataset.t;save();gallery(el)};
 const A=el.querySelector('#plAll');if(A)A.onclick=()=>{ALL=true;gallery(el)};mdBox(el.querySelector('#mdBox'))}
window.pdPalGallery=gallery;
// Inspiration circles with Harmony, Feel and Theme filters plus a number-of-colours filter (saved in pd-pal as mh / mf / mt / mn / mo / mc). Shows 12 until 'Show all' or a filter is used.
const MD_SCH=['comp','split','ana','triad','rect','square','mono'].filter(k=>MD.some(x=>x.sch===k)),
 MD_FEEL=['Warm','Cool','Bright','Dark','Muted','Calm','Earthy'].filter(t=>MD.some(x=>x.t.includes(t))),MD_THEME=['Fantasy','Sci-fi','Horror','Grim','Nature','Historical','Seasons'].filter(t=>MD.some(x=>x.t.includes(t)));
let MD_ALL=false;
// Start from a colour (ST.mc = a colour family key): only circles with a colour in that family, those where it leads first, with the role that matched.
// Ready with my paints (ST.mo 'all' | 'one'): a colour counts as owned when an owned paint of the same kind is within MD_OWN ΔE.
const MD_FAM=[['red','Red','#c0262b'],['orange','Orange','#e87a1f'],['yellow','Yellow','#efc52a'],['green','Green','#3a8a3f'],['blue','Blue','#2c5ea8'],['purple','Purple','#6a3d93'],['pink','Pink','#e48bb0'],['brown','Brown','#7a4b2a'],['grey','Grey','#8a8d90'],['black','Black','#1d1d22'],['white','White','#f1eee6']],
 MD_FN=Object.fromEntries(MD_FAM.map(f=>[f[0],f[1]]));
// Rough family of a swatch: low-chroma colours are black / grey / white by lightness; dark or dull oranges are brown; light reds and magentas are pink.
function mdFam(c){if(c.fam)return c.fam;const[L,a,b]=c.lab,C=Math.hypot(a,b),v=[1,3,5].map(i=>parseInt(c.h.slice(i,i+2),16)/255),mx=Math.max(...v),mn=Math.min(...v),d=mx-mn;
 let H=0;if(d){H=mx===v[0]?((v[1]-v[2])/d)%6:mx===v[1]?(v[2]-v[0])/d+2:(v[0]-v[1])/d+4;H=(H*60+360)%360}
 return c.fam=C<12?(L<22?'black':L>82?'white':'grey'):(H>=12&&H<48&&(L<45||C<28))?'brown':(H>=345||H<12)?(L>65?'pink':'red'):H<40?'orange':H<68?'yellow':H<168?'green':H<255?'blue':H<315?(L>68?'pink':'purple'):(L>38?'pink':'purple')}
const MD_OWN=8;let MD_OC=null,MD_OK='',MD_FO=null;
function mdOwned(x){const k=OWN?String(OWN.size):'';if(MD_OK!==k){MD_OK=k;MD_OC=new Map()}
 if(!OWN||!OWN.size)return null;if(MD_OC.has(x.s))return MD_OC.get(x.s);
 const mine=P.filter(p=>!p.mix&&OWN.has(p.k)),n=x.c.filter(c=>mine.some(p=>paintType(p)===(c.m?'met':'op')&&dE(c,p)<=MD_OWN)).length;MD_OC.set(x.s,n);return n}
function mdBox(el){if(!el)return;if(MD_FO===null)MD_FO=matchMedia('(min-width:700px)').matches||['mh','mn','mf','mt','mo'].some(k=>ST[k]);
 el.innerHTML=`<div class="mdsr"><span class="mdcl">Start from a colour</span><button type="button" class="btn sm" id="mdRnd" title="Open a random circle from the ones shown">🎲 Surprise me</button></div><div class="chips mdps" id="mdPs" role="group" aria-label="Start from a colour"></div><div id="mdR"></div>`;
 const R=el.querySelector('#mdR'),Ps=el.querySelector('#mdPs');let cur=[];
 const fams=()=>{Ps.innerHTML=MD_FAM.map(([k,n,h])=>`<button type="button" class="chip${ST.mc===k?' on':''}" data-fam="${k}" aria-pressed="${ST.mc===k}"><i style="background:${h}"></i><span>${n}</span></button>`).join('')};
 function upd(){if(!HSC[ST.mh])ST.mh='';if(!MD_FEEL.includes(ST.mf))ST.mf='';if(!MD_THEME.includes(ST.mt))ST.mt='';if(!['2','3','4'].includes(ST.mn))ST.mn='';
  const hasOwn=!!OWN&&OWN.size>0;if(!hasOwn||!['all','one'].includes(ST.mo))ST.mo=hasOwn&&['all','one'].includes(ST.mo)?ST.mo:'';
  const tc=MD_FN[ST.mc]?ST.mc:'';if(!tc)ST.mc='';fams();
  let xs=MD.filter(x=>(!ST.mh||x.sch===ST.mh)&&(!ST.mf||x.t.includes(ST.mf))&&(!ST.mt||x.t.includes(ST.mt))&&(!ST.mn||x.c.length===+ST.mn));
  if(ST.mo)xs=xs.filter(x=>{const o=mdOwned(x);return ST.mo==='all'?o===x.c.length:o>=x.c.length-1});
  const hit=new Map();if(tc){xs=xs.filter(x=>{const i=x.c.findIndex(c=>mdFam(c)===tc);if(i>=0)hit.set(x.s,{i,r:x.c[i].r});return i>=0}).sort((a,b)=>hit.get(a.s).i-hit.get(b.s).i)}
  cur=xs;const f=ST.mh||ST.mf||ST.mt||ST.mn||ST.mo||ST.mc,sh=MD_ALL||f?xs:xs.slice(0,12);
  const chips=(k,vals,lab,nm)=>`<div class="chips mdf" role="group" aria-label="${lab}"><span class="s">${lab}</span>${['',...vals].map(v=>`<button type="button" class="chip${ST[k]===v?' on':''}" data-k="${k}" data-v="${esc(v)}" aria-pressed="${ST[k]===v}">${v?esc(nm?nm(v):v):'All'}</button>`).join('')}</div>`;
  const cap=x=>{const h=hit.get(x.s),o=mdOwned(x);return[h?`${h.r} is ${MD_FN[tc].toLowerCase()}`:'',o!=null?`You own ${o} of ${x.c.length}`:''].filter(Boolean).join(' · ')};
  R.innerHTML=(tc?`<p class="mdon">Circles with ${MD_FN[tc].toLowerCase()} in them, the ones where it leads first. <button type="button" class="btn sm" id="mdCx">Clear colour</button></p>`:'')+
   `<details class="mdfd"${MD_FO?' open':''}><summary>Filters${(n=>n?` (${n} on)`:'')(['mh','mn','mf','mt','mo'].filter(k=>ST[k]).length)}</summary>`+
   chips('mh',MD_SCH,'Harmony',v=>HSC[v].n)+chips('mn',['2','3','4'],'Colours',v=>v+' colours')+chips('mf',MD_FEEL,'Feel')+chips('mt',MD_THEME,'Theme')+
   (hasOwn?chips('mo',['all','one'],'My paints',v=>v==='all'?'Ready to paint':'Missing one at most'):'')+`</details>`+
   (xs.length?`<div class="mdg">${sh.map(x=>{const c=cap(x);return`<a class="mdc" href="#/palettes/${x.s}" aria-label="${esc(x.n+', '+((HSC[x.sch]||{}).n||'')+', '+x.c.map(c=>c.r+' '+c.q+'%').join(', ')+(c?'. '+c:''))}">${mdRing(x)}${c?`<span class="s">${esc(c)}</span>`:''}</a>`}).join('')}</div>`
    :`<p class="s">No circles match all of these filters${tc?' and that colour':''}. <button type="button" class="btn sm" id="mdClr">Clear filters</button></p>`)+
   (sh.length<xs.length?`<p><button type="button" class="btn" id="mdAll">Show all ${xs.length} circles</button></p>`:f?`<p class="s">${xs.length} circle${xs.length===1?'':'s'}.</p>`:'')}
 R.addEventListener('toggle',e=>{if(e.target.classList.contains('mdfd'))MD_FO=e.target.open},true);
 el.onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.fam){ST.mc=ST.mc===b.dataset.fam?'':b.dataset.fam;save();upd();return}
  if(b.id==='mdRnd'){const xs=cur.length?cur:MD;location.hash='#/palettes/'+xs[Math.floor(Math.random()*xs.length)].s;return}
  if(b.id==='mdAll')MD_ALL=true;else if(b.id==='mdCx'){ST.mc='';save()}else if(b.id==='mdClr'){ST.mh=ST.mf=ST.mt=ST.mn=ST.mo=ST.mc='';save()}else if(b.dataset.k){ST[b.dataset.k]=b.dataset.v;save()}else return;upd()};
 upd()}
function detail(el,x){const R=matchAll(x),hv=R.filter(r=>r.pick&&own(r.pick.p)).length,sc=HSC[x.sch]||{};CUR={x,R};
 const top=x.mood?`<div class="mdd"><div class="mdw">${mdWheel(x)}</div><div><p class="s mdk">${esc(sc.n||'')} · lead colour ${x.c[0].q}%</p>${strip(x)}<p class="lead">${esc(x.b)}</p>${sc.why?`<p><b>${esc(sc.n)}:</b> ${esc(sc.why)}</p>`:''}<p><b>Tip:</b> ${esc(x.c.length===2?MD_TIP2:MD_TIP)}</p></div></div>`
  :`${strip(x)}<p class="lead">${esc(x.b)}</p><p><b>Tip:</b> ${esc(x.tip)}</p>`;
 el.innerHTML=`${window.pdCommHead?pdCommHead('palette'):''}<p><a class="bk" href="#/recipes/palette">← All palettes</a></p><h2 class="plh">${esc(x.n)}</h2>${top}`+bar()+
 `<div class="panel plrows">`+R.map((r,ci)=>`<div class="phr">${r.c.q?`<span class="mdq">${r.c.q}%</span>`:''}<span class="phs" style="background:${r.c.h}" title="Target colour"></span><div class="plcol"><b>${esc(r.c.r)}</b> <span class="s">${esc(r.c.u)}${r.c.m?' (metallic)':''}</span><div class="chips">`+
  (r.m.length?r.m.map(m=>`<button type="button" class="chip${r.pick&&m.p===r.pick.p?' on':''}" data-c="${ci}" data-i="${m.p.i}" aria-pressed="${!!(r.pick&&m.p===r.pick.p)}" title="${esc(GL[m.p.g])} · ΔE ${m.d.toFixed(1)}"><i style="background:${m.p.h}"></i><span>${star(m.p)}${esc(m.p.n)}<em>${esc(BRANDS[BR_OF[m.p.g]][0].split(' / ')[0])} · ${esc(GL[m.p.g])} · ΔE ${m.d.toFixed(0)}</em></span></button>`).join(''):'<span class="s">No paints of this kind here. Try All brands.</span>')+
  `</div>${mine()&&r.m.length&&!r.m.some(m=>own(m.p))?'<p class="s">None of your paints is close to this colour, so these are the nearest paints to buy.</p>':''}</div>${r.pick&&!r.c.m?`<button type="button" class="btn sm" data-bl="${ci}" title="Open a shadow, mid and highlight for this colour in Blends">Blend</button>`:''}</div>`).join('')+
 `<p class="s">${OWN&&OWN.size?`You own ${hv} of the ${R.length} paints picked. `:''}Tap a paint to use it instead. ΔE is how far the paint is from the target colour: under about 6 is close. Swatches are estimates.</p></div>`+
 `<div class="row"><button type="button" class="btn pri" id="plShow">Show on wheel</button><button type="button" class="btn" id="plSave" title="Save these paints as a palette card in Tutorials &amp; Community (needs an account)">Save as palette card</button>${x.mood?(window.pdTheoryWheel?'<button type="button" class="btn" id="plTw" title="Open the theory wheel on this harmony, turned to the lead colour">🎡 Open in Theory wheel</button>':''):`<a class="btn" href="/guides/palettes/${x.s}">Paints in every brand</a>${OWN?`<a class="btn" href="#/paints?plan=pal:${x.s}">Plan it with my paints</a>`:''}${window.pdShare?'<button type="button" class="btn" id="plShare">Share</button><span class="s" id="plShM"></span>':''}`}</div>`;
 const Tw=$('plTw');if(Tw)Tw.onclick=()=>{const l=R[0]&&R[0].pick;location.hash='#/';setTimeout(()=>pdTheoryWheel(x.sch,l?l.p.W:null),60)};
 const B=$('plB');if(B)B.onchange=()=>{ST.b=B.value;save();detail(el,x)};const M=$('plMine');if(M)M.onchange=()=>{ST.mine=M.checked?1:0;save();detail(el,x)};
 el.querySelector('.plrows').onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.bl!==undefined){const m=R[+b.dataset.bl].pick.p,band=pool({}).filter(p=>hd(p.W,m.W)<=20),bl=hBlend(m,band,p=>!mine()||own(p));
   bl.forEach(p=>{if(p)p.on=true});sync();location.hash='#/';setTimeout(()=>hOpenBlend(bl),60);return}
  if(b.dataset.c===undefined)return;(PK[x.s]=PK[x.s]||{})[+b.dataset.c]=P[+b.dataset.i].k;detail(el,x)};
 $('plShow').onclick=()=>{const ps=[...new Set(R.filter(r=>r.pick).map(r=>r.pick.p))];location.hash='#/';
  const m=R[0]&&R[0].pick&&R[0].pick.p;
  setTimeout(()=>pdShowSet(ps,{name:x.n,from:'Palettes'},x.mood?{sel:R.filter(r=>r.pick).map(r=>r.pick.p),sch:x.sch}:{sel:m}),60)};
 // Shares the palette's guide page, which has its own swatch picture for link previews.
 const Sh=$('plShare');if(Sh)Sh.onclick=async()=>{const C=window.Capacitor,o=C&&C.isNativePlatform&&C.isNativePlatform()||!/^https?:$/.test(location.protocol)?'https://paintersdesk.com':location.origin;
  const m=await pdShare({title:x.n+' colour scheme',text:`${x.n} colour scheme for miniatures on The Painters Desk`,url:o+'/guides/palettes/'+x.s});$('plShM').textContent=m==='copied'?'Link copied.':m==='fail'?'Could not share here.':''};
 const S=$('plSave');if(S)S.onclick=()=>{NMM_DRAFT={kind:'palette',title:x.n,summary:x.b,steps:R.filter(r=>r.pick).map(r=>({title:r.c.r+(r.c.q?' '+r.c.q+'%':'')+': '+r.c.u,text:'',image:'',recipe:'',mix:[{k:r.pick.p.k,parts:1}]}))};location.hash='#/new/palette'}}
// #/palettes/<slug>: one palette, shown under the Tutorials & Community tabs. #/palettes alone goes to the Palettes tab (account.js).
window.pdPalettes=id=>{const el=$('v-palettes');if(!el)return;const x=id&&(PL.find(p=>p.s===id)||MD.find(p=>p.s===id));if(x)detail(el,x);else location.replace('#/recipes/palette')}}
// Links from the paint pages (/paints/...) open the wheel at #/?paint=<paint key>: show that paint and select it.
// Only wheel addresses (#/?paint= or #?paint=): other views such as #/new/review?paint= use the key themselves.
function paintLink(){const m=location.hash.match(/^#\/?\?(?:[^#]*&)?paint=([^&]*)/);if(!m)return;let k='';try{k=decodeURIComponent(m[1])}catch(e){}
 // &own=1 (the paint pages' Add to My paints button) also adds it to the collection once signed in (account.js pdOwnNow).
 if(/[?&]own=1/.test(location.hash)){window.pdOwnAsk=k;window.pdOwnNow&&pdOwnNow()}
 // &want=1 (Add to shopping list on the paint pages and their pop-up) puts it on the shopping list (account.js pdWantNow).
 if(/[?&]want=1/.test(location.hash)){window.pdWantAsk=k;window.pdWantNow&&pdWantNow()}
 history.replaceState(history.state,'','#/');const p=P.find(q=>q.k===k);if(!p)return;if(MODE!=='col')setMode('col');if(!p.on){p.on=true;sync()}
 if(CH.includes(p)){if(sel!==p)pick(p)}else neutralShow(p);document.getElementById('w').scrollIntoView({block:'start'})}
paintLink();addEventListener('hashchange',paintLink);
// Links from the technique guides (/guides/...) open the wheel at #/?ramp=<technique>: Ramps mode on that technique.
function rampLink(){const m=location.hash.match(/[?&]ramp=(\w+)/);if(!m)return;const bm=location.hash.match(/[?&]base=([^&]+)/);history.replaceState(history.state,'','#/');if(!TQ[m[1]])return;
 NMO.q=m[1];nmmSkip=[];if(MODE!=='nmm')setMode('nmm');else{nmmSave();nmmUI();draw()}
 // &base=<paint key> (from Suggested paints) builds the ramp on that paint straight away.
 if(bm){let k='';try{k=decodeURIComponent(bm[1])}catch(e){}const p=P.find(q=>q.k===k);if(p){if(!p.on){p.on=true;sync()}showP(p)}}
 document.getElementById('w').scrollIntoView({block:'start'})}
rampLink();addEventListener('hashchange',rampLink);

// Wheel tour: an animated walkthrough on a small mock of the wheel page (it never touches the real selection).
// Opens once on the first visit to the wheel (localStorage pd-tour), and any time from the Watch the tour button.
// Switched off 2026-11-15 (owner: not a good experience on phone). Set TOUR_ON=true to bring back the button and the first-visit popup.
const TOUR_ON=false;
(()=>{const dlg=document.createElement('dialog');dlg.className='pd tourdlg';dlg.id='tourDlg';dlg.setAttribute('aria-labelledby','tuT');
 const RM=matchMedia('(prefers-reduced-motion: reduce)');
 dlg.innerHTML='<button class="cpx tux" type="button" aria-label="Close the tour">×</button><div class="tubox" aria-hidden="true"><div class="tust"></div></div>'+
  '<div class="tucap" aria-live="polite"><span class="s tun"></span><h2 id="tuT"></h2><p class="tutx"></p></div><div class="tupg"><i></i></div>'+
  '<div class="row tuctl"><button class="btn tubk" type="button">‹ Back</button><span class="tudots"></span><button class="btn tupl" type="button" aria-label="Pause">❚❚</button><button class="btn pri tunx" type="button">Next ›</button></div>';
 document.body.appendChild(dlg);
 const box=dlg.querySelector('.tubox'),st=dlg.querySelector('.tust'),q=s=>st.querySelector(s),NS='http://www.w3.org/2000/svg';
 // ---------- mock page ----------
 st.innerHTML='<div class="tubar"><b>Showing:</b><span class="tuchips"></span><span class="tub pri tuchg">＋ Change paints</span><span class="tucnt"></span></div>'+
  '<div class="tumodes"><span class="tub tumc on">Colours</span><span class="tub tumr">Ramps</span><span class="tub tumb">Blends</span><span class="tub tusb">Scheme: Complementary</span></div>'+
  '<svg class="tuwh" viewBox="0 0 300 300"><circle cx="150" cy="150" r="146" class="turing"/><g class="tuwg"></g><g class="tudots2"></g><g class="tuln"></g><circle cx="150" cy="150" r="40" class="tudisc"/><g class="turp"></g></svg>'+
  '<div class="tuside"></div>'+
  '<div class="tupop tupick"><b class="tuh">Choose paints for the wheel</b><label class="tuck" data-r="0"><i></i>Citadel Base <span>48</span></label><label class="tuck" data-r="1"><i></i>Citadel Layer <span>92</span></label><label class="tuck" data-r="2"><i></i>Vallejo Game Color <span>110</span></label>'+
   '<div class="tupf"><span class="tub tuadd">Add ticked paints to my collection</span><span class="tub pri tuok">Show on wheel</span></div></div>'+
  '<div class="tupop tusch"><b class="tuh">Colour scheme</b><div class="tusl"></div><div class="tutol"><b>Hue width</b><span class="tutr"><i class="tutk"></i></span><span class="tutv">±20°</span></div><div class="tupf"><span class="tub pri tudone">Done</span></div></div>'+
  '<div class="tutoast"></div><svg class="tucur" viewBox="0 0 24 24"><path d="M5 2l14 10-6.2 1.3 3.6 7.1-2.8 1.4-3.6-7.2L5 19z"/></svg><span class="turip"></span>';
 const SCH=[['comp','Complementary',[0,180]],['split','Split complementary',[0,150,210]],['ana','Analogous',[0,-30,30]],['triad','Triadic',[0,120,240]],['sq','Square',[0,90,180,270]]];
 q('.tusl').innerHTML=SCH.map(s=>'<span class="tusi" data-s="'+s[0]+'">'+s[1]+'</span>').join('');
 // 16 hues x 3 rings: dark near the centre, light at the rim (like the real wheel). Hue 0 = red at the top, clockwise.
 const D=[],RR=[64,94,124],LL=[30,48,70];
 for(let i=0;i<16;i++)for(let r=0;r<3;r++){const h=i*22.5,a=(h-90)*Math.PI/180,c=document.createElementNS(NS,'circle');
  c.setAttribute('cx',(150+RR[r]*Math.cos(a)).toFixed(1));c.setAttribute('cy',(150+RR[r]*Math.sin(a)).toFixed(1));c.setAttribute('r',12.5);
  c.setAttribute('fill','hsl('+h+' 62% '+LL[r]+'%)');c.style.setProperty('--d',(i*3+r)*14+'ms');q('.tudots2').appendChild(c);D.push({h,r,c,col:'hsl('+h+' 62% '+LL[r]+'%)'})}
 const hd=(a,b)=>{const d=Math.abs(((a-b)%360+360)%360);return Math.min(d,360-d)},dot=(h,r)=>D.reduce((b,d)=>d.r===r&&(!b||hd(d.h,h)<hd(b.h,h))?d:b,null);
 const sw=(c,t,x)=>'<span class="tuchip"><i style="background:'+c+'"></i>'+t+(x?' <em>'+x+'</em>':'')+'</span>';
 const wedge=(h,t)=>{const p=(r,a)=>{a=(a-90)*Math.PI/180;return(150+r*Math.cos(a)).toFixed(1)+' '+(150+r*Math.sin(a)).toFixed(1)};
  return 'M'+p(46,h-t)+'L'+p(144,h-t)+'A144 144 0 0 1 '+p(144,h+t)+'L'+p(46,h+t)+'A46 46 0 0 0 '+p(46,h-t)+'Z'};
 const SIDE={
  empty:'<b>Nothing selected yet</b><ol><li>Tap a paint on the wheel</li><li>See its complements and neighbours</li><li>Get matches from every brand</li></ol>',
  comp:()=>'<b>Selected:</b>'+sw(dot(202.5,1).col,'Deep Ocean')+'<h4>Complements</h4><div>'+sw(dot(22.5,1).col,'Burnt Orange')+sw(dot(22.5,2).col,'Warm Ochre')+'</div><h4>Neighbours</h4><div>'+sw(dot(180,1).col,'Sea Teal')+sw(dot(225,1).col,'Night Blue')+'</div><h4>Matches</h4><div>'+sw(dot(202.5,1).col,'Ocean Shade','Very close')+'</div>',
  triad:()=>'<b class="tuhf">Triadic</b><div class="tupal"><i style="flex:6;background:'+dot(202.5,1).col+'">60%</i><i style="flex:3;background:'+dot(322.5,1).col+'">30%</i><i style="flex:1;background:'+dot(82.5,1).col+'">10%</i></div><h4>Blend for each colour</h4>'+
   [202.5,322.5,82.5].map((h,i)=>'<div class="tubl"><span>'+(i+1)+'</span>'+[0,1,2].map(r=>'<i style="background:'+dot(h,r).col+'"></i>').join('')+'</div>').join('')};
 const RN=['Deep shadow','Shadow','Dark mid','Base','Highlight','Bright highlight','Glint'],RC=[[40,45,9],[40,48,18],[42,52,30],[45,60,45],[48,62,62],[50,55,78],[55,60,95]].map(a=>'hsl('+a[0]+' '+a[1]+'% '+a[2]+'%)');
 const RT=['Fair','Close','Close','Your pick','Close','Loose','Very close'];
 // ---------- state ----------
 let S={};const set=(e,h)=>{if(e._h!==h){e._h=h;e.innerHTML=h}};
 function render(){const W=q('.tuwg'),L=q('.tuln'),R=q('.turp');W.innerHTML=L.innerHTML=R.innerHTML='';
  st.classList.toggle('tuon',!!S.paints);set(q('.tuchips'),S.paints?'<span class="tuwc">Citadel Base</span><span class="tuwc">Citadel Layer</span>':'<span class="s">no paints yet</span>');
  q('.tucnt').textContent=S.paints?'140 paints':'';
  q('.tumc').classList.toggle('on',S.mode!=='ramp');q('.tumr').classList.toggle('on',S.mode==='ramp');q('.tumb').classList.toggle('on',false);
  q('.tusb').textContent='Scheme: '+SCH.find(s=>s[0]===S.sch)[1].replace(' complementary','');q('.tusb').style.visibility=S.mode==='ramp'?'hidden':'';
  q('.tutv').textContent='±'+Math.round(S.tol)+'°';q('.tutk').style.left=((S.tol-10)/20*100)+'%';
  st.querySelectorAll('.tusi').forEach(e=>e.classList.toggle('on',e.dataset.s===S.sch));
  const disc=q('.tudisc');disc.style.fill='';
  if(S.mode==='ramp'){D.forEach(d=>d.c.classList.toggle('dim',true));
   // ramp path from the centre (dark) to the rim (light), drawn step by step
   const n=S.rampN||0;let pts=[];for(let i=0;i<7;i++){const r=48+i*15.5,a=(36+i*3-90)*Math.PI/180;pts.push([150+r*Math.cos(a),150+r*Math.sin(a)])}
   if(n>1){const pl=document.createElementNS(NS,'polyline');pl.setAttribute('points',pts.slice(0,n).map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' '));pl.setAttribute('class','tupl2');R.appendChild(pl)}
   pts.slice(0,n).forEach((p,i)=>{const c=document.createElementNS(NS,'circle');c.setAttribute('cx',p[0]);c.setAttribute('cy',p[1]);c.setAttribute('r',i===3?11:8.5);c.setAttribute('fill',RC[i]);c.setAttribute('class','tursp'+(i===3?' tusel':''));R.appendChild(c)});
   disc.style.fill=n?'url(#tuRg)':'';
   set(q('.tuside'),'<b>NMM ramp from:</b>'+sw(RC[3],'Old Gold')+'<div class="turl">'+RN.map((t,i)=>'<div class="turr'+(i<n?' in':'')+(i===S.swap?' sw':'')+'"><small>'+t+'</small><i style="background:'+RC[i]+'"></i><em>'+RT[i]+'</em>'+(i===3?'':'<u>↻</u>')+'</div>').join('')+'</div>'+
    '<svg class="tusword" viewBox="0 0 200 30"><defs><linearGradient id="tuSg" x1="0" y1="0" x2="0" y2="1">'+[6,4,2,0,1,3,5].map((k,i)=>'<stop offset="'+(i/6)+'" stop-color="'+RC[k]+'"/>').join('')+'</linearGradient></defs><rect x="4" y="11" width="24" height="8" rx="2" fill="#6b4a2a"/><rect x="28" y="5" width="6" height="20" rx="2" fill="'+RC[2]+'"/><path d="M34 8h140l20 7-20 7H34z" fill="url(#tuSg)" stroke="#111" stroke-width="1.2"/></svg>');
   q('.tusword').style.opacity=n>=7?1:0;return}
  if(S.sel==null){D.forEach(d=>d.c.classList.remove('dim','sel'));set(q('.tuside'),SIDE.empty);return}
  const s=dot(S.sel,1),roles=SCH.find(x=>x[0]===S.sch)[2].map(o=>(S.sel+o+360)%360),tol=S.tol;
  roles.forEach((h,i)=>{const p=document.createElementNS(NS,'path');p.setAttribute('d',wedge(h,tol));p.setAttribute('class','tuwd'+(i?'':' tuw0'));W.appendChild(p)});
  // complementary also lights the neighbours either side, like the real wheel
  const near=S.sch==='comp'?[S.sel-22.5,S.sel+22.5]:[];
  D.forEach(d=>{const lit=roles.some(h=>hd(d.h,h)<=tol+.01)||(near.some(h=>hd(d.h,h)<1)&&d.r===1);d.c.classList.toggle('dim',!lit);d.c.classList.toggle('sel',d===s)});
  const tg=roles.slice(1).map(h=>dot(h,1));
  const ctr=[s,...tg].map(d=>[+d.c.getAttribute('cx'),+d.c.getAttribute('cy')]);
  const pl=document.createElementNS(NS,'polygon');pl.setAttribute('points',ctr.map(p=>p.join(',')).join(' '));pl.setAttribute('class','tushape');L.appendChild(pl);
  ctr.forEach((p,i)=>{const g=document.createElementNS(NS,'g');g.innerHTML='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="7" class="tubg"/><text x="'+p[0]+'" y="'+(p[1]+3.4)+'">'+(i+1)+'</text>';L.appendChild(g)});
  disc.style.fill='url(#tuDg)';
  set(q('.tuside'),S.sch==='comp'?SIDE.comp():SIDE.triad());
  // centre disc: a soft blend of the scheme colours
  let df=q('#tuDg');if(!df){const de=document.createElementNS(NS,'defs');de.innerHTML='<linearGradient id="tuDg" x1="0" y1="0" x2="1" y2="1"></linearGradient><linearGradient id="tuRg" x1="0" y1="1" x2="0" y2="0">'+RC.map((c,i)=>'<stop offset="'+(i/6)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';q('.tuwh').prepend(de);df=q('#tuDg')}
  df.innerHTML=[s,...tg].map((d,i,a)=>'<stop offset="'+(i/(a.length-1))+'" stop-color="'+d.col+'"/>').join('')}
 // ---------- clock ----------
 let Qs=[],tm=0,last=0,play=true,raf=0,cur=0,dur=1;
 const at=(t,f)=>Qs.push({t,f}),tween=(t,ms,f)=>{for(let k=0;k<=ms;k+=40)at(t+k,()=>f(Math.min(1,k/ms)))};
 function loop(ts){if(play&&dlg.open){tm+=Math.min(ts-last,80);Qs.sort((a,b)=>a.t-b.t);while(Qs.length&&Qs[0].t<=tm)Qs.shift().f();
   dlg.querySelector('.tupg i').style.width=Math.min(100,tm/dur*100)+'%';if(tm>=dur+400&&cur<SC.length-1)go(cur+1)}
  last=ts;raf=dlg.open?requestAnimationFrame(loop):0}
 // cursor: move to an element's centre (in stage units), then tap with a ripple
 let SCL=1;const ctr=el=>{const a=el.getBoundingClientRect(),b=st.getBoundingClientRect();return[(a.left+a.width/2-b.left)/SCL,(a.top+a.height/2-b.top)/SCL]};
 const C=q('.tucur'),RP=q('.turip');
 const mv=(t,sel)=>at(t,()=>{const el=typeof sel==='string'?q(sel):sel();if(!el)return;const[x,y]=ctr(el);C.style.opacity=1;C.style.left=x+'px';C.style.top=y+'px'});
 const tap=(t,f)=>at(t,()=>{RP.style.left=C.style.left;RP.style.top=C.style.top;RP.classList.remove('go');void RP.offsetWidth;RP.classList.add('go');C.classList.add('dn');setTimeout(()=>C.classList.remove('dn'),180);f&&f()});
 const pop=(sel,on)=>q(sel).classList.toggle('show',on),toast=t=>{const e=q('.tutoast');e.textContent=t;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),1800)};
 const base=o=>{S=Object.assign({paints:true,sel:null,sch:'comp',tol:20,mode:'col',rampN:0,swap:-1},o);st.querySelectorAll('.tupop').forEach(p=>p.classList.remove('show'));
  st.querySelectorAll('.tuck').forEach(e=>e.classList.toggle('on',!!S.paints&&e.dataset.r!=='2'));q('.tuadd').textContent='Add ticked paints to my collection';q('.tuadd').classList.remove('ok');q('.tutoast').classList.remove('show');render()};
 // ---------- scenes ----------
 const SC=[
  {t:'Choose your paints',x:'Tap <b>＋ Change paints</b>, tick the ranges you own or want to compare, then <b>Show on wheel</b>. You can mix any brands.',d:7600,run(){base({paints:false});
   mv(500,'.tuchg');tap(1300,()=>pop('.tupick',true));mv(2100,'.tuck[data-r="0"]');tap(2800,()=>q('.tuck[data-r="0"]').classList.add('on'));mv(3300,'.tuck[data-r="1"]');tap(4000,()=>q('.tuck[data-r="1"]').classList.add('on'));
   mv(4600,'.tuok');tap(5400,()=>{pop('.tupick',false);S.paints=true;st.classList.add('tuin');render();setTimeout(()=>st.classList.remove('tuin'),1600)})}},
  {t:'Save them to My paints',x:'Signed in? <b>Add ticked paints to my collection</b> saves the ticked paints to <b>My paints</b>. After that, the <b>My collection</b> tab above the wheel shows just your own paints.',d:6400,run(){base({});
   mv(500,'.tuchg');tap(1300,()=>pop('.tupick',true));mv(2200,'.tuadd');tap(3100,()=>{const a=q('.tuadd');a.textContent='Added 140 paints ✓';a.classList.add('ok');toast('Saved to My paints')});mv(4300,'.tuok');tap(5100,()=>pop('.tupick',false))}},
  {t:'Tap any paint',x:'Its <b>complements</b> sit opposite and its <b>neighbours</b> either side. The panel lists <b>matches</b> from other brands and mixes from your own paints.',d:6000,run(){base({});
   mv(600,()=>dot(202.5,1).c);tap(1600,()=>{S.sel=202.5;render()})}},
  {t:'Change the harmony',x:'<b>Scheme</b> switches between complementary, split, analogous, triadic, rectangle, square and monochrome. Each colour gets a hue cone on the wheel and a suggested palette.',d:7000,run(){base({sel:202.5});
   mv(600,'.tusb');tap(1400,()=>pop('.tusch',true));mv(2300,'.tusi[data-s="split"]');tap(2900,()=>{S.sch='split';render()});mv(3600,'.tusi[data-s="triad"]');tap(4200,()=>{S.sch='triad';render()});mv(5100,'.tudone');tap(5800,()=>pop('.tusch',false))}},
  {t:'Widen or narrow the cones',x:'Drag <b>Hue width</b> in the Scheme popup. Wider cones catch more paints, narrower ones keep the scheme strict.',d:7600,run(){base({sel:202.5,sch:'triad'});
   mv(500,'.tusb');tap(1300,()=>pop('.tusch',true));mv(2100,'.tutk');at(2700,()=>C.classList.add('dn'));
   const drag=(t,a,b,ms)=>tween(t,ms,p=>{S.tol=a+(b-a)*(p<.5?2*p*p:1-2*(1-p)*(1-p));render();const[x,y]=ctr(q('.tutk'));C.style.transition='none';C.style.left=x+'px';C.style.top=y+'px'});
   drag(2900,20,30,1400);drag(4700,30,11,1600);drag(6700,11,20,700);at(7400,()=>{C.style.transition='';C.classList.remove('dn')})}},
  {t:'Build a ramp',x:'<b>Ramps</b> turns one paint into a shadow-to-highlight ramp for NMM, OSL, skin, gems and more. Swap any step with <b>↻</b>, then check it on a model.',d:8200,run(){base({});
   mv(500,'.tumr');tap(1200,()=>{S.mode='ramp';render()});
   for(let i=1;i<=7;i++)at(1600+i*380,()=>{S.rampN=i;render()});
   mv(5000,'.turr:nth-child(6) u');tap(5800,()=>{S.swap=5;RC[5]='hsl(52 48% 80%)';RT[5]='Close';render()});at(7600,()=>{RC[5]='hsl(50 55% 78%)';RT[5]='Loose'})}},
  {t:'You\'re ready',x:'<b>Blends</b> blends between and around any two paints you tap, and <b>From a photo</b> pulls colours out of a picture. Replay this tour any time with <b>▶ Watch the tour</b> above the wheel.',d:4000,run(){base({});mv(600,'.tumb');tap(1400,()=>q('.tumb').classList.add('on'));at(2600,()=>C.style.opacity=0)}}];
 const dots=dlg.querySelector('.tudots');dots.innerHTML=SC.map((s,i)=>'<button type="button" aria-label="Step '+(i+1)+': '+s.t.replace(/'/g,'&#39;')+'"></button>').join('');
 function go(i){cur=i;Qs=[];tm=0;const s=SC[i];dur=s.d;C.style.transition='';C.style.opacity=0;C.classList.remove('dn');
  dlg.querySelector('.tun').textContent='Step '+(i+1)+' of '+SC.length;dlg.querySelector('#tuT').textContent=s.t;dlg.querySelector('.tutx').innerHTML=s.x;
  dots.querySelectorAll('button').forEach((b,k)=>b.classList.toggle('on',k===i));dlg.querySelector('.tubk').disabled=!i;
  dlg.querySelector('.tunx').textContent=i===SC.length-1?'Start painting':'Next ›';
  RC[5]='hsl(50 55% 78%)';RT[5]='Loose';s.run();
  // reduced motion: skip straight to each scene's end state
  if(RM.matches){Qs.sort((a,b)=>a.t-b.t).forEach(e=>e.f());Qs=[];C.style.opacity=0;tm=0}}
 function fit(){const w=box.clientWidth,tall=w<520;st.dataset.lay=tall?'tall':'wide';const W=tall?380:640,H=tall?560:400;SCL=w/W;st.style.transform='scale('+SCL+')';box.style.height=H*SCL+'px'}
 const setPlay=p=>{play=p;const b=dlg.querySelector('.tupl');b.textContent=p?'❚❚':'▶';b.setAttribute('aria-label',p?'Pause':'Play')};
 dlg.querySelector('.tupl').onclick=()=>{if(!play&&tm>=dur)go(cur);setPlay(!play)};
 dlg.querySelector('.tubk').onclick=()=>go(Math.max(0,cur-1));
 dlg.querySelector('.tunx').onclick=()=>cur<SC.length-1?go(cur+1):dlg.close();
 dots.onclick=e=>{const b=e.target.closest('button');if(b)go([...dots.children].indexOf(b))};
 dlg.querySelector('.tux').onclick=()=>dlg.close();
 dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
 addEventListener('resize',()=>dlg.open&&fit());
 window.pdTour=()=>{try{localStorage.setItem('pd-tour','1')}catch(e){}if(dlg.open)return;dlg.showModal();fit();setPlay(!RM.matches);go(0);last=performance.now();if(!raf)raf=requestAnimationFrame(loop)};
 document.getElementById('tourBtn').onclick=()=>pdTour();document.getElementById('tourBtn').hidden=!TOUR_ON;
 // First visit to the wheel: open it once, unless another popup (like the theme picker) is already up.
 const vw=document.getElementById('v-wheel');let tries=0;
 const first=()=>{if(!TOUR_ON)return;let seen=true;try{seen=!!localStorage.getItem('pd-tour')}catch(e){}if(seen||vw.hidden)return;
  if(document.querySelector('dialog[open]')){if(++tries<40)setTimeout(first,1500);return}pdTour()};
 new MutationObserver(()=>{if(!vw.hidden)setTimeout(first,700)}).observe(vw,{attributes:true,attributeFilter:['hidden']});setTimeout(first,1200)})();

// A clear (x) button on every search box: shows once there is text, empties the box, re-runs its search and keeps focus.
// Also any text box marked data-clear (Backlog's Game, Faction and Model boxes).
(function sxInit(){const D=document,V=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
 const add=i=>{if(i.dataset.sx||!i.parentNode)return;i.dataset.sx=1;i.classList.add('sxi');
  const w=D.createElement('span'),b=D.createElement('button');w.className='sx';b.type='button';b.className='sxb';b.textContent='×';b.title='Clear';b.setAttribute('aria-label','Clear search');b.tabIndex=-1;
  i.before(w);w.append(i,b);const sync=()=>{b.hidden=!V.get.call(i)};sync();
  Object.defineProperty(i,'value',{configurable:true,get(){return V.get.call(this)},set(v){V.set.call(this,v);sync()}});
  i.addEventListener('input',sync);b.addEventListener('pointerdown',e=>e.preventDefault());
  b.onclick=()=>{V.set.call(i,'');sync();i.dispatchEvent(new Event('input',{bubbles:true}));i.focus()}};
 const Q='input[type=search],input[data-clear]',scan=r=>{if(r.matches&&r.matches(Q))add(r);r.querySelectorAll&&r.querySelectorAll(Q).forEach(add)};
 scan(D);new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>n.nodeType===1&&scan(n)))).observe(D.body,{childList:true,subtree:true})})();

// Guided tour: spotlight pop-ups on the real wheel page (5 steps), plus one-time tips the first time someone opens a deeper feature.
// First visit to the wheel starts the tour once (localStorage pd-gt); the ? Tour button replays it. Tips remember themselves in pd-tip-<name>,
// and "No more tips" sets pd-tips-off. Nothing here changes the user's paints; the tour only switches the wheel back to Colours mode.
(()=>{const $=id=>document.getElementById(id),LS={get(k){try{return localStorage.getItem(k)}catch(e){return '1'}},set(k){try{localStorage.setItem(k,'1')}catch(e){}}};
 const vw=$('v-wheel'),RM=matchMedia('(prefers-reduced-motion: reduce)');
 const o=document.createElement('div');o.className='gt';o.id='gt';o.hidden=true;
 o.innerHTML='<div class="gtblk"></div><div class="gtring"></div><div class="gtcard" role="dialog" aria-modal="false" aria-labelledby="gtT" aria-describedby="gtX">'+
  '<button class="gtx" type="button" aria-label="Close the tour">×</button><span class="s gtn"></span><h2 id="gtT"></h2><p id="gtX" aria-live="polite"></p>'+
  '<div class="gtrow"><button class="btn gtsk" type="button">Skip tour</button><span class="gtsp"></span><button class="btn gtbk" type="button">‹ Back</button><button class="btn pri gtnx" type="button">Next ›</button></div></div>';
 document.body.appendChild(o);
 const blk=o.querySelector('.gtblk'),ring=o.querySelector('.gtring'),card=o.querySelector('.gtcard');
 const navPaints=()=>document.querySelector('nav.top a[data-v="list"]');
 const picked=()=>{const s=$('sel');return !!(s&&!s.querySelector('.wtips'))};
 const ST=[
  {el:()=>$('wzw'),t:'This is the colour wheel',live:1,
   x:()=>'Every dot is a paint. Colours go round the circle, and paints get lighter towards the rim. <b>Try it: tap any paint.</b> Zoom with <b>+</b> and <b>−</b>'+(matchMedia('(pointer:coarse)').matches?' or pinch.':' or Ctrl + scroll.')},
  {el:()=>$('sel'),t:'What goes with it',
   x:()=>(picked()?'Here is the paint you tapped. ':'When you tap a paint, this panel fills in. ')+'<b>Complements</b> sit opposite it on the wheel and <b>neighbours</b> either side. <b>Matches</b> lists the closest paints from other brands. Tap any swatch to jump to it.'},
  {el:()=>$('pickBtn'),t:'Choose the paints',
   x:()=>'<b>＋ Change paints</b> picks which ranges show on the wheel. Mix any brands you like, or tick single paints.'},
  {el:()=>document.querySelector('#v-wheel .nmode'),t:'More ways to use it',
   x:()=>'<b>Ramps</b> builds a shadow-to-highlight ramp (NMM, OSL, skin, gems). <b>Blends</b> fills in the steps between and around two paints you tap. <b>Scheme</b> switches the colour harmony. A short tip pops up the first time you open each one.'},
  {el:()=>navPaints(),t:'Your own paints',
   x:()=>'Open <b>Paints</b> and tick what you own in <b>My paints</b>. Sign in to keep your collection, then the <b>My collection</b> tab above the wheel shows just your paints, and your picks stay as they were. Replay this tour any time with <b>? Tour</b>.'}];
 let cur=-1,raf=0,last='';
 const vis=e=>{if(!e)return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0};
 function place(){if(o.hidden){raf=0;return}const s=ST[cur],e=s&&s.el();
  if(vis(e)){const r=e.getBoundingClientRect(),W=innerWidth,H=innerHeight,p=6,x1=Math.max(4,r.left-p),y1=Math.max(4,r.top-p),x2=Math.min(W-4,r.right+p),y2=Math.min(H-4,r.bottom+p);
   const k=[x1,y1,x2,y2,W,H].map(Math.round).join();
   if(k!==last){last=k;ring.style.cssText='left:'+x1+'px;top:'+y1+'px;width:'+(x2-x1)+'px;height:'+(y2-y1)+'px';
    // the blocker covers everything except the spotlight, and only lets taps through on a "try it" step
    blk.style.clipPath=s.live?'polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,'+x1+'px '+y1+'px,'+x1+'px '+y2+'px,'+x2+'px '+y2+'px,'+x2+'px '+y1+'px,'+x1+'px '+y1+'px)':'none';
    const cw=Math.min(380,W-24),ch=card.offsetHeight,g=14;card.style.width=cw+'px';
    // below, else above, else beside (wide screens), else docked to the bottom (or the top when the target sits low)
    let top,left=W<600?(W-cw)/2:Math.min(W-cw-12,Math.max(12,(x1+x2)/2-cw/2));
    if(y2+g+ch<=H-8)top=y2+g;else if(y1-g-ch>=8)top=y1-g-ch;
    else if(W>=600&&(x1-g-cw>=8||x2+g+cw<=W-8)){left=x1-g-cw>=8?x1-g-cw:x2+g;top=Math.min(H-ch-8,Math.max(8,y1))}
    else top=y1>H/2?8:H-ch-8;
    card.style.left=left+'px';card.style.top=Math.max(8,top)+'px'}}
  raf=requestAnimationFrame(place)}
 function go(i){if(i>=ST.length)return end();cur=i;const s=ST[i],e=s.el();if(!vis(e)&&i<ST.length-1)return go(i+1);
  o.querySelector('.gtn').textContent='Step '+(i+1)+' of '+ST.length;$('gtT').textContent=s.t;$('gtX').innerHTML=s.x();
  o.querySelector('.gtbk').hidden=!i;const nx=o.querySelector('.gtnx');nx.textContent=i===ST.length-1?'Done':'Next ›';
  o.classList.toggle('live',!!s.live);last='';
  if(e){const r=e.getBoundingClientRect(),tall=r.height>innerHeight*.6;if(r.top<60||r.bottom>innerHeight-60)e.scrollIntoView({block:tall?'start':'center',behavior:RM.matches?'auto':'smooth'})}
  card.classList.remove('in');void card.offsetWidth;card.classList.add('in');nx.focus({preventScroll:true});if(!raf)raf=requestAnimationFrame(place)}
 function end(){o.hidden=true;cur=-1;document.documentElement.classList.remove('gton');cancelAnimationFrame(raf);raf=0;LS.set('pd-gt')}
 window.pdGuide=()=>{if(!o.hidden)return;if(location.hash&&!/^#\/?$/.test(location.hash))location.hash='#/';
  if(typeof MODE!=='undefined'&&MODE!=='col')setMode('col');closeTip();LS.set('pd-gt');o.hidden=false;document.documentElement.classList.add('gton');setTimeout(()=>go(0),60)};
 o.querySelector('.gtnx').onclick=()=>go(cur+1);o.querySelector('.gtbk').onclick=()=>go(Math.max(0,cur-1));
 o.querySelector('.gtsk').onclick=end;o.querySelector('.gtx').onclick=end;
 addEventListener('keydown',e=>{if(o.hidden)return;if(e.key==='Escape')end();else if(e.key==='ArrowRight'&&!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))go(cur+1);else if(e.key==='ArrowLeft'&&cur>0)go(cur-1)});
 // "Try it" step: tapping a paint moves on to the panel that shows what goes with it
 $('w').addEventListener('click',e=>{if(cur===0&&!o.hidden&&e.target.closest('.dot'))setTimeout(()=>{if(cur===0)go(1)},350)});
 const qb=document.createElement('button');qb.type='button';qb.className='btn tourb gtq';qb.id='gtBtn';qb.innerHTML='<span aria-hidden="true">?</span> Tour';qb.title='A quick guided tour of the wheel';qb.onclick=()=>pdGuide();
 $('tourBtn').after(qb);
 // first visit to the wheel: once, after any first-visit popup (theme picker, welcome) has closed
 let tries=0;const first=()=>{if(LS.get('pd-gt')||vw.hidden||!o.hidden)return;if(document.querySelector('dialog[open]')||!document.querySelector('#w .dot')){if(++tries<60)setTimeout(first,1500);return}pdGuide()};
 new MutationObserver(()=>{if(!vw.hidden)setTimeout(first,900)}).observe(vw,{attributes:true,attributeFilter:['hidden']});setTimeout(first,1500);

 // ---------- one-time tips ----------
 const tp=document.createElement('div');tp.className='gtip';tp.hidden=true;tp.setAttribute('role','note');
 tp.innerHTML='<b class="gtih"></b><p></p><div class="gtrow"><button class="btn sm gtoff" type="button">No more tips</button><span class="gtsp"></span><button class="btn sm pri gtok" type="button">Got it</button></div>';
 document.body.appendChild(tp);let tipAt=null,tipRaf=0;
 function closeTip(){tp.hidden=true;tipAt=null;cancelAnimationFrame(tipRaf);tipRaf=0}
 function tipPlace(){if(tp.hidden||!tipAt){tipRaf=0;return}const r=tipAt.getBoundingClientRect();if(!r.width&&!r.height){closeTip();return}
  const W=document.documentElement.clientWidth,cw=Math.min(340,W-24),ch=tp.offsetHeight;tp.style.width=cw+'px';
  const below=r.bottom+12+ch<=innerHeight||r.top-12-ch<0,ax=Math.min(cw-22,Math.max(22,r.left+r.width/2-Math.min(W-cw-12,Math.max(12,r.left+r.width/2-cw/2))));
  const left=Math.min(W-cw-12,Math.max(12,r.left+r.width/2-cw/2));tp.style.left=left+scrollX+'px';tp.style.top=(below?r.bottom+12:r.top-12-ch)+scrollY+'px';
  tp.classList.toggle('up',!below);tp.style.setProperty('--ax',ax+'px');tipRaf=requestAnimationFrame(tipPlace)}
 function tip(name,at,t,x){if(LS.get('pd-tips-off')||LS.get('pd-tip-'+name)||!o.hidden)return;const a=typeof at==='function'?at():at;if(!vis(a))return;
  LS.set('pd-tip-'+name);tipAt=a;tp.querySelector('.gtih').textContent=t;tp.querySelector('p').innerHTML=x;tp.hidden=false;tp.classList.remove('in');void tp.offsetWidth;tp.classList.add('in');
  if(!tipRaf)tipRaf=requestAnimationFrame(tipPlace)}
 tp.querySelector('.gtok').onclick=closeTip;tp.querySelector('.gtoff').onclick=()=>{LS.set('pd-tips-off');closeTip()};
 addEventListener('keydown',e=>{if(e.key==='Escape'&&!tp.hidden&&!document.querySelector('dialog[open]'))closeTip()});
 addEventListener('hashchange',closeTip);
 const later=f=>setTimeout(f,80);
 $('mNmm').addEventListener('click',()=>later(()=>tip('ramp',()=>vis($('nmmOpt'))?$('nmmOpt'):$('mNmm'),'Ramps',
  'Tap a paint on the wheel and it becomes the base of a shadow-to-highlight ramp. Pick the <b>Technique</b> (NMM, OSL, skin, gems, glazes, drybrushing) and 5 or 7 <b>Steps</b> here. In the panel, <b>↻</b> swaps a step for the next closest paint.')));
 $('mMix').addEventListener('click',()=>later(()=>tip('blend',$('mMix'),'Blends',
  'Tap two paints on the wheel. The blend fills in the steps between them and one past each end with real paints. In the panel, tap a slot, then a paint on the wheel to swap it. <b>📌</b> pins a step, and the rest fill in around your pins.')));
 $('hSch').addEventListener('click',()=>{const d=$('schDlg');const w=()=>d.open?setTimeout(w,300):later(()=>tip('scheme',$('hSch'),'Colour schemes',
  'The wheel now marks a hue band for each colour in the scheme and suggests a paint for each one. Tap another paint to rebuild the scheme around it.'));setTimeout(w,300)});
 $('trad').addEventListener('change',e=>{const v=e.target.value;if(v==='1')later(()=>tip('trad',e.target.closest('.wsty'),'Traditional wheel',
  'This is the screen-colour wheel, where red sits opposite cyan and yellow opposite blue. Pick Painter\'s to go back to the red, yellow and blue wheel, where red sits opposite green.'));
  if(v==='ok')later(()=>tip('okw',e.target.closest('.wsty'),'OKLab wheel',
  'Hues are spaced the way eyes see colour, so complements and triads land on balanced colours. Yellow sits opposite blue-violet and blue opposite orange. Pick Painter\'s to go back.'))});
 new MutationObserver(()=>{if($('w').classList.contains('zm'))tip('zoom',document.querySelector('#wzw .wzb'),'Zoomed in',
  'Drag to move around the wheel, '+(matchMedia('(pointer:coarse)').matches?'pinch':'use Ctrl + scroll')+' or the <b>+</b> and <b>−</b> buttons to zoom, and <b>⤢</b> shows the whole wheel again.')}).observe($('w'),{attributes:true,attributeFilter:['class']});
})();
/* Colour theory wheel (🎡 Theory wheel button, #twDlg). A classic 12-slice wheel (painter's red-yellow-blue, or the screen or OKLab
   wheel when picked in the Wheel menu) with shade / pure / tint rings, and a see-through dial on top that you spin: drag it, scroll, use the arrow
   keys or the ◀ ▶ buttons. The dial marks the colours of the chosen scheme and each mark lists the closest paints from your collection
   (all paints when signed out, or when 'All paints' is picked). Saved in localStorage pd-tw {a,s,v,all}. */
(()=>{const btn=document.getElementById('twBtn'),dlg=document.getElementById('twDlg');if(!btn||!dlg)return;
 const g=id=>document.getElementById(id),E=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const NM_R=['Red','Red-orange','Orange','Yellow-orange','Yellow','Yellow-green','Green','Blue-green','Blue','Blue-violet','Violet','Red-violet'],
  NM_T=['Red','Orange','Yellow','Chartreuse','Green','Spring green','Cyan','Azure','Blue','Violet','Magenta','Rose'],
  NM_O=['Red','Orange','Amber','Yellow','Green','Teal','Cyan','Sky blue','Blue','Violet','Purple','Magenta'],
  KIND_R=['Primary','Tertiary','Secondary','Tertiary'],nm=w=>(OKW?NM_O:TRAD?NM_T:NM_R)[Math.round(((w%360)+360)%360/30)%12],
  VAL={any:{n:'Any',r:62},dk:{n:'Shade',r:43,L:32,l:.28},md:{n:'Pure',r:62,L:55,l:.5},lt:{n:'Tint',r:81,L:78,l:.74}},
  RG=[['dk',34,52],['md',52,72],['lt',72,90]],SL=['comp','split','ana','triad','rect','square','mono'];
 let S={a:0,s:SCH,v:'any',all:false};try{const o=JSON.parse(localStorage.getItem('pd-tw'));if(o)S={...S,...o}}catch(e){}
 if(!HSC[S.s])S.s='comp';if(!VAL[S.v])S.v='any';
 const save=()=>{try{localStorage.setItem('pd-tw',JSON.stringify(S))}catch(e){}};
 const col=(w,l)=>wCol(w,l);
 const pt=(r,w)=>{const a=(w-90)*Math.PI/180;return[r*Math.cos(a),r*Math.sin(a)]},f=n=>n.toFixed(2);
 function cell(r0,r1,w){const[a,b]=pt(r0,w-15),[c,d]=pt(r1,w-15),[e,h]=pt(r1,w+15),[i,j]=pt(r0,w+15);
  return`M${f(a)} ${f(b)}L${f(c)} ${f(d)}A${r1} ${r1} 0 0 1 ${f(e)} ${f(h)}L${f(i)} ${f(j)}A${r0} ${r0} 0 0 0 ${f(a)} ${f(b)}Z`}
 // The fixed colour ring: 12 slices x 3 rings, plus names round the outside (primaries in bold on the painter's wheel).
 function ring(){let s='';for(let k=0;k<12;k++){const w=k*30;RG.forEach(([v,r0,r1])=>{s+=`<path class="twc" d="${cell(r0,r1,w)}" fill="${col(w,VAL[v].l)}" data-w="${w}" data-v="${v}"><title>${nm(w)}, ${VAL[v].n.toLowerCase()}</title></path>`});
  const sd=Math.sin(w*Math.PI/180),[x,y]=pt(Math.abs(sd)>.6?94:99,w),t=nm(w).split(/[- ]/),pri=!TRAD&&!OKW&&k%4===0;s+=`<text class="twn${pri?' twp':''}" text-anchor="${sd>.6?'start':sd<-.6?'end':'middle'}" x="${f(x)}" y="${f(y-(t.length-1)*3.2)}">${t.map((u,i)=>`<tspan x="${f(x)}" dy="${i?6.4:0}">${E(u)}${i<t.length-1&&/-/.test(nm(w))?'-':''}</tspan>`).join('')}</text>`}
  return s}
 let A=S.a,anim=0,drag=null,lastSlice=null;
 const offs=()=>HSC[S.s].offs;
 function dial(){const r=VAL[S.v].r,o=offs(),ps=o.map(x=>pt(r,x));let s='';
  if(o.length>1)s+=`<path class="twsh" d="M${ps.map(p=>f(p[0])+' '+f(p[1])).join('L')}${o.length>2?'Z':''}"/>`;
  
  o.forEach((x,i)=>{const[px,py]=ps[i],[tx,ty]=pt(r,x);s+=`<g transform="translate(${f(px)} ${f(py)})"><circle class="twm${x?'':' twm0'}" r="${x?9:10.5}"/><text class="twmn" transform="rotate(${f(-A)})" y="3.2">${i+1}</text></g>`});
  return s}
 function paint(){g('twDial').setAttribute('transform',`rotate(${f(A)})`);g('twPtr').setAttribute('transform',`rotate(${f(A)})`);g('twDial').innerHTML=dial();
  const w=snap(A);g('twHue').textContent=nm(w);svg.setAttribute('aria-valuetext',nm(w));g('twKind').textContent=OKW?'OKLab wheel':TRAD?'Screen wheel':KIND_R[(Math.round(w/30)%12+12)%4]+' colour'}
 const snap=a=>((Math.round(a/30)*30)%360+360)%360;
 // Paints for one mark: in that slice (±15°, widened to ±25° when nothing fits), on the wheel (not greys), types the wheel shows.
 function pool(all){return P.filter(p=>!p.mix&&p.g!=='B'&&onWheel(p)&&shown(p)&&(all||own(p)))}
 function near(ps,t,n){const V=VAL[S.v];let c=ps.filter(p=>hd(p.W,t)<=15);if(!c.length)c=ps.filter(p=>hd(p.W,t)<=25);
  const C=p=>Math.hypot(p.lab[1],p.lab[2]),sc=p=>V.L?Math.abs(p.lab[0]-V.L)+1.2*hd(p.W,t)-.15*C(p):1.5*hd(p.W,t)-.6*C(p);
  c.sort((x,y)=>sc(x)-sc(y));const o=[],seen=new Set();for(const p of c){const k=p.n+'|'+p.h;if(seen.has(k))continue;seen.add(k);o.push(p);if(o.length>=n)break}
  if(S.s==='mono')o.sort((x,y)=>x.lab[0]-y.lab[0]);return o}
 let SHOWN=[],MAIN=null;
 function lists(){const w=snap(A);if(w===lastSlice&&!lists.force)return;lists.force=false;lastSlice=w;
  const canMine=!!OWN&&pool(false).length>0,all=S.all||!canMine,ps=pool(all),sc=HSC[S.s],n=S.s==='mono'?8:4;
  g('twSrc').hidden=!OWN;[['twMine',!all],['twAll',all]].forEach(([i,v])=>{g(i).setAttribute('aria-pressed',v);g(i).classList.toggle('pri',v)});
  g('twNote').textContent=OWN?(canMine?'':'Add paints on My paints to see your own here. Showing all paints for now.'):'Showing all paints. Sign in and add your paints to see only the ones you own.';
  SHOWN=[];MAIN=null;const rows=sc.offs.map((o,i)=>{const t=((w+o)%360+360)%360,l=near(ps,t,n);let extra='';
   // The main mark's best paint (the middle value for monochrome, whose list runs dark to light) is selected by Show on wheel.
   if(i===0)MAIN=l[S.s==='mono'?l.length>>1:0]||null;
   if(!l.length&&!all){const z=near(pool(true),t,2);SHOWN.push(...z);extra=z.length?`<p class="s">None of your paints sit here. Closest from all paints:</p><div class="twl">${z.map(chip).join('')}</div>`:''}
   SHOWN.push(...l);
   return`<div class="twr"><div class="twrh"><b class="twb${o?'':' twb0'}">${i+1}</b><span class="twsw" style="background:${col(t,.5)}"></span><span><b>${E(nm(t))}</b> <em>${E((sc.roles||['Main','Complement'])[i])}</em></span></div>${l.length?`<div class="twl">${l.map(chip).join('')}</div>`:extra||'<p class="s">No paints here yet.</p>'}</div>`});
  g('twList').innerHTML=rows.join('');g('twGo').disabled=!SHOWN.length;
  g('twWhy').innerHTML=`<b>${E(sc.n)}.</b> ${E(sc.why)}${sc.tip?' '+E(sc.tip):''}`}
 const chip=p=>`<button type="button" class="chip twp" data-k="${E(p.k)}" title="${E(p.n+' · '+(GL[p.g]||''))}"><i style="background:${p.h}"></i>${own(p)?'<b class="own">★</b>':''}${E(p.n)} <em>${E(GL[p.g]||'')}</em></button>`;
 function setA(a,go){A=a;paint();lists();if(go){S.a=snap(A);save()}}
 // Settle on the nearest slice with a short ease (none when the person prefers less motion).
 function settle(to){cancelAnimationFrame(anim);const from=A,d=((to-from)%360+540)%360-180;if(matchMedia('(prefers-reduced-motion: reduce)').matches||Math.abs(d)<.5){setA(from+d,1);return}
  const t0=performance.now(),st=n=>{const k=Math.min(1,(n-t0)/180),e=1-Math.pow(1-k,3);A=from+d*e;paint();lists();if(k<1)anim=requestAnimationFrame(st);else setA(from+d,1)};anim=requestAnimationFrame(st)}
 const step=k=>settle(Math.round(A/30)*30+k*30);
 const svg=g('twSvg'),ang=e=>{const r=svg.getBoundingClientRect();return Math.atan2(e.clientY-(r.top+r.height/2),e.clientX-(r.left+r.width/2))*180/Math.PI};
 svg.addEventListener('pointerdown',e=>{cancelAnimationFrame(anim);drag={a0:ang(e),A0:A,moved:false,t:e.target,id:e.pointerId};svg.setPointerCapture(e.pointerId)});
 svg.addEventListener('pointermove',e=>{if(!drag)return;const d=((ang(e)-drag.a0)%360+540)%360-180;if(Math.abs(d)>3)drag.moved=true;if(drag.moved){A=drag.A0+d;paint();lists()}});
 const up=e=>{if(!drag)return;const t=drag.t,m=drag.moved;drag=null;
  if(!m&&t&&t.dataset&&t.dataset.w!==undefined){if(S.v!==t.dataset.v&&S.v!=='any'||S.v==='any'&&t.dataset.v!=='md'){S.v=t.dataset.v;valUI();lists.force=true}settle(+t.dataset.w);return}
  settle(Math.round(A/30)*30)};
 svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
 svg.addEventListener('wheel',e=>{e.preventDefault();step(e.deltaY>0||e.deltaX>0?1:-1)},{passive:false});
 svg.addEventListener('keydown',e=>{const k={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(k){e.preventDefault();step(k)}});
 g('twL').onclick=()=>step(-1);g('twR').onclick=()=>step(1);
 function schUI(){g('twSch').innerHTML=SL.map(k=>`<button type="button" class="btn twsb${k===S.s?' pri':''}" data-s="${k}" aria-pressed="${k===S.s}">${hIcon(HSC[k].offs)}${E(HSC[k].n)}</button>`).join('')}
 function valUI(){g('twVal').querySelectorAll('button').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.v===S.v);b.classList.toggle('pri',b.dataset.v===S.v)})}
 g('twSch').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;S.s=b.dataset.s;save();schUI();lists.force=true;paint();lists()};
 g('twVal').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;S.v=b.dataset.v;save();valUI();lists.force=true;paint();lists()};
 g('twMine').onclick=()=>{S.all=false;save();lists.force=true;lists()};g('twAll').onclick=()=>{S.all=true;save();lists.force=true;lists()};
 g('twList').onclick=e=>{const b=e.target.closest('[data-k]');if(!b)return;const p=P.find(q=>q.k===b.dataset.k);if(!p)return;
  if(window.pdPaintLook)pdPaintLook(p,{onWheel:()=>dlg.close()});else{dlg.close();if(!p.on){p.on=true;sync()}showP(p)}};
 g('twGo').onclick=()=>{const ps=[...new Set(SHOWN)];if(!ps.length)return;dlg.close();
  const go=()=>pdShowSet(ps,{name:HSC[S.s].n,from:'Theory wheel'},{sel:MAIN||ps[0],sch:S.s});
  if(document.getElementById('v-wheel').hidden){location.hash='#/';setTimeout(go,60)}else go()};
 btn.onclick=()=>{g('twRing').innerHTML=ring();g('twType').textContent=OKW?'OKLab (perceptual) wheel: hues spaced the way eyes see them, so scheme points land on balanced colours: yellow opposite blue-violet.':TRAD?'Traditional (screen colour) wheel: red opposite cyan.':'Painter\'s wheel: red, yellow and blue primaries, red opposite green.';
  // Start on the selected paint's slice when one is picked on the wheel.
  if(typeof sel!=='undefined'&&sel&&sel.W!=null)A=S.a=snap(sel.W);else A=S.a;
  schUI();valUI();lists.force=true;paint();lists();dlg.showModal();svg.focus({preventScroll:true})};
 // pdTheoryWheel(scheme, angle): optional scheme key (HSC) and wheel angle to turn to, used by the Inspiration circles.
 window.pdTheoryWheel=(s,a)=>{if(s&&HSC[s]){S.s=s;save()}btn.onclick();if(a!=null)setA(snap(a),true)}})();
/* Pick from the wheel (#wpkDlg): a small copy of the colour wheel for choosing paints by colour instead of by name, used by the palette,
recipe and tutorial forms. Shows My paints or one brand (optionally one range), laid out like the main wheel (hue round, rim lighter) with
its own positions so the main wheel isn't touched. Tap dots to pick (tap again to unpick); the pop-up stays open and Add hands the picks back.
window.pdWheelPick({title, have: keys already in, max, add: keys => {}}). Paint types follow the wheel's Paint types setting. */
(()=>{const dlg=document.getElementById('wpkDlg');if(!dlg)return;const g=id=>document.getElementById(id),svg=g('wpkW'),src=g('wpkSrc'),rng=g('wpkRng'),
 esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 let O=null,picks=[],D=[],R0=26,have=new Set();
 const mineOK=()=>!!OWN&&OWN.size>0;
 // The paints in the chosen set: My paints, or a brand (one range of it when picked).
 const list=()=>{const v=src.value;let ps;if(v==='mine')ps=P.filter(p=>!p.mix&&OWN&&OWN.has(p.k));
  else{const t=TREE[+v],x=rng.value&&t[1].find(x=>x.id===rng.value);ps=(x?[x]:t[1]).flatMap(x=>x.ps.map(i=>P[i]))}
  return ps.filter(p=>p.g!=='B'&&shown(p))};
 // Same placement as layout() (angle = wheel hue, radius from lightness rank + lightness, grid push-apart capped at LCAP), on copies.
 function place(ch){const N=ch.length,MD=N>140?Math.max(14,Math.min(44,.85*Math.sqrt(601e3/(.866*N)))):54,IT=N>800?160:300;
  const rk=wRank(ch);
  const d=ch.map(p=>{const a=p.W*Math.PI/180-Math.PI/2,r=wRad(p,rk.get(p)),x=CX+r*Math.cos(a),y=CY+r*Math.sin(a);return{p,a0:a,ox:x,oy:y,x,y}});
  const G=Math.ceil(1000/MD)+3,cell=new Map(),ck=(x,y)=>(Math.floor(x/MD)+1)*G+Math.floor(y/MD)+1;
  for(let it=0;it<IT;it++){cell.clear();d.forEach((q,i)=>{const k=ck(q.x,q.y),c=cell.get(k);if(c)c.push(i);else cell.set(k,[i])});
   for(let i=0;i<d.length;i++){const a=d[i],k0=ck(a.x,a.y);for(let gx=-G;gx<=G;gx+=G)for(let gy=-1;gy<=1;gy++){const c=cell.get(k0+gx+gy);if(c)for(const j of c){if(j<=i)continue;const b=d[j];let dx=b.x-a.x,dy=b.y-a.y,dd=Math.hypot(dx,dy)||.01;if(dd<MD){const k=(MD-dd)/2/dd;a.x-=dx*k;a.y-=dy*k;b.x+=dx*k;b.y+=dy*k}}}
    a.x+=(a.ox-a.x)*.008;a.y+=(a.oy-a.y)*.008;
    const dx=a.x-CX,dy=a.y-CY,r=Math.min(455,Math.max(125,Math.hypot(dx,dy))),an=Math.atan2(dy,dx),da=Math.atan2(Math.sin(an-a.a0),Math.cos(an-a.a0)),aa=Math.abs(da)>LCAP?a.a0+Math.sign(da)*LCAP:an;
    a.x=CX+r*Math.cos(aa);a.y=CY+r*Math.sin(aa)}}
  R0=MD>=54?26:Math.round(MD*4.6)/10;return d}
 function draw(){const L=list(),ch=L.filter(onWheel),ne=L.filter(p=>!onWheel(p)).sort((a,b)=>a.L-b.L);D=place(ch);let s='';
  for(let h=0;h<360;h+=10){const a0=(h-5)*Math.PI/180-Math.PI/2,a1=(h+5)*Math.PI/180-Math.PI/2,R=480,r=110;
   s+=wSec(CX,CY,a0,a1,r,R,h)}
  s+=`<text x="${CX}" y="${CY-8}" text-anchor="middle" fill="currentColor" opacity=".5" font-size="17">${CHW?'greyer ←':'darker ←'}</text><text x="${CX}" y="${CY+16}" text-anchor="middle" fill="currentColor" opacity=".5" font-size="17">${CHW?'→ more vivid (rim)':'→ lighter (rim)'}</text>`;
  const pk=new Set(picks);
  D.forEach(q=>{const p=q.p,on=pk.has(p.k),hv=have.has(p.k);
   s+=`<g class="wpkd${on?' on':''}${hv?' hv':''}" data-i="${p.i}"${hv?' opacity=".45"':''}>${on?`<path d="${markD(p,q.x,q.y,R0+5)}" fill="none" stroke="#1b1b1b" stroke-width="4"/>`:''}<path d="${markD(p,q.x,q.y,R0)}" fill="${p.h}" ${on?'stroke="#fff" stroke-width="5"':markSt(p)+' stroke-width="2"'}/>${on||hv?`<text x="${q.x}" y="${q.y+R0*.36}" text-anchor="middle" font-size="${R0}" font-weight="700" fill="${p.lum>.55?'#111':'#fff'}">✓</text>`:''}<title>${esc(p.n)} (${esc(p.c)})${markTitle(p)}${hv?' · already added':''}</title></g>`});
  if(!D.length)s+=`<text x="${CX}" y="${CY+60}" text-anchor="middle" fill="currentColor" opacity=".6" font-size="20">No coloured paints here</text>`;
  svg.innerHTML=s;
  g('wpkNeu').innerHTML=ne.length?`<span class="s">Greys, whites &amp; blacks</span>`+ne.map(p=>`<button type="button" class="wpkn${pk.has(p.k)?' on':''}" data-i="${p.i}" title="${esc(p.n)} (${esc(p.c)})${have.has(p.k)?' · already added':''}"${have.has(p.k)?' disabled':''} style="background:${p.h}" aria-pressed="${pk.has(p.k)}" aria-label="${esc(p.n)}"></button>`).join(''):'';
  g('wpkNeu').querySelectorAll('.wpkn').forEach(b=>b.onclick=()=>tog(P[+b.dataset.i]));
  g('wpkCnt').textContent=`${L.length.toLocaleString()} paint${L.length===1?'':'s'}`;strip()}
 function strip(){const left=O.max-picks.length;
  g('wpkSel').innerHTML=picks.length?picks.map(k=>{const p=P.find(z=>z.k===k);return p?`<span class="chip" data-k="${esc(k)}"><i style="background:${p.h}"></i>${esc(p.n)} <span style="color:var(--mut)">${esc(p.c)}</span> <span class="x" title="Remove" role="button" aria-label="Remove ${esc(p.n)}">×</span></span>`:''}).join(''):'<span class="s">Nothing picked yet. Tap paints on the wheel.</span>';
  g('wpkSel').querySelectorAll('.x').forEach(x=>x.onclick=()=>{const k=x.closest('[data-k]').dataset.k;picks=picks.filter(z=>z!==k);draw()});
  const ok=g('wpkOk');ok.disabled=!picks.length;ok.textContent=picks.length?`Add ${picks.length} paint${picks.length>1?'s':''}`:'Add';
  g('wpkMsg').textContent=left<=0?`That's the most you can add here (${O.max}).`:''}
 function tog(p){if(have.has(p.k))return;const i=picks.indexOf(p.k);if(i>=0)picks.splice(i,1);else{if(picks.length>=O.max){g('wpkMsg').textContent=`That's the most you can add here (${O.max}).`;return}picks.push(p.k)}draw()}
 // Taps snap to the nearest dot within reach, so small dots on a phone are easy to hit.
 svg.onclick=e=>{const m=svg.getScreenCTM();if(!m||!D.length)return;const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());let best=null,bd=1e9;
  D.forEach(q=>{const d=Math.hypot(q.x-pt.x,q.y-pt.y);if(d<bd){bd=d;best=q}});if(best&&bd<=Math.max(R0*1.5,22))tog(best.p)};
 const save=()=>{try{localStorage.setItem('pd-wpk',JSON.stringify({s:src.value,r:rng.value}))}catch(e){}};
 const rngUI=keep=>{const v=src.value;if(v==='mine'){rng.hidden=true;rng.value='';return}rng.hidden=false;const t=TREE[+v];
  rng.innerHTML='<option value="">All ranges</option>'+t[1].map(x=>`<option value="${esc(x.id)}">${esc(x.l)}</option>`).join('');rng.value=keep&&t[1].some(x=>x.id===keep)?keep:''};
 src.onchange=()=>{rngUI();save();draw()};rng.onchange=()=>{save();draw()};
 g('wpkNo').onclick=()=>dlg.close();
 g('wpkOk').onclick=()=>{const k=picks.slice();dlg.close();if(k.length&&O.add)O.add(k)};
 window.pdWheelPick=o=>{O=Object.assign({title:'Pick paints from the wheel',max:8,have:[]},o);have=new Set(O.have);picks=[];
  O.max=Math.max(0,O.max);
  g('wpkT').textContent=O.title;
  src.innerHTML=(mineOK()?`<option value="mine">My paints (${OWN.size.toLocaleString()})</option>`:'')+TREE.map((t,i)=>`<option value="${i}">${esc(t[0])}</option>`).join('');
  let st={};try{st=JSON.parse(localStorage.getItem('pd-wpk')||'{}')||{}}catch(e){}
  src.value=st.s&&[...src.options].some(x=>x.value===st.s)?st.s:mineOK()?'mine':'1';rngUI(st.r);
  draw();dlg.showModal()}})();
