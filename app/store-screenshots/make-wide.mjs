// node app/store-screenshots/make-wide.mjs — Google Play's tablet and desktop pictures
// (wide.html) into ../play-assets. screens-wide/ are dev-server shots: tab-* 800x1280 at 2x,
// desk-* 1280x800 at 1.5x, ipad-* 834x1112 at 2x (App Store 13-inch iPad, ipad-N.png here), with the live rankings and no other rider's name in view.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const D = new URL(".", import.meta.url).pathname, b = await chromium.launch();
const W = [["TRACK", "All your credits in one place", "track"], ["RANK", "Two coasters. Pick the better one.", "rank"], ["COMPARE", "Your list against everyone’s", "compare"],
  ["LOG", "Add a park day in seconds", "log"], ["EXPLORE", "Stats for every coaster", "explore"], ["PLAN", "Map a trip around new credits", "plan"]];
await Promise.all([["tab", "tablet", 1440, 2560], ["desk", "desktop", 1920, 1080], ["ipad", "../store-screenshots/ipad", 2064, 2752]].map(async ([k, out, width, height]) => {
  const p = await b.newPage({ viewport: { width, height } });
  for (const [n, [w, s, i]] of W.entries()) {
    await p.goto(`file://${D}wide.html?` + new URLSearchParams({ k, w, s, i })); await p.evaluate(() => Promise.all([document.fonts.load("900 40px A"), document.images[0].decode()]));
    await p.screenshot({ path: `${D}../play-assets/${out}-${n + 1}.png` });
  }
}));
await b.close();
