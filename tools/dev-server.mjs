#!/usr/bin/env node
/* A whole Coaster Hub on your laptop.
 *
 *   node tools/dev-server.mjs           →  http://127.0.0.1:8099
 *   node tools/dev-server.mjs --fresh   →  ...starting from an empty database
 *   PORT=9000 node tools/dev-server.mjs
 *   node tools/dev-server.mjs --as coasterhubofficial   →  signed in as the test account
 *
 * This replaced a stub of the same name that faked the API off the JSON files.
 * Everything it did, this does; what it could not do was auth, D1, /edit's
 * writes or anything the real Worker decides, which is most of what there now
 * is to test.
 *
 * It serves the repo's files exactly as Cloudflare does — the same pretty URLs,
 * the same rewrites — and runs the REAL worker.js for /api/* and /avatars/*,
 * with node:sqlite standing in for D1. So auth, rankings, the log, /edit and
 * the admin endpoints all behave the way production does, against data you can
 * break without consequence.
 *
 * Where the data comes from: the repo's own exports. coasters.json and
 * parks.json are the real shared list, and each <rider>.json is that rider's
 * real ride history — so a Batman family or a Wacky Worm pile-up looks exactly
 * the way it looks on the live site.
 *
 * The database is a FILE (.dev.db, gitignored), so what you build survives a
 * restart. --fresh throws it away and reseeds.
 *
 * Needs nothing installed: node 22+ for node:sqlite, and that is it.
 */
import { createServer } from "node:http";
import { readFileSync, existsSync, rmSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
// --site serves .site/ (tools/build-site.mjs), the files exactly as they go live.
const FILES = argv.includes("--site") ? join(ROOT, ".site") : ROOT;
// PORT= is how the old stub took it, so keep that working; --port is here
// because typing it inline is easier to remember than exporting a variable.
const PORT = Number(process.env.PORT
  || (argv[argv.indexOf("--port") + 1] || "").match(/^\d+$/)?.[0]
  || 8099);
const FRESH = argv.includes("--fresh");
// --db lets a tool (tools/shot.mjs) keep its own database beside yours.
const DB_FILE = argv.includes("--db") ? argv[argv.indexOf("--db") + 1] : join(ROOT, ".dev.db");
// --as <slug> picks who you are signed in as (default carter). coasterhubofficial
// is the test account, seeded from coasterhubofficial.json: a local copy, never
// the real account, so no password is involved.
// --no-skin leaves off the DEV header, so a screenshot looks like the live site.
const SKIN = !argv.includes("--no-skin");
const AS = (argv.includes("--as") ? argv[argv.indexOf("--as") + 1] : process.env.DEV_AS) || "carter";
const PW = "letmein";                       // the admin password locally; never production's

// ---- D1, faked over node:sqlite --------------------------------------------
// The same three methods worker.js uses, and nothing else. If the Worker ever
// reaches for a fourth, this is where it will tell you.
class Stmt {
  constructor(db, sql) { this.db = db; this.sql = sql; this.args = []; }
  bind(...a) { this.args = a; return this; }
  async all() { return { results: this.db.prepare(this.sql).all(...this.args) }; }
  async first() { const r = this.db.prepare(this.sql).get(...this.args); return r === undefined ? null : r; }
  async run() {
    const r = this.db.prepare(this.sql).run(...this.args);
    return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
}
class FakeD1 {
  constructor(db) { this.db = db; }
  prepare(sql) { return new Stmt(this.db, sql); }
  async batch(s) { const o = []; for (const x of s) o.push(await x.run()); return o; }
}

// ---- the database ----------------------------------------------------------
if (FRESH && existsSync(DB_FILE)) rmSync(DB_FILE);
const seeding = !existsSync(DB_FILE);
const db = new DatabaseSync(DB_FILE);

// The schema comes from the migration FILES, in the order STAGING.md gives for
// a brand new database. Nothing is written out longhand here any more.
//
// It used to be, and the copy drifted three times: `rankings` was declared with
// a JSON `ord` column the Worker has never used (so /rankings 500ed here),
// `sessions` had `account_id` where the Worker writes `account` (so claiming an
// invite half-succeeded), and `users` had no `created`. Every one of those was
// invisible because the tests carry their own third copy. Reading the files is
// the only version of this that cannot drift — and it means a migration that is
// not re-runnable, or that does not make the shape the Worker queries, fails
// HERE rather than in the D1 console.
//
// 001-009 that are missing from this list are data fixes against a shape that no
// longer exists; 000 subsumes 002 and 008. Add a new migration to the end.
const SCHEMA = ["000-base-schema.sql", "003-accounts.sql", "007-password-resets.sql",
                "010-follows.sql", "012-clone-groups.sql", "013-rider-categories.sql",
                "014-claimed-accounts.sql", "015-category-triage.sql",
                "017-model-triage.sql", "018-merge-orphans.sql", "023-same-ride.sql", "084-reports-blocks.sql", "085-push-tokens.sql", "087-recaps.sql",
                "187-open-data-wikidata.sql", "188-open-data-wikidata-raw.sql",
                "189-open-data-sources.sql", "190-open-choices.sql",
                "191-open-data-review.sql", "192-open-reviews.sql", "193-open-launch-baseline.sql", "236-coaster-photo-pick.sql", "494-fix-suggestions.sql", "618-import-misses.sql", "650-import-lists.sql"];
// 667 for its table only: the clean-up under it reads tables this schema lacks.
db.exec("CREATE TABLE IF NOT EXISTS swapped_rides (ride_id INTEGER PRIMARY KEY, user_slug TEXT NOT NULL, coaster_id INTEGER NOT NULL, added TEXT, at TEXT NOT NULL)");
for (const f of SCHEMA) {
  const p = join(ROOT, "migrations", f);
  if (!existsSync(p)) { console.warn("! missing migration " + f); continue; }
  const sql = readFileSync(p, "utf8");
  try { db.exec(sql); db.exec(sql); }
  catch (e) { console.error("! " + f + " failed: " + e.message); process.exit(1); }
  // parks.travel (migration 130, an ALTER that cannot run twice) before
  // anything that reads it, such as 193.
  if (f === "000-base-schema.sql") { try { db.exec("ALTER TABLE parks ADD COLUMN travel INTEGER NOT NULL DEFAULT 0"); } catch (e) {} }
}

try { db.exec("ALTER TABLE rides ADD COLUMN about TEXT"); } catch (e) {}   // migration 670, once
if (seeding) seed();

function seed() {
  // The real shared list, so what you are testing against is what is live.
  const coasters = JSON.parse(readFileSync(join(ROOT, "coasters.json"), "utf8"));
  const list = Array.isArray(coasters) ? coasters : (coasters.coasters || []);
  const parks = JSON.parse(readFileSync(join(ROOT, "parks.json"), "utf8"));

  // `travel` (migration 130) is an ALTER, which cannot run twice, so it is
  // added here rather than through SCHEMA.
  try { db.exec("ALTER TABLE parks ADD COLUMN travel INTEGER NOT NULL DEFAULT 0"); } catch (e) {}
  const ip = db.prepare("INSERT OR REPLACE INTO parks (name,lat,lon,region,travel) VALUES (?,?,?,?,?)");
  for (const [name, p] of Object.entries(parks)) ip.run(name, p.lat ?? null, p.lon ?? null, p.region ?? null, p.travel ? 1 : 0);
  // `city` (migration 515), the same way.
  try { db.exec("ALTER TABLE parks ADD COLUMN city TEXT"); } catch (e) {}
  const pc = db.prepare("UPDATE parks SET city = ? WHERE name = ?");
  for (const [name, p] of Object.entries(parks)) if (p.city) pc.run(p.city, name);

  const ic = db.prepare(
    "INSERT OR REPLACE INTO coasters (id,name,park,type,manu,model,h,s,l,inv,dur,laps,yr," +
    "opened,openedPrec,closed,closedPrec) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
  for (const c of list) {
    ic.run(c.id, c.name ?? null, c.park ?? null, c.type ?? null, c.manu ?? null, c.model ?? null,
      c.h ?? null, c.s ?? null, c.l ?? null, c.inv ?? null, c.dur ?? null, c.laps ?? null,
      c.yr ?? null, c.opened ?? null, c.openedPrec ?? null, c.closed ?? null, c.closedPrec ?? null);
    if (c.optional) { try { db.exec("ALTER TABLE coasters ADD COLUMN optional INTEGER"); } catch (e) {} db.prepare("UPDATE coasters SET optional = 1 WHERE id = ?").run(c.id); }
  }

  // Former names, which coasters.json carries alongside the list. Without these
  // the two alias tables are empty locally, and everything that depends on a
  // rename still resolving — /add refusing to re-create a rethemed ride, and
  // /park/<park>/<coaster> healing an old URL — silently has nothing to work
  // with and looks like it works because every current name still matches.
  const ica = db.prepare("INSERT OR IGNORE INTO coaster_aliases (coaster_id,former_name) VALUES (?,?)");
  for (const a of (coasters.aliases || [])) ica.run(a.c, a.n);
  const ipa = db.prepare("INSERT OR IGNORE INTO park_aliases (park,former_name) VALUES (?,?)");
  for (const a of (coasters.parkAliases || [])) ipa.run(a.p, a.n);
  // A fair operator's fairs (299). DEV_FAIRS adds test ones: [[operator, fair, place], ...].
  db.exec("CREATE TABLE IF NOT EXISTS fair_events (operator TEXT NOT NULL, fair TEXT NOT NULL, place TEXT, years TEXT, note TEXT, added TEXT, PRIMARY KEY (operator, fair))");
  const ife = db.prepare("INSERT OR IGNORE INTO fair_events (operator,fair,place) VALUES (?,?,?)");
  for (const a of (coasters.fairs || [])) ife.run(a.p, a.f, a.w ?? null);
  // Its coasters by year (688), straight from the migration.
  db.exec(readFileSync(join(ROOT, "migrations/688-fair-lineups.sql"), "utf8"));
  db.exec(readFileSync(join(ROOT, "migrations/690-uk-fair-lineups.sql"), "utf8"));
  db.exec(readFileSync(join(ROOT, "migrations/691-alameda-lineup.sql"), "utf8"));
  db.exec(readFileSync(join(ROOT, "migrations/692-us-fair-lineups.sql"), "utf8"));
  db.exec(readFileSync(join(ROOT, "migrations/693-europe-fair-lineups.sql"), "utf8"));
  db.exec(readFileSync(join(ROOT, "migrations/694-san-mateo-2018.sql"), "utf8"));
  db.exec(readFileSync(join(ROOT, "migrations/695-visit-fairs.sql"), "utf8"));
  db.exec(readFileSync(join(ROOT, "migrations/696-cal-state-fair-2019.sql"), "utf8"));
  // Then what is live, from the synced file: the migrations above only make the tables.
  db.exec("DELETE FROM fair_lineups");
  const ifl = db.prepare("INSERT INTO fair_lineups (fair,name,operator,coaster_id,years,partial) VALUES (?,?,?,?,?,?)");
  for (const l of (coasters.lineups || [])) ifl.run(l.f, l.n, l.o ?? "", l.c ?? null, l.y, l.p ?? 0);
  if (process.env.DEV_FAIRS) for (const x of JSON.parse(process.env.DEV_FAIRS)) ife.run(x[0], x[1], x[2] ?? null);

  // Every rider whose export is in the repo. The file is named for the slug,
  // except Carter's, which is still under the name the site launched with.
  const RIDERS = [["crblanchard.json", "carter", "Carter"], ["colegarff.json", "cole", "Cole"],
                  ["flyingdino.json", "max", "Max"], ["seanpcoakley.json", "sean", "Sean"],
                  ["bugmonster1.json", "keltan", "Keltan"],
                  ["coasterhubofficial.json", "coasterhubofficial", "Test Account"]];
  // The files are the riders' CURRENT slugs (they renamed when they claimed:
  // colegarff, flyingdino, seanpcoakley, bugmonster1); the local slugs stay
  // short so the tests and the docs keep working. The old cole/max/sean/keltan
  // .json files were frozen copies and were deleted on 2026-09-25.
  const iu = db.prepare("INSERT OR REPLACE INTO users (slug,name,mode) VALUES (?,?,'rides')");
  const ir = db.prepare("INSERT INTO rides (user_slug,coaster_id,d,about) VALUES (?,?,?,?)");
  let rides = 0;
  for (const [file, slug, name] of RIDERS) {
    const p = join(ROOT, file);
    if (!existsSync(p)) continue;
    const j = JSON.parse(readFileSync(p, "utf8"));
    iu.run(slug, j.user || name);
    for (const r of (j.rides || [])) { ir.run(slug, r.c, r.d ?? null, r.a ?? null); rides++; }
  }

  // A coaster nobody has ridden. Every one of the 1,114 real ones is in
  // somebody's count, so without this the /edit delete UI can only ever show
  // its "N riders still have this — merge it instead" branch and the other half
  // of that screen is unreachable. The stub this server replaced kept id 999001
  // free for the same reason.
  ic.run(999001, "Nobody's Ridden This", "Cedar Point", "Steel", "Test", "Test",
         100, 50, 2000, 0, 90, 1, 2026, "2026-05-01", "day", null, null);

  // A feed with the shapes that have actually broken /changes before. This is
  // the one thing the old stub had that a real database does not hand you: a
  // fresh table is empty, and these rows are a regression test written as data.
  const ia = db.prepare(
    "INSERT INTO activity (at,actor,kind,subject,n,detail) VALUES (?,?,?,?,?,?)");
  const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
  const J = (o) => JSON.stringify(o);
  // Three ranking saves minutes apart: /changes has to fold these into one line.
  ia.run(ago(2),  "carter", "ranking", null, 1, J({ added:1, removed:0, reordered:false, total:108, saves:1 }));
  ia.run(ago(4),  "carter", "ranking", null, 1, J({ added:1, removed:0, reordered:false, total:107, saves:1 }));
  ia.run(ago(21), "carter", "ranking", null, 3, J({ added:3, removed:0, reordered:true,  total:106, saves:1 }));
  // Credit bursts, which fold the same way but say something different.
  ia.run(ago(30), "cole", "credits", null, 2, J({ rides:2, coasters:2, newCredits:2, date:null }));
  ia.run(ago(33), "cole", "credits", null, 1, J({ rides:1, coasters:1, newCredits:1, date:null }));
  ia.run(ago(1500), "sean", "rides", "Universal Studios Hollywood", 2,
         J({ rides:2, coasters:1, newCredits:1, date:"2026-08-02" }));
  // A rename written today carries its own park...
  ia.run(ago(300), null, "coaster_renamed", "Top Thrill 2",  null,
         J({ id:1, from:"Top Thrill Dragster", park:"Cedar Point" }));
  // ...while a backfilled one has only the coaster id, so /changes has to look
  // the park up from the coaster list. Both have to print it.
  ia.run("2026-08-05", null, "coaster_renamed", "Thunder Striker", null,
         J({ id:96, from:"Intimidator", backfilled:true }));
  ia.run("2026-08-05", null, "coaster_merged", "Batgirl Batarang", null,
         J({ id:1020, from:"Batgirl", backfilled:true }));
  // A bare date and no actor at all — the shape that used to push the day
  // headings out of order.
  ia.run("2026-07-30", null, "coaster_added", "Hyperia", null,
         J({ park:"Thorpe Park", backfilled:true }));

  console.log("seeded " + list.length + " coasters, " + Object.keys(parks).length +
              " parks, " + rides.toLocaleString() + " rides, " +
              ((coasters.aliases || []).length + (coasters.parkAliases || []).length) +
              " former names, 10 feed events");
}

// ---- the real Worker -------------------------------------------------------
// Imported from a copy so an edit to worker.js is picked up by restarting this
// script rather than by clearing a module cache.
const live = join(tmpdir(), "coasterhub-dev-worker.mjs");
await writeFile(live, readFileSync(join(ROOT, "worker.js"), "utf8"));
const mod = await import("file://" + live);
const worker = mod.default;
// The same skin the hosted scratch copy injects. worker.js only reaches its own
// copy of this through env.ASSETS, which this server does not use — it serves
// the files itself — so it has to staple it on here.
const DEV_SKIN = mod.DEV_SKIN || "";

// R2, faked: avatars live in a Map for as long as the process does.
const bucket = new Map();
const R2 = {
  async put(k, v) { bucket.set(k, Buffer.from(v)); return { key: k }; },
  async get(k) {
    const b = bucket.get(k);
    return b ? { body: b, httpMetadata: {}, arrayBuffer: async () => b } : null;
  },
  async delete(k) { bucket.delete(k); },
};
// DEV_AS is what turns off accounts: the Worker treats every request as this
// rider, as an admin, and staples the plain black/white header onto every page.
// Same variable the hosted scratch copy sets, so local and staging behave and
// LOOK the same — which is the point of having both.
const env = { DB: new FakeD1(db), ADMIN_PASSWORD: PW, AVATARS: R2, DEV_AS: AS };
const ctx = { waitUntil() {} };

const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".ico": "image/x-icon", ".txt": "text/plain", ".webmanifest": "application/manifest+json" };

createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  let p = url.pathname;

  // Switch which rider you are, without a login: /__be?slug=cole. Everything
  // else about accounts is off — DEV_AS above means you arrive already signed
  // in, so there is nothing to sign into.
  if (p === "/__be") {
    const slug = (url.searchParams.get("slug") || "carter").toLowerCase();
    const known = db.prepare("SELECT slug FROM users WHERE slug = ?").get(slug);
    if (!known) {
      res.writeHead(404, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "no rider called " + slug })); return;
    }
    env.DEV_AS = slug;
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, slug })); return;
  }

  if (p.startsWith("/api/") || p.startsWith("/avatars/")) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await worker.fetch(new Request("https://coasterhub.org" + req.url, {
      method: req.method, headers: req.headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    }), env, ctx);
    const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
    // The browser is on http://127.0.0.1, which silently drops a Secure cookie
    // — and then nothing you do stays signed in.
    if (h["set-cookie"]) h["set-cookie"] = h["set-cookie"].replace(/; Secure/i, "");
    res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer())); return;
  }

  // The same rewrites _redirects does, so a pretty URL behaves here as it will
  // live. Keep the two in step: a route that works only in one of them is worse
  // than a route that works in neither.
  if (p === "/sources/review") p = "/sources-review.html";
  if (p === "/qc/models") p = "/qc-models.html";
  // A park page, and a coaster at it. Two placeholders where the rider rules
  // have one, and the longer match has to be tested first for the same reason
  // it is listed first in _redirects.
  const pk = p.match(/^\/park\/([^/]+)(?:\/([^/]+))?\/?$/);
  if (pk) p = pk[2] ? "/coaster.html" : "/park.html";
  // A maker, and the list of them.
  if (p === "/manufacturers" || /^\/manufacturer\/[^/]+(\/[^/]+)?\/?$/.test(p)) p = "/manufacturer.html";
  if (/^\/category\/[^/]+\/?$/.test(p)) p = "/manufacturer.html";
  if (p === "/locations" || /^\/location\/[^/]+\/?$/.test(p)) p = "/location.html";
  const m = p.match(/^\/user\/[^/]+(\/.*)?$/);
  if (m) p = m[1] && m[1] !== "/" ? m[1] : "/profile";
  if (p === "/") p = "/index.html";
  if (!extname(p)) p += ".html";

  const file = join(FILES, p);
  if (!file.startsWith(FILES) || !existsSync(file)) {
    // The Worker answers a page address that is nothing with 404.html.
    if (extname(p) === ".html" && !extname(url.pathname)) { res.writeHead(404, { "content-type": "text/html" }).end(readFileSync(join(ROOT, "404.html"))); return; }
    res.writeHead(404).end("not found"); return; }
  res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream",
                       "cache-control": "no-store" });
  let out = readFileSync(file);
  if (extname(p) === ".html" && env.DEV_AS && SKIN) {
    const html = String(out);
    if (html.includes("</head>")) out = Buffer.from(html.replace("</head>", DEV_SKIN + "</head>"));
  }
  res.end(out);
}).listen(PORT, () => {
  console.log("\n  Coaster Hub, locally:  http://127.0.0.1:" + PORT);
  console.log("  database:              " + DB_FILE + (FRESH ? "  (fresh)" : ""));
  console.log("  admin password:        " + PW + "   (for /edit)");
  console.log("  signed in as:          " + env.DEV_AS + "  (admin, no login needed)");
  console.log("\n  Be somebody else:      /__be?slug=cole");
  console.log("\n  --fresh wipes the database and reseeds from the repo's JSON.\n");
});
