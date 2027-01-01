#!/usr/bin/env node
/* Endpoint tests for the ride-log API in worker.js.
 *
 * Runs the REAL worker router against node:sqlite standing in for D1 — no
 * network, no wrangler, no npm install. Covers auth, validation (a bad batch
 * must write nothing), the write paths for both rider modes, delete, and a
 * regression pass over the endpoints the rest of the site depends on.
 *
 * Usage (worker.js uses `export default` but the repo has no "type":"module",
 * so it has to be imported under an .mjs name):
 *
 *   cp worker.js /tmp/worker.mjs && node tools/test-rides-api.mjs
 *
 * Don't "fix" that by adding "type":"module" to a package.json — wrangler is
 * happy as-is and changing it risks the deploy.
 */
import { DatabaseSync } from "node:sqlite";
import { readFile, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PW = "test-password";

// The tables the older migrations made are written out longhand in freshDb();
// this one is applied from the file Carter pastes into the D1 console, so what
// the tests run against is literally what production got. If the file stops
// being valid SQLite, or stops making the shape the Worker queries, these tests
// fail rather than the site does.
const MIGRATION_010 = readFileSync(join(ROOT, "migrations", "010-follows.sql"), "utf8");
const MIGRATION_012 = readFileSync(join(ROOT, "migrations", "012-clone-groups.sql"), "utf8");
const MIGRATION_013 = readFileSync(join(ROOT, "migrations", "013-rider-categories.sql"), "utf8");
const MIGRATION_015 = readFileSync(join(ROOT, "migrations", "015-category-triage.sql"), "utf8");
const MIGRATION_017 = readFileSync(join(ROOT, "migrations", "017-model-triage.sql"), "utf8");
const MIGRATION_023 = readFileSync(join(ROOT, "migrations", "023-same-ride.sql"), "utf8");
const MIGRATION_084 = readFileSync(join(ROOT, "migrations", "084-reports-blocks.sql"), "utf8");
const MIGRATION_085 = readFileSync(join(ROOT, "migrations", "085-push-tokens.sql"), "utf8");
const MIGRATION_087 = readFileSync(join(ROOT, "migrations", "087-recaps.sql"), "utf8");
const MIGRATION_046 = readFileSync(join(ROOT, "migrations", "046-relocation-skipped.sql"), "utf8");

// ---- D1 shim over node:sqlite ---------------------------------------------
// D1 rejects a statement with more bound parameters than SQLite's compiled-in
// limit ("too many SQL variables"). node:sqlite's own limit is far higher, so
// without this the shim happily runs queries the real database refuses — which
// is exactly how an unchunked `IN (?,?,…)` shipped and broke Save on a ranking
// past 100 rides. Enforce D1's ceiling so that class of bug fails here first.
const D1_MAX_VARS = 100;
class Stmt {
  constructor(db, sql) { this.db = db; this.sql = sql; this.args = []; }
  bind(...a) {
    if (a.length > D1_MAX_VARS) {
      throw new Error("D1_ERROR: too many SQL variables (" + a.length + " > " + D1_MAX_VARS + ")");
    }
    this.args = a; return this;
  }
  async all() { return { results: this.db.prepare(this.sql).all(...this.args) }; }
  async first() { const r = this.db.prepare(this.sql).get(...this.args); return r === undefined ? null : r; }
  // Mirror D1's result shape, including meta.changes — addRides counts what was
  // actually written from it, and a shim that returned {} let a real bug
  // ("Added 0 coasters") pass unnoticed.
  async run() {
    const r = this.db.prepare(this.sql).run(...this.args);
    return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
}
class FakeD1 {
  constructor(db) { this.db = db; }
  prepare(sql) { return new Stmt(this.db, sql); }
  async batch(stmts) { const out = []; for (const s of stmts) out.push(await s.run()); return out; }
}
// The real D1 is a network hop away, so requests that start together all do
// their reads before any of them writes. The shim above answers instantly and
// hides that; this one yields a tick before every query, so a race between
// concurrent requests can actually happen in a test.
class SlowD1 extends FakeD1 {
  prepare(sql) {
    const st = super.prepare(sql), tick = () => new Promise((r) => setTimeout(r, 0));
    for (const m of ["all", "first", "run"]) { const f = st[m].bind(st); st[m] = async (...a) => { await tick(); return f(...a); }; }
    return st;
  }
}

function freshDb() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE coasters (id INTEGER PRIMARY KEY, name TEXT, park TEXT, type TEXT, manu TEXT,
      model TEXT, h REAL, s REAL, l REAL, inv INTEGER, dur INTEGER, laps INTEGER, yr INTEGER,
      opened TEXT, openedPrec TEXT, closed TEXT, closedPrec TEXT);
    CREATE TABLE parks (name TEXT PRIMARY KEY, lat REAL, lon REAL, region TEXT);
    CREATE TABLE users (slug TEXT PRIMARY KEY, name TEXT, mode TEXT, email TEXT, created TEXT,
      bio TEXT, avatar TEXT);
    CREATE TABLE rides (id INTEGER PRIMARY KEY AUTOINCREMENT, user_slug TEXT NOT NULL,
      coaster_id INTEGER NOT NULL, d TEXT);
    CREATE TABLE rankings (user_slug TEXT NOT NULL, coaster_id INTEGER NOT NULL,
      pos INTEGER NOT NULL, PRIMARY KEY (user_slug, coaster_id));
    CREATE TABLE coaster_aliases (coaster_id INTEGER NOT NULL, former_name TEXT NOT NULL,
      note TEXT, added TEXT, UNIQUE(coaster_id, former_name));
    CREATE TABLE park_aliases (park TEXT NOT NULL, former_name TEXT NOT NULL PRIMARY KEY,
      note TEXT, added TEXT);
    CREATE TABLE activity (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT,
      kind TEXT NOT NULL, subject TEXT, n INTEGER, detail TEXT);
    -- Accounts. Kept in step with migrations/003-accounts.sql by hand, like every
    -- other table here; the migration is the source of truth for production.
    CREATE TABLE accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL,
      pw TEXT NOT NULL, slug TEXT, is_admin INTEGER NOT NULL DEFAULT 0,
      created TEXT NOT NULL, seen TEXT);
    CREATE UNIQUE INDEX accounts_email ON accounts(lower(email));
    CREATE UNIQUE INDEX accounts_slug ON accounts(slug) WHERE slug IS NOT NULL;
    CREATE TABLE sessions (token TEXT PRIMARY KEY, account INTEGER NOT NULL,
      created TEXT NOT NULL, expires TEXT NOT NULL, via INTEGER);
    CREATE TABLE account_links (account INTEGER PRIMARY KEY, grp INTEGER NOT NULL, added TEXT NOT NULL);
    CREATE TABLE invites (code TEXT PRIMARY KEY, slug TEXT NOT NULL, created TEXT NOT NULL, used TEXT);
    CREATE TABLE resets (token TEXT PRIMARY KEY, account INTEGER NOT NULL, created TEXT NOT NULL,
      expires TEXT NOT NULL, used TEXT);
    INSERT INTO coasters (id,name,park,type) VALUES
      (1,'Steel Vengeance','Cedar Point','Steel'),
      (2,'Millennium Force','Cedar Point','Steel'),
      (3,'Blue Streak','Cedar Point','Wood');
    INSERT INTO parks (name,lat,lon,region) VALUES ('Cedar Point',41.483,-82.683,'Ohio, US');
    INSERT INTO users (slug,name,mode) VALUES ('carter','Carter','rides'),('cole','Cole','rides'),('max','Max','rides');
    -- Carter has a real dated log with a re-ride; Cole has one dated credit;
    -- Max's is undated, the shape a list ticked off from memory leaves behind.
    INSERT INTO rides (user_slug,coaster_id,d) VALUES
      ('carter',1,'2024-06-01'),('carter',1,'2024-06-01'),('carter',2,'2024-06-02'),
      ('cole',1,'2023-05-05'),('max',1,NULL);
  `);
  // Twice, because the file claims to be re-runnable and a migration that is
  // not is a bad afternoon in the D1 console.
  db.exec(MIGRATION_010);
  db.exec(MIGRATION_010);
  db.exec(MIGRATION_012);
  db.exec(MIGRATION_012);
  db.exec(MIGRATION_013);
  db.exec(MIGRATION_013);
  db.exec(MIGRATION_015);
  db.exec(MIGRATION_015);
  db.exec(MIGRATION_023);
  db.exec(MIGRATION_023);
  db.exec(MIGRATION_084);
  db.exec(MIGRATION_084);
  db.exec(MIGRATION_085);
  db.exec(MIGRATION_085);
  db.exec(MIGRATION_087);
  db.exec(MIGRATION_087);
  return db;
}

// Without migration 012, for the window between this Worker deploying and the
// migration being run.
function dbWithoutClones() {
  const db = freshDb();
  db.exec("DROP TABLE clone_members");
  db.exec("DROP TABLE clone_groups");
  return db;
}

// Without migration 013, for the same window.
function dbWithoutRiderCats() {
  const db = freshDb();
  db.exec("DROP TABLE rider_category_members");
  db.exec("DROP TABLE rider_categories");
  db.exec("DROP TABLE category_prefs");
  return db;
}

// The same database WITHOUT migration 010, for the window between this Worker
// deploying and the migration being run.
function dbWithoutFollows() {
  const db = freshDb();
  db.exec("DROP TABLE follows");
  return db;
}

// ---- harness ---------------------------------------------------------------
let worker, pass = 0, fail = 0;
const ctx = { waitUntil() {} };

async function call(db, method, path, { body, token, cookie, ip, env: extra } = {}) {
  const headers = {};
  if (token) headers["x-admin-token"] = token;
  if (cookie) headers["cookie"] = cookie;
  if (ip) headers["CF-Connecting-IP"] = ip;
  if (body !== undefined) headers["content-type"] = "application/json";
  const req = new Request("https://coasterhub.org" + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const env = Object.assign({ DB: new FakeD1(db), ADMIN_PASSWORD: PW }, extra || {});
  const res = await worker.fetch(req, env, ctx);
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON */ }
  // The name=value pair only, which is what a browser would send back up.
  const set = res.headers.get("set-cookie");
  return { status: res.status, data, setCookie: set, cookie: set ? set.split(";")[0] : null,
           cache: res.headers.get("cache-control") };
}

// Sign up and return the cookie a browser would then be holding.
async function signedUp(db, email, name, password = "riding-things") {
  const r = await call(db, "POST", "/api/auth/signup", { body: { email, name, password } });
  if (r.status !== 200) throw new Error("signup failed: " + JSON.stringify(r.data));
  return r.cookie;
}

// The same request with NO ADMIN_PASSWORD configured, which is the end state
// Carter is heading for: the secret unset, admin accounts the only way in.
async function callNoPassword(db, method, path, { body, cookie } = {}) {
  const headers = {};
  if (cookie) headers["cookie"] = cookie;
  if (body !== undefined) headers["content-type"] = "application/json";
  const req = new Request("https://coasterhub.org" + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const res = await worker.fetch(req, { DB: new FakeD1(db) }, ctx);
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON */ }
  return { status: res.status, data };
}

// Outgoing mail, captured. The worker posts to Resend with the global fetch, so
// tests swap it out: nothing leaves the machine, and the email body becomes
// something to assert on — including the link, which is the only place the
// reset token is ever visible.
const OUTBOX = [];
async function callMail(db, method, path, { body, cookie, noKey } = {}) {
  const headers = {};
  if (cookie) headers["cookie"] = cookie;
  if (body !== undefined) headers["content-type"] = "application/json";
  const req = new Request("https://coasterhub.org" + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, init) => {
    OUTBOX.push({ url: String(u), body: JSON.parse(init.body), auth: init.headers.Authorization });
    return new Response(JSON.stringify({ id: "test" }), { status: 200 });
  };
  try {
    const env = { DB: new FakeD1(db), ADMIN_PASSWORD: PW };
    if (!noKey) env.RESEND_API_KEY = "re_test_key";
    const res = await worker.fetch(req, env, ctx);
    let data = null;
    try { data = await res.json(); } catch { /* non-JSON */ }
    const set = res.headers.get("set-cookie");
    return { status: res.status, data, cookie: set ? set.split(";")[0] : null };
  } finally { globalThis.fetch = realFetch; }
}
const linkToken = (mail) => (String(mail.body.text).match(/\?reset=([0-9a-f]{64})/) || [])[1];

// R2 stand-in. The real binding is three methods for our purposes, and holding
// the objects in a Map means the tests can assert that a replaced picture is
// actually deleted rather than quietly accumulating.
function fakeR2() {
  const store = new Map();
  return {
    store,
    async put(key, body, opts) { store.set(key, { body, opts }); },
    async get(key) {
      if (!store.has(key)) return null;
      const o = store.get(key);
      return { body: o.body, httpMetadata: o.opts && o.opts.httpMetadata };
    },
    async delete(key) { store.delete(key); },
  };
}

// A call carrying a binary body and an R2 binding, for the avatar routes.
async function callBin(db, method, path, { body, type, cookie, bucket } = {}) {
  const headers = {};
  if (cookie) headers["cookie"] = cookie;
  if (type) headers["content-type"] = type;
  const req = new Request("https://coasterhub.org" + path, { method, headers, body });
  const env = { DB: new FakeD1(db), ADMIN_PASSWORD: PW };
  if (bucket !== null) env.AVATARS = bucket || fakeR2();
  const res = await worker.fetch(req, env, ctx);
  let data = null;
  try { data = await res.json(); } catch { /* an image comes back, not JSON */ }
  return { status: res.status, data, res, env };
}

function check(name, cond, detail) {
  if (cond) { pass++; console.log("  ok   " + name); }
  else { fail++; console.log("  FAIL " + name + (detail ? "  -> " + detail : "")); }
}
const rows = (db, sql, ...v) => db.prepare(sql).all(...v);

// ---- tests -----------------------------------------------------------------
async function main() {
  const tmp = join(tmpdir(), "coasterhub-worker-test.mjs");
  await writeFile(tmp, await readFile(join(ROOT, "worker.js"), "utf8"));
  worker = (await import("file://" + tmp)).default;

  console.log("\nGET /api/rides/:slug");
  {
    const db = freshDb();
    const r = await call(db, "GET", "/api/rides/carter");
    check("returns every ride with a row id", r.status === 200
      && r.data.rides.length === 3 && r.data.rides.every(x => Number.isInteger(x.i)), JSON.stringify(r.data));
    check("carries user name", r.data.user === "Carter");
    check("no mode field — there is only one shape now", r.data.mode === undefined);

    const c = await call(db, "GET", "/api/rides/cole");
    check("a dated credit is just a ride with a date",
      c.status === 200 && c.data.rides[0].c === 1 && c.data.rides[0].d === "2023-05-05"
      && Number.isInteger(c.data.rides[0].i), JSON.stringify(c.data));

    const m = await call(db, "GET", "/api/rides/max");
    check("an undated credit comes back with d null, not dropped",
      m.data.rides.length === 1 && m.data.rides[0].c === 1 && m.data.rides[0].d === null,
      JSON.stringify(m.data));

    const x = await call(db, "GET", "/api/rides/nobody");
    check("unknown rider 404s", x.status === 404);
  }

  console.log("\nPOST /api/rides — auth + validation");
  {
    const db = freshDb();
    const before = rows(db, "SELECT * FROM rides").length;
    let r = await call(db, "POST", "/api/rides", { body: { user: "carter", d: "2026-07-28", entries: [{ c: 1, n: 1 }] } });
    check("no token -> 401", r.status === 401);
    r = await call(db, "POST", "/api/rides", { token: "wrong", body: { user: "carter", d: "2026-07-28", entries: [{ c: 1, n: 1 }] } });
    check("wrong token -> 401", r.status === 401);
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "carter", d: "07/28/2026", entries: [{ c: 1, n: 1 }] } });
    check("bad date -> 400", r.status === 400);
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "carter", d: "2026-07-28", entries: [] } });
    check("empty entries -> 400", r.status === 400);
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "nope", d: "2026-07-28", entries: [{ c: 1, n: 1 }] } });
    check("unknown rider -> 400", r.status === 400);
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "carter", d: "2026-07-28", entries: [{ c: 1, n: 1 }, { c: 9999, n: 1 }] } });
    check("unknown coaster id -> 400", r.status === 400);
    {
      const y = new Date().getUTCFullYear(), d9 = freshDb();
      d9.exec("INSERT INTO coasters (id,name,park,type,yr,opened,openedPrec) VALUES (801,'Soon','P','Steel',NULL,NULL,'soon'),(802,'Next','P','Steel'," + (y + 1) + ",'" + (y + 1) + "','year'),(803,'Now','P','Steel'," + y + ",'" + y + "','year')");
      const has = () => rows(d9, "SELECT coaster_id c FROM rides WHERE user_slug='carter' AND coaster_id > 800 ORDER BY 1").map(x => x.c).join();
      const put = (m, p, body) => call(d9, m, p, { token: PW, body: { user: "carter", ...body } });
      let q = await put("POST", "/api/rides", { d: null, entries: [{ c: 801 }] });
      check("a coaster that hasn't opened can't be added", q.status === 400 && has() === "", JSON.stringify(q.data));
      q = await put("POST", "/api/rides", { d: null, bulk: true, entries: [{ c: 801 }, { c: 802 }] });
      check("...an import of only those adds nothing and doesn't fail", q.status === 200 && q.data.added === 0 && has() === "", JSON.stringify(q.data));
      q = await put("POST", "/api/credit", { coaster_id: 802 });
      check("...nor as one credit", q.status === 400 && has() === "");
      q = await put("POST", "/api/rides", { d: null, entries: [{ c: 801 }, { c: 802 }, { c: 803 }] });
      check("...and is left out of a list, while one due this year saves", q.status === 200 && has() === "803", JSON.stringify(q.data) + has());
      q = await put("PUT", "/api/rankings/carter", { order: [801, 803] });
      check("...nor ranked", rows(d9, "SELECT * FROM rankings WHERE coaster_id = 801").length === 0 && has() === "803", JSON.stringify(q.data));
    }
    check("...and the whole batch wrote NOTHING", rows(db, "SELECT * FROM rides").length === before,
      "rides went " + before + " -> " + rows(db, "SELECT * FROM rides").length);
  }

  console.log("\nPOST /api/rides — dated writes (a park day)");
  {
    const db = freshDb();
    const r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "carter", d: "2026-07-28", entries: [{ c: 1, n: 3 }, { c: 3, n: 1 }] } });
    check("one row per lap", rows(db, "SELECT * FROM rides WHERE d='2026-07-28'").length === 4);
    check("reports added + new grand total", r.data.added === 4 && r.data.total === 7, JSON.stringify(r.data));
    check("echoes the date", r.data.date === "2026-07-28");

    await call(db, "POST", "/api/rides", { token: PW, body: { user: "carter", d: "2026-07-29", entries: [{ c: 2, n: 500 }] } });
    check("laps clamp at 200", rows(db, "SELECT * FROM rides WHERE d='2026-07-29'").length === 200);
    await call(db, "POST", "/api/rides", { token: PW, body: { user: "carter", d: "2026-07-30", entries: [{ c: 2, n: 0 }] } });
    check("laps below 1 become 1", rows(db, "SELECT * FROM rides WHERE d='2026-07-30'").length === 1);
  }

  console.log("\nPOST /api/rides — undated writes (a list ticked off)");
  {
    const db = freshDb();
    let r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "cole", d: null, entries: [{ c: 2, n: 1 }, { c: 3, n: 1 }] } });
    check("d:null is accepted, not treated as a bad date", r.status === 200, JSON.stringify(r.data));
    check("one undated row per coaster",
      rows(db, "SELECT * FROM rides WHERE user_slug='cole' AND d IS NULL").length === 2);
    check("reports what it wrote and the new credit count",
      r.data.added === 2 && r.data.credits === 3, JSON.stringify(r.data));
    check("echoes a null date", r.data.date === null);

    // "I have ridden this" is not a second ride. Ticking the same coaster
    // again must add nothing, whether it was already ticked or already logged.
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "cole", d: null, entries: [{ c: 2, n: 1 }] } });
    check("re-ticking an undated coaster adds nothing",
      r.data.added === 0 && rows(db, "SELECT * FROM rides WHERE user_slug='cole'").length === 3, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "cole", d: null, entries: [{ c: 1, n: 1 }] } });
    check("ticking a coaster you already have DATED rides on adds nothing",
      r.data.added === 0 && rows(db, "SELECT * FROM rides WHERE user_slug='cole'").length === 3, JSON.stringify(r.data));

    // laps are unknown when undated, so a count must not multiply rows
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "max", d: null, entries: [{ c: 2, n: 9 }] } });
    check("a lap count on an undated entry still writes one row",
      r.data.added === 1 && rows(db, "SELECT * FROM rides WHERE user_slug='max' AND coaster_id=2").length === 1);

    // an undated rider can still log a real day afterwards
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "max", d: "2026-07-28", entries: [{ c: 1, n: 2 }] } });
    check("a dated day on top of an undated credit adds real rides",
      r.data.added === 2 && rows(db, "SELECT * FROM rides WHERE user_slug='max'").length === 4, JSON.stringify(r.data));
    check("...and the credit count does not double-count that coaster", r.data.credits === 2, JSON.stringify(r.data));

    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "carter", d: "07/28/2026", entries: [{ c: 1, n: 1 }] } });
    check("a MALFORMED date is still rejected (null is not a free pass)", r.status === 400);

    // `extra` (/welcome's ride-count estimate): that many more undated rows,
    // on top of the credit, whether or not the credit row was new.
    db.exec("INSERT INTO coasters (id,name,park,type) VALUES (94,'X1','Cedar Point','Steel'),(95,'X2','Cedar Point','Steel'),(96,'X3','Cedar Point','Steel')");
    const before = rows(db, "SELECT * FROM rides WHERE user_slug='cole' AND coaster_id=94").length;
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "cole", d: null, entries: [{ c: 94, extra: 4 }] } });
    check("extra on a new undated credit writes the credit plus the extra rides",
      r.status === 200 && rows(db, "SELECT * FROM rides WHERE user_slug='cole' AND coaster_id=94").length === before + 5, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "cole", d: "2026-07-01", entries: [{ c: 95, n: 1 }] } });
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "cole", d: null, entries: [{ c: 95, extra: 2 }] } });
    check("a dated first ride plus an undated estimate: one dated row, the rest undated",
      rows(db, "SELECT * FROM rides WHERE user_slug='cole' AND coaster_id=95 AND d='2026-07-01'").length === 1
      && rows(db, "SELECT * FROM rides WHERE user_slug='cole' AND coaster_id=95 AND d IS NULL").length === 2);
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "cole", d: null, entries: [{ c: 96, extra: 99999 }] } });
    check("extra is clamped", rows(db, "SELECT * FROM rides WHERE user_slug='cole' AND coaster_id=96").length === 501);

    // /import (2026-12-24): one bulk call carrying each entry's own day.
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "max", d: null, bulk: true, entries: [
      { c: 94, d: "2025-05-01", n: 2 }, { c: 94, d: "2025-05-02", n: 1 }, { c: 95, d: null, n: 1, extra: 3 }, { c: 94, d: null, n: 1, extra: 4 }] } });
    check("a bulk call writes each entry on its own day, and the undated ones without",
      r.data.added === 11 && rows(db, "SELECT * FROM rides WHERE user_slug='max' AND coaster_id=94 AND d='2025-05-01'").length === 2
      && rows(db, "SELECT * FROM rides WHERE user_slug='max' AND coaster_id=94 AND d IS NULL").length === 4
      && rows(db, "SELECT * FROM rides WHERE user_slug='max' AND coaster_id=95 AND d IS NULL").length === 4, JSON.stringify(r.data));
    const imp = rows(db, "SELECT * FROM activity WHERE kind='import' AND actor='max'");
    check("...as one feed line with both days", imp.length === 1 && JSON.parse(imp[0].detail).days.join() === "2025-05-01,2025-05-02", JSON.stringify(imp));
    // 2026-12-26: an import of 149 stopped at exactly 90, a batch's worth. It is one step now.
    {
      const many = Array.from({ length: 260 }, (_, i) => 900001 + i);
      for (const c of many) db.prepare("INSERT INTO coasters (id, name, park) VALUES (?, ?, 'Big List Park')").run(c, "Big " + c);
      db.prepare("INSERT OR IGNORE INTO users (slug, name) VALUES ('biglist', 'Big List')").run();
      r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "biglist", d: null, bulk: true, entries:
        many.map(c => ({ c, d: null, n: 1 })).concat([{ c: many[0], d: null, n: 1 }]) } });
      check("a long import goes in whole, a repeat counted once", r.status === 200 && r.data.added === many.length
        && rows(db, "SELECT * FROM rides WHERE user_slug = 'biglist'").length === many.length, JSON.stringify(r.data));
      r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "biglist", d: null, bulk: true, entries: many.map(c => ({ c, d: null, n: 1 })) } });
      check("...and sending it again adds nothing", r.status === 200 && r.data.added === 0);
      r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "biglist", d: null, bulk: true, entries:
        many.map(c => ({ c, d: "2025-05-01", n: 15 })) } });
      check("...and 3,900 dated rides go in at once", r.status === 200 && r.data.added === 3900, JSON.stringify(r.data));
      for (const x of ["rides", "users"]) db.prepare("DELETE FROM " + x + " WHERE " + (x === "rides" ? "user_slug" : "slug") + " = 'biglist'").run();
      db.prepare("DELETE FROM activity WHERE actor = 'biglist'").run();
      db.prepare("DELETE FROM coasters WHERE id > 900000").run();
    }
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "max", d: null, bulk: true, entries: [{ c: 94, d: "5/1/2025", n: 1 }] } });
    check("...and a malformed day on an entry is refused", r.status === 400);
  }

  console.log("\nDELETE /api/ride");
  {
    const db = freshDb();
    const id = db.prepare("SELECT id FROM rides ORDER BY id LIMIT 1").get().id;
    let r = await call(db, "DELETE", "/api/ride", { body: { i: id } });
    check("no token -> 401", r.status === 401);
    check("...and the ride still exists", rows(db, "SELECT * FROM rides WHERE user_slug='carter'").length === 3);
    r = await call(db, "DELETE", "/api/ride", { token: PW, body: { i: id } });
    check("deletes the row and reports the new totals", r.status === 200
      && r.data.rides === 2 && r.data.credits === 2
      && rows(db, "SELECT * FROM rides WHERE user_slug='carter'").length === 2, JSON.stringify(r.data));
    r = await call(db, "DELETE", "/api/ride", { token: PW, body: { i: 99999 } });
    check("unknown ride id -> 404", r.status === 404);
  }

  // Changing a day after the fact. The fixture gives carter two laps on coaster
  // 1 on 2024-06-01 and one on coaster 2 on 2024-06-02.
  console.log("\nPUT /api/day");
  {
    const db = freshDb();
    const before = rows(db, "SELECT id FROM rides WHERE user_slug='carter' AND d='2024-06-01' ORDER BY id").map(r => r.id);
    let r = await call(db, "PUT", "/api/day", { body: { user: "carter", d: "2024-06-01", entries: [{ c: 1, n: 1 }] } });
    check("no token -> 401", r.status === 401);
    check("...and nothing changed", rows(db, "SELECT * FROM rides WHERE user_slug='carter'").length === 3);

    // Laps down: 2 -> 1. The row that goes is the NEWER one; the older keeps its id.
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "carter", d: "2024-06-01", entries: [{ c: 1, n: 1 }] } });
    let left = rows(db, "SELECT id FROM rides WHERE user_slug='carter' AND d='2024-06-01' ORDER BY id").map(x => x.id);
    check("laps down deletes the newer row and keeps the older one",
      r.status === 200 && r.data.removed === 1 && r.data.added === 0 && left.length === 1 && left[0] === before[0],
      JSON.stringify({ data: r.data, before, left }));
    check("...and reports the new totals", r.data.rides === 2 && r.data.credits === 2, JSON.stringify(r.data));

    // Laps up: 1 -> 3, plus a coaster the day did not have. The surviving row keeps its id.
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "carter", d: "2024-06-01", entries: [{ c: 1, n: 3 }, { c: 3, n: 1 }] } });
    const day = rows(db, "SELECT id, coaster_id FROM rides WHERE user_slug='carter' AND d='2024-06-01' ORDER BY id");
    check("laps up inserts the difference and a new coaster comes onto the day",
      r.status === 200 && r.data.added === 3 && r.data.removed === 0
      && day.filter(x => x.coaster_id === 1).length === 3 && day.filter(x => x.coaster_id === 3).length === 1,
      JSON.stringify({ data: r.data, day }));
    check("...the row that was there is still the same row", day[0].id === before[0], JSON.stringify(day));

    // A coaster left out of `entries` comes off the day entirely.
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "carter", d: "2024-06-01", entries: [{ c: 1, n: 3 }] } });
    check("a coaster left out is removed from the day",
      r.status === 200 && r.data.removed === 1
      && rows(db, "SELECT * FROM rides WHERE user_slug='carter' AND d='2024-06-01' AND coaster_id=3").length === 0,
      JSON.stringify(r.data));

    // Moving the day: same rows, new date, ids untouched.
    const ids = rows(db, "SELECT id FROM rides WHERE user_slug='carter' AND d='2024-06-01' ORDER BY id").map(x => x.id);
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "carter", d: "2024-06-01", to: "2024-06-05", entries: [{ c: 1, n: 3 }] } });
    const movedIds = rows(db, "SELECT id FROM rides WHERE user_slug='carter' AND d='2024-06-05' ORDER BY id").map(x => x.id);
    check("moving the day is an UPDATE: the same rows, on the new date",
      r.status === 200 && r.data.moved === true && movedIds.length === 3 && movedIds.join() === ids.join()
      && rows(db, "SELECT * FROM rides WHERE user_slug='carter' AND d='2024-06-01'").length === 0,
      JSON.stringify({ data: r.data, ids, movedIds }));
    // Moving onto a date that already has rides merges the two days.
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "carter", d: "2024-06-05", to: "2024-06-02", entries: [{ c: 1, n: 3 }] } });
    check("moving onto an existing day merges into it",
      r.status === 200 && rows(db, "SELECT * FROM rides WHERE user_slug='carter' AND d='2024-06-02'").length === 4,
      JSON.stringify(r.data));

    // An empty day, with nowhere to move to, is a removed day.
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "carter", d: "2024-06-02", entries: [] } });
    check("empty entries removes the day",
      r.status === 200 && r.data.removed === 4 && rows(db, "SELECT * FROM rides WHERE user_slug='carter'").length === 0,
      JSON.stringify(r.data));

    // The feed knows.
    const acts = rows(db, "SELECT kind, actor, n, detail FROM activity WHERE kind='day_edited' ORDER BY id");
    check("every change wrote a day_edited row", acts.length === 6 && acts.every(a => a.actor === "carter"),
      JSON.stringify(acts));
    check("...carrying what moved", JSON.parse(acts[4].detail).to === "2024-06-02" && JSON.parse(acts[0].detail).removed === 1,
      JSON.stringify(acts.map(a => a.detail)));

    // Refusals.
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "carter", d: "2024-06-01", entries: [{ c: 1, n: 1 }] } });
    check("a day with no rides -> 404", r.status === 404);
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "cole", d: "05/05/2023", entries: [{ c: 1, n: 1 }] } });
    check("a malformed date -> 400", r.status === 400);
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "cole", d: "2023-05-05", to: "next tuesday", entries: [{ c: 1, n: 1 }] } });
    check("a malformed target date -> 400", r.status === 400);
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "cole", d: "2023-05-05", entries: [{ c: 999, n: 1 }] } });
    check("an unknown coaster -> 400", r.status === 400);
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "cole", d: "2023-05-05" } });
    check("missing entries -> 400, and does not empty the day", r.status === 400
      && rows(db, "SELECT * FROM rides WHERE user_slug='cole'").length === 1);
  }

  // "Split by park" (2026-12-27): one day at several parks, each to its own date.
  console.log("\nPUT /api/day, split by park");
  {
    const db = freshDb();
    db.exec("ALTER TABLE rides ADD COLUMN about TEXT");
    db.exec("INSERT INTO coasters (id,name,park,type) VALUES (11,'A','P1','Steel'),(12,'B','P2','Steel'),(13,'C','P3','Steel'),(14,'D','P4','Steel'),(15,'E','P5','Steel')");
    db.exec("INSERT INTO rides (user_slug,coaster_id,d) SELECT 'cole', c.id, '2026-06-01' FROM coasters c, (SELECT 1 UNION ALL SELECT 2) WHERE c.id BETWEEN 11 AND 15");
    db.exec("INSERT INTO rides (user_slug,coaster_id,d) VALUES ('max',11,'2026-06-01'),('cole',11,'2025-01-01')");
    db.exec(`INSERT INTO activity (at,actor,kind,subject,n,detail) VALUES ('2026-06-01T10:00:00Z','cole','rides','P1',2,'{"rides":2,"date":"2026-06-01"}'),('2026-06-01T10:00:00Z','max','rides','P1',1,'{"rides":1,"date":"2026-06-01"}')`);
    const all = () => rows(db, "SELECT id, user_slug, coaster_id, d, about FROM rides ORDER BY id"), was = all();
    const put = (split, extra) => call(db, "PUT", "/api/day", { token: PW, body: { user: "cole", d: "2026-06-01", split }, ...extra });
    let r = await call(db, "PUT", "/api/day", { body: { user: "cole", d: "2026-06-01", split: [{ park: "P1", to: null }] } });
    check("split without a login -> 401", r.status === 401);
    for (const [what, split] of [["a made-up date", [{ park: "P1", to: "2024-02-31" }]], ["a future date", [{ park: "P1", to: "2099" }]], ["one bad park among good ones", [{ park: "P1", to: "2024" }, { park: "Nope", to: "2024" }]],
      ["a park twice", [{ park: "P1", to: "2024" }, { park: "P1", to: "2023" }]], ["nothing to move", [{ park: "P1", to: "2026-06-01" }]]]) {
      r = await put(split);
      check("split refuses " + what + " and changes nothing", r.status >= 400 && r.status < 500 && JSON.stringify(all()) === JSON.stringify(was), JSON.stringify(r.data));
    }
    r = await put([{ park: "P1", to: "2024-07-04" }, { park: "P2", to: "2019-06" }, { park: "P3", to: "2018" }, { park: "P4", to: null }]);
    const now = all(), at = (c) => now.filter(x => x.user_slug === "cole" && x.coaster_id === c && x.d !== "2025-01-01").map(x => x.d + "/" + x.about).join();
    check("each park goes to its own date, month, year or none", r.status === 200 && r.data.moved === 8 && r.data.left === 2
      && at(11) === "2024-07-04/null,2024-07-04/null" && at(12) === "null/2019-06,null/2019-06" && at(13) === "null/2018,null/2018" && at(14) === "null/null,null/null" && at(15) === "2026-06-01/null,2026-06-01/null",
      JSON.stringify({ data: r.data, now }));
    check("...the same rows, none added or lost, nobody else's touched", now.map(x => x.id + x.user_slug + x.coaster_id).join() === was.map(x => x.id + x.user_slug + x.coaster_id).join()
      && now.find(x => x.user_slug === "max" && x.coaster_id === 11).d === "2026-06-01" && now.some(x => x.d === "2025-01-01"));
    const lines = rows(db, "SELECT actor, detail FROM activity WHERE kind='rides' ORDER BY id").map(x => JSON.parse(x.detail).date);
    check("...and that park's feed line follows it, only theirs", lines.join() === "2024-07-04,2026-06-01", JSON.stringify(lines));
  }

  console.log("\nDELETE /api/coaster/:id + usage");
  {
    const db = freshDb();
    // coaster 3 is ridden by nobody in the fixture; 1 is held by carter and cole
    let u = await call(db, "GET", "/api/coaster/3/usage");
    check("usage reports an unheld coaster as empty",
      u.status === 200 && u.data.riders.length === 0 && u.data.rides === 0, JSON.stringify(u.data));
    u = await call(db, "GET", "/api/coaster/1/usage");
    // carter 2 dated + cole 1 dated + max 1 UNDATED. An undated row is still a
    // rider holding the coaster, so it has to count here — miss that and the
    // delete guard would happily strip Max's credit.
    check("usage names every rider and their ride count, undated included",
      u.data.riders.length === 3 && u.data.rides === 4
      && u.data.riders.find(r => r.slug === "carter").rides === 2
      && u.data.riders.find(r => r.slug === "max").rides === 1, JSON.stringify(u.data));
    check("usage 404s for an unknown coaster", (await call(db, "GET", "/api/coaster/9999/usage")).status === 404);

    let r = await call(db, "DELETE", "/api/coaster/3");
    check("no token -> 401", r.status === 401);
    check("...and the coaster survives", rows(db, "SELECT * FROM coasters WHERE id=3").length === 1);

    r = await call(db, "DELETE", "/api/coaster/9999", { token: PW });
    check("unknown coaster -> 404", r.status === 404);

    // The important one: deleting must never quietly take a credit off someone.
    r = await call(db, "DELETE", "/api/coaster/1", { token: PW });
    check("a coaster riders still hold -> 409", r.status === 409, JSON.stringify(r.data));
    check("...and the 409 says who, so the UI can name them",
      r.data.riders.length === 3 && r.data.rides === 4 && /merge/i.test(r.data.error), JSON.stringify(r.data));
    check("...and nothing was deleted", rows(db, "SELECT * FROM coasters WHERE id=1").length === 1
      && rows(db, "SELECT * FROM rides WHERE coaster_id=1").length === 4);

    r = await call(db, "DELETE", "/api/coaster/3", { token: PW });
    check("an unheld coaster deletes", r.status === 200 && r.data.deleted === 3, JSON.stringify(r.data));
    check("...and is gone", rows(db, "SELECT * FROM coasters WHERE id=3").length === 0);
    check("...while every ride row is untouched", rows(db, "SELECT * FROM rides").length === 5);

    // ?dropRides=1 — the one exception to the guard: something on the list that
    // is not a roller coaster (Berserker, Tiki Twirl — Carter, 2026-09-21).
    // The rides go with it, so does everything keyed by it, and the activity
    // row names whose count changed and by how much.
    const db2 = freshDb();
    db2.prepare("INSERT INTO rankings (user_slug, coaster_id, pos) VALUES ('carter', 1, 1)").run();
    r = await call(db2, "DELETE", "/api/coaster/1?dropRides=1");
    check("dropRides without a token -> 401, and nothing moved", r.status === 401
      && rows(db2, "SELECT * FROM rides WHERE coaster_id=1").length === 4);
    r = await call(db2, "DELETE", "/api/coaster/1?dropRides=1", { token: PW });
    check("dropRides deletes a held coaster and says what went with it",
      r.status === 200 && r.data.deleted === 1 && r.data.dropped
      && r.data.dropped.riders === 3 && r.data.dropped.rides === 4, JSON.stringify(r.data));
    check("...the coaster, its rides and its ranking row are gone; the other ride is not",
      rows(db2, "SELECT * FROM coasters WHERE id=1").length === 0
      && rows(db2, "SELECT * FROM rides WHERE coaster_id=1").length === 0
      && rows(db2, "SELECT * FROM rides").length === 1
      && rows(db2, "SELECT * FROM rankings WHERE coaster_id=1").length === 0);
    const act = rows(db2, "SELECT * FROM activity WHERE kind='coaster_deleted' ORDER BY id DESC LIMIT 1")[0];
    const det = act ? JSON.parse(act.detail || "{}") : {};
    check("...and the activity row names every rider and their rides",
      !!act && det.rides === 4 && Array.isArray(det.riders) && det.riders.length === 3
      && det.riders.find((x) => x.slug === "carter").rides === 2
      && det.riders.find((x) => x.slug === "max").rides === 1, JSON.stringify(det));
    r = await call(db2, "DELETE", "/api/coaster/3?dropRides=1", { token: PW });
    check("dropRides on a coaster nobody holds is a plain delete: dropped is null, no riders in the row",
      r.status === 200 && r.data.dropped === null
      && !JSON.parse(rows(db2, "SELECT detail FROM activity WHERE kind='coaster_deleted' ORDER BY id DESC LIMIT 1")[0].detail).riders,
      JSON.stringify(r.data));
  }

  console.log("\nAliases — former names");
  {
    const db = freshDb();
    // a rename banks the old name
    let r = await call(db, "PUT", "/api/coaster/1", { token: PW, body: { name: "Iron Vengeance" } });
    check("rename succeeds", r.status === 200);
    let al = rows(db, "SELECT * FROM coaster_aliases WHERE coaster_id=1");
    check("...and records the former name", al.length === 1 && al[0].former_name === "Steel Vengeance", JSON.stringify(al));

    // editing something else must not bank anything
    await call(db, "PUT", "/api/coaster/1", { token: PW, body: { h: 205 } });
    check("a non-name edit records nothing new", rows(db, "SELECT * FROM coaster_aliases WHERE coaster_id=1").length === 1);

    // renaming back must not alias a coaster to its own current name
    await call(db, "PUT", "/api/coaster/1", { token: PW, body: { name: "Steel Vengeance" } });
    check("renaming back does not alias a name to itself",
      rows(db, "SELECT * FROM coaster_aliases WHERE coaster_id=1 AND former_name='Steel Vengeance'").length === 0,
      JSON.stringify(rows(db, "SELECT * FROM coaster_aliases")));

    // a rename with the date the park changed it keeps that date, and /api/coasters shows it
    const dbd = freshDb();
    await call(dbd, "PUT", "/api/coaster/1", { token: PW, body: { name: "Iron Vengeance", renamedOn: "2026-06-05" } });
    const ad = rows(dbd, "SELECT * FROM coaster_aliases WHERE coaster_id=1");
    check("a dated rename stores note 'renamed' and its date",
      ad.length === 1 && ad[0].note === "renamed" && ad[0].added === "2026-06-05", JSON.stringify(ad));
    r = await call(dbd, "GET", "/api/coasters");
    const sh = (r.data.aliases || []).find(a => a.c === 1);
    check("...and the date reaches the page", sh && sh.d === "2026-06-05", JSON.stringify(sh));
    r = await call(db, "GET", "/api/coasters");
    check("an undated alias carries no date", (r.data.aliases || []).every(a => !("d" in a)), JSON.stringify(r.data.aliases));

    // a merge banks the disappearing name AND inherits its aliases
    const db2 = freshDb();
    db2.exec("INSERT INTO coaster_aliases (coaster_id,former_name) VALUES (3,'Old Blue')");
    await call(db2, "POST", "/api/merge", { token: PW, body: { from: 3, to: 2 } });
    const m = rows(db2, "SELECT former_name FROM coaster_aliases WHERE coaster_id=2 ORDER BY former_name").map(x => x.former_name);
    check("merge banks the removed name and carries its own aliases over",
      m.join("|") === "Blue Streak|Old Blue", JSON.stringify(m));
    check("...and leaves none behind on the deleted id",
      rows(db2, "SELECT * FROM coaster_aliases WHERE coaster_id=3").length === 0);

    // a merge touches only its two coasters: it used to delete every rider's
    // extra undated rides on every coaster (2026-12-24)
    const dbu = freshDb();
    const us = rows(dbu, "SELECT slug FROM users LIMIT 2").map(x => x.slug);
    dbu.exec("DELETE FROM rides");
    for (const [u, c] of [[us[0],1],[us[0],1],[us[0],1],[us[0],2],[us[0],3],[us[0],2],[us[1],3],[us[1],3]])
      dbu.exec(`INSERT INTO rides (user_slug,coaster_id,d) VALUES ('${u}',${c},NULL)`);
    await call(dbu, "POST", "/api/merge", { token: PW, body: { from: 3, to: 2 } });
    const left = (u, c) => rows(dbu, `SELECT * FROM rides WHERE user_slug='${u}' AND coaster_id=${c}`).length;
    check("a merge leaves undated ride counts on other coasters alone", left(us[0], 1) === 3, String(left(us[0], 1)));
    check("...keeps the survivor's own count, without the duplicate credit", left(us[0], 2) === 2, String(left(us[0], 2)));
    check("...and carries a rider's count over whole", left(us[1], 2) === 2 && left(us[1], 3) === 0);
    const kept = rows(dbu, "SELECT user_slug, rides FROM rider_archive ORDER BY user_slug");
    check("a merge first archives everyone who holds the coaster, all their rides", kept.length === 2
      && JSON.parse(kept.find(k => k.user_slug === us[0]).rides).length === 6, JSON.stringify(kept));
    // the bigger count was on the row going away
    dbu.exec(`INSERT INTO rides (user_slug,coaster_id,d) VALUES ('${us[1]}',1,NULL)`);
    await call(dbu, "POST", "/api/merge", { token: PW, body: { from: 2, to: 1 } });
    check("...and keeps the larger count when a rider has undated rides on both", left(us[1], 1) === 2, String(left(us[1], 1)));

    // Pausing saves for a database move, and the pause lifting itself
    const dbp = freshDb(), soon = m => new Date(Date.now() + m * 6e4).toISOString();
    const save = v => call(dbp, "POST", "/api/no-such-thing", { token: PW, body: {}, env: { SAVES_PAUSED: v } });
    const got = {}; for (const [k, v] of Object.entries({ off: "0", on: "1", until: soon(20), over: soon(-1), far: soon(90), junk: "soon" })) got[k] = (await save(v)).status === 503;
    check("saving pauses for 1 or a time within the hour, and lifts by itself after it",
      JSON.stringify(got) === '{"off":false,"on":true,"until":true,"over":false,"far":false,"junk":false}', JSON.stringify(got));
    const st1 = await call(dbp, "GET", "/api/status", { env: { SAVES_PAUSED: soon(20) } });
    dbp.exec("CREATE TABLE db_marker (name TEXT)"); dbp.exec("INSERT INTO db_marker VALUES ('live2')");
    const st2 = await call(dbp, "GET", "/api/status", { env: { SAVES_PAUSED: "0" } });
    check("/api/status names the database and the pause, reading still works while paused",
      st1.data.db === "original" && st1.data.paused === true && st2.data.db === "live2" && st2.data.paused === false
      && (await call(dbp, "GET", "/api/coasters", { env: { SAVES_PAUSED: "1" } })).status === 200, JSON.stringify([st1.data, st2.data]));

    // Reject on a stale review page: approved since, so nothing goes
    const dbr = freshDb();
    await call(dbr, "POST", "/api/admin/rider-add-review", { token: PW, body: { id: 3, decision: "approve" } });
    const stale = await call(dbr, "DELETE", "/api/coaster/3?dropRides=1&review=1", { token: PW });
    check("rejecting a coaster approved since deletes nothing",
      stale.status === 409 && rows(dbr, "SELECT id FROM coasters WHERE id=3").length === 1, String(stale.status));
    dbr.exec("DELETE FROM rider_add_reviews");
    const fresh = await call(dbr, "DELETE", "/api/coaster/3?dropRides=1&review=1", { token: PW });
    check("...and an undecided one still goes",
      fresh.status === 200 && rows(dbr, "SELECT id FROM coasters WHERE id=3").length === 0, String(fresh.status));

    // Approving a rider's add under a better name (2026-12-28)
    {
      const d = freshDb(), P = rows(d, "SELECT park FROM coasters WHERE id=3")[0].park;
      d.exec("INSERT INTO coasters (id,name,park,type) VALUES (901,'Mystery Mien','" + P.replace(/'/g, "''") + "','Steel'),(902,'Taken Name','" + P.replace(/'/g, "''") + "','Steel')");
      d.exec("INSERT INTO activity (at,kind,subject,detail) VALUES ('2026-12-28T00:00:00Z','coaster_added','Mystery Mien','{\"id\":901}')");
      const ok = (name, id = 901) => call(d, "POST", "/api/admin/rider-add-review", { token: PW, body: { id, decision: "approve", name } });
      let r = await ok("taken name");
      check("a rename onto a name that park has is refused, nothing decided", r.status === 409 && rows(d, "SELECT name FROM coasters WHERE id=901")[0].name === "Mystery Mien"
        && !(rows(d, "SELECT name FROM sqlite_master WHERE name='rider_add_reviews'").length && rows(d, "SELECT * FROM rider_add_reviews WHERE coaster_id=901").length), JSON.stringify(r.data));
      r = await ok("  Mystery   Mine ");
      check("approving renames it, its /updates line too, with no renamed row", r.status === 200 && r.data.renamed && rows(d, "SELECT name FROM coasters WHERE id=901")[0].name === "Mystery Mine"
        && rows(d, "SELECT subject FROM activity WHERE kind='coaster_added' AND json_extract(detail,'$.id')=901")[0].subject === "Mystery Mine" && !rows(d, "SELECT * FROM activity WHERE kind='coaster_renamed'").length, JSON.stringify(r.data));
      check("the typed name is kept for search only", JSON.stringify(rows(d, "SELECT former_name, note FROM coaster_aliases WHERE coaster_id=901")) === '[{"former_name":"Mystery Mien","note":"search"}]');
      r = await ok("Mystery Mine", 902); check("nor can another take it after", r.status === 409);
      r = await call(d, "POST", "/api/admin/rider-add-review", { body: { id: 901, decision: "approve", name: "X" } }); check("admins only", r.status === 401 || r.status === 403, String(r.status));
    }

    // "Which location did you ride it at?" (718)
    {
      const d = freshDb();
      const nia = await signedUp(d, "nia@example.com", "Nia"), bo = await signedUp(d, "bo@example.com", "Bo");
      const slug = (await call(d, "GET", "/api/auth/me", { cookie: nia })).data.account.slug, bs = (await call(d, "GET", "/api/auth/me", { cookie: bo })).data.account.slug;
      d.exec("INSERT INTO coasters (id,name,park,type) VALUES (911,'Twist-N-Shout','Jack''s','Steel'),(912,'Twist N Shout','Jack''s (Lexington)','Steel'),(913,'Twist-N-Shout','Jack''s (Ashland)','Steel'),(914,'Other','Jack''s (Ashland)','Steel'),(915,'Twist-N-Shout','Jack''s Land','Steel')");
      if (!rows(d, "PRAGMA table_info(parks)").some(x => x.name === "city")) d.exec("ALTER TABLE parks ADD COLUMN city TEXT");
      for (const [u, c, dt] of [[slug, 911, null], [slug, 911, "2025-01-02"], [slug, 913, null], [bs, 911, null]]) d.prepare("INSERT INTO rides (user_slug,coaster_id,d) VALUES (?,?,?)").run(u, c, dt);
      d.prepare("INSERT INTO rankings (user_slug,coaster_id,pos) VALUES (?,911,1)").run(slug);
      let r = await call(d, "GET", "/api/auth/me", { cookie: nia }); check("before 718 nobody is asked anything", r.status === 200 && !("asks" in r.data.account));
      r = await call(d, "POST", "/api/admin/place-ask", { token: PW, body: { id: 911 } }); check("...and asking says which file", r.status === 503 && /718/.test(r.data.error), JSON.stringify(r.data));
      d.exec(readFileSync(join(ROOT, "migrations", "718-place-asks.sql"), "utf8"));
      r = await call(d, "POST", "/api/admin/place-ask", { cookie: nia, body: { id: 911 } }); check("only an admin asks", r.status === 401 || r.status === 403, String(r.status));
      r = await call(d, "POST", "/api/admin/place-ask", { token: PW, body: { id: 914 } }); check("a ride with nowhere to pick from is refused", r.status === 400);
      r = await call(d, "POST", "/api/admin/place-ask", { token: PW, body: { id: 911 } }); check("everyone holding it is asked", r.status === 200 && rows(d, "SELECT * FROM place_asks").length === 2, JSON.stringify(r.data));
      r = await call(d, "GET", "/api/auth/me", { cookie: nia }); check("their account says so", r.data.account.asks === 1);
      r = await call(d, "GET", "/api/place-asks", { cookie: nia });
      check("the choices are that ride at the chain's branches", JSON.stringify(r.data.asks[0].options.map(o => [o.id, !!o.had]).sort()) === "[[912,false],[913,true]]", JSON.stringify(r.data));
      r = await call(d, "POST", "/api/place-asks", { cookie: nia, body: { id: 911, to: 915 } }); check("nowhere else can be picked", r.status === 400);
      r = await call(d, "POST", "/api/place-asks", { body: { id: 911, to: 912 } }); check("signed out: no", r.status === 401);
      r = await call(d, "POST", "/api/place-asks", { cookie: nia, body: { id: 911, to: 912 } });
      const has = (u) => rows(d, "SELECT coaster_id c, d FROM rides WHERE user_slug='" + u + "' ORDER BY id").map(x => x.c + ":" + (x.d || "-")).join();
      check("the answer moves all their rides and the ranking", r.status === 200 && has(slug) === "912:-,912:2025-01-02,913:-" && rows(d, "SELECT coaster_id c FROM rankings WHERE user_slug='" + slug + "'")[0].c === 912, has(slug) + JSON.stringify(r.data));
      check("...nobody else's, and the row stays while someone is on it", has(bs) === "911:-" && rows(d, "SELECT 1 FROM coasters WHERE id=911").length === 1, has(bs));
      check("...with a copy kept first", rows(d, "SELECT rides FROM rider_archive WHERE user_slug='" + slug + "'").some(x => /,911,/.test(x.rides)));
      r = await call(d, "POST", "/api/place-asks", { cookie: nia, body: { id: 911, to: 913 } }); check("answered once", r.status === 409);
      r = await call(d, "GET", "/api/auth/me", { cookie: nia }); check("and never asked again", !("asks" in r.data.account));
      r = await call(d, "POST", "/api/place-asks", { cookie: bo, body: { id: 911, to: 0 } }); check("not sure leaves the count alone", r.status === 200 && has(bs) === "911:-" && !("asks" in (await call(d, "GET", "/api/auth/me", { cookie: bo })).data.account));
      await call(d, "POST", "/api/admin/place-ask", { token: PW, body: { id: 911 } });
      r = await call(d, "POST", "/api/place-asks", { cookie: bo, body: { id: 911, to: 913 } });
      check("the last answer clears the branchless row away", r.status === 200 && has(bs) === "913:-" && !rows(d, "SELECT 1 FROM coasters WHERE id=911").length && rows(d, "SELECT * FROM activity WHERE kind='coaster_merged'").length === 1, JSON.stringify(r.data));
      d.exec("INSERT INTO coasters (id,name,park,type) VALUES (921,'Twist-N-Shout','Jack''s','Steel')");
      for (let k = 0; k < 2; k++) d.prepare("INSERT INTO rides (user_slug,coaster_id) VALUES (?,921)").run(bs);
      await call(d, "POST", "/api/admin/place-ask", { token: PW, body: { id: 921 } });
      await call(d, "POST", "/api/place-asks", { cookie: bo, body: { id: 921, to: 913 } });
      check("a branch already on the count is not doubled", has(bs) === "913:-,913:-", has(bs));
    }

    // Sources review: a rider's add is listed with who has it; a busy database is
    // an error, never an empty list ("0, all clear" hid 21 of them, 2026-12-24)
    const dbq = freshDb();
    dbq.exec("CREATE TABLE IF NOT EXISTS coaster_sources (coaster_id INTEGER, field TEXT, source TEXT)");
    dbq.exec("ALTER TABLE parks ADD COLUMN travel INTEGER");
    dbq.exec("CREATE TABLE IF NOT EXISTS open_links (coaster_id INTEGER, source TEXT, ref TEXT, method TEXT, added TEXT)");
    const who = rows(dbq, "SELECT slug FROM users LIMIT 1")[0].slug;
    dbq.exec("DELETE FROM rides WHERE coaster_id=3");
    dbq.exec(`INSERT INTO rides (user_slug,coaster_id,d) VALUES ('${who}',3,NULL),('${who}',3,NULL)`);
    dbq.exec(`INSERT INTO activity (at,actor,kind,subject,detail) VALUES ('2026-12-24T21:00:00Z','somebody','coaster_added','X','{"id":3}')`);
    const rev = await call(dbq, "GET", "/api/cutover/review", { token: PW });
    const mineAdd = (rev.data.riderAdds || []).find(x => x.id === 3);
    check("sources review lists a rider's add and who has it", !!mineAdd && JSON.stringify(mineAdd.riders) === JSON.stringify([who])
      && rev.data.counts.riderAdds === rev.data.riderAdds.length, JSON.stringify([rev.status, rev.data.error, mineAdd]));
    // The bubbles on an admin's picture count the same list, and are nobody else's to read.
    const wait = await call(dbq, "GET", "/api/admin/waiting", { token: PW }), waitAnon = await call(dbq, "GET", "/api/admin/waiting");
    check("an admin is told how many coasters and photos wait; anyone else is refused",
      wait.status === 200 && wait.data.coasters === rev.data.riderAdds.length && wait.data.coasters > 0 && wait.data.photos === 0 && waitAnon.status === 401,
      JSON.stringify([wait.data, waitAnon.status]));
    dbq.exec(readFileSync(join(ROOT, "migrations", "718-place-asks.sql"), "utf8"));
    dbq.exec(`INSERT INTO place_asks (user_slug,coaster_id,at) VALUES ('${who}',3,'2026-12-28')`);
    const revAsk = await call(dbq, "GET", "/api/cutover/review", { token: PW }), waitAsk = await call(dbq, "GET", "/api/admin/waiting", { token: PW });
    dbq.exec("UPDATE place_asks SET answer=0, answered_at='2026-12-28'");
    const revNo = await call(dbq, "GET", "/api/cutover/review", { token: PW });
    check("one its rider has been asked about leaves the review and the admin's number", !revAsk.data.riderAdds.some(x => x.id === 3) && waitAsk.data.coasters === wait.data.coasters - 1, JSON.stringify([waitAsk.data, wait.data]));
    check("...and comes back when they aren't sure", JSON.stringify((revNo.data.riderAdds.find(x => x.id === 3) || {}).asked) === JSON.stringify([who]));
    const realPrep = dbq.prepare.bind(dbq);
    dbq.prepare = (sql) => { if (/FROM activity a JOIN coasters c/.test(sql) && /rider_add_reviews/.test(sql)) throw new Error("D1 DB is overloaded."); return realPrep(sql); };
    const busyRev = await call(dbq, "GET", "/api/cutover/review", { token: PW });
    check("...and a busy database is an error there, not an empty list", busyRev.status >= 500, String(busyRev.status));

    // delete must not leave an alias pointing at nothing
    const db3 = freshDb();
    db3.exec("INSERT INTO coaster_aliases (coaster_id,former_name) VALUES (3,'Old Blue')");
    await call(db3, "DELETE", "/api/coaster/3", { token: PW });
    check("deleting a coaster removes its aliases",
      rows(db3, "SELECT * FROM coaster_aliases WHERE coaster_id=3").length === 0);

    // exposed on the coaster list, so the static fallback carries them
    const db4 = freshDb();
    db4.exec("INSERT INTO coaster_aliases (coaster_id,former_name) VALUES (1,'Mean Streak')");
    db4.exec("INSERT INTO park_aliases (park,former_name) VALUES ('Cedar Point','Cedar Pointe')");
    const list = await call(db4, "GET", "/api/coasters");
    check("/api/coasters carries aliases + parkAliases",
      list.data.aliases.length === 1 && list.data.aliases[0].n === "Mean Streak"
      && list.data.parkAliases.length === 1 && list.data.parkAliases[0].p === "Cedar Point",
      JSON.stringify({ a: list.data.aliases, p: list.data.parkAliases }));
  }

  console.log("\nRankings");
  {
    const db = freshDb();
    let r = await call(db, "GET", "/api/rankings/carter");
    check("empty ranking returns an empty order", r.status === 200 && Array.isArray(r.data.order) && r.data.order.length === 0);

    r = await call(db, "PUT", "/api/rankings/carter", { body: { order: [3, 1, 2] } });
    check("PUT stores the order", r.status === 200 && r.data.count === 3, JSON.stringify(r.data));
    check("...with pos 1..n in list order",
      JSON.stringify(rows(db, "SELECT coaster_id,pos FROM rankings WHERE user_slug='carter' ORDER BY pos"))
        === JSON.stringify([{ coaster_id: 3, pos: 1 }, { coaster_id: 1, pos: 2 }, { coaster_id: 2, pos: 3 }]));

    r = await call(db, "GET", "/api/rankings/carter");
    check("GET reads it back in order", JSON.stringify(r.data.order) === JSON.stringify([3, 1, 2]));

    r = await call(db, "PUT", "/api/rankings/carter", { body: { order: [2, 3] } });
    check("a shorter list replaces the old one entirely (no orphans)",
      rows(db, "SELECT * FROM rankings WHERE user_slug='carter'").length === 2
      && JSON.stringify((await call(db, "GET", "/api/rankings/carter")).data.order) === JSON.stringify([2, 3]));

    r = await call(db, "PUT", "/api/rankings/carter", { body: { order: [1, 2, 1, 3, 2] } });
    check("duplicates are collapsed, first position wins",
      JSON.stringify((await call(db, "GET", "/api/rankings/carter")).data.order) === JSON.stringify([1, 2, 3]));

    r = await call(db, "PUT", "/api/rankings/carter", { body: { order: [1, 9999] } });
    check("unknown coaster id -> 400", r.status === 400);
    check("...and the previous order is untouched",
      JSON.stringify((await call(db, "GET", "/api/rankings/carter")).data.order) === JSON.stringify([1, 2, 3]));

    r = await call(db, "PUT", "/api/rankings/carter", { body: {} });
    check("missing order -> 400", r.status === 400);
    r = await call(db, "PUT", "/api/rankings/nobody", { body: { order: [1] } });
    check("unknown rider -> 404", r.status === 404);

    r = await call(db, "PUT", "/api/rankings/carter", { body: { order: [] } });
    check("an empty order clears the ranking", r.status === 200
      && rows(db, "SELECT * FROM rankings WHERE user_slug='carter'").length === 0);

    await call(db, "PUT", "/api/rankings/carter", { body: { order: [1, 2] } });
    await call(db, "PUT", "/api/rankings/cole", { body: { order: [3] } });
    check("riders' lists are independent",
      JSON.stringify((await call(db, "GET", "/api/rankings/carter")).data.order) === JSON.stringify([1, 2])
      && JSON.stringify((await call(db, "GET", "/api/rankings/cole")).data.order) === JSON.stringify([3]));
    // Ungated on purpose (RANKINGS_NEED_TOKEN false) — asserted so that flipping
    // the flag fails here loudly instead of silently breaking the Save button.
    check("writes need no token while RANKINGS_NEED_TOKEN is false",
      (await call(db, "PUT", "/api/rankings/cole", { body: { order: [1] } })).status === 200);
    check("...and reading is open too",
      (await call(db, "GET", "/api/rankings/cole")).status === 200);
    check("...while /api/rides still DOES require a token",
      (await call(db, "POST", "/api/rides", { body: { user: "cole", d: null, entries: [{ c: 2, n: 1 }] } })).status === 401);
    check("...and so does /api/coaster",
      (await call(db, "POST", "/api/coaster", { body: { name: "X", park: "Cedar Point" } })).status === 401);
  }

  console.log("\nRanking bursts merge into one activity row");
  {
    const db = freshDb();
    const ranks = () => rows(db, "SELECT * FROM activity WHERE kind='ranking' AND actor='carter' ORDER BY id");

    await call(db, "PUT", "/api/rankings/carter", { body: { order: [1] } });
    await call(db, "PUT", "/api/rankings/carter", { body: { order: [1, 2] } });
    await call(db, "PUT", "/api/rankings/carter", { body: { order: [1, 2, 3] } });
    let all = ranks();
    check("three saves in a row leave ONE row, not three", all.length === 1, JSON.stringify(all));
    let d = JSON.parse(all[0].detail);
    check("...with the added counts summed", d.added === 3, all[0].detail);
    check("...the newest total, not a sum of totals", d.total === 3, all[0].detail);
    check("...and an honest count of how many saves it took", d.saves === 3, all[0].detail);

    // Another rider's burst must not be swept into Carter's line.
    await call(db, "PUT", "/api/rankings/cole", { body: { order: [1, 2] } });
    check("a different rider gets their own row",
      rows(db, "SELECT * FROM activity WHERE kind='ranking'").length === 2);

    // Age the row past the merge window: the next save has to start a new line.
    db.prepare("UPDATE activity SET at = ? WHERE id = ?")
      .run(new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), all[0].id);
    await call(db, "PUT", "/api/rankings/carter", { body: { order: [3, 2, 1] } });
    all = ranks();
    check("a save more than an hour later starts a new row", all.length === 2, JSON.stringify(all));
    check("...and the new row counts one save", JSON.parse(all[1].detail).saves === 1, all[1].detail);

    // A backfilled row carries a bare date, which must not be parsed as recent.
    const db2 = freshDb();
    db2.prepare("INSERT INTO activity (at,actor,kind,subject,n,detail) VALUES (?,?,?,?,?,?)")
      .run("2026-01-01", "carter", "ranking", null, 1, JSON.stringify({ added: 1, total: 1 }));
    await call(db2, "PUT", "/api/rankings/carter", { body: { order: [1, 2] } });
    check("a dateless legacy row is never merged into",
      rows(db2, "SELECT * FROM activity WHERE kind='ranking'").length === 2);

    // A save that changes nothing still writes nothing, merge window or not.
    const before = ranks().length;
    await call(db, "PUT", "/api/rankings/carter", { body: { order: [3, 2, 1] } });
    check("re-saving an unchanged order still records nothing", ranks().length === before);
  }

  // A ranking is one row per credit, so any rider past ~100 blows the bound-
  // parameter ceiling. This failed in production with "too many SQL variables"
  // once Carter's list crossed 100 — the save was rejected outright.
  console.log("\nLong lists (bound-parameter ceiling)");
  {
    const db = freshDb();
    const N = 260;
    for (let i = 4; i <= N; i++) {
      db.prepare("INSERT INTO coasters (id,name,park,type) VALUES (?,?,?,?)")
        .run(i, "Coaster " + i, "Cedar Point", "Steel");
    }
    const order = Array.from({ length: N }, (_, i) => i + 1);

    let r = await call(db, "PUT", "/api/rankings/carter", { body: { order } });
    check(`a ranking of ${N} saves`, r.status === 200 && r.data.count === N, JSON.stringify(r.data));
    check("...and reads back in the same order",
      JSON.stringify((await call(db, "GET", "/api/rankings/carter")).data.order) === JSON.stringify(order));

    r = await call(db, "PUT", "/api/rankings/carter", { body: { order: [...order.slice(0, 150), 99999] } });
    check("one unknown id in a long list still rejects the whole write", r.status === 400);
    check("...leaving the stored ranking intact",
      rows(db, "SELECT * FROM rankings WHERE user_slug='carter'").length === N);

    // Same ceiling on the import path: a pasted list is one entry per coaster.
    const entries = order.map((c) => ({ c, n: 1 }));
    r = await call(db, "POST", "/api/rides",
      { token: PW, body: { user: "cole", d: null, entries } });
    check(`an undated import of ${N} coasters saves`, r.status === 200, JSON.stringify(r.data));
    check("...and gives the rider that many credits",
      rows(db, "SELECT COUNT(DISTINCT coaster_id) AS c FROM rides WHERE user_slug='cole'")[0].c === N);
  }

  // The feed is what five people sharing one password use to see each other's
  // work, so the thing that matters is that it says the right THING — "ranked 20
  // new coasters", not "saved 562". recordActivity swallows its own errors on
  // purpose, which means a broken feed cannot fail a write; these assertions are
  // the only thing that would notice.
  console.log("\nActivity feed");
  {
    const db = freshDb();
    const acts = () => rows(db, "SELECT * FROM activity ORDER BY id");
    const last = () => { const a = acts(); return a[a.length - 1]; };

    await call(db, "POST", "/api/rides",
      { token: PW, body: { user: "cole", d: "2026-08-01", entries: [{ c: 2, n: 3 }] } });
    let e = last();
    check("a logged day records the rider who logged it",
      e && e.kind === "rides" && e.actor === "cole" && e.n === 3, JSON.stringify(e));
    check("...naming the park, so the feed reads 'at Cedar Point'",
      e.subject === "Cedar Point", JSON.stringify(e));
    check("...and how many were new credits, not just laps",
      JSON.parse(e.detail).newCredits === 1, e.detail);

    await call(db, "POST", "/api/rides",
      { token: PW, body: { user: "max", d: null, entries: [{ c: 2, n: 1 }, { c: 3, n: 1 }] } });
    e = last();
    check("an undated list-tick records as credits, not rides",
      e.kind === "credits" && e.actor === "max" && e.n === 2, JSON.stringify(e));

    // The whole point of diffing against the previous order.
    await call(db, "PUT", "/api/rankings/carter", { body: { order: [1, 2, 3] } });
    e = last();
    check("a first ranking records 3 newly ranked",
      e.kind === "ranking" && e.actor === "carter" && JSON.parse(e.detail).added === 3, JSON.stringify(e));

    const nBefore = acts().length;
    await call(db, "PUT", "/api/rankings/carter", { body: { order: [1, 2, 3] } });
    check("re-saving the same order records nothing", acts().length === nBefore);

    // Within the merge window a reorder folds into the burst it belongs to — the
    // flag survives, the counts carry over. It only stands as its own row once
    // the previous one has aged out, which is asserted below.
    await call(db, "PUT", "/api/rankings/carter", { body: { order: [3, 1, 2] } });
    e = last();
    check("a reorder inside the window merges into the burst, keeping the flag",
      JSON.parse(e.detail).reordered === true && JSON.parse(e.detail).added === 3, e.detail);

    await call(db, "PUT", "/api/rankings/carter", { body: { order: [3, 1] } });
    check("a drop is recorded as removed", JSON.parse(last().detail).removed === 1, last().detail);

    // Age the burst out, then reorder alone: on its own it is a reorder and
    // nothing else, which is what the feed's "reordered their rankings" needs.
    db.prepare("UPDATE activity SET at = ? WHERE id = ?")
      .run(new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), last().id);
    await call(db, "PUT", "/api/rankings/carter", { body: { order: [1, 3] } });
    e = last();
    check("a pure reorder on its own is a reorder, not new coasters",
      JSON.parse(e.detail).reordered === true && JSON.parse(e.detail).added === 0
      && JSON.parse(e.detail).saves === 1, e.detail);

    // Database edits carry no rider — they must stay anonymous rather than
    // borrowing whichever name happens to be selected in the UI.
    await call(db, "POST", "/api/coaster", { token: PW, body: { name: "Zippin Pippin", park: "Bay Beach" } });
    e = last();
    check("adding a coaster records it with NO actor",
      e.kind === "coaster_added" && e.actor === null && e.subject === "Zippin Pippin", JSON.stringify(e));

    await call(db, "PUT", "/api/coaster/3", { token: PW, body: { name: "Blue Streak (Wood)" } });
    e = last();
    check("a rename records both names",
      e.kind === "coaster_renamed" && e.subject === "Blue Streak (Wood)"
      && JSON.parse(e.detail).from === "Blue Streak", JSON.stringify(e));
    // /changes prints the park after a rename or a merge; two names and no place
    // is a riddle when the same retheme lands at six parks.
    check("...and the park it happened at",
      JSON.parse(e.detail).park === "Cedar Point", e.detail);

    await call(db, "PUT", "/api/coaster/3", { token: PW, body: { name: "Blue Streak", park: "Kings Island" } });
    check("a rename that also moves parks reports the NEW park",
      JSON.parse(last().detail).park === "Kings Island", last().detail);
    await call(db, "PUT", "/api/coaster/3", { token: PW, body: { name: "Blue Streak (Wood)", park: "Cedar Point" } });

    await call(db, "PUT", "/api/coaster/3", { token: PW, body: { h: 78 } });
    e = last();
    check("a spec-only edit is an edit, and still names the coaster",
      e.kind === "coaster_edited" && e.subject === "Blue Streak (Wood)", JSON.stringify(e));

    await call(db, "POST", "/api/merge", { token: PW, body: { from: 2, to: 1 } });
    e = last();
    check("a merge records both sides",
      e.kind === "coaster_merged" && e.subject === "Steel Vengeance"
      && JSON.parse(e.detail).fromName === "Millennium Force", JSON.stringify(e));
    check("...and the surviving coaster's park",
      JSON.parse(e.detail).park === "Cedar Point", e.detail);

    const r = await call(db, "GET", "/api/activity");
    check("GET /api/activity is public — no token needed", r.status === 200);
    check("...newest first", r.data.events[0].kind === "coaster_merged", JSON.stringify(r.data.events[0]));
    const cole = r.data.events.find(x => x.actor === "cole");
    check("...and resolves the slug to a display name", cole && cole.actorName === "Cole");
    check("...while an actorless event reports no name",
      r.data.events.find(x => x.kind === "coaster_added").actorName === null);

    check("limit is clamped, so ?limit=99999 can't dump the table",
      (await call(db, "GET", "/api/activity?limit=99999")).status === 200);
  }

  console.log("\nRiders — GET /api/users + POST /api/user");
  {
    const db = freshDb();
    let r = await call(db, "GET", "/api/users");
    check("the rider list is public and name-sorted",
      r.status === 200 && r.data.users.map(u => u.slug).join(",") === "carter,cole,max");

    check("adding a rider needs the password",
      (await call(db, "POST", "/api/user", { body: { name: "Jamie" } })).status === 401);

    r = await call(db, "POST", "/api/user", { token: PW, body: { name: "Jamie" } });
    check("a new rider is created, slug derived from the name",
      r.status === 200 && r.data.slug === "jamie" && r.data.name === "Jamie", JSON.stringify(r.data));
    check("...and lands in the users table with mode 'rides'",
      rows(db, "SELECT * FROM users WHERE slug='jamie'")[0].mode === "rides");
    check("...and shows up in the list straight away",
      (await call(db, "GET", "/api/users")).data.users.some(u => u.slug === "jamie"));
    check("...with pages that work while empty — /api/user/:slug is 200, not 404",
      (await call(db, "GET", "/api/user/jamie")).status === 200);
    check("...and an empty ride log rather than a missing one",
      (await call(db, "GET", "/api/rides/jamie")).data.rides.length === 0);
    check("...recorded in the activity feed",
      rows(db, "SELECT * FROM activity WHERE kind='user_added'").length === 1);

    r = await call(db, "POST", "/api/user", { token: PW, body: { name: "Jamie" } });
    check("the same slug twice is refused, not silently merged", r.status === 409);
    check("...and no second row was written",
      rows(db, "SELECT * FROM users WHERE slug='jamie'").length === 1);

    r = await call(db, "POST", "/api/user", { token: PW, body: { name: "  Ana María  " } });
    check("accents and spaces fold into a URL-safe slug",
      r.status === 200 && r.data.slug === "ana-maria" && r.data.name === "Ana María", JSON.stringify(r.data));

    check("a nameless rider is a 400",
      (await call(db, "POST", "/api/user", { token: PW, body: { name: "   " } })).status === 400);
    check("a name with nothing slug-able in it is a 400",
      (await call(db, "POST", "/api/user", { token: PW, body: { name: "!!!" } })).status === 400);
    check("a one-character name is a 400 (the slug is a URL)",
      (await call(db, "POST", "/api/user", { token: PW, body: { name: "J" } })).status === 400);
    check("a page name can't be taken as a rider slug",
      (await call(db, "POST", "/api/user", { token: PW, body: { name: "Stats" } })).status === 400);
    check("...and none of those wrote a row",
      rows(db, "SELECT * FROM users").length === 5);
  }

  console.log("\nAccounts — the Workers PBKDF2 ceiling");
  {
    // node:sqlite runs this suite on Node's WebCrypto, which accepts ANY
    // iteration count. The Workers runtime refuses anything over 100000
    // ("iteration counts above 100000 are not supported") — so the first real
    // sign-up on production failed on a number every local test had passed.
    // Reading the constant out of the source is the only way this suite can see
    // a limit its own crypto does not enforce.
    const src = await readFile(join(ROOT, "worker.js"), "utf8");
    const iters = Number((src.match(/const PBKDF2_ITERS = (?:PBKDF2_MAX_ITERS|(\d+))/) || [])[1]
      || (src.match(/const PBKDF2_MAX_ITERS = (\d+)/) || [])[1]);
    check("the iteration count is within what Workers will run",
      Number.isInteger(iters) && iters > 0 && iters <= 100000, "PBKDF2_ITERS = " + iters);

    // Every hash the code can produce has to be verifiable by the same code.
    const dummy = (src.match(/const DUMMY_HASH = "([^"]+)"/) || [])[1] || "";
    const dummyIters = Number(dummy.split("$")[2]);
    check("...and so is the dummy hash the login route verifies against",
      dummyIters > 0 && dummyIters <= 100000, "DUMMY_HASH iters = " + dummyIters);

    // An unknown email must reach the dummy-hash comparison and come back 401,
    // not 500 — which is what a dummy hash above the ceiling would cause.
    const db = freshDb();
    const r = await call(db, "POST", "/api/auth/login",
      { body: { email: "nobody@example.com", password: "whatever-it-is" } });
    check("signing in with an unknown email is a clean 401", r.status === 401, JSON.stringify(r.data));
  }

  console.log("\nAccounts — signing up");
  {
    const db = freshDb();
    let r = await call(db, "POST", "/api/auth/signup",
      { body: { email: "Nia@Example.COM ", name: "Nia", password: "riding-things" } });
    check("signup creates an account and returns the new rider",
      r.status === 200 && r.data.slug === "nia", JSON.stringify(r.data));
    check("...and sets an HttpOnly Secure SameSite cookie",
      /^ch_sess=[0-9a-f]{64};/.test(r.setCookie || "") && /HttpOnly/.test(r.setCookie)
      && /Secure/.test(r.setCookie) && /SameSite=Lax/.test(r.setCookie), r.setCookie);
    check("...and the rider row exists, with no rides",
      rows(db, "SELECT * FROM users WHERE slug = 'nia'").length === 1
      && rows(db, "SELECT * FROM rides WHERE user_slug = 'nia'").length === 0);
    // The shape, not the iteration count — that is pinned once, against the
    // runtime ceiling, in the section above.
    check("...and the password is never stored in the clear",
      /^pbkdf2\$sha256\$\d+\$[^$]+\$[^$]+$/.test(rows(db, "SELECT pw FROM accounts")[0].pw),
      rows(db, "SELECT pw FROM accounts")[0].pw);
    check("...and the email is normalised to lowercase, trimmed",
      rows(db, "SELECT email FROM accounts")[0].email === "nia@example.com");

    const me = await call(db, "GET", "/api/auth/me", { cookie: r.cookie });
    check("/api/auth/me names the signed-in rider",
      me.status === 200 && me.data.account.slug === "nia" && me.data.account.name === "Nia"
      && me.data.account.admin === false, JSON.stringify(me.data));
    // A busy database is not "signed out" (Carter, an admin, was told "admins
    // only", 2026-12-24): one hiccup is ridden out, a longer one is a 500.
    const busy = left => { const d = new FakeD1(db), real = d.prepare.bind(d);
      d.prepare = q => { if (/SELECT 1 FROM accounts/.test(q) && left-- > 0) throw new Error("D1_ERROR: D1 DB is overloaded."); return real(q); }; return { DB: d }; };
    const once = await call(db, "GET", "/api/auth/me", { cookie: r.cookie, env: busy(1) });
    check("one busy moment does not sign anyone out", once.status === 200 && once.data.account && once.data.account.slug === "nia", JSON.stringify(once.data));
    const long = await call(db, "GET", "/api/auth/me", { cookie: r.cookie, env: busy(99) });
    check("...and a busy database is a 500, never a null account", long.status === 500, JSON.stringify(long.data));
    const anon = await call(db, "GET", "/api/auth/me");
    check("/api/auth/me is a 200 with a null account when signed out",
      anon.status === 200 && anon.data.account === null, JSON.stringify(anon.data));

    r = await call(db, "POST", "/api/auth/signup",
      { body: { email: "NIA@example.com", name: "Nia Again", password: "riding-things" } });
    check("the same email cannot sign up twice, whatever the case", r.status === 409);
    check("...and the rejected signup left no half-made rider behind",
      rows(db, "SELECT * FROM users WHERE slug = 'nia-again'").length === 0);

    r = await call(db, "POST", "/api/auth/signup", { body: { email: "x@y.z", name: "Short", password: "abc" } });
    check("a password under 8 characters is refused", r.status === 400);
    r = await call(db, "POST", "/api/auth/signup", { body: { email: "not-an-email", name: "Bad", password: "riding-things" } });
    check("a malformed email is refused", r.status === 400);

    // Display name and username are separate on the signup form (2026-09-24).
    r = await call(db, "POST", "/api/auth/signup",
      { body: { email: "rae@example.com", name: "Rae Lin", slug: "coasterrae", password: "riding-things" } });
    check("signup with a username: the URL is the username, the name is the display name",
      r.status === 200 && r.data.slug === "coasterrae" && r.data.name === "Rae Lin"
      && rows(db, "SELECT name FROM users WHERE slug = 'coasterrae'")[0]?.name === "Rae Lin", JSON.stringify(r.data));
    r = await call(db, "POST", "/api/auth/signup",
      { body: { email: "rae2@example.com", name: "Someone Else", slug: "coasterrae", password: "riding-things" } });
    check("...a username already in use is a 409 that says it is taken",
      r.status === 409 && /taken/.test(r.data.error || ""), JSON.stringify(r.data));
    r = await call(db, "POST", "/api/auth/signup",
      { body: { email: "rae3@example.com", name: "Rae Three", slug: "x", password: "riding-things" } });
    check("...a one-character username is refused in username terms",
      r.status === 400 && /username/.test(r.data.error || "")
      && rows(db, "SELECT * FROM accounts WHERE email = 'rae3@example.com'").length === 0, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/auth/signup", { body: { email: "s@t.u", name: "Stats", password: "riding-things" } });
    check("a rider name that collides with a page name is refused", r.status === 400, JSON.stringify(r.data));
  }

  console.log("\nAccounts — signing in with a username");
  {
    const db = freshDb();
    await signedUp(db, "nia@example.com", "Nia");
    let r;
    const slugNia = rows(db, "SELECT slug FROM accounts")[0].slug;
    r = await call(db, "POST", "/api/auth/login", { body: { email: slugNia.toUpperCase(), password: "riding-things" } });
    check("the username works in the same box, any case", r.status === 200 && r.data.slug === slugNia, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/auth/login", { body: { login: "@" + slugNia, password: "riding-things" } });
    check("...with or without the @ the site prints before it", r.status === 200);
    r = await call(db, "POST", "/api/auth/login", { body: { login: slugNia, password: "wrong" } });
    check("...and a wrong password on a username is the same 401", r.status === 401
      && r.data.error === "wrong email, username or password");
    r = await call(db, "POST", "/api/auth/login", { body: { login: "nobody-here", password: "riding-things" } });
    check("...as is an unknown username", r.status === 401);
    r = await call(db, "POST", "/api/auth/login", { body: { login: "", password: "riding-things" } });
    check("...and an empty box signs nobody in", r.status === 401);
  }

  console.log("\nAccounts — signing in and out");
  {
    const db = freshDb();
    await signedUp(db, "nia@example.com", "Nia");

    let r = await call(db, "POST", "/api/auth/login", { body: { email: "nia@example.com", password: "wrong" } });
    check("the wrong password is a 401", r.status === 401);
    check("...and says nothing about which half was wrong", r.data.error === "wrong email, username or password");
    r = await call(db, "POST", "/api/auth/login", { body: { email: "ghost@example.com", password: "riding-things" } });
    check("an unknown email gets the identical answer", r.status === 401
      && r.data.error === "wrong email, username or password");

    r = await call(db, "POST", "/api/auth/login", { body: { email: "NIA@Example.com", password: "riding-things" } });
    check("the right password signs in, case-insensitively on the email", r.status === 200);
    const cookie = r.cookie;
    check("...and records the sign-in", rows(db, "SELECT seen FROM accounts")[0].seen !== null);
    check("...and the session row holds a hash, not the cookie value",
      rows(db, "SELECT token FROM sessions").every(x => !cookie.includes(x.token)));

    // Two sessions are live here: the one signup opened and the one login just
    // did. Signing out must end exactly one of them — logging out on a phone
    // should not sign you out of a laptop.
    const before = rows(db, "SELECT * FROM sessions").length;
    const out = await call(db, "POST", "/api/auth/logout", { cookie });
    check("logout clears the cookie", /Max-Age=0/.test(out.setCookie || ""), out.setCookie);
    check("...and drops that session's row, leaving other devices signed in",
      before === 2 && rows(db, "SELECT * FROM sessions").length === 1);
    const after = await call(db, "GET", "/api/auth/me", { cookie });
    check("...so the old cookie no longer signs anyone in", after.data.account === null);

    const forged = await call(db, "GET", "/api/auth/me", { cookie: "ch_sess=" + "a".repeat(64) });
    check("a made-up cookie is nobody", forged.data.account === null);
  }

  console.log("\nAccounts — you may only write to your own count");
  {
    const db = freshDb();
    const nia = await signedUp(db, "nia@example.com", "Nia");
    const ravi = await signedUp(db, "ravi@example.com", "Ravi");
    const day = { d: "2026-01-02", entries: [{ c: 1, n: 2 }] };

    let r = await call(db, "POST", "/api/rides", { body: { user: "nia", ...day }, cookie: nia });
    check("a signed-in rider can log their own day, with no admin password",
      r.status === 200 && rows(db, "SELECT * FROM rides WHERE user_slug = 'nia'").length === 2,
      JSON.stringify(r.data));

    r = await call(db, "POST", "/api/rides", { body: { user: "ravi", ...day }, cookie: nia });
    check("...but not someone else's", r.status === 401);
    check("...and nothing was written", rows(db, "SELECT * FROM rides WHERE user_slug = 'ravi'").length === 0);

    r = await call(db, "POST", "/api/rides", { body: { user: "carter", ...day }, cookie: nia });
    check("...not even into a rider who predates accounts", r.status === 401);

    r = await call(db, "POST", "/api/rides", { body: { user: "nia", ...day } });
    check("signed out, a ride write is still a 401", r.status === 401);
    r = await call(db, "POST", "/api/rides", { body: { user: "carter", ...day }, token: PW });
    check("the shared admin password still logs for anyone (unchanged)",
      r.status === 200, JSON.stringify(r.data));

    // Deleting one ride: the owner is on the row, not in the request.
    const mine = rows(db, "SELECT id FROM rides WHERE user_slug = 'nia'")[0].id;
    const theirs = rows(db, "SELECT id FROM rides WHERE user_slug = 'carter'")[0].id;
    r = await call(db, "DELETE", "/api/ride", { body: { i: theirs }, cookie: nia });
    check("a rider cannot delete a ride out of someone else's log", r.status === 401
      && rows(db, "SELECT * FROM rides WHERE id = " + theirs).length === 1);
    r = await call(db, "DELETE", "/api/ride", { body: { i: mine }, cookie: nia });
    check("...but can delete their own", r.status === 200
      && rows(db, "SELECT * FROM rides WHERE id = " + mine).length === 0);

    r = await call(db, "POST", "/api/credit", { body: { user: "ravi", coaster_id: 3 }, cookie: nia });
    check("credits follow the same rule", r.status === 401);
    r = await call(db, "POST", "/api/credit", { body: { user: "nia", coaster_id: 3 }, cookie: nia });
    check("...for you as well as against you", r.status === 200);
    r = await call(db, "DELETE", "/api/credit", { body: { user: "ravi", coaster_id: 1 }, cookie: nia });
    check("removing a credit from another rider is refused", r.status === 401);

    // Adding to the coaster list IS open to any account (2026-09-16) — see
    // "Adding to the shared list" below. Editing it is the part that is not.
    r = await call(db, "POST", "/api/coaster", { body: { name: "New One", park: "Cedar Point" }, cookie: nia });
    check("an account DOES open adding to the coaster list", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/merge", { body: { from: 1, to: 2 }, cookie: nia });
    check("...but not merging what is already on it", r.status === 401, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/user", { body: { name: "Someone" }, cookie: nia });
    check("...nor adding riders by hand", r.status === 401);
  }

  console.log("\n/admin — last active and the site overview");
  {
    const db = freshDb();
    const rider = await signedUp(db, "rider@example.com", "Rider");
    const boss = await signedUp(db, "boss@example.com", "Boss");
    db.exec("UPDATE accounts SET is_admin = 1 WHERE slug = 'boss'");

    let r = await callNoPassword(db, "GET", "/api/admin/overview", { cookie: rider });
    check("a rider who is not an admin gets a 401", r.status === 401);
    r = await callNoPassword(db, "GET", "/api/admin/overview");
    check("...and so does nobody", r.status === 401);

    db.exec("UPDATE accounts SET seen = '2026-01-01 00:00:00' WHERE slug = 'rider'");
    await callNoPassword(db, "GET", "/api/auth/me", { cookie: rider });
    check("using the site with a live session moves 'last active'",
      rows(db, "SELECT seen FROM accounts WHERE slug = 'rider'")[0].seen > "2026-01-02");
    db.exec("UPDATE accounts SET seen = datetime('now','-10 minutes') WHERE slug = 'rider'");
    const before = rows(db, "SELECT seen FROM accounts WHERE slug = 'rider'")[0].seen;
    await callNoPassword(db, "GET", "/api/auth/me", { cookie: rider });
    check("...but at most once an hour", rows(db, "SELECT seen FROM accounts WHERE slug = 'rider'")[0].seen === before);

    r = await callNoPassword(db, "GET", "/api/admin/overview", { cookie: boss });
    check("an admin account gets the overview", r.status === 200 && r.data.riders.length >= 2, JSON.stringify(r.data).slice(0, 300));
    check("...with every rider's last-active time", r.data.riders.every(x => "seen" in x && "credits" in x));
    check("...and no email addresses anywhere in it", !JSON.stringify(r.data).includes("@example.com"));
    check("...and the site totals", r.data.totals.accounts === 2 && r.data.totals.active.day === 2, JSON.stringify(r.data.totals));

    // Everyone's latest park days, for the tickets at the bottom of /admin.
    const [ca, cb] = rows(db, "SELECT id FROM coasters ORDER BY id LIMIT 2").map(x => x.id);
    db.exec("DELETE FROM rides WHERE user_slug IN ('rider','boss')");
    for (const [u, c, d] of [["rider", ca, "'2026-05-01'"], ["rider", ca, "'2026-05-02'"], ["rider", ca, "'2026-05-02'"], ["rider", cb, "'2026-05-02'"], ["boss", ca, "NULL"], ["boss", ca, "'2026-06-01'"], ["boss", cb, "'2999-01-01'"]])
      db.exec("INSERT INTO rides (user_slug, coaster_id, d) VALUES ('" + u + "', " + c + ", " + d + ")");
    // Unmatched import lines, and Remove (2026-12-27).
    {
      db.exec(readFileSync(join(ROOT, "migrations", "618-import-misses.sql"), "utf8"));
      const M = (cookie, body) => callNoPassword(db, "POST", "/api/import-misses", { cookie, body }), left = () => rows(db, "SELECT user_slug, name FROM import_misses ORDER BY user_slug, name").map(x => x.user_slug + ":" + x.name).join();
      const l = [{ n: "Zed", p: "Nowhere", t: "Nowhere" }, { n: "Ypsilon", p: "", t: "" }];
      await M(rider, { lines: l }); await M(boss, { lines: l });
      await M(rider, { lines: [l[1]], gone: [l[0]] });
      check("a removed import line leaves the review list, for that rider only", left() === "boss:Ypsilon,boss:Zed,rider:Ypsilon", left());
      await M(rider, { lines: l, gone: [] });
      check("...and Undo puts it back", left() === "boss:Ypsilon,boss:Zed,rider:Ypsilon,rider:Zed", left());
    }
    // Imported lists, kept until they are on the count (650).
    {
      const L = (method, cookie, body, q) => callNoPassword(db, method, "/api/import-list" + (q || ""), { cookie, body });
      r = await L("POST", rider, { user: "rider", text: "Raptor" });
      check("with no table, keeping a list answers 503 and names the file", r.status === 503 && /650/.test(r.data.error));
      db.exec(readFileSync(join(ROOT, "migrations", "650-import-lists.sql"), "utf8"));
      r = await L("POST", rider, { user: "rider", text: "Raptor - Cedar Point", picks: { "a\u0000b": 5 }, lines: 1, chosen: 1 });
      const id = r.data.id;
      check("a list is kept the moment it is read", r.status === 200 && id > 0, JSON.stringify(r.data));
      r = await L("GET", rider, undefined, "?user=rider");
      check("...and handed back with its picks", r.data.list && r.data.list.text === "Raptor - Cedar Point" && r.data.list.picks["a\u0000b"] === 5, JSON.stringify(r.data));
      check("...but never to someone signed out", (await callNoPassword(db, "GET", "/api/import-list?user=rider", {})).status === 401);
      check("...nor another rider's", (await L("GET", rider, undefined, "?user=boss")).status === 401 && (await L("POST", rider, { user: "boss", text: "x" })).status === 401);
      r = await L("POST", rider, { user: "rider", id, text: "Raptor - Cedar Point", lines: 1, state: "failed", error: "HTTP 500" });
      check("a failed save updates the same row", r.data.id === id && rows(db, "SELECT * FROM import_lists").length === 1);
      check("the admin list is admin only", (await callNoPassword(db, "GET", "/api/admin/import-lists", { cookie: rider })).status === 401);
      r = await callNoPassword(db, "GET", "/api/admin/import-lists", { cookie: boss });
      check("...and shows it, with the error", r.data.rows.length === 1 && r.data.rows[0].error === "HTTP 500", JSON.stringify(r.data));
      r = await callNoPassword(db, "GET", "/api/admin/import-lists?id=" + id, { cookie: boss });
      check("...and its text", r.data.text === "Raptor - Cedar Point");
      await L("POST", rider, { user: "rider", id, text: "Raptor - Cedar Point", state: "done", added: 1 });
      check("once added it is not offered again", (await L("GET", rider, undefined, "?user=rider")).data.list === null
        && (await callNoPassword(db, "GET", "/api/admin/import-lists", { cookie: boss })).data.rows.length === 0);
      // The admin's unmatched lines: only what is still open (2026-12-29).
      {
        const open = async () => (await callNoPassword(db, "GET", "/api/admin/import-misses", { cookie: boss })).data.rows.map(x => x.name + ":" + x.n + ":" + x.site).sort().join();
        const nm = rows(db, "SELECT name FROM coasters WHERE id = " + ca)[0].name, some = rows(db, "SELECT COUNT(*) n FROM coasters WHERE LOWER(name) = LOWER('" + nm.replace(/'/g, "''") + "')")[0].n;
        db.exec("DELETE FROM import_misses");
        const put = (u, n, at) => db.prepare("INSERT INTO import_misses (user_slug, k, name, park, at) VALUES (?,?,?,'',?)").run(u, n.toLowerCase() + "|", n, at), now = new Date().toISOString();
        put("rider", "Zed", "2020-01-01T00:00:00.000Z"); put("boss", "Zed", "2020-01-01T00:00:00.000Z"); put("rider", nm, now); put("rider", "Skipped", now); put("nobody", nm, now);
        const got = await open(), want = [nm + ":1:" + some, "Skipped:1:0", "Zed:1:0"].sort().join();
        check("open import lines leave out finished tries and coasters the rider has", got === want, got + " / " + want);
        db.exec("DELETE FROM import_misses");
      }
      db.exec("UPDATE import_lists SET at = '2020-01-01T00:00:00.000Z'");
      r = await L("POST", rider, { user: "rider", text: "Gemini" });
      check("old lists are cleared out", rows(db, "SELECT text FROM import_lists").map(x => x.text).join() === "Gemini");
      await L("DELETE", rider, { user: "rider", id: r.data.id });
      check("a rider can discard one", rows(db, "SELECT * FROM import_lists").length === 0);
    }
    r = await callNoPassword(db, "GET", "/api/admin/visits", { cookie: rider });
    check("the latest visits are admin only", r.status === 401);
    r = await callNoPassword(db, "GET", "/api/admin/visits", { cookie: boss });
    const mine = (r.data.visits || []).filter(v => v.slug === "rider" || v.slug === "boss");
    check("...newest day first, no future or undated ones", mine.map(v => v.slug + v.d).join() === "boss2026-06-01,rider2026-05-02,rider2026-05-01", JSON.stringify(r.data).slice(0, 400));
    check("...laps counted, and new only the first time", mine.length === 3 && mine[1].name === "Rider" && mine[1].rides.find(x => x.c === ca).n === 2 && !mine[1].rides.find(x => x.c === ca).fresh
      && mine[1].rides.find(x => x.c === cb).fresh && mine[2].rides[0].fresh && !mine[0].rides[0].fresh);

    // Home's Latest park days: public, one a rider, their latest, today's included (2026-12-24).
    const ago = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
    db.exec("DELETE FROM rides");
    const ride = (u, c, d, n = 1) => { for (let i = 0; i < n; i++) db.exec("INSERT INTO rides (user_slug, coaster_id, d) VALUES ('" + u + "', " + c + ", '" + d + "')"); };
    ride("rider", ca, ago(0), 40); ride("rider", ca, ago(3), 2); ride("rider", ca, ago(5), 30); ride("rider", cb, ago(20), 50); ride("boss", cb, ago(4));
    r = await callNoPassword(db, "GET", "/api/park-days");
    check("park days are public, one a rider, newest first", r.status === 200 && r.data.days.map(v => v.slug + v.d).join() === "rider" + ago(0) + ",boss" + ago(4), JSON.stringify(r.data).slice(0, 400));
    ride("boss", cb, new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10));
    r = await callNoPassword(db, "GET", "/api/park-days/archive");
    check("...and never a day that has not come yet", r.data.days.every(v => v.d <= new Date(Date.now() + 14 * 36e5).toISOString().slice(0, 10)), JSON.stringify(r.data.days.map(v => v.slug + v.d)));
    r = await callNoPassword(db, "GET", "/api/activity?riders=1&actor=rider,boss");
    check("the feed takes several riders", r.status === 200 && new Set(r.data.events.map(e => e.actor)).size === 2 && r.data.events.every(e => ["rider", "boss"].includes(e.actor)), JSON.stringify(r.data).slice(0, 300));
  }

  console.log("\nPark days: people who went together share a ticket, and the archive pages");
  {
    const db = freshDb();
    db.exec("DELETE FROM rides");
    const ids = db.prepare("SELECT id, park FROM coasters WHERE park IS NOT NULL ORDER BY id").all();
    const here = ids.filter(c => c.park === ids[0].park).map(c => c.id), other = ids.find(c => c.park !== ids[0].park);
    for (const n of ["pa", "pb", "pc"]) db.prepare("INSERT INTO users (slug, name) VALUES (?, ?)").run(n, n.toUpperCase());
    const ride = (u, d, c, n = 1) => { for (let i = 0; i < n; i++) db.prepare("INSERT INTO rides (user_slug, coaster_id, d) VALUES (?, ?, ?)").run(u, c, d); };
    db.exec("INSERT INTO follows (follower, followee, at) VALUES ('pb', 'pa', '2026-01-01')");
    ride("pa", "2026-01-05", here[0], 3); ride("pb", "2026-01-05", here[0]); ride("pc", "2026-01-05", here[0]);
    if (other) { ride("pa", "2026-01-04", here[0]); ride("pb", "2026-01-04", other.id); }
    let r = await callNoPassword(db, "GET", "/api/park-days/archive");
    const five = r.data.days.filter(v => v.d === "2026-01-05"), g = five.find(v => v.with);
    check("riders who follow each other share a day", r.status === 200 && five.length === 2 && g && g.slug === "pa" && g.with.length === 1 && g.with[0].slug === "pb", JSON.stringify(r.data));
    // Their own rank rides along, by order (pos can have gaps), a M\u00f6bius counted twice taking two places.
    {
      db.exec("INSERT INTO coasters (id, name, park, type) VALUES (9901, 'Elsewhere', 'Nowhere', 'Steel')");
      db.prepare("INSERT INTO rankings (user_slug, coaster_id, pos) VALUES ('pa', ?, 3), ('pa', ?, 7)").run(9901, here[0]);
      const rk = async () => { const x = await callNoPassword(db, "GET", "/api/park-days/archive"); return x.data.days.map(v => [v, ...(v.with || [])]).flat().filter(p => p.d === "2026-01-05" || !p.d).map(p => p.slug + (p.rides[0].rank || "")).sort().join(); };
      let k = await rk();
      check("park days carry the rider's own rank, blank when unranked", k === "pa2,pb,pc", k);
      db.exec("DELETE FROM rankings WHERE user_slug = 'pa'"); db.exec("DELETE FROM coasters WHERE id = 9901");
    }
    check("...a stranger there that day stays apart", five.some(v => v.slug === "pc" && !v.with));
    check("...and so do friends at different parks", !other || r.data.days.filter(v => v.d === "2026-01-04" && !v.with).length === 2);
    r = await callNoPassword(db, "GET", "/api/park-days/archive?who=pc");
    check("the archive narrows to some riders", r.data.days.length === 1 && r.data.days[0].slug === "pc" && r.data.next === null);
    r = await callNoPassword(db, "GET", "/api/park-days/archive?latest=1&who=pa,pc");
    check("Home's Friends: one ticket a rider, only theirs", r.data.days.length === 2 && r.data.days.every(v => v.d === "2026-01-05" && !v.with), JSON.stringify(r.data.days.map(v => v.slug + v.d)));
    const tdy = new Date().toISOString().slice(0, 10);
    ride("pc", tdy, here[0]);
    r = await callNoPassword(db, "GET", "/api/park-days/archive?latest=1&who=pa,pc");
    check("a friend's day shows the same day", r.data.days.some(v => v.d === tdy && v.slug === "pc"), JSON.stringify(r.data.days.map(v => v.slug + v.d)));
    db.prepare("DELETE FROM rides WHERE user_slug = 'pc' AND d = ?").run(tdy);
    r = await callNoPassword(db, "GET", "/api/park-days");
    check("Home shows a pair once", r.data.days.length === 2 && !!r.data.days.find(v => v.with), JSON.stringify(r.data.days.map(v => v.slug)));
    for (let i = 0; i < 60; i++) ride("pa", new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10), here[0]);
    ride("pb", "2025-01-26", here[0]);
    const seen = []; let from = 0;
    for (let k = 0; from !== null && k < 9; k++) { r = await callNoPassword(db, "GET", "/api/park-days/archive?from=" + from); for (const v of r.data.days) for (const p of [v, ...(v.with || [])]) seen.push(p.slug + v.d); from = r.data.next; }
    check("every day comes up once across the pages", from === null && seen.length === new Set(seen).size && seen.length === db.prepare("SELECT COUNT(*) n FROM (SELECT DISTINCT user_slug, d FROM rides)").get().n, seen.length);
  }

  console.log("\nAdmin accounts open the shared database, so the password is optional");
  {
    const db = freshDb();
    const rider = await signedUp(db, "rider@example.com", "Rider");
    const boss = await signedUp(db, "boss@example.com", "Boss");
    db.exec("UPDATE accounts SET is_admin = 1 WHERE slug = 'boss'");

    // The whole point: everything /add, /edit and /import write, with no
    // password anywhere.
    let r = await call(db, "POST", "/api/coaster",
      { body: { name: "Iron Gwazi", park: "Busch Gardens Tampa" }, cookie: boss });
    check("an admin account can add a coaster", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "PUT", "/api/park",
      { body: { name: "Busch Gardens Tampa", lat: 28.03, lon: -82.42, region: "Florida, US" }, cookie: boss });
    check("...and place a park", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/user", { body: { name: "Newcomer" }, cookie: boss });
    check("...and add a rider", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/admin/invite", { body: { slug: "cole" }, cookie: boss });
    check("...and mint an invite, which is how the password stops being needed",
      r.status === 200 && /\/account\?claim=/.test(r.data.url || ""), JSON.stringify(r.data));
    r = await call(db, "POST", "/api/admin/login", { cookie: boss });
    check("...and the gate check the pages use says yes, via the account",
      r.status === 200 && r.data.via === "account", JSON.stringify(r.data));

    // An ordinary rider may add a coaster, and nothing else here.
    r = await call(db, "POST", "/api/coaster",
      { body: { name: "Newly Ridden", park: "Cedar Point" }, cookie: rider });
    check("a plain rider account can add a coaster", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "PUT", "/api/coaster/1", { body: { name: "Sneaky" }, cookie: rider });
    check("...but cannot rewrite one that is already there", r.status === 401);
    r = await call(db, "POST", "/api/user", { body: { name: "Nobody" }, cookie: rider });
    check("...nor add a rider", r.status === 401);
    r = await call(db, "POST", "/api/merge", { body: { from: 1, to: 2 }, cookie: rider });
    check("...nor merge coasters", r.status === 401);
    r = await call(db, "POST", "/api/admin/login", { cookie: rider });
    check("...and the gate check says no", r.status === 401);
    r = await call(db, "POST", "/api/coaster", { body: { name: "Sneaky", park: "Cedar Point" } });
    check("signed out, still no", r.status === 401);

    // The password has not stopped working; it is just no longer the only key.
    r = await call(db, "POST", "/api/coaster",
      { body: { name: "Velocicoaster", park: "Islands of Adventure" }, token: PW });
    check("the shared password still works as break-glass", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/admin/login", { token: PW });
    check("...and reports itself as the password, not an account",
      r.status === 200 && r.data.via === "password", JSON.stringify(r.data));

    // And with no ADMIN_PASSWORD configured at all, accounts are the only way in.
    const noPw = await callNoPassword(db, "POST", "/api/coaster",
      { body: { name: "No Password Here", park: "Cedar Point" }, cookie: boss });
    check("an admin account works even with ADMIN_PASSWORD unset entirely",
      noPw.status === 200, JSON.stringify(noPw.data));
  }

  console.log("\nAccounts — rankings close as riders claim them");
  {
    const db = freshDb();
    let r = await call(db, "PUT", "/api/rankings/carter", { body: { order: [1, 2] } });
    check("an unclaimed rider's rankings stay open, as before accounts", r.status === 200,
      JSON.stringify(r.data));

    const nia = await signedUp(db, "nia@example.com", "Nia");
    r = await call(db, "PUT", "/api/rankings/nia", { body: { order: [1] } });
    check("a claimed rider's rankings are closed to the public", r.status === 401);
    r = await call(db, "PUT", "/api/rankings/nia", { body: { order: [1] }, cookie: nia });
    check("...and open to its owner", r.status === 200, JSON.stringify(r.data));

    // The one write on the site with NO admin override. A ranking is an
    // opinion, not data that can be wrong, so there is no repair an admin needs
    // to make to it — and being able to reorder someone's favourites is exactly
    // the power nobody should hold. Carter's call, 2026-09-15.
    r = await call(db, "PUT", "/api/rankings/nia", { body: { order: [2] }, token: PW });
    check("the shared admin password does NOT open someone else's ranking", r.status === 401,
      JSON.stringify(r.data));

    const boss = await signedUp(db, "boss@example.com", "Boss");
    db.exec("UPDATE accounts SET is_admin = 1 WHERE slug = 'boss'");
    r = await call(db, "PUT", "/api/rankings/nia", { body: { order: [3] }, cookie: boss });
    check("...nor does an admin account", r.status === 401, JSON.stringify(r.data));
    check("...and the owner's order is exactly as they left it",
      rows(db, "SELECT coaster_id FROM rankings WHERE user_slug='nia' ORDER BY pos")
        .map(x => x.coaster_id).join(",") === "1");

    r = await call(db, "GET", "/api/rankings/nia");
    check("a claimed ranking says so, so the page can go read-only",
      r.status === 200 && r.data.claimed === true, JSON.stringify(r.data));
    r = await call(db, "GET", "/api/rankings/cole");
    check("...and an unclaimed one says that too", r.status === 200 && r.data.claimed === false,
      JSON.stringify(r.data));
  }

  console.log("\nAccounts — claiming a rider who predates accounts");
  {
    const db = freshDb();
    let r = await call(db, "POST", "/api/admin/invite", { body: { slug: "carter" } });
    check("only an admin can mint an invite", r.status === 401);
    r = await call(db, "POST", "/api/admin/invite", { body: { slug: "nobody" }, token: PW });
    check("an invite for a rider who does not exist is a 404", r.status === 404);
    r = await call(db, "POST", "/api/admin/invite", { body: { slug: "carter" }, token: PW });
    check("an invite hands back a claim URL", r.status === 200
      && /^https:\/\/coasterhub\.org\/account\?claim=[0-9a-f]{64}$/.test(r.data.url || ""), r.data.url);
    const code = r.data.url.split("=")[1];

    const look = await call(db, "GET", "/api/auth/invite?code=" + code);
    check("the claim page can look the invite up by code",
      look.status === 200 && look.data.slug === "carter" && look.data.name === "Carter");
    check("a bogus code 404s", (await call(db, "GET", "/api/auth/invite?code=nope")).status === 404);

    r = await call(db, "POST", "/api/auth/claim",
      { body: { code, email: "carter@example.com", password: "riding-things" } });
    check("claiming binds a new login to the EXISTING rider", r.status === 200 && r.data.slug === "carter");
    check("...and Carter's rides are untouched",
      rows(db, "SELECT * FROM rides WHERE user_slug = 'carter'").length === 3);
    check("...and no second rider was created", rows(db, "SELECT * FROM users").length === 3);
    // Signing up records `user_added` because the rider is new. Claiming makes
    // no rider, so before this it recorded nothing and somebody taking over
    // their own page never reached /changes.
    {
      const said = rows(db, "SELECT actor, subject FROM activity WHERE kind = 'claimed'");
      check("...and the feed says somebody made an account",
        said.length === 1 && said[0].actor === "carter" && said[0].subject === "Carter",
        JSON.stringify(said));
    }

    const carter = r.cookie;
    r = await call(db, "POST", "/api/rides",
      { body: { user: "carter", d: "2026-02-02", entries: [{ c: 2, n: 1 }] }, cookie: carter });
    check("...so he can now log his own day without the shared password", r.status === 200);

    r = await call(db, "POST", "/api/auth/claim",
      { body: { code, email: "someone-else@example.com", password: "riding-things" } });
    check("an invite is single use", r.status === 410, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/admin/invite", { body: { slug: "carter" }, token: PW });
    check("and a claimed rider cannot be re-invited", r.status === 409);
  }

  console.log("\nAccounts — changing your password");
  {
    const db = freshDb();
    const nia = await signedUp(db, "nia@example.com", "Nia");
    let r = await call(db, "POST", "/api/auth/password", { body: { current: "riding-things", password: "longer-one" } });
    check("signed out, you cannot change a password", r.status === 401);
    r = await call(db, "POST", "/api/auth/password", { body: { current: "wrong", password: "longer-one" }, cookie: nia });
    check("the current password is required", r.status === 401);
    r = await call(db, "POST", "/api/auth/password", { body: { current: "riding-things", password: "short" }, cookie: nia });
    check("the new one still has to be long enough", r.status === 400);
    r = await call(db, "POST", "/api/auth/password", { body: { current: "riding-things", password: "longer-one" }, cookie: nia });
    check("with the current password it changes", r.status === 200);
    check("...and every other session is dropped", rows(db, "SELECT * FROM sessions").length === 1);
    check("...leaving the old cookie dead",
      (await call(db, "GET", "/api/auth/me", { cookie: nia })).data.account === null);
    check("...and the new one working",
      (await call(db, "GET", "/api/auth/me", { cookie: r.cookie })).data.account.slug === "nia");
    check("...and the old password no longer signs in",
      (await call(db, "POST", "/api/auth/login", { body: { email: "nia@example.com", password: "riding-things" } })).status === 401);
  }

  console.log("\nAccounts — switching between linked ones");
  {
    const db = freshDb();
    const mum = await signedUp(db, "mum@example.com", "Mum"), one = await signedUp(db, "one@example.com", "Onekid");
    const boss = await signedUp(db, "boss@example.com", "Boss"), tester = await signedUp(db, "tester@example.com", "Tester");
    const nosy = await signedUp(db, "nosy@example.com", "Nosy");
    const id = (s) => rows(db, "SELECT id FROM accounts WHERE slug = '" + s + "'")[0].id;
    const me = async (cookie) => (await call(db, "GET", "/api/auth/me", { cookie })).data.account;
    const go = (slug, cookie) => call(db, "POST", "/api/auth/switch", { body: { slug }, cookie });
    check("nobody linked: nothing offered", (await me(mum)).linked === undefined);
    db.exec(`UPDATE accounts SET is_admin = 1 WHERE slug = 'boss';
      INSERT INTO account_links VALUES (${id("mum")},1,''),(${id("onekid")},1,''),(${id("boss")},2,''),(${id("tester")},2,'')`);
    check("linked: each is offered the other", (await me(mum)).linked[0].slug === "onekid" && (await me(one)).linked[0].slug === "mum");
    check("signed out, no switching", (await go("onekid")).status === 401);
    check("a stranger cannot switch in", (await go("mum", nosy)).status === 403);
    check("nor into another group", (await go("tester", mum)).status === 403);
    let r = await go("onekid", mum);
    const asKid = r.cookie;
    check("a linked account switches", r.status === 200 && (await me(asKid)).slug === "onekid");
    check("...and the old cookie is spent", (await me(mum)) === null);
    check("...and writes as that rider", (await call(db, "POST", "/api/rides", { body: { user: "onekid", entries: [{ c: 1, d: "2026-05-05" }] }, cookie: asKid })).status === 200);
    check("...without going there, one day saves for a linked account", (await call(db, "POST", "/api/rides", { body: { user: "mum", d: "2026-05-06", entries: [{ c: 2, n: 2 }] }, cookie: asKid })).status === 200
      && rows(db, "SELECT * FROM rides WHERE user_slug = 'mum' AND d = '2026-05-06'").length === 2);
    check("...but not a stranger", (await call(db, "POST", "/api/rides", { body: { user: "mum", d: "2026-05-06", entries: [{ c: 2, n: 1 }] }, cookie: nosy })).status === 401);
    check("...nor for an admin from the linked login", (await call(db, "POST", "/api/rides", { body: { user: "boss", d: "2026-05-06", entries: [{ c: 2, n: 1 }] }, cookie: tester })).status === 401);
    check("...and deleting a day is still only your own", (await call(db, "PUT", "/api/day", { body: { user: "mum", from: "2026-05-06", entries: [] }, cookie: asKid })).status === 401);
    r = await go("mum", asKid);
    check("...and back", r.status === 200 && (await me(r.cookie)).slug === "mum");
    check("the kid's own login gets in too", (await go("mum", one)).status === 200);
    check("a linked login is never offered an admin", (await me(tester)).linked === undefined);
    check("...nor let into one", (await go("boss", tester)).status === 403);
    r = await go("tester", boss);
    const away = r.cookie;
    check("an admin goes into theirs", r.status === 200 && (await me(away)).slug === "tester" && !(await me(away)).admin);
    check("...is offered the way back", (await me(away)).linked[0].slug === "boss");
    const own = (await call(db, "POST", "/api/auth/login", { body: { login: "boss", password: "riding-things" } })).cookie;
    await call(db, "POST", "/api/auth/password", { body: { current: "riding-things", password: "longer-one" }, cookie: own });
    check("a password change ends sessions switched from that account", (await me(away)) === null);
    r = await call(db, "POST", "/api/auth/login", { body: { login: "boss", password: "longer-one" } });
    r = await go("tester", r.cookie); r = await go("boss", r.cookie);
    check("...and there and back is an admin again", r.status === 200 && (await me(r.cookie)).admin);
  }

  console.log("\nAccounts — a database where the migration has not run yet");
  {
    // The deploy order is: push (Worker goes live) then run the migration by
    // hand. Everything has to keep working in the gap, or a rankings save 500s
    // on "no such table: accounts" for everyone.
    const db = freshDb();
    db.exec("DROP TABLE sessions; DROP TABLE invites; DROP TABLE accounts;");

    let r = await call(db, "PUT", "/api/rankings/carter", { body: { order: [1, 2] } });
    check("rankings still save", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/rides",
      { body: { user: "carter", d: "2026-03-03", entries: [{ c: 1, n: 1 }] }, token: PW });
    check("the shared password still logs rides", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/rides",
      { body: { user: "carter", d: "2026-03-03", entries: [{ c: 1, n: 1 }] } });
    check("...and an unauthorized one is still refused, not a 500", r.status === 401);
    r = await call(db, "GET", "/api/auth/me");
    check("/api/auth/me answers 'nobody', so every page still renders",
      r.status === 200 && r.data.account === null, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/auth/login", { body: { email: "a@b.c", password: "whatever" } });
    check("signing in says the feature is not deployed, rather than 500ing", r.status === 503);
    r = await call(db, "POST", "/api/admin/invite", { body: { slug: "carter" }, token: PW });
    check("minting an invite names the migration to run", r.status === 503
      && /003-accounts/.test(r.data.error || ""), JSON.stringify(r.data));
    r = await call(db, "GET", "/api/rides/carter");
    check("and ordinary reads are untouched", r.status === 200);
  }

  console.log("\nRanking a coaster makes it a credit");
  {
    const db = freshDb();
    // Cole starts with one ride (coaster 1) and no rankings.
    let r = await call(db, "PUT", "/api/rankings/cole", { body: { order: [1, 2, 3] } });
    check("ranking coasters they have never logged gives them the credits",
      r.status === 200 && r.data.credited === 2, JSON.stringify(r.data));
    r = await call(db, "GET", "/api/rides/cole");
    check("...so the count moves from 1 to 3", r.status === 200
      && new Set(r.data.rides.map(x => x.c)).size === 3, JSON.stringify(r.data));
    check("...the new rows are undated, like a list ticked off",
      rows(db, "SELECT * FROM rides WHERE user_slug='cole' AND coaster_id IN (2,3)")
        .every(x => x.d === null));
    check("...and the one they already had was not duplicated",
      rows(db, "SELECT * FROM rides WHERE user_slug='cole' AND coaster_id=1").length === 1);

    r = await call(db, "PUT", "/api/rankings/cole", { body: { order: [3, 2, 1] } });
    check("re-saving the same coasters in a new order credits nothing more",
      r.status === 200 && r.data.credited === 0, JSON.stringify(r.data));
    check("...and the ride rows are unchanged",
      rows(db, "SELECT * FROM rides WHERE user_slug='cole'").length === 3);

    // The asymmetry: ranking adds, un-ranking never takes away.
    r = await call(db, "PUT", "/api/rankings/cole", { body: { order: [1] } });
    check("dropping a coaster off the ranking keeps the credit",
      r.status === 200 && rows(db, "SELECT * FROM rides WHERE user_slug='cole'").length === 3,
      JSON.stringify(r.data));

    // A rider's real dated history must not be touched by any of this.
    const carterBefore = rows(db, "SELECT * FROM rides WHERE user_slug='carter'").length;
    await call(db, "PUT", "/api/rankings/carter", { body: { order: [1, 2] } });
    check("a rider who already rode everything they ranked gains nothing",
      rows(db, "SELECT * FROM rides WHERE user_slug='carter'").length === carterBefore);
    r = await call(db, "GET", "/api/rides/carter");
    check("...and their dated rides keep their dates",
      r.data.rides.filter(x => x.d === "2024-06-01").length === 2, JSON.stringify(r.data));

    // Clearing a ranking entirely is not a way to lose a count.
    r = await call(db, "PUT", "/api/rankings/cole", { body: { order: [] } });
    check("clearing the ranking credits nothing and removes nothing",
      r.status === 200 && r.data.credited === 0
      && rows(db, "SELECT * FROM rides WHERE user_slug='cole'").length === 3, JSON.stringify(r.data));

    // The feed should say the count moved, not just that a list was reordered —
    // but as ONE entry, since the rider did one thing.
    const feed = rows(db, "SELECT kind, actor, n, detail FROM activity WHERE actor='cole' ORDER BY id");
    const ranking = feed.filter(x => x.kind === "ranking");
    check("the credits gained are recorded on the ranking entry",
      ranking.length === 1 && JSON.parse(ranking[0].detail).credited === 2, JSON.stringify(feed));
    check("...and not as a second entry claiming a separate event",
      feed.filter(x => x.kind === "credits").length === 0, JSON.stringify(feed));
  }

  console.log("\nRanking credits respect who may write");
  {
    const db = freshDb();
    const nia = await signedUp(db, "nia@example.com", "Nia");
    // An unclaimed rider's rankings are still open (see above), and that must
    // not become a way to write rides into their count from outside.
    let r = await call(db, "PUT", "/api/rankings/cole", { body: { order: [2] } });
    check("an unclaimed rider's open rankings still credit them", r.status === 200
      && r.data.credited === 1, JSON.stringify(r.data));
    r = await call(db, "PUT", "/api/rankings/nia", { body: { order: [1, 2] } });
    check("a claimed rider's rankings cannot be written by a stranger", r.status === 401);
    check("...so no credits appeared in their count",
      rows(db, "SELECT * FROM rides WHERE user_slug='nia'").length === 0);
    r = await call(db, "PUT", "/api/rankings/nia", { body: { order: [1, 2] }, cookie: nia });
    check("...but their own save credits them", r.status === 200 && r.data.credited === 2,
      JSON.stringify(r.data));
  }

  console.log("\nProfiles — renaming moves everything and leaves nothing behind");
  {
    const db = freshDb();
    const carter = await signedUp(db, "c@example.com", "Tempname");
    await call(db, "POST", "/api/rides",
      { body: { user: "tempname", d: "2026-05-05", entries: [{ c: 1, n: 2 }] }, cookie: carter });
    await call(db, "PUT", "/api/rankings/tempname", { body: { order: [1] }, cookie: carter });

    let r = await call(db, "POST", "/api/account/profile", { body: { username: "coasterdad" }, cookie: carter });
    check("the username can be changed", r.status === 200
      && r.data.slug === "coasterdad" && r.data.renamed === true && r.data.was === "tempname",
      JSON.stringify(r.data));

    r = await call(db, "GET", "/api/rides/coasterdad");
    check("...and the rides came with it", r.status === 200 && r.data.rides.length === 2, JSON.stringify(r.data));
    r = await call(db, "GET", "/api/rankings/coasterdad");
    check("...and so did the rankings", r.status === 200 && r.data.order.length === 1);
    check("...and the account still owns the rider",
      rows(db, "SELECT slug FROM accounts")[0].slug === "coasterdad");
    check("...and the activity feed follows, so the history stays attributed",
      rows(db, "SELECT * FROM activity WHERE actor='tempname'").length === 0
      && rows(db, "SELECT * FROM activity WHERE actor='coasterdad'").length > 0);

    // The old id is GONE — not forwarded. This is the behaviour Carter asked
    // for after seeing the alias version, so it is pinned here on purpose.
    check("nothing at all is left under the old username",
      rows(db, "SELECT * FROM users WHERE slug='tempname'").length === 0
      && rows(db, "SELECT * FROM rides WHERE user_slug='tempname'").length === 0
      && rows(db, "SELECT * FROM rankings WHERE user_slug='tempname'").length === 0
      && rows(db, "SELECT * FROM accounts WHERE slug='tempname'").length === 0);
    r = await call(db, "GET", "/api/rides/tempname");
    check("the old URL 404s rather than redirecting", r.status === 404, JSON.stringify(r.data));
    r = await call(db, "GET", "/api/user/tempname");
    check("...on every per-rider read path", r.status === 404);
    r = await call(db, "GET", "/api/rankings/tempname");
    check("...including rankings", r.status === 404);

    // Writes follow the account, which followed the rename.
    r = await call(db, "POST", "/api/rides",
      { body: { user: "coasterdad", d: "2026-06-06", entries: [{ c: 2, n: 1 }] }, cookie: carter });
    check("they can still log to their own count afterwards", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/rides",
      { body: { user: "tempname", d: "2026-06-06", entries: [{ c: 2, n: 1 }] }, cookie: carter });
    check("...and the old name is not a second way into their count", r.status === 401);

    // Renaming twice is just two moves.
    r = await call(db, "POST", "/api/account/profile", { body: { username: "airtime" }, cookie: carter });
    check("renaming again works and takes everything along", r.status === 200
      && (await call(db, "GET", "/api/rides/airtime")).data.rides.length === 3, JSON.stringify(r.data));
    check("...leaving neither of the previous names behind",
      rows(db, "SELECT * FROM users WHERE slug IN ('tempname','coasterdad')").length === 0);
  }

  console.log("\nProfiles — the names you may not take");
  {
    const db = freshDb();
    const nia = await signedUp(db, "nia@example.com", "Nia");
    await signedUp(db, "ravi@example.com", "Ravi");

    let r = await call(db, "POST", "/api/account/profile", { body: { username: "ravi" }, cookie: nia });
    check("a username already in use is refused", r.status === 409, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/account/profile", { body: { username: "stats" }, cookie: nia });
    check("a page name is refused", r.status === 409, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/account/profile", { body: { username: "a" }, cookie: nia });
    check("a one-character username is refused", r.status === 409);
    r = await call(db, "POST", "/api/account/profile", { body: { username: "carter" }, cookie: nia });
    check("an existing rider who predates accounts is still protected", r.status === 409);
    r = await call(db, "POST", "/api/account/profile", { body: { username: "   " }, cookie: nia });
    check("an empty username is refused rather than blanking the row", r.status === 400,
      JSON.stringify(r.data));
    check("...and nia is untouched by any of that",
      rows(db, "SELECT slug FROM users WHERE slug='nia'").length === 1);

    // A name someone has moved off is genuinely free. That is the flip side of
    // eliminating the old id rather than forwarding it, and is intended.
    await call(db, "POST", "/api/account/profile", { body: { username: "nia-two" }, cookie: nia });
    const ravi2 = await call(db, "POST", "/api/auth/login",
      { body: { email: "ravi@example.com", password: "riding-things" } });
    r = await call(db, "POST", "/api/account/profile", { body: { username: "nia" }, cookie: ravi2.cookie });
    check("a username its owner has moved off can be taken by someone else",
      r.status === 200 && r.data.slug === "nia", JSON.stringify(r.data));
    r = await call(db, "GET", "/api/rides/nia");
    check("...and it carries none of the previous holder's rides with it",
      r.status === 200 && r.data.user === "Ravi", JSON.stringify(r.data));
    r = await call(db, "GET", "/api/rides/nia-two");
    check("...while the original owner is intact under their new name",
      r.status === 200 && r.data.user === "Nia", JSON.stringify(r.data));
  }

  console.log("\nProfiles — who may edit whom");
  {
    const db = freshDb();
    const nia = await signedUp(db, "nia@example.com", "Nia");
    await signedUp(db, "ravi@example.com", "Ravi");

    // Refused outright, NOT quietly applied to the caller's own row — renaming
    // the wrong person is worse than an error, and is what the first cut did.
    let r = await call(db, "POST", "/api/account/profile", { body: { username: "stolen", slug_of: "ravi" }, cookie: nia });
    check("a rider cannot rename another rider", r.status === 401, JSON.stringify(r.data));
    check("...and Ravi keeps their username", rows(db, "SELECT slug FROM users WHERE slug='ravi'").length === 1);
    check("...and the caller was not renamed instead",
      rows(db, "SELECT slug FROM users WHERE slug='nia'").length === 1);
    r = await call(db, "POST", "/api/account/profile", { body: { username: "nobody" } });
    check("signed out, you cannot rename anyone", r.status === 401);

    db.exec("UPDATE accounts SET is_admin = 1 WHERE slug = 'nia'");
    r = await call(db, "POST", "/api/account/profile", { body: { username: "ravi-p", slug_of: "ravi" }, cookie: nia });
    check("an admin can rename someone else", r.status === 200 && r.data.slug === "ravi-p",
      JSON.stringify(r.data));
    check("...and that rider's rides moved with them",
      rows(db, "SELECT * FROM rides WHERE user_slug='ravi'").length === 0);
  }

  console.log("\nPassword reset — asking for a link");
  {
    const db = freshDb();
    await signedUp(db, "nia@example.com", "Nia");
    OUTBOX.length = 0;

    let r = await callMail(db, "POST", "/api/auth/forgot", { body: { email: "nia@example.com" } });
    check("asking for a link works", r.status === 200 && r.data.sent === true, JSON.stringify(r.data));
    check("...and one email went out, to that address", OUTBOX.length === 1
      && OUTBOX[0].body.to[0] === "nia@example.com", JSON.stringify(OUTBOX));
    check("...from the verified domain, not a gmail address",
      /@coasterhub\.org>?$/.test(String(OUTBOX[0].body.from).replace(/>$/, "") + ">"),
      OUTBOX[0].body.from);
    check("...with the API key as a bearer token", OUTBOX[0].auth === "Bearer re_test_key");
    check("...and a link in the body", !!linkToken(OUTBOX[0]), OUTBOX[0].body.text);
    check("...saying it is single use and how long it lasts",
      /works once/.test(OUTBOX[0].body.text) && /60 minutes/.test(OUTBOX[0].body.text),
      OUTBOX[0].body.text);
    check("...and telling someone who did not ask that nothing has changed",
      /ignore this email/.test(OUTBOX[0].body.text));
    check("the stored row is a HASH, not the token from the link",
      rows(db, "SELECT token FROM resets").every(x => x.token !== linkToken(OUTBOX[0])));

    // The part that must not leak: an unknown address gets the same answer.
    OUTBOX.length = 0;
    const unknown = await callMail(db, "POST", "/api/auth/forgot", { body: { email: "nobody@example.com" } });
    check("an unknown address gets the identical answer",
      unknown.status === 200 && JSON.stringify(unknown.data) === JSON.stringify(r.data),
      JSON.stringify(unknown.data));
    check("...but no email is sent and no row is written",
      OUTBOX.length === 0 && rows(db, "SELECT * FROM resets").length === 1);
    const malformed = await callMail(db, "POST", "/api/auth/forgot", { body: { email: "not-an-email" } });
    check("...as does a malformed one", malformed.status === 200 && OUTBOX.length === 0);

    r = await callMail(db, "POST", "/api/auth/forgot", { body: { email: "nia@example.com" }, noKey: true });
    check("with no API key configured it says so rather than pretending", r.status === 503,
      JSON.stringify(r.data));
  }

  console.log("\nPassword reset — using the link");
  {
    const db = freshDb();
    const old = await signedUp(db, "nia@example.com", "Nia");
    OUTBOX.length = 0;
    await callMail(db, "POST", "/api/auth/forgot", { body: { email: "nia@example.com" } });
    const token = linkToken(OUTBOX[0]);

    let r = await call(db, "GET", "/api/auth/reset?token=" + token);
    check("the page can check a link before showing the form",
      r.status === 200 && r.data.email === "nia@example.com", JSON.stringify(r.data));
    check("a forged token 404s", (await call(db, "GET", "/api/auth/reset?token=" + "a".repeat(64))).status === 404);

    r = await call(db, "POST", "/api/auth/reset", { body: { token, password: "short" } });
    check("the new password still has to be long enough", r.status === 400);
    r = await call(db, "POST", "/api/auth/reset", { body: { token, password: "a-whole-new-one" } });
    check("setting a new password works and signs you straight in",
      r.status === 200 && r.data.slug === "nia" && /^ch_sess=/.test(r.cookie || ""),
      JSON.stringify(r.data));
    check("...the new password signs in",
      (await call(db, "POST", "/api/auth/login",
        { body: { email: "nia@example.com", password: "a-whole-new-one" } })).status === 200);
    check("...the old one does not",
      (await call(db, "POST", "/api/auth/login",
        { body: { email: "nia@example.com", password: "riding-things" } })).status === 401);
    check("...and whoever was signed in before is signed out",
      (await call(db, "GET", "/api/auth/me", { cookie: old })).data.account === null);

    r = await call(db, "POST", "/api/auth/reset", { body: { token, password: "another-one-again" } });
    check("the link is single use", r.status === 410, JSON.stringify(r.data));
    check("...and says so rather than pretending it never existed",
      /already been used/.test(r.data.error || ""), JSON.stringify(r.data));
  }

  console.log("\nPassword reset — links that should not work");
  {
    const db = freshDb();
    await signedUp(db, "nia@example.com", "Nia");
    OUTBOX.length = 0;

    // Two requests: the older link must die when the newer one is used, or a
    // stale email in an inbox stays a way in.
    await callMail(db, "POST", "/api/auth/forgot", { body: { email: "nia@example.com" } });
    await callMail(db, "POST", "/api/auth/forgot", { body: { email: "nia@example.com" } });
    const first = linkToken(OUTBOX[0]), second = linkToken(OUTBOX[1]);
    check("two requests make two different links", first && second && first !== second);
    let r = await call(db, "POST", "/api/auth/reset", { body: { token: second, password: "the-new-one" } });
    check("the newest link works", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/auth/reset", { body: { token: first, password: "sneaky-one" } });
    check("...and using it kills the older one too", r.status === 410, JSON.stringify(r.data));

    // Expiry.
    OUTBOX.length = 0;
    await callMail(db, "POST", "/api/auth/forgot", { body: { email: "nia@example.com" } });
    const tok = linkToken(OUTBOX[0]);
    db.prepare("UPDATE resets SET expires = ? WHERE used IS NULL")
      .run(new Date(Date.now() - 60000).toISOString());
    r = await call(db, "GET", "/api/auth/reset?token=" + tok);
    check("an expired link is refused on the check", r.status === 410
      && /expired/.test(r.data.error || ""), JSON.stringify(r.data));
    r = await call(db, "POST", "/api/auth/reset", { body: { token: tok, password: "too-late-now" } });
    check("...and on the write", r.status === 410, JSON.stringify(r.data));
    check("...so the password did not change",
      (await call(db, "POST", "/api/auth/login",
        { body: { email: "nia@example.com", password: "the-new-one" } })).status === 200);
  }

  console.log("\nPassword reset — before migration 007 has run");
  {
    const db = freshDb();
    db.exec("DROP TABLE resets;");
    await signedUp(db, "nia@example.com", "Nia");
    let r = await callMail(db, "POST", "/api/auth/forgot", { body: { email: "nia@example.com" } });
    check("asking for a link names the missing setup rather than 500ing", r.status === 503,
      JSON.stringify(r.data));
    r = await call(db, "GET", "/api/auth/reset?token=" + "a".repeat(64));
    check("...as does checking one", r.status === 503, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/auth/login",
      { body: { email: "nia@example.com", password: "riding-things" } });
    check("and signing in normally is untouched", r.status === 200);
  }

  console.log("\nProfiles — a short bio");
  {
    const db = freshDb();
    const nia = await signedUp(db, "nia@example.com", "Nia");
    let r = await call(db, "POST", "/api/account/profile",
      { body: { bio: "Wood over steel, always." }, cookie: nia });
    check("a bio saves on its own, without touching the username",
      r.status === 200 && r.data.bio === "Wood over steel, always." && r.data.renamed === false,
      JSON.stringify(r.data));
    r = await call(db, "GET", "/api/user/nia");
    check("...and comes back on the public profile", r.data.bio === "Wood over steel, always.",
      JSON.stringify(r.data));

    r = await call(db, "POST", "/api/account/profile", { body: { bio: "x".repeat(281) }, cookie: nia });
    check("281 characters is too many", r.status === 400, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/account/profile", { body: { bio: "x".repeat(280) }, cookie: nia });
    check("...280 is fine", r.status === 200);
    r = await call(db, "POST", "/api/account/profile", { body: { bio: "" }, cookie: nia });
    check("an empty bio clears it rather than storing blank",
      r.status === 200 && r.data.bio === null
      && rows(db, "SELECT bio FROM users WHERE slug='nia'")[0].bio === null, JSON.stringify(r.data));

    const ravi = await signedUp(db, "ravi@example.com", "Ravi");
    r = await call(db, "POST", "/api/account/profile",
      { body: { bio: "not mine to write", slug_of: "nia" }, cookie: ravi });
    check("you cannot write someone else's bio", r.status === 401, JSON.stringify(r.data));
  }

  console.log("\nProfiles — the picture");
  {
    const db = freshDb();
    const nia = await signedUp(db, "nia@example.com", "Nia");
    const bucket = fakeR2();
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);

    let r = await callBin(db, "POST", "/api/account/avatar",
      { body: png, type: "image/png", cookie: nia, bucket });
    check("uploading a picture stores it and names the key",
      r.status === 200 && /^nia-[0-9a-f]{16}\.png$/.test(r.data.avatar || ""), JSON.stringify(r.data));
    check("...the object is really in the bucket", bucket.store.has(r.data.avatar));
    check("...and the rider row points at it",
      rows(db, "SELECT avatar FROM users WHERE slug='nia'")[0].avatar === r.data.avatar);
    const firstKey = r.data.avatar;

    r = await callBin(db, "GET", "/avatars/" + firstKey, { bucket });
    check("it serves from coasterhub.org, not a third party", r.status === 200
      && r.res.headers.get("content-type") === "image/png", r.res.headers.get("content-type"));
    check("...cached hard, which is safe because the key changes on replace",
      /immutable/.test(r.res.headers.get("cache-control") || ""), r.res.headers.get("cache-control"));

    // Replacing must not leave the old object behind.
    r = await callBin(db, "POST", "/api/account/avatar",
      { body: png, type: "image/jpeg", cookie: nia, bucket });
    check("replacing it writes a new key", r.status === 200 && r.data.avatar !== firstKey,
      JSON.stringify(r.data));
    check("...and deletes the old object rather than accumulating",
      !bucket.store.has(firstKey) && bucket.store.size === 1,
      [...bucket.store.keys()].join(","));

    r = await callBin(db, "GET", "/avatars/" + firstKey, { bucket });
    check("...so the old URL stops resolving", r.status === 404);

    // What must not be uploadable.
    r = await callBin(db, "POST", "/api/account/avatar",
      { body: png, type: "text/html", cookie: nia, bucket });
    check("an HTML file is refused — this is served from our own origin", r.status === 400,
      JSON.stringify(r.data));
    r = await callBin(db, "POST", "/api/account/avatar",
      { body: new Uint8Array(600 * 1024), type: "image/png", cookie: nia, bucket });
    check("an oversized image is refused", r.status === 413, JSON.stringify(r.data));
    r = await callBin(db, "POST", "/api/account/avatar",
      { body: png, type: "image/png", bucket });
    check("signed out, you cannot upload", r.status === 401);

    // Removing.
    const live = rows(db, "SELECT avatar FROM users WHERE slug='nia'")[0].avatar;
    r = await callBin(db, "DELETE", "/api/account/avatar", { cookie: nia, bucket });
    check("removing it clears the row and the object",
      r.status === 200 && r.data.avatar === null
      && rows(db, "SELECT avatar FROM users WHERE slug='nia'")[0].avatar === null
      && !bucket.store.has(live), JSON.stringify(r.data));

    // And with no bucket bound at all.
    r = await callBin(db, "POST", "/api/account/avatar",
      { body: png, type: "image/png", cookie: nia, bucket: null });
    check("with no R2 bucket bound it says so rather than 500ing", r.status === 503,
      JSON.stringify(r.data));
    r = await callBin(db, "GET", "/avatars/anything.png", { bucket: null });
    check("...and an avatar URL 404s rather than throwing", r.status === 404);
  }

  console.log("\nProfiles — avatars on the rider list");
  {
    const db = freshDb();
    const nia = await signedUp(db, "nia@example.com", "Nia");
    const bucket = fakeR2();
    const up = await callBin(db, "POST", "/api/account/avatar",
      { body: new Uint8Array([1,2,3]), type: "image/png", cookie: nia, bucket });
    const r = await call(db, "GET", "/api/users");
    const me = r.data.users.filter(u => u.slug === "nia")[0];
    check("the rider list carries the avatar key, so pickers can show faces",
      me && me.avatar === up.data.avatar, JSON.stringify(me));
    const other = r.data.users.filter(u => u.slug === "carter")[0];
    check("...and null for anyone without one", other && other.avatar === null,
      JSON.stringify(other));
  }

  console.log("\nAdding to the shared list — an account is enough");
  {
    const db = freshDb();
    const rider = await signedUp(db, "newbie@example.com", "Newbie");

    let r = await callNoPassword(db, "POST", "/api/coaster",
      { cookie: rider, body: { name: "Brand New", park: "Cedar Point", type: "Steel" } });
    check("a signed-in rider can add a coaster nobody has heard of",
      r.status === 200 && r.data.ok, JSON.stringify(r.data));
    const added = r.data.id;
    check("...and it is on the list straight away",
      (await call(db, "GET", "/api/coasters")).data.coasters.some(c => c.id === added));

    r = await callNoPassword(db, "POST", "/api/coaster", { body: { name: "Nope", park: "Cedar Point" } });
    check("a signed-OUT visitor still cannot", r.status === 401, JSON.stringify(r.data));

    r = await callNoPassword(db, "PUT", "/api/park",
      { cookie: rider, body: { name: "Brand New Park", region: "Somewhere" } });
    check("a signed-in rider can add a park their coaster needs",
      r.status === 200 && (await call(db, "GET", "/api/parks")).data["Brand New Park"], JSON.stringify(r.data));

    // The important half: creating is open, editing what is already there is not.
    await callNoPassword(db, "PUT", "/api/park",
      { cookie: rider, body: { name: "Cedar Point", region: "Moved, Nowhere", lat: 0, lon: 0 } });
    let parks = (await call(db, "GET", "/api/parks")).data;
    check("...but cannot move a park that already exists",
      parks["Cedar Point"].region === "Ohio, US" && parks["Cedar Point"].lat !== 0,
      JSON.stringify(parks["Cedar Point"]));

    r = await call(db, "PUT", "/api/park",
      { token: PW, body: { name: "Cedar Point", region: "Ohio, USA" } });
    parks = (await call(db, "GET", "/api/parks")).data;
    check("...while an admin still can", r.status === 200 && parks["Cedar Point"].region === "Ohio, USA",
      JSON.stringify(parks["Cedar Point"]));

    // City names (migration 515): a label beside the region.
    r = await call(db, "PUT", "/api/park", { token: PW, body: { name: "Cedar Point", city: "Sandusky" } });
    check("a city before migration 515 is a 503 naming it, not a 500", r.status === 503 && /515/.test(JSON.stringify(r.data)), JSON.stringify(r.data));
    check("...and /api/parks-all works without the column", (await call(db, "GET", "/api/parks-all", { token: PW })).status === 200);
    db.exec("ALTER TABLE parks ADD COLUMN city TEXT");
    r = await call(db, "PUT", "/api/park", { token: PW, body: { name: "Cedar Point", city: " Sandusky " } });
    parks = (await call(db, "GET", "/api/parks")).data;
    check("an admin can set a park's city, and its region stays", parks["Cedar Point"].city === "Sandusky" && parks["Cedar Point"].region === "Ohio, USA", JSON.stringify(parks["Cedar Point"]));
    check("...it is on the parks editor's list", (await call(db, "GET", "/api/parks-all", { token: PW })).data.parks.some(p => p.name === "Cedar Point" && p.city === "Sandusky"));
    await callNoPassword(db, "PUT", "/api/park", { cookie: rider, body: { name: "Cedar Point", city: "Nowhere" } });
    check("...a rider cannot change it", (await call(db, "GET", "/api/parks")).data["Cedar Point"].city === "Sandusky");
    await call(db, "PUT", "/api/park", { token: PW, body: { name: "Cedar Point", city: "" } });
    check("...and an admin can blank it", !("city" in (await call(db, "GET", "/api/parks")).data["Cedar Point"]));

    r = await callNoPassword(db, "PUT", "/api/coaster/1", { cookie: rider, body: { name: "Renamed" } });
    check("editing an existing coaster is still admin only", r.status === 401, JSON.stringify(r.data));
    r = await callNoPassword(db, "DELETE", "/api/coaster/1", { cookie: rider });
    check("deleting one is too", r.status === 401, JSON.stringify(r.data));
  }

  console.log("\nRegression — endpoints the rest of the site depends on");
  {
    const db = freshDb();
    let r = await call(db, "GET", "/api/coasters");
    check("/api/coasters still returns the list", r.status === 200 && r.data.coasters.length === 3);
    check("...and coasters carry no loc field (location lives on the park)",
      r.data.coasters.every(c => !("loc" in c)));
    r = await call(db, "GET", "/api/parks");
    check("/api/parks still returns a name -> {lat,lon,region} map",
      r.status === 200 && r.data["Cedar Point"].region === "Ohio, US");
    r = await call(db, "GET", "/api/user/carter");
    check("/api/user/:slug returns rides", r.status === 200 && r.data.rides.length === 3);
    r = await call(db, "GET", "/api/user/cole");
    check("/api/user/:slug returns rides for everyone — no credits key",
      r.status === 200 && r.data.rides.length === 1 && r.data.credits === undefined, JSON.stringify(r.data));
  }

  // ---- following ----------------------------------------------------------
  {
    const db = freshDb();
    const ada = await signedUp(db, "ada@example.com", "Ada");
    const bo  = await signedUp(db, "bo@example.com", "Bo");

    let r = await call(db, "GET", "/api/follows/bo");
    check("follows: readable signed out", r.status === 200
      && r.data.followers.length === 0 && r.data.following.length === 0);
    check("follows: signed-out reader is nobody, so nothing to act on",
      r.data.me === null && r.data.you === false, JSON.stringify(r.data));
    check("follows: an account makes a page claimed", r.data.claimed === true);

    r = await call(db, "GET", "/api/follows/carter");
    check("follows: a rider with no account is unclaimed", r.data.claimed === false);

    r = await call(db, "POST", "/api/follow/bo", { cookie: ada });
    check("follow: writes and answers with the fresh lists", r.status === 200
      && r.data.you === true && r.data.followers.length === 1
      && r.data.followers[0].slug === "ada", JSON.stringify(r.data));
    check("follow: one row, and it is the pair",
      rows(db, "SELECT follower, followee FROM follows").length === 1
      && rows(db, "SELECT follower FROM follows")[0].follower === "ada");

    r = await call(db, "POST", "/api/follow/bo", { cookie: ada });
    check("follow: doing it twice is not an error and not a second row",
      r.status === 200 && rows(db, "SELECT 1 FROM follows").length === 1);

    r = await call(db, "GET", "/api/follows/bo", { cookie: ada });
    check("follows: the follower is told they follow", r.data.you === true);
    r = await call(db, "GET", "/api/follows/ada", { cookie: ada });
    check("follows: and it shows on the other side as following",
      r.data.following.length === 1 && r.data.following[0].slug === "bo"
      && r.data.you === false, JSON.stringify(r.data));

    // The three refusals.
    r = await call(db, "POST", "/api/follow/ada", { cookie: ada });
    check("follow: you cannot follow yourself", r.status === 400);
    r = await call(db, "POST", "/api/follow/carter", { cookie: ada });
    check("follow: you cannot follow an unclaimed rider", r.status === 409, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/follow/bo");
    check("follow: signed out is refused", r.status === 401);
    r = await call(db, "POST", "/api/follow/bo", { token: PW });
    check("follow: the shared admin password is nobody, so it cannot follow either",
      r.status === 401, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/follow/nobody-at-all", { cookie: ada });
    check("follow: an unknown rider is a 404", r.status === 404);
    check("follow: none of the refusals wrote anything",
      rows(db, "SELECT 1 FROM follows").length === 1);

    // A follow is not a coaster fact, so it stays out of the changes feed.
    const acts = rows(db, "SELECT kind FROM activity").map(a => a.kind);
    check("follow: nothing lands in the activity feed",
      !acts.some(k => String(k).includes("follow")), acts.join(","));

    // A rename has to carry both sides or a follow detaches from its person.
    r = await call(db, "POST", "/api/account/profile", { cookie: bo, body: { username: "bojangles" } });
    check("rename: the rename itself works with follows present", r.status === 200,
      JSON.stringify(r.data));
    check("rename: the followee moved with it",
      rows(db, "SELECT followee FROM follows")[0].followee === "bojangles",
      JSON.stringify(rows(db, "SELECT * FROM follows")));
    r = await call(db, "POST", "/api/account/profile", { cookie: ada, body: { username: "adalovelace" } });
    check("rename: the follower moved too",
      rows(db, "SELECT follower FROM follows")[0].follower === "adalovelace");
    r = await call(db, "GET", "/api/follows/bojangles");
    check("rename: and the list still names a real person",
      r.data.followers.length === 1 && r.data.followers[0].slug === "adalovelace",
      JSON.stringify(r.data));

    r = await call(db, "DELETE", "/api/follow/bojangles", { cookie: ada });
    check("unfollow: removes the row and says so", r.status === 200
      && r.data.you === false && rows(db, "SELECT 1 FROM follows").length === 0);
    r = await call(db, "DELETE", "/api/follow/bojangles", { cookie: ada });
    check("unfollow: unfollowing what you do not follow is fine", r.status === 200);
  }

  // ---- the window before the migration is run ------------------------------
  // There is always one: the Worker deploys, the SQL has not been pasted yet.
  // Every route must say which file is missing rather than 500, and nothing
  // else on the site may break.
  {
    const db = dbWithoutFollows();
    const ada = await signedUp(db, "ada@example.com", "Ada");

    let r = await call(db, "GET", "/api/follows/carter");
    check("no migration: reading follows is a 503 naming the file",
      r.status === 503 && /010-follows\.sql/.test(r.data.error || ""), JSON.stringify(r.data));
    r = await call(db, "POST", "/api/follow/carter", { cookie: ada });
    check("no migration: following is a 503 naming the file",
      r.status === 503 && /010-follows\.sql/.test(r.data.error || ""), JSON.stringify(r.data));
    r = await call(db, "DELETE", "/api/follow/carter", { cookie: ada });
    check("no migration: unfollowing is a 503 naming the file", r.status === 503);

    // The rename puts its follows updates in their own guarded batch precisely
    // so this still works.
    r = await call(db, "POST", "/api/account/profile", { cookie: ada, body: { username: "adalovelace" } });
    check("no migration: a rename still succeeds", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "GET", "/api/user/carter");
    check("no migration: the rest of the site is unaffected", r.status === 200);
  }

  // ---- nothing live may be served from a browser cache ---------------------
  // A response with no cache-control is not "do not cache": with no max-age and
  // no validator a browser guesses, and a profile came back wearing its owner's
  // previous picture because /api/auth/me was answered from that guess.
  {
    const db = freshDb();
    const cookie = await signedUp(db, "cache@example.com", "Cacher");
    const live = ["/api/auth/me", "/api/users", "/api/user/carter", "/api/rides/carter",
                  "/api/rankings/carter", "/api/follows/carter", "/api/activity"];
    for (const path of live) {
      const r = await call(db, "GET", path, { cookie });
      check("no-store on " + path, r.cache === "no-store", String(r.cache));
    }
    // An error must not be cached either — a 404 that sticks is worse than one
    // that does not.
    let r = await call(db, "GET", "/api/user/nobody");
    check("no-store on an error too", r.cache === "no-store", String(r.cache));
    // The packed lists (2026-12-28) hold exactly what the plain ones do, read back
    // with app.js's own unpackCoasters.
    {
      const src = (await import("node:fs")).readFileSync(new URL("../app.js", import.meta.url), "utf8");
      const unpack = (0, eval)("(" + src.slice(src.indexOf("function unpackCoasters"), src.indexOf("function packedCoasters")).trim() + ")");
      const sorted = (l) => JSON.stringify(l.map((c) => Object.keys(c).sort().map((k) => [k, c[k]])));
      const plain = (await call(db, "GET", "/api/coasters")).data, packed = unpack((await call(db, "GET", "/api/coasters-packed")).data);
      check("coasters-packed unpacks to the same coasters", plain.coasters.length > 0 && sorted(plain.coasters) === sorted(packed.coasters));
      check("coasters-packed carries the same aliases and fairs", JSON.stringify({ ...plain, coasters: 0 }) === JSON.stringify({ coasters: 0, ...packed, ...{ coasters: 0 } }));
      const all = (await call(db, "GET", "/api/rides-all")).data.riders, pk = (await call(db, "GET", "/api/rides-packed")).data.riders;
      check("rides-packed holds the same rides", JSON.stringify(all.map((u) => [u.slug, u.user, u.rides.map((x) => [x.c, x.d])]))
        === JSON.stringify(pk.map((u) => [u.slug, u.user, u.p.flatMap((g) => g[1].map((c) => [c, g[0]]))])));
    }
    // ...and the big lists opt back in explicitly rather than being guessed.
    for (const path of ["/api/coasters", "/api/coasters-packed", "/api/parks"]) {
      r = await call(db, "GET", path);
      check("an explicit short cache on " + path,
        r.cache === "public, max-age=300", String(r.cache));
    }
  }

  // ---- claiming picks its own name AND username ----------------------------
  // The name a rider arrives with is a placeholder; claiming is where it becomes
  // theirs. The old one has to vanish completely, feed included.
  {
    const db = freshDb();
    const admin = await signedUp(db, "boss@example.com", "Boss");
    db.prepare("UPDATE accounts SET is_admin = 1 WHERE slug = 'boss'").run();
    // carter is the seeded rider with rides + a ranking to carry across
    db.prepare("INSERT INTO rankings (user_slug,coaster_id,pos) VALUES ('carter',1,1)").run();
    const before = rows(db, "SELECT COUNT(*) c FROM rides WHERE user_slug='carter'")[0].c;

    let r = await call(db, "POST", "/api/admin/invite", { cookie: admin, body: { slug: "carter" } });
    check("invite issued", r.status === 200 && /\?claim=/.test(r.data.url), JSON.stringify(r.data));
    const code = r.data.url.split("claim=")[1];

    r = await call(db, "POST", "/api/auth/claim", { body: {
      code, name: "Carter B", username: "firephoenix",
      email: "new@example.com", password: "riding-things" } });
    check("claim with a new name and username", r.status === 200 && r.data.slug === "firephoenix",
      JSON.stringify(r.data));

    check("the rider moved", rows(db, "SELECT slug, name FROM users WHERE slug='firephoenix'")[0].name === "Carter B");
    check("the old username is gone", rows(db, "SELECT slug FROM users WHERE slug='carter'").length === 0);
    check("every ride came with it",
      rows(db, "SELECT COUNT(*) c FROM rides WHERE user_slug='firephoenix'")[0].c === before && before > 0);
    check("so did the ranking",
      rows(db, "SELECT COUNT(*) c FROM rankings WHERE user_slug='firephoenix'")[0].c === 1);
    check("the account is attached to the NEW slug",
      rows(db, "SELECT slug FROM accounts WHERE lower(email)='new@example.com'")[0].slug === "firephoenix");
    check("the invite is spent", rows(db, "SELECT used FROM invites WHERE code=?", code) &&
      db.prepare("SELECT used FROM invites WHERE code = ?").get(code).used !== null);
    // The whole point: nothing anywhere still says "carter".
    const feed = rows(db, "SELECT kind, actor, subject FROM activity");
    check("no rename lands in the public feed",
      !feed.some(e => e.kind === "user_renamed"), JSON.stringify(feed));
    check("the placeholder is nowhere in the feed",
      !feed.some(e => e.actor === "carter" || e.subject === "carter"), JSON.stringify(feed));
    r = await call(db, "GET", "/api/user/carter");
    check("the old page is a 404", r.status === 404);

    // Both fields are optional: a claim that sends neither keeps what was there.
    r = await call(db, "POST", "/api/admin/invite", { cookie: admin, body: { slug: "cole" } });
    const code2 = r.data.url.split("claim=")[1];
    r = await call(db, "POST", "/api/auth/claim", { body: {
      code: code2, email: "cole@example.com", password: "riding-things" } });
    check("claiming without them keeps the old name", r.status === 200 && r.data.slug === "cole" &&
      rows(db, "SELECT name FROM users WHERE slug='cole'")[0].name === "Cole", JSON.stringify(r.data));

    // And a username somebody else holds is refused, with nothing written.
    r = await call(db, "POST", "/api/admin/invite", { cookie: admin, body: { slug: "max" } });
    const code3 = r.data.url.split("claim=")[1];
    r = await call(db, "POST", "/api/auth/claim", { body: {
      code: code3, username: "firephoenix", email: "max@example.com", password: "riding-things" } });
    check("a taken username is refused", r.status === 400 && /taken/.test(r.data.error || ""),
      JSON.stringify(r.data));
    check("...and the invite is still unspent",
      db.prepare("SELECT used FROM invites WHERE code = ?").get(code3).used === null);
    check("...and no account was made",
      rows(db, "SELECT id FROM accounts WHERE lower(email)='max@example.com'").length === 0);
    r = await call(db, "POST", "/api/auth/claim", { body: {
      code: code3, username: "api", email: "max@example.com", password: "riding-things" } });
    check("a reserved username is refused", r.status === 400, JSON.stringify(r.data));
  }

  // ---- credit bursts merge, dated rides do not -----------------------------
  {
    const db = freshDb();
    const cookie = await signedUp(db, "burst@example.com", "Burst");
    const slug = "burst";
    const feed = () => rows(db, "SELECT kind, n, detail FROM activity WHERE actor = '" + slug + "'");

    // Three separate undated saves, the way ticking three parks goes.
    for (const c of [[1],[2],[3]]) {
      const r = await call(db, "POST", "/api/rides", { cookie,
        body: { user: slug, d: null, entries: c.map(id => ({ c: id, n: 1 })) } });
      check("credit save " + c[0] + " accepted", r.status === 200, JSON.stringify(r.data));
    }
    let evs = feed().filter(e => e.kind === "credits");
    check("three credit saves collapse to one row", evs.length === 1, JSON.stringify(evs));
    check("...and it counts all three", evs[0].n === 3, JSON.stringify(evs[0]));
    const det = JSON.parse(evs[0].detail || "{}");
    check("...and remembers it was three saves", det.saves === 3, evs[0].detail);

    // Dated rides stay one row each — a day out is a fact on its own.
    for (const d of ["2024-06-01", "2024-06-02"]) {
      await call(db, "POST", "/api/rides", { cookie,
        body: { user: slug, d, entries: [{ c: 1, n: 1 }] } });
    }
    evs = feed().filter(e => e.kind === "rides");
    check("two dated saves stay two rows", evs.length === 2, JSON.stringify(evs));

    // A different rider never merges into somebody else's row.
    const other = await signedUp(db, "other@example.com", "Other");
    await call(db, "POST", "/api/rides", { cookie: other,
      body: { user: "other", d: null, entries: [{ c: 2, n: 1 }] } });
    check("another rider gets their own row",
      rows(db, "SELECT actor FROM activity WHERE kind = 'credits'").length === 2);

    // An hour later is a new sitting. Needs a coaster this rider does NOT hold:
    // the undated guard skips one they already have, which writes no rows and so
    // records no event at all.
    db.prepare("INSERT INTO coasters (id,name,park,type) VALUES (4,'Gemini','Cedar Point','Steel')").run();
    db.prepare("UPDATE activity SET at = '2020-01-01T00:00:00.000Z' WHERE kind = 'credits' AND actor = ?")
      .run(slug);
    await call(db, "POST", "/api/rides", { cookie,
      body: { user: slug, d: null, entries: [{ c: 4, n: 1 }] } });
    check("a stale row is not merged into",
      rows(db, "SELECT id FROM activity WHERE kind = 'credits' AND actor = '" + slug + "'").length === 2);
  }

  // ---- clone groups -------------------------------------------------------
  {
    const db = freshDb();
    // Three Batmans that ARE one ride, one that is not: same name, different
    // model. The suggester has to tell them apart, which is the whole reason
    // this is curated and not computed.
    db.exec(`
      INSERT INTO coasters (id,name,park,type,manu,model) VALUES
        (11,'Batman: The Ride','Six Flags Great America','Steel','B&M','B&M Invert'),
        (12,'Batman: The Ride','Six Flags Great Adventure','Steel','B&M','B&M Invert'),
        (13,'Batman: The Ride','Six Flags Fiesta Texas','Steel','S&S','FreeSpin'),
        (14,'Boomerang','Six Flags St. Louis','Steel','Vekoma','Boomerang'),
        (15,'Boomerang','Knott''s','Steel','Vekoma','Boomerang');
    `);
    const cookie = await signedUp(db, "clone@example.com", "Cloner");
    db.prepare("UPDATE accounts SET is_admin = 1").run();

    let r = await call(db, "GET", "/api/admin/clones/suggest", { cookie });
    const fams = r.data.groups || [];
    const batman = fams.find((g) => g.name === "Batman: The Ride");
    check("suggests a name+model family", !!batman && batman.members.length === 2,
      JSON.stringify(fams.map((g) => g.name + " x" + g.members.length)));
    check("does not put a FreeSpin in with the B&M Inverts",
      !!batman && !batman.members.some((m) => m.id === 13));

    r = await call(db, "POST", "/api/clones",
      { cookie, body: { name: "Batman: The Ride", note: "B&M Invert", ids: [11, 12] } });
    check("creates a group", r.status === 200 && r.data.ok, r.status + " " + JSON.stringify(r.data));
    const gid = r.data.id;

    r = await call(db, "GET", "/api/clones");
    check("the group reads back with its members",
      r.data.groups.length === 1 && r.data.groups[0].ids.sort().join() === "11,12",
      JSON.stringify(r.data.groups));

    r = await call(db, "GET", "/api/admin/clones/suggest", { cookie });
    check("an answered family stops being suggested",
      !(r.data.groups || []).some((g) => g.name === "Batman: The Ride"));

    r = await call(db, "POST", "/api/clones",
      { cookie, body: { name: "Somebody else's", ids: [11, 14] } });
    check("a coaster cannot join two families", r.status === 409, r.status + " " + JSON.stringify(r.data));

    r = await call(db, "POST", "/api/clones", { cookie, body: { name: "Lonely", ids: [14] } });
    check("one coaster is not a group", r.status === 400);
    r = await call(db, "POST", "/api/clones", { cookie, body: { name: "", ids: [14, 15] } });
    check("a group needs a name", r.status === 400);
    r = await call(db, "POST", "/api/clones", { cookie, body: { name: "Ghosts", ids: [14, 999] } });
    check("a group cannot hold a coaster that does not exist", r.status === 404);

    r = await call(db, "PUT", "/api/clones/" + gid,
      { cookie, body: { name: "Batman clones", note: "B&M Invert", ids: [11, 12, 13] } });
    check("replacing the members works", r.status === 200 && r.data.ids.length === 3,
      r.status + " " + JSON.stringify(r.data));
    r = await call(db, "GET", "/api/clones");
    check("and leaves no orphans behind",
      rows(db, "SELECT coaster FROM clone_members").length === 3 &&
      r.data.groups[0].name === "Batman clones");

    r = await call(db, "DELETE", "/api/clones/" + gid, { cookie });
    check("deleting a group takes its members with it",
      r.status === 200 && rows(db, "SELECT coaster FROM clone_members").length === 0);
    r = await call(db, "DELETE", "/api/clones/" + gid, { cookie });
    check("deleting it twice is a 404, not a 500", r.status === 404);

    // Signed in but not admin: curating the shared list is not open to accounts
    // the way adding a missing coaster is.
    const plain = await signedUp(db, "plain@example.com", "Plain");
    r = await callNoPassword(db, "POST", "/api/clones",
      { cookie: plain, body: { name: "Mine", ids: [14, 15] } });
    check("a plain account cannot curate clones", r.status === 401, String(r.status));
  }

  // The window where the code is live and the migration is not.
  {
    const db = dbWithoutClones();
    let r = await call(db, "GET", "/api/clones");
    check("no migration yet: the public read is empty, not an error",
      r.status === 200 && Array.isArray(r.data.groups) && r.data.groups.length === 0);
    const cookie = await signedUp(db, "pre@example.com", "Pre");
    db.prepare("UPDATE accounts SET is_admin = 1").run();
    r = await call(db, "POST", "/api/clones", { cookie, body: { name: "X", ids: [1, 2] } });
    check("no migration yet: a write is a 503 naming the file",
      r.status === 503 && /012-clone-groups\.sql/.test(r.data.error || ""),
      r.status + " " + JSON.stringify(r.data));
  }

  // ---- a rider's own categories --------------------------------------------
  {
    const db = freshDb();
    db.exec(`
      INSERT INTO coasters (id,name,park,type,manu,model) VALUES
        (21,'Batman: The Ride','Six Flags Great America','Steel','B&M','B&M Invert'),
        (22,'Batman: The Ride','Six Flags Great Adventure','Steel','B&M','B&M Invert'),
        (23,'Wacky Worm','Some Fair','Steel','SBF','Wacky Worm'),
        (24,'Wacky Worm','Another Fair','Steel','SBF','Wacky Worm'),
        (25,'Sea Serpent','A Pier','Steel','Vekoma','Boomerang');
      -- The site's own category, as /edit would have written it.
      INSERT INTO clone_groups (id,name,note,created) VALUES (1,'Batman: The Ride','B&M Invert','2026-09-18');
      INSERT INTO clone_members (coaster,group_id) VALUES (21,1),(22,1);
    `);
    const cookie = await signedUp(db, "own@example.com", "Riley");
    const slug = db.prepare("SELECT slug FROM accounts WHERE email = 'own@example.com'").get().slug;

    let r = await call(db, "GET", "/api/categories/" + slug);
    check("reads the site's categories without signing in",
      r.status === 200 && r.data.categories.length === 1 &&
      r.data.categories[0].key === "c1" && r.data.categories[0].official === true,
      JSON.stringify(r.data));
    check("a category is on until somebody says otherwise", r.data.on === true);

    r = await call(db, "GET", "/api/categories/nobody");
    check("an unknown rider is a 404", r.status === 404);

    // The rule Carter asked for: you cannot build your own out of the site's.
    r = await call(db, "POST", "/api/categories/" + slug,
      { cookie, body: { name: "My Batmans", ids: [21, 22] } });
    check("cannot fork a Coaster Hub category into your own",
      r.status === 409 && /Coaster Hub category/.test(r.data.error || ""),
      r.status + " " + JSON.stringify(r.data));

    r = await call(db, "POST", "/api/categories/" + slug,
      { cookie, body: { name: "Wacky Worms", note: "the same worm", ids: [23, 24] } });
    check("creates one of your own", r.status === 200 && r.data.key === "r1",
      r.status + " " + JSON.stringify(r.data));
    const mine = r.data.id;

    r = await call(db, "POST", "/api/categories/" + slug,
      { cookie, body: { name: "Worms again", ids: [23, 25] } });
    check("a ride cannot be in two of your categories",
      r.status === 409 && /already in your/.test(r.data.error || ""),
      r.status + " " + JSON.stringify(r.data));

    r = await call(db, "POST", "/api/categories/" + slug, { cookie, body: { name: "Solo", ids: [23] } });
    check("one ride is not a category", r.status === 400);
    r = await call(db, "POST", "/api/categories/" + slug, { cookie, body: { name: "", ids: [23, 24] } });
    check("a category needs a name", r.status === 400);
    r = await call(db, "POST", "/api/categories/" + slug, { cookie, body: { name: "Ghosts", ids: [23, 9999] } });
    check("a category of rides that do not exist is a 404", r.status === 404);

    r = await call(db, "GET", "/api/categories/" + slug);
    const own = r.data.categories.filter((c) => !c.official);
    check("yours comes back beside the site's, marked as yours",
      r.data.categories.length === 2 && own.length === 1 &&
      own[0].name === "Wacky Worms" && own[0].ids.length === 2,
      JSON.stringify(r.data.categories));

    r = await call(db, "PUT", "/api/categories/" + slug + "/" + mine,
      { cookie, body: { name: "Every worm", ids: [23, 24, 25] } });
    check("replacing one keeps its id and swaps its members",
      r.status === 200 && r.data.id === mine &&
      rows(db, "SELECT coaster FROM rider_category_members").length === 3,
      r.status + " " + JSON.stringify(r.data));

    // Preferences: what is switched off, and what shows numbers.
    r = await call(db, "PUT", "/api/categories/" + slug + "/prefs",
      { cookie, body: { on: true, off: ["c1"], nums: ["r" + mine, "nonsense"],
                        pulled: [23, 0, "x", 23] } });
    check("saves preferences, dropping a key that is not one",
      r.status === 200 && r.data.off.length === 1 && r.data.nums.length === 1,
      JSON.stringify(r.data));
    check("...and the rides ranked on their own, deduped and cleaned",
      r.data.pulled.length === 1 && r.data.pulled[0] === 23, JSON.stringify(r.data.pulled));

    r = await call(db, "GET", "/api/categories/" + slug);
    const site = r.data.categories.filter((c) => c.official)[0];
    check("the site's category comes back switched off for this rider",
      site.off === true && r.data.categories.filter((c) => !c.official)[0].nums === true,
      JSON.stringify(r.data.categories));
    check("...and so does what is ranked on its own",
      Array.isArray(r.data.pulled) && r.data.pulled[0] === 23, JSON.stringify(r.data.pulled));

    // Leaving a category split up: saved alone it touches nothing else, and an ordinary save keeps it.
    r = await call(db, "PUT", "/api/categories/" + slug + "/prefs", { cookie, body: { kept: ["c1", "nonsense"] } });
    check("leaving a category split up changes nothing else",
      r.status === 200 && r.data.kept.join() === "c1" && r.data.off.join() === "c1" && r.data.nums.length === 1 && r.data.pulled[0] === 23,
      JSON.stringify(r.data));
    r = await call(db, "PUT", "/api/categories/" + slug + "/prefs",
      { cookie, body: { on: true, off: ["c1"], nums: ["r" + mine], pulled: [23] } });
    r = await call(db, "GET", "/api/categories/" + slug);
    check("...and an ordinary save keeps it", (r.data.keptKeys || []).join() === "c1", JSON.stringify(r.data.keptKeys));

    // Switching the site's one off makes those rides ordinary rows for this
    // rider. It does NOT let them be rebuilt as a private copy — that is the
    // same fork by another route, and it is refused the same way.
    r = await call(db, "POST", "/api/categories/" + slug, { cookie, body: { name: "Mine", ids: [21, 22] } });
    check("switching it off is still not a way to copy it", r.status === 409,
      r.status + " " + JSON.stringify(r.data));

    // Somebody else's account.
    const other = await signedUp(db, "other@example.com", "Wren");
    r = await call(db, "POST", "/api/categories/" + slug,
      { cookie: other, body: { name: "Yours now", ids: [23, 24] } });
    check("another rider cannot write your categories", r.status === 401);
    r = await call(db, "DELETE", "/api/categories/" + slug + "/" + mine, { cookie: other });
    check("another rider cannot delete your categories", r.status === 401);

    const wrenSlug = db.prepare("SELECT slug FROM accounts WHERE email = 'other@example.com'").get().slug;
    r = await call(db, "DELETE", "/api/categories/" + wrenSlug + "/" + mine, { cookie: other });
    check("somebody else's category id is a 404, not a 403", r.status === 404);

    r = await call(db, "DELETE", "/api/categories/" + slug + "/" + mine, { cookie });
    check("deleting one takes its members with it",
      r.status === 200 && rows(db, "SELECT coaster FROM rider_category_members").length === 0);
  }

  // ---- triage ---------------------------------------------------------------
  {
    const db = freshDb();
    const cookie = await signedUp(db, "triage@example.com", "Tri");
    db.prepare("UPDATE accounts SET is_admin = 1").run();

    let r = await call(db, "GET", "/api/admin/categories/skipped", { cookie });
    check("nothing set aside to begin with", r.status === 200 && r.data.ids.length === 0);

    r = await call(db, "POST", "/api/admin/categories/skipped", { cookie, body: { ids: [1, 2, 2] } });
    check("setting some aside dedupes them", r.status === 200 && r.data.n === 2,
      JSON.stringify(r.data));
    r = await call(db, "POST", "/api/admin/categories/skipped", { cookie, body: { ids: [1] } });
    check("...and doing it twice is not an error", r.status === 200);

    r = await call(db, "GET", "/api/admin/categories/skipped", { cookie });
    check("they come back", r.status === 200 && r.data.ids.length === 2,
      JSON.stringify(r.data.ids));

    r = await call(db, "POST", "/api/admin/categories/skipped",
      { cookie, body: { ids: [1], on: false } });
    check("putting one back into the queue", r.status === 200 && r.data.on === false);
    r = await call(db, "GET", "/api/admin/categories/skipped", { cookie });
    check("...leaves the other", r.data.ids.length === 1 && r.data.ids[0] === 2,
      JSON.stringify(r.data.ids));

    r = await call(db, "POST", "/api/admin/categories/skipped", { cookie, body: { ids: [] } });
    check("no coasters is a 400", r.status === 400);
    r = await call(db, "GET", "/api/admin/categories/skipped");
    check("triage needs an admin", r.status === 401);

    // Before the migration: the read still answers, the write names the file.
    const old = freshDb();
    old.exec("DROP TABLE category_skipped");
    const c2 = await signedUp(old, "pre15@example.com", "Pre");
    old.prepare("UPDATE accounts SET is_admin = 1").run();
    r = await call(old, "GET", "/api/admin/categories/skipped", { cookie: c2 });
    check("no migration yet: the read is empty, not an error",
      r.status === 200 && r.data.ids.length === 0 && /015/.test(r.data.need || ""),
      JSON.stringify(r.data));
    r = await call(old, "POST", "/api/admin/categories/skipped", { cookie: c2, body: { ids: [1] } });
    check("no migration yet: the write is a 503 naming the file",
      r.status === 503 && /015-category-triage\.sql/.test(r.data.error || ""),
      r.status + " " + JSON.stringify(r.data));
  }

  // ---- a whole count arriving at once is one line ---------------------------
  //
  // An import keeps its dates by posting one call per day ridden, so a count
  // the size of Nick's wrote twenty feed rows. `bulk` says the calls are one
  // act; they merge into a single "imported N credits".
  {
    const db = freshDb();
    db.exec("INSERT INTO coasters (id,name,park) VALUES (71,'A','P'),(72,'B','P'),(73,'C','Q')");
    db.prepare("INSERT INTO users (slug,name,mode) VALUES ('nick','Nick','rides')").run();

    let r = await call(db, "POST", "/api/rides",
      { token: PW, body: { user: "nick", d: "2021-06-03", bulk: true, entries: [{ c: 71, n: 1 }] } });
    check("a bulk call writes rides as usual", r.status === 200 && r.data.added === 1);
    await call(db, "POST", "/api/rides",
      { token: PW, body: { user: "nick", d: "2021-06-04", bulk: true, entries: [{ c: 72, n: 1 }] } });
    await call(db, "POST", "/api/rides",
      { token: PW, body: { user: "nick", d: null, bulk: true, entries: [{ c: 73, n: 1 }] } });

    const feed = rows(db, "SELECT kind, n, detail FROM activity WHERE actor = 'nick'");
    check("...three calls, one feed row", feed.length === 1 && feed[0].kind === "import",
      JSON.stringify(feed));
    check("...carrying every credit", feed[0].n === 3, JSON.stringify(feed[0]));
    const det = JSON.parse(feed[0].detail);
    check("...and the dated days, counted once each",
      det.rides === 3 && det.days.length === 2 && det.calls === 3, feed[0].detail);

    // An ordinary log is untouched: two park days in one evening are two things
    // that happened, and merging them would say otherwise.
    await call(db, "POST", "/api/rides",
      { token: PW, body: { user: "carter", d: "2024-07-01", entries: [{ c: 71, n: 1 }] } });
    await call(db, "POST", "/api/rides",
      { token: PW, body: { user: "carter", d: "2024-07-02", entries: [{ c: 72, n: 1 }] } });
    check("a normal log still writes a row per day",
      rows(db, "SELECT id FROM activity WHERE actor = 'carter' AND kind = 'rides'").length === 2);

    // And an import an hour later is a second import, not more of the first.
    db.prepare("UPDATE activity SET at = ? WHERE actor = 'nick'")
      .run(new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString());
    await call(db, "POST", "/api/rides",
      { token: PW, body: { user: "nick", d: "2022-01-01", bulk: true, entries: [{ c: 72, n: 1 }] } });
    check("...an import an hour later is its own line",
      rows(db, "SELECT id FROM activity WHERE actor = 'nick' AND kind = 'import'").length === 2);
  }

  // ---- a merge carries everything keyed by the coaster ----------------------
  //
  // It used to move the rides and the aliases and stop there, so the coaster
  // that disappeared took its category membership and every ranking holding it
  // into a row nothing could resolve. Carter merged Goliath into Chupacabra on
  // 2026-09-20 and the Batman clones category was left showing "#137".
  {
    const db = freshDb();
    db.exec(`
      -- #1 is the survivor and carries almost nothing; #2 is the row with the
      -- specs on it, which is the shape a retheme leaves behind.
      UPDATE coasters SET manu = NULL, model = NULL WHERE id = 1;
      UPDATE coasters SET manu = 'B&M', model = 'Invert', h = 105, s = 50, l = 2693,
        inv = 5, dur = 120, yr = 2008, opened = '2008-04-18' WHERE id = 2;
      INSERT INTO clone_groups (id,name,created) VALUES (1,'Batman clones','x');
      INSERT INTO clone_members (coaster,group_id) VALUES (2,1);
      INSERT INTO rankings (user_slug,coaster_id,pos) VALUES ('carter',2,1),('cole',1,2),('cole',2,3);
      INSERT INTO rider_categories (id,user_slug,name,created) VALUES (9,'cole','Mine','x');
      INSERT INTO rider_category_members (user_slug,coaster,cat_id) VALUES ('cole',2,9);
      INSERT INTO category_skipped (coaster,at) VALUES (2,'x');
    `);
    await call(db, "POST", "/api/merge", { token: PW, body: { from: 2, to: 1 } });

    check("a merge fills the survivor's gaps from the row going away",
      (function(){
        const r2 = rows(db, "SELECT type, manu, model, h, inv, opened FROM coasters WHERE id = 1")[0];
        return r2.manu === "B&M" && r2.model === "Invert" && r2.h === 105 && r2.inv === 5
            && r2.opened === "2008-04-18";
      })(), JSON.stringify(rows(db, "SELECT * FROM coasters WHERE id = 1")[0]));
    check("...without touching anything it already said about itself",
      rows(db, "SELECT name, park, type FROM coasters WHERE id = 1")[0].name === "Steel Vengeance"
      && rows(db, "SELECT type FROM coasters WHERE id = 1")[0].type === "Steel",
      JSON.stringify(rows(db, "SELECT name, park, type FROM coasters WHERE id = 1")[0]));

    check("a merge hands the category membership to the survivor",
      rows(db, "SELECT coaster FROM clone_members").map((r) => r.coaster).join() === "1",
      JSON.stringify(rows(db, "SELECT * FROM clone_members")));
    check("...and the ranking that held it, at the position it held",
      rows(db, "SELECT pos FROM rankings WHERE user_slug='carter' AND coaster_id=1")
        .map((r) => r.pos).join() === "1",
      JSON.stringify(rows(db, "SELECT * FROM rankings")));
    // Cole had ranked both. One row survives — his own, at his own position —
    // rather than the merge failing on the primary key or ranking it twice.
    check("...and a rider who ranked both keeps one row, not two",
      rows(db, "SELECT pos FROM rankings WHERE user_slug='cole'").map((r) => r.pos).join() === "2",
      JSON.stringify(rows(db, "SELECT * FROM rankings WHERE user_slug='cole'")));
    check("nothing anywhere still names the merged-away id",
      rows(db, "SELECT coaster_id AS c FROM rankings WHERE coaster_id=2 " +
               "UNION ALL SELECT coaster FROM clone_members WHERE coaster=2 " +
               "UNION ALL SELECT coaster FROM rider_category_members WHERE coaster=2 " +
               "UNION ALL SELECT coaster FROM category_skipped WHERE coaster=2").length === 0);
    check("...and the rider's own category came with it",
      rows(db, "SELECT coaster FROM rider_category_members").map((r) => r.coaster).join() === "1");
    check("...as did the set-aside decision",
      rows(db, "SELECT coaster FROM category_skipped").map((r) => r.coaster).join() === "1");

    // The ids reach `activity` as numbers whatever the caller sent, because a
    // repair has to find the survivor by reading that row back, and
    // json_extract returns text for a string — which SQLite will not compare
    // equal to an integer id. This is what made an earlier merge
    // unrecoverable.
    {
      const db2 = freshDb();
      await call(db2, "POST", "/api/merge", { token: PW, body: { from: "3", to: "1" } });
      const e = rows(db2, "SELECT detail FROM activity WHERE kind='coaster_merged' ORDER BY id DESC")[0];
      const d = JSON.parse(e.detail);
      check("a merge records its ids as numbers, whatever it was sent",
        d.from === 3 && d.to === 1, e.detail);
      // A page still holding the merged-away id saves onto the survivor, and
      // the dead id is never handed to a new coaster (2026-12-23).
      const who = rows(db2, "SELECT slug FROM users LIMIT 1")[0].slug;
      const sv = await call(db2, "POST", "/api/rides", { token: PW, body: { user: who, d: "2026-01-02", entries: [{ c: 3, n: 1 }] } });
      check("a ride saved on a merged-away coaster lands on the survivor", sv.status === 200 &&
        rows(db2, "SELECT coaster_id AS c FROM rides WHERE d='2026-01-02'").map((r) => r.c).join() === "1", sv.status + "");
      const n1 = (await (await call(db2, "POST", "/api/coaster", { token: PW, body: { name: "Tipo", park: "P" } })).json?.()) || rows(db2, "SELECT MAX(id) AS id FROM coasters")[0];
      await call(db2, "POST", "/api/merge", { token: PW, body: { from: n1.id, to: 1, alias: false } });
      check("alias:false keeps the typo out of the former names",
        rows(db2, "SELECT 1 FROM coaster_aliases WHERE former_name='Tipo'").length === 0);
      await call(db2, "POST", "/api/coaster", { token: PW, body: { name: "Next", park: "P" } });
      check("a merged-away id is not reused", rows(db2, "SELECT id FROM coasters WHERE name='Next'")[0].id === n1.id + 1);
      const r2 = await call(db2, "POST", "/api/merge", { token: PW, body: { from: "x", to: 1 } });
      check("...and a non-numeric id is a 400", r2.status === 400, r2.status + "");
    }

    // A database that has not run the category migrations still merges: the
    // tables it carries are moved and the missing ones are simply not there.
    const old = dbWithoutClones();
    const r = await call(old, "POST", "/api/merge", { token: PW, body: { from: 2, to: 1 } });
    check("a merge still works before the category migrations", r.status === 200,
      r.status + " " + JSON.stringify(r.data));
    check("...and still moved the rides", rows(old, "SELECT id FROM rides WHERE coaster_id=2").length === 0);
  }

  // ---- models ---------------------------------------------------------------
  {
    const db = freshDb();
    db.exec(`
      INSERT INTO coasters (id,name,park,type,manu,model) VALUES
        (41,'Mind Eraser','Elitch Gardens','Steel','Vekoma','SLC'),
        (42,'Kong','Six Flags Discovery Kingdom','Steel','Vekoma','SLC'),
        (43,'T3','Kentucky Kingdom','Steel','Vekoma','Suspended Looping Coaster'),
        (44,'Nameless','Somewhere','Steel','Maker',NULL);
    `);
    const cookie = await signedUp(db, "models@example.com", "Mo");
    db.prepare("UPDATE accounts SET is_admin = 1").run();

    let r = await call(db, "GET", "/api/admin/models", { cookie });
    const slc = r.data.models.filter((m) => m.model === "SLC")[0];
    check("lists each model with a count", r.status === 200 && slc && slc.n === 2,
      JSON.stringify(r.data.models));
    // The three fixture coasters have no model either, so this is 4 and not 1 —
    // which is the point of the number: it is the size of the job.
    check("...and counts the ones with no model at all", r.data.blank === 4,
      JSON.stringify(r.data.blank));

    r = await call(db, "POST", "/api/admin/models/rename",
      { cookie, body: { from: "SLC", to: "Suspended Looping Coaster" } });
    check("merging into a model that exists says so",
      r.status === 200 && r.data.merged === true && r.data.moved === 2 && r.data.total === 3,
      JSON.stringify(r.data));
    check("...and every coaster moved",
      rows(db, "SELECT id FROM coasters WHERE model = 'Suspended Looping Coaster'").length === 3);

    r = await call(db, "POST", "/api/admin/models/rename",
      { cookie, body: { from: "Suspended Looping Coaster", to: "Vekoma SLC" } });
    check("renaming to a name nobody uses is a rename, not a merge",
      r.status === 200 && r.data.merged === false && r.data.moved === 3, JSON.stringify(r.data));

    r = await call(db, "POST", "/api/admin/models/rename", { cookie, body: { from: "Ghost", to: "X" } });
    check("a model nobody carries is a 404", r.status === 404);
    r = await call(db, "POST", "/api/admin/models/rename", { cookie, body: { from: "Vekoma SLC", to: "" } });
    check("a model still needs a name", r.status === 400);
    r = await call(db, "POST", "/api/admin/models/rename",
      { cookie, body: { from: "Vekoma SLC", to: "Vekoma SLC" } });
    check("renaming it to itself is refused rather than silently doing nothing", r.status === 400);

    r = await call(db, "GET", "/api/admin/models");
    check("the model list needs an admin", r.status === 401, r.status + "");
  }

  // ---- moving individual rides between models -------------------------------
  //
  // The other half of the tidying: a rename takes every carrier of a name, this
  // takes the ones that were ticked. It is what /edit's model pane moves rides
  // with, and what splitting a model by maker is built out of.
  {
    const db = freshDb();
    db.exec(`
      INSERT INTO coasters (id,name,park,manu,model) VALUES
        (61,'Loop A','P','Arrow Dynamics','Looper'),
        (62,'Loop B','P','Arrow Dynamics','Looper'),
        (63,'Loop C','P','Vekoma','Looper'),
        (64,'Bare','P','Vekoma',NULL);
    `);
    const cookie = await signedUp(db, "assign@example.com", "As");
    db.prepare("UPDATE accounts SET is_admin = 1").run();

    let r = await call(db, "POST", "/api/admin/models/assign",
      { cookie, body: { ids: [61, 62], model: "Arrow Looper" } });
    check("moving rides onto a new model says it is new",
      r.status === 200 && r.data.moved === 2 && r.data.created === true, JSON.stringify(r.data));
    check("...and only those rides moved",
      rows(db, "SELECT id FROM coasters WHERE model = 'Looper'").map((x) => x.id).join() === "63");

    r = await call(db, "POST", "/api/admin/models/assign",
      { cookie, body: { ids: [64], model: "Arrow Looper" } });
    check("moving onto a model that exists counts them all",
      r.status === 200 && r.data.moved === 1 && r.data.created === false && r.data.total === 3,
      JSON.stringify(r.data));

    // Ticking a ride that already carries the model is the normal way to use a
    // list of them, so it is not an error — and it is not a move either.
    r = await call(db, "POST", "/api/admin/models/assign",
      { cookie, body: { ids: [61], model: "Arrow Looper" } });
    check("a ride that already carries it is not counted as moved",
      r.status === 200 && r.data.moved === 0, JSON.stringify(r.data));
    check("...and no feed row is written for a no-op",
      rows(db, "SELECT id FROM activity WHERE kind = 'model_assigned'").length === 2,
      JSON.stringify(rows(db, "SELECT kind, subject, n FROM activity WHERE kind = 'model_assigned'")));

    // An empty model is a real answer, and it has to be asked for: /edit once
    // posted the name under the wrong key and this took the model off thirteen
    // coasters while reporting a successful split.
    r = await call(db, "POST", "/api/admin/models/assign",
      { cookie, body: { ids: [61], to: "Arrow Looper" } });
    check("a model under the wrong key is refused, not read as a wipe", r.status === 400,
      r.status + " " + JSON.stringify(r.data));
    check("...and nothing moved",
      rows(db, "SELECT id FROM coasters WHERE model = 'Arrow Looper'").length === 3);
    r = await call(db, "POST", "/api/admin/models/assign",
      { cookie, body: { ids: [61], model: "", clear: true } });
    check("asking for it takes the model off, and stores NULL rather than ''",
      r.status === 200 && r.data.moved === 1
      && rows(db, "SELECT id FROM coasters WHERE model IS NULL").some((x) => x.id === 61),
      JSON.stringify(r.data));

    // The maker rides in on the same call: these rows are missing both, and
    // Carter fills both in one pass.
    r = await call(db, "POST", "/api/admin/models/assign",
      { cookie, body: { ids: [63], model: "Vekoma Looper", manu: "Vekoma Rides" } });
    check("a maker can be written with the model",
      r.status === 200 && r.data.manu === "Vekoma Rides"
      && rows(db, "SELECT manu, model FROM coasters WHERE id = 63")[0].manu === "Vekoma Rides",
      JSON.stringify(rows(db, "SELECT manu, model FROM coasters WHERE id = 63")));
    // An empty maker box says nothing about the maker; it does not erase one.
    r = await call(db, "POST", "/api/admin/models/assign",
      { cookie, body: { ids: [63], model: "Vekoma Looper", manu: "" } });
    check("...and an empty maker leaves the one it had",
      rows(db, "SELECT manu FROM coasters WHERE id = 63")[0].manu === "Vekoma Rides");

    r = await call(db, "POST", "/api/admin/models/assign", { cookie, body: { ids: [], model: "X" } });
    check("no coasters is a 400", r.status === 400);
    r = await call(db, "POST", "/api/admin/models/assign", { body: { ids: [61], model: "X" } });
    check("moving rides between models needs an admin", r.status === 401);
  }

  // ---- the models queue's set-aside ----------------------------------------
  {
    const db = freshDb();
    db.exec(MIGRATION_017);
    db.exec(MIGRATION_017);
    const cookie = await signedUp(db, "mtriage@example.com", "Mt");
    db.prepare("UPDATE accounts SET is_admin = 1").run();

    let r = await call(db, "POST", "/api/admin/models/skipped", { cookie, body: { ids: [1, 2] } });
    check("setting rides aside", r.status === 200 && r.data.on === true);
    r = await call(db, "GET", "/api/admin/models/skipped", { cookie });
    check("...and reading them back", r.data.ids.sort().join() === "1,2", JSON.stringify(r.data));
    r = await call(db, "POST", "/api/admin/models/skipped", { cookie, body: { ids: [1], on: false } });
    r = await call(db, "GET", "/api/admin/models/skipped", { cookie });
    check("...putting one back leaves the other", r.data.ids.join() === "2", JSON.stringify(r.data));
    r = await call(db, "GET", "/api/admin/models/skipped");
    check("the models queue needs an admin", r.status === 401);

    // Before the migration: the read answers, the write names the file.
    const old = freshDb();
    const c2 = await signedUp(old, "pre17@example.com", "Pre");
    old.prepare("UPDATE accounts SET is_admin = 1").run();
    r = await call(old, "GET", "/api/admin/models/skipped", { cookie: c2 });
    check("no migration yet: the read is empty, not an error",
      r.status === 200 && r.data.ids.length === 0 && /017/.test(r.data.need || ""),
      JSON.stringify(r.data));
    r = await call(old, "POST", "/api/admin/models/skipped", { cookie: c2, body: { ids: [1] } });
    check("no migration yet: the write is a 503 naming the file",
      r.status === 503 && /017-model-triage\.sql/.test(r.data.error || ""),
      r.status + " " + JSON.stringify(r.data));
  }

  // ---- curation stays out of the feed ---------------------------------------
  //
  // Renaming a model, moving rides between models, building or deleting a
  // category: recorded, and not published. A tidying session is dozens of them
  // and they buried what /changes is for. (Carter, 2026-09-20.)
  {
    const db = freshDb();
    const cookie = await signedUp(db, "feed@example.com", "Fe");
    db.prepare("UPDATE accounts SET is_admin = 1").run();
    await call(db, "POST", "/api/admin/models/assign", { cookie, body: { ids: [1], model: "Hyper" } });
    await call(db, "POST", "/api/admin/models/rename", { cookie, body: { from: "Hyper", to: "Giga" } });
    await call(db, "POST", "/api/clones", { cookie, body: { name: "Twins", ids: [1, 2] } });

    check("all of it is recorded",
      rows(db, "SELECT kind FROM activity WHERE kind IN ('model_assigned','model_renamed','clone_set')")
        .length === 3);
    const r = await call(db, "GET", "/api/activity");
    check("...and none of it reaches the feed",
      !r.data.events.some((e) => /^clone_|^model_/.test(e.kind)),
      JSON.stringify(r.data.events.map((e) => e.kind)));
    check("...while what the feed is for still does",
      r.data.events.length > 0 && r.data.events.every((e) => e.kind === "user_added"),
      JSON.stringify(r.data.events.map((e) => e.kind)));
  }

  // The window where the code is live and 013 is not.
  {
    const db = dbWithoutRiderCats();
    let r = await call(db, "GET", "/api/categories/carter");
    check("no migration yet: the read still answers",
      r.status === 200 && Array.isArray(r.data.categories) && r.data.on === true,
      r.status + " " + JSON.stringify(r.data));
    const cookie = await signedUp(db, "pre13@example.com", "Prethirteen");
    const slug = db.prepare("SELECT slug FROM accounts WHERE email = 'pre13@example.com'").get().slug;
    r = await call(db, "POST", "/api/categories/" + slug, { cookie, body: { name: "X", ids: [1, 2] } });
    check("no migration yet: a write is a 503 naming the file",
      r.status === 503 && /013-rider-categories\.sql/.test(r.data.error || ""),
      r.status + " " + JSON.stringify(r.data));
  }

  // ---- renaming a park, and the former name that keeps its URL alive --------
  //
  // The point of these is not the UPDATE, it is park_aliases: /park/<park> and
  // /park/<park>/<coaster> resolve through that table (findPark/findCoaster in
  // app.js), so a rename that forgets to write it silently breaks every link
  // anyone has ever shared to that park.
  {
    const db = freshDb();
    db.exec(`
      INSERT INTO parks (name,lat,lon,region) VALUES
        ('Old Name', 1.5, 2.5, 'Ohio, US'),
        ('Has Gaps', NULL, NULL, NULL);
      INSERT INTO coasters (id,name,park,type) VALUES
        (51,'Racer','Old Name','Wood'),
        (52,'Blue Streak','Old Name','Wood'),
        (53,'Orphan','Nowhere In Parks','Steel'),
        (54,'Gapper','Has Gaps','Steel');
      INSERT INTO park_aliases (park, former_name) VALUES ('Old Name','Older Name');
    `);
    const cookie = await signedUp(db, "parks@example.com", "Parker");
    db.prepare("UPDATE accounts SET is_admin = 1").run();

    let r = await call(db, "POST", "/api/admin/parks/rename",
      { cookie, body: { from: "Old Name", to: "New Name" } });
    check("a park rename moves every coaster standing in it",
      r.status === 200 && r.data.merged === false && r.data.moved === 2, JSON.stringify(r.data));
    check("...and the coasters carry the new name",
      rows(db, "SELECT id FROM coasters WHERE park = 'New Name'").length === 2);
    check("...and the parks row moved with its coordinates",
      rows(db, "SELECT lat FROM parks WHERE name = 'New Name'")[0]?.lat === 1.5
      && rows(db, "SELECT name FROM parks WHERE name = 'Old Name'").length === 0);
    check("...and the old name is recorded as a former name",
      rows(db, "SELECT 1 FROM park_aliases WHERE park = 'New Name' AND former_name = 'Old Name'").length === 1);
    // An alias pointing at a park that no longer exists is a dead end, so the
    // ones the old name answered to have to come along.
    check("...and the aliases it already had came with it",
      rows(db, "SELECT 1 FROM park_aliases WHERE park = 'New Name' AND former_name = 'Older Name'").length === 1
      && rows(db, "SELECT 1 FROM park_aliases WHERE park = 'Old Name'").length === 0);

    // A -> B -> A: "New Name" must stop being a former name of itself, or /add
    // answers "that is the old name" about the name it currently has.
    r = await call(db, "POST", "/api/admin/parks/rename",
      { cookie, body: { from: "New Name", to: "Old Name" } });
    check("renaming back does not leave a park aliased to itself",
      r.status === 200
      && rows(db, "SELECT 1 FROM park_aliases WHERE park = former_name").length === 0,
      JSON.stringify(rows(db, "SELECT * FROM park_aliases")));
    check("...and renaming back is not a merge", r.data.merged === false, JSON.stringify(r.data));

    // A park that is only a name on coasters, with no row in `parks`.
    r = await call(db, "POST", "/api/admin/parks/rename",
      { cookie, body: { from: "Nowhere In Parks", to: "Somewhere Real" } });
    check("a park with no parks row is still renameable",
      r.status === 200 && r.data.moved === 1
      && rows(db, "SELECT 1 FROM coasters WHERE park = 'Somewhere Real'").length === 1,
      JSON.stringify(r.data));

    // Merging: two spellings of one place, which is what this is mostly for.
    r = await call(db, "POST", "/api/admin/parks/rename",
      { cookie, body: { from: "Somewhere Real", to: "Old Name" } });
    check("renaming onto a park that exists is a merge, and says so",
      r.status === 200 && r.data.merged === true && r.data.total === 3, JSON.stringify(r.data));
    check("...and only one parks row survives",
      rows(db, "SELECT name FROM parks WHERE name IN ('Old Name','Somewhere Real')").length === 1);

    // The surviving row may be the one that never got geocoded.
    r = await call(db, "POST", "/api/admin/parks/rename",
      { cookie, body: { from: "Old Name", to: "Has Gaps" } });
    check("a merge fills the survivor's gaps from the row going away",
      r.status === 200 && rows(db, "SELECT lat, region FROM parks WHERE name = 'Has Gaps'")[0]?.lat === 1.5
      && rows(db, "SELECT region FROM parks WHERE name = 'Has Gaps'")[0]?.region === "Ohio, US",
      JSON.stringify(rows(db, "SELECT * FROM parks")));

    r = await call(db, "POST", "/api/admin/parks/rename", { cookie, body: { from: "Ghost Park", to: "X" } });
    check("a park nobody has heard of is a 404", r.status === 404);
    r = await call(db, "POST", "/api/admin/parks/rename", { cookie, body: { from: "Has Gaps", to: "" } });
    check("a park still needs a name", r.status === 400);
    r = await call(db, "POST", "/api/admin/parks/rename",
      { cookie, body: { from: "Has Gaps", to: "Has Gaps" } });
    check("renaming a park to itself is refused", r.status === 400);
    r = await call(db, "POST", "/api/admin/parks/rename", { body: { from: "Has Gaps", to: "Y" } });
    check("renaming a park needs an admin", r.status === 401, r.status + "");

    // No duplicate rows, whatever route the renames above took.
    check("no duplicate aliases anywhere",
      rows(db, "SELECT park, former_name, COUNT(*) AS n FROM park_aliases " +
               "GROUP BY park, former_name HAVING n > 1").length === 0,
      JSON.stringify(rows(db, "SELECT * FROM park_aliases")));
  }

  // The edge cache on the three slow-moving lists. Worth testing because it is
  // the one thing in the Worker that can serve an ANSWER THAT IS NO LONGER TRUE,
  // and the rules about when it may not — a cookie on the request, a write
  // clearing it — are the whole of its safety. `caches` does not exist in this
  // harness any more than it does in the node:sqlite shim, so it is installed
  // here as a Map and taken away again; the other 490 tests run with it absent,
  // which is the other half of the contract.
  console.log("\nThe edge cache on /api/coasters");
  {
    const store = new Map(), last = new Map();   // last: the day-long copies for a busy database
    const at = (u) => u.endsWith("?last") ? last : store;
    let hits = 0;
    globalThis.caches = { default: {
      async match(req) {
        const r = at(req.url).get(req.url);
        if (!r) return undefined;
        hits++; return r.clone();
      },
      async put(req, res) { if (/no-store/.test(res.headers.get("cache-control") || "")) return;   // as Cloudflare does
        at(req.url).set(req.url, res); },
      async delete(req) { return store.delete(req.url); },
    } };
    // waitUntil is a no-op in this harness, so a put would never be awaited —
    // collect the promises instead and settle them where a test needs the cache
    // to have actually been written.
    const waits = [];
    const cctx = { waitUntil(p) { waits.push(p); } };
    const settle = () => Promise.all(waits.splice(0));
    const get = async (db, path, cookie, extra) => {
      const headers = Object.assign(cookie ? { cookie } : {}, extra || {});
      const res = await worker.fetch(new Request("https://coasterhub.org" + path, { headers }),
        { DB: new FakeD1(db), ADMIN_PASSWORD: PW }, cctx);
      await settle();
      return res.json();
    };
    try {
      const db = freshDb();
      const cookie = await signedUp(db, "cache@x.test", "Cacher");
      db.prepare("UPDATE accounts SET is_admin = 1 WHERE email = ?").run("cache@x.test");

      let r = await get(db, "/api/coasters");
      const before = r.coasters.length;
      check("an anonymous read is stored", store.size === 1 && hits === 0,
        store.size + " entries, " + hits + " hits");

      // Behind the Worker's back, so a fresh read and a cached one cannot agree.
      db.prepare("INSERT INTO coasters (name, park, type) VALUES ('Ghost Train','Nowhere','Steel')").run();

      r = await get(db, "/api/coasters");
      check("a second anonymous read is served from the cache",
        hits === 1 && r.coasters.length === before, hits + " hits, " + r.coasters.length + " coasters");

      r = await get(db, "/api/coasters?utm_source=twitter", null);
      check("a query string reads the same entry rather than making another",
        store.size === 1 && r.coasters.length === before, store.size + " entries");

      // Since 2026-09-25 a signed-in read uses the cache too (the list is the
      // same for everyone); only a read that asks for no-cache skips it, which
      // is what /edit and app.js's post-write reads send.
      r = await get(db, "/api/coasters", cookie);
      check("a signed-in read is served from the cache as well",
        hits === 3 && r.coasters.length === before, hits + " hits, " + r.coasters.length + " coasters");
      r = await get(db, "/api/coasters", cookie, { "cache-control": "no-cache" });
      check("a no-cache read bypasses it and sees the new row",
        r.coasters.length === before + 1, r.coasters.length + " coasters");

      // A write through the API, which is what afterWrite hangs off.
      const res = await worker.fetch(new Request("https://coasterhub.org/api/coaster", {
        method: "POST", headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify({ name: "Written Through", park: "Nowhere", type: "Steel" }),
      }), { DB: new FakeD1(db), ADMIN_PASSWORD: PW }, cctx);
      check("the write itself succeeded", res.status === 200, res.status + "");
      await settle();
      check("a write empties the cache", store.size === 0, store.size + " entries");

      r = await get(db, "/api/coasters");
      check("so the next anonymous read is the live list again",
        r.coasters.length === before + 2, r.coasters.length + " coasters");

      // The shared per-rider lists: a signed-in reader takes the minute-old copy, but not
      // when asking for a live one, and is told not to keep it (2026-12-28).
      const raw = async (env, headers) => {
        const res = await worker.fetch(new Request("https://coasterhub.org/api/summary", { headers }), env, cctx);
        await settle(); return res;
      };
      const good = { DB: new FakeD1(db), ADMIN_PASSWORD: PW };
      const down = { DB: { prepare() { const no = async () => { throw new Error("D1_ERROR: D1 DB is overloaded."); };
        const q = { bind: () => q, all: no, first: no, run: no }; return q; } }, ADMIN_PASSWORD: PW };
      let s1 = await raw(good, { cookie });
      check("a signed-in summary says not to keep it", s1.headers.get("cache-control") === "no-store", s1.headers.get("cache-control"));
      const riders = (await s1.json()).users.length; hits = 0;
      s1 = await raw(good, { cookie });
      check("the next signed-in one is the edge copy, still not to be kept",
        hits === 1 && s1.headers.get("cache-control") === "no-store", hits + " hits");
      hits = 0; await raw(good, { cookie, "cache-control": "no-cache" });
      check("one that asks for a live answer gets it", hits === 0, hits + " hits");
      s1 = await raw(down, { cookie, "cache-control": "no-cache" });
      check("a busy database gives the last good answer, whole",
        s1.status === 200 && (await s1.json()).users.length === riders, s1.status + "");
      last.clear(); store.clear();
      s1 = await raw(down, {});
      check("...and with no copy at all, an error and nothing stored",
        s1.status === 500 && !store.size && !last.size, s1.status + "");
    } finally {
      delete globalThis.caches;
    }
  }

  // ---- /api/summary, /api/rides-all, /api/park-riders (2026-09-25) --------
  {
    const db = freshDb();
    db.exec("INSERT OR IGNORE INTO users (slug,name,mode) VALUES ('ann','Ann','rides'),('bo','Bo','rides')");
    db.exec("INSERT INTO coasters (id,name,park,type) VALUES (901,'Alpha','Summ Park','Steel'),(902,'Beta','Summ Park','Wood'),(903,'Gamma','Other','Steel')");
    db.exec("INSERT INTO rides (user_slug,coaster_id,d) VALUES ('ann',901,'2024-01-01'),('ann',901,'2024-01-01'),('ann',902,NULL),('bo',903,NULL)");
    let r = await call(db, "GET", "/api/summary");
    const ann = (r.data.users || []).find(u => u.slug === "ann"), bo = (r.data.users || []).find(u => u.slug === "bo");
    check("summary: credits are distinct coasters, rides counted when a re-ride exists",
      ann && ann.credits === 2 && ann.rides === 3 && ann.ranked === 0, JSON.stringify(ann));
    check("summary: no re-ride on record means rides is null", bo && bo.credits === 1 && bo.rides === null, JSON.stringify(bo));
    r = await call(db, "GET", "/api/rides-all");
    const a2 = (r.data.riders || []).find(x => x.slug === "ann");
    check("rides-all: one answer, each rider's log in the /api/rides shape",
      a2 && a2.user === "Ann" && a2.rides.length === 3 && a2.rides[0].c === 901 && "i" in a2.rides[0], JSON.stringify(a2));
    r = await call(db, "GET", "/api/park-riders?park=" + encodeURIComponent("Summ Park"));
    check("park-riders: who rode each coaster at the park, with ride counts",
      r.data.riders && r.data.riders[901][0].slug === "ann" && r.data.riders[901][0].n === 2
      && r.data.riders[902].length === 1 && !r.data.riders[903], JSON.stringify(r.data));
    // 2026-09-28: the two one-request replacements for per-rider loops.
    r = await call(db, "GET", "/api/coaster-riders?ids=901,903");
    check("coaster-riders: who rode each id, how often, first date",
      r.data.riders && r.data.riders[901][0].slug === "ann" && r.data.riders[901][0].n === 2
      && r.data.riders[901][0].first === "2024-01-01" && r.data.riders[903][0].slug === "bo"
      && r.data.riders[903][0].first === null && !r.data.riders[902], JSON.stringify(r.data));
    r = await call(db, "GET", "/api/coaster-riders");
    check("coaster-riders: no ids is a 400", r.status === 400, JSON.stringify(r));
    db.exec("INSERT INTO rankings (user_slug,coaster_id,pos) VALUES ('ann',902,1),('ann',901,2),('bo',903,1)");
    r = await call(db, "GET", "/api/rankings-all");
    const ra = (r.data.rankings || []).find(x => x.slug === "ann"), rb = (r.data.rankings || []).find(x => x.slug === "bo");
    check("rankings-all: every rider's order in one answer, by position",
      ra && ra.user === "Ann" && ra.order.join() === "902,901" && rb && rb.order.join() === "903", JSON.stringify(r.data));
    r = await call(db, "GET", "/api/coasters");
    const g = (r.data.coasters || []).find(c => c.id === 903);
    check("/api/coasters leaves empty fields out", g && !("h" in g) && !("closed" in g) && g.name === "Gamma", JSON.stringify(g));
  }

  // ---- same ride, relocated (023, 2026-09-26) ------------------------------
  {
    const db = freshDb();
    db.exec("INSERT OR IGNORE INTO users (slug,name,mode) VALUES ('ann','Ann','rides'),('bo','Bo','rides')");
    db.exec("INSERT INTO coasters (id,name,park,type) VALUES (951,'Mover','Old Park','Steel'),(952,'Mover','New Park','Steel'),(953,'Mover','Third Park','Steel'),(954,'Other','New Park','Wood')");
    db.exec("INSERT INTO rides (user_slug,coaster_id,d) VALUES ('ann',951,'2001-06-01'),('ann',952,'2020-06-01'),('ann',952,'2020-06-01'),('ann',954,NULL),('bo',951,NULL)");
    const credits = async (slug) => ((await call(db, "GET", "/api/summary")).data.users || []).find(u => u.slug === slug).credits;
    check("same ride: before linking, two rows are two credits", await credits("ann") === 3);

    let r = await call(db, "POST", "/api/same-ride", { body: { ids: [951, 952], home: 952 } });
    check("same ride: linking is admin only", r.status === 401, r.status);
    r = await call(db, "POST", "/api/same-ride", { token: PW, body: { ids: [951] } });
    check("same ride: one coaster is not a relocation", r.status === 400, r.status);
    r = await call(db, "POST", "/api/same-ride", { token: PW, body: { ids: [951, 99999] } });
    check("same ride: an unknown id is refused", r.status === 404, r.status);
    r = await call(db, "POST", "/api/same-ride", { token: PW, body: { ids: [951, 952], home: 952 } });
    check("same ride: linked, both count as the home",
      r.status === 200 && r.data.ride === 952 && r.data.same[951] === 952 && r.data.same[952] === 952, JSON.stringify(r.data));
    r = await call(db, "GET", "/api/activity");
    const ev = ((r.data && r.data.events) || []).find(e => e.kind === "same_ride_set");
    check("same ride: the link shows on /changes, naming both parks",
      ev && ev.subject === "Mover" && ev.detail.ride === 952
      && ev.detail.at.some(a => a.park === "Old Park" && a.name === "Mover"), JSON.stringify(r.data).slice(0, 300));
    check("same ride: summary counts the pair as ONE credit, rides unchanged", await credits("ann") === 2);
    r = await call(db, "GET", "/api/summary");
    check("same ride: ride total still counts every lap",
      r.data.users.find(u => u.slug === "ann").rides === 4, JSON.stringify(r.data.users));
    check("same ride: a rider who rode one side is unaffected", await credits("bo") === 1);
    r = await call(db, "GET", "/api/coasters");
    const by = {}; r.data.coasters.forEach(c => { by[c.id] = c; });
    check("same ride: /api/coasters carries `same` on each member only",
      by[951].same === 952 && by[952].same === 952 && !("same" in by[953]) && !("same" in by[954]));

    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "ann", d: "2024-01-01", entries: [{ c: 953, n: 1 }] } });
    check("same ride: a third park is a new credit until linked", r.status === 200 && r.data.credits === 3, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/same-ride", { token: PW, body: { ids: [953, 951] } });
    check("same ride: linking to a member joins the whole set, home kept",
      r.status === 200 && r.data.ride === 952 && r.data.ids.length === 3 && r.data.same[953] === 952, JSON.stringify(r.data));
    check("same ride: and the third ride stops counting", await credits("ann") === 2);

    r = await call(db, "DELETE", "/api/same-ride/952", { token: PW });
    check("same ride: unlinking the home re-homes the rest",
      r.status === 200 && r.data.same[952] === null && r.data.same[951] === 951 && r.data.same[953] === 951, JSON.stringify(r.data));
    check("same ride: ...so 952 is its own credit again", await credits("ann") === 3);
    r = await call(db, "DELETE", "/api/same-ride/953", { token: PW });
    check("same ride: a set left with one coaster goes",
      rows(db, "SELECT * FROM same_ride").length === 0, JSON.stringify(rows(db, "SELECT * FROM same_ride")));
    r = await call(db, "DELETE", "/api/same-ride/953", { token: PW });
    check("same ride: unlinking a coaster in no set is a 404", r.status === 404, r.status);

    // Merge and delete keep the table honest.
    await call(db, "POST", "/api/same-ride", { token: PW, body: { ids: [951, 952, 953], home: 952 } });
    r = await call(db, "POST", "/api/merge", { token: PW, body: { from: 952, to: 954 } });
    let sr = rows(db, "SELECT coaster, ride FROM same_ride ORDER BY coaster");
    check("same ride: merging the home away moves the set to the survivor",
      r.status === 200 && JSON.stringify(sr) === JSON.stringify([{coaster:951,ride:954},{coaster:953,ride:954},{coaster:954,ride:954}]), JSON.stringify(sr));
    r = await call(db, "DELETE", "/api/coaster/954?dropRides=1", { token: PW });
    sr = rows(db, "SELECT coaster, ride FROM same_ride ORDER BY coaster");
    check("same ride: deleting the home picks a new one",
      r.status === 200 && JSON.stringify(sr) === JSON.stringify([{coaster:951,ride:951},{coaster:953,ride:951}]), JSON.stringify(sr));

    // Relocation triage (046): the rule proposes, Link and "Not the same" retire.
    {
      const t = freshDb();
      t.exec("INSERT OR IGNORE INTO users (slug,name,mode) VALUES ('ann','Ann','rides')");
      t.exec(`INSERT INTO coasters (id,name,park,type,manu,model,h,l,opened,closed) VALUES
        (961,'Old Ride','Park A','Steel','Vekoma','Vekoma Boomerang',116.5,935,'1990','2005'),
        (962,'New Ride','Park B','Steel','Vekoma','Vekoma Boomerang',116.5,935,'2007',NULL),
        (963,'Too Late','Park C','Steel','Vekoma','Vekoma Boomerang',116.5,935,'2015',NULL),
        (964,'Other Maker','Park D','Steel','Intamin','Vekoma Boomerang',116.5,935,'2006',NULL),
        (965,'Taller','Park E','Steel','Vekoma','Vekoma Boomerang',140,935,'2006',NULL)`);
      t.exec("INSERT INTO rides (user_slug,coaster_id,d) VALUES ('ann',961,NULL),('ann',962,NULL)");
      let q = await call(t, "GET", "/api/admin/relocations");
      check("relocations: admin only", q.status === 401, q.status);
      q = await call(t, "GET", "/api/admin/relocations", { token: PW });
      const pairs = (q.data.pairs || []).map(p => p.from.id + ">" + p.to.id);
      check("relocations: the rule proposes only the match (maker, model, years, size)",
        q.status === 200 && pairs.join() === "961>962", JSON.stringify(q.data).slice(0, 300));
      check("relocations: and says who has ridden both", q.data.pairs[0].both === 1, JSON.stringify(q.data.pairs[0]));
      check("relocations: and how many rides share that model and height", q.data.pairs[0].twins === 3, JSON.stringify(q.data.pairs[0]));
      q = await call(t, "POST", "/api/admin/relocations/skip", { token: PW, body: { a: 961, b: 962 } });
      check("relocations: skip before 046 is a 503 naming the file", q.status === 503 && /046-relocation/.test(q.data.error), JSON.stringify(q.data));
      t.exec(MIGRATION_046);
      q = await call(t, "POST", "/api/admin/relocations/skip", { token: PW, body: { a: 961, b: 962 } });
      check("relocations: 'not the same' is recorded", q.status === 200, q.status);
      q = await call(t, "GET", "/api/admin/relocations", { token: PW });
      check("relocations: ...and the pair is not proposed again", (q.data.pairs || []).length === 0, JSON.stringify(q.data));
      t.exec("DELETE FROM relocation_skipped");
      await call(t, "POST", "/api/same-ride", { token: PW, body: { ids: [961, 962], home: 962 } });
      q = await call(t, "GET", "/api/admin/relocations", { token: PW });
      check("relocations: a linked pair is not proposed either", (q.data.pairs || []).length === 0, JSON.stringify(q.data));
    }

    // Before the migration: the list and the counts still work, writes 503.
    const old = freshDb();
    old.exec("DROP TABLE same_ride");
    old.exec("INSERT OR IGNORE INTO users (slug,name,mode) VALUES ('ann','Ann','rides')");
    r = await call(old, "GET", "/api/coasters");
    check("same ride: /api/coasters works before 023", r.status === 200 && r.data.coasters.length > 0, r.status);
    r = await call(old, "GET", "/api/summary");
    check("same ride: summary works before 023", r.status === 200, r.status);
    r = await call(old, "POST", "/api/same-ride", { token: PW, body: { ids: [1, 2] } });
    check("same ride: linking before 023 is a 503 naming the file",
      r.status === 503 && /023-same-ride/.test(r.data.error), JSON.stringify(r.data));
  }

  // ---- the feed follows a corrected day (2026-09-26) ------------------------
  {
    const db = freshDb();
    db.exec("INSERT OR IGNORE INTO users (slug,name,mode) VALUES ('sam','Sam','rides')");
    db.exec("INSERT INTO coasters (id,name,park,type) VALUES (971,'A','Feed Park','Steel'),(972,'B','Feed Park','Steel')");
    let r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "sam", d: "2026-09-12", entries: [{ c: 971, n: 4 }, { c: 972, n: 2 }] } });
    const line = async () => ((await call(db, "GET", "/api/activity")).data.events || [])
      .find(e => e.kind === "rides" && e.actor === "sam");
    let e = await line();
    check("feed: a logged day reads as logged", r.status === 200 && e && e.detail.rides === 6 && e.detail.coasters === 2, JSON.stringify(e));
    db.exec("DELETE FROM rides WHERE user_slug='sam' AND coaster_id=971 AND id NOT IN (SELECT MIN(id) FROM rides WHERE user_slug='sam' AND coaster_id=971)");
    e = await line();
    check("feed: a day cut down in SQL shows what it holds now", e && e.detail.rides === 3 && e.n === 3 && e.detail.coasters === 2, JSON.stringify(e));
    db.exec("DELETE FROM rides WHERE user_slug='sam' AND coaster_id=972");
    e = await line();
    check("feed: ...coasters too", e && e.detail.rides === 1 && e.detail.coasters === 1, JSON.stringify(e));
    db.exec("DELETE FROM rides WHERE user_slug='sam'");
    e = await line();
    check("feed: a day that no longer exists drops its line", !e, JSON.stringify(e));
  }

  // ---- a Google Sheets link, read for /import (2026-10-04) -----------------
  {
    const db = freshDb(), real = globalThis.fetch;
    const ID = "1uujHV8ELpTczjPhRHcss-5mFN7wJW_nsCDp7cj8d63s";
    let asked = null;
    try {
      let r = await call(db, "GET", "/api/sheet?url=" + encodeURIComponent("https://example.com/x.csv"));
      check("sheet: a non-Sheets link is refused", r.status === 400, JSON.stringify(r.data));
      globalThis.fetch = async (u) => { asked = String(u); return new Response("Taiga,Linnanmäki\nX2,Six Flags Magic Mountain\n", { headers: { "content-type": "text/csv" } }); };
      r = await call(db, "GET", "/api/sheet?url=" + encodeURIComponent("https://docs.google.com/spreadsheets/d/" + ID + "/edit?usp=drivesdk#gid=42"));
      check("sheet: a shared sheet comes back as CSV, from Google's export of that tab",
        r.status === 200 && /Taiga/.test(r.data.csv) && asked === "https://docs.google.com/spreadsheets/d/" + ID + "/export?format=csv&gid=42",
        asked + " " + JSON.stringify(r.data));
      globalThis.fetch = async () => new Response("<html>Sign in</html>", { headers: { "content-type": "text/html" } });
      r = await call(db, "GET", "/api/sheet?url=" + encodeURIComponent("https://docs.google.com/spreadsheets/d/" + ID + "/edit"));
      check("sheet: a private sheet says how to share it", r.status === 403 && /Anyone with the link/.test(r.data.error), JSON.stringify(r.data));
    } finally { globalThis.fetch = real; }
  }

  // ---- a day logged and then removed leaves nothing in the feed (2026-10-02)
  {
    const db = freshDb();
    db.exec("INSERT OR IGNORE INTO users (slug,name,mode) VALUES ('kim','Kim','rides')");
    db.exec("INSERT INTO coasters (id,name,park,type) VALUES (975,'A','Gone Park','Steel'),(976,'B','Gone Park','Steel')");
    const mine = async () => ((await call(db, "GET", "/api/activity")).data.events || []).filter(e => e.actor === "kim");
    await call(db, "POST", "/api/rides", { token: PW, body: { user: "kim", d: "2026-09-20", entries: [{ c: 975, n: 2 }, { c: 976, n: 1 }] } });
    let r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "kim", d: "2026-09-20", entries: [{ c: 975, n: 2 }] } });
    let ev = await mine();
    check("feed: an edited day shows both lines while it exists",
      r.status === 200 && ev.some(e => e.kind === "rides") && ev.some(e => e.kind === "day_edited"), JSON.stringify(ev));
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "kim", d: "2026-09-20", entries: [] } });
    ev = await mine();
    check("feed: a removed day leaves no line at all", r.status === 200 && !ev.length, JSON.stringify(ev));
    // A day moved elsewhere keeps its change line; the line is about where it went.
    await call(db, "POST", "/api/rides", { token: PW, body: { user: "kim", d: "2026-09-21", entries: [{ c: 975, n: 1 }] } });
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "kim", d: "2026-09-21", to: "2026-09-22", entries: [{ c: 975, n: 1 }] } });
    ev = await mine();
    check("feed: a moved day keeps its change line", r.status === 200 && ev.some(e => e.kind === "day_edited" && e.detail.to === "2026-09-22"), JSON.stringify(ev));
  }

  // ---- a copied day sits a minute after the original in the feed ----------
  {
    const db = freshDb();
    db.exec("INSERT OR IGNORE INTO users (slug,name,mode) VALUES ('ann','Ann','rides'),('bo','Bo','rides')");
    db.exec("INSERT INTO coasters (id,name,park,type) VALUES (981,'C','Copy Park','Steel')");
    await call(db, "POST", "/api/rides", { token: PW, body: { user: "ann", d: "2026-09-12", entries: [{ c: 981, n: 2 }] } });
    db.exec("UPDATE activity SET at='2026-09-13T05:46:20.262Z' WHERE actor='ann' AND kind='rides'");
    let r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "bo", d: "2026-09-12", entries: [{ c: 981, n: 2 }], copyOf: "ann" } });
    const row = rows(db, "SELECT at, detail FROM activity WHERE actor='bo' AND kind='rides'")[0];
    check("copy: the copied day's feed line is one minute after the original's",
      r.status === 200 && row && row.at === "2026-09-13T05:47:20.262Z" && JSON.parse(row.detail).copiedFrom === "ann", JSON.stringify(row));
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "bo", d: "2026-09-10", entries: [{ c: 981, n: 1 }], copyOf: "ann" } });
    const row2 = rows(db, "SELECT at FROM activity WHERE actor='bo' AND kind='rides' AND detail LIKE '%2026-09-10%'")[0];
    check("copy: with no original line for that date it is stamped now",
      r.status === 200 && row2 && Math.abs(Date.parse(row2.at) - Date.now()) < 60000, JSON.stringify(row2));
  }

  // ---- report and block (084, 2026-10-30) ---------------------------------
  {
    const db = freshDb();
    const ann = await signedUp(db, "ann@x.y", "Ann Report");
    const bob = await signedUp(db, "bob@x.y", "Bob Block");
    const a = rows(db, "SELECT slug FROM accounts WHERE email='ann@x.y'")[0].slug;
    const b = rows(db, "SELECT slug FROM accounts WHERE email='bob@x.y'")[0].slug;
    db.exec("UPDATE accounts SET is_admin=1 WHERE email='bob@x.y'");
    let r = await call(db, "POST", "/api/report/" + b, { body: { reason: "bio" } });
    check("report: signed out is a 401", r.status === 401, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/report/" + b, { cookie: ann, body: { reason: "nope" } });
    check("report: an unknown reason is a 400", r.status === 400, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/report/" + a, { cookie: ann, body: { reason: "bio" } });
    check("report: you cannot report yourself", r.status === 400, JSON.stringify(r.data));
    // The email goes out after the answer, through ctx.waitUntil: catch it.
    const pending = [], sent = [], realFetch = globalThis.fetch, realWait = ctx.waitUntil;
    ctx.waitUntil = (p) => pending.push(p);
    globalThis.fetch = async (u, init) => { sent.push(JSON.parse(init.body)); return new Response("{}", { status: 200 }); };
    try {
      const req = new Request("https://coasterhub.org/api/report/" + b, { method: "POST",
        headers: { cookie: ann, "content-type": "application/json" }, body: JSON.stringify({ reason: "harass", note: "mean bio" }) });
      const res = await worker.fetch(req, { DB: new FakeD1(db), ADMIN_PASSWORD: PW, RESEND_API_KEY: "re_x" }, ctx);
      await Promise.all(pending);
      const row = rows(db, "SELECT * FROM reports WHERE target=?", b)[0];
      check("report: saved with reason, note and reporter",
        res.status === 200 && row && row.reason === "harass" && row.note === "mean bio" && row.reporter === a, JSON.stringify(row));
      check("...and emailed to the admin", sent.length === 1 && sent[0].to[0] === "bob@x.y" && /Harassment/.test(sent[0].text), JSON.stringify(sent));
    } finally { globalThis.fetch = realFetch; ctx.waitUntil = realWait; }

    await call(db, "POST", "/api/follow/" + b, { cookie: ann });
    await call(db, "POST", "/api/follow/" + a, { cookie: bob });
    r = await call(db, "POST", "/api/block/" + b, { cookie: ann });
    check("block: ok, and the list comes back", r.status === 200 && r.data.blocked.includes(b), JSON.stringify(r.data));
    check("...and both follows between them are gone", rows(db, "SELECT 1 FROM follows WHERE (follower=? AND followee=?) OR (follower=? AND followee=?)", a, b, b, a).length === 0);
    r = await call(db, "POST", "/api/follow/" + a, { cookie: bob });
    check("...and the blocked rider cannot follow back", r.status === 403, JSON.stringify(r.data));
    r = await call(db, "GET", "/api/auth/me", { cookie: ann });
    check("...and /api/auth/me lists who you blocked", r.data.account.blocked.join() === b, JSON.stringify(r.data));
    r = await call(db, "DELETE", "/api/block/" + b, { cookie: ann });
    check("unblock: the list is empty again", r.status === 200 && r.data.blocked.length === 0, JSON.stringify(r.data));
    db.exec("DROP TABLE blocks"); db.exec("DROP TABLE reports");
    r = await call(db, "POST", "/api/block/" + b, { cookie: ann });
    check("block: before 084 it is a 503 naming the file", r.status === 503 && /084-reports-blocks/.test(r.data.error), JSON.stringify(r.data));
    r = await call(db, "GET", "/api/auth/me", { cookie: ann });
    check("...and /api/auth/me still works, saying blocking is off", r.status === 200 && r.data.account.blocked === null, JSON.stringify(r.data));
  }

  // ---- the iPhone app's apple-app-site-association (2026-10-30) ------------
  {
    const res = await worker.fetch(new Request("https://coasterhub.org/.well-known/apple-app-site-association"), { DB: new FakeD1(freshDb()) }, ctx);
    const j = await res.json().catch(() => null);
    check("AASA: JSON at the well-known path, naming the app for links and passwords",
      res.status === 200 && /application\/json/.test(res.headers.get("content-type"))
      && j.applinks.details[0].appIDs[0] === "CA3NDC8BLZ.org.coasterhub.app" && j.webcredentials.apps[0] === "CA3NDC8BLZ.org.coasterhub.app", JSON.stringify(j));
  }

  // ---- push notifications (085, 2026-10-30) ---------------------------------
  {
    const db = freshDb();
    const ann = await signedUp(db, "pa@x.y", "Push Ann");
    const bob = await signedUp(db, "pb@x.y", "Push Bob");
    const a = rows(db, "SELECT slug FROM accounts WHERE email='pa@x.y'")[0].slug;
    const b = rows(db, "SELECT slug FROM accounts WHERE email='pb@x.y'")[0].slug;
    db.exec("INSERT INTO coasters (id,name,park,type) VALUES (995,'P','Push Park','Steel')");
    let r = await call(db, "POST", "/api/push/token", { body: { token: "t-ann", platform: "ios" } });
    check("push: registering signed out is a 401", r.status === 401, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/push/token", { cookie: ann, body: { token: "t-ann", platform: "ios" } });
    check("push: a signed-in phone registers", r.status === 200 && rows(db, "SELECT slug FROM push_tokens WHERE token='t-ann'")[0].slug === a, JSON.stringify(r.data));
    await call(db, "POST", "/api/push/token", { cookie: bob, body: { token: "t-bob", platform: "ios" } });
    await call(db, "POST", "/api/push/token", { cookie: bob, body: { token: "t-dead", platform: "ios" } });
    // A real RSA key, so the JWT signing runs for real; Google and FCM faked.
    const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const der = Buffer.from(await crypto.subtle.exportKey("pkcs8", kp.privateKey)).toString("base64");
    const SA = JSON.stringify({ project_id: "proj", client_email: "x@proj.iam.gserviceaccount.com",
      private_key: "-----BEGIN PRIVATE KEY-----\n" + der.match(/.{1,64}/g).join("\n") + "\n-----END PRIVATE KEY-----\n" });
    const pushCall = async (method, path, opts) => {
      const pending = [], sent = [], realFetch = globalThis.fetch, realWait = ctx.waitUntil;
      ctx.waitUntil = (p) => pending.push(p);
      globalThis.fetch = async (u, init) => {
        u = String(u);
        if (u.includes("oauth2")) return new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 }), { status: 200 });
        const m = JSON.parse(init.body).message;
        sent.push({ u, auth: init.headers.authorization, ...m });
        return m.token === "t-dead" ? new Response("{}", { status: 404 }) : new Response("{}", { status: 200 });
      };
      try {
        const req = new Request("https://coasterhub.org" + path, { method, headers: { cookie: opts.cookie, "content-type": "application/json" }, body: JSON.stringify(opts.body) });
        const res = await worker.fetch(req, { DB: new FakeD1(db), ADMIN_PASSWORD: PW, FCM_SERVICE_ACCOUNT: SA, ADMIN_PUSH_TO: a, PHOTO_QUIET_MS: 0 }, ctx);
        await Promise.all(pending);
        return { status: res.status, sent };
      } finally { globalThis.fetch = realFetch; ctx.waitUntil = realWait; }
    };
    r = await pushCall("POST", "/api/follow/" + b, { cookie: ann, body: {} });
    check("push: a follow notifies the one followed, on each of their phones",
      r.status === 200 && r.sent.length === 2 && r.sent.every(m => /followed you/.test(m.notification.title) && m.data.url === "/user/" + a)
      && r.sent[0].u.includes("/projects/proj/messages:send") && r.sent[0].auth === "Bearer tok", JSON.stringify(r.sent));
    check("...and a token FCM calls dead is forgotten", rows(db, "SELECT 1 FROM push_tokens WHERE token='t-dead'").length === 0);
    r = await pushCall("POST", "/api/follow/" + b, { cookie: ann, body: {} });
    check("...and following again sends nothing", r.sent.length === 0, JSON.stringify(r.sent));
    const today = new Date().toISOString().slice(0, 10);
    r = await pushCall("POST", "/api/rides", { cookie: bob, body: { user: b, d: today, entries: [{ c: 995, n: 3 }] } });
    check("push: logging a day sends nothing at once", r.status === 200 && r.sent.length === 0, JSON.stringify(r.sent));
    await call(db, "POST", "/api/rides", { cookie: bob, body: { user: b, d: "2019-06-01", entries: [{ c: 995, n: 1 }] } });

    // The morning recap: run the cron at the next 9:30 Pacific (inside 8-10,
    // past every rider's 8:xx minute), so the day above is in its 24 hours.
    const ptMin = (t) => { const o = {}; for (const x of new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(t))) o[x.type] = x.value; return +o.hour * 60 + +o.minute; };
    let at = Date.now(); while (ptMin(at) !== 570) at += 60000;
    const cron = async (t) => {
      const pending = [], sent = [], realFetch = globalThis.fetch, realWait = ctx.waitUntil;
      ctx.waitUntil = (p) => pending.push(p);
      globalThis.fetch = async (u, init) => {
        if (String(u).includes("oauth2")) return new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 }), { status: 200 });
        sent.push(JSON.parse(init.body).message); return new Response("{}", { status: 200 });
      };
      try { await worker.scheduled({ scheduledTime: t }, { DB: new FakeD1(db), FCM_SERVICE_ACCOUNT: SA }, ctx); await Promise.all(pending); return sent; }
      finally { globalThis.fetch = realFetch; ctx.waitUntil = realWait; }
    };
    // The morning recap is off (Carter, 2026-11-29: "remove the notif when your
    // friends log rides"): the cron at 9:30 Pacific sends nobody anything.
    let sent = await cron(at);
    check("recap: off, so 9:30 Pacific sends nothing", sent.length === 0, JSON.stringify(sent));

    // Everything, to the admins (ann now); never their own doings.
    db.exec("UPDATE accounts SET is_admin = 1 WHERE email = 'pa@x.y'");
    r = await pushCall("POST", "/api/rides", { cookie: bob, body: { user: b, d: today, entries: [{ c: 995, n: 2 }] } });
    check("admin: someone logging rides notifies the admin", r.sent.some(m => m.token === "t-ann" && /Push Bob logged 2 rides at Push Park/.test(m.notification.title)), JSON.stringify(r.sent));
    { const m = r.sent.find(m => m.token === "t-ann");
      check("admin: the line under it says the date and their total", !!m && /^[A-Z][a-z]{2} \d+, \d{4} \u00b7 (.* \u00b7 )?1 credit$/.test(m.notification.body), JSON.stringify(m)); }
    db.exec("INSERT INTO coasters (id,name,park,type) VALUES (996,'Q','Push Park','Steel')");
    r = await pushCall("POST", "/api/rides", { cookie: ann, body: { user: a, d: today, entries: [{ c: 996, n: 1 }] } });
    check("...but not about the admin's own", !r.sent.some(m => m.token === "t-ann"), JSON.stringify(r.sent));
    // Follows between two other riders reach the admin too (2026-12-01); a
    // follow OF the admin is the one "followed you", not two.
    const carl = await signedUp(db, "pc@x.y", "Push Carl");
    r = await pushCall("POST", "/api/follow/" + b, { cookie: carl, body: {} });
    check("admin: someone following someone else notifies the admin",
      r.sent.some(m => m.token === "t-ann" && m.notification.title === "Push Carl followed Push Bob"), JSON.stringify(r.sent));
    r = await pushCall("POST", "/api/follow/" + a, { cookie: bob, body: {} });
    check("...and the admin being followed hears it once", r.sent.filter(m => m.token === "t-ann").length === 1, JSON.stringify(r.sent));

    // A rename: the admin hears the new username, and the
    // rider's phone and blocks move too (2026-12-23). Then back again.
    db.exec("INSERT INTO blocks (blocker, blocked, at) VALUES ('" + b + "', 'someone', 'x')");
    db.exec("CREATE TABLE IF NOT EXISTS coaster_photo_pick (coaster_id INTEGER PRIMARY KEY, url TEXT NOT NULL, thumb TEXT, width INTEGER, height INTEGER, author TEXT, license TEXT, license_url TEXT, page TEXT, source TEXT, by TEXT, at TEXT)");
    db.exec("INSERT INTO coaster_photo_pick (coaster_id, url, author, page, source, by) VALUES (995, 'u', '@" + b + "', '/user/" + b + "', 'upload', '" + b + "')");
    db.prepare("INSERT INTO activity (at, kind, subject, detail) VALUES ('2020-01-01', 'coaster_deleted', 'Gone', ?)").run(JSON.stringify({ riders: [{ slug: b, name: "Push Bob" }] }));
    r = await pushCall("POST", "/api/account/profile", { cookie: bob, body: { username: "bob-two" } });
    check("admin: a rename says the new username", r.sent.some(m => m.token === "t-ann" && m.notification.title === "Push Bob changed username to bob-two"), JSON.stringify(r.sent));
    check("rename: the phone and the blocks move with the rider",
      rows(db, "SELECT slug FROM push_tokens WHERE token='t-bob'")[0].slug === "bob-two"
      && rows(db, "SELECT blocker FROM blocks WHERE blocked='someone'")[0].blocker === "bob-two");
    { const p = rows(db, "SELECT author, page, by FROM coaster_photo_pick WHERE coaster_id = 995")[0];
      check("rename: the photo credit moves too", p.author === "@bob-two" && p.page === "/user/bob-two" && p.by === "bob-two", JSON.stringify(p)); }
    check("rename: and the name inside a deleted coaster's row",
      JSON.parse(rows(db, "SELECT detail FROM activity WHERE subject = 'Gone'")[0].detail).riders[0].slug === "bob-two");
    await pushCall("POST", "/api/account/profile", { cookie: bob, body: { username: b } });
    db.exec("DELETE FROM coaster_photo_pick WHERE coaster_id = 995"); db.exec("DELETE FROM activity WHERE subject = 'Gone'");
    db.exec("DELETE FROM blocks WHERE blocked = 'someone'");

    // Someone coming on (2026-11-03): after 3+ hours away, once, to the admins.
    db.exec("UPDATE accounts SET seen = datetime('now','-5 hours') WHERE email = 'pb@x.y'");
    r = await pushCall("GET", "/api/auth/me", { cookie: bob });
    check("admin: someone back after hours away notifies the admin", r.sent.some(m => m.token === "t-ann" && m.notification.title === "Push Bob is on Coaster Hub"), JSON.stringify(r.sent));
    check("...with where they stand", r.sent.some(m => m.token === "t-ann" && /^1 credit \u00b7 \d+ rides$/.test(m.notification.body)), JSON.stringify(r.sent));
    // An app opening fires a burst of requests at once; all of them read the
    // same stale `seen`. Exactly one may notify (2026-11-04: seven arrived).
    db.exec("UPDATE accounts SET seen = datetime('now','-5 hours') WHERE email = 'pb@x.y'");
    {
      const pending = [], sent = [], realFetch = globalThis.fetch, realWait = ctx.waitUntil;
      ctx.waitUntil = (p) => pending.push(p);
      globalThis.fetch = async (u, init) => {
        if (String(u).includes("oauth2")) return new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 }), { status: 200 });
        sent.push(JSON.parse(init.body).message); return new Response("{}", { status: 200 });
      };
      try {
        await Promise.all(Array.from({ length: 7 }, () => worker.fetch(new Request("https://coasterhub.org/api/auth/me", { headers: { cookie: bob } }),
          { DB: new SlowD1(db), ADMIN_PASSWORD: PW, FCM_SERVICE_ACCOUNT: SA, ADMIN_PUSH_TO: a }, ctx)));
        await Promise.all(pending);
      } finally { globalThis.fetch = realFetch; ctx.waitUntil = realWait; }
      check("...and a burst of requests at once sends ONE, not one each",
        sent.filter(m => /is on Coaster Hub/.test(m.notification.title)).length === 1, JSON.stringify(sent.map(m => m.notification.title)));
    }
    r = await pushCall("GET", "/api/auth/me", { cookie: bob });
    check("...once, not on every page", !r.sent.some(m => /is on Coaster Hub/.test(m.notification.title)), JSON.stringify(r.sent));
    db.exec("UPDATE accounts SET seen = datetime('now','-2 hours') WHERE email = 'pb@x.y'");
    r = await pushCall("GET", "/api/auth/me", { cookie: bob });
    check("...nor after a short break", !r.sent.some(m => /is on Coaster Hub/.test(m.notification.title)), JSON.stringify(r.sent));
    r = await pushCall("POST", "/api/auth/login", { body: { login: b, password: "riding-things" } });
    check("admin: a password sign-in notifies the admin", r.status === 200 && r.sent.some(m => m.token === "t-ann" && m.notification.title === "Push Bob signed in"), JSON.stringify(r.sent));
    r = await pushCall("POST", "/api/auth/login", { body: { login: a, password: "riding-things" } });
    check("...but never the admin's own", !r.sent.some(m => m.token === "t-ann"), JSON.stringify(r.sent));

    // The ones to act on say so and stack apart from the rest (2026-12-26).
    r = await pushCall("POST", "/api/coaster", { cookie: bob, body: { name: "Todo Coaster", park: "Push Park", type: "Steel" } });
    const todo = r.sent.filter(m => m.token === "t-ann");
    check("push: a rider's new coaster comes as Data review, opening it, in its own stack", todo.length === 1 && /^Data review: /.test(todo[0].notification.title)
      && todo[0].data.url === "/sources/review#riderAdds" && todo[0].apns.payload.aps["thread-id"] === "review", JSON.stringify([r.status, r.sent]));

    check("push: ...with a sound", todo[0].apns.payload.aps.sound === "default", JSON.stringify(todo));
    r = await pushCall("POST", "/api/rides", { cookie: bob, body: { user: b, d: today, entries: [{ c: 995, n: 1 }] } });
    const quiet = r.sent.filter(m => m.token === "t-ann");
    check("push: everyday activity reaches the admin silently, in the other stack", quiet.length === 1 && !("sound" in quiet[0].apns.payload.aps)
      && quiet[0].apns.payload.aps["thread-id"] === "activity", JSON.stringify([r.status, r.sent]));

    // Milestones: Bob at 99 credits logs one more. Followers are NOT told any
    // more (Carter, 2026-12-08: "Remove these notifs").
    const ins = db.prepare("INSERT INTO rides (user_slug,coaster_id,d) VALUES (?,?,NULL)");
    for (let k = 0; k < 98; k++) { db.prepare("INSERT INTO coasters (id,name,park,type) VALUES (?,?,'Mile Park','Steel')").run(5000 + k, 'M' + k); ins.run(b, 5000 + k); }
    db.exec("UPDATE accounts SET is_admin = 0");
    r = await pushCall("POST", "/api/rides", { cookie: bob, body: { user: b, d: today, entries: [{ c: 996, n: 1 }] } });
    check("milestone: reaching 100 credits sends followers nothing", r.status === 200 && !r.sent.some(m => /hit \d+ credits/.test(m.notification.title)), JSON.stringify(r.sent));
    // Approving photos tells the rider once things go quiet, with a count (2026-12-26).
    db.exec("UPDATE accounts SET is_admin = 1 WHERE slug = '" + a + "'");
    for (const m of ["389-photo-uploads.sql", "431-park-photo-uploads.sql", "664-photo-told.sql"]) db.exec(readFileSync(join(ROOT, "migrations", m), "utf8"));
    const pic = (slug, c, park) => Number(db.prepare("INSERT INTO photo_uploads (coaster_id, slug, key, status, at, park) VALUES (?, ?, 'k', 'pending', '2026-12-26T00:00:00Z', ?)").run(c, slug, park).lastInsertRowid);
    const rev = (id, action) => pushCall("POST", "/api/photo-upload-review", { cookie: ann, body: { id, action } });
    r = await rev(pic(b, 996, null), "reject");
    check("photo: a rejected one says nothing", r.status === 200 && !r.sent.length, JSON.stringify(r.sent));
    r = await rev(pic(b, 995, null), "approve");
    check("photo: approving one tells the rider, opening the coaster", r.sent.length === 1 && r.sent[0].token === "t-bob" && r.sent[0].notification.title === "Your photo was approved"
      && r.sent[0].data.url === "/park/push-park/p", JSON.stringify(r.sent));
    r = await rev(pic(a, 995, null), "approve");
    check("photo: never for your own", r.status === 200 && !r.sent.length, JSON.stringify(r.sent));
    // Three approved, with a later review in: nothing yet. Then things go quiet.
    for (const id of [pic(b, 995, null), pic(b, 996, null), pic(b, 0, "Push Park")])
      db.prepare("UPDATE photo_uploads SET status = 'approved', reviewed_by = ?, reviewed_at = '2099-01-01T00:00:00.000Z' WHERE id = ?").run(a, id);
    r = await rev(pic(b, 996, null), "reject");
    check("photo: nothing goes out while a later review is in", r.status === 200 && !r.sent.length, JSON.stringify(r.sent));
    db.exec("UPDATE photo_uploads SET reviewed_at = '2026-01-01T00:00:01.000Z' WHERE reviewed_at LIKE '2099%'");
    r = await rev(pic(b, 995, null), "reject");
    check("photo: a batch is one notification with its count, even ending on a rejection", r.sent.length === 1 && r.sent[0].notification.title === "3 photos approved"
      && /and 1 more/.test(r.sent[0].notification.body) && r.sent[0].data.url === "/user/" + b, JSON.stringify(r.sent));
    r = await rev(pic(b, 996, null), "reject");
    check("photo: ...and never told twice", !r.sent.length, JSON.stringify(r.sent));
    r = await call(db, "DELETE", "/api/push/token", { body: { token: "t-ann" } });
    check("push: signing out removes the phone", r.status === 200 && rows(db, "SELECT 1 FROM push_tokens WHERE token='t-ann'").length === 0);
  }

  // ---- a ride that leaves the credits leaves the ranking (2026-12-24) -------
  {
    const db = freshDb();
    const eve = await signedUp(db, "un@x.y", "Un Rank");
    const u = rows(db, "SELECT slug FROM accounts WHERE email='un@x.y'")[0].slug;
    db.exec("INSERT INTO coasters (id,name,park,type) VALUES (9101,'A1','UP','Steel'),(9102,'A2','UP','Steel'),(9103,'A3','UP','Steel'),(9104,'A4','UP','Steel'),(9105,'A5','UP2','Steel')");
    db.exec("CREATE TABLE IF NOT EXISTS same_ride (coaster INTEGER PRIMARY KEY, ride INTEGER NOT NULL)");
    const ride = (c, d) => db.prepare("INSERT INTO rides (user_slug,coaster_id,d) VALUES (?,?,?)").run(u, c, d);
    const set = () => { db.exec("DELETE FROM rides; DELETE FROM rankings; DELETE FROM same_ride"); [9101, 9102, 9103, 9104].forEach((c, i) => { ride(c, "2020-01-01"); db.prepare("INSERT INTO rankings VALUES (?,?,?)").run(u, c, i + 1); }); };
    const list = () => rows(db, "SELECT coaster_id c, pos FROM rankings ORDER BY pos").map((x) => x.pos + ":" + x.c).join(" ");
    set(); await call(db, "DELETE", "/api/credit", { cookie: eve, body: { user: u, coaster_id: 9102 } });
    check("unrank: removing a credit takes it off the ranking and closes the gap", list() === "1:9101 2:9103 3:9104", list());
    set(); ride(9103, null); await call(db, "PUT", "/api/day", { cookie: eve, body: { user: u, d: "2020-01-01", to: "2020-01-01", entries: [{ c: 9104, n: 1 }] } });
    check("...emptying a day takes only the ones left with no ride", list() === "1:9103 2:9104", list());
    set(); db.exec("INSERT INTO same_ride VALUES (9101,9101),(9105,9101)"); ride(9105, null);
    await call(db, "DELETE", "/api/credit", { cookie: eve, body: { user: u, coaster_id: 9101 } });
    check("...one still ridden at its other park stays", list() === "1:9101 2:9102 3:9103 4:9104", list());
    set(); { const i = rows(db, "SELECT id FROM rides WHERE coaster_id=9104")[0].id; await call(db, "DELETE", "/api/ride", { cookie: eve, body: { i } }); }
    check("...undoing the only ride too", list() === "1:9101 2:9102 3:9103", list());
    set(); await call(db, "PUT", "/api/day", { cookie: eve, body: { user: u, d: "2020-01-01", to: "2020-01-02", entries: [9101, 9102, 9103, 9104].map((c) => ({ c, n: 1 })) } });
    check("...moving a day changes nothing", list() === "1:9101 2:9102 3:9103 4:9104", list());
  }

  // ---- the name and bio filter (2026-10-30) --------------------------------
  {
    const db = freshDb();
    let r = await call(db, "POST", "/api/auth/signup", { body: { email: "r@x.y", name: "Sh1t Head", password: "riding-things" } });
    check("filter: a rude display name is refused at signup", r.status === 400 && /word we don/.test(r.data.error), JSON.stringify(r.data));
    r = await call(db, "POST", "/api/auth/signup", { body: { email: "r@x.y", name: "Fine", slug: "fuckboy99", password: "riding-things" } });
    check("filter: a rude username is refused at signup", r.status === 400 && /word we don/.test(r.data.error), JSON.stringify(r.data));
    const ok = await signedUp(db, "ok@x.y", "Scunthorpe Steve");
    check("filter: a word inside an innocent one passes", !!ok);
    r = await call(db, "POST", "/api/account/profile", { cookie: ok, body: { bio: "Hades 360 and Intimidator rule. Possessed is hell." } });
    check("filter: coaster words in a bio pass", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/account/profile", { cookie: ok, body: { bio: "you are all retards" } });
    check("filter: a slur in a bio is refused", r.status === 400, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/account/profile", { cookie: ok, body: { name: "B1tch" } });
    check("filter: a rude rename is refused", r.status === 400, JSON.stringify(r.data));
  }

  // ---- delete my account (App Store / Play rule, 2026-10-30) --------------
  {
    const db = freshDb();
    db.exec("INSERT INTO coasters (id,name,park,type) VALUES (990,'D','Del Park','Steel')");
    const gone = await signedUp(db, "gone@x.y", "Gone Rider");
    const stay = await signedUp(db, "stay@x.y", "Stay Rider");
    const slug = rows(db, "SELECT slug FROM accounts WHERE email='gone@x.y'")[0].slug;
    const keep = rows(db, "SELECT slug FROM accounts WHERE email='stay@x.y'")[0].slug;
    await call(db, "POST", "/api/rides", { cookie: gone, body: { user: slug, d: "2026-09-12", entries: [{ c: 990, n: 2 }] } });
    await call(db, "POST", "/api/rides", { cookie: stay, body: { user: keep, d: "2026-09-12", entries: [{ c: 990, n: 1 }] } });
    let r = await call(db, "POST", "/api/account/delete", { body: { password: "riding-things" } });
    check("delete account: signed out is a 401", r.status === 401, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/account/delete", { cookie: gone, body: { password: "wrong-one" } });
    check("delete account: the wrong password is a 401 and deletes nothing",
      r.status === 401 && rows(db, "SELECT 1 FROM users WHERE slug=?", slug).length === 1, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/account/delete", { cookie: gone, body: { password: "riding-things" } });
    const left = ["SELECT 1 FROM accounts WHERE email='gone@x.y'", "SELECT 1 FROM users WHERE slug=?",
      "SELECT 1 FROM rides WHERE user_slug=?", "SELECT 1 FROM activity WHERE actor=?"]
      .reduce((n, q) => n + rows(db, q, ...(q.includes("?") ? [slug] : [])).length, 0);
    check("delete account: the account, rider, rides and feed lines are gone", r.status === 200 && left === 0, left);
    check("...and the cookie is cleared", /max-age=0|expires=thu, 01 jan 1970/i.test(r.setCookie || ""), r.setCookie);
    const me = await call(db, "GET", "/api/auth/me", { cookie: gone });
    check("...and the old session no longer signs anyone in", !(me.data && me.data.account), JSON.stringify(me.data));
    check("...and another rider's rides are untouched", rows(db, "SELECT 1 FROM rides WHERE user_slug=?", keep).length === 1);
  }

  console.log("\nSign-up spam guards (2026-11-02)");
  {
    const db = freshDb();
    const up = (n, extra) => call(db, "POST", "/api/auth/signup", Object.assign({ body: { email: n + "@x.y", name: "Rider " + n, slug: n + "-rider", password: "riding-things" } }, extra || {}));
    let r = await call(db, "POST", "/api/auth/signup", { body: { email: "a@x.y", name: "A", slug: "someone@gmail.com", password: "riding-things" } });
    check("a username with an @ is refused", r.status === 400 && /email/.test(r.data.error), JSON.stringify(r.data));
    r = await call(db, "POST", "/api/auth/signup", { body: { email: "b@x.y", name: "B", slug: "someone-gmail-com", password: "riding-things" } });
    check("...and so is one that reads as an address once slugified", r.status === 400 && /email/.test(r.data.error), JSON.stringify(r.data));
    check("...leaving no rider behind", rows(db, "SELECT 1 FROM users WHERE slug LIKE 'someone%'").length === 0);
    // Before migration 120: no limit at all.
    for (const n of ["p1", "p2", "p3", "p4"]) r = await up(n, { ip: "9.9.9.9" });
    check("without the signups table there is no limit (4 from one address)", r.status === 200, JSON.stringify(r.data));
    db.exec("CREATE TABLE signups (ip TEXT NOT NULL, at TEXT NOT NULL)");
    // SIGNUP_LIMIT matches worker.js SIGNUPS_PER_HOUR.
    const SIGNUP_LIMIT = 3;
    for (let i = 1; i <= SIGNUP_LIMIT; i++) { r = await up("lim" + i, { ip: "1.2.3.4" }); if (r.status !== 200) break; }
    check("the hour's sign-ups from one address go through", r.status === 200, JSON.stringify(r.data));
    r = await up("limx", { ip: "1.2.3.4" });
    check("...the next is a 429", r.status === 429, JSON.stringify(r.data));
    check("...and made no rider", rows(db, "SELECT 1 FROM users WHERE slug='limx-rider'").length === 0);
    r = await up("q5", { ip: "5.6.7.8" });
    check("another address is not affected", r.status === 200, JSON.stringify(r.data));
    check("the table holds a hash, never the address", rows(db, "SELECT 1 FROM signups WHERE ip LIKE '%1.2.3.4%'").length === 0
      && rows(db, "SELECT 1 FROM signups").length === SIGNUP_LIMIT + 1);
    r = await up("q6");
    check("no address (local) is never limited", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "GET", "/api/auth/config");
    check("Turnstile is off without its keys", r.status === 200 && r.data.turnstile === null, JSON.stringify(r.data));
    r = await call(db, "GET", "/api/auth/config", { env: { TURNSTILE_SECRET: "s" } });
    check("...and stays off with only the secret", r.data.turnstile === null, JSON.stringify(r.data));
    r = await up("t1", { env: { TURNSTILE_SECRET: "s", TURNSTILE_SITEKEY: "k" } });
    check("with both keys, a sign-up with no token is refused", r.status === 403, JSON.stringify(r.data));
  }

  // Weekly ranking snapshots (Carter, 2026-11-26): Mondays from 10:00 UTC, once.
  {
    const db = freshDb(), E = { DB: new FakeD1(db), ADMIN_PASSWORD: PW };
    const run = async (iso) => { const w = []; await worker.scheduled({ scheduledTime: Date.parse(iso) }, E, { waitUntil: p => w.push(p) }); await Promise.all(w); };
    await run("2026-11-30T09:45:00Z");
    check("no snapshot before 2am Pacific on Monday", !rows(db, "SELECT name FROM sqlite_master WHERE name = 'rank_snapshots'").length || !rows(db, "SELECT 1 FROM rank_snapshots").length);
    await run("2026-11-30T10:00:00Z"); await run("2026-11-30T10:15:00Z");
    const snap = rows(db, "SELECT week, data FROM rank_snapshots");
    check("one snapshot that Monday, with every list", snap.length === 1 && snap[0].week === "2026-11-30" && Array.isArray(JSON.parse(snap[0].data).rankings), JSON.stringify(snap.map(x => x.week)));
    await run("2026-12-01T10:00:00Z");
    check("...and one each day after (2026-12-07: the arrows mean the last seven days)", rows(db, "SELECT 1 FROM rank_snapshots").length === 2);
    for (let i = 2; i <= 30; i++) await run(new Date(Date.parse("2026-11-30T10:00:00Z") + i * 864e5).toISOString());
    const kept = rows(db, "SELECT week FROM rank_snapshots ORDER BY week").map(r => r.week);
    check("day copies older than three weeks go, Mondays stay", kept[0] === "2026-11-30" && kept.indexOf("2026-12-01") < 0 && kept.indexOf("2026-12-29") >= 0 && kept.length === 24, JSON.stringify(kept));
  }

  // Trip links (Carter, 2026-11-25): coasterhub.org/trip/<name or code>, trips only.
  {
    const db = freshDb(), E = { DB: new FakeD1(db), ADMIN_PASSWORD: PW };
    const T = "https://coasterhub.org/trip?p=cedar-point,kings-island&with=carter";
    let r = await call(db, "POST", "/api/trip-link", { body: { url: T } });
    check("a trip gets a short code link", r.status === 200 && /^https:\/\/coasterhub\.org\/trip\/[a-z0-9]{6}$/.test(r.data.short), JSON.stringify(r.data));
    const code = r.data && r.data.code;
    r = await call(db, "POST", "/api/trip-link", { body: { url: T + "&name=Old" } });
    check("...the same trip gets the same code", r.data && r.data.code === code, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/trip-link", { body: { url: T, name: "Ohio Run!" } });
    check("a named trip's link is its name", r.status === 200 && r.data.short === "https://coasterhub.org/trip/ohio-run", JSON.stringify(r.data));
    r = await call(db, "POST", "/api/trip-link", { body: { url: "/trip?p=dollywood", name: "ohio run" } });
    check("...a name already used for another trip is refused", r.status === 409, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/trip-link", { body: { url: "/rankings" } });
    check("only trip planner links", r.status === 400, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/trip-link", { body: { url: "https://example.com/trip?p=x" } });
    check("...and never another site", r.status === 400, JSON.stringify(r.data));
    let res = await worker.fetch(new Request("https://coasterhub.org/trip/" + code), E, ctx);
    check("/trip/<code> opens the trip, untitled", res.status === 302 && res.headers.get("location") === T, res.status + " " + res.headers.get("location"));
    res = await worker.fetch(new Request("https://coasterhub.org/trip/Ohio-Run"), E, ctx);
    check("/trip/<name> opens it with its name", res.status === 302 && res.headers.get("location") === T + "&name=Ohio%20Run!", res.status + " " + res.headers.get("location"));
    await new Promise(z => setTimeout(z, 10));
    check("...and visits are counted", rows(db, "SELECT hits FROM trip_links WHERE code = 'ohio-run'")[0].hits === 1);
    r = await call(db, "POST", "/api/trip-link", { body: { code: "ohio-run", url: "/trip?p=cedar-point,kings-island,holiday-world" } });
    check("saving a trip needs a sign-in", r.status === 401, JSON.stringify(r.data));
    const outsider = await signedUp(db, "zed@example.test", "Zed Outsider");
    r = await call(db, "POST", "/api/trip-link", { cookie: outsider, body: { code: "ohio-run", url: "/trip?p=cedar-point,kings-island,holiday-world" } });
    check("...and someone not on the trip can't save it", r.status === 403, JSON.stringify(r.data));
    const rider = await signedUp(db, "rider@example.test", "Trip Rider");
    db.exec("UPDATE trip_links SET url = '/trip?p=cedar-point,kings-island&with=trip-rider' WHERE code = 'ohio-run'");
    r = await call(db, "POST", "/api/trip-link", { cookie: rider, body: { code: "ohio-run", url: "/trip?p=cedar-point,kings-island,holiday-world&with=trip-rider" } });
    check("an edited trip saves back to its link", r.status === 200 && r.data.saved && rows(db, "SELECT url, name FROM trip_links WHERE code = 'ohio-run'")[0].url === "/trip?p=cedar-point,kings-island,holiday-world&with=trip-rider" && rows(db, "SELECT name FROM trip_links WHERE code = 'ohio-run'")[0].name === "Ohio Run!", JSON.stringify(r.data));
    r = await call(db, "POST", "/api/trip-link", { cookie: rider, body: { code: "nope-nope", url: "/trip?p=x" } });
    check("...but not to a link that doesn't exist", r.status === 404, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/trip-link", { cookie: rider, body: { code: "ohio-run", url: "/rankings" } });
    check("...and only with a trip", r.status === 400, JSON.stringify(r.data));
    r = await call(db, "GET", "/api/trips");
    check("everyone's trips: the named ones, with parks and riders", r.status === 200 && r.data.trips.length === 1 && r.data.trips[0].code === "ohio-run" && r.data.trips[0].parks.length === 3 && r.data.trips[0].riders.includes("trip-rider"), JSON.stringify(r.data));
    // Private trips (Carter, 2026-12-24): only the people on one can open or see it.
    r = await call(db, "POST", "/api/trip-link", { cookie: rider, body: { code: "ohio-run", private: true, url: "/trip" } });
    check("private before 563: a 503 naming the file", r.status === 503 && /563/.test(r.data.error), JSON.stringify(r.data));
    db.exec("ALTER TABLE trip_links ADD COLUMN private INTEGER NOT NULL DEFAULT 0");
    r = await call(db, "POST", "/api/trip-link", { cookie: rider, body: { code: "ohio-run", url: "/trip", name: "Secret Ohio", nameOnly: true } });
    await new Promise(z => setTimeout(z, 10));
    const tripActs = () => rows(db, "SELECT subject FROM activity WHERE kind IN ('trip_saved','trip_renamed')").map(x => x.subject);
    const before = tripActs();
    r = await call(db, "POST", "/api/trip-link", { cookie: outsider, body: { code: "ohio-run", private: true, url: "/trip" } });
    check("someone not on a trip can't make it private", r.status === 403, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/trip-link", { cookie: rider, body: { code: "ohio-run", private: true, url: "/trip" } });
    const kept = rows(db, "SELECT url, name, private FROM trip_links WHERE code = 'ohio-run'")[0];
    check("a rider on it can, and nothing else changes", r.status === 200 && r.data.private === true && kept.private === 1 && kept.name === "Secret Ohio" && /holiday-world/.test(kept.url), JSON.stringify([r.data, kept]));
    check("...and its lines leave /updates", before.includes("Secret Ohio") && !tripActs().includes("Secret Ohio"), JSON.stringify([before, tripActs()]));
    const open = c => worker.fetch(new Request("https://coasterhub.org/trip/ohio-run", c ? { headers: { cookie: c } } : {}), E, ctx).then(x => x.headers.get("location"));
    check("signed out, a private trip shows nothing of itself", (await open()) === "https://coasterhub.org/trip?private=ohio-run", await open());
    check("...nor to someone not on it", (await open(outsider)) === "https://coasterhub.org/trip?private=ohio-run", await open(outsider));
    check("...and opens for the people on it", /holiday-world/.test(await open(rider)), await open(rider));
    const listed = async c => (await call(db, "GET", "/api/trips", c ? { cookie: c } : {})).data.trips.map(t => t.code + (t.private ? "*" : ""));
    check("Trips lists it to its riders only", !(await listed()).length && !(await listed(outsider)).length && (await listed(rider)).join() === "ohio-run*", JSON.stringify([await listed(), await listed(rider)]));
    r = await call(db, "POST", "/api/trip-link", { cookie: rider, body: { code: "ohio-run", url: "/trip", name: "Quiet Ohio", nameOnly: true } });
    await new Promise(z => setTimeout(z, 10));
    check("renaming a private trip isn't announced", r.status === 200 && !tripActs().includes("Quiet Ohio"), JSON.stringify(tripActs()));
    r = await call(db, "POST", "/api/trip-link", { body: { url: "/trip?p=dollywood", name: "Hidden One", private: true } });
    check("a private trip needs a sign-in", r.status === 401, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/trip-link", { cookie: rider, body: { url: "/trip?p=dollywood&with=trip-rider", name: "Hidden One", private: true } });
    await new Promise(z => setTimeout(z, 10));
    check("a new trip can start private, unannounced", r.status === 200 && rows(db, "SELECT private FROM trip_links WHERE code = 'hidden-one'")[0].private === 1 && !tripActs().includes("Hidden One"), JSON.stringify(r.data));
    r = await call(db, "POST", "/api/trip-link", { cookie: rider, body: { code: "ohio-run", private: false, url: "/trip" } });
    check("...and public again, it opens for anyone", r.status === 200 && /holiday-world/.test(await open()), await open());
    res = await worker.fetch(new Request("https://coasterhub.org/trip/nothere"), E, ctx);
    check("an unknown trip goes to the planner", res.status === 302 && res.headers.get("location") === "https://coasterhub.org/trip", res.status + " " + res.headers.get("location"));
  }

  console.log("\nPark photos — Change photo (Carter, 2026-11-26)");
  {
    const db = freshDb();
    db.exec("CREATE TABLE IF NOT EXISTS park_aliases (park TEXT, former_name TEXT)");
    db.exec("CREATE TABLE open_park_gallery (park TEXT NOT NULL, file TEXT NOT NULL, q TEXT, url TEXT, thumb TEXT, width INTEGER, height INTEGER, author TEXT, license TEXT, license_url TEXT, nonfree INTEGER NOT NULL DEFAULT 0, page TEXT, score INTEGER NOT NULL DEFAULT 0, retrieved TEXT, taken TEXT, PRIMARY KEY (park, file))");
    db.exec("INSERT INTO open_park_gallery (park, file, url, score) VALUES ('Holiday World','a','https://x/a.jpg',9), ('Holiday World','b','https://x/b.jpg',5), ('Kings Island','c','https://x/c.jpg',9)");
    const rider = await signedUp(db, "rider@example.com", "Rider");
    const boss = await signedUp(db, "boss@example.com", "Boss");
    db.exec("UPDATE accounts SET is_admin = 1 WHERE slug = 'boss'");
    let r = await call(db, "GET", "/api/park-photos?park=Holiday%20World");
    check("best-scored photo first with no pick", r.status === 200 && r.data.photos[0].url === "https://x/a.jpg", JSON.stringify(r.data));
    r = await callNoPassword(db, "POST", "/api/park-photo-pick", { cookie: rider, body: { park: "Holiday World", url: "https://x/b.jpg" } });
    check("only admins can pick", r.status === 401, JSON.stringify(r.data));
    r = await callNoPassword(db, "POST", "/api/park-photo-pick", { cookie: boss, body: { park: "Holiday World", url: "https://x/c.jpg" } });
    check("...and only one of that park's photos", r.status === 404, JSON.stringify(r.data));
    r = await callNoPassword(db, "POST", "/api/park-photo-pick", { cookie: boss, body: { park: "Holiday World", url: "https://x/b.jpg" } });
    r = await call(db, "GET", "/api/park-photos?park=Holiday%20World");
    check("the pick leads", r.data.photos[0].url === "https://x/b.jpg" && r.data.photos.length === 2, JSON.stringify(r.data));
    await callNoPassword(db, "POST", "/api/park-photo-pick", { cookie: boss, body: { park: "Holiday World", url: "none" } });
    r = await call(db, "GET", "/api/park-photos?park=Holiday%20World");
    const all = await call(db, "GET", "/api/park-photos?all=1&park=Holiday%20World");
    check("No photo hides them, the picker still lists them", r.data.photos.length === 0 && all.data.photos.length === 2 && all.data.pick === "none", JSON.stringify([r.data, all.data]));
    await callNoPassword(db, "POST", "/api/park-photo-pick", { cookie: boss, body: { park: "Holiday World", url: null } });
    r = await call(db, "GET", "/api/park-photos?park=Holiday%20World");
    check("Automatic goes back to the scores", r.data.photos[0].url === "https://x/a.jpg", JSON.stringify(r.data));
  }


  console.log("\nCoaster notes (Carter, 2026-11-26)");
  {
    const db = freshDb();
    db.exec("CREATE TABLE coaster_notes (id INTEGER PRIMARY KEY AUTOINCREMENT, coaster_id INTEGER NOT NULL, note TEXT NOT NULL, url TEXT, kind TEXT, public INTEGER NOT NULL DEFAULT 0, added TEXT)");
    const cid = rows(db, "SELECT id FROM coasters LIMIT 1")[0].id;
    db.exec("INSERT INTO coaster_notes (coaster_id, note, kind) VALUES (" + cid + ", 'internal one', 'model'), (" + cid + ", 'public one', 'status')");
    db.exec("UPDATE coaster_notes SET public = 1 WHERE note = 'public one'");
    const boss = await signedUp(db, "boss@example.com", "Boss");
    db.exec("UPDATE accounts SET is_admin = 1 WHERE slug = 'boss'");
    let r = await callNoPassword(db, "GET", "/api/notes?id=" + cid);
    check("a visitor sees only public notes", r.status === 200 && r.data.notes.length === 1 && r.data.notes[0].note === "public one", JSON.stringify(r.data));
    r = await callNoPassword(db, "GET", "/api/notes", { cookie: boss });
    check("an admin sees every note, with its coaster", r.data.notes.length === 2 && r.data.notes[0].name, JSON.stringify(r.data));
  }

  console.log("\nCoaster photos: one copy each, none of another park's ride (2026-12-04)");
  {
    const db = freshDb();
    db.exec(`DELETE FROM coasters; CREATE TABLE IF NOT EXISTS same_ride (coaster INTEGER, ride INTEGER);
      CREATE TABLE IF NOT EXISTS open_links (source TEXT, ref TEXT, coaster_id INTEGER);
      CREATE TABLE open_gallery (source TEXT, ref TEXT, file TEXT, url TEXT, thumb TEXT, width INTEGER, height INTEGER, author TEXT, license TEXT, license_url TEXT, nonfree INTEGER DEFAULT 0, page TEXT, score INTEGER, retrieved TEXT, taken TEXT);
      CREATE TABLE open_images (source TEXT, ref TEXT, kind TEXT, file TEXT, url TEXT, thumb TEXT, width INTEGER, height INTEGER, author TEXT, license TEXT, license_url TEXT, nonfree INTEGER DEFAULT 0, page TEXT, retrieved TEXT, taken TEXT);
      INSERT INTO coasters (id, name, park) VALUES (38, 'Demon', 'California''s Great America'), (154, 'Demon', 'Six Flags Great America');
      INSERT OR IGNORE INTO parks (name) VALUES ('California''s Great America'), ('Six Flags Great America');
      INSERT INTO open_links (source, ref, coaster_id) VALUES ('wikidata','Q1',38), ('enwiki','Demon (roller coaster)',38), ('coasterpedia','D CGA',38), ('wikidata','Q2',154);`);
    const u = (f, q) => "https://upload.wikimedia.org/wikipedia/commons/x/xx/" + encodeURIComponent(f.replace(/ /g, "_")) + "?utm_source=" + q;
    const g = db.prepare("INSERT INTO open_gallery (source, ref, file, url, thumb, width, height, score) VALUES ('wikidata', ?, ?, ?, ?, 100, 50, 9)");
    for (const [r, f] of [["Q1", "California's Great America (1).jpg"], ["Q1", "Demon (California's Great America) 1.jpg"], ["Q1", "Demon (Six Flags Great America) 9.jpg"],
                          ["Q2", "Demon Roller Coaster.jpg"], ["Q2", "Demon (Six Flags Great America) 1.jpg"]]) g.run(r, f, u(f, "commons"), u(f, "commons"));
    const im = db.prepare("INSERT INTO open_images (source, ref, kind, file, url, thumb, width, height) VALUES (?, ?, 'image', ?, ?, ?, 100, 50)");
    im.run("wikidata", "Q1", "Demon Roller Coaster.jpg", u("Demon Roller Coaster.jpg", "commons"), "t");
    im.run("enwiki", "Demon (roller coaster)", "Demon Roller Coaster.jpg", u("Demon Roller Coaster.jpg", "en.wikipedia.org"), "t");
    im.run("coasterpedia", "D CGA", "Demon (California's Great America) 1.jpg", "https://images.coasterpedia.net/f/fe/Demon_%28California%27s_Great_America%29_1.jpg", "t");
    im.run("coasterpedia", "D CGA", "Demon 2026.jpg", "https://images.coasterpedia.net/f/fe/Demon_2026.jpg", "t");
    const names = r => (r.data.photos || []).map(p => decodeURIComponent(p.url.split("?")[0].split("/").pop()).replace(/_/g, " "));
    let r = await callNoPassword(db, "GET", "/api/coaster-photo?id=38&many=1");
    const a = names(r);
    check("CGA Demon: its own photos, each once", a.length === 3 && a.includes("California's Great America (1).jpg") && a.includes("Demon (California's Great America) 1.jpg") && a.includes("Demon 2026.jpg"), JSON.stringify(a));
    r = await callNoPassword(db, "GET", "/api/coaster-photo?id=154&many=1");
    const b = names(r);
    check("SFGAm Demon keeps the photo in its own folder", b.length === 2 && b.includes("Demon Roller Coaster.jpg"), JSON.stringify(b));
  }

  console.log("\nA ride with two models (2026-12-04)");
  {
    const db = freshDb();
    db.exec(`DELETE FROM coasters;
      INSERT INTO coasters (id, name, park, manu, model) VALUES (1, 'Objectif Mars', 'Futuroscope', 'Intamin', 'Intamin Spinner'), (2, 'Tornado', 'Bakken', 'Intamin', 'Intamin Spinner');`);
    let r = await callNoPassword(db, "GET", "/api/coasters");
    check("before the migration: no xmodels, list still loads", r.status === 200 && r.data.coasters.length === 2 && !r.data.coasters.some(c => c.xmodels), JSON.stringify(r.data.coasters));
    db.exec(readFileSync(new URL("../migrations/332-coaster-models.sql", import.meta.url), "utf8"));
    r = await callNoPassword(db, "GET", "/api/coasters");
    const om = r.data.coasters.find(c => c.id === 1), tn = r.data.coasters.find(c => c.id === 2);
    check("Objectif Mars carries its second model", om && om.model === "Intamin Spinner" && JSON.stringify(om.xmodels) === '["Intamin Multi Dimension Coaster"]', JSON.stringify(om));
    check("other rides carry none", tn && !tn.xmodels, JSON.stringify(tn));
  }

  console.log("\nA new coaster is matched to the open sources at once (2026-12-06)");
  {
    const db = freshDb();
    db.exec(`CREATE TABLE IF NOT EXISTS open_items (source TEXT NOT NULL, ref TEXT NOT NULL, name TEXT, park TEXT, lat REAL, lon REAL, retrieved TEXT, PRIMARY KEY (source, ref));
      CREATE TABLE IF NOT EXISTS open_record_facts (source TEXT NOT NULL, ref TEXT NOT NULL, field TEXT NOT NULL, value TEXT, prec TEXT, cites_rcdb INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (source, ref, field));
      DROP TABLE IF EXISTS open_links;
      CREATE TABLE open_links (coaster_id INTEGER NOT NULL, source TEXT NOT NULL, ref TEXT NOT NULL, method TEXT, added TEXT, PRIMARY KEY (coaster_id, source));
      CREATE TABLE IF NOT EXISTS open_facts (coaster_id INTEGER NOT NULL, field TEXT NOT NULL, value TEXT, prec TEXT, source TEXT NOT NULL, ref TEXT, cites_rcdb INTEGER NOT NULL DEFAULT 0, retrieved TEXT, PRIMARY KEY (coaster_id, field, source));
      CREATE TABLE IF NOT EXISTS coaster_sources (coaster_id INTEGER NOT NULL, field TEXT NOT NULL, source TEXT, ref TEXT, PRIMARY KEY (coaster_id, field));
      INSERT OR REPLACE INTO parks (name, lat, lon, region) VALUES ('Parque Bicentenário', 19.43, -99.2, 'Mexico');
      INSERT INTO open_items VALUES ('coasterpedia', 'Gusano (Bicentenario)', 'Gusano', 'Parque Bicentenario', NULL, NULL, '2026-12-01'),
        ('osm', 'way/1', 'Gusano', '', 19.431, -99.201, '2026-12-01'),
        ('wikidata', 'Q1', 'Gusano', 'Six Flags Mexico', 19.29, -99.21, '2026-12-01'),
        ('coasterpedia', 'Unknown (Bicentenario)', 'Unknown', 'Parque Bicentenario', NULL, NULL, '2026-12-01');
      INSERT INTO open_record_facts VALUES ('coasterpedia', 'Gusano (Bicentenario)', 'manu', 'Wisdom Rides', NULL, 0),
        ('coasterpedia', 'Gusano (Bicentenario)', 'h', '12', NULL, 0), ('coasterpedia', 'Gusano (Bicentenario)', 'opened', '2012-05', 'month', 0),
        ('osm', 'way/1', 'manu', 'Somebody Else', NULL, 0), ('osm', 'way/1', 'l', '200', NULL, 0);`);
    let r = await call(db, "POST", "/api/coaster", { token: PW, body: { name: "Gusano", park: "Parque Bicentenário", type: "Steel" } });
    const id = r.data && r.data.id;
    check("the add answers with how many sources it linked", r.status === 200 && r.data.linked === 2, JSON.stringify(r.data));
    const links = db.prepare("SELECT source FROM open_links WHERE coaster_id = ? ORDER BY source").all(id).map(x => x.source).join(",");
    check("...Coasterpedia by park name (accents aside) and OSM by distance, not a namesake 25 km off", links === "coasterpedia,osm", links);
    const c = db.prepare("SELECT manu, h, l, opened, openedPrec, yr FROM coasters WHERE id = ?").get(id);
    check("blanks filled, Coasterpedia's maker winning over OSM's", c.manu === "Wisdom Rides" && c.h === 12 && c.l === 200 && c.opened === "2012-05" && c.openedPrec === "month" && c.yr === 2012, JSON.stringify(c));
    const src = db.prepare("SELECT field || ':' || source AS x FROM coaster_sources WHERE coaster_id = ? ORDER BY field").all(id).map(x => x.x).join(",");
    check("...each with where it came from", src === "h:coasterpedia,l:osm,manu:coasterpedia,opened:coasterpedia", src);
    r = await call(db, "POST", "/api/coaster", { token: PW, body: { name: "Unknown", park: "Parque Bicentenário" } });
    check("an unnamed ride is not matched to an unnamed record", r.data.linked === 0, JSON.stringify(r.data));
    r = await call(db, "POST", "/api/coaster", { token: PW, body: { name: "Gusano", park: "Parque Bicentenário" } });
    check("a record already linked to another coaster is not taken again", r.data.linked === 0, JSON.stringify(r.data));
  }

  console.log("\nLog as two credits on a Möbius coaster (380-mobius-two-credits.sql)");
  {
    const db = freshDb();
    let r = await call(db, "PUT", "/api/double", { token: PW, body: { user: "carter", coaster_id: 1, on: true } });
    check("before the migration: a 503 naming the file", r.status === 503 && /381/.test(r.data.error), JSON.stringify(r.data));
    db.exec(`ALTER TABLE coasters ADD COLUMN mobius INTEGER;
      ALTER TABLE coasters ADD COLUMN optional INTEGER;
      UPDATE coasters SET optional = 1 WHERE id = 1;
      CREATE TABLE IF NOT EXISTS double_credits (user_slug TEXT NOT NULL, coaster_id INTEGER NOT NULL, PRIMARY KEY (user_slug, coaster_id));
      ALTER TABLE users ADD COLUMN mobius2 INTEGER;
      ALTER TABLE double_credits ADD COLUMN two INTEGER NOT NULL DEFAULT 1;
      UPDATE coasters SET mobius = 1 WHERE id IN (1, 2);
      INSERT INTO coasters (id, name, park, type, mobius) VALUES (9, 'Racer', 'Kennywood', 'Wood', 1);
      INSERT INTO rankings (user_slug, coaster_id, pos) VALUES ('carter', 1, 1), ('carter', 2, 2);`);
    r = await call(db, "PUT", "/api/double", { token: PW, body: { user: "carter", coaster_id: 3, on: true } });
    check("only a Möbius coaster can be ticked", r.status === 400, JSON.stringify(r.data));
    r = await call(db, "PUT", "/api/double", { token: PW, body: { user: "carter", coaster_id: 1, on: true } });
    check("ticking one turns on every Möbius coaster the rider has: 2 -> 4", r.status === 200 && r.data.credits === 4 && r.data.doubles.join() === "1,2", JSON.stringify(r.data));
    r = await call(db, "GET", "/api/summary");
    const sc = (r.data.users || r.data).find(u => u.slug === "carter");
    check("...on the leaderboard too, ranked 2 -> 4", sc && sc.credits === 4 && sc.ranked === 4, JSON.stringify(sc));
    await call(db, "POST", "/api/credit", { token: PW, body: { user: "carter", coaster_id: 9 } });
    r = await call(db, "GET", "/api/user/carter");
    check("...including one logged later", (r.data.doubles || []).join() === "1,2,9", JSON.stringify(r.data.doubles));
    r = await call(db, "PUT", "/api/double", { token: PW, body: { user: "carter", coaster_id: 2, on: false } });
    check("unticking one is a no for that coaster only", r.data.doubles.join() === "1,9", JSON.stringify(r.data));
    r = await call(db, "GET", "/api/user/cole");
    check("another rider's count is untouched", !r.data.doubles, JSON.stringify(r.data.doubles));
    await call(db, "PUT", "/api/double", { token: PW, body: { user: "carter", coaster_id: 9, on: false } });
    r = await call(db, "PUT", "/api/double", { token: PW, body: { user: "carter", coaster_id: 1, on: false } });
    check("unticking the last one clears the default", r.data.doubles.length === 0 && !db.prepare("SELECT mobius2 FROM users WHERE slug = 'carter'").get().mobius2, JSON.stringify(r.data));
    await call(db, "DELETE", "/api/credit", { token: PW, body: { user: "carter", coaster_id: 9 } });
    r = await call(db, "PUT", "/api/double", { token: PW, body: { user: "carter", coaster_id: 1, on: true } });
    check("ticked again: back on for all", r.data.doubles.join() === "1,2" && r.data.credits === 4, JSON.stringify(r.data));
    await call(db, "PUT", "/api/double", { token: PW, body: { user: "carter", coaster_id: 2, on: false } });
    r = await call(db, "GET", "/api/coasters");
    const c1 = r.data.coasters.find(c => c.id === 1), c3 = r.data.coasters.find(c => c.id === 3);
    check("the coaster list flags optional credits only", c1.optional === 1 && !("optional" in c3), JSON.stringify(c1));
    check("the coaster list flags Möbius coasters only", c1.mobius === 1 && !("mobius" in c3), JSON.stringify(c1));
    r = await call(db, "GET", "/api/rankings/carter");
    check("the stored ranking is still one place per coaster", JSON.stringify(r.data.order) === "[1,2]", JSON.stringify(r.data.order));
    r = await call(db, "PUT", "/api/double", { token: PW, body: { user: "cole", coaster_id: 2, on: true } });
    check("not for a coaster the rider has not logged", r.status === 400, JSON.stringify(r.data));
    // mobius = 2, a stand-up turned floorless (701): only ever ticked by itself
    {
      const D = freshDb(), dbl = (id, on) => call(D, "PUT", "/api/double", { token: PW, body: { user: "carter", coaster_id: id, on } });
      D.exec(`ALTER TABLE coasters ADD COLUMN mobius INTEGER; ALTER TABLE users ADD COLUMN mobius2 INTEGER;
        CREATE TABLE IF NOT EXISTS double_credits (user_slug TEXT NOT NULL, coaster_id INTEGER NOT NULL, PRIMARY KEY (user_slug, coaster_id));
        ALTER TABLE double_credits ADD COLUMN two INTEGER NOT NULL DEFAULT 1;
        UPDATE coasters SET mobius = 1 WHERE id = 1; UPDATE coasters SET mobius = 2 WHERE id = 2;`);
      let q = await dbl(1, true); check("a Möbius tick leaves a floorless conversion alone", q.data.doubles.join() === "1", JSON.stringify(q.data));
      q = await dbl(2, true); check("a conversion is ticked by itself", q.data.doubles.join() === "1,2" && q.data.credits === 4, JSON.stringify(q.data));
      q = await dbl(1, false); check("the Möbius default clears while a conversion stays ticked", q.data.doubles.join() === "2"
        && !D.prepare("SELECT mobius2 FROM users WHERE slug = 'carter'").get().mobius2, JSON.stringify(q.data));
      q = await dbl(2, false); check("a conversion unticks", q.data.doubles.length === 0 && q.data.credits === 2, JSON.stringify(q.data));
      q = await dbl(2, true); check("a conversion never turns the Möbius default on", q.data.doubles.join() === "2", JSON.stringify(q.data));
      q = await call(D, "GET", "/api/coasters"); check("the coaster list says which kind", q.data.coasters.find(c => c.id === 2).mobius === 2);
    }
    // Edit undated ride count (PUT /api/undated)
    {
      const cnt = (w) => db.prepare("SELECT COUNT(*) AS n FROM rides WHERE " + w).get().n;
      db.prepare("DELETE FROM rides WHERE user_slug = 'cole' AND coaster_id = 3").run();
      for (const d of [null, null, null, null, null, "2020-05-01", "2021-05-01"]) db.prepare("INSERT INTO rides (user_slug, coaster_id, d) VALUES ('cole', 3, ?)").run(d);
      const others = cnt("NOT (user_slug = 'cole' AND coaster_id = 3)");
      const put = (n, was, tok = PW) => call(db, "PUT", "/api/undated", { token: tok, body: { user: "cole", coaster_id: 3, was, n } });
      const mine = () => cnt("user_slug = 'cole' AND coaster_id = 3 AND d IS NULL") + "/" + cnt("user_slug = 'cole' AND coaster_id = 3 AND d IS NOT NULL");
      let u = await put(2, 5); check("undated: 5 down to 2, dated kept", u.status === 200 && mine() === "2/2", mine() + JSON.stringify(u.data));
      u = await put(9, 2); check("undated: up to 9", u.status === 200 && mine() === "9/2", mine());
      u = await put(1, 5); check("undated: a stale count changes nothing", u.status === 409 && mine() === "9/2", mine());
      u = await put(3, 9, ""); check("undated: signed out is refused", u.status === 401 && mine() === "9/2", u.status + " " + mine());
      for (const bad of [-1, 2.5, "3", 5000, null]) { u = await put(bad, 9); check("undated: refuses " + bad, u.status === 400 && mine() === "9/2", mine()); }
      u = await put(0, 9); check("undated: none is fine beside dated rides", u.status === 200 && mine() === "0/2", mine());
      await put(3, 0); db.prepare("DELETE FROM rides WHERE user_slug = 'cole' AND coaster_id = 3 AND d IS NOT NULL").run();
      u = await put(0, 3); check("undated: the last ride stays", u.status === 400 && mine() === "3/0", mine());
      check("undated: nobody else's rides move", cnt("NOT (user_slug = 'cole' AND coaster_id = 3)") === others);
    }
    r = await call(db, "DELETE", "/api/credit", { token: PW, body: { user: "carter", coaster_id: 1 } });
    r = await call(db, "GET", "/api/summary");
    const sc2 = (r.data.users || r.data).find(u => u.slug === "carter");
    check("removing the credit takes the extra one with it", sc2.credits === 1, JSON.stringify(sc2));
    check("...and its tick", !db.prepare("SELECT 1 FROM double_credits WHERE user_slug = 'carter' AND coaster_id = 1").get());
  }

  console.log("\nOld and new versions as one credit or two (785-versions.sql)");
  {
    const db = freshDb();
    const set = (two, id = 91) => call(db, "PUT", "/api/versions", { token: PW, body: { user: "carter", coaster_id: id, two } });
    let r = await set(false);
    check("before the migration: a 503 naming the file", r.status === 503 && /785/.test(r.data.error), JSON.stringify(r.data));
    const sum = async (s) => { const x = await call(db, "GET", "/api/summary"); return (x.data.users || x.data).find(u => u.slug === s); };
    const other0 = JSON.stringify(await sum("cole"));
    db.exec(`DELETE FROM rides WHERE user_slug = 'carter'; DELETE FROM rankings WHERE user_slug = 'carter';
      ALTER TABLE coasters ADD COLUMN ver INTEGER; ALTER TABLE coasters ADD COLUMN ver_one INTEGER;
      CREATE TABLE version_credits (user_slug TEXT NOT NULL, ver INTEGER NOT NULL, two INTEGER NOT NULL, PRIMARY KEY (user_slug, ver));
      INSERT INTO coasters (id, name, park, type, opened, closed, ver, ver_one) VALUES
        (90, 'Tremors (Old)', 'Silverwood', 'Wood', '1999-05-15', '2024', 91, 1), (91, 'Tremors', 'Silverwood', 'Steel', '2025-05-31', NULL, 91, 1),
        (92, 'GhostRider (Old)', 'Knotts', 'Wood', '1998', '2015-09-08', 93, NULL), (93, 'GhostRider', 'Knotts', 'Wood', '2016-06-11', NULL, 93, NULL);
      INSERT INTO rides (user_slug, coaster_id, d) VALUES ('carter', 1, NULL), ('carter', 90, '2010-07-01'), ('carter', 91, '2025-07-01'), ('carter', 92, NULL), ('carter', 93, NULL);
      INSERT INTO rankings (user_slug, coaster_id, pos) VALUES ('carter', 92, 1), ('carter', 90, 2), ('carter', 93, 3), ('carter', 1, 4);`);
    const list = () => rows(db, "SELECT coaster_id FROM rankings WHERE user_slug = 'carter' ORDER BY pos").map(x => x.coaster_id).join(",");
    const poss = () => rows(db, "SELECT pos FROM rankings WHERE user_slug = 'carter' ORDER BY pos").map(x => x.pos).join(",");
    const nr = () => rows(db, "SELECT COUNT(*) AS n FROM rides WHERE user_slug = 'carter'")[0].n;
    check("two credits each until the rider says one", (await sum("carter")).credits === 5, JSON.stringify(await sum("carter")));
    await set(false);
    r = await call(db, "GET", "/api/rides/carter");
    check("Tremors as one: the new one folds into the ranked old one", JSON.stringify(r.data.ones) === "[[91,90]]", JSON.stringify(r.data.ones));
    r = await call(db, "GET", "/api/coasters");
    const cx = id => r.data.coasters.find(c => c.id === id);
    check("both rows say so", cx(90).ver === 91 && cx(90).ver1 === 1 && cx(93).ver === 93 && !cx(93).ver1 && !("ver" in cx(1)));
    r = await set(true, 90);
    check("ticked: two", r.status === 200 && r.data.credits === 5 && !r.data.ones.length, JSON.stringify(r.data));
    r = await set(false, 93);
    check("GhostRider unticked: one credit, both rankings as they were", r.data.credits === 4 && list() === "92,90,93,1" && poss() === "1,2,3,4" && nr() === 5, list());
    r = await set(true, 93);
    check("...ticked again: two, the same rankings", r.data.credits === 5 && list() === "92,90,93,1" && poss() === "1,2,3,4", list());
    check("not a coaster with versions: refused", (await set(true, 1)).status === 400);
    db.exec("DELETE FROM rides WHERE user_slug = 'carter' AND coaster_id = 91; INSERT INTO rides (user_slug, coaster_id, d) VALUES ('carter', 90, '2026-07-01'), ('carter', 90, NULL)");
    r = await set(true, 90);
    check("dates on both sides of the rebuild: the later ride moves to the new one", r.data.credits === 5 && nr() === 6
      && rows(db, "SELECT d FROM rides WHERE user_slug = 'carter' AND coaster_id = 91").map(x => x.d).join() === "2026-07-01", JSON.stringify(r.data));
    check("nobody else's total moves", JSON.stringify(await sum("cole")) === other0);
    r = await call(db, "PUT", "/api/versions", { body: { user: "carter", coaster_id: 91, two: false } });
    check("signed out: refused", r.status === 401, String(r.status));
  }

  console.log("\nPhoto uploads (/api/photo-upload, /photo-review)");
  {
    const db = freshDb();
    const nia = await signedUp(db, "nia@example.com", "Nia");
    const bucket = fakeR2();
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
    let r = await callBin(db, "POST", "/api/photo-upload?id=1&w=1600&h=1067", { body: jpg, type: "image/jpeg", bucket });
    check("signed out: no upload", r.status === 401, JSON.stringify(r.data));
    r = await callBin(db, "POST", "/api/photo-upload?id=99999", { body: jpg, type: "image/jpeg", cookie: nia, bucket });
    check("not for a coaster that does not exist", r.status === 404, JSON.stringify(r.data));
    r = await callBin(db, "POST", "/api/photo-upload?id=1", { body: new Uint8Array([1, 2]), type: "text/plain", cookie: nia, bucket });
    check("only images", r.status === 400, JSON.stringify(r.data));
    r = await callBin(db, "POST", "/api/photo-upload?id=1&w=1600&h=1067", { body: jpg, type: "image/jpeg", cookie: nia, bucket });
    check("a signed-in rider can upload a photo", r.status === 200 && r.data.ok, JSON.stringify(r.data));
    const row = rows(db, "SELECT * FROM photo_uploads")[0];
    check("...it waits as pending, with its size", row && row.status === "pending" && row.width === 1600 && row.slug === "nia", JSON.stringify(row));
    check("...and the file is in the bucket under photos/", bucket.store.has("photos/" + row.key));
    r = await call(db, "GET", "/api/coaster-photo?many=1&id=1");
    check("a pending photo is not on the coaster yet", !(r.data.photos || []).some(p => p.source === "upload"), JSON.stringify(r.data));
    r = await call(db, "GET", "/api/photo-uploads", { cookie: nia });
    check("the review queue is admins only", r.status === 401);
    r = await call(db, "GET", "/api/photo-uploads", { token: PW });
    check("the queue lists it, with the coaster's name", r.data.pending === 1 && r.data.photos[0].name && r.data.photos[0].url === "/photos/" + row.key, JSON.stringify(r.data));
    r = await callBin(db, "GET", "/photos/" + row.key, { bucket });
    check("the photo is served from coasterhub.org", r.status === 200 && /image\/jpeg/.test(r.res.headers.get("content-type")));
    r = await call(db, "POST", "/api/photo-upload-review", { cookie: nia, body: { id: row.id, action: "approve" } });
    check("only admins can approve", r.status === 401);
    r = await call(db, "POST", "/api/photo-upload-review", { token: PW, body: { id: row.id, action: "approve" } });
    check("an admin approves it", r.status === 200, JSON.stringify(r.data));
    r = await call(db, "GET", "/api/coaster-photo?many=1&id=1");
    const up = (r.data.photos || [])[0];
    check("approved, it leads the coaster's photos, credited to the rider", up && up.source === "upload" && up.author === "@nia" && up.url === "/photos/" + row.key, JSON.stringify(r.data.photos));
    // The feed: one line per rider's sitting, only once approved (2026-12-22).
    const feed = async () => (await call(db, "GET", "/api/activity?limit=50&riders=1")).data.events.filter(e => e.kind === "photos");
    let f = await feed();
    check("the approved photo is a line in the feed", f.length === 1 && f[0].n === 1 && f[0].actor === "nia" && f[0].detail.of.length === 1 && !!f[0].detail.of[0].name, JSON.stringify(f));
    const addPic = (coaster, status, at, key, park) => db.prepare("INSERT INTO photo_uploads (coaster_id, slug, key, status, at, reviewed_at, park) VALUES (?, 'nia', ?, ?, ?, ?, ?)").run(coaster, key, status, at, at, park || null);
    const near = new Date(Date.now() - 60e3).toISOString();
    addPic(1, "approved", near, "f1.jpg"); addPic(2, "approved", near, "f2.jpg"); addPic(0, "approved", near, "f3.jpg", "Holiday World"); addPic(2, "pending", near, "f4.jpg");
    addPic(1, "approved", "2020-01-01T00:00:00.000Z", "f5.jpg");
    f = await feed();
    check("a sitting is one line, a waiting photo is not in it", f.length === 2 && f[0].n === 4 && f[0].detail.of.length === 3 && f[1].n === 1, JSON.stringify(f));
    const only = async who => (await call(db, "GET", "/api/activity?limit=500&fold=1&actor=" + who)).data.events;
    db.exec("INSERT INTO activity (at, actor, kind, subject, n) VALUES ('2026-01-01T00:00:00Z', 'nia', 'coaster_added', 'X', NULL), ('2026-01-01T00:00:00Z', 'carter', 'coaster_added', 'Y', NULL), ('2026-01-01T00:00:00Z', 'carter', 'ranking', NULL, 2)");
    const own = await only("nia"), his = await only("carter");
    check("?actor= is one rider's own rows, photos and database changes included", own.every(e => e.actor === "nia") && own.some(e => e.kind === "photos") && own.some(e => e.subject === "X"), JSON.stringify(own));
    const plain = (await call(db, "GET", "/api/activity?limit=500&riders=1&actor=nia")).data.events;
    check("...with riders=1, no coasters added to the site", plain.some(e => e.kind === "photos") && !plain.some(e => e.kind === "coaster_added"), JSON.stringify(plain));
    check("...and never another's", his.length >= 2 && his.every(e => e.actor === "carter"), JSON.stringify(his));
    db.exec("DELETE FROM photo_uploads WHERE key LIKE 'f_.jpg'");
    // A second one, rejected: its file goes, its row stays.
    await callBin(db, "POST", "/api/photo-upload?id=1", { body: jpg, type: "image/jpeg", cookie: nia, bucket });
    const two = rows(db, "SELECT * FROM photo_uploads ORDER BY id DESC")[0];
    r = await callBin(db, "POST", "/api/photo-upload-review", { body: JSON.stringify({ id: two.id, action: "reject" }), type: "application/json", bucket });
    check("(rejecting needs an admin)", r.status === 401);
    const env = { AVATARS: bucket };
    r = await call(db, "POST", "/api/photo-upload-review", { token: PW, body: { id: two.id, action: "reject" }, env });
    check("a rejected photo's file is deleted", r.status === 200 && !bucket.store.has("photos/" + two.key), JSON.stringify(r.data));
    check("...and its row says rejected", rows(db, "SELECT status FROM photo_uploads WHERE id = ?", two.id)[0].status === "rejected");
  }

  {
    const db = freshDb();
    db.exec(readFileSync(join(ROOT, "migrations", "494-fix-suggestions.sql"), "utf8"));
    const nia = await signedUp(db, "nia@example.com", "Nia");
    const fix = (body) => call(db, "POST", "/api/fix", { cookie: nia, body: { coaster_id: 1, note: "Opened 2019", ...body } });
    let r = await fix({ kinds: ["name", "dates", "name"] });
    check("a fix can name several things", r.status === 200 && rows(db, "SELECT kind FROM fix_suggestions")[0].kind === "name,dates", JSON.stringify(r.data));
    r = await fix({ kind: "stats" });
    check("...or one, as an older page sends it", r.status === 200);
    r = await fix({ kinds: ["name", "nope"] });
    check("...but only real ones", r.status === 400);
    r = await fix({ kinds: [] });
    check("...and at least one", r.status === 400);
    { const w = await call(db, "GET", "/api/admin/waiting", { token: PW }), open = rows(db, "SELECT COUNT(*) n FROM fix_suggestions WHERE status = 'open'")[0].n;
      const rv = await call(db, "GET", "/api/cutover/review", { token: PW });
      check("the admin's number counts new coasters and fixes together", open > 0 && w.data.fixes === open && w.data.coasters === ((rv.data.riderAdds || []).length) + open, JSON.stringify([w.data, open])); }
    r = await call(db, "GET", "/api/fixes", { token: PW });
    check("the review reads them out", r.data.fixes.some(x => x.kindLabel === "Name, Dates"), JSON.stringify(r.data));
  }

  console.log("\nA day across parks tells the feed which");
  {
    const db = freshDb();
    db.exec("INSERT INTO coasters (id,name,park,type) VALUES (81,'A','Kings Island','Steel'),(82,'B','Kings Dominion','Steel')");
    await call(db, "POST", "/api/rides", { token: PW, body: { user: "cole", d: "2020-05-01", entries: [{ c: 81, n: 2 }, { c: 82, n: 1 }] } });
    const r = await call(db, "GET", "/api/activity?riders=1&actor=cole");
    const e = r.data.events.filter(x => x.kind === "rides")[0];
    check("detail.at names each park and its rides", e.subject === "2 parks" && JSON.stringify(e.detail.at.sort((a, b) => b.rides - a.rides)) === '[{"park":"Kings Island","rides":2},{"park":"Kings Dominion","rides":1}]', JSON.stringify(e));
  }

  console.log("\nA ride with only a year or a month (670)");
  {
    const db = freshDb();
    db.exec("DELETE FROM rides; DELETE FROM rankings");
    for (let i = 81; i < 86; i++) db.exec(`INSERT INTO coasters (id,name,park,type) VALUES (${i},'Y${i}','${i < 84 ? "Cedar Point" : "Kings Island"}','Steel')`);
    const post = (o) => call(db, "POST", "/api/rides", { token: PW, body: { user: "cole", d: null, ...o } });
    let r = await post({ about: "2019", entries: [{ c: 81, n: 2 }] });
    check("before the migration it is a 503 naming the file", r.status === 503 && /670/.test(JSON.stringify(r.data)), JSON.stringify(r));
    db.exec("ALTER TABLE rides ADD COLUMN added TEXT");
    db.exec(readFileSync(join(ROOT, "migrations", "409-rides-added-time.sql"), "utf8").split("\n").filter(l => /^CREATE TRIGGER/.test(l)).join("\n"));
    db.exec("CREATE TABLE swapped_rides (ride_id INTEGER PRIMARY KEY, user_slug TEXT NOT NULL, coaster_id INTEGER NOT NULL, added TEXT, at TEXT NOT NULL)");
    db.exec(readFileSync(join(ROOT, "migrations", "670-year-rides.sql"), "utf8"));
    const has = (c) => rows(db, "SELECT d, about FROM rides WHERE user_slug = 'cole' AND coaster_id = ? ORDER BY id", c).map(x => x.d || x.about || "-").join();
    r = await post({ about: "2019", entries: [{ c: 81, n: 2 }, { c: 84, n: 1 }] });
    check("a year saves with its laps", r.status === 200 && r.data.added === 3 && r.data.newCredits === 2 && has(81) === "2019,2019", JSON.stringify(r.data));
    r = await post({ about: "2019-06", entries: [{ c: 81, n: 1 }] });
    { const a = rows(db, "SELECT kind, subject, detail FROM activity WHERE actor = 'cole' ORDER BY id").map(x => ({ ...x, detail: JSON.parse(x.detail) }));
      check("the feed row is a log with its year and parks", a.length === 2 && a[0].kind === "rides" && a[0].subject === "2 parks" && a[0].detail.about === "2019" && a[0].detail.date === null && JSON.stringify(a[0].detail.at) === '[{"park":"Cedar Point","rides":2},{"park":"Kings Island","rides":1}]' && a[1].subject === "Cedar Point", JSON.stringify(a)); }
    check("a month saves beside rides already there", r.data.added === 1 && r.data.newCredits === 0 && has(81) === "2019,2019,2019-06", has(81));
    for (const bad of ["19", "2019-13", "2019-6", "2999", "1700"]) { r = await post({ about: bad, entries: [{ c: 81, n: 1 }] }); check("refused: " + bad, r.status === 400); }
    r = await post({ d: "2019-06-01", about: "2019", entries: [{ c: 81, n: 1 }] });
    check("a day and a year together are refused", r.status === 400);
    const u = (await call(db, "GET", "/api/user/cole")).data.rides, g = (await call(db, "GET", "/api/rides/cole")).data.rides;
    check("both reads carry it as `a`, with d null", [u, g].every(l => l.filter(x => x.a === "2019" && x.d === null).length === 3), JSON.stringify(u));
    await post({ entries: [{ c: 82 }] }); await post({ about: "2018", entries: [{ c: 82, n: 1 }] });
    check("it replaces a tick", has(82) === "2018", has(82));
    await post({ d: "2020-05-05", entries: [{ c: 82, n: 1 }] });
    check("a later day never replaces it", has(82) === "2018,2020-05-05", has(82));
    r = await call(db, "PUT", "/api/undated", { token: PW, body: { user: "cole", coaster_id: 81, was: 0, n: 2 } });
    check("the ride-count editor adds beside it", r.status === 200 && has(81) === "2019,2019,2019-06,-,-", has(81) + JSON.stringify(r.data));
    await call(db, "PUT", "/api/undated", { token: PW, body: { user: "cole", coaster_id: 81, was: 2, n: 0 } });
    check("and never takes it", has(81) === "2019,2019,2019-06", has(81));
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "cole", d: "2019", park: "Cedar Point", entries: [] } });
    check("deleting a park's 2019 leaves its June, the other park and the rest", r.status === 200 && r.data.removed === 2 && has(81) === "2019-06" && has(84) === "2019", has(81) + ";" + has(84));
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "cole", d: "2018", park: "Cedar Point", entries: [] } });
    check("the day beside it stays", has(82) === "2020-05-05", has(82));
  }

  console.log("\nWhich fair a visit was at (695)");
  {
    const db = freshDb();
    db.exec("DELETE FROM rides; DELETE FROM rankings; DELETE FROM activity");
    for (let i = 91; i < 95; i++) db.exec(`INSERT INTO coasters (id,name,park,type) VALUES (${i},'F${i}','${i < 93 ? "Op A" : i < 94 ? "Op B" : "Cedar Point"}','Steel')`);
    db.exec("ALTER TABLE parks ADD COLUMN travel INTEGER");
    db.exec("INSERT INTO parks (name, region, travel) VALUES ('Op A', 'California, US', 1), ('Op B', 'Ohio, US', 1)");
    db.exec("CREATE TABLE IF NOT EXISTS fair_events (operator TEXT NOT NULL, fair TEXT NOT NULL, place TEXT, years TEXT, note TEXT, added TEXT, PRIMARY KEY (operator, fair))");
    db.exec("CREATE TABLE IF NOT EXISTS fair_lineups (fair TEXT NOT NULL, name TEXT NOT NULL, operator TEXT NOT NULL, coaster_id INTEGER, years TEXT NOT NULL, partial INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (fair, name, operator))");
    db.exec("INSERT INTO fair_events (operator, fair, place) VALUES ('Op A', 'Fair One', 'X, California'), ('Op A', 'Fair Two', 'Y, California')");
    const log = (o) => call(db, "POST", "/api/rides", { token: PW, body: { user: "cole", ...o } });
    const set = (o, h = { token: PW }) => call(db, "PUT", "/api/visit-fair", { ...h, body: { user: "cole", d: "2024-06-01", operator: "Op A", fair: "Fair One", ...o } });
    const fairs = async () => JSON.stringify((await call(db, "GET", "/api/rides/cole")).data.fairs || []);
    const subj = () => rows(db, "SELECT subject FROM activity WHERE kind = 'rides' ORDER BY id").map(x => x.subject).join();
    const E = [{ c: 91, n: 2 }], n = () => rows(db, "SELECT COUNT(*) AS n FROM rides")[0].n;
    let r = await log({ d: "2024-06-01", entries: E, fairs: { "Op A": "Fair One" } });
    check("before the migration the day still saves", r.status === 200 && r.data.added === 2 && await fairs() === "[]", JSON.stringify(r.data));
    r = await set({}); check("and Add fair is a 503 naming the file", r.status === 503 && /695/.test(JSON.stringify(r.data)));
    db.exec(readFileSync(join(ROOT, "migrations", "695-visit-fairs.sql"), "utf8"));
    r = await set({}, {}); check("signed out is refused", r.status === 401);
    r = await set({}); check("a saved day gets its fair and no ride changes", r.status === 200 && await fairs() === '[["2024-06-01","Op A","Fair One"]]' && n() === 2, await fairs());
    check("and its feed line says so", subj() === "Fair One", subj());
    r = await set({ fair: "Nowhere" }); check("a fair we don't have is refused", r.status === 400 && /Fair One/.test(await fairs()));
    r = await set({ operator: "Op B" }); check("so is an operator not ridden that day", r.status === 400);
    r = await set({ operator: "Cedar Point" }); check("and a park", r.status === 400);
    await log({ d: "2024-06-01", entries: E });
    check("more rides on the day keep the fair", subj() === "Fair One,Fair One" && n() === 4, subj());
    await log({ d: "2024-07-01", entries: [{ c: 92, n: 1 }, { c: 93, n: 1 }], fairs: { "Op A": "Fair Two", "Op B": "Nope" } });
    check("logging with a fair keeps the good one and saves every ride", /"2024-07-01","Op A","Fair Two"/.test(await fairs()) && !/Op B/.test(await fairs()) && n() === 6, await fairs());
    await log({ about: "2019", d: null, entries: E, fairs: { "Op A": "Fair One" } });
    check("a year can have one or be a 503", !/2019/.test(await fairs()) || /"2019","Op A","Fair One"/.test(await fairs()));
    await call(db, "PUT", "/api/day", { token: PW, body: { user: "cole", d: "2024-06-01", to: "2024-06-09", entries: [{ c: 91, n: 4 }] } });
    check("moving the day takes its fair along", /"2024-06-09","Op A","Fair One"/.test(await fairs()) && !/2024-06-01/.test(await fairs()), await fairs());
    await call(db, "PUT", "/api/day", { token: PW, body: { user: "cole", d: "2024-07-01", split: [{ park: "Op A", to: "2024-07-04" }] } });
    check("so does splitting it", /"2024-07-04","Op A","Fair Two"/.test(await fairs()) && !/2024-07-01/.test(await fairs()), await fairs());
    const pd = (await call(db, "GET", "/api/park-days/archive")).data.days || [];
    check("park days carry it", pd.some(v => v.fairs && v.fairs["Op A"] === "Fair One"), JSON.stringify(pd).slice(0, 300));
    r = await set({ d: "2024-07-04", fair: null }); check("it can be taken off", r.status === 200 && !/2024-07-04/.test(await fairs()));
    await call(db, "PUT", "/api/day", { token: PW, body: { user: "cole", d: "2024-06-09", entries: [] } });
    check("deleting the day forgets it", !/2024-06-09/.test(await fairs()), await fairs());
  }

  console.log("\nA day still to come");
  {
    const db = freshDb();
    db.exec("DELETE FROM rides; INSERT INTO coasters (id,name,park,type) VALUES (91,'F91','Cedar Point','Steel')");
    const next = (new Date().getUTCFullYear() + 1) + "-07-21", E = [{ c: 91, n: 1 }];
    let r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "cole", d: next, entries: E } });
    check("can't be logged", r.status === 400 && /happened yet/.test(r.data.error || ""), JSON.stringify(r.data));
    r = await call(db, "POST", "/api/rides", { token: PW, body: { user: "cole", d: new Date().toISOString().slice(0, 10), entries: E } });
    check("today can", r.status === 200);
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "cole", d: new Date().toISOString().slice(0, 10), to: next, entries: E } });
    check("nor can a day be moved to one", r.status === 400 && rows(db, "SELECT d FROM rides")[0].d !== next, JSON.stringify(r.data));
  }

  console.log("\nDating a ride replaces the undated credit (667)");
  {
    const db = freshDb();
    db.exec("ALTER TABLE rides ADD COLUMN added TEXT");
    db.exec(readFileSync(join(ROOT, "migrations", "409-rides-added-time.sql"), "utf8").split("\n").filter(l => /^CREATE TRIGGER/.test(l)).join("\n"));
    const M = readFileSync(join(ROOT, "migrations", "667-swapped-rides.sql"), "utf8").split("\n").filter(l => l && !l.startsWith("--"));
    db.exec("CREATE TABLE IF NOT EXISTS rider_archive (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, why TEXT NOT NULL, user_slug TEXT NOT NULL, rides TEXT NOT NULL, rankings TEXT NOT NULL)");
    db.exec("DELETE FROM rides; DELETE FROM rankings");
    for (let i = 81; i < 90; i++) db.exec(`INSERT INTO coasters (id,name,park,type) VALUES (${i},'S${i}','Cedar Point','Steel')`);
    const today = new Date().toISOString().slice(0, 10), has = (c, u = "cole") => rows(db, "SELECT d FROM rides WHERE user_slug = ? AND coaster_id = ? ORDER BY id", u, c).map(x => x.d || "-").join();
    const add = (entries, d, o) => call(db, "POST", "/api/rides", { token: PW, body: { user: "cole", d: d || null, entries, ...o } });
    await add([{ c: 81 }]);
    let r = await add([{ c: 81 }], "2020-05-01");
    check("before the table exists the ride still saves, and both stay", r.status === 200 && has(81) === "-,2020-05-01", has(81));
    // The clean-up, on the shapes it meets: a tick then a day, a typed 2, an estimate after the day, a ride since the tick.
    const put = (c, ...ds) => ds.forEach(d => db.prepare("INSERT INTO rides (user_slug, coaster_id, d) VALUES ('max', ?, ?)").run(c, d));
    put(82, null, "2019-06-01", "2020-06-01"); put(83, null, null, "2019-06-01"); put(84, "2019-06-01", null); put(85, null, today); put(86, null);
    for (let k = 0; k < 2; k++) for (const s of M) db.exec(s);
    check("clean-up: the tick goes, its days stay", has(82, "max") === "2019-06-01,2020-06-01" && has(81) === "2020-05-01", has(82, "max"));
    check("clean-up: a typed count, an estimate, a ride since and a lone tick all stay",
      [83, 84, 85, 86].map(c => has(c, "max")).join(";") === `-,-,2019-06-01;2019-06-01,-;-,${today};-`, [83, 84, 85, 86].map(c => has(c, "max")).join(";"));
    check("clean-up: both riders archived, once", rows(db, "SELECT user_slug FROM rider_archive").length === 2);
    // Saved before `added` existed (669): a ride from before September replaces the tick, one since stays beside it.
    const old = (c, u = "max") => db.prepare("UPDATE rides SET added = NULL WHERE user_slug = ? AND coaster_id = ?").run(u, c);
    await add([{ c: 88 }]); await add([{ c: 89 }]); old(88, "cole"); old(89, "cole");
    await add([{ c: 88, n: 4 }], "2026-07-25"); await add([{ c: 89 }], "2026-10-01");
    check("a tick with no time saved goes for a ride before September 2026, not one since",
      has(88) === "2026-07-25,2026-07-25,2026-07-25,2026-07-25" && has(89) === "-,2026-10-01", has(88) + ";" + has(89));
    const M9 = readFileSync(join(ROOT, "migrations", "669-old-ticks-swap.sql"), "utf8").split("\n").filter(l => l && !l.startsWith("--"));
    for (const [c, d] of [[88, "2026-07-25"], [89, "2026-10-01"]]) { put(c, null); old(c); put(c, d); }
    for (let k = 0; k < 2; k++) for (const s of M9) db.exec(s);
    check("669 does the same to what was there, and leaves the rest", has(88, "max") === "2026-07-25" && has(89, "max") === "-,2026-10-01" && has(85, "max") === "-," + today && has(86, "max") === "-" && has(83, "max") === "-,-,2019-06-01",
      has(88, "max") + ";" + has(89, "max"));
    db.exec("DELETE FROM rides WHERE coaster_id IN (88, 89); DELETE FROM swapped_rides WHERE coaster_id IN (88, 89)");
    db.prepare("INSERT INTO rankings (user_slug, coaster_id, pos) VALUES ('cole', 87, 1)").run();
    await add([{ c: 87 }, { c: 88 }]);
    r = await add([{ c: 87, n: 2 }], "2018-07-04");
    check("a day from before the tick replaces it", r.data.swapped === 1 && has(87) === "2018-07-04,2018-07-04" && has(88) === "-", has(87) + JSON.stringify(r.data));
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "cole", d: "2018-07-04", entries: [] } });
    check("that day taken off again: the credit and its ranking are back", has(87) === "-" && rows(db, "SELECT * FROM rankings WHERE user_slug='cole'").length === 1, has(87) + JSON.stringify(r.data));
    r = await add([{ c: 87 }], today);
    check("a ride today is a second ride", r.data.swapped === 0 && has(87) === "-," + today, has(87));
    r = await call(db, "PUT", "/api/day", { token: PW, body: { user: "cole", d: today, to: "2017-07-04", entries: [{ c: 87, n: 1 }] } });
    check("...until its day is corrected to an old one", has(87) === "2017-07-04", has(87) + JSON.stringify(r.data));
    await add([{ c: 88, extra: 2 }]); r = await add([{ c: 88 }], "2016-01-01");
    check("a typed count stays", r.data.swapped === 0 && has(88) === "-,-,-,2016-01-01", has(88));
    await add([{ c: 89 }]); r = await add([{ c: 89, d: "2015-01-01", n: 1 }], null, { bulk: true });
    check("an import that says there is another ride keeps it", has(89) === "-,2015-01-01", has(89));
    r = await add([{ c: 89, d: "2015-01-02", n: 1, swap: true }], null, { bulk: true });
    check("...and one that doesn't swaps", has(89) === "2015-01-01,2015-01-02" && r.data.swapped === 1, has(89));
    await call(db, "DELETE", "/api/credit", { token: PW, body: { user: "cole", coaster_id: 89 } });
    check("removing the credit removes it for good", has(89) === "" && rows(db, "SELECT * FROM swapped_rides WHERE user_slug='cole' AND coaster_id=89").length === 0, has(89));
  }

  // A racing set or an old/new pair is one page with one address (Carter, 2026-12-31).
  {
    const db = freshDb();
    try { db.exec("ALTER TABLE coasters ADD COLUMN ver INTEGER"); } catch { /* there already */ }
    db.exec("INSERT INTO parks (name,lat,lon,region) VALUES ('Pair Park',1,1,'Ohio, US')");
    const ins = db.prepare("INSERT INTO coasters (id, name, park, type, ver) VALUES (?, ?, 'Pair Park', 'Wood', ?)");
    [[9901, "Twin (Right)", null], [9902, "Twin (Left)", null], [9903, "Rebuilt", 9903], [9904, "Rebuilt (Old)", 9903],
     [9905, "Lone (Blue)", null], [9906, "Moved (2004)", null], [9907, "Moved (2009)", null]].forEach(x => ins.run(...x));
    const real = globalThis.HTMLRewriter;
    let head = "", title = "";
    globalThis.HTMLRewriter = class {
      on(sel, h) {
        h.element({ remove() {}, setAttribute() {}, append(x) { if (sel === "head") head = x; }, setInnerContent(x) { if (sel === "title") title = x; } });
        return this;
      }
      transform(r) { return r; }
    };
    const html = { fetch: async () => new Response("<html></html>", { headers: { "content-type": "text/html" } }) };
    for (const [slug, want] of [["twin", "twin|Twin"], ["twin-right", "twin|Twin"], ["twin-left", "twin|Twin"],
      ["rebuilt", "rebuilt|Rebuilt"], ["rebuilt-old", "rebuilt|Rebuilt"], ["lone-blue", "lone-blue|Lone (Blue)"],
      ["lone", "-|"], ["moved-2004", "moved-2004|Moved (2004)"], ["moved", "-|"]]) {
      head = title = "";
      await call(db, "GET", "/park/pair-park/" + slug, { env: { ASSETS: html } });
      const got = ((/canonical" href="[^"]*\/pair-park\/([^"]*)"/.exec(head) || [])[1] || "-") + "|" + title.split(" at ")[0];
      check("page address: /" + slug, got === want, got);
    }
    globalThis.HTMLRewriter = real;
  }

  { // Log flume table (/how-credits-work)
    const db = freshDb();
    let r = await call(db, "GET", "/api/flume-calls");
    check("flume calls: 503 before the migration", r.status === 503, r.status);
    db.exec(readFileSync(join(ROOT, "migrations", "798-flume-calls.sql"), "utf8"));
    db.exec("INSERT INTO flume_calls (id,name,park,coaster_id) VALUES (1,'A','P',14),(2,'B','P',15)");
    r = await call(db, "POST", "/api/flume-calls", { body: { id: 1, decision: "yes", reason: "Hill" } });
    check("flume calls: only admins save", r.status === 401, r.status);
    r = await call(db, "POST", "/api/flume-calls", { token: PW, body: { id: 1, decision: "maybe" } });
    check("flume calls: bad answer refused", r.status === 400, r.status);
    r = await call(db, "POST", "/api/flume-calls", { token: PW, body: { id: 1, decision: "yes", reason: "Hill" } });
    check("flume calls: admin saves", r.status === 200, r.status);
    r = await call(db, "GET", "/api/flume-calls");
    check("flume calls: riders see only the included ones", r.data.rows.length === 1 && r.data.admin === false, JSON.stringify(r.data));
    r = await call(db, "GET", "/api/flume-calls", { token: PW });
    check("flume calls: admins see all", r.data.rows.length === 2, JSON.stringify(r.data));
  }

  console.log("\n" + pass + " passed, " + fail + " failed\n");
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
