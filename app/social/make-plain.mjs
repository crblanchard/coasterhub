// Carter's own phone screenshots on a plain sky-blue border, plus a card with the
// app icon and store badges (Carter, 2026-12-23: "very plain border ... so it pops").
//   node app/social/make-plain.mjs shot1.png shot2.png ...   -> app/social/plain/1.png ... + app.png
//   ISLAND=0 node ... for shots with nothing in the Dynamic Island
// 3:4 (1080x1440 at 2x), Instagram's tallest. The Dynamic Island's music is painted black.
import { createRequire } from 'module'; import { readFileSync } from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const R = new URL('../../', import.meta.url).pathname, OUT = R + 'app/social/plain/';
const uri = (f, t) => 'data:' + t + ';base64,' + readFileSync(f).toString('base64');
const css = `*{margin:0;box-sizing:border-box}body{width:1080px;height:1440px;background:#8cc8f2;display:flex;align-items:center;justify-content:center}
.ph{position:relative;height:1310px;aspect-ratio:1206/2622;border-radius:78px;overflow:hidden;box-shadow:0 26px 60px #0b3a5c4d,0 4px 14px #0b3a5c33}
.ph img{display:block;width:100%;height:100%}.ph i{position:absolute;left:28.2%;width:43.1%;top:2.21%;height:3.05%;background:#000;border-radius:30px}
.card{display:flex;flex-direction:column;align-items:center}.ic{width:330px;height:330px;border-radius:74px;box-shadow:0 26px 60px #0b3a5c4d}
.wd{width:620px;margin:64px 0 96px}.bd{display:flex;gap:28px;align-items:center}.bd img{height:104px;display:block}`;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1440 }, deviceScaleFactor: 2 });
const snap = async (h, f) => { await p.setContent('<style>' + css + '</style>' + h); await p.evaluate(() => Promise.all([...document.images].map(i => i.decode()))); await p.screenshot({ path: OUT + f }); };
let n = 0; for (const f of process.argv.slice(2)) await snap(`<div class="ph"><img src="${uri(f, 'image/png')}">${process.env.ISLAND === '0' ? '' : '<i></i>'}</div>`, ++n + '.png');
await snap(`<div class="card"><img class="ic" src="${uri(R + 'app/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-light.png', 'image/png')}"><img class="wd" src="${uri(R + 'logo-word.png', 'image/png')}">
<div class="bd"><img src="${uri(R + 'badge-app-store.svg', 'image/svg+xml')}"><img src="${uri(R + 'badge-google-play.svg', 'image/svg+xml')}"></div></div>`, 'app.png');
await b.close();
