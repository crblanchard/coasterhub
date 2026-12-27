#!/usr/bin/env node
/* The folder that goes live: .site/, a copy of the repo without our notes.
 *
 * Carter, 2026-12-27, on a photo of the page source with this repo's comments
 * in it: "Pls clean up backend stuff". The comments stay here, where they are
 * needed; wrangler runs this before each deploy (wrangler.jsonc "build") and
 * uploads .site/ instead of the repo.
 *
 * It only takes comments out (HTML, CSS, JS, SVG). Every script is compared
 * token for token with the original afterwards, and a file that does not
 * match, or does not parse, goes up as it was: a comment showing is better
 * than a page not working. Nothing to install: acorn (MIT) is in tools/lib.
 *
 *   node tools/build-site.mjs            build .site/
 *   node tools/dev-server.mjs --site     serve it locally
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "./lib/acorn.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, ".site");

// Cuts the ranges out. A comment alone on its line(s) takes the line with it.
function cut(src, ranges) {
  // Comments with only spaces between them go as one.
  const rs = [];
  for (const [a, b] of ranges) {
    const last = rs[rs.length - 1];
    if (last && /^[ \t]*$/.test(src.slice(last[1], a))) last[1] = b; else rs.push([a, b]);
  }
  let out = "", at = 0;
  for (let [a, b] of rs) {
    let s = a, e = b;
    while (s > at && (src[s - 1] === " " || src[s - 1] === "\t")) s--;
    while (src[e] === " " || src[e] === "\t") e++;
    const own = s === 0 || src[s - 1] === "\n";
    const nl = src.startsWith("\r\n", e) ? 2 : src[e] === "\n" ? 1 : 0;
    if (own && nl) { out += src.slice(at, s); at = e + nl; }
    else if (nl || e === src.length) { out += src.slice(at, s); at = e; }
    else { out += src.slice(at, a) + (/\n/.test(src.slice(a, b)) ? "\n" : " "); at = b; }
  }
  return out + src.slice(at);
}

const OPT = { ecmaVersion: "latest", sourceType: "script", allowReturnOutsideFunction: true };
const same = (x) => JSON.stringify(parse(x, OPT), (k, v) => k === "start" || k === "end" ? undefined : typeof v === "bigint" ? String(v) : v instanceof RegExp ? String(v) : v);
export function stripJs(src) {
  const found = [];
  parse(src, { ...OPT, onComment: (block, text, a, b) => { found.push([a, b]); } });
  const out = cut(src, found);
  if (same(out) !== same(src)) throw new Error("script changed");
  return out;
}

export function stripCss(src) {
  const found = [];
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "\\") i++;
    else if (c === '"' || c === "'") { for (i++; i < src.length && src[i] !== c; i++) if (src[i] === "\\") i++; }
    else if (/^url\(\s*[^"'\s]/i.test(src.slice(i, i + 12))) { const e = src.indexOf(")", i); if (e > 0) i = e; }
    else if (c === "/" && src[i + 1] === "*") {
      const e = src.indexOf("*/", i + 2);
      if (e < 0) throw new Error("open comment");
      found.push([i, e + 2]); i = e + 1;
    }
  }
  return cut(src, found);
}

// Scripts and styles are done on their own; what is left is markup.
export function stripHtml(src) {
  const re = /<!--[\s\S]*?-->|<(script|style|textarea|pre)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
  const found = [], put = [];
  let m;
  while ((m = re.exec(src))) {
    if (!m[1]) { found.push([m.index, m.index + m[0].length]); continue; }
    const tag = m[1].toLowerCase(), body = m[3];
    if (!body.trim() || (tag !== "script" && tag !== "style")) continue;
    if (tag === "script" && /\btype\s*=/i.test(m[2]) && !/javascript/i.test(m[2])) continue;
    put.push([m.index + m[0].indexOf(">") + 1, body, (tag === "script" ? stripJs : stripCss)(body)]);
  }
  // Last first, so the positions before each one still hold.
  const all = found.map(([a, b]) => ({ a, b })).concat(put.map(([a, body, n]) => ({ a, b: a + body.length, n }))).sort((x, y) => y.a - x.a);
  let out = src;
  for (const x of all) out = x.n != null ? out.slice(0, x.a) + x.n + out.slice(x.b) : cut(out, [[x.a, x.b]]);
  return out;
}
const stripSvg = (src) => src.replace(/<!--[\s\S]*?-->\s*/g, "");

const BY = { ".html": stripHtml, ".js": stripJs, ".css": stripCss, ".svg": stripSvg };

function build() {
  // .assetsignore is copied too, so wrangler still applies it; the same list
  // is used here only to not copy what would never go up.
  const skip = new Set(readFileSync(join(ROOT, ".assetsignore"), "utf8").split(/\r?\n/)
    .map(l => l.trim()).filter(l => l && !l.startsWith("#")).map(l => l.replace(/\/$/, "")));
  for (const n of [".site", "node_modules", "wrangler.staging.jsonc", ".git", "app"]) skip.add(n);
  skip.delete(".assetsignore");
  rmSync(OUT, { recursive: true, force: true });
  let files = 0, saved = 0, asIs = 0;
  const walk = (rel) => {
    mkdirSync(join(OUT, rel), { recursive: true });
    for (const d of readdirSync(join(ROOT, rel), { withFileTypes: true })) {
      if (!rel && (skip.has(d.name) || d.name.startsWith(".dev.db"))) continue;
      const p = join(rel, d.name);
      if (d.isDirectory()) { walk(p); continue; }
      if (!d.isFile()) continue;
      files++;
      const strip = p.startsWith("vendor") || p.startsWith("flags") ? null : BY[extname(p)];
      if (strip) try {
        const src = readFileSync(join(ROOT, p), "utf8"), out = strip(src);
        writeFileSync(join(OUT, p), out); saved += src.length - out.length; continue;
      } catch (e) { asIs++; console.warn("left as it was: " + p + " (" + e.message + ")"); }
      copyFileSync(join(ROOT, p), join(OUT, p));
    }
  };
  walk("");
  console.log(files + " files in .site, " + Math.round(saved / 1024) + " KB of notes left out, " + asIs + " as they were");
}
if (process.argv[1] === fileURLToPath(import.meta.url)) build();
