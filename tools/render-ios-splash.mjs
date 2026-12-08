// node tools/render-ios-splash.mjs — the iOS launch image (2026-12-08): CH,
// exactly as the first frame of the web launch screen draws it (launchIntro in
// app.js, which then unfolds it into the Coaster Hub wordmark), on the page's
// own light or dark background. LaunchScreen.storyboard draws this 2732px
// square aspect-fill — about 3.11px per point on an iPhone — so the page is
// rendered at that scale with the launch screen frozen on its first frame.
// Replaces render-ios-splash.py (the wordmark, from when the screen folded the
// other way). Writes into the asset catalogue; its Contents.json is unchanged.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { readFileSync, existsSync } from "node:fs"; import { join } from "node:path";
const ROOT = new URL("..", import.meta.url).pathname, OUT = ROOT + "app/ios/App/App/Assets.xcassets/Splash.imageset/";
const SIDE = 878, DSF = 2732 / SIDE; // ~890px for the 286pt-wide launch wordmark
const TYPES = { js: "text/javascript", css: "text/css", png: "image/png", svg: "image/svg+xml", json: "application/json", woff2: "font/woff2" };
const b = await chromium.launch();
for (const [scheme, name] of [["light", "splash-2732x2732.png"], ["dark", "splash-2732x2732-dark.png"]]) {
  const p = await b.newPage({ viewport: { width: SIDE, height: SIDE }, deviceScaleFactor: DSF, colorScheme: scheme });
  // Freeze on the first frame: the unfold and fade are timers of 450ms and more.
  await p.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => ms >= 400 ? 0 : st(f, ms, ...a); });
  await p.route("http://ch.test/**", r => {
    const u = new URL(r.request().url());
    if (u.pathname.startsWith("/api")) return r.fulfill({ status: 503, body: "{}" });
    const f = join(ROOT, u.pathname === "/" ? "index.html" : u.pathname);
    if (!existsSync(f)) return r.fulfill({ status: 404, body: "" });
    r.fulfill({ status: 200, contentType: TYPES[f.split(".").pop()] || "text/html", body: readFileSync(f) });
  });
  await p.goto("http://ch.test/index.html?launch=1");
  await p.waitForSelector("#chlaunch"); await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + name });
  await p.close(); console.log("wrote", name);
}
await b.close();
