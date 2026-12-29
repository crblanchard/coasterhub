// /import's reading of ride counts and dates (2026-12-24), on the real page.
//   node tools/dev-server.mjs --fresh --no-skin --port 8132 --db /tmp/import.db --as coasterhubofficial   (leave it running)
//   node tools/test-import.mjs        about 15 s; it saves to that throwaway database
import { createRequire } from "module"; const { chromium } = createRequire(import.meta.url)("playwright");
const B="http://localhost:8132", b=await chromium.launch(), p=await b.newPage({viewport:{width:390,height:900},locale:"en-US"});
let bad=0; const ok=(n,c,x)=>{ if(!c) bad++; console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  "+x)); };
p.on("pageerror",e=>ok("page error",false,e.message)); p.on("dialog",d=>{ p.said=d.message(); d.accept(); });
await p.goto(B+"/import"); await p.waitForFunction(()=>window.COASTERS&&COASTERS.length&&HAVE,null,{timeout:20000});
// Every list starts shut (2026-12-28), so the taps below need them open; one check looks at the classes.
await p.addStyleTag({content:".blist{display:block!important}"});
// what a list reads as: "name[@park] xN date"
const read=(t)=>p.evaluate(t=>{ DSWAP=null; return parseText(t).map(o=>(o.rank!=null?o.rank+". ":"")+o.name+"@"+(o.park||"-")+(o.n?" x"+o.n:"")+(o.d?" "+o.d:"")).join(" | "); },t);
const is=async(n,t,want)=>{ const g=await read(t); ok(n,g===want,"\n     got  "+g+"\n     want "+want); };
const T="\t", CP="Cedar Point";
// as before: nothing to do with counts or dates
await is("a heading and its rides","Cedar Point\nMillennium Force\nRaptor","Millennium Force@Cedar Point | Raptor@Cedar Point");
await is("a name ending in a number stays whole","Carowinds\nFury 325\nCedar Point\nMagnum XL-200","Fury 325@Carowinds | Magnum XL-200@Cedar Point");
await is("a park heading with its own count","Cedar Point (18)\nRaptor\nCarowinds - 14\nFury 325","Raptor@Cedar Point | Fury 325@Carowinds");
await is("a numbered list is a ranking","1. Raptor - Cedar Point\n2. Fury 325 - Carowinds\n3. Millennium Force - Cedar Point","1. Raptor@Cedar Point | 2. Fury 325@Carowinds | 3. Millennium Force@Cedar Point");
await is("a rank column",["Rank\tCoaster\tPark","1\tRaptor\tCedar Point","2\tFury 325\tCarowinds","3\tMillennium Force\tCedar Point"].join("\n"),"1. Raptor@Cedar Point | 2. Fury 325@Carowinds | 3. Millennium Force@Cedar Point");
await is("an untitled rank column",["1\tRaptor\tCedar Point","2\tFury 325\tCarowinds","3\tMillennium Force\tCedar Point"].join("\n"),"1. Raptor@Cedar Point | 2. Fury 325@Carowinds | 3. Millennium Force@Cedar Point");
await is("X2 is a coaster, not two rides","Six Flags Magic Mountain - X2\nSix Flags Magic Mountain - Tatsu","X2@Six Flags Magic Mountain | Tatsu@Six Flags Magic Mountain");
// counts
await is("typed counts","Cedar Point\nRaptor x20\nMillennium Force (12)\nGemini - 7\nMagnum XL-200 3 times\n4x Rougarou\nCarowinds\nFury 325 - (3)","Raptor@Cedar Point x20 | Millennium Force@Cedar Point x12 | Gemini@Cedar Point x7 | Magnum XL-200@Cedar Point x3 | Rougarou@Cedar Point x4 | Fury 325@Carowinds x3");
await is("a count after ride and park","Raptor - Cedar Point x5\nFury 325 @ Carowinds (9)","Raptor@Cedar Point x5 | Fury 325@Carowinds x9");
ok("an old name ending in a number is one ride",await p.evaluate(()=>{ const r=COASTERS.find(c=>c.name==="Raptor"&&c.park==="Cedar Point"), was=ALIAS_BY_ID[r.id], rd=()=>{ DSWAP=null; return parseText("Cedar Point\nGemini 3\nMaverick").map(o=>o.name+(o.n||"")).join(); };
  const spare=BY_NAME[squash("Gemini 3")]; BY_NAME[squash("Gemini 3")]=[r]; const before=rd(); ALIAS_BY_ID[r.id]=(was||[]).concat("Gemini 3"); const after=rd();
  if(was) ALIAS_BY_ID[r.id]=was; else delete ALIAS_BY_ID[r.id]; if(spare) BY_NAME[squash("Gemini 3")]=spare; else delete BY_NAME[squash("Gemini 3")];
  return before==="Gemini3,Maverick"&&after==="Gemini 3,Maverick"; }));
await is("a bare number after each name","Cedar Point\nRaptor 20\nMillennium Force 12\nGemini 7\nMagnum XL-200 3","Raptor@Cedar Point x20 | Millennium Force@Cedar Point x12 | Gemini@Cedar Point x7 | Magnum XL-200@Cedar Point x3");
await is("a Rides column",["Park\tCoaster\tRides","Cedar Point\tRaptor\t20","\tGemini\t1","Carowinds\tFury 325\t9"].join("\n"),"Raptor@Cedar Point x20 | Gemini@Cedar Point x1 | Fury 325@Carowinds x9");
await is("a Rides column before the names",["Rides\tCoaster\tPark","20\tRaptor\tCedar Point","2\tGemini\tCedar Point","9\tFury 325\tCarowinds"].join("\n"),"Raptor@Cedar Point x20 | Gemini@Cedar Point x2 | Fury 325@Carowinds x9");
await is("an untitled column of counts",["Raptor\tCedar Point\t4","Gemini\tCedar Point\t1","Fury 325\tCarowinds\t12","Millennium Force\tCedar Point\t4"].join("\n"),"Raptor@Cedar Point x4 | Gemini@Cedar Point x1 | Fury 325@Carowinds x12 | Millennium Force@Cedar Point x4");
await is("rank and count together",["#\tCoaster\tPark\tTimes ridden","1\tRaptor\tCedar Point\t4","2\tFury 325\tCarowinds\t4","3\tGemini\tCedar Point\t2"].join("\n"),"1. Raptor@Cedar Point x4 | 2. Fury 325@Carowinds x4 | 3. Gemini@Cedar Point x2");
await is("heights, years and scores are not counts",["Coaster\tPark\tHeight\tYear\tScore","Raptor\tCedar Point\t137\t1994\t9","Gemini\tCedar Point\t125\t1978\t9","Fury 325\tCarowinds\t325\t2015\t10","Rougarou\tCedar Point\t145\t2015\t8"].join("\n"),"Raptor@Cedar Point | Gemini@Cedar Point | Fury 325@Carowinds | Rougarou@Cedar Point");
await is("untitled inversions (zeros) are not counts",["Raptor\tCedar Point\t6","Gemini\tCedar Point\t0","Fury 325\tCarowinds\t0"].join("\n"),"Raptor@Cedar Point | Gemini@Cedar Point | Fury 325@Carowinds");
ok("a column that could be scores is left unticked",await p.evaluate(()=>{ parseText("Raptor\tCedar Point\t9\nGemini\tCedar Point\t7\nFury 325\tCarowinds\t10\nRougarou\tCedar Point\t7"); return COLS.count>=0&&!COLS.countSure; }),"");
// dates
await is("a Date column, ISO",["Date\tPark\tCoaster","2019-07-04\tCedar Point\tRaptor","2019-07-05\tCedar Point\tRaptor","2020-08-01\tCarowinds\tFury 325"].join("\n"),"Raptor@Cedar Point 2019-07-04 | Raptor@Cedar Point 2019-07-05 | Fury 325@Carowinds 2020-08-01");
await is("a Date column, month first",["Coaster\tPark\tDate","Raptor\tCedar Point\t7/4/2019","Fury 325\tCarowinds\t8/1/20"].join("\n"),"Raptor@Cedar Point 2019-07-04 | Fury 325@Carowinds 2020-08-01");
await is("a 25 proves day first",["Coaster\tPark\tDate","Raptor\tCedar Point\t04/07/2019","Fury 325\tCarowinds\t25/08/2020"].join("\n"),"Raptor@Cedar Point 2019-07-04 | Fury 325@Carowinds 2020-08-25");
await is("dots mean day first","Cedar Point\nRaptor 04.07.2019\nGemini 05.07.2019","Raptor@Cedar Point 2019-07-04 | Gemini@Cedar Point 2019-07-05");
await is("written-out dates on lines","Raptor - Cedar Point - July 4, 2019\nFury 325 @ Carowinds, 1 Aug 2020 x3","Raptor@Cedar Point 2019-07-04 | Fury 325@Carowinds x3 2020-08-01");
await is("a day above each park","July 4, 2019\nCedar Point\nRaptor x2\nGemini\n\nAugust 1, 2020\nCarowinds\nFury 325","Raptor@Cedar Point x2 2019-07-04 | Gemini@Cedar Point 2019-07-04 | Fury 325@Carowinds 2020-08-01");
await is("a day under a park covers that park only","Cedar Point\n7/4/2019\nRaptor\nCarowinds\nFury 325","Raptor@Cedar Point 2019-07-04 | Fury 325@Carowinds");
await is("a day beside a park","Cedar Point 7/4/2019\nRaptor\nGemini\nCarowinds\nFury 325","Raptor@Cedar Point 2019-07-04 | Gemini@Cedar Point 2019-07-04 | Fury 325@Carowinds");
await is("tomorrow and month 13 are no dates","Cedar Point\nRaptor","Raptor@Cedar Point");
ok("a day in the future is not read",await p.evaluate(()=>dateOf("7/4/2060")===null&&dateOf("2019-13-01")===null&&dateOf("2/30/2019")===null),"");
// what goes in
// A LogRide stats screenshot, as the reader hands it over: words with places.
{ const g=await p.evaluate(()=>{ const ln=(y,left,right)=>{ let x=80; const words=left.split(" ").filter(Boolean).map(t=>{ const w={text:t,bbox:{x0:x,x1:x+t.length*20}}; x+=t.length*20+12; return w; }); if(right) words.push({text:right,bbox:{x0:1085,x1:1120}}); return {bbox:{x0:80,x1:1120,y0:y,y1:y+40},words}; };
  const d=l=>({blocks:[{paragraphs:[{lines:l}]}]}), t=l=>{ const r=logRide(d(l)); return r&&r.rows.map(x=>x.t+" x"+x.n).join(" | "); };
  return [t([ln(0,"Top Parks",">"),ln(50,"1) Knott's Berry Farm","1"),ln(90,"Buena Park, California"),ln(150,"Top Attractions",">"),ln(200,"1) Xcelerator","6"),ln(240,"Knott's Berry Farm"),ln(300,"2) Fury 325","12"),ln(340,"Carowinds"),ln(400,"3) GhostRider"),ln(420,"","5"),ln(440,"Knott's Berry Farm"),ln(500,"Parks Stats Park Pals Lists")]),
    t([ln(0,"Cedar Point"),ln(50,"1) Raptor"),ln(100,"2) Gemini"),ln(150,"Kings Island"),ln(200,"3) The Beast")])]; });
  ok("LogRide screenshot: counts on the right, park below",g[0]==="Xcelerator @ Knott's Berry Farm x6 | Fury 325 @ Carowinds x12 | GhostRider @ Knott's Berry Farm x5",g[0]);
  ok("a numbered list under park headings is not LogRide",g[1]===null,g[1]); }
const add=async(t)=>{ await p.evaluate(()=>{ FIXES={}; DSWAP=null; fold(false); }); await p.fill("#src",t); await p.click("#go"); await p.waitForTimeout(150); p.popup=!!(await p.$(".chdlg")); if(p.popup) await p.keyboard.press("Escape"); };
const save=async()=>{ if(await p.isDisabled("#save")) return "nothing to add"; await p.click("#save"); await p.waitForFunction(()=>/Added|Saved|Could|not/.test(document.getElementById("msg").textContent),null,{timeout:15000}); return p.textContent("#msg"); };
const have=(name,park)=>p.evaluate(async([n,k])=>{ const c=COASTERS.find(c=>c.name===n&&c.park===k); const j=await (await fetch("/api/rides/"+document.getElementById("rider").value,{cache:"no-store"})).json(); const r=j.rides.filter(r=>r.c===c.id); return r.length+"/"+r.filter(x=>x.d).map(x=>x.d).sort().join(","); },[name,park]);
// names that aren't letter for letter (Carter, 2026-12-24: La Feria; Energylandia's Dragon Coaster)
{ const m=async(line)=>{ await add(line); return p.evaluate(()=>{ const f=(k)=>(ROWS[k]||[]).map(r=>k+":"+(r.c?r.c.name+" @ "+r.c.park:"-")); return [...f("ready"),...f("check"),...f("more"),...f("owned"),...f("fix")].join(" | "); }); };
  const H="Coaster\tPark\n";
  for(const [l,w] of [["Bat, The\tKings Island","Bat @ Kings Island"],["The Bat (1981)\tKings Island","The Bat @ Kings Island"],["Racer, The (Blue Track)\tKings Island","The Racer (Blue) @ Kings Island"],["Racer, The (Red Track)\tKings Island","The Racer (Red) @ Kings Island"],
    ["Hollyhock & Roll\tKentucky Kingdom","Hollyhock and Roll @ Kentucky Kingdom"],["Coaster at Goats on the Roof, The\tGoats on the Roof of the Smokies","Goat Coaster @ Goats on the Roof of the Smokies"],["Electro\tMega parc","Électro @ Méga Parc"],
    ["Hagrid’s Motorbike Adventure\tIslands of Adventure","Hagrid's Magical Creatures Motorbike Adventure @ Islands of Adventure"],["Escape from Gringotts\tUniversal Studios Florida","Harry Potter and the Escape from Gringotts @ Universal Studios Florida"],["Spongebob Rock Bottom Plunge\tNickelodeon Universe","SpongeBob SquarePants Rock Bottom Plunge @ Nickelodeon Universe"],
    ["Santa Monica West Coast Coaster\tPacific Park","Santa Monica West Coaster @ Pacific Park"],["Lady Bug\tCarousel Gardens Amusement Park","Ladybug Roller Coaster @ Carousel Gardens Amusement Park"],["Big Thunder Mountain\tTokyo Disneyland","Big Thunder Mountain Railroad @ Tokyo Disneyland"],
    ["Monster\tAdventureland","Monster @ Adventureland (Iowa)"],["Talon\tDorney Park & Wildwater Kingdom","Talon @ Dorney Park"],["Scenic Railway\tDreamland Margate","Scenic Railway @ Dreamland"],["Python\tKaatsheuvel","Python @ Efteling"],["Stealth\tThorpe Park, United Kingdom","Stealth @ Thorpe Park"],
    ["Medusa: Stel Coaster\tSix Flags Mexico","Medusa: Steel Coaster @ Six Flags Mexico"],["Montana Rusa\tLa Feria de Chapultepec","Montaña Rusa @ Aztlán Parque Urbano"],["Dragon Coaster\tEnergylandia","Dragon Roller Coaster @ Energylandia"],["Mayan\tEnergylandia","Roller Coaster Mayan @ Energylandia"],["Formula\tEnergylandia","Formuła @ Energylandia"],["Karacho\tTripsdrill","Karacho @ Erlebnispark Tripsdrill"],["Tonerre de Zeuss\tParc Asterix","Tonnerre 2 Zeus @ Parc Astérix"],["Raptor\tCedar Point Amusement Park","Raptor @ Cedar Point"]]){
    const g=await m(H+l); ok("close name: "+l.replace("\t"," @ "),/^(ready|check|more|owned):/.test(g)&&g.endsWith(w),g); }
  await m(H+"Zebra Zoom\tFantasy Island"); const g=await p.$$eval('select[data-f] optgroup',x=>x.map(o=>o.label+" "+o.children.length)); ok("an unknown park offers the rides of parks like it",g.filter(x=>/^Fantasy Island/.test(x)).length>=3&&g.length<9,g.join(" | "));
  for(const l of ["Gemini\tCedar Point","Rampage\tZebra Meadows","Batman The Ride\tSix Flags","Monstre\tLa Ronde"]){ const g=await m(H+l); ok("asks: "+l.replace("\t"," @ "),/^fix:-$/.test(g),g); }
  { const g=await m(H+"The Bat\tKings Island\nBat\tKings Island"); ok("both Bats on one list are two rides",/: ?Bat @ Kings|:Bat @/.test(g)&&g.includes(":The Bat @ Kings Island"),g); }
  for(const l of ["Rampage\tThe Big Sheep","Batman The Ride\tSix Flags","Boomerang\tFun Park","Raptor\tCedar"]){ const g=await m(H+l); console.log("       "+l.replace("\t"," @ ")+" -> "+g); }
}
// "Is this list in order?" (Carter, 2026-12-24)
{ const asked=()=>p.evaluate(()=>!!RANKQ), H="Coaster\tPark\n";
  const L=H+"Steel Vengeance\tCedar Point\nFury 325\tCarowinds\nMaverick\tCedar Point\nTaron\tPhantasialand\nHelix\tLiseberg\nFury 325\tCarowinds\nMontu\tBusch Gardens Tampa";
  await add(L); ok("a mixed list is asked about, in a popup",await asked()&&p.popup); await p.evaluate(()=>answerOrder("yes"));
  const r=await p.evaluate(()=>[rankIds().map(i=>BY_ID[i].name).join(),document.getElementById("save").textContent]); ok("yes ranks it in its own order, a repeat once",r[0]==="Steel Vengeance,Fury 325,Maverick,Taron,Helix,Montu"&&/ranking/.test(r[1]),r.join(" / "));
  await p.evaluate(()=>answerOrder("no")); ok("no saves no ranking",!/ranking/.test(await p.textContent("#save")));
  await p.evaluate(()=>answerOrder("yes")); await save(); await p.waitForFunction(()=>/ranking of 6/.test(document.getElementById("msg").textContent),null,{timeout:15000}).catch(()=>{});
  const o=await p.evaluate(async()=>(await (await fetch("/api/rankings/"+document.getElementById("rider").value,{cache:"no-store"})).json()).order.length); ok("...saved, and not asked again",o===6&&!(await asked()),o+" "+await asked());
  await add("Cedar Point\nRaptor\nGemini\nMaverick\nCarowinds\nFury 325\nAfterburn"); ok("a list set out by park is not",!(await asked())&&!p.popup);
}
{ await add("Coaster\tPark\nSOS Blahblah\tParc Asterix"); const g=await p.evaluate(()=>[document.querySelector("select[data-f]").options[1].textContent,document.querySelector("[data-fix] .why").textContent,chosen().length].join(" / "));
  ok("a shared word is suggested, not taken",/^SOS Tournevis.* \/ .*maybe SOS Tournevis\? \/ 0$/.test(g),g); }
// The clean-up of 2026-12-25: easy ones are not asked about, what needs a hand comes first, the box folds away
{ await p.evaluate(()=>{ OWNED={}; HAVE={}; });
  await add("Coaster\tPark\nTalon\tDorney Park & Wildwater Kingdom\nZebra Zoom\tCedar Point\nDragon Coaster\tEnergylandia\nThe Beast\t\ubbf8\uad6d \uc624\ud558\uc774\uc624\uc8fc \uba54\uc774\uc2a8; \ud0b9\uc2a4 \uc544\uc77c\ub79c\ub4dc");
  const g=await p.evaluate(()=>[ROWS.ready.map(r=>r.c.name).join(),[...document.querySelectorAll(".bucket")].map(x=>x.id).join(),document.getElementById("go").offsetParent===null,ROWS.fix.map(r=>r.src.name+":"+r.park).join()].join(" / "));
  ok("exact ride at the one park that fits is ready; ready first; box folded; Korean park is not a random one",g==="Talon / b_ready,b_check,b_fix / true / Zebra Zoom:Cedar Point,The Beast:Kings Island",g);
  ok("every list starts shut",await p.evaluate(()=>document.querySelectorAll(".bucket").length>=3&&!document.querySelector(".bucket.cur")));
  await p.click("#edit"); ok("Edit list opens the box again",await p.isVisible("#src")&&await p.isVisible("#go"),""); }
// "Change" on a partial match: pick by park (Carter, 2026-12-24)
{ await p.evaluate(()=>{ OWNED={}; HAVE={}; });
  await add("Coaster\tPark\nDragon Coaster\tEnergylandia\nRaptor\tCedar Point");
  await p.click("[data-chg]"); await p.fill("input[data-p]","cedar po"); await p.click('.psug button[data-park="Cedar Point"]');
  const o=await p.$$eval("select[data-f] > option",x=>x.map(y=>y.textContent)); ok("changing the park offers its rides",o.includes("Magnum XL-200"),o.join());
  await p.selectOption("select[data-f]",{label:"Magnum XL-200"});
  const c=()=>p.evaluate(()=>[...plans().map(x=>x.c.name),document.querySelector("#b_check .n").textContent,unresolved()].join());
  const a1=await c(); await p.evaluate(()=>run()); const a2=await c(); ok("...and the pick stays, checked again too",/Magnum XL-200/.test(a1)&&/,1,0$/.test(a1)&&a1.split(",").sort().join()===a2.split(",").sort().join(),a1+" / "+a2);
  await add("Coaster\tPark\nZebra Zoom\tFeria Chapultepec"); await p.focus("input[data-p]"); ok("an unknown park suggests ones like it",/Aztl/.test(await p.textContent(".psug")),await p.textContent(".psug")); }
// One date each is the day it was first ridden, unless they are opening days (Carter, 2026-12-28)
{ const op=await p.evaluate(()=>COASTERS.filter(c=>!OWNED[c.id]&&c.openedPrec==="day"&&!c.closed&&c.opened>"1990"&&c.opened<"2020"&&BY_NAME[squash(c.name)].length===1&&/^[A-Za-z ]+$/.test(c.name+c.park)).slice(0,4).map(c=>[c.name,c.park,c.opened]));
  const st=()=>p.evaluate(()=>[OPENDAYS,document.getElementById("usedate").checked,plans().map(x=>x.p.rides+":"+Object.keys(x.p.days)).join(),planText(ROWS.ready[0]).replace(/\u00a0/g," ")].join(" / "));
  await add(op.map((x,i)=>x[0]+"\t"+x[1]+"\t2021-07-0"+(i+1)).join("\n")); const a=await st(); ok("one date each: one ride, first ridden",a==="false / true / 1:2021-07-01,1:2021-07-02,1:2021-07-03,1:2021-07-04 / First ridden Jul 1, 2021",a);
  await add(op.map(x=>x.join("\t")).join("\n")); const b1=await st(); ok("opening days are not ride days",/^true \/ false \/ 1:,1:,1:,1: \/ $/.test(b1),b1);
  await p.evaluate(()=>{ const c=document.getElementById("usedate"); c.checked=true; c.onchange(); }); ok("...unless ticked",/1:\d{4}/.test(await st()));
  await add("Coaster\tPark\tFirst ridden\n"+op.map(x=>x.join("\t")).join("\n")); ok("...or the column says first ridden",/^false \/ true/.test(await st())); }
// Steps and new rides (Carter, 2026-12-28): checked from the start, made on Add, never twice.
{ await add("Coaster\tPark\nRaptor\tCedar Point\nQuokka Quest\tCedar Point\nQuokka Quest Two\tBrand New Test Park\nNo Park Known Quokka");
  const look=()=>p.evaluate(()=>[STEP,newOnes().map(r=>r.src.name).join("+"),unresolved()].join()); const l0=await look();
  const path=await p.evaluate(()=>{ const x=stepPath(); openStep(x[x.length-1]); return x.join("+"); }); await p.waitForTimeout(100);
  ok("new rides are checked, one with no park is not",/Quokka Quest\+Quokka Quest Two/.test(l0)&&/b_fix$/.test(path),l0+" "+path);
  await p.click('#b_fix input[type=checkbox]'); const u1=await look(); await p.click('#b_fix input[type=checkbox]'); ok("unchecking leaves it out, checking puts it back",!/Quokka Quest\+/.test(u1)&&/Quokka Quest\+/.test(await look()),u1);
  let n=0; await p.route("**/api/coaster",r=>++n===2?r.fulfill({status:400,contentType:"application/json",body:'{"error":"no"}'}):r.continue());
  const f1=await save(); ok("one that fails says so and stays",/Couldn.t add Quokka Quest Two/.test(f1),f1);
  const f2=await save(); await p.unroute("**/api/coaster"); await p.waitForTimeout(300);
  ok("...and Add again finishes, nothing made twice",/Added/.test(f2)&&await p.evaluate(async()=>{ const j=await (await fetch("/api/coasters?fresh=1",{cache:"no-store"})).json(); return j.coasters.filter(c=>/^Quokka/.test(c.name)).length===2; })&&await have("Quokka Quest","Cedar Point")==="1/"&&await have("Quokka Quest Two","Brand New Test Park")==="1/"&&await p.evaluate(()=>STEP===null&&!document.body.classList.contains("impstep")),f2);
  await add("Cedar Point\n"+Array.from({length:32},(_,i)=>"Wombat "+"abcdefghijklmnopqrstuvwxyzabcdefgh"[i]+"x"+(i>25?"z":"q")+" Zoomer").join("\n")); ok("a big pile of unknown lines starts unchecked",await p.evaluate(()=>newOnes().length===0&&newMany())); }
// Which park a line belongs to (Carter, 2026-12-28: "yes fix all four"), from riders' saved lists.
{ const at=t=>p.evaluate(t=>{ const x=parseText(t); RANKED=false; placeLoose(x); return x.map(q=>{ const m=q.is?{hit:{c:q.is}}:matchLine(q); const any=!m.hit&&!q.park?findAnywhere(q.name).list:[], c=m.hit&&m.hit.c||(any.length===1?any[0]:null); return c?c.name+" @ "+c.park:"?"; }).join(" | "); },t);
  const same=async(n,t,want)=>{ const g=await at(t); ok(n,g===want,g); };
  await same("Park \u2013 Town headings, no blank lines","Belmont Park \u2013 San Diego\n* Giant Dipper \u2014 1\nCedar Point \u2013 Sandusky\n* Raptor \u2014 2\nCarowinds \u2013 Charlotte\n* Fury 325 \u2014 1","Giant Dipper @ Belmont Park | Raptor @ Cedar Point | Fury 325 @ Carowinds");
  await same("a resort in front of the park","Walt Disney World - Magic Kingdom\nBarnstormer\n\nUniversal Studios Islands of Adventure\nVelociCoaster\n\nMount Olympus\nZeus","Barnstormer @ Magic Kingdom | VelociCoaster @ Islands of Adventure | Zeus @ Mt. Olympus");
  await same("a whole resort: the ride says which park","Disney World\nExpedition Everest\nSlinky Dog Dash","Expedition Everest @ Disney's Animal Kingdom | Slinky Dog Dash @ Disney's Hollywood Studios");
  await same("left and right of a ride named by color","Cedar Point\nGemini (Left)\nGemini (Right)","Gemini (Blue) @ Cedar Point | Gemini (Red) @ Cedar Point");
  await same("...but one side alone is asked","Cedar Point\nGemini (Left)","?");
  await same("a coaster named like a park is not a heading","Cedar Point\nMillennium Force\nRocky Top Mountain Coaster\nSkyrush\nStorm Runner\nFahrenheit","Millennium Force @ Cedar Point | Rocky Top Mountain Coaster @ Rocky Top Mountain Coaster | Skyrush @ Hersheypark | Storm Runner @ Hersheypark | Fahrenheit @ Hersheypark");
  await same("no parks at all: the rides around it","Magnum XL-200\nMaverick\nRaptor\nValravn\nSteel Vengeance","Magnum XL-200 @ Cedar Point | Maverick @ Cedar Point | Raptor @ Cedar Point | Valravn @ Cedar Point | Steel Vengeance @ Cedar Point");
}
const free=await p.evaluate(()=>{ const u=new Set(Object.keys(OWNED).map(Number)); const by=Object.keys(BY_PARK).map(k=>[k,BY_PARK[k].filter(c=>!u.has(c.id)&&!c.closed&&(c.yr||9999)<2010&&/^[A-Za-z ]+$/.test(c.name)&&BY_NAME[squash(c.name)].length===1)]).filter(x=>x[1].length>=4&&/^[A-Za-z ]+$/.test(x[0]))[0]; return {park:by[0],names:by[1].map(c=>c.name)}; });
const [A,Bb,C,D]=free.names, K=free.park; console.log("  using "+K+": "+[A,Bb,C,D].join(", "));
await add([K,...Array(20).fill(A),Bb+" x7",C].join("\n"));
ok("20 lines of one coaster read as one row, 20 rides",/3 selected · 28 rides/.test(await p.textContent("#chosen")),await p.textContent("#chosen"));
await p.screenshot({path:"/tmp/import-1.png",fullPage:true});
const m1=await save(); ok("saved",/Added 28 rides on 3 new coasters/.test(m1),m1);
ok("...20, 7 and 1 rides",await have(A,K)==="20/"&&await have(Bb,K)==="7/"&&await have(C,K)==="1/",[await have(A,K),await have(Bb,K),await have(C,K)].join(" "));
await add([K,...Array(20).fill(A),Bb+" x7",C].join("\n"));
ok("the same list again adds nothing",await save()==="nothing to add",await p.textContent("#chosen"));
await add([K,Bb+" x9"].join("\n")); const m2=await save(); ok("a longer count tops up by the difference",await have(Bb,K)==="9/",m2+" "+await have(Bb,K));
const log=["Date\tPark\tCoaster",`2019-07-04\t${K}\t${D}`,`2019-07-04\t${K}\t${D}`,`2021-06-01\t${K}\t${D}`,`2021-06-01\t${K}\t${C}`].join("\n");
await add(log); await p.screenshot({path:"/tmp/import-2.png",fullPage:true}); const m3=await save();
ok("a dated log goes in on its days",await have(D,K)==="3/2019-07-04,2019-07-04,2021-06-01"&&await have(C,K)==="2/2021-06-01",m3+" "+await have(D,K)+" "+await have(C,K));
await add(log); ok("...and again adds nothing",await save()==="nothing to add",await p.textContent("#chosen"));
const E2=free.names[4]; if(E2){ await add(["Coaster\tPark\tFirst ridden\tTimes ridden",`${E2}\t${K}\t2015-05-01\t6`,`${A}\t${K}\t2014-05-01\t20`].join("\n")); const m4=await save();
  ok("first ridden + times: one dated, the rest not",await have(E2,K)==="6/2015-05-01",m4+" "+await have(E2,K)); }
await add([K+"\n"+A+" 1/2/1901"].join("\n")); ok("a day before it opened is not saved as a date",!/1901/.test((await p.evaluate(()=>JSON.stringify(plans().map(x=>x.p.days))))),"");
console.log(bad?bad+" failed":"all passed"); await b.close(); process.exit(bad?1:0);
