// node app/store-screenshots/make-search.mjs — renders search.html (App Store search-results image) at both sizes.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const D = new URL(".", import.meta.url).pathname;
const b = await chromium.launch();
for (const [w, h, out] of [[1920, 1280, "search-1920x1280.png"], [3840, 2560, "search-3840x2560.png"]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto("file://" + D + "search.html"); await p.waitForLoadState("networkidle");
  await p.screenshot({ path: D + out }); await p.close(); console.log("wrote", out);
}
await b.close();
