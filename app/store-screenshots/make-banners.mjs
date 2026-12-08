// node app/store-screenshots/make-banners.mjs — renders header.html at every store size.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { dirname } from "node:path"; import { readFileSync, writeFileSync } from "node:fs"; import { fileURLToPath } from "node:url";
const D = dirname(fileURLToPath(import.meta.url));
// The skyline goes in inline so its tower, past the viewBox edge, still shows.
writeFileSync(D + "/.header-built.html", readFileSync(D + "/header.html", "utf8").replace("<!--SKY-->", readFileSync(D + "/skyline-paint-day.svg", "utf8")));
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
for (const [w, h, out, hash] of [[1024, 500, "../play-assets/feature-1024x500.png", ""], [3840, 1646, "header-3840x1646.png", "#safe"], [5244, 2950, "header-5244x2950.png", "#safe"]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto("file://" + D + "/.header-built.html" + hash); await p.waitForTimeout(500);
  await p.screenshot({ path: D + "/" + out }); await p.close(); console.log("wrote", out);
}
await b.close();
