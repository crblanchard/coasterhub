// Opens every page on a phone as Carter and reports any that throw or show their
// "Couldn't load the data" box. Written after a removed `var` broke /credits for
// everyone (2026-12-23): check-inline-js.mjs only parses, so it could not see it.
//   node tools/dev-server.mjs --fresh --no-skin --port 8131 --db /tmp/pages.db --as carter   (leave it running)
//   node tools/check-pages.mjs            about 40 s; exits 1 if a page is broken
// "L is not defined" on the map is Leaflet's CDN being blocked here, so it is ignored.
import { createRequire } from "module"; import {readdirSync} from "fs"; const { chromium } = createRequire(import.meta.url)("playwright");
const b=await chromium.launch(), B="http://localhost:8131";
const skip=/^(profile|credits|coaster|park|location|manufacturer|404)\.html$/;
const j=await (await fetch(B+"/api/coasters")).json(), c=j.coasters.find(x=>x.name==="Joker"&&/Discovery/.test(x.park));
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const U=["/","/user/carter","/user/carter/credits","/user/carter/credits?view=list","/user/carter/credits?view=parks","/user/carter/credits?view=day","/user/carter/map","/user/carter/rankings","/user/cole/credits","/user/cole/rankings","/manufacturer/intamin","/location/california","/location/us","/location/germany",
 "/coaster/"+slug(c.name)+"-"+c.id,"/nope",...readdirSync(".").filter(f=>/\.html$/.test(f)&&!skip.test(f)&&f!=="index.html").map(f=>"/"+f.replace(".html",""))];
const links=await (async()=>{const p=await b.newPage(); await p.goto(B+"/user/carter/credits?view=list"); await p.waitForTimeout(2000); const l=await p.evaluate(()=>["/coaster","/park/"].map(k=>[...document.querySelectorAll("a")].map(a=>a.getAttribute("href")||"").find(h=>h.startsWith(k))).filter(Boolean)); await p.close(); return l;})(); U.push(...links);
let i=0,bad=0; await Promise.all([1,2,3,4].map(async()=>{const x=await b.newContext({viewport:{width:390,height:844}}); while(i<U.length){const u=U[i++],p=await x.newPage(),e=[]; p.on("pageerror",m=>/^L is not defined/.test(m.message)||e.push(m.message)); p.on("console",m=>{if(m.type()==="error"&&/Error:/.test(m.text()))e.push(m.text().slice(0,160))});
 try{await p.goto(B+u,{waitUntil:"domcontentloaded",timeout:9000}); await p.waitForTimeout(2200); const er=await p.evaluate(()=>{const n=document.getElementById("err");return !!n&&getComputedStyle(n).display!=="none"&&n.offsetHeight>0}); if(er||e.length){bad++;console.log(u,er?"ERRBOX":"",e.slice(0,2).join(" | "))}}catch(q){bad++;console.log(u,"NAV",q.message.slice(0,80))} await p.close();}}));
console.log(U.length,"pages,",bad,"flagged"); await b.close(); process.exit(bad?1:0);
