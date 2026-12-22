// node app/store-screenshots/make-banners.mjs — renders header.html at every store size.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { dirname } from "node:path"; import { readFileSync, writeFileSync } from "node:fs"; import { fileURLToPath } from "node:url";
const D = dirname(fileURLToPath(import.meta.url));
// The skyline goes in inline so its tower, past the viewBox edge, still shows.
writeFileSync(D + "/.header-built.html", readFileSync(D + "/header.html", "utf8").replace("<!--SKY-->", readFileSync(D + "/skyline-paint-day.svg", "utf8")));
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
for (const [w, h, out] of [[1024, 500, "../play-assets/feature-1024x500.png"], [3840, 1646, "header-3840x1646.png"], [5244, 2950, "header-5244x2950.png"]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto("file://" + D + "/.header-built.html"); await p.waitForTimeout(500);
  // The group centred, with room to spare at both edges of the phone's 1.55:1 centre crop?
  const m = await p.evaluate(() => { const c = Math.min(innerWidth, innerHeight * 1.55), l = (innerWidth - c) / 2, q = document.querySelector(".box").getBoundingClientRect();
    const r = [...document.querySelectorAll(".c img,.c p")].map((e) => e.getBoundingClientRect());
    return { off: Math.max(...[q, ...r].map((x) => Math.abs(Math.round((x.left + x.right - innerWidth) / 2)))), left: +((Math.min(...r.map((x) => x.left)) - l) / c).toFixed(3), top: +(Math.min(...r.map((x) => x.top)) / innerHeight).toFixed(3), right: +((l + c - Math.max(...r.map((x) => x.right))) / c).toFixed(3) }; });
  if (Math.abs(m.off) > 2 || m.left < 0.08 || m.right < 0.08 || m.top < 0.19) throw new Error(out + " would crop badly on a phone: " + JSON.stringify(m));
  await p.screenshot({ path: D + "/" + out }); await p.close(); console.log("wrote", out);
}
await b.close();
