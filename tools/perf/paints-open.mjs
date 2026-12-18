// Opens Paints twice in the same browser (the second time after a reload, so only what the device kept is reused) and
// prints how long the page stays busy each time. node paints-open.mjs [cpu slowdown, default 4] [painter name]
import {chromium} from 'playwright';import fs from 'node:fs';
const B=process.env.BASE||'http://localhost:8787',rate=+process.argv[2]||4,user=process.argv[3]||'Big Collector';
const b=await chromium.launch({args:['--no-sandbox'],...(process.env.CHROME?{executablePath:process.env.CHROME}:{})});
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{try{localStorage.setItem('pd-seen','1');localStorage.setItem('pd-look','ink');localStorage.setItem('pd-tour','1')}catch(e){}
 window.__lt=[];new PerformanceObserver(l=>{for(const e of l.getEntries())__lt.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:true})});
const pg=await ctx.newPage();const c=await ctx.newCDPSession(pg);
await pg.goto(B+'/api/auth/dev?name='+encodeURIComponent(user)+'&return=/');
const out=[];
for(let v=0;v<2;v++){
 if(v){await pg.evaluate(()=>location.hash='#/');await pg.reload()}
 await pg.waitForLoadState('load');await pg.waitForTimeout(4000);
 await c.send('Emulation.setCPUThrottlingRate',{rate});
 const t0=await pg.evaluate(()=>{location.hash='#/paints';return performance.now()});
 await pg.waitForFunction(t0=>{const lt=__lt.filter(x=>x[0]+x[1]>=t0);const e=lt.length?Math.max(...lt.map(x=>x[0]+x[1])):t0;return performance.now()-e>1500},t0,{timeout:180000,polling:200});
 out.push(await pg.evaluate(t0=>{const lt=__lt.filter(x=>x[0]+x[1]>=t0);return{busy:Math.round(lt.length?Math.max(...lt.map(x=>x[0]+x[1]))-t0:0),longMax:Math.round(Math.max(0,...lt.map(x=>x[1]))),longSum:Math.round(lt.reduce((a,x)=>a+x[1],0)),n:lt.length,can:document.getElementById('can').innerHTML.length}},t0));
 await c.send('Emulation.setCPUThrottlingRate',{rate:1});
}
console.log(JSON.stringify(out));await b.close();
