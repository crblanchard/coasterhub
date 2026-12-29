#!/usr/bin/env node
/* Screenshots of Coaster Hub, phone and desktop, light and dark.
 *
 *   node tools/shot.mjs                        every key page, 4 ways each
 *   node tools/shot.mjs /rankings /park/cedar-point
 *   node tools/shot.mjs --phone --dark /       just one combination
 *   node tools/shot.mjs --full /credits        the whole scroll, not one screen
 *   node tools/shot.mjs --compare              before/after: HEAD vs your edits
 *   node tools/shot.mjs --compare origin/main  ...or against any git ref
 *   node tools/shot.mjs --url https://coasterhub.org   the live site (CI)
 *
 * Locally it starts tools/dev-server.mjs (the real worker.js over node:sqlite)
 * on its own port and its own throwaway database, signed in as a COPY of the
 * test account coasterhubofficial (from coasterhubofficial.json; no password,
 * nothing touches the real account), with the DEV header left off so a shot
 * looks like the live site. --as <slug> to be somebody else.
 *
 * Pictures land in .shots/ (gitignored): .shots/now/<page>-<phone|desktop>-<light|dark>.png.
 * --compare also writes .shots/before/ (the ref, run from a git worktree) and
 * .shots/diff/ (changed pixels in red), and prints how much each page moved.
 *
 * Needs only the Playwright and Chromium this sandbox ships with.
 */
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, rmSync, existsSync, writeFileSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) { ({ chromium } = require("playwright-core")); }

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const flag = (f) => argv.includes(f);
const opt = (f) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : null);

// The pages worth checking after most UI changes. Add to this as pages appear.
const KEY_PAGES = [
  "/", "/credits", "/rankings", "/updates", "/user/coasterhubofficial",
  "/park/cedar-point", "/park/cedar-point/steel-vengeance",
  "/manufacturers", "/manufacturer/intamin", "/locations", "/account",
];
const SIZES = { phone: { width: 390, height: 844, isMobile: true, hasTouch: true },
                desktop: { width: 1280, height: 900 } };

const valued = new Set(["--as", "--url", "--compare", "--port", "--wait"]);
const paths = argv.filter((a, i) => a.startsWith("/") && !valued.has(argv[i - 1]));
const PAGES = paths.length ? paths : KEY_PAGES;
const sizes = flag("--phone") || flag("--desktop")
  ? Object.keys(SIZES).filter((k) => flag("--" + k)) : Object.keys(SIZES);
const themes = flag("--light") || flag("--dark")
  ? ["light", "dark"].filter((t) => flag("--" + t)) : ["light", "dark"];
const AS = opt("--as") || "coasterhubofficial";
const FULL = flag("--full");
const WAIT = Number(opt("--wait") || 600);
const COMPARE = flag("--compare") ? (opt("--compare") && !opt("--compare").startsWith("-") && !opt("--compare").startsWith("/") ? opt("--compare") : "HEAD") : null;
const OUT = join(ROOT, ".shots");

const name = (p) => (p === "/" ? "home" : decodeURIComponent(p).replace(/^\/+|\/+$/g, "").replace(/[^A-Za-z0-9]+/g, "-").toLowerCase());

// ---- a dev server, started and stopped by us ---------------------------------
async function startServer(root, port) {
  const db = join(tmpdir(), "coasterhub-shot-" + port + ".db");
  const child = spawn(process.execPath, [join(root, "tools/dev-server.mjs"), "--fresh", "--no-skin",
    "--port", String(port), "--db", db, "--as", AS], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  child.stdout.on("data", (d) => { log += d; });
  child.stderr.on("data", (d) => { log += d; });
  for (let i = 0; i < 900; i++) { // 90 s: seeding took ~30 s by 2026-12-29
    if (log.includes("127.0.0.1:" + port)) return { base: "http://127.0.0.1:" + port, stop: () => child.kill() };
    if (child.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error("dev server did not start:\n" + log);
}

// ---- shooting -----------------------------------------------------------------
async function shootAll(browser, base, dir) {
  mkdirSync(dir, { recursive: true });
  const problems = [];
  for (const size of sizes) for (const theme of themes) {
    const ctx = await browser.newContext({ ...SIZES[size], viewport: { width: SIZES[size].width, height: SIZES[size].height },
      deviceScaleFactor: 1, colorScheme: theme, reducedMotion: "reduce",
      locale: "en-US", timezoneId: "America/New_York" });
    // A desktop's saved toggle beats the OS setting; set it so --light means light.
    await ctx.addInitScript((t) => { try { localStorage.setItem("ch_theme", t); } catch (e) {} }, theme);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => problems.push(size + "/" + theme + " " + page.url() + ": " + e.message));
    for (const p of PAGES) {
      try {
        await page.goto(base + p, { waitUntil: "networkidle", timeout: 30000 });
      } catch (e) { /* map tiles and such never go idle here; shoot what is there */ }
      await page.waitForTimeout(WAIT);
      const file = join(dir, name(p) + "-" + size + "-" + theme + ".png");
      await page.screenshot({ path: file, fullPage: FULL });
      console.log("  " + file.slice(ROOT.length + 1));
    }
    await ctx.close();
  }
  return problems;
}

// ---- comparing, in the browser (canvas does the PNG decoding) -------------------
async function diffAll(browser, beforeDir, nowDir, diffDir) {
  mkdirSync(diffDir, { recursive: true });
  const page = await browser.newPage();
  const rows = [];
  for (const p of PAGES) for (const size of sizes) for (const theme of themes) {
    const f = name(p) + "-" + size + "-" + theme + ".png";
    const a = join(beforeDir, f), b = join(nowDir, f);
    if (!existsSync(a) || !existsSync(b)) continue;
    const r = await page.evaluate(async ([a64, b64]) => {
      const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = "data:image/png;base64," + s; });
      const [A, B] = await Promise.all([load(a64), load(b64)]);
      const w = Math.max(A.width, B.width), h = Math.max(A.height, B.height);
      const px = (img) => { const c = new OffscreenCanvas(w, h), x = c.getContext("2d"); x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h).data; };
      const da = px(A), db = px(B);
      const out = new OffscreenCanvas(w, h), ox = out.getContext("2d"), od = ox.createImageData(w, h);
      let changed = 0;
      for (let i = 0; i < da.length; i += 4) {
        const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
        if (d > 24) { changed++; od.data[i] = 255; od.data[i + 1] = 0; od.data[i + 2] = 0; od.data[i + 3] = 255; }
        else { const g = (db[i] + db[i + 1] + db[i + 2]) / 3; od.data[i] = od.data[i + 1] = od.data[i + 2] = 255 - (255 - g) * 0.25; od.data[i + 3] = 255; }
      }
      ox.putImageData(od, 0, 0);
      const blob = await out.convertToBlob({ type: "image/png" });
      const buf = new Uint8Array(await blob.arrayBuffer());
      let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      return { pct: changed / (w * h) * 100, size: A.width + "x" + A.height + (A.height !== B.height || A.width !== B.width ? " -> " + B.width + "x" + B.height : ""), png: btoa(s) };
    }, [readFileSync(a).toString("base64"), readFileSync(b).toString("base64")]);
    if (r.pct > 0) writeFileSync(join(diffDir, f), Buffer.from(r.png, "base64"));
    rows.push([f, r.pct, r.size]);
  }
  await page.close();
  return rows;
}

// ---- main -------------------------------------------------------------------------
const browser = await chromium.launch(existsSync("/opt/pw-browsers/chromium") ? {} : {});
const stops = [];
try {
  if (opt("--url")) {
    const problems = await shootAll(browser, opt("--url").replace(/\/$/, ""), join(OUT, "now"));
    if (problems.length) console.log("\nPage errors:\n  " + problems.join("\n  "));
  } else {
    const port = Number(opt("--port") || 8180 + Math.floor(Math.random() * 500));
    if (COMPARE) {
      // The "before" is the ref, checked out on its own so your edits stay put.
      const wt = join(tmpdir(), "coasterhub-shot-before");
      try { execFileSync("git", ["worktree", "remove", "--force", wt], { cwd: ROOT, stdio: "ignore" }); } catch (e) {}
      rmSync(wt, { recursive: true, force: true });
      execFileSync("git", ["worktree", "add", "--detach", wt, COMPARE], { cwd: ROOT, stdio: "ignore" });
      // The ref's own data files may be older; use today's so only code differs.
      for (const f of ["coasters.json", "parks.json", "coasterhubofficial.json"]) writeFileSync(join(wt, f), readFileSync(join(ROOT, f)));
      // An older ref's dev server may not know --no-skin/--db/--as; give it this one.
      writeFileSync(join(wt, "tools/dev-server.mjs"), readFileSync(join(ROOT, "tools/dev-server.mjs")));
      rmSync(join(OUT, "before"), { recursive: true, force: true });
      const b = await startServer(wt, port + 1); stops.push(b.stop);
      console.log("before (" + COMPARE + "):");
      await shootAll(browser, b.base, join(OUT, "before"));
      b.stop();
      execFileSync("git", ["worktree", "remove", "--force", wt], { cwd: ROOT, stdio: "ignore" });
    }
    rmSync(join(OUT, "now"), { recursive: true, force: true });
    const s = await startServer(ROOT, port); stops.push(s.stop);
    console.log(COMPARE ? "now (working tree):" : "shots:");
    const problems = await shootAll(browser, s.base, join(OUT, "now"));
    s.stop();
    if (problems.length) console.log("\nPage errors:\n  " + problems.join("\n  "));
    if (COMPARE) {
      rmSync(join(OUT, "diff"), { recursive: true, force: true });
      const rows = await diffAll(browser, join(OUT, "before"), join(OUT, "now"), join(OUT, "diff"));
      console.log("\nchanged pixels (diffs in .shots/diff/):");
      for (const [f, pct, size] of rows.sort((x, y) => y[1] - x[1]))
        console.log("  " + (pct ? pct.toFixed(2).padStart(6) + "%" : "     -  ") + "  " + f + "  " + size);
    }
  }
} finally {
  for (const s of stops) try { s(); } catch (e) {}
  await browser.close();
}
