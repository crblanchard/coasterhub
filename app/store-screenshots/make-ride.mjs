// node app/store-screenshots/make-ride.mjs — the store pictures: ride.html cut into six panels.
// App Store 1320x2868 and 1206x2622 here; Google Play 1206x2412 (2:1 at most) in ../play-assets.
// screens/ holds the app screens: 1, 3, 4, 5 from Carter's phone, 2 and 6 from the dev server.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const D = new URL(".", import.meta.url).pathname;
const b = await chromium.launch();
await Promise.all([[1320, 2868, 2868, 1, (i) => D + `1320x2868-${i}.png`], [1206, 2622, 2868, 1, (i) => D + `1206x2622-${i}.png`],
  [1206, 2412, 2640, 0.93, (i) => D + `../play-assets/phone-${i}.png`]].map(async ([w, h, H, k, out]) => {
  const p = await b.newPage({ viewport: { width: 1320, height: H }, deviceScaleFactor: 1 });
  await p.goto(`file://${D}ride.html?h=${H}&k=${k}`); await p.waitForLoadState("networkidle");
  // Shrunk by the browser, so every panel is exactly the store's size with no seam between panels.
  await p.setViewportSize({ width: w, height: h });
  await p.addStyleTag({ content: `html{overflow:hidden}body{height:${H}px!important;transform-origin:0 0}` });
  for (let i = 0; i < 6; i++) {
    await p.evaluate(([i, w, h, H]) => { document.body.style.transform = `scale(${w / 1320},${h / H}) translateX(${-1320 * i}px)`; }, [i, w, h, H]);
    await p.screenshot({ path: out(i + 1) });
  }
}));
await b.close();
