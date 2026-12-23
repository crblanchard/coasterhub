// node app/social/make-post.mjs [post|story] — 1080x1350 pictures: post.html to coaster-hub-1..6.png,
// story.html to story-1..5.png.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { readFileSync, writeFileSync, rmSync } from "node:fs";
const D = new URL(".", import.meta.url).pathname, built = D + ".post-built.html", story = process.argv[2] === "story", n = story ? 5 : 6;
writeFileSync(built, readFileSync(D + (story ? "story.html" : "post.html"), "utf8").replace("<!--SKY-->", () => readFileSync(D + "../store-screenshots/skyline-paint-day.svg", "utf8"))
  .replace("<!--BADGES-->", "<img src=../../badge-app-store.svg><img src=../../badge-google-play.svg>"));
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080 * n, height: 1350 } });
await p.goto("file://" + built); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
for (let i = 0; i < n; i++) await p.screenshot({ path: D + `${story ? "story" : "coaster-hub"}-${i + 1}.png`, clip: { x: 1080 * i, y: 0, width: 1080, height: 1350 } });
await b.close(); rmSync(built);
