// Classic themes on iPad app: the guide/paint pages' top bar sat under the status bar (Anders, 2027-01-01).
// Forces safe-area-inset-top to 24px and checks the Worker pages put nav.top where the app does, per theme.
// Runs against npm run dev. NODE_PATH=/opt/node-tools/node_modules node tools/classic-safe-area-check.mjs before|after
import {chromium} from 'playwright';
const B='http://localhost:8787', tag=process.argv[2];
const b=await chromium.launch();const rows=[];
for(const look of ['classic','classicd','ink','void']) for(const [w,h] of [[820,1180],[1180,820]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true});
 await ctx.addInitScript(l=>{for(const [k,v] of [['pd-seen','1'],['pd-gt','1'],['pd-tips-off','1'],['pd-start','later'],['pd-look',l]])localStorage.setItem(k,v)},look);
 await ctx.route(u=>u.origin===B&&!/\.(js|svg|png|woff2|json|ico)$/.test(u.pathname)&&!u.pathname.startsWith('/api'),async r=>{const res=await r.fetch();let t=await res.text();t=t.replace(/env\(safe-area-inset-top(,\s*0px)?\)/g,'24px');r.fulfill({response:res,body:t})});
 const pg=await ctx.newPage();const top={};
 for(const p of ['/','/guides','/guides/miniature-paint-brushes']){await pg.goto(B+p);await pg.waitForTimeout(1200);
  top[p]=await pg.evaluate(()=>Math.round(document.querySelector('nav.top').getBoundingClientRect().top));
  if(w===1180&&p.includes('brushes'))await pg.screenshot({path:`/tmp/ipad/${tag}-${look}.png`,clip:{x:0,y:0,width:w,height:560}});
  if(p.includes('brushes'))top.label=await pg.evaluate(()=>{const t=document.querySelector('svg.pic text');return t?getComputedStyle(t).fill:null});}
 const ok=top['/guides']>=24&&top['/guides']===top['/'];
 console.log(`${ok?'ok  ':'FAIL'} ${look} ${w}x${h} nav top: app ${top['/']}, guides ${top['/guides']}, brush guide ${top['/guides/miniature-paint-brushes']} (status bar 24) label ${top.label}`);
 await ctx.close();}
await b.close();
