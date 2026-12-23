// node app/social/make-post.mjs — post.html to six 1080x1350 pictures, coaster-hub-1..6.png.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { readFileSync, writeFileSync, rmSync } from "node:fs";
const D = new URL(".", import.meta.url).pathname, built = D + ".post-built.html";
writeFileSync(built, readFileSync(D + "post.html", "utf8").replace("<!--SKY-->", readFileSync(D + "../store-screenshots/skyline-paint-day.svg", "utf8"))
  .replace("<!--BADGES-->", "<img src=../../badge-app-store.svg><img src=../../badge-google-play.svg>"));
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 6480, height: 1350 } });
await p.goto("file://" + built); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
for (let i = 0; i < 6; i++) await p.screenshot({ path: D + `coaster-hub-${i + 1}.png`, clip: { x: 1080 * i, y: 0, width: 1080, height: 1350 } });
if (process.argv[2]) { await p.setViewportSize({ width: 6480, height: 1350 }); await p.evaluate(() => { document.documentElement.style.zoom = .3; }); await p.screenshot({ path: process.argv[2], clip: { x: 0, y: 0, width: 1944, height: 405 } }); }
await b.close(); rmSync(built);
