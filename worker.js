import { AsyncLocalStorage } from "node:async_hooks";

// The current request's ctx, for code deep in a write that wants to send
// something after the answer (recordActivity -> pushAdmins). nodejs_compat.
const REQ = new AsyncLocalStorage();

// Coaster Hub — Worker entrypoint.
// Serves the static site (via the ASSETS binding) and a small JSON API backed
// by a D1 database (binding: DB). The API is additive and DEFENSIVE: if D1 is
// not bound yet, every /api/* route returns 503 and the static site still works
// exactly as before.
//
// Reads are public. Writes come in two kinds:
//   - a rider's own rides and rankings, authorized by their ACCOUNT (see the
//     Accounts section below, and migrations/003-accounts.sql);
//   - everything shared — the coaster and park database, merges, imports —
//     which needs ADMIN rights: an is_admin ACCOUNT, or ADMIN_PASSWORD.
// ADMIN_PASSWORD also opens the first kind, so it stays the break-glass key and
// the riders who have not claimed an account yet keep working exactly as
// before. It is no longer needed day to day, and unsetting the secret leaves
// admin accounts as the only way in.
//
// The one exception, deliberately: a claimed rider's RANKINGS have no admin
// override at all. See the PUT route for why.
//
// Bindings (see wrangler.jsonc):
//   ASSETS  - static assets (the repo files)
//   DB      - D1 database "coasterhub"
//   ADMIN_PASSWORD - secret; required for shared-database writes + /api/admin/*
//   RESEND_API_KEY - secret; without it password reset is off (and says so)
//   MAIL_FROM      - optional; "Coaster Hub <hello@coasterhub.org>" by default,
//                    and must be on a domain verified with Resend

// no-store on every JSON answer by default.
//
// These responses carried NO cache-control at all, which does not mean "do not
// cache" — with no max-age and no validator a browser falls back to HEURISTIC
// freshness and may serve a cached copy for a while without asking. That is how
// a profile came back wearing its owner's previous picture right after they
// replaced it: /api/auth/me was answered from the browser cache with the old
// avatar key in it, and the page dutifully drew the old file, which is still in
// that browser's cache too because avatars are immutable. It corrected itself
// on the next real request, which is exactly the "funky at first, fine when I
// click it" shape.
//
// Everything behind /api/ is either live data or who you are, so none of it may
// be served stale. The two big slow-moving lists opt back IN to a short cache
// explicitly (see /api/coasters and /api/parks) — an explicit small max-age is
// both faster and safer than leaving a browser to guess.
const JSON_HEADERS = { "content-type": "application/json; charset=utf-8",
                       "cache-control": "no-store" };
// The coaster and park lists: ~900 rows between them, fetched by nearly every
// page, and they change when somebody adds a coaster rather than continuously.
const LIST_CACHE = { "cache-control": "public, max-age=300" };

// ---- ...and the header alone was not enough ---------------------------------
// A `cache-control` on a response the WORKER MAKES is a promise to the browser
// and nothing more. Cloudflare does not store a Worker's own response unless
// the Worker puts it there, so `public, max-age=300` above saved a RETURNING
// visitor a fetch and saved the database nothing at all: the next visitor, and
// every crawler, still paid for a full read of the coaster table.
//
// That read is 1,239 rows — 1,129 coasters plus their aliases — on every single
// page view, and on 2026-09-20 it carried the D1 free tier's 5,000,000 rows a
// day to 95% against a database holding 5,694 rides. Cloudflare's own count,
// from the alert mail, not an estimate. Every page fetches this list when it
// renders, so a crawler that executes JavaScript pays it per page, and there
// are 1,129 coaster pages and 249 park pages to walk.
//
// So the three slow-moving lists go in the edge cache explicitly. Two rules
// keep that honest:
//
//   * A request carrying ANY cookie is served fresh and never stored. That is
//     every signed-in reader and every admin, which is what /edit needs: it
//     acts on what the list says, and a five-minute-old list is how a console
//     script once tried to rename a park that had already been renamed. The
//     traffic the cache is for is the anonymous kind, and none of these three
//     answers has ever depended on who was asking.
//   * The key is the origin and the PATH, never the query string, so
//     /api/coasters?utm=whatever cannot fill the cache with copies of one
//     answer — or push the real entry out of it.
//
// The TTL is the max-age these responses already declared, so nothing is
// staler for anybody than it was before. A write purges the entries, but the
// Cache API deletes in ONE colo — the one that served the write — so the person
// editing sees their own change at once and everybody else waits out the 300s.
// That is the trade, written down here so the next person reads it as a choice
// rather than a bug. `caches` is also absent in the node:sqlite test harness
// and inert on a workers.dev hostname, so every call is guarded: a cache that
// is not there must cost correctness nothing.
const EDGE_CACHED = { "/api/coasters": 1, "/api/coasters-packed": 1, "/api/parks": 1, "/api/clones": 1,
                      "/api/summary": 1, "/api/rides-all": 1, "/api/rides-packed": 1, "/api/rankings-all": 1, "/api/park-days": 1 };
// The two summaries change on every ride logged, so they keep a minute, not
// five. A write purges them with the rest (edgeDrop).
const SUMMARY_CACHE = { "cache-control": "public, max-age=60" };

// Every table keyed by a coaster id besides rides and aliases. A merge repoints
// them to the survivor and a delete sweeps them, because a row left pointing at
// an id with no coaster behind it is the "#137" bug (see the merge route).
// Several belong to migrations a database may not have run yet, so each one is
// touched in its own try.
// The YouTube channels whose POVs the coaster page shows, as YouTube names them
// (Carter, 2026-12-02: one channel, so they are consistent).
const POV_CHANNELS = ["CoasterForce", "MasaneMiyaPA"];   // MasaneMiyaPA only where CoasterForce has none (yt-pov-pull.py picks)
// Hand-picked for a coaster neither channel has a proper POV of, by coaster id;
// one from the channels, if it ever comes, wins (Carter, 2026-12-23).
const POV_PICKS = {
  241: { video: "wwA6sT_XH0c", title: "2019 HangTime Dive Roller Coaster Front and Back Seat On Ride HD POV Knott's Berry Farm",
         channel: "Theme Park POV", channel_url: "https://www.youtube.com/@ThemeParkPOV" },
};

const KEYED_BY_COASTER = [
  ["rankings", "coaster_id"],
  ["swapped_rides", "coaster_id"],
  ["clone_members", "coaster"],
  ["rider_category_members", "coaster"],
  ["category_skipped", "coaster"],
  ["model_skipped", "coaster"],
  // Its `ride` column holds coaster ids too; tidySameRide() below repairs a
  // set whose home was the one merged or deleted.
  ["same_ride", "coaster"],
  ["double_credits", "coaster_id"],
];

// Relocated-ride sets (023-same-ride.sql) after a merge or delete: a set whose
// home is gone takes its lowest remaining id as the new home, and a set left
// with one coaster is not a set. `from`/`to` repoint the home first when a
// merge moved it. The table is tens of rows, so it is read whole and fixed in
// JS rather than in clever SQL. Silent before the migration.
async function tidySameRide(env, from, to) {
  try {
    if (from && to) {
      await env.DB.prepare("UPDATE same_ride SET ride = ? WHERE ride = ?").bind(to, from).run();
    }
    const { results } = await env.DB.prepare("SELECT coaster, ride FROM same_ride").all();
    const sets = new Map();
    for (const r of results) {
      if (!sets.has(r.ride)) sets.set(r.ride, []);
      sets.get(r.ride).push(r.coaster);
    }
    const out = [];
    for (const [ride, ids] of sets) {
      if (ids.length < 2) {
        out.push(env.DB.prepare("DELETE FROM same_ride WHERE ride = ?").bind(ride));
      } else if (!ids.includes(ride)) {
        out.push(env.DB.prepare("UPDATE same_ride SET ride = ? WHERE ride = ?")
          .bind(Math.min(...ids), ride));
      }
    }
    if (out.length) await env.DB.batch(out);
  } catch (e) { /* no same_ride table yet */ }
}
function edgeKey(url, path) {
  const u = new URL(url);
  return new Request(u.origin + (path || u.pathname), { method: "GET" });
}
// Signed-in readers use the edge cache too since 2026-09-25: these lists are
// the same for everybody, and skipping the cache for any cookie meant every
// signed-in page view read ~1,240 rows from D1. What stays fresh is any request
// that ASKS to be: fetch(..., {cache:"no-store"}) sends Cache-Control: no-cache,
// which is what /edit sends on every read and what app.js sends for ten
// minutes after a write (noteWrite). So an editor still sees their own change.
// The three per-rider summaries are the exception for signed-in readers
// (2026-09-29): home kept showing "285 ranked" after twenty more were saved,
// because the purge on a write only reaches one colo and the browser held its
// own minute-long copy on top. The people who look at those numbers right after
// changing them are signed in, and they are few, so they read them live; the
// anonymous traffic the cache exists for still gets the cached copy.
const PER_RIDER = { "/api/summary": 1, "/api/rides-all": 1, "/api/rides-packed": 1, "/api/rankings-all": 1 };
// Since 2026-12-28 they share the minute-old copy too: read live by every signed-in page,
// these four are most of what tips the database into "D1 DB is overloaded. Too many
// resources consumed within a 10 second window", which was an error to whoever came next.
// The 285 cannot come back: for ten minutes after a change that rider asks no-cache, which
// still reads live, and a signed-in answer is no-store (forReader), so no browser keeps it.
function forReader(request, res) {
  if (!PER_RIDER[new URL(request.url).pathname] || !request.headers.get("cookie")) return res;
  const h = new Headers(res.headers); h.set("cache-control", "no-store");
  return new Response(res.body, { status: res.status, headers: h });
}
// A question that failed because the database is busy, not because a table is missing:
// passed on, never answered with a guess. (/api/summary once came back a third short.)
function busy(e) {
  if (!/no such (table|column)|has no column/i.test(String(e && e.message || e))) throw e;
}
function edgeUsable(request) {
  if (typeof caches === "undefined" || !caches.default) return false;
  const cc = (request.headers.get("cache-control") || "") + " " + (request.headers.get("pragma") || "");
  // max-age=0 is what fetch(..., {cache:"no-cache"}) sends: "check it is still right".
  return !/no-cache|no-store|max-age=0/i.test(cc);
}
// The two big lists carry a fingerprint (2026-12-28, speed), so a browser that already
// has today's list is told "same as yours" in a few bytes instead of sent 270 KB again.
// A weak one (W/): Cloudflare zips the answer on the way out.
function tagged(data, extra) {
  const s = JSON.stringify(data);
  let a = 0x811c9dc5, b = 5381;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; }
  return new Response(s, { status: 200, headers: { ...JSON_HEADERS, ...extra,
    etag: 'W/"' + s.length.toString(36) + "-" + (a >>> 0).toString(36) + "-" + (b >>> 0).toString(36) + '"' } });
}
function notModified(request, res) {
  const tag = res.headers.get("etag"), have = request.headers.get("if-none-match");
  if (!tag || !have || !have.split(",").some((t) => t.trim().replace(/^W\//, "") === tag.replace(/^W\//, ""))) return res;
  return new Response(null, { status: 304, headers: { etag: tag, "cache-control": res.headers.get("cache-control") || "no-store" } });
}
async function edgeGet(request) {
  if (!edgeUsable(request)) return null;
  try { return (await caches.default.match(edgeKey(request.url))) || null; }
  catch (e) { return null; }
}
// Stored even when the asker wanted a live answer: that one is the freshest there is. And a
// second copy for a day (?last), read only when the database is too busy to answer.
function edgePut(ctx, request, response) {
  if (typeof caches !== "undefined" && caches.default) {
    try {
      ctx.waitUntil(caches.default.put(edgeKey(request.url), response.clone()));
      const h = new Headers(response.headers); h.set("cache-control", "public, max-age=86400");
      ctx.waitUntil(caches.default.put(lastKey(request.url), new Response(response.clone().body, { status: 200, headers: h })));
    } catch (e) { /* not cacheable here; the answer is still correct */ }
  }
  return forReader(request, response);
}
function lastKey(url) { return new Request(edgeKey(url).url + "?last", { method: "GET" }); }
async function edgeLast(request) {
  if (typeof caches === "undefined" || !caches.default) return null;
  try {
    const hit = await caches.default.match(lastKey(request.url));
    if (!hit) return null;
    const h = new Headers(hit.headers); h.set("cache-control", "no-store"); h.delete("etag");
    return new Response(hit.body, { status: 200, headers: h });
  } catch (e) { return null; }
}
// Every list, not only the one the write touched: a merge moves a coaster and a
// park in the same breath, and working out which entries a given write could
// have invalidated is a rule that would rot. Three deletes cost nothing.
function edgeDrop(ctx, request) {
  if (typeof caches === "undefined" || !caches.default) return;
  for (const path of Object.keys(EDGE_CACHED)) {
    try { ctx.waitUntil(caches.default.delete(edgeKey(request.url, path))); }
    catch (e) {}
  }
}

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...extra } });
}
function err(status, message) { return json({ error: message }, status); }

// After a successful D1 write, nudge GitHub to re-sync the static JSON snapshot
// (coasters.json / parks.json / <rider>.json) so the pages that read those files
// directly stay in step with the live data. Fire-and-forget via ctx.waitUntil so
// it never slows down or blocks the edit. No-op until a GITHUB_TOKEN secret (a
// fine-grained PAT with Contents: write on this repo) is configured; the Actions
// side debounces a burst of edits into a single commit.
// Also drops the edge-cached lists, so the person who just made the change is
// not shown their own stale copy of it — see the note on edgeDrop.
function afterWrite(ctx, env, request, response) {
  ctx.waitUntil(dispatchSync(env));
  edgeDrop(ctx, request);
  return response;
}
async function dispatchSync(env) {
  if (!env.GITHUB_TOKEN) return;
  try {
    await fetch("https://api.github.com/repos/crblanchard/coasterhub/dispatches", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.GITHUB_TOKEN,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "coasterhub-worker",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ event_type: "edit" }),
    });
  } catch (e) { /* best-effort; never let a sync hiccup break an edit */ }
}

// Constant-time-ish equality for the admin token.
function tokenOk(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const hdr = request.headers.get("x-admin-token") || "";
  const cookie = (request.headers.get("cookie") || "").match(/(?:^|;\s*)ch_admin=([^;]+)/);
  const supplied = hdr || (cookie ? decodeURIComponent(cookie[1]) : "");
  if (supplied.length !== env.ADMIN_PASSWORD.length) return false;
  let diff = 0;
  for (let i = 0; i < supplied.length; i++) diff |= supplied.charCodeAt(i) ^ env.ADMIN_PASSWORD.charCodeAt(i);
  return diff === 0;
}

// ---- Accounts -------------------------------------------------------------
// ADMIN_PASSWORD above is still the break-glass key and still opens everything.
// What accounts add is *identity*: a session says which rider you are, so the
// ride and ranking routes can refuse a write into someone else's count. See
// migrations/003-accounts.sql for the tables.
//
// Hashing is PBKDF2-HMAC-SHA256 via WebCrypto — the only KDF the Workers runtime
// offers without shipping wasm. The iteration count is stored *in* the hash, so
// changing it later re-hashes people on their next sign-in instead of locking
// them out.
//
// 100000 is the CEILING, not a preference: the Workers runtime rejects anything
// above it outright ("iteration counts above 100000 are not supported"), which
// is below OWASP's current advice for this algorithm. Node's WebCrypto has no
// such limit, so a local test will happily accept a number production refuses —
// this shipped at 210000 and failed on the first real sign-up. The test suite
// now asserts the ceiling. If stronger hashing is wanted, it needs a different
// KDF (scrypt/argon2 via wasm), not a bigger number here.
const PBKDF2_MAX_ITERS = 100000;
const PBKDF2_ITERS = PBKDF2_MAX_ITERS;
const SESSION_DAYS = 90;
const COOKIE = "ch_sess";

const enc = new TextEncoder();
function b64(bytes) { let s = ""; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); }
function unb64(s) { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); }
function hex(bytes) { return [...bytes].map(b => b.toString(16).padStart(2, "0")).join(""); }

// Same shape as tokenOk's compare: length first, then every byte, so a wrong
// password takes the same time whether it differs in the first character or the
// last.
function sameString(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hashPassword(pw, saltIn, itersIn) {
  const salt = saltIn || crypto.getRandomValues(new Uint8Array(16));
  const iters = itersIn || PBKDF2_ITERS;
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: iters }, key, 256);
  return "pbkdf2$sha256$" + iters + "$" + b64(salt) + "$" + b64(new Uint8Array(bits));
}
async function verifyPassword(pw, stored) {
  const p = String(stored || "").split("$");
  if (p.length !== 5 || p[0] !== "pbkdf2" || p[1] !== "sha256") return false;
  const iters = Number(p[2]);
  // Bound the stored count: a corrupted row saying 10 iterations must not
  // silently downgrade the check, and one above the runtime ceiling would throw
  // rather than return — a 500 on the login route instead of a clean "no".
  if (!Number.isInteger(iters) || iters < 10000 || iters > PBKDF2_MAX_ITERS) return false;
  let salt;
  try { salt = unb64(p[3]); } catch (e) { return false; }
  try {
    return sameString(await hashPassword(pw, salt, iters), stored);
  } catch (e) { return false; }
}

// A real hash of a throwaway string, so signing in with an unknown email can do
// the same PBKDF2 work as a known one. Without it, "no such account" returns in
// microseconds and "wrong password" in ~100ms, which is a readable answer to
// "does this person have an account here?".
const DUMMY_HASH = "pbkdf2$sha256$100000$H9X3LabUcAffgcYCyj1o0g==$7sAIfFxqCdYJxURiUnrHT7zP+kFgAnGW0eMX7uxJpAo=";

// Has migrations/003-accounts.sql been applied?
//
// This matters because a push to main deploys the Worker immediately while the
// migration is run by hand: for the window between the two, `accounts` does not
// exist. Every account-aware path asks this first and degrades to exactly the
// old behaviour — the shared password — rather than throwing "no such table"
// into a rankings save. Same defensiveness as the unbound-D1 case above.
// Deliberately NOT cached per isolate. A cached "yes" would outlive the thing it
// describes — a rolled-back database, a test that drops the table — and the
// saving is one trivial query on paths that are already doing a write or a
// password hash. The public read paths never call this at all.
async function haveResets(env) {
  try {
    await env.DB.prepare("SELECT 1 FROM resets LIMIT 1").first();
    return true;
  } catch (e) { return false; }
}
//
// Only a missing table is a "no". A busy database used to be one too, so for a
// moment a signed-in rider was signed out and Carter, an admin, was told
// "admins only" (2026-12-24). Now it is asked once more, then it is a 500,
// which the pages already read as "busy": retried, never as signed out.
// "Is this table there?" is asked by nearly every request, and each ask was a trip to
// the database before the real one (2026-12-28, speed). A yes is remembered while this
// copy of the Worker runs; a no is asked again, so a migration is noticed.
const TABLES = new WeakMap();
function tableSeen(env, name, yes) {
  let s = TABLES.get(env.DB);
  if (!s) TABLES.set(env.DB, s = new Set());
  if (yes) s.add(name);
  return s.has(name);
}
async function haveAccounts(env) {
  if (tableSeen(env, "accounts")) return true;
  for (let t = 0; ; t++) {
    try {
      await env.DB.prepare("SELECT 1 FROM accounts LIMIT 1").first();
      return tableSeen(env, "accounts", true);
    } catch (e) {
      if (/no such table/i.test(String(e && e.message || e))) return false;
      if (t) throw e;
      await new Promise(r => setTimeout(r, 150));
    }
  }
}

function randomToken() { return hex(crypto.getRandomValues(new Uint8Array(32))); }
async function sha256hex(s) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s))));
}

// The cookie holds the raw token; the table holds its SHA-256. A dump of
// `sessions` therefore cannot be replayed as a login — the same reason the
// password column holds a hash.
async function startSession(env, accountId) {
  const raw = randomToken();
  const now = new Date();
  await env.DB.prepare("INSERT INTO sessions (token,account,created,expires) VALUES (?,?,?,?)")
    .bind(await sha256hex(raw), accountId, now.toISOString(),
          new Date(now.getTime() + SESSION_DAYS * 86400000).toISOString()).run();
  return raw;
}
// Every session of an account ends, and every one that was switched into another account from it
// (migrations/807-account-links.sql), or a stolen login could come back that way.
async function endSessions(env, accountId) {
  await env.DB.prepare("DELETE FROM sessions WHERE account = ?").bind(accountId).run();
  try { await env.DB.prepare("DELETE FROM sessions WHERE via = ?").bind(accountId).run(); } catch (e) { busy(e); }
}
// The accounts this session may switch into (Carter, 2027-01-01: a parent and her kids' counts):
// those in the same group. An admin account only for a session that began as it, so the
// password of one linked to it is never a way in to the admin.
async function linkedAccounts(request, env, acct) {
  if (!acct || !acct.id) return [];
  try {
    const { results } = await env.DB.prepare(
      "SELECT a.id AS id, a.slug AS slug, u.name AS name, u.avatar AS avatar FROM account_links me " +
      "JOIN account_links l ON l.grp = me.grp AND l.account <> me.account JOIN accounts a ON a.id = l.account JOIN users u ON u.slug = a.slug " +
      "WHERE me.account = ?1 AND (a.is_admin = 0 OR a.id = (SELECT via FROM sessions WHERE token = ?2)) ORDER BY a.id")
      .bind(acct.id, await sha256hex(cookieToken(request))).all();
    return results;
  } catch (e) { busy(e); return []; }
}
// Secure is unconditional: the Worker 301s http to https before any route runs,
// so there is no plaintext context left for the cookie to be useful in.
function setCookie(raw) {
  return COOKIE + "=" + raw + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" +
    (SESSION_DAYS * 86400);
}
function clearCookie() {
  return COOKIE + "=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
}
function cookieToken(request) {
  const m = (request.headers.get("cookie") || "").match(/(?:^|;\s*)ch_sess=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : "";
}

// Who is signed in, or null. Resolved once per request in fetch() and passed
// around: every call costs a SHA-256 and a join, and the write routes would
// otherwise each redo it.
// ---- scratch-copy mode ----------------------------------------------------
//
// DEV_AS turns the whole site into one signed-in rider with no login at all:
// set it to a slug and every request is that person, as an admin. It exists so
// a throwaway copy of the site can be poked at without inventing accounts.
//
// It is a COMPLETE bypass of authentication. Production must never set it, and
// nothing here tries to guess whether it is production — the variable's absence
// IS the guard, which is why it lives in wrangler.staging.jsonc and in no other
// config. The skin it forces onto every page (plain black or plain white
// header, DEV beside the wordmark) is not decoration: it is how you know which
// copy you are looking at before you type something into it.
function devAs(env) { return String(env && env.DEV_AS || "").trim().toLowerCase(); }

async function devAccount(env) {
  const slug = devAs(env);
  if (!slug) return null;
  const u = await env.DB.prepare("SELECT slug, name FROM users WHERE slug = ?").bind(slug).first();
  let bio = null, avatar = null;
  try {
    const p = await env.DB.prepare("SELECT bio, avatar FROM users WHERE slug = ?").bind(slug).first();
    if (p) { bio = p.bio || null; avatar = p.avatar || null; }
  } catch (e) { /* migration 008 not applied */ }
  return { id: 0, email: slug + "@dev.local", slug: slug, name: (u && u.name) || slug,
           admin: true, bio: bio, avatar: avatar, dev: true };
}

// Stapled into every HTML page this copy serves. Exported so tools/dev-server
// can staple the same thing on — local and the hosted copy have to look alike
// or the skin stops meaning "not production" and starts meaning "not my laptop".
export const DEV_SKIN =
  '<style id="devskin">' +
  // Plain black in the dark and plain white in the light, blur off, so a
  // screenshot is never ambiguous about which site it came from.
  //
  // ONE light selector, not a prefers-color-scheme fallback as well: this site
  // is dark until you press the toggle and ignores the OS entirely (see
  // readTheme in app.js). Honouring the OS here would put a white header on a
  // dark page for anybody whose laptop is in light mode.
  'header.nav{background:#000 !important;border-bottom:1px solid rgba(255,255,255,.22) !important;' +
  'backdrop-filter:none !important;-webkit-backdrop-filter:none !important}' +
  ':root[data-theme="light"] header.nav{background:#fff !important;' +
  'border-bottom:1px solid rgba(0,0,0,.18) !important}' +
  // The word, inside the header so it cannot collide with the mobile tab bar.
  '.brand-text::after{content:" DEV";color:#ff5a5f;font-weight:800;font-size:.6em;' +
  'letter-spacing:.16em;vertical-align:.35em;margin-left:6px}' +
  '</style>';

// Only text/html, and only the <head> — an asset that is not a page is passed
// straight back, and a page with no </head> is left exactly as it was.
// The page each pretty URL is served by — the 200 (rewrite) rules of
// _redirects, as code. Only consulted when the asset lookup 404s.
function prettyPage(path) {
  const p = path.replace(/\/+$/, "") || "/";
  let m;
  if (/^\/park\/[^/]+\/[^/]+$/.test(p)) return "/coaster";
  if (/^\/park\/[^/]+$/.test(p)) return "/park";
  if (p === "/manufacturers" || /^\/manufacturer\/[^/]+(\/[^/]+)?$/.test(p)) return "/manufacturer";
  if (/^\/category\/[^/]+$/.test(p)) return "/manufacturer";
  if (p === "/locations" || /^\/location\/[^/]+$/.test(p)) return "/location";
  if (p === "/qc/models") return "/qc-models";
  if ((m = p.match(/^\/user\/[^/]+\/(credits|rankings|map|add)$/))) return "/" + m[1];
  if (/^\/user\/[^/]+$/.test(p)) return "/profile";
  return null;
}

// ---- Coaster and park pages, filled in on the server (Carter, 2026-12-10:
// structured data for search, "Reddit definitely"). Both pages draw themselves
// from script, so a crawler or a link preview (Reddit, iMessage, Discord) saw
// "Coaster Hub — Coaster" and the generic card. For /park/<park> and
// /park/<park>/<coaster> the Worker now writes the real title, description,
// photo and canonical address into the head, plus schema.org JSON-LD
// (TouristAttraction / AmusementPark and a BreadcrumbList). Exact slugs only:
// an old or renamed address keeps the generic head and the page's own script
// still heals it. Any failure serves the page untouched.
// app.js's slugify, which park and coaster URLs use (rider slugs, slugify()
// further down, keep apostrophes as dashes and must not change).
function pageSlug(s) {
  return String(s == null ? "" : s).toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
let PARK_ROWS = null, PARK_ROWS_AT = 0;
async function parkRows(env) {
  if (PARK_ROWS && Date.now() - PARK_ROWS_AT < 600000) return PARK_ROWS;
  PARK_ROWS = (await env.DB.prepare("SELECT * FROM parks").all()).results || [];
  PARK_ROWS_AT = Date.now();
  return PARK_ROWS;
}
const SITE = "https://coasterhub.org";
function regionParts(region) {
  const m = String(region || "").match(/^(.+),\s*US$/);
  return m ? { addressRegion: m[1], addressCountry: "US" } : (region ? { addressCountry: region } : null);
}
function yearOf(d) { const m = String(d || "").match(/^(\d{4})/); return m ? m[1] : null; }
// A rider's profile, /user/<slug> (Carter, 2026-12-10: "here's my count"
// links should read well in a group chat): their name, credits, parks,
// countries and #1 ride, their picture as the card's image.
async function riderPreview(path, env) {
  const m = path.replace(/\/+$/, "").match(/^\/user\/([^/]+)$/);
  if (!m || !env.DB) return null;
  let slug;
  try { slug = decodeURIComponent(m[1]).toLowerCase(); } catch (e) { return null; }
  const u = await env.DB.prepare("SELECT slug, name, avatar FROM users WHERE slug = ?").bind(slug).first().catch(() => null)
    || await env.DB.prepare("SELECT slug, name, NULL AS avatar FROM users WHERE slug = ?").bind(slug).first();
  if (!u) return null;
  const n = await env.DB.prepare(
    // A relocated ride is one credit, as app.js rideKey counts it.
    "SELECT COUNT(DISTINCT COALESCE((SELECT s.ride FROM same_ride s WHERE s.coaster = r.coaster_id), r.coaster_id)) AS credits, COUNT(DISTINCT c.park) AS parks, " +
    "COUNT(DISTINCT CASE WHEN p.travel > 0 THEN NULL WHEN p.region LIKE '%, US' THEN 'US' ELSE p.region END) AS countries " +
    "FROM rides r JOIN coasters c ON c.id = r.coaster_id LEFT JOIN parks p ON p.name = c.park WHERE r.user_slug = ?").bind(u.slug).first();
  if (n) n.credits -= (await oneRows(env, u.slug)).length;
  let top = null;
  try {
    top = await env.DB.prepare("SELECT c.name, c.park FROM rankings k JOIN coasters c ON c.id = k.coaster_id WHERE k.user_slug = ? ORDER BY k.pos LIMIT 1").bind(u.slug).first();
  } catch (e) { top = null; }
  const name = u.name || u.slug;
  const credits = (n && n.credits) || 0, parks = (n && n.parks) || 0, countries = (n && n.countries) || 0;
  const url = SITE + "/user/" + encodeURIComponent(u.slug);
  const title = credits ? name + ": " + credits.toLocaleString("en-US") + " coaster credit" + (credits === 1 ? "" : "s") : name + " on Coaster Hub";
  const desc = [credits ? credits.toLocaleString("en-US") + " credit" + (credits === 1 ? "" : "s") + " at " + parks.toLocaleString("en-US") + " park" + (parks === 1 ? "" : "s")
      + (countries > 1 ? " in " + countries + " countries" : "") + "." : name + "’s coaster count.",
    top ? "#1: " + top.name + " (" + top.park + ")." : null,
    "Rankings, maps and every ride on Coaster Hub."].filter(Boolean).join(" ");
  const image = u.avatar ? SITE + "/avatars/" + u.avatar : null;
  return {
    title, desc, image, small: true, canon: url,
    ld: [Object.assign({ "@context": "https://schema.org", "@type": "ProfilePage", url, name: title, description: desc,
                         mainEntity: Object.assign({ "@type": "Person", name, url }, image ? { image } : {}) })],
  };
}
async function pagePreview(path, env) {
  if (path.startsWith("/user/")) return riderPreview(path, env);
  const m = path.replace(/\/+$/, "").match(/^\/park\/([^/]+)(?:\/([^/]+))?$/);
  if (!m || !env.DB) return null;
  let ps, cs;
  try { ps = decodeURIComponent(m[1]).toLowerCase(); cs = m[2] ? decodeURIComponent(m[2]).toLowerCase() : null; } catch (e) { return null; }
  const park = (await parkRows(env)).find(p => pageSlug(p.name) === ps);
  if (!park) return null;
  const parkUrl = SITE + "/park/" + pageSlug(park.name);
  const us = /,\s*US$/.test(park.region || "");
  const ship = +park.travel === 2;   // a cruise ship (636)
  const where = ship ? "a cruise ship" : park.travel ? "a travelling showman" + (park.region ? " in " + park.region : "") : (park.region || "");
  const geo = park.lat != null && park.lon != null ? { "@type": "GeoCoordinates", latitude: park.lat, longitude: park.lon } : undefined;
  const addr = regionParts(park.region);
  if (addr && park.city) addr.addressLocality = park.city;
  const crumbs = [{ "@type": "ListItem", position: 1, name: "Coaster Hub", item: SITE + "/" },
                  { "@type": "ListItem", position: 2, name: park.name, item: parkUrl }];
  if (!cs) {
    const n = await env.DB.prepare("SELECT COUNT(*) AS n, SUM(closed IS NULL AND COALESCE(yr, 0) <= CAST(strftime('%Y','now') AS INTEGER)) AS open FROM coasters WHERE park = ?").bind(park.name).first();
    let image = null;
    try {
      const pick = await env.DB.prepare("SELECT url FROM park_photo_pick WHERE park = ?").bind(park.name).first().catch(() => null);
      if (!(pick && pick.url === "none")) {
        const g = await env.DB.prepare("SELECT url, thumb FROM open_park_gallery WHERE nonfree = 0 AND park = ?1 ORDER BY (url = ?2) DESC, score DESC, width DESC LIMIT 1").bind(park.name, (pick && pick.url) || "").first();
        image = g && (g.thumb || g.url) || null;
      }
    } catch (e) { image = null; }
    const count = n && n.n ? n.n + " roller coaster" + (n.n === 1 ? "" : "s") + (n.open && n.open !== n.n ? " (" + n.open + " operating)" : "") : "Roller coasters";
    const desc = count + " at " + park.name + (where ? ", " + where : "") + ": stats, photos and who has ridden them on Coaster Hub.";
    return {
      title: park.name, desc, image, canon: parkUrl,
      ld: [Object.assign({ "@context": "https://schema.org", "@type": "AmusementPark", name: park.name, url: parkUrl, description: desc },
                         geo ? { geo } : {}, addr ? { address: Object.assign({ "@type": "PostalAddress" }, addr) } : {}, image ? { image } : {}),
           { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs }],
    };
  }
  const rows = (await env.DB.prepare("SELECT * FROM coasters WHERE park = ?").bind(park.name).all()).results || [];
  // Racing sides and old/new versions share one page (Carter, 2026-12-31): one name, one address.
  // Kept in step with app.js racingFamilies and coaster.html tabsOf.
  const baseOf = r => {
    const x = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(r.name || ""), side = x ? x[2].trim() : "";
    return !x || /^unknown$/i.test(x[1]) || /^\d+$/.test(side) || side.includes(",") || /^(old|new)\b/i.test(side) || /\b(1[89]|20)\d\d\b/.test(side) ? "" : x[1];
  };
  const paired = r => baseOf(r) && rows.filter(o => baseOf(o).toLowerCase() === baseOf(r).toLowerCase()).length > 1;
  let c = rows.find(r => pageSlug(r.name) === cs);
  if (!c) {
    const set = rows.filter(r => paired(r) && pageSlug(baseOf(r)) === cs);
    c = set.find(r => /\(left\)\s*$/i.test(r.name)) || set[0];
  }
  if (!c) return null;
  const now = c.ver ? rows.find(r => r.id === c.ver) : null;
  const name = now ? now.name : paired(c) ? baseOf(c) : c.name, url = parkUrl + "/" + pageSlug(name);
  let image = null;
  try { const ph = await coasterPhotos(env, c.id, false, false); image = ph[0] && (ph[0].thumb || ph[0].url) || null; } catch (e) { image = null; }
  const len = ft => us ? Math.round(ft).toLocaleString("en-US") + " ft" : Math.round(ft * 0.3048).toLocaleString("en-US") + " m";
  const spd = mph => us ? Math.round(mph) + " mph" : Math.round(mph * 1.609344) + " km/h";
  const opened = yearOf(c.opened) || (c.yr ? String(c.yr) : null);
  const nowYear = new Date().getUTCFullYear();
  const status = c.closed ? "Closed" + (yearOf(c.closed) ? " " + yearOf(c.closed) : "") + "."
    : opened && Number(opened) > nowYear ? "Opening " + opened + "." : null;
  const kind = [c.type, "roller coaster"].filter(Boolean).join(" ").replace(/^./, x => x.toUpperCase());
  // "By Intamin (Intamin Giga)": the model strings mostly carry the maker already.
  const maker = /^in-house$/i.test(c.manu || "") ? "the park itself" : c.manu ? c.manu + (c.model && c.model !== c.manu && !/^(wood|steel|kiddie)$/i.test(c.model) ? " (" + c.model + ")" : "") : null;
  const at = ship ? " on " + park.name + ", " + where : park.travel ? " run by " + park.name + (where ? ", " + where : "") : " at " + park.name + (where ? ", " + where : "");
  const stats = [c.h ? len(c.h) + " tall" : null, c.s ? spd(c.s) : null, c.l ? len(c.l) + " long" : null,
                 c.inv ? c.inv + " inversion" + (c.inv === 1 ? "" : "s") : null].filter(Boolean).join(", ");
  const desc = [kind + at + (opened && !(Number(opened) > nowYear) ? ", opened " + opened : "") + ".",
                maker ? "By " + maker + "." : null, stats ? stats.replace(/^./, x => x.toUpperCase()) + "." : null, status,
                "Rankings and riders on Coaster Hub."].filter(Boolean).join(" ");
  crumbs.push({ "@type": "ListItem", position: 3, name, item: url });
  return {
    title: name + " at " + park.name, desc, image, canon: url,
    ld: [Object.assign({ "@context": "https://schema.org", "@type": "TouristAttraction", name, url, description: desc,
                         containedInPlace: Object.assign({ "@type": "AmusementPark", name: park.name, url: parkUrl }, addr ? { address: Object.assign({ "@type": "PostalAddress" }, addr) } : {}) },
                       geo ? { geo } : {}, image ? { image } : {}),
         { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs }],
  };
}
async function withPreview(res, path, env) {
  if (typeof HTMLRewriter === "undefined" || !res.ok || !(res.headers.get("content-type") || "").includes("text/html")) return res;
  let p = null;
  try { p = await pagePreview(path, env); } catch (e) { p = null; }
  if (!p) return res;
  const ldTag = p.ld.map(o => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, "\\u003c") + "</script>").join("");
  const extra = '<link rel="canonical" href="' + escAttr(p.canon) + '">' +
    '<meta property="og:description" content="' + escAttr(p.desc) + '">' +
    '<meta property="og:url" content="' + escAttr(p.canon) + '">' +
    '<meta property="og:type" content="website"><meta property="og:site_name" content="Coaster Hub">' +
    '<meta name="twitter:card" content="' + (p.image && !p.small ? "summary_large_image" : "summary") + '">' + ldTag;
  // The page's own copies of these go (profile.html carries a generic
  // og:description and og:type), or a preview could read the first one.
  const drop = { element(e) { e.remove(); } };
  const out = new HTMLRewriter()
    .on('meta[property="og:description"]', drop).on('meta[property="og:url"]', drop).on('meta[property="og:type"]', drop)
    .on('meta[property="og:site_name"]', drop).on('meta[name="twitter:card"]', drop).on('link[rel="canonical"]', drop)
    .on("title", { element(e) { e.setInnerContent(p.title + " — Coaster Hub"); } })
    .on('meta[name="description"]', { element(e) { e.setAttribute("content", p.desc); } })
    .on('meta[property="og:title"]', { element(e) { e.setAttribute("content", p.title); } })
    .on('meta[property="og:image"]', { element(e) { if (p.image) e.setAttribute("content", p.image); } })
    .on("head", { element(e) { e.append(extra, { html: true }); } })
    .transform(res);
  return out;
}
function escAttr(s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

async function devSkin(res, env) {
  if (!devAs(env)) return res;
  const type = res.headers.get("content-type") || "";
  if (!type.includes("text/html")) return res;
  const html = await res.text();
  if (!html.includes("</head>")) return new Response(html, res);
  const out = new Response(html.replace("</head>", DEV_SKIN + "</head>"), res);
  out.headers.set("content-type", type);
  return out;
}

async function currentAccount(request, env) {
  const raw = cookieToken(request);
  if (!raw) return null;
  if (!await haveAccounts(env)) return null;
  const row = await env.DB.prepare(
    "SELECT a.id AS id, a.email AS email, a.slug AS slug, a.is_admin AS adm, a.seen AS seen, " +
    "u.name AS name, s.expires AS expires FROM sessions s " +
    "JOIN accounts a ON a.id = s.account LEFT JOIN users u ON u.slug = a.slug " +
    "WHERE s.token = ?"
  ).bind(await sha256hex(raw)).first();
  if (!row) return null;
  // Separate query for the profile columns so a database without migration 008
  // still signs people in — the session is the important part.
  let bio = null, avatar = null;
  try {
    const p = await env.DB.prepare("SELECT bio, avatar FROM users WHERE slug = ?").bind(row.slug).first();
    if (p) { bio = p.bio || null; avatar = p.avatar || null; }
  } catch (e) { /* migration 008 not applied yet */ }
  if (!(new Date(row.expires) > new Date())) {
    // Expired: drop it now rather than leaving dead rows for a cleanup job that
    // does not exist. The cookie is cleared by whatever route noticed.
    await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(await sha256hex(raw)).run();
    return null;
  }
  // accounts.seen is "last active", not just "last typed a password" (2026-11-03,
  // for /admin): a session lasts weeks, so a sign-in time alone said Patrick
  // was last on in October while he used the app daily. Bumped at most once an
  // hour, so an ordinary page view costs a read and nothing more. Never allowed
  // to break the request it rides on.
  const away = row.seen ? Date.now() - Date.parse(row.seen.replace(" ", "T") + "Z") : Infinity;
  if (away > 3600e3) {
    // Compare-and-swap on the old value: an app opening fires several requests
    // in the same instant, and every one of them read the same stale `seen`.
    // Only the request whose UPDATE actually changed the row goes on to notify
    // (2026-11-04: Carter got seven "Sean is on Coaster Hub" at once).
    let won = false;
    try {
      const r = await env.DB.prepare(row.seen
        ? "UPDATE accounts SET seen = datetime('now') WHERE id = ? AND seen = ?"
        : "UPDATE accounts SET seen = datetime('now') WHERE id = ? AND seen IS NULL")
        .bind(...(row.seen ? [row.id, row.seen] : [row.id])).run();
      won = !!(r && r.meta && r.meta.changes);
    } catch (e) { /* a read-only moment is not worth a failed page */ }
    if (!won) return { id: row.id, email: row.email, slug: row.slug, name: row.name, admin: !!row.adm, bio: bio, avatar: avatar };
    // And tell the admins someone is on (Carter, 2026-11-03: "people logged in
    // notifications too ... to me only"). Only after a real gap (COMEBACK), so
    // an afternoon of use is one notification, not one an hour.
    if (row.seen && away > COMEBACK_MS) notifyOn(env, row.slug, "came_on");   // a brand-new account already sent "joined"
  }
  return { id: row.id, email: row.email, slug: row.slug, name: row.name, admin: !!row.adm,
           bio: bio, avatar: avatar };
}

// May this request write to <slug>'s rides or rankings?
//
// Three ways in, in the order they are cheapest to check: the shared admin
// password, an account flagged admin, or the account that owns that very rider.
// Anything else is a 401 — including a signed-in rider aiming at someone else's
// count, which is precisely the hole accounts were added to close.
// Admin rights: the shared password, or an account flagged is_admin.
//
// ADMIN_PASSWORD came first and everything was gated on it. An admin ACCOUNT
// now does the same job better — it says who acted, it is revoked by changing
// one person's password, and there is nothing to text anybody. The password
// stays as break-glass and for scripts (the curl in the handoff), but it is no
// longer needed day to day: leaving the secret unset simply means accounts are
// the only way in, since tokenOk() returns false without it.
function adminOk(request, env, acct) {
  return tokenOk(request, env) || !!(acct && acct.admin);
}

function mayWriteRider(request, env, slug, acct) {
  if (tokenOk(request, env)) return true;
  if (!acct) return false;
  if (acct.admin) return true;
  return !!slug && !!acct.slug && acct.slug === String(slug).toLowerCase();
}

// ---- Sending mail ---------------------------------------------------------
// Resend, over plain HTTPS — no SDK, which matters in a Worker. Configure with
// two secrets:
//
//   RESEND_API_KEY   re_...  from resend.com
//   MAIL_FROM        optional; defaults to the address below, which must be on
//                    a domain verified with Resend or every send is rejected
//
// Without the key nothing is sent and the caller is told so, rather than the
// site pretending a reset email is on its way to somebody who will wait for it
// forever. Same defensiveness as the unbound-D1 and missing-table paths.
const MAIL_FROM_DEFAULT = "Coaster Hub <hello@coasterhub.org>";

function mailConfigured(env) { return !!env.RESEND_API_KEY; }

// The mark, as a PNG. NOT mark.svg: most mail clients will not render SVG, and
// a broken image in a password-reset email is the last thing that should look
// wrong. 180px served at 48, so it stays sharp on a retina screen.
const MAIL_LOGO = "https://coasterhub.org/apple-touch-icon.png?v=20260924b";

// Both parts, every time. Plain text is what a screen reader, a terminal client
// and a spam filter all prefer; the HTML is for everyone else. Sending only
// HTML is a small deliverability penalty for no reason.
function mailHtml(subject, body, action) {
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // Inline styles and a table: email clients have no <style> support worth
  // relying on, and the dark palette here is fixed rather than themed because
  // prefers-color-scheme in mail is a coin flip.
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
    + 'style="background:#0b1020;padding:28px 0;font-family:-apple-system,BlinkMacSystemFont,'
    + '\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif"><tr><td align="center">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
    + 'style="max-width:460px;background:#121a33;border:1px solid #23304f;border-radius:14px;'
    + 'padding:26px 28px"><tr><td>'
    + '<img src="' + MAIL_LOGO + '" width="48" height="48" alt="Coaster Hub" '
    + 'style="display:block;border:0;border-radius:10px;margin-bottom:16px">'
    + '<div style="color:#e8edf9;font-size:17px;font-weight:700;margin-bottom:10px">'
    + esc(subject) + '</div>'
    + body.split("\n\n").map((p) =>
        '<p style="color:#9fb0d0;font-size:14px;line-height:1.6;margin:0 0 12px">'
        + esc(p).replace(/\n/g, "<br>") + '</p>').join("")
    + (action
        ? '<p style="margin:18px 0 6px"><a href="' + esc(action.href) + '" '
          + 'style="display:inline-block;background:#3ad6c8;color:#0b1020;font-weight:700;'
          + 'font-size:14px;text-decoration:none;padding:11px 20px;border-radius:9px">'
          + esc(action.label) + '</a></p>'
          + '<p style="color:#6d7f9f;font-size:12px;line-height:1.6;margin:10px 0 0;'
          + 'word-break:break-all">Or paste this in: ' + esc(action.href) + '</p>'
        : "")
    + '<p style="color:#6d7f9f;font-size:12px;margin:20px 0 0">coasterhub.org</p>'
    + '</td></tr></table></td></tr></table>';
}

async function sendMail(env, { to, subject, text, action }) {
  if (!mailConfigured(env)) return { bad: "email is not configured on this deployment" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.RESEND_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: env.MAIL_FROM || MAIL_FROM_DEFAULT, to: [to], subject, text,
                           html: mailHtml(subject, text, action) }),
  });
  if (!res.ok) {
    // Resend puts the real reason in the body — an unverified domain, a bad
    // key. Carry it into the log rather than a bare status, because "550" on
    // its own has cost people hours.
    let why = "";
    try { why = JSON.stringify(await res.json()); } catch (e) { why = "HTTP " + res.status; }
    return { bad: "could not send the email: " + why };
  }
  return { ok: true };
}

const RESET_MINUTES = 60;

// A caption on a count, not a second page of prose in front of the numbers.
const BIO_MAX = 280;
// Avatars are cropped and resized in the browser before upload (see
// /account), so anything above this is a client that did not, or someone
// poking the endpoint by hand.
const AVATAR_MAX_BYTES = 512 * 1024;
const AVATAR_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

function emailOk(s) {
  return typeof s === "string" && s.length <= 200 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);
}
// Length only. A composition rule ("one number, one symbol") mostly teaches
// people to write Password1! — a floor of 8 with no ceiling below 200 is the
// current NIST advice and is what the sign-up copy promises.
function passwordProblem(s) {
  if (typeof s !== "string" || s.length < 8) return "pick a password of at least 8 characters";
  if (s.length > 200) return "that password is too long";
  return null;
}

// Columns on the coasters table, in order (id is managed separately).
const COASTER_FIELDS = ["name","park","type","manu","model","h","s","l","inv","dur","laps","yr","opened","openedPrec","closed","closedPrec"];

// ---- Row <-> API shape helpers -------------------------------------------
// Empty fields are LEFT OUT, not sent as null (2026-09-25): about a quarter of
// the 1,100-row list was `"dur":null` and friends. Every reader tests with
// `== null` or truthiness, so a missing key reads the same as a null one.
function coasterRow(r) {
  const o = { id: r.id };
  for (const f of COASTER_FIELDS) if (r[f] != null && r[f] !== "") o[f] = r[f];
  // A relocated ride's set (migrations/023-same-ride.sql): the id this coaster
  // counts as. Present on every member, the home included, and absent on the
  // other 99% — so `c.same || c.id` is a coaster's credit key everywhere.
  if (r.same != null) o.same = r.same;
  // A Möbius coaster (380-mobius-two-credits.sql): one track ridden from two
  // stations, so a rider may count it as two credits. Absent on the rest.
  // 2 is a stand-up turned floorless (701), ticked one at a time.
  if (r.mobius) o.mobius = r.mobius;
  // Old and new versions of one coaster (785): the id of the current version, on both rows.
  // ver1: most people count the two once, so Global lists them once.
  if (r.ver) { o.ver = r.ver; if (r.ver_one) o.ver1 = 1; }
  // An optional credit (590-optional-credits.sql): most people don't count it,
  // so "Check all" skips it. Absent on the rest.
  if (r.optional) o.optional = 1;
  return o;
}

// ---- "Log as two credits" (380-mobius-two-credits.sql) --------------------
// A Möbius coaster (Racer, Grand National...) is one row and one credit on
// every shared surface: Global rankings, a coaster's rider count, site totals.
// A rider who rode both halves may tick it, and then THEIR stats count it
// twice: credit totals (profile, Home, /count, leaderboards) and the numbering
// of their own ranked list (Carter, 2026-12-08). Only rows the rider has a
// ride on count, so removing the credit drops the extra one with it.
//
// Ticking one turns it on for ALL your Möbius coasters (users.mobius2 = 1,
// Carter 2026-12-08: "when you check one it defaults as on for all"); a box
// unticked after that is a per-coaster no (double_credits.two = 0), and
// unticking the last one turns the default back off (381-mobius-default.sql).
// Silent (empty) before 380; before 381, explicit ticks only.
// CROSS JOIN is an order, not a kind: the handful of Möbius coasters first, then the riders.
// Left to choose, the database read every coaster for every rider, 4.5 million rows and 0.8
// seconds, on each summary and park-days read (2026-12-28). This is 12,000 rows and 4 ms.
const DOUBLE_SQL =
  "SELECT u.slug AS s, k.id AS c FROM coasters k CROSS JOIN users u " +
  "LEFT JOIN double_credits d ON d.user_slug = u.slug AND d.coaster_id = k.id " +
  "WHERE k.mobius IN (1, 2) AND (d.two = 1 OR (d.two IS NULL AND u.mobius2 = 1 AND k.mobius = 1)) " +
  "AND EXISTS (SELECT 1 FROM rides r WHERE r.user_slug = u.slug AND r.coaster_id = k.id)";
const DOUBLE_SQL_380 =
  "SELECT d.user_slug AS s, d.coaster_id AS c FROM double_credits d JOIN coasters k ON k.id = d.coaster_id AND k.mobius = 1 " +
  "JOIN users u ON u.slug = d.user_slug " +
  "WHERE EXISTS (SELECT 1 FROM rides r WHERE r.user_slug = d.user_slug AND r.coaster_id = d.coaster_id)";
async function doubleRows(env, tail, bind) {
  for (const q of [DOUBLE_SQL, DOUBLE_SQL_380]) {
    try {
      const st = env.DB.prepare(tail(q));
      return (await (bind.length ? st.bind(...bind) : st).all()).results;
    } catch (e) { busy(e); /* the older shape, or nothing at all */ }
  }
  return null;
}
async function doublesOf(env, slug) {
  const rows = await doubleRows(env, q => q + " AND u.slug = ? ORDER BY k.id", [slug]);
  return (rows || []).map(r => r.c);
}
async function doubleCounts(env) {
  // n: extra credits; k: how many of them are on the rider's ranked list,
  // where a ticked coaster takes two places.
  const rows = await doubleRows(env, q => "SELECT x.s, COUNT(*) AS n, " +
    "SUM(EXISTS (SELECT 1 FROM rankings g WHERE g.user_slug = x.s AND g.coaster_id = x.c)) AS k " +
    "FROM (" + q + ") x GROUP BY x.s", []);
  return Object.fromEntries((rows || []).map(r => [r.s, { n: r.n, k: r.k || 0 }]));
}

// ---- Old and new versions as one credit (785-versions.sql) -----------------
// GhostRider, Hulk, Big Thunder... are two rows, one a version, sharing `ver`. A rider
// with both counts them as two credits unless they say one (Carter, 2026-12-31), which is a
// version_credits row with two = 0. Returns [{s, f, k}]: rider s's row f folds into their row
// k, the one that is ranked, else the newer. coasters.ver_one is only about Global (ver1).
const ONE_SQL =
  "SELECT x.s, CASE WHEN x.ro AND NOT x.rn THEN x.m ELSE x.o END AS f, CASE WHEN x.ro AND NOT x.rn THEN x.o ELSE x.m END AS k FROM (" +
  "SELECT u.slug AS s, c.id AS o, c.ver AS m, " +
  "EXISTS (SELECT 1 FROM rankings g WHERE g.user_slug = u.slug AND g.coaster_id = c.id) AS ro, " +
  "EXISTS (SELECT 1 FROM rankings g WHERE g.user_slug = u.slug AND g.coaster_id = c.ver) AS rn " +
  "FROM version_credits v JOIN users u ON u.slug = v.user_slug JOIN coasters c ON c.ver = v.ver " +
  "WHERE v.two = 0 AND c.ver <> c.id " +
  "AND EXISTS (SELECT 1 FROM rides r WHERE r.user_slug = u.slug AND r.coaster_id = c.id) " +
  "AND EXISTS (SELECT 1 FROM rides r WHERE r.user_slug = u.slug AND r.coaster_id = c.ver)";
async function oneRows(env, slug) {
  try {
    const st = env.DB.prepare(ONE_SQL + (slug ? " AND u.slug = ?" : "") + ") x");
    return (await (slug ? st.bind(slug) : st).all()).results || [];
  } catch (e) { busy(e); return []; }   // before 785: nothing to fold
}
const onesOf = async (env, slug) => (await oneRows(env, slug)).map(r => [r.f, r.k]);

// One credit or two, for a coaster with versions: { user, coaster_id, two }. No
// ranking is ever touched (Carter, 2026-12-31: "Keep all rankings as they are"), and no ride deleted.
async function setVersions(env, slug, cid, two) {
  const c = await env.DB.prepare("SELECT ver FROM coasters WHERE id = ?").bind(cid).first();
  if (!c) return "no such coaster";
  if (!c.ver) return "this coaster has only one version";
  const o = await env.DB.prepare("SELECT id FROM coasters WHERE ver = ?1 AND id <> ?1").bind(c.ver).first();
  if (!o) return "this coaster has only one version";
  await env.DB.prepare("INSERT OR REPLACE INTO version_credits (user_slug, ver, two) VALUES (?, ?, ?)").bind(slug, c.ver, two ? 1 : 0).run();
  if (two) {
    // Rides on one version only, dated on both sides of the rebuild: the rider has just said
    // these are two coasters, so each dated ride goes to the version running that day.
    // Undated ones, and ones with only a year, stay where they are.
    const [N, O] = await Promise.all([c.ver, o.id].map(id => env.DB.prepare("SELECT opened, closed FROM coasters WHERE id = ?").bind(id).first()));
    const cut = N.opened || "";
    if (cut.length === 10 && cut > String(O.closed || "")) {
      const mine = (await env.DB.prepare("SELECT id, coaster_id, d FROM rides WHERE user_slug = ? AND coaster_id IN (?, ?)").bind(slug, c.ver, o.id).all()).results || [];
      if (new Set(mine.map(r => r.coaster_id)).size === 1) {
        const from = mine[0].coaster_id, off = mine.filter(r => r.d && (from === c.ver ? r.d < cut : r.d >= cut));
        if (off.length && off.length < mine.length)
          await env.DB.prepare("UPDATE rides SET coaster_id = ? WHERE user_slug = ? AND coaster_id = ? AND d IS NOT NULL AND d " + (from === c.ver ? "<" : ">=") + " ?")
            .bind(from === c.ver ? o.id : c.ver, slug, from, cut).run();
      }
    }
  }
  return null;
}

async function getCoasters(env) {
  // Retried without the join before migration 023: this list is what every
  // page draws from, and it must not fail over a table that is not there yet.
  try {
    const { results } = await env.DB.prepare(
      "SELECT c.*, s.ride AS same FROM coasters c LEFT JOIN same_ride s ON s.coaster = c.id ORDER BY c.id").all();
    const out = results.map(coasterRow);
    // A ride with more than one model (332-coaster-models.sql: Objectif Mars is
    // an Intamin Spinner and a Multi Dimension Coaster, Carter 2026-12-04):
    // the others as xmodels, so it is listed under each model's page. Absent
    // on every other ride, and on all of them before the migration.
    const extra = await env.DB.prepare("SELECT coaster_id, model FROM coaster_models ORDER BY coaster_id, model").all()
      .then(r => r.results).catch((e) => { busy(e); return []; });
    if (extra.length) {
      const byId = new Map(out.map(c => [c.id, c]));
      for (const x of extra) {
        const c = byId.get(x.coaster_id);
        if (c && x.model && x.model !== c.model) (c.xmodels = c.xmodels || []).push(x.model);
      }
    }
    return out;
  } catch (e) {
    busy(e);
    const { results } = await env.DB.prepare("SELECT * FROM coasters ORDER BY id").all();
    return results.map(coasterRow);
  }
}
// The coaster list by column instead of by row (Carter, 2026-12-28: "Shrink the
// coaster list too"): 261 KB zipped -> about 177, and half the JSON to parse.
// app.js unpackCoasters turns it back. id: the step from the one before. v/a: each
// different value once, and which one each coaster has (-1 none). s: a field few
// coasters have, {index: value}. A field that is blank is absent once unpacked,
// as coasterRow leaves it; if coasterRow ever sends nulls, the test catches it.
function packCoasters(list) {
  const cols = {};
  for (const k of new Set(list.flatMap(c => Object.keys(c)))) {
    const has = list.filter(c => c[k] != null).length;
    if (k === "id") cols.id = list.map((c, i) => i ? c.id - list[i - 1].id : c.id);
    else if (has * 10 < list.length) {
      const s = {};
      list.forEach((c, i) => { if (c[k] != null) s[i] = c[k]; });
      cols[k] = { s };
    } else if (k === "park" || k === "manu" || k === "model" || k === "type") {
      const at = new Map(), v = [];
      cols[k] = { v, a: list.map(c => {
        if (c[k] == null) return -1;
        if (!at.has(c[k])) { at.set(c[k], v.length); v.push(c[k]); }
        return at.get(c[k]);
      }) };
    } else cols[k] = list.map(c => c[k] == null ? null : c[k]);
  }
  return cols;
}
// Former names, so a rename or a retheme doesn't read as a missing coaster.
// Someone typing "Intimidator" at Carowinds should land on Thunder Striker
// rather than create a second row — no string matcher bridges a retheme, which
// is how most of this table's duplicates got in.
async function getAliases(env) {
  const [c, p, l, f] = await Promise.all([
    env.DB.prepare("SELECT coaster_id, former_name, note, added FROM coaster_aliases").all(),
    env.DB.prepare("SELECT park, former_name FROM park_aliases").all(),
    // Which coasters were at a fair in which years (688-fair-lineups.sql), for that fair's page.
    env.DB.prepare("SELECT fair, name, operator, coaster_id, years, partial FROM fair_lineups ORDER BY fair, name, operator").all().catch((e) => { busy(e); return { results: [] }; }),
    // The fairs each fair operator works (299-fair-events.sql), so searching a
    // fair finds who runs it. Empty until that migration has run.
    env.DB.prepare("SELECT operator, fair, place, years FROM fair_events ORDER BY operator, fair").all().catch((e) => { busy(e); return { results: [] }; }),
  ]);
  return {
    // Only a rename recorded WITH its real date carries one ("renamed"); the
    // older "rename" rows are stamped with the day someone edited the site,
    // which is not when the park changed the sign.
    aliases: c.results.map(r => r.note === "renamed" && r.added
      ? { c: r.coaster_id, n: r.former_name, d: r.added }
      : r.note === "search" ? { c: r.coaster_id, n: r.former_name, s: 1 }
      : { c: r.coaster_id, n: r.former_name }),
    // note "search" above: a search term never on the sign, such as a
    // translation (Hundeprutten = "Dog Fart", Carter 2026-12-11). It finds the
    // coaster but is never shown as a former name.
    parkAliases: p.results.map(r => ({ p: r.park, n: r.former_name })),
    fairs: f.results.map(r => Object.assign({ p: r.operator, f: r.fair }, r.place ? { w: r.place } : {}, r.years ? { y: r.years } : {})),
    lineups: l.results.map(r => Object.assign({ f: r.fair, n: r.name, y: r.years }, r.coaster_id ? { c: r.coaster_id } : {}, r.operator ? { o: r.operator } : {}, r.partial ? { p: 1 } : {})),
  };
}

// Record a former name whenever one stops being current. Called on rename and on
// merge, so the table maintains itself — every alias below the backfill was
// reconstructed by hand from git history, which is not repeatable.
// `when` (YYYY-MM-DD) is the day the park renamed it, given from /edit; with it
// the alias is noted "renamed" and the coaster page shows the name's years.
// A placeholder ("Unknown", "Unknown (2)", "Unnamed…", a Wikidata Q-id) is not a
// name anyone knew the ride by, so it is never kept as a former name (Carter,
// 2026-12-08: "don't want to show unknown").
function placeholderName(n) {
  return /^\s*(unknown|unnamed|untitled|tba|tbd|n\/a|none|\?+|-+)\s*(\(\d+\))?\s*$/i.test(n || "") || /^Q\d+$/.test(n || "");
}
function recordAlias(env, id, formerName, note, when) {
  if (!formerName || placeholderName(formerName)) return null;
  if (when) return env.DB.prepare(
    "INSERT INTO coaster_aliases (coaster_id, former_name, note, added) " +
    "SELECT ?, ?, 'renamed', ? WHERE NOT EXISTS " +
    "(SELECT 1 FROM coasters WHERE id = ? AND name = ?) " +
    "ON CONFLICT(coaster_id, former_name) DO UPDATE SET note = 'renamed', added = excluded.added"
  ).bind(id, formerName, when, id, formerName);
  return env.DB.prepare(
    "INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) " +
    "SELECT ?, ?, ?, date('now') WHERE NOT EXISTS " +
    "(SELECT 1 FROM coasters WHERE id = ? AND name = ?)"   // never alias a name to itself
  ).bind(id, formerName, note, id, formerName);
}

async function getParks(env) {
  const { results } = await env.DB.prepare("SELECT * FROM parks").all();
  const out = {};
  // `travel` (migration 130): a travelling show, flagged on purpose. Before it,
  // "no coordinates" was the flag; now a real park can be pinless while its
  // location is unconfirmed (Carter, 2026-11-05: "I'd rather have them not
  // show than be inaccurate"), so the flag is its own column. Sent only once
  // the column exists, so app.js can fall back to the old rule until then.
  for (const p of results) {
    out[p.name] = { lat: p.lat, lon: p.lon, region: p.region };
    // 2 is a cruise ship (636): no fixed place either, but labelled as a ship.
    if (p.travel !== undefined) out[p.name].travel = +p.travel || 0;
    // `city` (migration 515): a label for the park and coaster pages only.
    // Region stays what every filter, count and location page works from.
    if (p.city) out[p.name].city = p.city;
  }
  // `ph`: the park has photos (open_park_gallery), so its page can hold their
  // place before they load instead of jumping (Carter, 2026-11-26). Only ~200
  // parks do, so a park without the flag holds nothing.
  try {
    const ph = (await env.DB.prepare("SELECT DISTINCT park FROM open_park_gallery WHERE nonfree = 0").all()).results || [];
    for (const r of ph) if (out[r.park]) out[r.park].ph = 1;
  } catch (e) { /* no gallery table yet: no flags */ }
  return out;
}
// Which riders have claimed their page. Used to decide whether a RIDE COUNT is
// worth showing at all: an unclaimed rider's rides came in from a spreadsheet
// import, mostly one row per credit, so "596 rides" is an artifact of how the
// data arrived rather than a number anybody counted. It becomes real the day
// they claim the page and start logging, and the real counts already entered by
// hand (the Europe and Japan trips) stay in the table either way — this hides a
// number, it never deletes a row. Carter's call, 2026-09-17.
//
// Returns a Set of slugs, or null when there is no accounts table yet, which
// the callers treat as "nobody has claimed anything".
async function claimedSlugs(env) {
  if (!await haveAccounts(env)) return null;
  try {
    const { results } = await env.DB.prepare(
      "SELECT slug FROM accounts WHERE slug IS NOT NULL").all();
    return new Set(results.map(r => r.slug));
  } catch (e) { busy(e); return null; }
}

// `about` (migration 670): '2019' or '2019-06' on a ride whose day nobody knows. `d`
// stays NULL on it, so everything asking for a real day passes it by. It goes out as
// `a`, only on the rides that have one. Before the migration there are none.
async function ridesWithAbout(env, sql, slug) {
  try { return (await env.DB.prepare(sql.replace("d FROM", "d, about FROM")).bind(slug).all()).results; }
  catch (e) {
    if (!/no such column: about/i.test(String(e && e.message || e))) throw e;
    return (await env.DB.prepare(sql).bind(slug).all()).results;
  }
}
async function getUser(env, slug) {
  // Asked together, not one after another (2026-12-28, speed): each is a trip to the database.
  const [u, results, claimed, dbl, fairs, ones] = await Promise.all([
    env.DB.prepare("SELECT * FROM users WHERE slug = ?").bind(slug).first(),
    ridesWithAbout(env, "SELECT coaster_id, d FROM rides WHERE user_slug = ? ORDER BY id", slug),
    claimedSlugs(env), doublesOf(env, slug), fairsOf(env, slug), onesOf(env, slug)]);
  if (!u) return null;
  // SELECT * above, so bio/avatar arrive on their own once migration 008 has
  // run and are simply undefined before that. Null rather than undefined in the
  // response, so the pages have one thing to test for.
  const out = { user: u.name, slug: slug, bio: u.bio || null, avatar: u.avatar || null,
           claimed: !!(claimed && claimed.has(slug)),
           rides: results.map(x => ({ c: x.coaster_id, d: x.d, ...(x.about ? { a: x.about } : {}) })) };
  // Möbius coasters counted as two credits (see doublesOf); left out when none.
  if (dbl.length) out.doubles = dbl;
  if (ones.length) out.ones = ones;   // versions counted as one (oneRows)
  if (fairs.length) out.fairs = fairs;
  return out;
}

// ---- Riders ---------------------------------------------------------------
// The rider list lives in D1, not only in the USERS array in app.js, so someone
// added on /log or /import can be picked and written to straight away instead of
// waiting for a deploy. app.js still ships USERS as the offline fallback.
async function getSummary(env) {
  // The four questions together, not in turn (2026-12-28, speed: this answer took 1.7
  // seconds, a quarter of a second of it the counting).
  const usersP = getUsers(env), DP = doubleCounts(env), OP = oneRows(env),
        rkP = env.DB.prepare("SELECT user_slug AS s, COUNT(*) AS n FROM rankings GROUP BY user_slug").all()
          .then(r => r.results).catch((e) => { busy(e); return []; });   // no rankings table: nobody has ranked anything
  [usersP, DP, rkP, OP].forEach(p => p.catch(() => {}));   // awaited below; not unhandled if the count fails first
  // A relocated ride is one credit wherever it was ridden (023-same-ride.sql),
  // so the count is of distinct CREDIT KEYS, not coaster ids. Before the
  // migration there is nothing to collapse and the plain count is the answer.
  let rc;
  try {
    rc = (await env.DB.prepare(
      "SELECT r.user_slug AS s, COUNT(DISTINCT COALESCE(sr.ride, r.coaster_id)) AS credits, COUNT(*) AS n " +
      "FROM rides r JOIN coasters c ON c.id = r.coaster_id " +
      "LEFT JOIN same_ride sr ON sr.coaster = r.coaster_id GROUP BY r.user_slug").all()).results;
  } catch (e) {
    busy(e);
    rc = (await env.DB.prepare(
      "SELECT r.user_slug AS s, COUNT(DISTINCT r.coaster_id) AS credits, COUNT(*) AS n " +
      "FROM rides r JOIN coasters c ON c.id = r.coaster_id GROUP BY r.user_slug").all()).results;
  }
  const [users, rk, D] = await Promise.all([usersP, rkP, DP]);
  const R = {}, K = {}, O = {};
  (await OP).forEach((r) => { O[r.s] = (O[r.s] || 0) + 1; });
  rc.forEach((r) => { R[r.s] = r; });
  rk.forEach((r) => { K[r.s] = r.n; });
  return users.map((u) => {
    const r = R[u.slug] || { credits: 0, n: 0 };
    // A ticked Möbius coaster is a second credit in the rider's own total.
    const d = D[u.slug] || { n: 0, k: 0 };
    const credits = r.credits + d.n - (O[u.slug] || 0);
    return { ...u, credits, rides: r.n > credits ? r.n : null, ranked: (K[u.slug] || 0) + d.k };
  });
}
async function getAllRides(env) {
  const [{ results: us }, { results }] = await Promise.all([
    env.DB.prepare("SELECT slug, name FROM users ORDER BY name").all(),
    env.DB.prepare("SELECT id, user_slug, coaster_id, d FROM rides ORDER BY user_slug, d IS NULL, d, id").all()]);
  const by = {};
  results.forEach((x) => { (by[x.user_slug] = by[x.user_slug] || []).push({ i: x.id, c: x.coaster_id, d: x.d }); });
  return us.map((u) => ({ slug: u.slug, user: u.name, rides: by[u.slug] || [] }));
}
function packRides(riders) {
  return riders.map((u) => {
    const p = [];
    let last = null;
    u.rides.forEach((r) => {
      if (!last || last[0] !== r.d) p.push(last = [r.d, []]);
      last[1].push(r.c);
    });
    return { slug: u.slug, user: u.user, p };
  });
}
async function getParkRiders(env, park) {
  const { results } = await env.DB.prepare(
    "SELECT r.coaster_id AS c, r.user_slug AS slug, u.name AS name, COUNT(*) AS n " +
    // CROSS JOIN: the park's coasters first, then their rides by idx_rides_coaster
    // (581). The other way round it reads every ride on the site.
    "FROM coasters k CROSS JOIN rides r ON r.coaster_id = k.id JOIN users u ON u.slug = r.user_slug " +
    "WHERE k.park = ? GROUP BY r.coaster_id, r.user_slug").bind(park).all();
  const out = {};
  results.forEach((x) => { (out[x.c] = out[x.c] || []).push({ slug: x.slug, name: x.name || x.slug, n: x.n }); });
  return out;
}

async function getUsers(env) {
  // Tried with the profile columns and retried without: this is the one query
  // every page makes, and it must not start failing the moment it runs against
  // a database where migration 008 has not been applied.
  const claimedP = claimedSlugs(env);
  claimedP.catch(() => {});
  let claimed = null;
  const own = (slug) => !!(claimed && claimed.has(slug));
  try {
    // `created` feeds "Joined recently" in the suggested riders (2026-10-05).
    const rowsP = env.DB.prepare("SELECT slug, name, avatar, created FROM users ORDER BY name").all();
    rowsP.catch(() => {});
    claimed = await claimedP;
    const { results } = await rowsP;
    return results.map(u => ({ slug: u.slug, name: u.name, avatar: u.avatar || null,
                               created: u.created || null, claimed: own(u.slug) }));
  } catch (e) {
    busy(e);
    const { results } = await env.DB.prepare("SELECT slug, name FROM users ORDER BY name").all();
    return results.map(u => ({ slug: u.slug, name: u.name, claimed: own(u.slug) }));
  }
}

// The slug IS the URL (/user/<slug>), so it is derived tightly and the page
// names are refused — a rider called "Stats" would shadow a real page. This
// matters more since the profile lost its /stats suffix: the rider segment now
// sits one level from the site root.
const RESERVED_SLUGS = new Set(["api","user","users","admin","new","all","everyone",
  // "park" and "coaster" joined the list when /park/<park>/<coaster> landed:
  // a rider called Park would shadow every one of those pages.
  "park", "coaster", "ride",
  "home","stats","rides","count","credits","rankings","coasters","parks","fairs","log","add","edit","import",
  "changes","updates","park-days","database","qc","sitemap","index","account","accounts","login","logout",
  "signup","signin","profile","riders","me","auth","session","settings",
  // Pages at the site root that a rider slug would shadow (2026-09-27).
  "welcome","install","map","locations","manufacturers","category",
  "explore"]);
function slugify(s) {
  return String(s == null ? "" : s).toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
async function addUser(env, body) {
  const name = String(body && body.name || "").trim().replace(/\s+/g, " ");
  if (!name) return { bad: [400, "give the rider a name"] };
  if (name.length > 40) return { bad: [400, "that name is too long"] };
  if (rude(name)) return { bad: [400, RUDE_MSG] };
  // A username typed by the person (signup, since 2026-09-24) is answered in
  // username terms — "taken", "2-32 characters" — the way the claim form's is.
  // One derived from a name (/log's + New rider) keeps the name-shaped errors.
  if (body && body.slug) {
    const slug = slugify(body.slug);
    const problem = await slugProblem(env, slug, null, body.slug);
    if (problem) return { bad: [/taken/.test(problem) ? 409 : 400, problem] };
  }
  const slug = slugify(body && body.slug || name);
  if (!/^[a-z0-9][a-z0-9-]{1,31}$/.test(slug)) {
    return { bad: [400, "that name needs at least two letters or numbers"] };
  }
  if (RESERVED_SLUGS.has(slug)) return { bad: [400, "“" + slug + "” is a page name — pick another"] };
  const clash = await env.DB.prepare("SELECT slug, name FROM users WHERE slug = ?").bind(slug).first();
  if (clash) return { bad: [409, clash.name + " is already here (/user/" + slug + ")"] };
  // mode is 'rides' for everyone since the 2026-07-29 migration; nothing branches
  // on it any more, but the column is still NOT NULL-ish in spirit, so set it.
  await env.DB.prepare(
    "INSERT INTO users (slug,name,mode,email,created) VALUES (?,?,'rides',NULL,datetime('now'))"
  ).bind(slug, name).run();
  await recordActivity(env, "user_added", { actor: slug, subject: name });
  return { ok: true, slug: slug, name: name };
}

// ---- Push notifications (2026-10-30) -------------------------------------
// The app (app/) registers each phone's Firebase Cloud Messaging token with
// POST /api/push/token; migrations/085-push-tokens.sql keeps them, one row per
// phone, keyed to the rider. Sending goes through FCM's HTTP v1 API for both
// iPhone and Android — not to Apple directly, because APNs needs HTTP/2 and a
// Worker's fetch does not speak it. FCM_SERVICE_ACCOUNT is the Firebase
// service-account JSON, a Worker secret; without it nothing is sent and
// nothing complains.
//
// What sends one: somebody follows you (at once), and a morning recap of the
// friends who logged rides the day before (dailyRecap, on the cron). A
// follow's send is fire-and-forget in ctx.waitUntil, after the answer: a
// notification must never fail a write.
let FCM_AUTH = null;   // { token, exp, project } cached for the isolate's life

function b64url(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// The service-account JSON as pasted into the dashboard, forgiving the usual
// paste damage (2026-10-31, the first paste did not parse): a byte-order mark
// or spaces around it, curly quotes from a word processor, surrounding quotes,
// and the private key's \n turned into real line breaks by an editor.
function readServiceAccount(raw) {
  let t = String(raw || "").replace(/^\uFEFF/, "").trim()
    .replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
  if (/^["'`]/.test(t) && /["'`]$/.test(t) && !t.startsWith("{")) t = t.slice(1, -1).trim();
  try { return JSON.parse(t); } catch (e) {}
  const fixed = t.replace(/("private_key"\s*:\s*")([\s\S]*?)(")/, (m, a, key, b) => a + key.replace(/\r?\n/g, "\\n") + b);
  try { return JSON.parse(fixed); } catch (e) {}
  return null;
}

async function fcmAuth(env) {
  if (!env.FCM_SERVICE_ACCOUNT) return null;
  const now = Math.floor(Date.now() / 1000);
  if (FCM_AUTH && FCM_AUTH.exp - 60 > now) return FCM_AUTH;
  const sa = readServiceAccount(env.FCM_SERVICE_ACCOUNT);
  if (!sa || !sa.private_key || !sa.client_email) return null;
  const head = b64url(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claims = b64url(enc.encode(JSON.stringify({
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })));
  const pem = String(sa.private_key).replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(head + "." + claims)));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer")
      + "&assertion=" + head + "." + claims + "." + b64url(sig),
  });
  if (!res.ok) { console.error("FCM sign-in refused", res.status, await res.text().catch(() => "")); return null; }
  const j = await res.json();
  FCM_AUTH = { token: j.access_token, exp: now + (j.expires_in || 3600), project: sa.project_id };
  return FCM_AUTH;
}

// To every phone of every rider in `slugs`. `url` is a path on the site the
// app opens when the notification is tapped.
// `thread`: notifications sharing one stack together on an iPhone. `silent`:
// it shows there, without a sound.
async function sendPush(env, slugs, { title, body, url, thread, silent }) {
  if (!env.FCM_SERVICE_ACCOUNT || !slugs.length) return { sent: 0 };
  let rows = [];
  try {
    // In chunks: D1 refuses more than 100 bound values in one statement.
    for (let i = 0; i < slugs.length; i += 90) {
      const part = slugs.slice(i, i + 90);
      rows = rows.concat((await env.DB.prepare("SELECT token FROM push_tokens WHERE slug IN (" + part.map(() => "?").join(",") + ")")
        .bind(...part).all()).results);
    }
  } catch (e) { return { sent: 0 }; }   // 085 not run yet
  if (!rows.length) return { sent: 0 };
  const auth = await fcmAuth(env);
  if (!auth) return { sent: 0 };
  let sent = 0;
  for (const r of rows) {
    const res = await fetch("https://fcm.googleapis.com/v1/projects/" + auth.project + "/messages:send", {
      method: "POST",
      headers: { authorization: "Bearer " + auth.token, "content-type": "application/json" },
      body: JSON.stringify({ message: { token: r.token, notification: { title, body },
        data: { url: url || "/" }, apns: { payload: { aps: Object.assign({}, silent ? {} : { sound: "default" }, thread ? { "thread-id": thread } : {}) } } } }),
    });
    if (res.ok) { sent++; continue; }
    console.error("FCM send failed", res.status, await res.clone().text().catch(() => ""));
    // A phone that deleted the app, or a token Firebase replaced: forget it.
    if (res.status === 404 || res.status === 400) {
      try { await env.DB.prepare("DELETE FROM push_tokens WHERE token = ?").bind(r.token).run(); } catch (e) {}
    }
  }
  return { sent };
}

// The morning recap (Carter, 2026-10-31: "maybe a recap at the end of the day
// because some people might open it multiple times in a day and add rides",
// then "I like the next day thing", then "always 8-9am pacific so 11-12pm
// eastern" — no per-rider time zones, so nothing extra is collected). One
// notification per follower a day, listing the friends who logged rides in
// the 24 hours before it, instead of one per save. The cron (wrangler.jsonc)
// runs every 15 minutes; each rider's goes once Pacific time passes a minute
// between 8:00 and 8:59 picked from their name and the date, so it moves
// around day to day. Days typed in for the past (dated more than two days
// back) are not news and are left out, as are edits of a day.
function pacificNow(now) {
  const parts = {};
  for (const p of new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(now))) parts[p.type] = p.value;
  return { day: parts.year + "-" + parts.month + "-" + parts.day, min: Number(parts.hour) * 60 + Number(parts.minute) };
}
function recapMinute(slug, day) {
  let h = 0; for (const c of slug + day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 8 * 60 + (h % 60);
}
async function dailyRecap(env, now = Date.now()) {
  if (!env.FCM_SERVICE_ACCOUNT) return { sent: 0 };
  // Outside 8-10 am Pacific the cron has nothing to do (10, not 9: a run that
  // lands just after a rider's minute still catches them).
  const pt = pacificNow(now);
  if (pt.min < 8 * 60 || pt.min >= 10 * 60) return { sent: 0 };
  const since = new Date(now - 86400000).toISOString(), until = new Date(now).toISOString();
  const oldest = new Date(now - 2 * 86400000).toISOString().slice(0, 10);
  let rows;
  try {
    rows = (await env.DB.prepare(
      "SELECT actor, subject, n, detail FROM activity WHERE kind = 'rides' AND actor IS NOT NULL AND at >= ? AND at < ?")
      .bind(since, until).all()).results;
  } catch (e) { return { sent: 0 }; }
  const by = {};
  for (const r of rows) {
    let d = {}; try { d = JSON.parse(r.detail || "{}") || {}; } catch (e) {}
    if (!d.date || d.date < oldest) continue;
    const a = by[r.actor] || (by[r.actor] = { rides: 0, parks: [] });
    a.rides += Number(r.n || d.rides || 0);
    if (r.subject && a.parks.indexOf(r.subject) < 0) a.parks.push(r.subject);
  }
  const actors = Object.keys(by).filter(k => by[k].rides > 0);
  if (!actors.length) return { sent: 0 };
  const names = {}, fans = {};
  for (let i = 0; i < actors.length; i += 90) {
    const part = actors.slice(i, i + 90), qs = part.map(() => "?").join(",");
    for (const u of (await env.DB.prepare("SELECT slug, name FROM users WHERE slug IN (" + qs + ")").bind(...part).all()).results) names[u.slug] = u.name || u.slug;
    let f = [];
    try { f = (await env.DB.prepare("SELECT follower, followee FROM follows WHERE followee IN (" + qs + ")").bind(...part).all()).results; }
    catch (e) { return { sent: 0 }; }
    for (const x of f) (fans[x.follower] = fans[x.follower] || []).push(x.followee);
  }
  // Whether today's recap already went to each (087).
  let done = null;
  try {
    done = {};
    for (const r of (await env.DB.prepare("SELECT slug, day FROM recaps").all()).results) done[r.slug] = r.day;
  } catch (e) { done = null; }   // 087 not run: everyone once, at the 8:00 run
  let sent = 0;
  for (const fan of Object.keys(fans)) {
    if (done) {
      if (done[fan] === pt.day || pt.min < recapMinute(fan, pt.day)) continue;
    } else if (pt.min >= 8 * 60 + 15) continue;
    const friends = fans[fan].sort((a, b) => by[b].rides - by[a].rides);
    const line = (s) => (names[s] || s) + ": " + by[s].rides + " ride" + (by[s].rides === 1 ? "" : "s") + " at "
      + by[s].parks[0] + (by[s].parks.length > 1 ? " +" + (by[s].parks.length - 1) : "");
    const body = friends.slice(0, 3).map(line).join(" · ") + (friends.length > 3 ? " · and " + (friends.length - 3) + " more" : "");
    const r = await sendPush(env, [fan], { title: "Yesterday on Coaster Hub", body, url: "/" });
    sent += r.sent || 0;
    if (done) {
      try {
        await env.DB.prepare("INSERT INTO recaps (slug, day) VALUES (?, ?) ON CONFLICT(slug) DO UPDATE SET day = excluded.day")
          .bind(fan, pt.day).run();
      } catch (e) {}
    }
  }
  return { sent };
}

// Everything anyone does, to the admins only (Carter, 2026-10-31: "every time
// anyone does anything please notify me only"). Hooked into recordActivity,
// so every new row of /changes is a notification; a ranking burst merges into
// one row and so notifies once. An admin's own actions are skipped.
const ADMIN_WORDS = {
  rides: (n, s) => "logged " + n + " ride" + (n === 1 ? "" : "s") + (s ? " at " + s : ""),
  credits: (n) => "added " + n + " credit" + (n === 1 ? "" : "s"),
  ranking: (n) => "ranked " + (n || "some") + " coaster" + (n === 1 ? "" : "s"),
  // Their username (Carter, 2026-12-22); the subject is only their name again.
  user_added: (n, s, who) => "joined" + (who ? " as @" + who : ""),
  claimed: () => "claimed their page",
  coaster_added: (n, s) => "added a coaster" + (s ? ": " + s : ""),
  day_edited: () => "edited a day",
  ride_removed: () => "removed a ride",
  import: (n) => "imported " + (n || "some") + " credit" + (n === 1 ? "" : "s"),
  trip_saved: (n, s) => "saved a trip" + (s ? ": " + s : ""),
  trip_renamed: (n, s) => "renamed a trip" + (s ? ": " + s : ""),
  // The subject is the OLD username, the actor the new one (it said "renamed to
  // <old>" until 2026-12-23).
  user_renamed: (n, s, who) => "changed username to " + who,
  report: (n, s) => "reported " + (s || "a rider"),
  fix: (n, s) => "suggested a fix" + (s ? ": " + s : ""),
  photo: (n, s) => "uploaded photos" + (s ? " of " + s : ""),
  followed: (n, s) => "followed " + (s || "someone"),
  came_on: () => "is on Coaster Hub",
  signed_in: () => "signed in",
};
// Someone is on the site: to the admins, after the answer (the request's own
// waitUntil, as recordActivity does). pushAdmins skips an admin's own visits.
const COMEBACK_MS = 3 * 3600e3;
// Who gets the admin activity pushes (see pushAdmins).
const ADMIN_PUSH_TO = ["crblanchard"];
function notifyOn(env, slug, kind) {
  const ctx = REQ.getStore();
  if (ctx && env.FCM_SERVICE_ACCOUNT && slug) ctx.waitUntil(pushAdmins(env, kind, slug, null, null).catch(() => {}));
}
// `skip`: an admin who already got their own notification for this (the one
// being followed), so they are not told twice.
// The line under the title (Carter, 2026-12-24: it only ever said "Coaster Hub
// activity"): what is worth knowing about this one, then where the rider stands.
async function adminPushBody(env, kind, actor, detail) {
  const d = detail || {}, out = [];
  const num = (x) => Number(x).toLocaleString("en-US"), count = (x, w) => num(x) + " " + w + (x === 1 ? "" : "s");
  const day = (x) => /^\d{4}-\d\d-\d\d$/.test(x || "") ? new Date(x + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "";
  if (kind === "fix" || kind === "report") return d.note || (actor ? "@" + actor : "Tap to see it");
  if (kind === "coaster_added") { if (d.park) out.push(d.park); }
  if (kind === "photo") out.push("Waiting for review");
  if (kind === "rides" || kind === "day_edited") { if (day(d.date)) out.push(day(d.date)); }
  if (kind === "day_edited") { if (d.added) out.push(num(d.added) + " added"); if (d.removed) out.push(num(d.removed) + " removed"); }
  if (d.newCredits > 0 && kind === "rides") out.push(count(d.newCredits, "new credit"));
  if (kind === "user_added") {
    const u = await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first();
    return "Rider number " + num(u.n);
  }
  if (actor) {
    // No "total" after either (Carter, 2026-12-25: "remove 'total' from these notifs").
    if (kind === "ranking") out.push(num(d.total || 0) + " ranked");
    const t = await userTotal(env, actor);
    if (t && t.rides) { out.push(count(t.credits, "credit")); if (out.length === 1 && t.rides > t.credits) out.push(count(t.rides, "ride")); }
    else if (!out.length) out.push("No credits yet");
  }
  return out.join(" \u00b7 ");
}
async function pushAdmins(env, kind, actor, subject, n, skip, detail) {
  if (!env.FCM_SERVICE_ACCOUNT) return;
  let admins = [];
  try { admins = (await env.DB.prepare("SELECT slug FROM accounts WHERE is_admin = 1 AND slug IS NOT NULL").all()).results.map(r => r.slug); }
  catch (e) { return; }
  // Something to act on (Carter, 2026-12-26: "separate these 'important' ones"):
  // named for its page, opening it, in a stack of its own. An admin's own adds
  // never reach the review, so those stay ordinary activity.
  const todo = admins.includes(actor) ? null : ADMIN_TODO[kind];
  // Carter only (2026-12-09: "i just don't want him getting so much keep them
  // to me"): the other admins keep their admin rights, not the activity pushes.
  const to = env.ADMIN_PUSH_TO ? String(env.ADMIN_PUSH_TO).split(",") : ADMIN_PUSH_TO;   // env: the test harness
  admins = admins.filter(a => to.includes(a));
  admins = admins.filter(a => a !== actor && a !== skip);
  if (!admins.length) return;
  let who = actor || "Someone";
  if (actor) { try { const u = await env.DB.prepare("SELECT name FROM users WHERE slug = ?").bind(actor).first(); if (u && u.name) who = u.name; } catch (e) {} }
  const words = ADMIN_WORDS[kind] ? ADMIN_WORDS[kind](n, subject, actor) : kind.replace(/_/g, " ") + (subject ? ": " + subject : "");
  let body = "";
  try { body = await adminPushBody(env, kind, actor, detail); } catch (e) {}
  await sendPush(env, admins, { title: (todo ? todo[0] + ": " : "") + who + " " + words, body: String(body || "Tap to see it").slice(0, 160),
    url: (todo && todo[1]) || (actor ? "/user/" + actor : "/updates"), thread: todo ? "review" : "activity", silent: !todo });   // only what needs doing makes a sound (Carter, 2026-12-26)
}
// The admin pushes that need something done: what the title opens with, and
// where a tap goes (null: the rider's profile).
const ADMIN_TODO = { photo: ["Photo review", "/photo-review"], coaster_added: ["Data review", "/sources/review#riderAdds"],
  fix: ["Data review", "/sources/review#fixes"], report: ["Report", null] };

// ---- Suggest a fix (494; Carter, 2026-12-17) --------------------------------
// A rider flags wrong data on a coaster or park page; it lands on the Fixes tab
// of /sources/review. Riders never edit the data themselves. Marking one Done
// tells the rider "Your fix went in".
const FIX_KINDS = { name: "Name", dates: "Dates", stats: "Stats", maker: "Manufacturer or model",
  park: "Wrong park", duplicate: "Duplicate", other: "Something else" };
async function haveFixes(env) {
  try { await env.DB.prepare("SELECT 1 FROM fix_suggestions LIMIT 1").first(); return true; }
  catch (e) { return false; }
}

// ---- Keeping names and bios clean (2026-10-30) ----------------------------
// Both app stores want objectionable profile text filtered before anyone sees
// it, on top of Report. A short list, on purpose: slurs and the strongest
// sexual words, nothing a coaster name could trip ("Hades", "Possessed",
// "Hell", "Intimidator" are all fine). WORDS match whole words only, so a
// word buried inside an innocent one (Scunthorpe) passes; INSIDE matches
// anywhere, for the few that never appear inside an ordinary word and get
// run together in usernames. Leetspeak is folded first (sh1t -> shit).
const RUDE_WORDS = new Set(["fuck", "fucker", "fucking", "fucked", "motherfucker", "shit", "shitty", "bullshit",
  "cunt", "cunts", "cock", "cocks", "dick", "dicks", "dickhead", "pussy", "pussies", "twat", "wanker", "bitch",
  "bitches", "whore", "whores", "slut", "sluts", "porn", "porno", "nazi", "nazis", "hitler", "rape", "rapist",
  "nigger", "niggers", "nigga", "niggas", "faggot", "faggots", "fag", "fags", "retard", "retarded", "retards",
  "spic", "spics", "chink", "chinks", "kike", "kikes", "wetback", "tranny", "trannies", "dyke", "dykes",
  "coon", "coons", "gook", "gooks", "paki", "pakis", "beaner", "beaners", "kys"]);
const RUDE_INSIDE = ["fuck", "nigger", "nigga", "faggot", "motherf"];
function rude(text) {
  const t = String(text || "").toLowerCase()
    .replace(/[0@4]/g, (c) => ({ "0": "o", "@": "a", "4": "a" }[c]))
    .replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/[5$]/g, "s").replace(/7/g, "t");
  if (t.split(/[^a-z]+/).some((w) => RUDE_WORDS.has(w))) return true;
  const squashed = t.replace(/[^a-z]+/g, "");
  return RUDE_INSIDE.some((w) => squashed.includes(w));
}
// ---- Sign-up spam guards (2026-11-02) ---------------------------------------
// The rate limit keys on a hash of the connecting address, never the address.
// No address (local tests, the dev server) means no limit. No signups table
// (before migration 120) means no limit either, never a failed sign-up.
const SIGNUPS_PER_HOUR = 3;
async function signupKey(request) {
  const ip = request.headers.get("CF-Connecting-IP");
  return ip ? (await sha256hex("signup:" + ip)).slice(0, 32) : null;
}
async function signupsLately(env, key) {
  if (!key) return 0;
  try {
    const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM signups WHERE ip = ? AND at > ?")
      .bind(key, new Date(Date.now() - 3600000).toISOString()).first();
    return (r && r.n) || 0;
  } catch (e) { return 0; }
}
async function noteSignup(env, key) {
  if (!key) return;
  try {
    await env.DB.prepare("INSERT INTO signups (ip, at) VALUES (?, ?)").bind(key, new Date().toISOString()).run();
    await env.DB.prepare("DELETE FROM signups WHERE at < ?").bind(new Date(Date.now() - 86400000).toISOString()).run();
  } catch (e) { /* before 120: no limit */ }
}
// Cloudflare Turnstile, the "are you human" check on the sign-up forms. Off
// until BOTH keys are set (TURNSTILE_SITEKEY, public, handed to the page by
// /api/auth/config; TURNSTILE_SECRET, a secret): with only the secret, every
// form would be asked for a token it has no widget to make.
function turnstileOn(env) { return !!(env.TURNSTILE_SECRET && env.TURNSTILE_SITEKEY); }
async function turnstileProblem(env, request, token) {
  if (!turnstileOn(env)) return null;
  if (!token) return "please finish the “I’m human” check and try again";
  try {
    const form = new FormData();
    form.append("secret", env.TURNSTILE_SECRET);
    form.append("response", String(token));
    const ip = request.headers.get("CF-Connecting-IP"); if (ip) form.append("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
    const j = await res.json();
    return j && j.success ? null : "the “I’m human” check didn’t go through — please try it again";
  } catch (e) {
    // Cloudflare's checker unreachable: let the person in rather than lock
    // every sign-up out; the rate limit still stands.
    return null;
  }
}

const RUDE_MSG = "that has a word we don't allow on Coaster Hub — please pick something else";

// ---- Renaming a rider ------------------------------------------------------
// See migrations/004-user-rename.sql. `slug` is a public URL and a key in five
// other tables; `name` is free text nobody joins on. So they validate
// differently and only one of them is hard to change.

// Is this username free?
// An email address typed as a username became a public URL with the address
// in it — /user/shaheershaikh86-gmail-com (Carter, 2026-11-02: "make it so
// people can't do email there"). Caught on the raw text (an @) and, after
// slugify has eaten the @ and dots, on a mail provider's name at the end.
const EMAILISH = /-(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|icloud|me|mac|aol|proton|protonmail|pm|gmx|mail|comcast|att|verizon|sbcglobal|charter|cox|earthlink)-(com|net|org|me|co-uk|de|fr|ca)$/;
async function slugProblem(env, slug, selfSlug, raw) {
  if ((raw && String(raw).indexOf("@") >= 0) || EMAILISH.test(slug)) {
    return "a username can't be an email address — pick a name instead";
  }
  if (!/^[a-z0-9][a-z0-9-]{1,31}$/.test(slug)) {
    return "a username needs 2-32 characters, letters, numbers or hyphens";
  }
  if (RESERVED_SLUGS.has(slug)) return "“" + slug + "” is a page name — pick another";
  if (slug === selfSlug) return null;
  if (rude(slug)) return RUDE_MSG;
  const clash = await env.DB.prepare("SELECT name FROM users WHERE slug = ?").bind(slug).first();
  if (clash) return "“" + slug + "” is taken";
  return null;
}

// The rename. Every table that stores a slug moves together, in one batch,
// because a half-applied rename would detach a rider from their own rides.
//
// It is a MOVE, not a forward: the old username is gone the moment this
// returns, and /user/<old>/ 404s rather than redirecting. Carter's call,
// 2026-09-14, having seen the alternative — the first cut kept a `user_aliases`
// row so old links survived, and he wanted the old id genuinely gone. The
// consequences are the ones you would expect and are the point, not a bug: a
// link someone saved last year breaks, and the freed name can be taken by
// anyone, inheriting nothing except the name itself.
// `quiet` skips the activity row. A rename normally belongs in the feed — it is
// a public name changing under people's links. A rename at CLAIM time does not:
// the old name was a placeholder Carter typed to get the count into the site,
// and announcing "keltan is now <their name>" would publish the one thing
// claiming exists to retire.
const RIDER_SLUGS = [["push_tokens", "slug"], ["blocks", "blocker"], ["blocks", "blocked"],
  ["rider_categories", "user_slug"], ["rider_category_members", "user_slug"], ["category_prefs", "user_slug"],
  ["double_credits", "user_slug"], ["version_credits", "user_slug"], ["photo_uploads", "slug"], ["trip_links", "owner"], ["recaps", "slug"],
  ["fix_suggestions", "reporter"], ["reports", "reporter"], ["reports", "target"],
  // Who decided or picked something, on the review pages.
  ["fix_suggestions", "decided_by"], ["photo_uploads", "reviewed_by"], ["coaster_photo_pick", "by"],
  ["park_photo_pick", "by"], ["model_suggestions", "by"], ["open_reviews", "by"], ["open_choices", "chosen_by"],
  ["recent_checks", "by"], ["rider_add_reviews", "by"], ["rider_archive", "user_slug"], ["swapped_rides", "user_slug"], ["import_misses", "user_slug"], ["import_lists", "user_slug"], ["visit_fairs", "user_slug"], ["place_asks", "user_slug"]];

// A copy of everyone about to be touched, kept BEFORE a merge or a delete that
// takes rides (Carter, 2026-12-24: "in every instance we address new coasters
// please save archives beforehand of everyone affected so we can restore if
// something goes wrong"). One row per rider holding the coaster: all their rides
// as [id, coaster, date, added] and their ranking as [coaster, pos]. No try here:
// if the copy cannot be saved, the merge does not happen. Kept 90 days.
async function archiveRiders(env, why, coaster) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS rider_archive (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, " +
    "why TEXT NOT NULL, user_slug TEXT NOT NULL, rides TEXT NOT NULL, rankings TEXT NOT NULL)").run();
  await env.DB.prepare("DELETE FROM rider_archive WHERE at < ?").bind(new Date(Date.now() - 90 * 864e5).toISOString()).run();
  const save = (cols) => env.DB.prepare(
    "INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT ?1, ?2, u.s, " +
    "(SELECT json_group_array(json_array(" + cols + ")) FROM rides WHERE user_slug = u.s), " +
    "(SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM " +
    "(SELECT user_slug s FROM rides WHERE coaster_id = ?3 UNION SELECT user_slug FROM rankings WHERE coaster_id = ?3) u"
  ).bind(new Date().toISOString(), why, coaster).run();
  // A database from before rides.added still gets its copy.
  for (const cols of ["id, coaster_id, d, added, about", "id, coaster_id, d, added", "id, coaster_id, d"]) {
    try { await save(cols); break; }
    catch (e) { if (!/no such column: (added|about)/i.test(String(e && e.message || e))) throw e; }
  }
}

// "Which location did you ride it at?" (718; Carter, 2026-12-28). A rider added a chain's
// ride without the branch; the question shows once, next time they are on, and the answer
// moves the ride with nobody else involved. The choices: the same ride at that park's branches.
async function placeOptions(env, c) {
  if (!c || !c.park) return [];
  const { results } = await env.DB.prepare(
    "SELECT c.id, c.name, c.park, c.opened, c.closed, p.city, p.region FROM coasters c LEFT JOIN parks p ON p.name = c.park " +
    "WHERE substr(c.park, 1, length(?1) + 2) = ?1 || ' (' AND c.id <> ?2 ORDER BY p.region, p.city, c.park").bind(c.park, c.id).all();
  return (results || []).filter((x) => sqName(x.name) === sqName(c.name));
}
// This rider's open questions, dropping any whose ride has gone from their count since.
async function placeAsks(env, slug) {
  try {
    return (await env.DB.prepare(
      "SELECT c.id, c.name, c.park FROM place_asks a JOIN coasters c ON c.id = a.coaster_id WHERE a.user_slug = ?1 AND a.answered_at IS NULL " +
      "AND a.coaster_id IN (SELECT coaster_id FROM rides WHERE user_slug = ?1) ORDER BY a.at, a.coaster_id").bind(slug).all()).results || [];
  } catch (e) { return []; }   // before 718
}
// The answer: this rider's rides, ranking and choices about the ride go to the branch, as a
// merge would but for them alone. The branchless row goes once nobody is left on it.
async function placeAnswer(env, slug, src, to) {
  const from = src.id;
  await archiveRiders(env, "location " + from + " to " + to, from);
  const bare = await hasAbout(env) ? " AND about IS NULL" : "";
  await env.DB.batch([
    // The branch already on their count: the larger of the two undated counts stays (see /api/merge).
    env.DB.prepare(
      "DELETE FROM rides WHERE id IN (SELECT x.id FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY id) n FROM rides WHERE d IS NULL" + bare +
      " AND coaster_id = ?1 AND user_slug = ?3) x WHERE x.n <= (SELECT COUNT(*) FROM rides k WHERE k.coaster_id = ?2 AND k.d IS NULL" +
      bare.replace("about", "k.about") + " AND k.user_slug = ?3))").bind(from, to, slug),
    env.DB.prepare("UPDATE rides SET coaster_id = ? WHERE coaster_id = ? AND user_slug = ?").bind(to, from, slug),
    env.DB.prepare("UPDATE OR IGNORE rankings SET coaster_id = ? WHERE coaster_id = ? AND user_slug = ?").bind(to, from, slug),
    env.DB.prepare("DELETE FROM rankings WHERE coaster_id = ? AND user_slug = ?").bind(from, slug),
    env.DB.prepare("UPDATE place_asks SET answer = ?, answered_at = ? WHERE coaster_id = ? AND user_slug = ?").bind(to, new Date().toISOString(), from, slug),
  ]);
  for (const [table, col] of [["swapped_rides", "coaster_id"], ["double_credits", "coaster_id"], ["rider_category_members", "coaster"]]) {
    try {
      await env.DB.batch([
        env.DB.prepare("UPDATE OR IGNORE " + table + " SET " + col + " = ? WHERE " + col + " = ? AND user_slug = ?").bind(to, from, slug),
        env.DB.prepare("DELETE FROM " + table + " WHERE " + col + " = ? AND user_slug = ?").bind(from, slug)]);
    } catch (e) { /* that table is not in this database yet */ }
  }
  const res = await env.DB.prepare("DELETE FROM coasters WHERE id = ? AND id NOT IN (SELECT coaster_id FROM rides WHERE coaster_id = ?)").bind(from, from).run();
  if (!res.meta || !res.meta.changes) return;
  await env.DB.prepare("DELETE FROM coaster_aliases WHERE coaster_id = ?").bind(from).run();
  for (const [table, col] of KEYED_BY_COASTER) {
    try { await env.DB.prepare("DELETE FROM " + table + " WHERE " + col + " = ?").bind(from).run(); } catch (e) { /* not here yet */ }
  }
  await tidySameRide(env);
  const dst = await env.DB.prepare("SELECT name, park FROM coasters WHERE id = ?").bind(to).first();
  await recordActivity(env, "coaster_merged", { subject: dst && dst.name, detail: { from, to, fromName: src.name, park: dst && dst.park } });
}

async function renameRider(env, from, to, quiet) {
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET slug = ? WHERE slug = ?").bind(to, from),
    env.DB.prepare("UPDATE rides SET user_slug = ? WHERE user_slug = ?").bind(to, from),
    env.DB.prepare("UPDATE rankings SET user_slug = ? WHERE user_slug = ?").bind(to, from),
    env.DB.prepare("UPDATE accounts SET slug = ? WHERE slug = ?").bind(to, from),
    env.DB.prepare("UPDATE activity SET actor = ? WHERE actor = ?").bind(to, from),
    env.DB.prepare("UPDATE invites SET slug = ? WHERE slug = ?").bind(to, from),
  ]);
  // Separately, and only if the table is there: putting these in the batch
  // above would make a rename fail outright on a database that has not run
  // migration 010, and a rename matters more than a follow does.
  try {
    await env.DB.batch([
      env.DB.prepare("UPDATE follows SET follower = ? WHERE follower = ?").bind(to, from),
      env.DB.prepare("UPDATE follows SET followee = ? WHERE followee = ?").bind(to, from),
    ]);
  } catch (e) { /* migration 010 not applied yet */ }
  // Everything else that names a rider by slug. These were left behind until
  // 2026-12-23: a renamed rider's phone stopped getting notifications, and the
  // people they had blocked were no longer blocked. A new table with a rider's
  // slug in it goes here AND in /api/account/delete. OR REPLACE because `to`
  // was free, so a row already under it is somebody's leftover. One by one: a
  // table an older database lacks must not stop the rest.
  for (const [table, col] of RIDER_SLUGS) {
    try { await env.DB.prepare(`UPDATE OR REPLACE ${table} SET ${col} = ? WHERE ${col} = ?`).bind(to, from).run(); }
    catch (e) { if (!/no such (table|column)/i.test(String(e && e.message || e))) console.error("rename", table, e); }
  }
  // The credit on their photos: "@name", linking to their profile.
  try {
    await env.DB.prepare("UPDATE coaster_photo_pick SET author = ?, page = ? WHERE source = 'upload' AND author = ?")
      .bind("@" + to, "/user/" + encodeURIComponent(to), "@" + from).run();
  } catch (e) { if (!/no such (table|column)/i.test(String(e && e.message || e))) console.error("rename photo credit", e); }
  // The riders listed inside a "coaster deleted" row's detail, which link to
  // their profiles. (A user_renamed row's subject stays the old name: that is
  // what the row says.)
  try {
    const was = '"slug":' + JSON.stringify(from), now = '"slug":' + JSON.stringify(to);
    await env.DB.prepare("UPDATE activity SET detail = replace(detail, ?, ?) WHERE instr(detail, ?) > 0").bind(was, now, was).run();
  } catch (e) { console.error("rename activity detail", e); }
  if (!quiet) await recordActivity(env, "user_renamed", { actor: to, subject: from, detail: { to } });   // `to`: the actor moves on with the next rename
}

// ---- Following -------------------------------------------------------------
// One row per "A follows B", both slugs (migrations/010-follows.sql).
//
// Everything here degrades on a database that has not run that migration yet
// rather than 500ing: there is always a window where this Worker is live and
// the migration is not, and the profile page treats a 503 as "no follow UI".
//
// Deliberately NOT recorded in `activity`. That feed is what changed about the
// coasters and the counts; who is following whom is neither, and a column of
// "Carter followed Cole" would bury the rides.
async function haveFollows(env) {
  if (tableSeen(env, "follows")) return true;
  try { await env.DB.prepare("SELECT 1 FROM follows LIMIT 1").first(); return tableSeen(env, "follows", true); }
  catch (e) { return false; }
}

async function haveBlocks(env) {
  if (tableSeen(env, "blocks")) return true;
  try { await env.DB.prepare("SELECT 1 FROM blocks LIMIT 1").first(); return tableSeen(env, "blocks", true); }
  catch (e) { return false; }
}

// Who this rider has blocked (084). Empty before the migration, so every
// caller can ask without checking first.
async function blockedBy(env, slug) {
  if (!slug) return [];
  try {
    const { results } = await env.DB.prepare("SELECT blocked FROM blocks WHERE blocker = ?").bind(slug).all();
    return results.map(r => r.blocked);
  } catch (e) { return []; }
}

// Either one blocked the other — follows are off between them both ways.
async function eitherBlocked(env, a, b) {
  try {
    return !!await env.DB.prepare(
      "SELECT 1 FROM blocks WHERE (blocker = ? AND blocked = ?) OR (blocker = ? AND blocked = ?)")
      .bind(a, b, b, a).first();
  } catch (e) { return false; }
}

const REPORT_REASONS = { name: "Offensive name or picture", bio: "Offensive bio",
  spam: "Spam or fake account", harass: "Harassment", other: "Something else" };

// ---- open-data coverage (2026-11-18) ---------------------------------------
// The open dataset (migrations 187-190) beside the live one: Wikidata,
// Coasterpedia and OpenStreetMap, each stat tagged with its source. A coaster
// is backed by an open source when one links it, or it is a fair ride, which
// never came from RCDB. Numbers agree within 5%; dates at the coarser of the
// two precisions; text once case and punctuation are gone, or when one
// contains the other ("Mack" / "MACK Rides").
const OPEN_FIELDS = ["manu", "model", "type", "h", "s", "l", "inv", "dur", "opened", "closed"];
// Model names follow each source's own scheme ("Tivoli Large" / "Zierer
// Tivoli"), so they are shown but never queued as a mismatch to choose.
const OPEN_NO_PICK = { model: 1 };
// Fields the switch keeps from the current data whatever the open sources say:
// models, many of which Carter entered by hand (2026-11-19: "let's keep models
// in all instances because a lot of those were manual from me anyways").
const OPEN_KEEP = { model: 1 };
const openSquash = v => String(v).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
function openAgree(field, a, b) {
  if (field === "h" || field === "s" || field === "l" || field === "dur") {
    const x = +a, y = +b;
    if (!x || !y) return x === y;
    return Math.abs(x - y) / Math.max(x, y) <= 0.05;
  }
  if (field === "inv") return +a === +b;
  if (field === "opened" || field === "closed") {
    const x = String(a), y = String(b), n = Math.min(x.length, y.length);
    return x.slice(0, n) === y.slice(0, n);
  }
  const x = openSquash(a), y = openSquash(b);
  if (x === y || (x.length > 3 && y.length > 3 && (x.includes(y) || y.includes(x)))) return true;
  if (field === "manu") { const g = OPEN_MAKER_SAME.get(x); if (g && g === OPEN_MAKER_SAME.get(y)) return true; }
  return (field === "manu" || field === "type") && openNear(x, y);
}
// One company under its several names (renames, legal names, parents), so a
// maker spelled another way is not a mismatch. Arrow Development / Arrow
// Huss / Arrow Dynamics count as one (Carter, 2026-11-19: "arrow development
// and arrow dynamics are the same").
const OPEN_MAKER_SAME = new Map([
  // Keys as openSquash spells them: lower case, no accents, letters and digits only.
  ["arrowdynamics", "arrowdevelopment", "arrowhuss", "arrowdevelopmentcompany"],
  ["maurer", "maurerrides", "maurersohne", "maurersoehne", "maurerag"],
  ["ssworldwide", "sspowersports", "sansei", "sanseitechnologies", "sssansei", "sssanseitechnologies"],
  ["rockymountainconstruction", "rockymountaincoasters", "rmc"],
  ["philadelphiatobogganco", "philadelphiatoboggancoasters", "philadelphiatoboggancompany", "philadelphiatoboggancoastersinc", "ptc"],
  ["efmiler", "efmilerindustries", "efmilerindustriesinc", "milermanufacturing", "milercoastercompany", "milercoaster"],
  ["customcoastersinternational", "cci"], ["greatcoastersinternational", "gci"],
  ["gravitygroup", "thegravitygroup"], ["bolligermabillard", "bm"],
  ["zamperla", "antoniozamperla", "zamperlaspa"], ["intamin", "intaminag", "intaminamusementrides"],
  ["vekoma", "vekomarides", "vekomaridesmanufacturing", "vekomaridesmanufacturingbv"],
  ["mackrides", "mack", "mackridesgmbh"], ["dinncorporation", "dinn"], ["chancerides", "chancemorgan", "chance"],
  ["premierrides", "premier"], ["gerstlauer", "gerstlauerelektro", "gerstlauerametimesgmbh"],
  // Dynamic Structures' rides business became Dynamic Attractions (Carter, 2026-12-01: merge, 301).
  ["dynamicattractions", "dynamicstructures", "dynamicstructuresltd"],
].flatMap((names, i) => names.map(n => [n, i + 1])));
// Small typos ("Philidelphia", "Widsom") are the same name: an edit distance
// of at most 2 on names of 8+ letters.
function openNear(x, y) {
  if (x.length < 8 || y.length < 8 || Math.abs(x.length - y.length) > 2) return false;
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[y.length] <= 2;
}
const openBlank = v => v == null || v === "";

// The review page's reads. A table or column that is not there yet is an empty
// list; anything else (the database too busy) is tried once more, then thrown,
// so the page says it could not load. Every error used to read as "nothing", and
// "Added by riders: 0, all clear" hid 21 coasters (Carter, 2026-12-24).
function reviewQuery(env) {
  const run = (sql, b) => env.DB.prepare(sql).bind(...b).all().then(r => r.results || []);
  const gone = e => /no such (table|column)/i.test(String(e && e.message || e));
  return (sql, ...b) => run(sql, b).catch(e => gone(e) ? []
    : new Promise(ok => setTimeout(ok, 400)).then(() => run(sql, b)));
}

async function openTables(env) {
  const q = reviewQuery(env);
  const [cs, ps, links, facts, choices] = await Promise.all([
    env.DB.prepare("SELECT id, name, park, " + OPEN_FIELDS.join(", ") + " FROM coasters ORDER BY park, name").all().then(r => r.results),
    env.DB.prepare("SELECT * FROM parks").all().then(r => r.results),
    q("SELECT coaster_id, source, ref FROM open_links"),
    q("SELECT coaster_id, field, value, source, cites_rcdb FROM open_facts"),
    q("SELECT coaster_id, field, source, value FROM open_choices"),
  ]);
  const fair = new Set(ps.filter(p => +p.travel > 0).map(p => p.name));
  const linked = new Map();      // id -> {source: ref}
  for (const l of links) {
    if (!linked.has(l.coaster_id)) linked.set(l.coaster_id, {});
    linked.get(l.coaster_id)[l.source] = l.ref;
  }
  const open = new Map();        // id -> field -> {source: [value, citesRcdb]}
  for (const f of facts) {
    if (openBlank(f.value)) continue;
    if (!open.has(f.coaster_id)) open.set(f.coaster_id, {});
    const o = open.get(f.coaster_id);
    (o[f.field] = o[f.field] || {})[f.source] = [f.value, +f.cites_rcdb];
  }
  const chose = new Map();
  for (const c of choices) chose.set(c.coaster_id + "|" + c.field, [c.source, c.value]);
  const sources = [...new Set(links.map(l => l.source))].sort();
  return { cs, fair, linked, open, chose, sources };
}

// A field where the values disagree, and how it stands (2026-11-19):
//   null      no disagreement
//   'picked'  Carter chose a value, and that source still has it
//   'auto'    settled by the rule, with .use = the value the switch takes:
//             two or more open sources agree with each other -> theirs;
//             one open source a little off the site (numbers within 15%,
//             dates in the same year) -> the site's
//   'manual'  everything else: on /cutover's mismatch list
// Model names never count (each source names models its own way; models
// carry over anyway, OPEN_KEEP).
function openMismatchState(field, site, bySrc, choice) {
  if (OPEN_NO_PICK[field]) return null;
  const vals = [];
  if (!openBlank(site)) vals.push(["site", site]);
  for (const s in bySrc) vals.push([s, bySrc[s][0]]);
  let differ = false;
  for (let i = 0; i < vals.length && !differ; i++)
    for (let j = i + 1; j < vals.length; j++) if (!openAgree(field, vals[i][1], vals[j][1])) { differ = true; break; }
  if (!differ) return null;
  if (choice) {
    const now = choice[0] === "site" || choice[0] === "manual" ? site : (bySrc[choice[0]] || [])[0];
    if (String(now) === String(choice[1])) return { state: "picked", use: choice[1], by: choice[0] };
  }
  const opens = Object.keys(bySrc).map(s => [s, bySrc[s][0]]);
  if (opens.length >= 2 && opens.every(([, v]) => openAgree(field, opens[0][1], v)))
    return { state: "auto", use: opens[0][1], by: "sources agree" };
  if (opens.length === 1 && !openBlank(site)) {
    const v = opens[0][1];
    const num = field === "h" || field === "s" || field === "l" || field === "dur";
    if (num && +site && +v && Math.abs(+site - +v) / Math.max(+site, +v) <= 0.15) return { state: "auto", use: site, by: "small difference" };
    if ((field === "opened" || field === "closed") && String(site).slice(0, 4) === String(v).slice(0, 4)) return { state: "auto", use: site, by: "same year" };
  }
  return { state: "manual" };
}

// /cutover (2026-11-19): the one page for getting the open dataset ready to
// switch to. Four categories, each with a done/total that only goes up:
//   going    coasters going into the new dataset (an open source, a fair
//            ride, or kept by hand); done = nothing left to settle
//   changes  suggested links to approve or reject; done = decided
//   mismatch values that disagree; done = settled by the rule or picked
//   nosource coasters someone has ridden that no open source covers, from the
//            fixed starting list (open_launch_baseline); done = a source
//            found, or kept to enter by hand
// Stats no open source has carry over from the current data, marked
// with the source "manual", never RCDB (Carter chose that over blanks).
// Models always carry over.
async function getCutover(env) {
  const { cs, fair, linked, open, chose } = await openTables(env);
  const q = reviewQuery(env);
  const [rides, same, users, sugg, reviews, base, items] = await Promise.all([
    q("SELECT DISTINCT coaster_id, user_slug FROM rides"),
    q("SELECT coaster, ride FROM same_ride"),
    q("SELECT slug, name FROM users"),
    q("SELECT source, ref, coaster_id, score, reason FROM open_suggestions"),
    q("SELECT kind, source, ref, coaster_id, decision, at FROM open_reviews"),
    q("SELECT coaster_id, riders FROM open_launch_baseline"),
    q("SELECT source, ref, name, park FROM open_items"),
  ]);
  const byId = new Map(cs.map(c => [c.id, c]));
  const uname = new Map(users.map(u => [u.slug, u.name || u.slug]));
  const home = new Map(same.map(s => [s.coaster, s.ride]));
  const riders = new Map();
  for (const r of rides) {
    const g = home.get(r.coaster_id) || r.coaster_id;
    if (!riders.has(g)) riders.set(g, new Set());
    riders.get(g).add(r.user_slug);
  }
  const ridersOf = id => [...(riders.get(home.get(id) || id) || [])];
  const item = new Map(items.map(i => [i.source + "|" + i.ref, i]));
  const mrev = new Map(reviews.filter(r => r.kind === "match").map(r => [r.source + "|" + r.ref + "|" + r.coaster_id, r]));
  const keep = new Map(reviews.filter(r => r.kind === "coaster").map(r => [r.coaster_id, r.decision]));

  // 2. Changes: suggested links, pending and decided.
  const pendingSugg = sugg.filter(s => !mrev.has(s.source + "|" + s.ref + "|" + s.coaster_id) && byId.has(s.coaster_id));
  const pendingBy = new Map();
  for (const s of pendingSugg) pendingBy.set(s.coaster_id, (pendingBy.get(s.coaster_id) || 0) + 1);
  const rf = {};
  for (const f of await q("SELECT r.source, r.ref, r.field, r.value FROM open_record_facts r JOIN open_suggestions s ON s.source = r.source AND s.ref = r.ref"))
    (rf[f.source + "|" + f.ref] = rf[f.source + "|" + f.ref] || {})[f.field] = f.value;
  const SHOWF = ["manu", "h", "s", "l", "inv", "opened", "closed"];
  const pick = (c, fs) => { const o = {}; for (const f of fs) if (!openBlank(c[f])) o[f] = c[f]; return o; };
  const changes = pendingSugg.map(s => {
    const c = byId.get(s.coaster_id), it = item.get(s.source + "|" + s.ref) || {};
    return { source: s.source, ref: s.ref, coaster_id: s.coaster_id, score: s.score, reason: s.reason,
             name: c.name, park: c.park, closed: c.closed || null, recName: it.name || null, recPark: it.park || null,
             site: pick(c, SHOWF), facts: rf[s.source + "|" + s.ref] || {},
             newName: (chose.get(c.id + "|name") || [])[1] || null };
  // Coasterpedia first, then Wikidata, then OSM (Carter, 2026-11-19: the
  // Coasterpedia ones "are more accurate"); strongest first within each.
  }).sort((a, b) => (OPEN_SOURCE_ORDER[a.source] ?? 99) - (OPEN_SOURCE_ORDER[b.source] ?? 99) || b.score - a.score || a.park.localeCompare(b.park));
  const decided = reviews.filter(r => r.kind === "match").map(r => {
    const c = byId.get(r.coaster_id) || {}, it = item.get(r.source + "|" + r.ref) || {};
    return { source: r.source, ref: r.ref, coaster_id: r.coaster_id, decision: r.decision, at: r.at, name: c.name, park: c.park, recName: it.name || null };
  });

  // 1, 3, 4 walk the coasters once.
  const going = [], mism = [], nosource = [], leaveOut = [];
  let mTotal = 0, mDone = 0, gDone = 0, unverified = 0;
  const baseIds = new Map(base.map(b => [b.coaster_id, b.riders]));
  for (const c of cs) {
    const o = open.get(c.id) || {}, ls = Object.keys(linked.get(c.id) || {}), isFair = fair.has(c.park);
    const hasOpen = ls.length > 0 || isFair, kept = keep.get(c.id) === "keep";
    let manual = 0, gaps = 0;
    for (const f of OPEN_FIELDS) {
      const src = o[f] || {};
      const st = openMismatchState(f, c[f], src, chose.get(c.id + "|" + f));
      if (st) {
        mTotal++;
        if (st.state !== "manual") mDone++;
        else manual++;
        if (st.state !== null) mism.push({ id: c.id, name: c.name, park: c.park, field: f, site: openBlank(c[f]) ? null : c[f],
          src: Object.fromEntries(Object.entries(src).map(([s, v]) => [s, v[0]])), state: st.state, use: st.use ?? null, by: st.by || null });
      }
      // A 'manual' value in the new dataset: the current one carried over
      // because no open source has it, or the current one chosen by hand.
      const ch = chose.get(c.id + "|" + f);
      if (!OPEN_KEEP[f] && !isFair && !openBlank(c[f]) && ((!ch && !Object.values(src).some(v => !v[1])) || (ch && (ch[0] === "manual" || ch[0] === "site")))) gaps++;
    }
    if (hasOpen || kept) {
      const pend = pendingBy.get(c.id) || 0;
      const ready = !manual && !pend;
      if (ready) gDone++;
      if (gaps) unverified += gaps;
      going.push({ id: c.id, name: c.name, park: c.park, closed: c.closed || null, sources: ls, fair: isFair ? 1 : 0, kept: kept && !hasOpen ? 1 : 0,
                   ready: ready ? 1 : 0, manual, pending: pend, gaps });
    }
    if (baseIds.has(c.id)) {
      const rs = ridersOf(c.id);
      nosource.push({ id: c.id, name: c.name, park: c.park, closed: c.closed || null, riders: rs.length || baseIds.get(c.id),
                      who: rs.map(s => uname.get(s) || s).sort(), sources: ls, kept: kept ? 1 : 0, done: hasOpen || kept ? 1 : 0,
                      pending: pendingBy.get(c.id) || 0 });
    } else if (!hasOpen && !kept && !ridersOf(c.id).length) {
      leaveOut.push({ id: c.id, name: c.name, park: c.park, closed: c.closed || null, pending: pendingBy.get(c.id) || 0,
                      decision: keep.get(c.id) || null });
    }
  }
  const nsDone = nosource.filter(r => r.done).length;

  // 5. Names (2026-11-19, the last step before the switch): every linked
  // coaster whose source calls it something else, to keep ours or take
  // theirs. Not listed: the same name once spelled alike, or a source name
  // ours already contains ("YoY" in "YoY - Chill", "Wildcat" in "Wildcat
  // (Old)"), so racing sides, "(Old)" and years never come up.
  const names = [];
  for (const c of cs) {
    const ls = linked.get(c.id);
    if (!ls) continue;
    // A leading "The" is not a different name: the site leaves it off.
    const nsq = s => openSquash(String(s).replace(/^\s*the\s+/i, ""));
    const ours = nsq(c.name), seen = new Set(), opts = [];
    for (const s of Object.keys(ls).sort((a, b) => (OPEN_SOURCE_ORDER[a] ?? 99) - (OPEN_SOURCE_ORDER[b] ?? 99))) {
      const n = (item.get(s + "|" + ls[s]) || {}).name;
      if (!n || /^Q\d+$/.test(n)) continue;
      const k = nsq(n);
      if (!k || k === ours || ours.includes(k) || seen.has(k)) continue;
      seen.add(k); opts.push({ source: s, name: n });
    }
    if (!opts.length) continue;
    const ch = chose.get(c.id + "|name");
    names.push({ id: c.id, name: c.name, park: c.park, closed: c.closed || null, options: opts, pick: ch ? ch[1] : null, by: ch ? ch[0] : null });
  }
  names.sort((a, b) => a.park.localeCompare(b.park) || a.name.localeCompare(b.name));

  return {
    tracker: {
      going: { done: gDone, total: going.length },
      changes: { done: decided.length, total: decided.length + changes.length },
      mismatch: { done: mDone, total: mTotal },
      nosource: { done: nsDone, total: nosource.length },
      names: { done: names.filter(n => n.pick).length, total: names.length },
    },
    unverified, fields: OPEN_FIELDS,
    going, changes, decided, mismatches: mism, nosource, leaveOut, names,
  };
}

// THE SWITCH (2026-11-19). Makes the open dataset the live one, once, from the
// "Switch" panel on /cutover (admins). dry = true answers with what it would
// do and writes nothing. Carter's rules for it:
//   - Removed: coasters with no open source that nobody has ridden, unless
//     kept (the "Not ridden: leaving out" list). Never a ridden one.
//   - Stats only RCDB had go BLANK (height, speed, length, inversions,
//     duration, maker, exact opening date): "start using rcdb as a backup to
//     see what rides have no stats". Kept as they are: model (often entered
//     by hand), steel/wood, closing date and opening year (blanking those
//     would make closed rides look open and break Under construction).
//   - A value comes from, in order: Carter's pick; the open sources
//     (Coasterpedia, then Wikidata, then OSM), where the current value is
//     kept if it already agrees within the 5% rule (so nothing churns by a
//     rounding), else the source's; fair rides keep theirs (never RCDB).
//   - Names: his pick in step 5, the old name filed as a former name.
//   - Parks left with no coasters are hidden (deleted; kept in the backup).
// Everything as it was goes into coasters_rcdb_backup / parks_rcdb_backup and
// friends first: RCDB is the backup, and migrations/194 restores from it.
// Where each live value came from lands in coaster_sources.
const CUTOVER_BLANK = ["h", "s", "l", "inv", "dur", "manu", "opened"];
const precOf = v => { const n = String(v || "").length; return n >= 10 ? "day" : n === 7 ? "month" : n === 4 ? "year" : null; };
async function runCutover(env, acct, dry) {
  const backed = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'coasters_rcdb_backup'").first();
  if (backed) return err(409, "already switched (coasters_rcdb_backup exists); migrations/194 undoes it");
  const cut = await getCutover(env);
  const removeIds = new Set(cut.leaveOut.map(r => r.id));
  const { cs, fair, open, chose } = await openTables(env);
  const full = new Map((await env.DB.prepare("SELECT * FROM coasters").all()).results.map(c => [c.id, c]));
  const factPrec = new Map((await env.DB.prepare("SELECT coaster_id, field, source, prec FROM open_facts WHERE field IN ('opened', 'closed')").all())
    .results.map(r => [r.coaster_id + "|" + r.field + "|" + r.source, r.prec]));
  const SRC_ORDER = ["coasterpedia", "wikidata", "osm"];
  const updates = [], sources = [], renames = [], collisions = [];
  const stat = { removed: removeIds.size, blanked: {}, changed: {}, kept: {}, renamed: 0 };
  for (const f of OPEN_FIELDS) { stat.blanked[f] = 0; stat.changed[f] = 0; stat.kept[f] = 0; }
  const taken = new Set(cs.filter(c => !removeIds.has(c.id)).map(c => openSquash(c.name) + "|" + c.park));
  for (const c of cs) {
    if (removeIds.has(c.id)) continue;
    const row = full.get(c.id), o = open.get(c.id) || {}, set = {};
    for (const f of OPEN_FIELDS) {
      const cur = row[f], ch = chose.get(c.id + "|" + f);
      let val = cur, src = "manual", ref = null, prec;
      if (ch) { val = ch[1]; src = ch[0] === "site" ? "manual" : ch[0]; prec = precOf(val); }
      else if (CUTOVER_BLANK.includes(f)) {
        const bySrc = o[f] || {};
        const s = SRC_ORDER.find(k => bySrc[k]);
        if (fair.has(c.park)) { src = "fair"; }
        else if (s) {
          src = s;
          if (openBlank(cur) || !openAgree(f, cur, bySrc[s][0])) {
            val = bySrc[s][0];
            prec = factPrec.get(c.id + "|" + f + "|" + s) || precOf(val);
          }
        } else { val = null; src = null; }
      }
      if (src === null) { if (!openBlank(cur)) stat.blanked[f]++; }
      else if (String(val ?? "") !== String(cur ?? "")) stat.changed[f]++;
      else stat.kept[f]++;
      if (String(val ?? "") !== String(cur ?? "")) {
        const num = f === "h" || f === "s" || f === "l" || f === "inv" || f === "dur";
        set[f] = val == null || val === "" ? null : num ? +val : String(val);
        if (f === "opened") set.openedPrec = set[f] == null ? null : (prec || precOf(set[f]));
        if (f === "closed") set.closedPrec = set[f] == null ? null : (prec || precOf(set[f]));
      }
      if (src && !openBlank(val)) sources.push([c.id, f, src, ref]);
    }
    const nm = chose.get(c.id + "|name");
    if (nm && nm[1] && nm[1] !== row.name) {
      const key = openSquash(nm[1]) + "|" + c.park;
      if (taken.has(key) && openSquash(nm[1]) !== openSquash(row.name)) collisions.push({ id: c.id, from: row.name, to: nm[1], park: c.park });
      else { set.name = nm[1]; renames.push([c.id, row.name, nm[1]]); taken.add(key); stat.renamed++; }
    }
    if (Object.keys(set).length) updates.push([c.id, set]);
  }
  // Parks left with nothing on them.
  const keepParks = new Set(cs.filter(c => !removeIds.has(c.id)).map(c => c.park));
  const allParks = (await env.DB.prepare("SELECT name FROM parks").all()).results.map(p => p.name);
  const hideParks = allParks.filter(p => !keepParks.has(p));
  stat.parksHidden = hideParks.length;
  stat.coastersAfter = cs.length - removeIds.size;
  stat.updated = updates.length;
  stat.collisions = collisions;
  if (dry) return json({ dry: true, ...stat, removedList: cut.leaveOut.map(r => r.name + " (" + r.park + ")"), hiddenParks: hideParks });

  // 1. The backup: every table the switch touches, as it is now.
  const backup = ["coasters", "parks", "coaster_aliases", "same_ride", "clone_members", "rankings", "rider_category_members", "category_skipped", "model_skipped"];
  for (const t of backup) {
    try { await env.DB.prepare("CREATE TABLE " + t + "_rcdb_backup AS SELECT * FROM " + t).run(); } catch (e) { /* table not on this deployment */ }
  }
  // 2. Where every live value comes from.
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS coaster_sources (coaster_id INTEGER NOT NULL, field TEXT NOT NULL, source TEXT NOT NULL, ref TEXT, PRIMARY KEY (coaster_id, field))").run();
  const linkRef = new Map();
  for (const l of (await env.DB.prepare("SELECT coaster_id, source, ref FROM open_links").all()).results) linkRef.set(l.coaster_id + "|" + l.source, l.ref);
  const run = async stmts => { for (let i = 0; i < stmts.length; i += 200) await env.DB.batch(stmts.slice(i, i + 200)); };
  await run(sources.map(([id, f, s]) => env.DB.prepare("INSERT OR REPLACE INTO coaster_sources (coaster_id, field, source, ref) VALUES (?, ?, ?, ?)").bind(id, f, s, linkRef.get(id + "|" + s) || null)));
  // 3. The values.
  await run(updates.map(([id, set]) => {
    const cols = Object.keys(set);
    return env.DB.prepare("UPDATE coasters SET " + cols.map(k => k + " = ?").join(", ") + " WHERE id = ?").bind(...cols.map(k => set[k]), id);
  }));
  // 4. Renames keep the old name as a former name, so old links and lists still find it.
  await run(renames.filter(([, from]) => !placeholderName(from)).map(([id, from]) => env.DB.prepare("INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (?, ?, 'cutover', ?)").bind(id, from, new Date().toISOString().slice(0, 10))));
  // 5. The removed coasters, and every row keyed by them.
  const ids = [...removeIds];
  const del = [];
  for (const id of ids) {
    del.push(env.DB.prepare("DELETE FROM coasters WHERE id = ?").bind(id));
    del.push(env.DB.prepare("DELETE FROM coaster_aliases WHERE coaster_id = ?").bind(id));
  }
  await run(del);
  for (const [t, col] of KEYED_BY_COASTER) {
    try { await run(ids.map(id => env.DB.prepare("DELETE FROM " + t + " WHERE " + col + " = ?").bind(id))); } catch (e) {}
  }
  await tidySameRide(env);
  // 6. Parks with nothing left.
  await run(hideParks.map(p => env.DB.prepare("DELETE FROM parks WHERE name = ? AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = ?)").bind(p, p)));
  return json({ dry: false, ...stat });
}

// ---- after the switch (2026-11-19) -----------------------------------------
// /cutover became the ongoing review page: what the open sources have that the
// live site does not, filled every Monday by the open-data refresh (Carter:
// "when we run the weekly cron give me a list of new things to review and
// add/not add to the site"). Unlike before the switch, approving here writes
// to the LIVE coasters. Lists:
//   gaps     a stat the site has blank and an open source now has
//   changed  a stat where the best open source now says something else
//   matches  suggested links (approving one brings its stats into gaps/changed)
//   adds     coasters the sources have at our parks that are not on the site
//   nosource coasters with stats still blank and no open source for them
// Skipped values are remembered (open_reviews kind 'value'), so a value comes
// back only if the source changes it.
async function getPostLaunch(env) {
  const { cs, linked, open } = await openTables(env);
  const q = reviewQuery(env);
  const [srcRows, reviews, adds, rides, same, items, cut] = await Promise.all([
    q("SELECT coaster_id, field, source FROM coaster_sources"),
    q("SELECT kind, source, ref, coaster_id, decision, note FROM open_reviews WHERE kind IN ('value', 'add', 'park')"),
    q("SELECT park, name, status, refs FROM open_adds ORDER BY park, name"),
    q("SELECT DISTINCT coaster_id, user_slug FROM rides"),
    q("SELECT coaster, ride FROM same_ride"),
    q("SELECT source, ref, name FROM open_items"),
    getCutover(env),
  ]);
  const liveSrc = new Map(srcRows.map(r => [r.coaster_id + "|" + r.field, r.source]));
  const skipped = new Set(reviews.filter(r => r.kind === "value").map(r => r.coaster_id + "|" + r.source + "|" + r.ref));
  // A ride left off because the source had it in storage (decision 'storage',
  // migration 298) stays off only while the source still says the same thing:
  // its note is the source's status/closed/opened/fate/section as they stood,
  // and once a re-import changes them it is up for review again (Carter,
  // 2026-12-01: "just want to get it back if status changes on coasterpedia").
  const stored = reviews.filter(r => r.kind === "add" && r.decision === "storage");
  const nowFp = new Map();
  if (stored.length) {
    const raw = await q("SELECT r.source, r.ref, r.k, r.v FROM open_raw r JOIN open_reviews o ON o.kind = 'add' AND o.decision = 'storage' AND o.source = r.source AND o.ref = r.ref WHERE r.k IN ('closed','fate','opened','section','status') ORDER BY r.k");
    for (const x of raw) { const k = x.source + "|" + x.ref; nowFp.set(k, (nowFp.has(k) ? nowFp.get(k) + "|" : "") + x.k + "=" + (x.v == null ? "" : x.v)); }
  }
  const addDone = new Set(reviews.filter(r => r.kind === "add" && (r.decision !== "storage" || (nowFp.get(r.source + "|" + r.ref) || "") === (r.note || ""))).map(r => r.source + "|" + String(r.ref).replace(/#+$/, "")));
  const home = new Map(same.map(s => [s.coaster, s.ride]));
  const riders = new Map();
  for (const r of rides) { const g = home.get(r.coaster_id) || r.coaster_id; riders.set(g, (riders.get(g) || 0) + 1); }
  const ORDER = Object.keys(OPEN_SOURCE_ORDER).sort((a, b) => OPEN_SOURCE_ORDER[a] - OPEN_SOURCE_ORDER[b]);
  const gaps = [], changed = [], nosource = [];
  for (const c of cs) {
    const o = open.get(c.id) || {}, missing = [];
    for (const f of CUTOVER_BLANK) {
      const bySrc = o[f] || {}, s = ORDER.find(k => bySrc[k]);
      if (openBlank(c[f])) {
        if (s && !skipped.has(c.id + "|" + s + "|" + f + "|" + bySrc[s][0])) gaps.push({ id: c.id, name: c.name, park: c.park, field: f, source: s, value: bySrc[s][0] });
        else if (!s) missing.push(f);
      } else if (s && !openAgree(f, c[f], bySrc[s][0]) && liveSrc.get(c.id + "|" + f) !== s
                 && !skipped.has(c.id + "|" + s + "|" + f + "|" + bySrc[s][0])) {
        changed.push({ id: c.id, name: c.name, park: c.park, field: f, live: c[f], liveSource: liveSrc.get(c.id + "|" + f) || "manual", source: s, value: bySrc[s][0] });
      }
    }
    // bare: nothing but a name (no maker, opening date or stats). Opa sat like
    // that unseen, 0 riders under the riders-first filter (Carter, 2026-11-30).
    if (missing.length) nosource.push({ id: c.id, name: c.name, park: c.park, closed: c.closed || null, missing,
      bare: missing.length === CUTOVER_BLANK.length ? 1 : 0,
      riders: riders.get(home.get(c.id) || c.id) || 0, sources: Object.keys(linked.get(c.id) || {}) });
  }
  nosource.sort((a, b) => b.riders - a.riders || b.missing.length - a.missing.length || a.park.localeCompare(b.park));
  // Coasters to add: not decided yet, and not already on the site under that name.
  const here = new Set(cs.map(c => openSquash(c.name) + "|" + c.park));
  const item = new Map(items.map(i => [i.source + "|" + i.ref, i.name]));
  // Travelling fairs are flagged: Carter brings traditional parks in first.
  const fairPark = new Set((await q("SELECT name FROM parks WHERE travel > 0")).map(p => p.name));
  const addList = adds.map(a => ({ ...a, fair: fairPark.has(a.park) ? 1 : 0, refs: JSON.parse(a.refs || "[]").map(r => ({ ...r, name: item.get(r.source + "|" + r.ref) || null })) }))
    .filter(a => a.refs.length && // Trailing "#"s dropped on both sides: an empty table cell made the same row's
    // ref grow or lose them between refreshes, so a reject never stuck ("Ride Name
    // Here" at Pavilion Park, rejected five times; Carter, 2026-12-14).
    !addDone.has(a.refs[0].source + "|" + String(a.refs[0].ref).replace(/#+$/, "")) && !here.has(openSquash(a.name) + "|" + a.park));
  // Parks not on the site, with their coasters, for Carter to check first.
  const parkDone = new Set(reviews.filter(r => r.kind === "park").map(r => r.ref));
  const parkNames = new Set((await q("SELECT name FROM parks")).map(p => p.name.toLowerCase()));
  const newParks = (await q("SELECT k, park, lat, lon, region, coasters FROM open_new_parks")).filter(p => !parkDone.has(p.k))
    .map(p => ({ ...p, taken: parkNames.has(p.park.toLowerCase()) ? 1 : 0, coasters: JSON.parse(p.coasters || "[]")
      .map(c => ({ ...c, refs: c.refs.map(r => ({ ...r, name: item.get(r.source + "|" + r.ref) || null })) })) }));
  // OpenStreetMap alone never brings a coaster or park in (Carter, 2026-11-25:
  // "so variable. only use it to add stats to coasters added via other means"):
  // a coaster only OSM knows is left off; with another source, OSM's stats still ride along.
  const notOsmOnly = refs => (refs || []).some(r => r.source !== "osm");
  // What the sources say about each one (maker, type, height ...), so a ride
  // nobody has heard of can be judged at a glance (Carter, 2026-11-25). The
  // first source in OPEN_SOURCE_ORDER with a value wins.
  const rf = await q("SELECT source, ref, field, value FROM open_record_facts WHERE value IS NOT NULL AND value <> '' AND field IN ('manu','model','type','h','s','l','inv','opened','closed')");
  const factBy = new Map();
  for (const f of rf) { const k = f.source + "|" + f.ref; if (!factBy.has(k)) factBy.set(k, {}); factBy.get(k)[f.field] = f.value; }
  const factsOf = refs => {
    const o = {};
    for (const r of (refs || []).slice().sort((a, b) => (OPEN_SOURCE_ORDER[a.source] ?? 99) - (OPEN_SOURCE_ORDER[b.source] ?? 99))) {
      const f = factBy.get(r.source + "|" + r.ref) || {};
      for (const k in f) if (o[k] == null) o[k] = f[k];
    }
    return o;
  };
  const adds2 = addList.filter(a => notOsmOnly(a.refs)).map(a => ({ ...a, facts: factsOf(a.refs) }));
  const parks2 = newParks.map(p => ({ ...p, coasters: p.coasters.filter(c => notOsmOnly(c.refs)).map(c => ({ ...c, facts: factsOf(c.refs) })) })).filter(p => p.coasters.length);
  const models = await getModelSuggestions(env, cs, linked, id => riders.get(home.get(id) || id) || 0);
  // Every model each maker on the Models tab already uses, most-used first, to
  // pick from (Carter, 2026-11-26: "show all models that other coasters from
  // that manufacturer use so i can match more easily").
  const makerModels = {};
  const wantMakers = new Set(models.map(m => m.manu).filter(Boolean));
  for (const c of cs) if (c.manu && c.model && wantMakers.has(c.manu)) { const m = makerModels[c.manu] || (makerModels[c.manu] = {}); m[c.model] = (m[c.model] || 0) + 1; }
  for (const k in makerModels) makerModels[k] = Object.entries(makerModels[k]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([model, n]) => ({ model, n }));
  const riderAdds = await getRiderAdds(env, rides);
  const recent = await getRecentAdds(env).catch(() => []);
  return { fields: OPEN_FIELDS, gaps, changed, matches: cut.changes, decided: cut.decided, adds: adds2, nosource, newParks: parks2, models, makerModels, riderAdds, recent,
           counts: { gaps: gaps.length, changed: changed.length, matches: cut.changes.length,
                     // Every one still to decide, closed ones too (Carter, 2026-11-25).
                     adds: adds2.length, newParks: parks2.length, nosource: nosource.length, models: models.length,
                     riderAdds: riderAdds.length } };
}

// The ten newest coasters, however they came in, each linked to its page, to
// look over after approving (Carter, 2026-12-13). It began that day as a
// 30-day tab with a rider count per row, which read millions of rows (rides
// has no coaster_id index) and made the page crawl; then "just show recent 10".
async function getRecentAdds(env) {
  const rows = (await env.DB.prepare(
    "SELECT a.at, a.actor, json_extract(a.detail, '$.via') AS via, c.id, c.name, c.park " +
    "FROM activity a JOIN coasters c ON c.id = json_extract(a.detail, '$.id') " +
    "WHERE a.kind = 'coaster_added' ORDER BY a.at DESC, a.id DESC LIMIT 30").all()).results || [];
  const seen = new Set();
  return rows.filter(r => !seen.has(r.id) && seen.add(r.id)).slice(0, 10);
}

// Coasters riders put on the list themselves with Add (Carter, 2026-12-02: "a
// tab on sources review where I see rides added by users and I have the
// option to 'approve'/leave it or reject it"). An add since November by anyone
// who is not an admin, still on the site, not yet decided. Adds made before
// the activity row named who (actor NULL until 2026-12-02) count when the
// coaster has no open-source link — every migration and review-page add has
// one — and is not at a travelling operator (the fair imports). Decisions live
// in rider_add_reviews; "reject" is recorded after the page deletes the row.
// rides: every {coaster_id, user_slug} pair, which the page has already read (a
// lookup per coaster here read the whole rides table each time).
async function getRiderAdds(env, rides) {
  const q = reviewQuery(env), list = await riderAddRows(env);
  const had = new Map(list.map(r => [r.id, []]));
  for (const r of rides) { const l = had.get(r.coaster_id); if (l) l.push(r.user_slug); }
  // The park's other coasters with their former names, for the Merge button's
  // pick list ("Mic doogans motocoaster" is Lost Mine Mayhem's old name).
  const parks = [...new Set(list.map(r => r.park).filter(Boolean))].slice(0, 80), at = {};
  if (parks.length) for (const c of await q(
    "SELECT c.id, c.name, c.park, c.closed, (SELECT group_concat(a.former_name, '|') FROM coaster_aliases a WHERE a.coaster_id = c.id) AS aka " +
    "FROM coasters c WHERE c.park IN (" + parks.map(() => "?").join(",") + ") ORDER BY c.name", ...parks))
    (at[c.park] = at[c.park] || []).push({ id: c.id, name: c.name, closed: c.closed, aka: c.aka ? String(c.aka).split("|") : [] });
  const asked = {};
  // Waiting on its rider's answer: off the list until they say, or say they aren't sure
  // (Carter, 2026-12-28: "Remove from data review").
  const waiting = new Set();
  for (const a of await q("SELECT user_slug, coaster_id, answer, answered_at FROM place_asks").catch(() => [])) {
    if (!a.answered_at) { if ((had.get(a.coaster_id) || []).includes(a.user_slug)) waiting.add(a.coaster_id); }
    else if (!a.answer) (asked[a.coaster_id] = asked[a.coaster_id] || []).push(a.user_slug);
  }
  return list.filter(r => !waiting.has(r.id)).map(r => ({ ...r, asked: asked[r.id], riders: had.get(r.id), same: (at[r.park] || []).filter(c => c.id !== r.id) }));
}
// The undecided adds themselves; also what the number on an admin's picture counts.
async function riderAddRows(env) {
  const q = reviewQuery(env);
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS rider_add_reviews (coaster_id INTEGER PRIMARY KEY, decision TEXT NOT NULL, by TEXT, at TEXT)").run().catch(() => {});
  const admins = (await q("SELECT slug FROM accounts WHERE is_admin = 1 AND slug IS NOT NULL")).map(r => r.slug);
  const rows = await q(
    "SELECT a.at, a.actor, c.id, c.name, c.park, c.type, c.manu, c.model, c.h, c.s, c.l, c.inv, c.opened, c.closed " +
    "FROM activity a JOIN coasters c ON c.id = json_extract(a.detail, '$.id') " +
    "WHERE a.kind = 'coaster_added' AND a.at >= '2026-11-01' " +
    // Coasters added by a migration (Carter's screenshots) carry detail.via =
    // 'sql' and are not riders' adds (Carter, 2026-12-11).
    "AND json_extract(a.detail, '$.via') IS NULL " +
    "AND NOT EXISTS (SELECT 1 FROM rider_add_reviews v WHERE v.coaster_id = c.id) " +
    // Unnamed adds only from 1 December (Pacific): before that, unnamed adds
    // were mostly migrations of Carter's screenshots, already reviewed.
    "AND (a.actor IS NOT NULL OR (a.at >= '2026-12-01T08:00' AND NOT EXISTS (SELECT 1 FROM open_links l WHERE l.coaster_id = c.id) " +
    "AND NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = c.park AND p.travel > 0))) " +
    "ORDER BY a.at DESC LIMIT 500");
  const seen = new Set();
  return rows.filter(r => !(r.actor && admins.includes(r.actor)) && !seen.has(r.id) && seen.add(r.id));
}

// Models to suggest (Carter, 2026-11-25: "what other coasters don't have
// models assigned that you can locate, or at least estimate? ... a review
// setup for them"). For each coaster with no model: the model a source names
// (Coasterpedia's product, English Wikipedia's model, German Wikipedia's
// Modell), put in the site's form — the maker's prefix in front, as every
// model reads since 230 ("Cyclon Coaster" -> "SBF Visa Cyclon Coaster") —
// and matched to a model already on the site where one fits; else, an
// estimate: the model of a coaster by the same maker with the same height and
// length (within 1.5 ft / 2%). Decided ones (open_reviews kind 'model') stay gone.
async function getModelSuggestions(env, cs, linked, ridersOf) {
  const q = reviewQuery(env);
  const [raw, done, mine] = await Promise.all([
    // Only the records our coasters link to, each looked up by its key (19,000
    // rows read). Asking open_raw by source and k read most of its ~960,000 rows
    // on every load of the page, enough to overload the database (2026-12-24).
    q("SELECT r.source, r.ref, r.v FROM open_links l CROSS JOIN open_raw r ON r.source = l.source AND r.ref = l.ref " +
      "AND r.k = CASE l.source WHEN 'coasterpedia' THEN 'product' WHEN 'enwiki' THEN 'model' ELSE 'modell' END " +
      "WHERE l.source IN ('coasterpedia', 'enwiki', 'dewiki')"),
    q("SELECT ref, at FROM open_reviews WHERE kind = 'model'"),
    // Claude's own picks (model_suggestions, 2026-12-04: "update models as you
    // think and list those on the sources review model page ... to make
    // everything consistent"), for blank models and for ones that differ from
    // the rest of the maker's. No table yet: none, and the sources' still show.
    q("SELECT coaster_id, model, why, at FROM model_suggestions"),
  ]);
  const skip = new Set(done.map(d => String(d.ref)));
  const decidedAt = new Map(done.map(d => [String(d.ref), d.at || ""]));
  const said = new Map(raw.map(r => [r.source + "|" + r.ref, r.v]));
  const norm = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  // Each maker's models, and the prefix its models share ("B&M", "SBF Visa").
  const byMaker = new Map();
  for (const c of cs) if (c.manu && c.model) { const m = byMaker.get(c.manu) || new Map(); m.set(c.model, (m.get(c.model) || 0) + 1); byMaker.set(c.manu, m); }
  const prefixOf = (manu) => {
    const ms = [...((byMaker.get(manu) || new Map()).keys())];
    if (!ms.length) return manu;
    const count = new Map();
    for (const m of ms) { const w = m.split(" "); for (let k = 1; k <= Math.min(3, w.length - 1); k++) { const p = w.slice(0, k).join(" "); count.set(p, (count.get(p) || 0) + 1); } }
    let best = null, bestN = 0;
    for (const [p, n] of count) if (n >= ms.length / 2 && (n > bestN || (n === bestN && p.length > best.length))) { best = p; bestN = n; }
    return best || manu;
  };
  const prefixes = new Map();
  const out = [];
  const byId = new Map(cs.map(c => [c.id, c]));
  const allModels = new Set(cs.map(c => c.model).filter(Boolean));
  const picked = new Set();
  for (const s of mine) {
    const c = byId.get(s.coaster_id);
    // Gone once the coaster has it, or once decided after the pick was made.
    if (!c || c.model === s.model || (decidedAt.get(String(c.id)) || "") >= (s.at || "")) continue;
    picked.add(c.id);
    out.push({ id: c.id, name: c.name, park: c.park, manu: c.manu || null, suggest: s.model, existing: allModels.has(s.model) ? 1 : 0,
               from: /^Guess: /.test(s.why || "") ? "Claude’s guess: " + s.why.slice(7) : "Claude: " + (s.why || "matches the manufacturer's other coasters"), now: c.model || null, mine: 1, closed: c.closed || null, riders: ridersOf ? ridersOf(c.id) : 0 });
  }
  for (const c of cs) {
    if (c.model || skip.has(String(c.id)) || picked.has(c.id)) continue;
    const L = linked.get(c.id) || {};
    let from = null, val = null;
    for (const [src, label] of [["coasterpedia", "Coasterpedia product"], ["enwiki", "Wikipedia model"], ["dewiki", "German Wikipedia model"]]) {
      for (const ref of (Array.isArray(L[src]) ? L[src] : L[src] ? [L[src]] : [])) {
        const v = said.get(src + "|" + ref);
        if (v && String(v).trim() && !/^(custom|unknown|n\/a|-)$/i.test(String(v).trim())) { val = String(v).replace(/\s+/g, " ").trim().slice(0, 80); from = label + ' "' + val + '"'; break; }
      }
      if (val) break;
    }
    let suggest = null, existing = false;
    if (val) {
      const models = [...((byMaker.get(c.manu) || new Map()).keys())];
      const pre = c.manu ? (prefixes.get(c.manu) || prefixes.set(c.manu, prefixOf(c.manu)).get(c.manu)) : "";
      const want = norm(val), wantP = norm(pre + " " + val);
      const hit = models.find(m => norm(m) === wantP || norm(m) === want) || models.find(m => norm(m).endsWith(" " + want));
      if (hit) { suggest = hit; existing = true; }
      else suggest = (pre && !norm(val).startsWith(norm(pre)) ? pre + " " : "") + val;
    } else if (c.manu && c.h && c.l) {
      const twin = cs.find(o => o.id !== c.id && o.manu === c.manu && o.model && o.h && o.l && Math.abs(o.h - c.h) <= 1.5 && Math.abs(o.l - c.l) <= c.l * 0.02);
      if (twin) { suggest = twin.model; existing = true; from = "Estimate: same height and length as " + twin.name + " (" + twin.park + ")"; }
    }
    if (suggest) out.push({ id: c.id, name: c.name, park: c.park, manu: c.manu || null, suggest, existing: existing ? 1 : 0, from, closed: c.closed || null, riders: ridersOf ? ridersOf(c.id) : 0 });
  }
  // Most-ridden first (Carter, 2026-11-26: "sort by number of riders").
  out.sort((a, b) => b.riders - a.riders || (a.manu || "~").localeCompare(b.manu || "~") || a.suggest.localeCompare(b.suggest) || a.name.localeCompare(b.name));
  return out;
}

// /sources (2026-11-19): where every stat on the site comes from, live.
// coaster_sources says, per coaster and field, which source supplied the value
// shown (written by the switch and by every approval since). "manual" is a
// value kept from before or typed by hand; Carter means to give those an
// official park page as their source later.
async function getSourcesSummary(env) {
  const q = (sql) => env.DB.prepare(sql).all().then(r => r.results).catch(() => []);
  const [byField, coasters, links, refreshed] = await Promise.all([
    q("SELECT s.field, s.source, COUNT(*) AS n FROM coaster_sources s JOIN coasters c ON c.id = s.coaster_id GROUP BY s.field, s.source"),
    env.DB.prepare("SELECT COUNT(*) AS n, " + OPEN_FIELDS.map(f => "SUM(" + f + " IS NOT NULL AND " + f + " <> '') AS " + f).join(", ") + " FROM coasters").first(),
    q("SELECT l.source, COUNT(DISTINCT l.coaster_id) AS n FROM open_links l JOIN coasters c ON c.id = l.coaster_id GROUP BY l.source"),
    env.DB.prepare("SELECT MAX(retrieved) AS d FROM open_facts").first().catch(() => null),
  ]);
  const fields = {};
  for (const f of OPEN_FIELDS) fields[f] = { filled: coasters ? +coasters[f] || 0 : 0, bySource: {} };
  const bySource = {};
  for (const r of byField) {
    if (!fields[r.field]) continue;
    fields[r.field].bySource[r.source] = r.n;
    bySource[r.source] = (bySource[r.source] || 0) + r.n;
  }
  return { coasters: coasters ? coasters.n : 0, fieldOrder: OPEN_FIELDS, fields, bySource,
           linked: Object.fromEntries(links.map(l => [l.source, l.n])), refreshed: refreshed ? refreshed.d : null };
}

// Approvals after the switch. These write to the live site.
//   {kind:'value', id, field, source}   take that source's value for the coaster
//   {kind:'skip', id, field, source, value}  leave the site's as it is
//   {kind:'add', park, name, refs:[{source, ref}]}  create the coaster from the
//        sources' records (Coasterpedia first), with a coaster_added row
//   {kind:'noadd', refs}                 leave it off the site
//   {many: [...]} several at once
async function applyPostLaunch(env, acct, b, ctx, request) {
  const list = Array.isArray(b.many) ? b.many.slice(0, 500) : [b];
  const day = new Date().toISOString().slice(0, 10), by = acct ? (acct.slug || acct.name || "admin") : "admin";
  const out = [];
  for (const x of list) {
    const id = +x.id || 0, f = String(x.field || ""), s = String(x.source || "");
    if (x.kind === "value") {
      if (!CUTOVER_BLANK.includes(f) && f !== "closed") return err(400, "unknown field");
      const fact = await env.DB.prepare("SELECT value, prec, ref FROM open_facts WHERE coaster_id = ? AND field = ? AND source = ?").bind(id, f, s).first();
      if (!fact) return err(404, "that source has no value here");
      const num = ["h", "s", "l", "inv", "dur"].includes(f);
      const v = num ? +fact.value : fact.value;
      // yr goes with the opening date: 29 rows had one without the other (679).
      const yr = f === "opened" && /^\d{4}/.test(String(fact.value)) ? +String(fact.value).slice(0, 4) : null;
      const extra = f === "opened" ? ", openedPrec = ?" + (yr ? ", yr = ?" : "") : f === "closed" ? ", closedPrec = ?" : "";
      const binds = [v].concat(extra ? [fact.prec || precOf(fact.value)] : []).concat(yr ? [yr] : []).concat([id]);
      await env.DB.batch([
        env.DB.prepare("UPDATE coasters SET " + f + " = ?" + extra + " WHERE id = ?").bind(...binds),
        env.DB.prepare("INSERT OR REPLACE INTO coaster_sources (coaster_id, field, source, ref) VALUES (?, ?, ?, ?)").bind(id, f, s, fact.ref || null),
      ]);
      out.push({ id, field: f });
    } else if (x.kind === "skip") {
      await env.DB.prepare("INSERT OR REPLACE INTO open_reviews (kind, source, ref, coaster_id, decision, by, at) VALUES ('value', ?, ?, ?, 'skip', ?, ?)")
        .bind(s, f + "|" + String(x.value), id, by, new Date().toISOString()).run();
    } else if (x.kind === "add" || x.kind === "noadd") {
      const refs = Array.isArray(x.refs) ? x.refs.filter(r => r && r.source && r.ref) : [];
      if (!refs.length) return err(400, "refs required");
      if (x.kind === "add") {
        const park = String(x.park || ""), name = await openName(env, park, String(x.name || "").trim());
        // In a bulk run (b.bulk, the review page's Add all: Carter, 2026-11-25
        // "add all of those") one that can't go in is skipped and reported,
        // instead of stopping the batch.
        let why = null;
        if (!park || !name) why = "park and name required";
        else if (!await env.DB.prepare("SELECT 1 FROM parks WHERE name = ?").bind(park).first()) why = "no such park";
        else if (await env.DB.prepare("SELECT 1 FROM coasters WHERE park = ? AND lower(name) = lower(?)").bind(park, name).first()) why = name + " is already at " + park;
        else if (await openClosedNoDate(env, refs)) why = "The source says " + name + " is closed but gives no closing date, so it isn't added";
        if (why && !b.bulk) return err(why === "no such park" ? 404 : why === "park and name required" ? 400 : 409, why);
        if (why) { out.push({ skipped: name, park, why }); continue; }
        out.push(await addOpenCoaster(env, acct, park, name, refs, day));
      }
      await env.DB.prepare("INSERT OR REPLACE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) VALUES ('add', ?, ?, 0, ?, ?, ?, ?)")
        .bind(refs[0].source, refs[0].ref, x.kind === "add" ? "approve" : "reject", (x.name || "") + " @ " + (x.park || ""), by, new Date().toISOString()).run();
    } else if (x.kind === "model" || x.kind === "nomodel") {
      // A model suggestion (getModelSuggestions): use it (as typed, if Carter
      // edited it) or leave the coaster as it is.
      if (!id) return err(400, "id required");
      const m = String(x.model || "").replace(/\s+/g, " ").trim().slice(0, 80);
      if (x.kind === "model") {
        if (!m) return err(400, "model required");
        // A blank model, or (a consistency fix from model_suggestions) the
        // model the card showed as "Now", so a change made since is not lost.
        const now = x.now ? String(x.now) : null;
        await env.DB.prepare("UPDATE coasters SET model = ? WHERE id = ? AND (model IS NULL OR model = '' OR model = ?)").bind(m, id, now).run();
        out.push({ id, model: m });
      }
      await env.DB.prepare("INSERT OR REPLACE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) VALUES ('model', '', ?, ?, ?, ?, ?, ?)")
        .bind(String(id), id, x.kind === "model" ? "approve" : "reject", m || null, by, new Date().toISOString()).run();
    } else if (x.kind === "addpark" || x.kind === "noaddpark") {
      // A park not on the site, checked by Carter first: its name, region and
      // coordinates as he leaves them on the card, and the coasters he ticked.
      const k = String(x.k || "");
      if (!k) return err(400, "k required");
      if (x.kind === "addpark") {
        const park = String(x.park || "").trim(), region = String(x.region || "").trim() || null;
        const lat = x.lat === "" || x.lat == null ? null : +x.lat, lon = x.lon === "" || x.lon == null ? null : +x.lon;
        if (!park) return err(400, "park name required");
        if ((lat != null && !(lat >= -90 && lat <= 90)) || (lon != null && !(lon >= -180 && lon <= 180))) return err(400, "coordinates out of range");
        if (await env.DB.prepare("SELECT 1 FROM parks WHERE lower(name) = lower(?)").bind(park).first()) return err(409, park + " is already a park on the site; give this one another name");
        const cs = (Array.isArray(x.coasters) ? x.coasters : []).filter(c => c && String(c.name || "").trim() && Array.isArray(c.refs) && c.refs.length);
        if (!cs.length) return err(400, "tick at least one coaster");
        // x.travel: the card's "Travelling fair" box (Carter, 2026-12-13: "add a
        // checkbox so i can make parks fairs ... the first time they come in").
        await env.DB.prepare("INSERT INTO parks (name, lat, lon, region, travel) VALUES (?, ?, ?, ?, ?)").bind(park, lat, lon, region, x.travel ? 1 : 0).run();
        for (const c of cs) {
          const name = await openName(env, park, String(c.name).trim());
          if (await env.DB.prepare("SELECT 1 FROM coasters WHERE park = ? AND lower(name) = lower(?)").bind(park, name).first()) continue;
          const crefs = c.refs.filter(r => r && r.source && r.ref);
          if (await openClosedNoDate(env, crefs)) { out.push({ skipped: name, why: "closed, no date" }); continue; }
          out.push(await addOpenCoaster(env, acct, park, name, crefs, day));
        }
      }
      await env.DB.prepare("INSERT OR REPLACE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) VALUES ('park', '', ?, 0, ?, ?, ?, ?)")
        .bind(k, x.kind === "addpark" ? "approve" : "reject", String(x.park || ""), by, new Date().toISOString()).run();
    } else if (x.kind === "intopark") {
      // A "new" park that is one already on the site, under another name or
      // spelling (Carter, 2026-11-20: "for new parks I want to match to
      // existing parks because i recognize so many of these"): its ticked
      // coasters go in at that park, and the source's name becomes one of the
      // park's former names, so imports and the next refresh find it there.
      const k = String(x.k || ""), park = String(x.park || "").trim(), from = String(x.from || "").trim();
      if (!k || !park) return err(400, "k and park required");
      const row = await env.DB.prepare("SELECT name FROM parks WHERE lower(name) = lower(?)").bind(park).first();
      if (!row) return err(404, "no park called " + park + " on the site");
      const cs = (Array.isArray(x.coasters) ? x.coasters : []).filter(c => c && String(c.name || "").trim() && Array.isArray(c.refs) && c.refs.length);
      for (const c of cs) {
        const name = await openName(env, row.name, String(c.name).trim());
        if (await env.DB.prepare("SELECT 1 FROM coasters WHERE park = ? AND lower(name) = lower(?)").bind(row.name, name).first()) continue;
        const crefs = c.refs.filter(r => r && r.source && r.ref);
        if (await openClosedNoDate(env, crefs)) { out.push({ skipped: name, why: "closed, no date" }); continue; }
        out.push(await addOpenCoaster(env, acct, row.name, name, crefs, day));
      }
      if (from && from.toLowerCase() !== row.name.toLowerCase()
          && !await env.DB.prepare("SELECT 1 FROM parks WHERE lower(name) = lower(?)").bind(from).first())
        // former_name is the key: a name another park already answers to stays
        // with that park.
        await env.DB.prepare("INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES (?, ?, 'open data', ?)").bind(row.name, from, day).run();
      await env.DB.prepare("INSERT OR REPLACE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) VALUES ('park', '', ?, 0, 'approve', ?, ?, ?)")
        .bind(k, from + " = " + row.name, by, new Date().toISOString()).run();
    } else return err(400, "unknown kind");
  }
  return afterWrite(ctx, env, request, json({ ok: true, done: out }));
}

// A coaster created from open-source records (Coasterpedia first): stats from
// open_record_facts, its links and facts, where each value came from, and a
// coaster_added row for /changes. The caller has checked the park exists and
// the name is free there.
async function addOpenCoaster(env, acct, park, name, refs, day) {
  const facts = {};
  const sorted = refs.slice().sort((a, b) => (OPEN_SOURCE_ORDER[a.source] ?? 99) - (OPEN_SOURCE_ORDER[b.source] ?? 99));
  for (const r of sorted) {
    for (const fr of (await env.DB.prepare("SELECT field, value, prec, cites_rcdb FROM open_record_facts WHERE source = ? AND ref = ?").bind(r.source, r.ref).all()).results)
      if (!facts[fr.field] && !openBlank(fr.value)) facts[fr.field] = { ...fr, source: r.source, ref: r.ref };
  }
  const g = k => facts[k] ? facts[k].value : null, num = k => facts[k] ? +facts[k].value : null;
  const opened = g("opened"), closed = g("closed");
  // The maker in the site's own spelling when it is a company the site already
  // names another way ("Arrow Development" -> "Arrow Dynamics"; Carter,
  // 2026-12-04: "Merge all arrow development into arrow dynamics").
  if (facts.manu) {
    const grp = OPEN_MAKER_SAME.get(openSquash(facts.manu.value));
    if (grp) {
      const used = (await env.DB.prepare("SELECT manu, COUNT(*) AS n FROM coasters WHERE manu IS NOT NULL GROUP BY manu ORDER BY n DESC").all()).results;
      const hit = used.find(m => OPEN_MAKER_SAME.get(openSquash(m.manu)) === grp);
      if (hit) facts.manu = { ...facts.manu, value: hit.manu };
    }
  }
  // The model only in Carter's own spelling: an existing model of the same
  // manufacturer that the source's name matches ("Boomerang" -> "Vekoma
  // Boomerang"); otherwise none, rather than a new near-duplicate spelling.
  let model = null;
  if (g("model") && g("manu")) {
    const want = openSquash(g("model"));
    const have = (await env.DB.prepare("SELECT model, COUNT(*) AS n FROM coasters WHERE manu = ? AND model IS NOT NULL GROUP BY model ORDER BY n DESC").bind(g("manu")).all()).results;
    const hit = have.find(m => openSquash(m.model) === want) || have.find(m => want.length >= 4 && openSquash(m.model).endsWith(want))
             || have.find(m => want.length >= 4 && openSquash(m.model).includes(want));
    if (hit) model = hit.model;
  }
  if (!model) delete facts.model;
  // The id is taken inside the insert: read first, two adds at once got the
  // same one and the second failed (2026-12-22).
  const nid = (await env.DB.prepare(
    "INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, laps, yr, opened, openedPrec, closed, closedPrec) VALUES (" + NEXT_COASTER_ID + ", ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?) RETURNING id")
    .bind(name, park, g("type"), g("manu"), model, num("h"), num("s"), num("l"), num("inv"), num("dur"),
          opened ? +String(opened).slice(0, 4) : null, opened, opened ? (facts.opened.prec || precOf(opened)) : null,
          closed, closed ? (facts.closed.prec || precOf(closed)) : null).first()).id;
  const st = [];
  for (const r of refs) {
    st.push(env.DB.prepare("INSERT OR REPLACE INTO open_links (coaster_id, source, ref, method, added) VALUES (?, ?, ?, 'added', ?)").bind(nid, r.source, r.ref, day));
    st.push(env.DB.prepare("INSERT OR REPLACE INTO open_facts (coaster_id, field, value, prec, source, ref, cites_rcdb, retrieved) SELECT ?, field, value, prec, source, ref, cites_rcdb, ? FROM open_record_facts WHERE source = ? AND ref = ?").bind(nid, day, r.source, r.ref));
  }
  for (const [k, fx] of Object.entries(facts))
    st.push(env.DB.prepare("INSERT OR REPLACE INTO coaster_sources (coaster_id, field, source, ref) VALUES (?, ?, ?, ?)").bind(nid, k, fx.source, fx.ref));
  if (st.length) await env.DB.batch(st);
  await recordActivity(env, "coaster_added", { actor: acct ? acct.slug : null, subject: name, detail: { id: nid, park } });
  const moved = await linkMovedRide(env, acct, nid, refs).catch(() => null);
  return moved ? { id: nid, name, park, linked: moved } : { id: nid, name, park };
}

// A coaster added from a Coasterpedia park-table row whose ride page lives at
// another park (open_raw k='page': the ride moved; Carter, 2026-11-30: "check
// for relocations") is linked to that ride as one: same_ride under the page
// coaster's home (or the page coaster itself), its blank stats, maker and
// model filled from the ride's other stops (as 223 does; dates stay its own),
// and a same_ride_set row for /changes. Returns the home's name, or null.
async function linkMovedRide(env, acct, nid, refs) {
  for (const r of refs) {
    const pg = await env.DB.prepare("SELECT v FROM open_raw WHERE source = ? AND ref = ? AND k = 'page'").bind(r.source, r.ref).first();
    if (!pg || !pg.v) continue;
    const b = await env.DB.prepare("SELECT l.coaster_id AS id FROM open_links l JOIN coasters c ON c.id = l.coaster_id WHERE l.source = 'coasterpedia' AND l.ref = ? AND l.coaster_id <> ? LIMIT 1").bind(pg.v, nid).first();
    if (!b) continue;
    const hr = await env.DB.prepare("SELECT ride FROM same_ride WHERE coaster = ?").bind(b.id).first();
    const home = hr ? hr.ride : b.id;
    const fill = ["h", "s", "l", "inv", "dur", "manu", "model"].map(f =>
      f + " = COALESCE(" + f + ", (SELECT o." + f + " FROM same_ride x JOIN coasters o ON o.id = x.coaster WHERE x.ride = ?1 AND o.id <> ?2 AND o." + f + " IS NOT NULL ORDER BY (o.id = ?1) DESC, o.id DESC LIMIT 1))").join(", ");
    await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO same_ride (coaster, ride) VALUES (?, ?)").bind(home, home),
      env.DB.prepare("INSERT OR IGNORE INTO same_ride (coaster, ride) VALUES (?, ?)").bind(nid, home),
      env.DB.prepare("UPDATE coasters SET " + fill + " WHERE id = ?2").bind(home, nid),
    ]);
    const at = (await env.DB.prepare("SELECT c.id, c.park, c.name FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = ?").bind(home).all()).results;
    const h = at.find(x => x.id === home) || {};
    await recordActivity(env, "same_ride_set", { actor: acct ? acct.slug : null, subject: h.name || null, n: at.length,
      detail: { ride: home, at, via: "review" } });
    return h.name || true;
  }
  return null;
}

// A coaster added by hand or by a rider is matched against the open sources
// at once, rather than at the Monday refresh (Carter, 2026-12-06: "Do you auto
// check other sources (coasterpedia/stuff) to try to find a match whenever
// something new is added? Pls do if not."). The same rule as
// tools/open-data/match-sources.py, over the records already in D1: the names
// agree once squashed (a racing side matches its pair's record; "(Old)" and a
// year stay distinct) AND the park agrees (either name contains the other) or
// the record sits within 3 km of our park. One record per source, and none
// another coaster already has; two that fit in one source are left for the
// review. A link copies that record's facts (open_facts), and every field the
// new coaster left blank is filled from the best of them, in 331's order,
// with where it came from (coaster_sources). Never fails the add.
function sqName(s) {
  s = String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/^the\s+/, "").replace(/&/g, "and");
  return s.replace(/[^a-z0-9]/g, "");
}
function baseName(n) {
  const m = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(n || "");
  if (!m || /^(old|new|\d{4})$/i.test(m[2].trim())) return n || "";
  return m[1];
}
const OPEN_ORDER = ["coasterpedia", "enwiki", "dewiki", "frwiki", "nlwiki", "plwiki", "itwiki", "eswiki", "svwiki", "fiwiki", "ptwiki", "jawiki", "kowiki", "zhwiki", "wikidata", "osm"];
async function matchNewCoaster(env, id) {
  try {
    const c = await env.DB.prepare("SELECT * FROM coasters WHERE id = ?").bind(id).first();
    // An unnamed ride ("Unknown") would match every unnamed record at the park.
    if (!c || !c.name || !c.park || /^unknown\b/i.test(c.name)) return 0;
    const p = await env.DB.prepare("SELECT lat, lon FROM parks WHERE name = ?").bind(c.park).first();
    const d = 0.03;
    const near = p && p.lat != null && p.lon != null;
    const { results } = await env.DB.prepare(
      "SELECT i.source, i.ref, i.name, i.park, i.lat, i.lon FROM open_items i " +
      "WHERE NOT EXISTS (SELECT 1 FROM open_links l WHERE l.source = i.source AND l.ref = i.ref) " +
      // Narrowed in SQL by the name's start (SQLite cannot fold accents, so the
      // park is compared below, folded), or by sitting near the park.
      "AND (lower(i.name) LIKE ? OR lower(i.name) LIKE ?" +
      (near ? " OR (i.lat BETWEEN ? AND ? AND i.lon BETWEEN ? AND ?)" : "") + ")")
      .bind(...[c.name.slice(0, 2).toLowerCase() + "%", "the " + c.name.slice(0, 2).toLowerCase() + "%"]
        .concat(near ? [p.lat - d, p.lat + d, p.lon - d, p.lon + d] : [])).all();
    const want = sqName(c.name), side = sqName(baseName(c.name)), sp = sqName(c.park);
    const km = (a, b, x, y) => { const r = Math.PI / 180;
      return 6371 * Math.acos(Math.max(-1, Math.min(1, Math.sin(a * r) * Math.sin(x * r) + Math.cos(a * r) * Math.cos(x * r) * Math.cos((b - y) * r)))); };
    const by = {};
    for (const i of results) {
      const n = sqName(i.name);
      if (n !== want && n !== side) continue;
      const pk = sqName(i.park);
      const parkOk = pk && sp && (pk.includes(sp) || sp.includes(pk));
      if (!parkOk && !(near && i.lat != null && i.lon != null && km(p.lat, p.lon, i.lat, i.lon) <= 3)) continue;
      (by[i.source] = by[i.source] || []).push(i);
    }
    const have = new Set((await env.DB.prepare("SELECT source FROM open_links WHERE coaster_id = ?").bind(id).all()).results.map(r => r.source));
    const picks = Object.keys(by).filter(s => by[s].length === 1 && !have.has(s)).map(s => by[s][0]);
    if (!picks.length) return 0;
    const day = new Date().toISOString().slice(0, 10), st = [];
    for (const i of picks) {
      st.push(env.DB.prepare("INSERT OR IGNORE INTO open_links (coaster_id, source, ref, method, added) VALUES (?, ?, ?, 'on add', ?)").bind(id, i.source, i.ref, day));
      st.push(env.DB.prepare("INSERT OR REPLACE INTO open_facts (coaster_id, field, value, prec, source, ref, cites_rcdb, retrieved) " +
        "SELECT ?, field, value, prec, source, ref, cites_rcdb, ? FROM open_record_facts WHERE source = ? AND ref = ?").bind(id, day, i.source, i.ref));
    }
    await env.DB.batch(st);
    // The blanks, from the best source that has each.
    const facts = (await env.DB.prepare("SELECT field, value, prec, source, ref FROM open_facts WHERE coaster_id = ? AND value IS NOT NULL AND value <> ''").bind(id).all()).results;
    const rank = (s) => { const k = OPEN_ORDER.indexOf(s); return k < 0 ? 99 : k; };
    facts.sort((a, b) => rank(a.source) - rank(b.source));
    const sets = [], vals = [], src = [];
    const NUM = { h: 1, s: 1, l: 1, inv: 1, dur: 1 };
    for (const f of ["type", "manu", "h", "s", "l", "inv", "dur", "opened", "closed"]) {
      if (c[f] != null && c[f] !== "") continue;
      const x = facts.find(y => y.field === f && !(f === "manu" && /\(designer\)/i.test(y.value)));
      if (!x) continue;
      const v = NUM[f] ? Number(x.value) : x.value;
      if (NUM[f] && !isFinite(v)) continue;
      sets.push(f + " = ?"); vals.push(v); src.push(x);
      if (f === "opened" || f === "closed") {
        sets.push(f + "Prec = ?");
        vals.push(x.prec || (String(x.value).length === 4 ? "year" : String(x.value).length === 7 ? "month" : "day"));
        if (f === "opened" && /^\d{4}/.test(x.value)) { sets.push("yr = ?"); vals.push(Number(String(x.value).slice(0, 4))); }
      }
    }
    if (sets.length) {
      const up = [env.DB.prepare("UPDATE coasters SET " + sets.join(", ") + " WHERE id = ?").bind(...vals, id)];
      for (const x of src) up.push(env.DB.prepare("INSERT OR REPLACE INTO coaster_sources (coaster_id, field, source, ref) VALUES (?, ?, ?, ?)").bind(id, x.field, x.source, x.ref));
      await env.DB.batch(up);
    }
    return picks.length;
  } catch (e) { return 0; }   // the open tables not there (tests, a fresh database): no match, no harm
}

// Decisions on /cutover. Changes only the open dataset: open_reviews, and for
// a match the coaster's open_links / open_facts for that source, copied from
// open_record_facts so the effect shows at once. decision null undoes.
// Several at once: { many: [ {kind, source, ref, coaster_id, decision}, ... ] }.
function openReviewStmts(env, acct, b) {
  const kind = String(b.kind || ""), source = String(b.source || ""), ref = String(b.ref || ""), cid = +b.coaster_id || 0;
  const decision = b.decision ? String(b.decision) : null;
  const ok = { match: ["approve", "reject"], add: ["approve", "reject"], coaster: ["keep", "remove"] };
  if (!ok[kind] || (decision && !ok[kind].includes(decision))) return null;
  if (kind === "match" && (!cid || !source || !ref)) return null;
  const day = new Date().toISOString().slice(0, 10), stmts = [];
  if (kind === "match") {
    if (decision === "approve") {
      // This coaster's previous link in this source gives way.
      stmts.push(env.DB.prepare("DELETE FROM open_facts WHERE coaster_id = ? AND source = ?").bind(cid, source));
      stmts.push(env.DB.prepare("DELETE FROM open_links WHERE coaster_id = ? AND source = ?").bind(cid, source));
      stmts.push(env.DB.prepare("INSERT INTO open_links (coaster_id, source, ref, method, added) VALUES (?, ?, ?, 'approved', ?)").bind(cid, source, ref, day));
      stmts.push(env.DB.prepare(
        "INSERT OR REPLACE INTO open_facts (coaster_id, field, value, prec, source, ref, cites_rcdb, retrieved) " +
        "SELECT ?, field, value, prec, source, ref, cites_rcdb, ? FROM open_record_facts WHERE source = ? AND ref = ?").bind(cid, day, source, ref));
    } else {
      // Reject, or undo an approval: the next refresh re-matches as normal.
      stmts.push(env.DB.prepare("DELETE FROM open_facts WHERE coaster_id = ? AND source = ? AND ref = ?").bind(cid, source, ref));
      stmts.push(env.DB.prepare("DELETE FROM open_links WHERE coaster_id = ? AND source = ? AND ref = ?").bind(cid, source, ref));
    }
  }
  if (decision) {
    stmts.push(env.DB.prepare(
      "INSERT OR REPLACE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(kind, source, ref, cid, decision, b.note ? String(b.note).slice(0, 300) : null,
            acct ? (acct.slug || acct.name || "admin") : "admin", new Date().toISOString()));
  } else {
    stmts.push(env.DB.prepare("DELETE FROM open_reviews WHERE kind = ? AND source = ? AND ref = ? AND coaster_id = ?").bind(kind, source, ref, cid));
  }
  return stmts;
}
async function setOpenReview(env, acct, b) {
  try { await env.DB.prepare("SELECT 1 FROM open_reviews LIMIT 1").first(); }
  catch (e) { return err(503, "run migrations/192-open-reviews.sql first"); }
  const list = Array.isArray(b.many) ? b.many.slice(0, 500) : [b];
  const stmts = [];
  for (const one of list) {
    const s = openReviewStmts(env, acct, one);
    if (!s) return err(400, "bad decision");
    stmts.push(...s);
  }
  await env.DB.batch(stmts);
  return json({ ok: true, count: list.length });
}

// A pick where the sources disagree: which source's value is right for this
// coaster and field, in the parallel dataset only. source 'site' takes the
// current value; anything else takes that source's open_facts value now.
// source null clears the pick. field 'name' with source 'manual' and a value
// is the coaster's name in the new dataset, typed by hand (2026-11-19).
// Which open source wins when several have a value (2026-11-19: Wikipedia,
// English then German, between Coasterpedia and Wikidata).
// The other Wikipedias (2026-12-10) after German, before Wikidata.
const OPEN_SOURCE_ORDER = { coasterpedia: 0, enwiki: 1, dewiki: 2, frwiki: 3, nlwiki: 4, plwiki: 5, itwiki: 6, eswiki: 7, svwiki: 8, fiwiki: 9, ptwiki: 10, jawiki: 11, kowiki: 12, zhwiki: 13, wikidata: 14, osm: 15 };
// A coaster's photos, best first (Carter, 2026-11-24). Carter's own pick
// (coaster_photo_pick) leads, and "none" means no photo; then the best-scored
// photos of its Commons category (open_gallery, gallery-pull.py: wide, large,
// named after the ride); then the sources' main photos (open_images), Commons
// before Coasterpedia (whose image server refuses other sites). The ride's
// other rows count (a relocated ride is one track). Free licences only, never
// a logo. `all` lists everything for the picker; `skipPick` ignores the pick.
// Tables not there yet give fewer candidates, never an error.
// A photo's file name, the same whichever site or ?utm_source it came by:
// "Demon Roller Coaster.jpg" (open_gallery.file's form, spaces not underscores).
function photoFile(u) {
  let f = String(u || "").split("?")[0].split("/").pop();
  try { f = decodeURIComponent(f); } catch (e) { /* as it is */ }
  return f.replace(/^\d+px-/, "").replace(/_/g, " ");
}
const photoNorm = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
// Every park's name, normalized, for spotting a photo of somewhere else. Long
// enough to mean something (6+ letters); kept for ten minutes per Worker.
let PARK_NAMES = null, PARK_NAMES_AT = 0;
async function parkNames(env) {
  if (PARK_NAMES && Date.now() - PARK_NAMES_AT < 600000) return PARK_NAMES;
  const rs = (await env.DB.prepare("SELECT name FROM parks").all()).results || [];
  PARK_NAMES = [...new Set(rs.map(r => photoNorm(r.name)).filter(n => n.length >= 6))];
  PARK_NAMES_AT = Date.now();
  return PARK_NAMES;
}
async function coasterPhotos(env, id, all, skipPick, max) {
  const own = "(l.coaster_id = ?1 OR l.coaster_id IN (SELECT b.coaster FROM same_ride a JOIN same_ride b ON b.ride = a.ride WHERE a.coaster = ?1))";
  const safe = async (sql) => { try { return (await env.DB.prepare(sql).bind(id).all()).results || []; } catch (e) { if (/no such table/i.test(String(e && e.message || e))) return []; throw e; } };
  let pick = null;
  if (!skipPick) { try { pick = await env.DB.prepare("SELECT * FROM coaster_photo_pick WHERE coaster_id = ?").bind(id).first(); } catch (e) { pick = null; } }
  if (pick && pick.url === "none" && !all) return [];
  // taken: when the photo was taken, for its credit line (Carter, 2026-11-25).
  const gal = await safe("SELECT g.thumb, g.url, g.width, g.height, g.author, g.license, g.license_url, g.page, 'wikidata' AS source, g.score, g.taken FROM open_gallery g " +
    "JOIN open_links l ON l.source = 'wikidata' AND l.ref = g.ref WHERE g.nonfree = 0 AND " + own + " ORDER BY g.score DESC, g.width DESC LIMIT " + (all ? 80 : max ? 40 : 4));
  // A zoomed-out shot first where the file name says so (Carter, 2026-11-24:
  // "zoomed out photos showing as much of the ride as possible").
  const img = await safe("SELECT DISTINCT i.thumb, i.url, i.width, i.height, i.author, i.license, i.license_url, i.page, i.source, i.taken FROM open_images i " +
    "JOIN open_links l ON l.source = i.source AND l.ref = i.ref WHERE i.kind = 'image' AND i.nonfree = 0 AND " + own +
    " ORDER BY (i.url LIKE '%upload.wikimedia.org%') DESC, (lower(i.file) LIKE '%overview%' OR lower(i.file) LIKE '%aerial%' OR lower(i.file) LIKE '%panoram%') DESC," +
    " (COALESCE(i.width, 0) >= COALESCE(i.height, 0)) DESC, CASE i.source WHEN 'wikidata' THEN 0 WHEN 'enwiki' THEN 1 WHEN 'coasterpedia' THEN 2 ELSE 3 END");
  // Commons search (commons-search-pull.py, 2026-12-10) the same way, keyed by
  // id, Commons finds before Openverse's.
  // Openverse (openverse-pull.py, Carter 2026-12-01): found by searching, for
  // rides no source had a photo of, so it is keyed by the coaster's own id
  // (ref) rather than through open_links, and comes after everything else.
  const ov = await safe("SELECT i.thumb, i.url, i.width, i.height, i.author, i.license, i.license_url, i.page, i.source, i.taken FROM open_images i " +
    "WHERE i.source IN ('wikipedia', 'commons', 'geograph', 'openverse') AND i.kind = 'image' AND i.nonfree = 0 AND (i.ref = CAST(?1 AS TEXT) OR i.ref IN (SELECT CAST(b.coaster AS TEXT) FROM same_ride a JOIN same_ride b ON b.ride = a.ride WHERE a.coaster = ?1)) ORDER BY CASE i.source WHEN 'wikipedia' THEN 0 WHEN 'commons' THEN 1 WHEN 'geograph' THEN 2 ELSE 3 END");
  // Wikipedia lead images (wikipedia-lead-pull.py, 2026-12-11) lead them: the
  // photo an article on the ride chose, en or de, for rides with no Wikidata link.
  ov.forEach(p => img.push(p));
  // A gallery photo beats the sources' main photo only when it scores well:
  // wide, large and named after the ride, or named as a wide shot.
  const best = gal.filter(g => g.score >= 8), rest = gal.filter(g => g.score < 8);
  // One photo once (Carter, 2026-12-04: "a lot of duplicate photos"): the same
  // file comes from Commons, Wikipedia and Coasterpedia under addresses that
  // differ only in their ?utm_source or host, so it is matched by file name.
  const list = [], seen = new Set();
  const add = (p, extra) => { const k = photoFile(p && p.url); if (p && p.url && p.url !== "none" && !seen.has(k)) { seen.add(k); list.push(Object.assign({}, p, extra || {})); } };
  best.forEach(p => add(p)); img.forEach(p => add(p)); rest.forEach(p => add(p));
  // Another ride's photo (2026-12-04: "some from false parks eg demon at
  // California's great America and six flags great America are mixed up"):
  // a file in another coaster's Commons folder and not in this one's (CGA
  // Demon's Wikidata photo is in SFGAm Demon's folder), or one whose name
  // names another park and not this ride's (its own, a former name, or a
  // park the ride stood at before) goes.
  try {
    const files = list.map(p => photoFile(p.url));
    const rows = (await env.DB.prepare("SELECT g.file, MAX(CASE WHEN " + own + " THEN 1 ELSE 0 END) AS mine, COUNT(*) AS n FROM open_gallery g " +
      "JOIN open_links l ON l.source = 'wikidata' AND l.ref = g.ref WHERE g.file IN (SELECT value FROM json_each(?2)) GROUP BY g.file").bind(id, JSON.stringify(files)).all()).results || [];
    const theirs = new Set(rows.filter(r => !r.mine).map(r => r.file));
    const ownParks = ((await env.DB.prepare("SELECT DISTINCT park FROM coasters WHERE id = ?1 OR id IN (SELECT b.coaster FROM same_ride a JOIN same_ride b ON b.ride = a.ride WHERE a.coaster = ?1) " +
      "UNION SELECT former_name FROM park_aliases WHERE park IN (SELECT park FROM coasters WHERE id = ?1)").bind(id).all()).results || []).map(r => r.park).filter(Boolean);
    const parks = await parkNames(env);
    const mine = new Set();
    for (const p of ownParks) { mine.add(photoNorm(p)); mine.add(photoNorm(p.replace(/\s*\([^)]*\)\s*$/, ""))); }
    const elsewhere = f => {
      const t = " " + photoNorm(f) + " ";
      let hits = [...mine].filter(n => n.length >= 6 && t.includes(" " + n + " ")).map(n => [n, 1])
        .concat(parks.filter(n => !mine.has(n) && t.includes(" " + n + " ")).map(n => [n, 0]));
      hits = hits.filter(([n]) => !hits.some(([m]) => m !== n && (" " + m + " ").includes(" " + n + " ")));
      return hits.length > 0 && !hits.some(h => h[1]);
    };
    const keep = list.filter(p => { const f = photoFile(p.url); return !theirs.has(f) && !elsewhere(f); });
    list.splice(0, list.length, ...keep);
  } catch (e) { /* keep them all */ }
  // A ride rebuilt or renamed whose Commons folder is still the OLD ride's
  // (Carter, 2026-11-25: Wind Chaser's photos were all of Twisted Twins, the
  // ride its structure came from). When few of the photos name the ride as it
  // is called now, the ones that do go first; the folder's own come after.
  try {
    const me = await env.DB.prepare("SELECT name FROM coasters WHERE id = ?").bind(id).first();
    const norm = s => String(s || "").toLowerCase().replace(/%[0-9a-f]{2}/gi, " ").replace(/[^a-z0-9]+/g, " ").trim();
    const nm = norm(String(me && me.name || "").replace(/\s*\([^)]*\)\s*$/, ""));
    if (nm.length >= 4 && list.length > 1) {
      const names = p => { let f = String(p.url || ""); try { f = decodeURIComponent(f); } catch (e) {} return (" " + norm(f.split("/").pop()) + " ").includes(" " + nm + " "); };
      const hits = list.filter(names).length;
      if (hits && hits * 3 < list.length) list.sort((a, b) => names(b) - names(a));
    }
  } catch (e) { /* the plain order */ }
  // A racing side (Carter, 2026-11-24): the pair shares one Wikidata item,
  // so both sides get the same photos; a photo whose file names THIS side
  // ("Walibi-holland-yoy-thrill.jpg" for YoY - Thrill) goes first, one naming
  // the other side goes last. Sides are "Name (Side)" or "Name - Side".
  try {
    const me = await env.DB.prepare("SELECT name, park FROM coasters WHERE id = ?").bind(id).first();
    const m = me && /^(.*?)\s*(?:\(([^)]+)\)|\s-\s(.+))\s*$/.exec(me.name || "");
    if (m && list.length > 1) {
      const base = m[1].trim(), side = (m[2] || m[3] || "").trim().toLowerCase();
      const sibs = ((await env.DB.prepare("SELECT name FROM coasters WHERE park = ? AND id <> ? AND (name LIKE ? OR name LIKE ?)")
        .bind(me.park, id, base + " (%", base + " - %").all()).results || [])
        .map(r => { const k = /^(.*?)\s*(?:\(([^)]+)\)|\s-\s(.+))\s*$/.exec(r.name); return k ? (k[2] || k[3] || "").trim().toLowerCase() : ""; })
        .filter(s => s && s !== side);
      if (sibs.length && side) {
        const has = (u, w) => { let s; try { s = decodeURIComponent(u); } catch (e) { s = u; } return new RegExp("(^|[^a-z])" + w.replace(/[^a-z0-9]+/g, ".?") + "([^a-z]|$)", "i").test(s.split("/").pop()); };
        const rank = p => has(p.url, side) ? 0 : sibs.some(s => has(p.url, s)) ? 2 : 1;
        list.sort((a, b) => rank(a) - rank(b));   // stable: the order above holds within each
      }
    }
  } catch (e) { /* the plain order */ }
  // Riders' own photos, approved on /photo-review (Carter, 2026-12-09), lead:
  // they are of this ride as it stands, by someone who rode it. Newest first.
  try {
    // taken (migration 499): asked for, and asked again without it before 499.
    const upq = cols => env.DB.prepare("SELECT p.key, p.width, p.height, p.slug, p.at" + cols + " FROM photo_uploads p WHERE p.status = 'approved' AND (p.coaster_id = ?1 OR p.coaster_id IN (SELECT b.coaster FROM same_ride a JOIN same_ride b ON b.ride = a.ride WHERE a.coaster = ?1)) ORDER BY p.reviewed_at DESC, p.id DESC LIMIT 24").bind(id).all();
    let upr; try { upr = await upq(", p.taken"); } catch (e) { if (!/no such column/i.test(String(e && e.message || e))) throw e; upr = await upq(""); }
    const ups = upr.results || [];
    for (const u of ups.reverse()) {
      list.unshift({ url: "/photos/" + u.key, thumb: "/photos/" + u.key, width: u.width || null, height: u.height || null,
        author: "@" + u.slug, license: "", license_url: null, page: "/user/" + encodeURIComponent(u.slug), source: "upload", taken: u.taken || null });
    }
  } catch (e) { /* no table yet: no uploads */ }
  if (pick) {
    const at = list.findIndex(p => p.url === pick.url), same = at >= 0 ? list[at] : null;
    if (at >= 0) list.splice(at, 1);
    // The pick keeps what its source row knows that the pick table doesn't (its date).
    if (pick.url !== "none") list.unshift(Object.assign({}, pick, { picked: 1, taken: same ? same.taken || null : null }));
  }
  return all ? list : list.slice(0, max || 6);
}
// "10 photos approved": one push per rider for everything approved since they
// were last told (Carter, 2026-12-26: "make it send after ~30 sec of no photo
// activity so if i approve ten in a row they don't get 10 notifications"). Each
// review calls this 25 seconds later with its own time; if another review came
// after it, that one's call does the telling. photo_uploads.told (664) marks a
// row in the same statement that reads it, so none is ever told twice. Your own
// photos are not news. Before 664 it does nothing.
async function tellApproved(env, asOf) {
  if (!env.FCM_SERVICE_ACCOUNT) return;
  const last = await env.DB.prepare("SELECT MAX(reviewed_at) AS t FROM photo_uploads").first();
  if (!last || !last.t || last.t > asOf) return;
  const got = (await env.DB.prepare("UPDATE photo_uploads SET told = ? WHERE told IS NULL AND status = 'approved' AND COALESCE(reviewed_by, '') <> slug RETURNING slug, coaster_id, park")
    .bind(new Date().toISOString()).all()).results || [];
  const by = {};
  for (const p of got) (by[p.slug] = by[p.slug] || []).push(p);
  for (const slug of Object.keys(by)) {
    const ps = by[slug], n = ps.length, of = new Map();
    for (const p of ps) {
      const k = p.coaster_id || p.park; if (!k || of.has(k)) continue;
      const c = p.coaster_id ? await env.DB.prepare("SELECT name, park FROM coasters WHERE id = ?").bind(p.coaster_id).first() : null;
      if (c) of.set(k, { name: c.name, url: "/park/" + pageSlug(c.park) + "/" + pageSlug(c.name) });
      else if (p.park) of.set(k, { name: p.park, url: "/park/" + pageSlug(p.park) });
    }
    const l = [...of.values()], names = l.slice(0, 2).map(x => x.name).join(l.length === 2 ? " and " : ", ") + (l.length > 2 ? " and " + (l.length - 2) + " more" : "");
    await sendPush(env, [slug], { title: n === 1 ? "Your photo was approved" : n + " photos approved",
      body: (n === 1 ? "Your photo" : "Your photos") + (names ? " of " + names : "") + (n === 1 ? " is" : " are") + " now on Coaster Hub. Thanks!",
      url: l.length === 1 ? l[0].url : "/user/" + slug }).catch(() => {});
  }
}
// A rider's photo, just approved, becomes the featured one (Carter, 2026-12-20:
// "when people upload photos pick a landscape one as new featured photo using
// the same system you normally do"). The same rule the automatic choice uses:
// only a wide photo, and of several the widest-shaped then the biggest. From one
// batch (same rider, within two hours) the best one stays, whichever is approved
// last; a later upload takes over. "No photo" (pick 'none') is left alone.
async function featureUpload(env, row, acct) {
  const w = +row.width || 0, h = +row.height || 0;
  if (!w || !h || w <= h) return false;
  const score = (a, b) => (a / b >= 1.25 ? 1e9 : 0) + a * b;
  const isPark = !row.coaster_id;
  if (isPark && !row.park) return false;
  if (isPark) await env.DB.prepare("CREATE TABLE IF NOT EXISTS park_photo_pick (park TEXT PRIMARY KEY, url TEXT NOT NULL, by TEXT, at TEXT)").run();
  const cur = isPark
    ? await env.DB.prepare("SELECT url FROM park_photo_pick WHERE park = ?").bind(row.park).first()
    : await env.DB.prepare("SELECT url FROM coaster_photo_pick WHERE coaster_id = ?").bind(row.coaster_id).first();
  if (cur && cur.url === "none") return false;
  if (cur && /^\/photos\//.test(cur.url)) {
    const was = await env.DB.prepare("SELECT slug, at, width, height FROM photo_uploads WHERE key = ?").bind(cur.url.slice(8)).first();
    if (was && was.slug === row.slug && Math.abs(Date.parse(was.at) - Date.parse(row.at)) < 7200000
        && score(+was.width || 0, +was.height || 1) >= score(w, h)) return false;
  }
  const url = "/photos/" + row.key, by = (acct && acct.slug) || null, at = new Date().toISOString();
  if (isPark) {
    await env.DB.prepare("INSERT OR REPLACE INTO park_photo_pick (park, url, by, at) VALUES (?, ?, ?, ?)").bind(row.park, url, by, at).run();
  } else {
    await env.DB.prepare("INSERT OR REPLACE INTO coaster_photo_pick (coaster_id, url, thumb, width, height, author, license, license_url, page, source, by, at) VALUES (?, ?, ?, ?, ?, ?, '', NULL, ?, 'upload', ?, ?)")
      .bind(row.coaster_id, url, url, w, h, "@" + row.slug, "/user/" + encodeURIComponent(row.slug), by, at).run();
  }
  return true;
}
// A source that says the ride is gone (defunct, removed, standing but not
// operating, in storage) but gives no closing date: such a ride is not added
// at all (Carter, 2026-11-24: "no need to show on site at all without
// sufficient info"; 222 removed the 40 that got in as Operating this way).
// Its records stay in open_items/open_raw for when a date turns up.
// Every Monday at 2am Pacific (10:00 UTC; Carter, 2026-11-26), a copy of every
// rider's ranking list and credit count, so the Global scores of any week can be
// worked out later with the same formula the pages use (app.js globalScores) —
// for "the biggest riser this week, by how many points". The first run on or
// after 10:00 UTC each Monday saves it (the cron fires every 15 minutes); the
// week's key makes a second run a no-op. The table makes itself.

// ---- /admin "Page views": Cloudflare's own count (Carter, 2026-12-21) ------
// "can you see who's viewed certain pages?" ... "can you build cloudflare stats
// into /admin?". Nothing on the site tracks anyone (the Privacy Policy says no
// analytics), so this asks Cloudflare instead: the zone's HTTP request log,
// counted by path, through the GraphQL Analytics API. It knows how many, never
// who. Counted: successful HTML answers to browsers (requestSource "eyeball"),
// so API calls, images, scripts and Cloudflare's own sub-requests drop out.
// Bots that look like browsers are still in it.
//
// Needs two settings on the Worker (Cloudflare dashboard, Workers, coasterhub,
// Settings, Variables and secrets):
//   CF_ZONE_ID         - coasterhub.org's Zone ID (the domain's Overview page)
//   CF_ANALYTICS_TOKEN - secret: an API token with Zone > Analytics > Read
// Without them the answer is a 503 that says so, and /admin shows that line.
//
// One query per day, all in one request: some plans cap a single adaptive
// query at one day's range, and a day outside the plan's retention comes back
// as an error for that day alone, which is reported and skipped.
// Not people (Carter, 2026-12-21, on the first day's numbers: "this has to be
// bots"). The top pages were exactly tools/shot.mjs's KEY_PAGES: the Live
// screenshots action loads each of them four times (phone/desktop x
// light/dark) after every deploy, as the test account, in headless Chromium,
// whose user agent says HeadlessChrome. /offline is the service worker caching
// its fallback page after each deploy, not a visit. Carter then: "filter out
// your pageviews" only, so other bots stay in. Filtering happens inside
// Cloudflare's query: no extra work for the Worker.
const NOT_PEOPLE = "clientRequestPath_neq: \"/offline\", userAgent_notlike: \"%HeadlessChrome%\"";
async function adminTraffic(env, days) {
  if (!env.CF_ZONE_ID || !env.CF_ANALYTICS_TOKEN)
    return err(503, "Page views need CF_ZONE_ID and the CF_ANALYTICS_TOKEN secret on the Worker (see adminTraffic in worker.js).");
  days = Math.min(Math.max(Math.round(days) || 7, 1), 30);
  const DAY = 864e5, end = Date.now();
  const vars = { zone: env.CF_ZONE_ID }, defs = ["$zone: String!"], parts = [];
  for (let i = 0; i < days; i++) {
    const b = new Date(end - i * DAY), a = new Date(end - (i + 1) * DAY);
    vars["a" + i] = a.toISOString().replace(/\.\d+Z$/, "Z");
    vars["b" + i] = b.toISOString().replace(/\.\d+Z$/, "Z");
    defs.push("$a" + i + ": Time!", "$b" + i + ": Time!");
    parts.push("d" + i + ": httpRequestsAdaptiveGroups(limit: 500, orderBy: [count_DESC], filter: {datetime_geq: $a" + i +
      ", datetime_lt: $b" + i + ", requestSource: \"eyeball\", edgeResponseStatus: 200, edgeResponseContentTypeName: \"html\", " + NOT_PEOPLE + "})" +
      " { count sum { visits } dimensions { clientRequestPath } }");
  }
  const query = "query (" + defs.join(", ") + ") { viewer { zones(filter: {zoneTag: $zone}) { " + parts.join(" ") + " } } }";
  let j;
  try {
    const r = await fetch("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", "authorization": "Bearer " + env.CF_ANALYTICS_TOKEN },
      body: JSON.stringify({ query, variables: vars })
    });
    j = await r.json().catch(() => null);
    if (!r.ok && !(j && j.data)) return err(502, "Cloudflare answered " + r.status + (j && j.errors && j.errors[0] ? ": " + j.errors[0].message : ""));
  } catch (e) { return err(502, "Couldn't reach Cloudflare's analytics: " + e.message); }
  const zone = j && j.data && j.data.viewer && j.data.viewer.zones && j.data.viewer.zones[0];
  if (!zone) return err(502, (j && j.errors && j.errors[0] && j.errors[0].message) || "Cloudflare returned no data for that zone.");
  // /about, /about.html and /about/ are one page; a profile tab is listed as itself.
  const norm = (p) => {
    p = String(p || "/").split("?")[0];
    if (p.length > 1) p = p.replace(/\/+$/, "");
    return p.replace(/\.html$/, "").replace(/^\/index$/, "/") || "/";
  };
  const pages = new Map(), daily = [];
  let missing = 0;
  for (let i = days - 1; i >= 0; i--) {
    const rows = zone["d" + i];
    if (!rows) { missing++; continue; }
    let views = 0, visits = 0;
    for (const g of rows) {
      const p = norm(g.dimensions && g.dimensions.clientRequestPath);
      pages.set(p, (pages.get(p) || 0) + g.count);
      views += g.count; visits += (g.sum && g.sum.visits) || 0;
    }
    daily.push({ day: vars["b" + i].slice(0, 10), views, visits });
  }
  const top = [...pages].map(([path, views]) => ({ path, views })).sort((a, b) => b.views - a.views);
  return json({ ok: true, days, missing,
    note: missing && j.errors && j.errors[0] ? j.errors[0].message : "",
    views: top.reduce((n, x) => n + x.views, 0), visits: daily.reduce((n, d) => n + d.visits, 0),
    daily, pages: top.slice(0, 60) });
}

// Everyone's latest park days, newest visit first (Carter, 2026-12-22: "latest
// park visits from everyone"). Up to 50 rider-days; a ride is `fresh` when it is
// that rider's first on that credit, never when they also have it undated.
//
// Home's Latest park days (parkDays, below) is the same rows.
// /park-days' archive pages through them: o.limit, o.offset, and o.who for only
// those riders. The site's own test account is left out of everything public.
async function adminVisits(env, o = {}) {
  // The latest date it is anywhere (UTC+14), so nothing planned ahead shows.
  const to = new Date(Date.now() + 14 * 36e5).toISOString().slice(0, 10);
  const { results } = await env.DB.prepare(
    "WITH v AS (SELECT user_slug, d, MAX(id) AS last FROM rides WHERE d GLOB '????-??-??' AND d <= ? " +
    (o.open ? "AND user_slug <> 'coasterhubofficial' " : "") +
    (o.who ? "AND user_slug IN (SELECT value FROM json_each(?)) " : "") +
    "GROUP BY user_slug, d ORDER BY d DESC, last DESC LIMIT ? OFFSET ?) " +
    "SELECT v.user_slug AS slug, u.name AS name, v.d AS d, r.coaster_id AS c, COUNT(*) AS n, COALESCE(s.ride, r.coaster_id) AS k, c.park AS p " +
    "FROM v JOIN rides r ON r.user_slug = v.user_slug AND r.d = v.d LEFT JOIN users u ON u.slug = v.user_slug LEFT JOIN coasters c ON c.id = r.coaster_id " +
    "LEFT JOIN same_ride s ON s.coaster = r.coaster_id " +
    "GROUP BY v.user_slug, v.d, r.coaster_id ORDER BY v.d DESC, v.last DESC, v.user_slug")
    .bind(to, ...(o.who ? [JSON.stringify(o.who)] : []), o.limit || 50, o.offset || 0).all();
  const who = [...new Set(results.map((r) => r.slug))], first = {};
  if (who.length) for (const f of (await env.DB.prepare(
    "SELECT r.user_slug AS slug, COALESCE(s.ride, r.coaster_id) AS k, MIN(COALESCE(r.d, '')) AS d " +
    "FROM rides r LEFT JOIN same_ride s ON s.coaster = r.coaster_id " +
    "WHERE r.user_slug IN (" + who.map(() => "?").join(",") + ") GROUP BY 1, 2").bind(...who).all()).results || [])
    first[f.slug + "|" + f.k] = f.d;
  // Versions counted as one: the second is not a new credit the day it is ridden.
  if (who.length) for (const o of await oneRows(env)) {
    const a = first[o.s + "|" + o.f], b = first[o.s + "|" + o.k];
    if (a != null && b != null) first[o.s + "|" + o.f] = first[o.s + "|" + o.k] = a < b ? a : b;
  }
  const days = new Map(), rank = o.open ? await ranksFor(env, who, results.map((r) => r.k)) : {};
  for (const r of results) {
    const id = r.slug + "|" + r.d, at = rank[r.slug + "|" + r.k];
    if (!days.has(id)) days.set(id, { slug: r.slug, name: r.name, d: r.d, rides: [] });
    days.get(id).rides.push({ c: r.c, n: r.n, p: r.p, fresh: first[r.slug + "|" + r.k] === r.d, ...(at ? { rank: at } : {}) });
  }
  // The fair, for a day with a fair operator whose rider said which (695).
  try {
    if (who.length) for (const f of (await env.DB.prepare(
      "SELECT user_slug AS s, d, operator AS o, fair AS f FROM visit_fairs WHERE user_slug IN (SELECT value FROM json_each(?)) AND d IN (SELECT value FROM json_each(?))")
      .bind(JSON.stringify(who), JSON.stringify([...new Set(results.map((r) => r.d))])).all()).results) {
      const v = days.get(f.s + "|" + f.d); if (v) (v.fairs = v.fairs || {})[f.o] = f.f;
    }
  } catch (e) { /* before the migration */ }
  return { ok: true, visits: [...days.values()] };
}

// Where these riders rank these rides (same_ride keys) on their own lists, for the
// right edge of a park day (Carter, 2026-12-23: "Add rankings"): "slug|key" -> the
// number their list shows. Numbered by order, not `pos`, which can have gaps; a
// Möbius coaster they count twice takes two places (see doublesOf).
async function ranksFor(env, who, keys) {
  const out = {};
  if (!who.length) return out;
  try {
    const dbl = new Set(((await doubleRows(env, (q) => q, [])) || []).map((r) => r.s + "|" + r.c));
    const want = new Set(keys);
    for (const x of dbl) want.add(Number(x.slice(x.lastIndexOf("|") + 1)));
    const { results } = await env.DB.prepare(
      "SELECT * FROM (SELECT g.user_slug AS s, g.coaster_id AS c, COALESCE(m.ride, g.coaster_id) AS k, " +
      "ROW_NUMBER() OVER (PARTITION BY g.user_slug ORDER BY g.pos) AS n " +
      "FROM rankings g LEFT JOIN same_ride m ON m.coaster = g.coaster_id " +
      "WHERE g.user_slug IN (SELECT value FROM json_each(?))) " +
      "WHERE k IN (SELECT value FROM json_each(?)) OR c IN (SELECT value FROM json_each(?)) ORDER BY s, n")
      .bind(JSON.stringify(who), JSON.stringify([...want]), JSON.stringify([...want])).all();
    let s = null, extra = 0;
    for (const r of results || []) {
      if (r.s !== s) { s = r.s; extra = 0; }
      if (!out[s + "|" + r.k]) out[s + "|" + r.k] = r.n + extra;
      if (dbl.has(s + "|" + r.c)) extra++;
    }
  } catch (e) { /* no ranks rather than no park days */ }
  return out;
}

// Home's "Latest park days" (Carter, 2026-12-22): public, today's included (he
// asked on 2026-12-24; a day used to wait until it was over). One ticket a rider,
// their latest, newest first; a few spare, because the page drops riders you
// have blocked.
// `who`: only those riders (Home's Friends), reading further back so one who goes
// every week does not crowd out the rest.
async function parkDays(env, who) {
  const seen = new Set();
  const days = (await together(env, (await adminVisits(env, { open: true, who, limit: who ? 400 : 50 })).visits)).filter((v) => {
    const all = [v, ...(v.with || [])], fresh = all.some((p) => !seen.has(p.slug));
    if (fresh) all.forEach((p) => seen.add(p.slug));
    return fresh;
  });
  return { days: days.slice(0, 10) };
}
// People who went together share one ticket (Carter, 2026-12-22): the same date,
// a park in common, and one follows the other, so strangers at Cedar Point on
// one Saturday stay apart. The rider with the most rides leads; the rest are in
// `with`, each with their own rides, and the page works out what differed.
async function together(env, visits) {
  let rows = [];
  try {
    const who = JSON.stringify([...new Set(visits.map((v) => v.slug))]);
    rows = (await env.DB.prepare("SELECT follower AS a, followee AS b FROM follows WHERE follower IN (SELECT value FROM json_each(?1)) AND followee IN (SELECT value FROM json_each(?1))").bind(who).all()).results || [];
  } catch (e) { /* no follows table: everybody on their own */ }
  const know = new Set(rows.flatMap((r) => [r.a + "|" + r.b, r.b + "|" + r.a]));
  // One operator can be at two fairs on a day: both said which, and they differ.
  const apart = (p, q, o) => p.fairs && q.fairs && p.fairs[o] && q.fairs[o] && p.fairs[o] !== q.fairs[o];
  const met = (p, q) => p.d === q.d && know.has(p.slug + "|" + q.slug) && p.rides.some((x) => q.rides.some((y) => x.p === y.p && !apart(p, q, x.p)));
  const groups = [];
  for (const v of visits) {
    const mine = groups.filter((g) => g.some((p) => met(p, v)));
    if (!mine.length) { groups.push([v]); continue; }
    mine[0].push(v);
    for (const g of mine.slice(1)) { mine[0].push(...g); groups.splice(groups.indexOf(g), 1); }
  }
  const n = (v) => v.rides.reduce((t, r) => t + r.n, 0);
  return groups.map((g) => {
    if (g.length === 1) return g[0];
    g.sort((a, b) => n(b) - n(a) || String(a.name).localeCompare(String(b.name)));
    const fairs = Object.assign({}, ...g.map((p) => p.fairs || {}));   // one of them saying it is enough
    return { ...g[0], ...(Object.keys(fairs).length ? { fairs } : {}), with:g.slice(1).map((p) => ({ slug: p.slug, name: p.name, rides: p.rides })) };
  });
}
// /park-days (Carter, 2026-12-22: "an updates-like page where we see a longer
// archive of these"): every rider's every day, about 40 at a time. `next` is
// where the following page starts, null at the end. A page stops between two
// dates, so people who went together are never split across it.
async function parkDaysArchive(env, offset, who) {
  const N = 40;
  let { visits } = await adminVisits(env, { open: true, limit: N + 1, offset, who });
  const more = visits.length > N;
  if (more) {
    const last = visits[N].d, whole = visits.filter((v) => v.d !== last);
    visits = whole.length ? whole : visits.slice(0, N);
  }
  return { days: await together(env, visits), next: more ? offset + visits.length : null };
}

// /admin's numbers: totals, and every rider with their counts (Carter,
// 2026-12-01). Shared by the page and by the daily snapshot below.
async function adminOverview(env) {
  const riders = await env.DB.prepare(
    "SELECT u.slug AS slug, u.name AS name, a.id IS NOT NULL AS account, a.created AS joined, " +
    "a.seen AS seen, a.is_admin AS admin, " +
    "(SELECT COUNT(DISTINCT coaster_id) FROM rides r WHERE r.user_slug = u.slug) AS credits, " +
    "(SELECT COUNT(*) FROM rides r WHERE r.user_slug = u.slug) AS rides, " +
    "(SELECT MAX(d) FROM rides r WHERE r.user_slug = u.slug) AS lastride, " +
    "(SELECT COUNT(*) FROM rides r WHERE r.user_slug = u.slug AND r.d IS NOT NULL) AS dated, " +
    "(SELECT COUNT(DISTINCT d) FROM rides r WHERE r.user_slug = u.slug AND r.d IS NOT NULL) AS days, " +
    "(SELECT COUNT(*) FROM rankings k WHERE k.user_slug = u.slug) AS ranked " +
    "FROM users u LEFT JOIN accounts a ON a.slug = u.slug " +
    "ORDER BY a.seen IS NULL, a.seen DESC, u.name COLLATE NOCASE").all();
  const one = (sql) => env.DB.prepare(sql).first().then((r) => (r && r.n) || 0);
  const [coasters, parks, rides, accounts, d1, d7, d30] = await Promise.all([
    one("SELECT COUNT(*) AS n FROM coasters"),
    one("SELECT COUNT(*) AS n FROM parks"),
    one("SELECT COUNT(*) AS n FROM rides"),
    one("SELECT COUNT(*) AS n FROM accounts"),
    one("SELECT COUNT(*) AS n FROM accounts WHERE seen > datetime('now','-1 day')"),
    one("SELECT COUNT(*) AS n FROM accounts WHERE seen > datetime('now','-7 day')"),
    one("SELECT COUNT(*) AS n FROM accounts WHERE seen > datetime('now','-30 day')"),
  ]);
  // Who follows whom, per rider. Its own query, so a database without the
  // follows table still gets the rest.
  const following = {}, followers = {};
  let follows = 0;
  try {
    for (const f of (await env.DB.prepare("SELECT follower, followee FROM follows").all()).results || []) {
      following[f.follower] = (following[f.follower] || 0) + 1;
      followers[f.followee] = (followers[f.followee] || 0) + 1;
      follows++;
    }
  } catch (e) { /* before 010-follows */ }
  // Riders' uploaded photos, per rider (Carter, 2026-12-21: "num photos
  // uploaded and by who"). Its own query: no table until the first upload.
  let photos = [];
  try {
    photos = (await env.DB.prepare(
      "SELECT p.slug AS slug, u.name AS name, COUNT(*) AS total, " +
      "SUM(p.status = 'approved') AS approved, SUM(p.status = 'pending') AS pending, SUM(p.status = 'rejected') AS rejected, " +
      "COUNT(DISTINCT p.coaster_id) AS coasters, MAX(p.at) AS last " +
      "FROM photo_uploads p LEFT JOIN users u ON u.slug = p.slug GROUP BY p.slug ORDER BY total DESC, last DESC").all()).results || [];
  } catch (e) { /* no uploads yet */ }
  // Week by week since the start, for /admin's Growth chart (Carter, 2026-12-21).
  // wk is the Monday the week starts; k riders (accounts made), rides (rides and
  // credits logged), coasters (added), photos (uploaded).
  let growth = [];
  try {
    growth = (await env.DB.prepare(
      "WITH w AS (SELECT date(substr(created,1,10),'-6 days','weekday 1') wk, 'riders' k, 1 v FROM accounts " +
      "UNION ALL SELECT date(substr(at,1,10),'-6 days','weekday 1'), 'rides', COALESCE(json_extract(detail,'$.rides'),n,1) FROM activity WHERE kind IN ('rides','credits','import') " +   // an import's n is its credits
      "UNION ALL SELECT date(substr(at,1,10),'-6 days','weekday 1'), 'coasters', 1 FROM activity WHERE kind = 'coaster_added' " +
      "UNION ALL SELECT date(substr(at,1,10),'-6 days','weekday 1'), 'photos', 1 FROM photo_uploads) " +
      "SELECT wk, k, SUM(v) AS v FROM w WHERE wk IS NOT NULL GROUP BY wk, k ORDER BY wk").all()).results || [];
  } catch (e) { /* a table missing: no chart */ }
  // The same rides by the day they were RIDDEN (Carter, 2026-12-21: "i like this
  // figure but want to show dates too"): months for the long view, days for the
  // last 31, and how many have no date at all. One pass over rides.
  const ridden = { months: {}, days: {}, undated: 0 };
  try {
    const today = new Date().toISOString().slice(0, 10), from = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    for (const r of (await env.DB.prepare("SELECT d, COUNT(*) AS n FROM rides GROUP BY d").all()).results || []) {
      if (!r.d) { ridden.undated += r.n; continue; }
      if (r.d > today) continue;
      const m = r.d.slice(0, 7);
      ridden.months[m] = (ridden.months[m] || 0) + r.n;
      if (r.d >= from) ridden.days[r.d] = r.n;
    }
  } catch (e) { /* no chart */ }
  return { ok: true, now: new Date().toISOString(), photos, growth, ridden,
    totals: { riders: (riders.results || []).length, accounts, coasters, parks, rides, follows,
              active: { day: d1, week: d7, month: d30 } },
    riders: (riders.results || []).map((r) => ({ ...r, account: !!r.account, admin: !!r.admin,
      following: following[r.slug] || 0, followers: followers[r.slug] || 0 })) };
}
// Once a day, /admin's numbers saved (migrations/295-admin-stats.sql), so they
// can be charted later (Carter, 2026-12-01: "tracking all the admin stats so I
// can do charts"). One row per UTC day, the first cron run of the day; the
// table missing means nothing is saved, never an error.
async function adminDaily(env, t) {
  const day = new Date(t).toISOString().slice(0, 10);
  try { if (await env.DB.prepare("SELECT 1 FROM admin_stats WHERE day = ?").bind(day).first()) return; }
  catch (e) { return; }
  const o = await adminOverview(env), R = o.riders, N = R.length;
  const cnt = (f) => R.filter(f).length, sum = (k) => R.reduce((a, r) => a + (r[k] || 0), 0);
  const withCredits = R.filter((r) => r.credits > 0);
  const data = {
    riders: N, accounts: o.totals.accounts, coasters: o.totals.coasters, parks: o.totals.parks,
    active_day: o.totals.active.day, active_week: o.totals.active.week, active_month: o.totals.active.month,
    credits: sum("credits"), rides: o.totals.rides, days: sum("days"), ranked: sum("ranked"), follows: o.totals.follows,
    follow_someone: cnt((r) => r.following > 0), have_follower: cnt((r) => r.followers > 0),
    log_rerides: cnt((r) => r.rides > r.credits), log_dated: cnt((r) => r.dated > 0),
    nothing_logged: cnt((r) => !r.credits), nothing_ranked: cnt((r) => !r.ranked), ranked_10: cnt((r) => r.ranked >= 10),
    avg_credits: withCredits.length ? Math.round(sum("credits") / withCredits.length) : 0,
  };
  await env.DB.prepare("INSERT OR IGNORE INTO admin_stats (day, at, data) VALUES (?, ?, ?)")
    .bind(day, new Date(t).toISOString(), JSON.stringify(data)).run();
}
// Daily since 2026-12-07 (Carter: the arrows should mean "moved in the last
// seven days", not "since Monday"), so /api/rank-snapshot can hand back the copy
// from exactly a week ago. The column is still called week; it is the day.
// Day copies older than three weeks go, except Mondays.
async function weeklyRankSnapshot(env, t) {
  const d = new Date(t);
  if (d.getUTCHours() < 10) return;
  const week = d.toISOString().slice(0, 10);
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS rank_snapshots (week TEXT PRIMARY KEY, at TEXT NOT NULL, data TEXT NOT NULL)").run();
  if (await env.DB.prepare("SELECT 1 FROM rank_snapshots WHERE week = ?").bind(week).first()) return;
  const old = new Date(t - 21 * 864e5).toISOString().slice(0, 10);
  await env.DB.prepare("DELETE FROM rank_snapshots WHERE week < ? AND strftime('%w', week) <> '1'").bind(old).run();
  const rankings = await getAllRankings(env);
  const credits = Object.fromEntries(((await env.DB.prepare("SELECT user_slug, COUNT(DISTINCT coaster_id) AS n FROM rides GROUP BY user_slug").all()).results || []).map(r => [r.user_slug, r.n]));
  await env.DB.prepare("INSERT OR IGNORE INTO rank_snapshots (week, at, data) VALUES (?, ?, ?)")
    .bind(week, d.toISOString(), JSON.stringify({ rankings: rankings.map(r => ({ slug: r.slug, order: r.order || [] })), credits })).run();
}
// Who may save a trip link: its maker and the riders on it (the with= list of
// its address).
function tripEditors(row) {
  let w = [];
  try { w = (new URL(row.url, "https://x").searchParams.get("with") || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean); } catch (e) {}
  return [row.owner].concat(w).filter(Boolean);
}
// A trip made private: its "planned a trip" and "renamed a trip" lines come off
// /updates, under every name it has had. Only lines by the people on it.
async function forgetTripActivity(env, row) {
  const who = [...new Set(tripEditors(row))];
  if (!who.length || !row.name) return;
  try {
    const inWho = " AND actor IN (" + who.map(() => "?").join(",") + ")";
    const rows = (await env.DB.prepare("SELECT rowid AS rid, kind, subject, detail FROM activity WHERE kind IN ('trip_saved', 'trip_renamed')" + inWho + " ORDER BY at DESC, rowid DESC").bind(...who).all()).results || [];
    let name = row.name;
    for (const r of rows) {
      if (r.subject !== name) continue;
      await env.DB.prepare("DELETE FROM activity WHERE rowid = ?").bind(r.rid).run();
      if (r.kind === "trip_saved") break;
      try { name = JSON.parse(r.detail || "{}").from || name; } catch (e) { /* the same name */ }
    }
  } catch (e) { if (!/no such table/i.test(String(e && e.message || e))) throw e; }
}
// A source's coaster with no name, only a Wikidata id ("Q123456"), goes in as
// "Unknown" (Carter, 2026-11-25), the name unnamed rides already use; a second
// one at the same park is "Unknown (2)" and so on, since names are unique per park.
// So does a park-table row the source itself calls "unknown" / "Unknown
// Out-and-Back" / "Unnamed" (Carter, 2026-11-30: "keep the unknown ones as Unknown").
const UNNAMED = /^(Q\d+|unknown\b.*|unnamed\b.*)$/i;
async function openName(env, park, name) {
  if (!UNNAMED.test(String(name || "").trim())) return name;
  for (let n = 1; n < 50; n++) {
    const t = n === 1 ? "Unknown" : "Unknown (" + n + ")";
    if (!await env.DB.prepare("SELECT 1 FROM coasters WHERE park = ? AND lower(name) = lower(?)").bind(park, t).first()) return t;
  }
  return name;
}
async function openClosedNoDate(env, refs) {
  let dead = false;
  for (const r of refs) {
    const st = await env.DB.prepare("SELECT v FROM open_raw WHERE source = ? AND ref = ? AND k = 'status'").bind(r.source, r.ref).first();
    if (st && /defunct|not operat|nicht in betrieb|sbno|storage|closed|removed|demolish|relocat/i.test(st.v || "")) dead = true;
    if (await env.DB.prepare("SELECT 1 FROM open_record_facts WHERE source = ? AND ref = ? AND field = 'closed' AND value IS NOT NULL AND value <> ''").bind(r.source, r.ref).first()) return false;
  }
  if (!dead) return false;
  // A rough closing time ("c. 1970s", "1961 or earlier to c. 1970s") is a
  // closing year all the same (Carter, 2026-11-25: "could we just write 1970
  // as closing date in that instance moving forward"): the last year named, a
  // decade read as its first year, recorded as the source's closed fact (year
  // precision) so the add takes it.
  for (const r of refs) {
    const row = await env.DB.prepare("SELECT v FROM open_raw WHERE source = ? AND ref = ? AND k IN ('closed', 'closing_date', 'close_date', 'schliessung') AND v IS NOT NULL AND v <> '' LIMIT 1").bind(r.source, r.ref).first();
    const ys = row ? String(row.v).match(/\b(1[89]\d\d|20\d\d)s?\b/g) : null;
    if (!ys) continue;
    const y = ys[ys.length - 1].slice(0, 4);
    await env.DB.prepare("INSERT OR REPLACE INTO open_record_facts (source, ref, field, value, prec, cites_rcdb) VALUES (?, ?, 'closed', ?, 'year', 0)").bind(r.source, r.ref, y).run();
    return false;
  }
  // No closing time at all: it still goes in, as defunct with the date unknown
  // (Carter, 2026-11-25: "make it accept defunct without a closing date"),
  // stored as closed '?' / closedPrec 'unknown' — a closed value, so every page
  // treats it as defunct, and pages show "date unknown" for it.
  if (refs[0]) await env.DB.prepare("INSERT OR REPLACE INTO open_record_facts (source, ref, field, value, prec, cites_rcdb) VALUES (?, ?, 'closed', '?', 'unknown', 0)").bind(refs[0].source, refs[0].ref).run();
  return false;
}
async function setOpenChoice(env, acct, id, field, source, typed) {
  const isName = field === "name";
  if (!OPEN_FIELDS.includes(field) && !isName) return err(400, "unknown field");
  if (isName && source && source !== "manual" && !OPEN_SOURCE_ORDER.hasOwnProperty(source)) return err(400, "unknown source");
  try { await env.DB.prepare("SELECT 1 FROM open_choices LIMIT 1").first(); }
  catch (e) { return err(503, "run migrations/190-open-choices.sql first"); }
  if (!source) {
    await env.DB.prepare("DELETE FROM open_choices WHERE coaster_id = ? AND field = ?").bind(id, field).run();
    return json({ ok: true, pick: null });
  }
  let value;
  if (isName && source !== "manual") {
    // A source's own name for the coaster it is linked to.
    const row = await env.DB.prepare(
      "SELECT i.name FROM open_links l JOIN open_items i ON i.source = l.source AND i.ref = l.ref WHERE l.coaster_id = ? AND l.source = ?").bind(id, source).first();
    if (!row || !row.name) return err(404, "that source has no name here");
    value = row.name;
  } else if (isName) {
    // Ours kept, or one typed by hand.
    value = String(typed || "").replace(/\s+/g, " ").trim().slice(0, 120);
    if (!value) return err(400, "name required");
  } else if (source === "site" || source === "manual") {
    // The current value, recorded as 'manual': the new dataset names no RCDB
    // source, ever (Carter, 2026-11-19: "'manual' can be a fine entry. just
    // don't want to link to rcdb"). He reviews the manual ones after launch.
    const row = await env.DB.prepare("SELECT * FROM coasters WHERE id = ?").bind(id).first();
    if (!row) return err(404, "no such coaster");
    value = row[field];
    source = "manual";
  } else {
    const row = await env.DB.prepare("SELECT value FROM open_facts WHERE coaster_id = ? AND field = ? AND source = ?").bind(id, field, source).first();
    if (!row) return err(404, "that source has no value here");
    value = row.value;
  }
  value = value == null ? null : String(value);
  await env.DB.prepare(
    "INSERT OR REPLACE INTO open_choices (coaster_id, field, source, value, chosen_by, at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(id, field, source, value, acct ? (acct.slug || acct.name || "admin") : "admin", new Date().toISOString()).run();
  return json({ ok: true, pick: [source, value] });
}

async function haveClones(env) {
  try { await env.DB.prepare("SELECT 1 FROM clone_groups LIMIT 1").first(); return true; }
  catch (e) { return false; }
}

// Every group with its members. One query, grouped in JS: there are tens of
// these, not thousands, and two round trips to D1 cost more than the loop.
async function getClones(env) {
  const { results } = await env.DB.prepare(
    "SELECT g.id AS id, g.name AS name, g.note AS note, m.coaster AS coaster " +
    "FROM clone_groups g LEFT JOIN clone_members m ON m.group_id = g.id " +
    "ORDER BY g.id"
  ).all();
  const by = new Map();
  for (const r of results) {
    let g = by.get(r.id);
    if (!g) { g = { id: r.id, name: r.name, note: r.note || "", ids: [] }; by.set(r.id, g); }
    if (r.coaster != null) g.ids.push(r.coaster);
  }
  return [...by.values()];
}

// Coasters that share a name AND a model, which is the only automatic signal
// worth trusting: name alone puts three different rides under "Batman: The
// Ride" (a B&M Invert, a FreeSpin and an SLC) and five under "Goliath", while
// model alone lumps every B&M Invert in the world together. Anything already
// in a group is left out — a suggestion you have answered is not a suggestion.
async function suggestClones(env) {
  const { results } = await env.DB.prepare(
    "SELECT c.id AS id, c.name AS name, c.park AS park, c.model AS model " +
    "FROM coasters c LEFT JOIN clone_members m ON m.coaster = c.id " +
    "WHERE m.coaster IS NULL AND c.name <> '' AND c.model IS NOT NULL AND c.model <> '' " +
    "ORDER BY c.name, c.park"
  ).all();
  const by = new Map();
  for (const c of results) {
    const key = String(c.name).trim().toLowerCase() + " | " + String(c.model).trim();
    if (!by.has(key)) by.set(key, { name: String(c.name).trim(), note: String(c.model).trim(), members: [] });
    by.get(key).members.push({ id: c.id, park: c.park || "" });
  }
  return [...by.values()]
    .filter((g) => g.members.length > 1)
    .sort((a, b) => b.members.length - a.members.length || a.name.localeCompare(b.name));
}

async function haveRiderCats(env) {
  try { await env.DB.prepare("SELECT 1 FROM rider_categories LIMIT 1").first(); return true; }
  catch (e) { return false; }
}

// Everything the ranking page needs to draw one rider's categories, as ONE flat
// list: the site's set and that rider's own, each carrying whether it is
// official, whether they have it switched off, and whether it shows numbers.
//
// The page should not have to know there are two tables. It does need to know
// which is which — an official one is the same on everybody's list, which is
// the whole reason it wears a mark — so that is a field, not a second array.
//
// `c1` is clone_groups id 1 and `r7` is rider_categories id 7: two id spaces
// that would otherwise collide the moment a rider's third category met the
// site's third. Every preference is keyed by that string.
async function getCategories(env, slug) {
  const site = await haveClones(env) ? await getClones(env) : [];
  let own = [], prefs = {};

  if (await haveRiderCats(env)) {
    const { results } = await env.DB.prepare(
      "SELECT c.id AS id, c.name AS name, c.note AS note, m.coaster AS coaster " +
      "FROM rider_categories c LEFT JOIN rider_category_members m ON m.cat_id = c.id " +
      "WHERE c.user_slug = ? ORDER BY c.id"
    ).bind(slug).all();
    const by = new Map();
    for (const r of results) {
      let g = by.get(r.id);
      if (!g) { g = { id: r.id, name: r.name, note: r.note || "", ids: [] }; by.set(r.id, g); }
      if (r.coaster != null) g.ids.push(r.coaster);
    }
    own = [...by.values()];
    const row = await env.DB.prepare(
      "SELECT prefs FROM category_prefs WHERE user_slug = ?").bind(slug).first();
    // A blob somebody hand-edited in the D1 console should not take the ranking
    // page down: unreadable preferences are no preferences.
    if (row && row.prefs) { try { prefs = JSON.parse(row.prefs) || {}; } catch (e) { prefs = {}; } }
  }

  const off = new Set(Array.isArray(prefs.off) ? prefs.off : []);
  const nums = new Set(Array.isArray(prefs.nums) ? prefs.nums : []);
  // Rides that belong to a category but are ranked on their own.
  const pulled = (Array.isArray(prefs.pulled) ? prefs.pulled : [])
    .map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0);
  const dress = (g, key) => ({
    key, id: g.id, name: g.name, note: g.note || "", ids: g.ids,
    official: key.charAt(0) === "c", off: off.has(key), nums: nums.has(key),
  });
  return {
    slug,
    // Off by default would mean nobody ever sees this. On by default with every
    // category still a deliberate choice is the middle: the machinery is ready,
    // and an empty list is what somebody who has chosen nothing gets.
    on: prefs.on !== false,
    pulled,
    // The raw keys too, for the categories the PAGE builds (racing pairs,
    // "d" + id — see addRacers in rankings.html): the server has no row to
    // hang off/nums on for those, so it hands the lists back as stored.
    offKeys: [...off], numKeys: [...nums],
    keptKeys: Array.isArray(prefs.kept) ? prefs.kept : [],
    categories: site.map((g) => dress(g, "c" + g.id))
      .concat(own.map((g) => dress(g, "r" + g.id))),
  };
}

// Both directions at once, as people rather than slugs — the page shows faces
// and names on both lists, and one query per side here saves it a fetch per
// name. Retried without `avatar` for the same reason getUsers() is: a database
// without migration 008 must still answer.
async function getFollows(env, slug) {
  const SQL = (cols, join, where) =>
    "SELECT " + cols + " FROM follows f JOIN users u ON u.slug = f." + join +
    " WHERE f." + where + " = ? ORDER BY u.name COLLATE NOCASE";
  const ask = async (cols) => {
    const [a, b] = await Promise.all([env.DB.prepare(SQL(cols, "follower", "followee")).bind(slug).all(),
                                      env.DB.prepare(SQL(cols, "followee", "follower")).bind(slug).all()]);
    return { followers: a.results, following: b.results };
  };
  try { return await ask("u.slug AS slug, u.name AS name, u.avatar AS avatar"); }
  catch (e) { return await ask("u.slug AS slug, u.name AS name"); }
}

// ---- Ride log -------------------------------------------------------------
// One shape for every rider:  { user, rides:[{ i, c, d }] }
// One row per ride, each with the row id so an individual mis-tapped ride can
// be deleted, and `d` null when the date is not known. Undated rows sort last:
// they are still credits, they just have no place on a calendar.
async function getRides(env, slug) {
  const [u, results, dbl, fairs, ones] = await Promise.all([
    env.DB.prepare("SELECT * FROM users WHERE slug = ?").bind(slug).first(),
    ridesWithAbout(env, "SELECT id, coaster_id, d FROM rides WHERE user_slug = ? ORDER BY d IS NULL, d, id", slug),
    doublesOf(env, slug), fairsOf(env, slug), onesOf(env, slug)]);
  if (!u) return null;
  const out = { user: u.name, rides: results.map(x => ({ i: x.id, c: x.coaster_id, d: x.d, ...(x.about ? { a: x.about } : {}) })) };
  // Möbius coasters this rider counts as two credits; left out when none.
  if (dbl.length) out.doubles = dbl;
  if (ones.length) out.ones = ones;
  if (fairs.length) out.fairs = fairs;
  return out;
}

// D1 caps bound parameters per statement (SQLITE_MAX_VARIABLE_NUMBER, ~100), so
// any "WHERE id IN (?,?,…)" built from a user's list has to be asked in chunks.
// Both callers below are list-shaped and unbounded in practice — a pasted import
// or a ranking past 100 rides — and an unchunked lookup fails the whole write
// with "too many SQL variables" rather than degrading.
const SQL_VARS = 90;
async function knownCoasterIds(env, ids) {
  const known = new Set();
  for (let i = 0; i < ids.length; i += SQL_VARS) {
    const part = ids.slice(i, i + SQL_VARS);
    const { results } = await env.DB.prepare(
      "SELECT id FROM coasters WHERE id IN (" + part.map(() => "?").join(",") + ")"
    ).bind(...part).all();
    for (const r of results) known.add(r.id);
  }
  return known;
}

// The ones nobody can have ridden: announced with no year, or opening in a later
// year (Carter, 2026-12-26: a rider had Magic Kingdom's unbuilt one). One due this
// year may have opened early or soft-opened, so it is let through.
async function unopenedIds(env, ids) {
  if (!ids.length) return new Set();
  const { results } = await env.DB.prepare(
    "SELECT id FROM coasters WHERE id IN (SELECT value FROM json_each(?)) AND closed IS NULL AND (" +
    "(opened IS NULL AND yr IS NULL AND openedPrec = 'soon') OR CAST(substr(COALESCE(opened, yr), 1, 4) AS INTEGER) > ?)"
  ).bind(JSON.stringify(ids), new Date().getUTCFullYear()).all();
  return new Set(results.map(r => r.id));
}
const NOT_OPEN = "that coaster hasn't opened yet";
// A day still to come anywhere on Earth (14 hours past UTC).
const notYet = (d) => d > new Date(Date.now() + 14 * 3600e3).toISOString().slice(0, 10);

// A coaster merged away while somebody had a page open (Carter, 2026-12-23: a
// rider's typo merged while they were still logging it): the id they send is
// gone, and the merge's activity row says where it went. Map(old id -> living
// id) for the ids that are not on the list and can be followed.
async function mergedInto(env, ids) {
  const known = await knownCoasterIds(env, ids), out = new Map();
  for (const id of ids.filter((i) => !known.has(i)).slice(0, 20)) {
    let at = id;
    for (let hop = 0; hop < 5; hop++) {
      const m = await env.DB.prepare(
        "SELECT json_extract(detail, '$.to') AS t FROM activity WHERE kind = 'coaster_merged' AND json_extract(detail, '$.from') = ? ORDER BY id DESC LIMIT 1"
      ).bind(at).first().catch(() => null);
      if (!m || !m.t) break;
      at = Number(m.t);
      if ((await knownCoasterIds(env, [at])).has(at)) { out.set(id, at); break; }
    }
  }
  return out;
}

// The next coaster id, for use inside an INSERT: past every id ever added, so a
// merged or deleted coaster's number is never given to a new ride.
const NEXT_COASTER_ID = "(SELECT MAX((SELECT COALESCE(MAX(id), 0) FROM coasters), " +
  "(SELECT COALESCE(MAX(json_extract(detail, '$.id')), 0) FROM activity WHERE kind = 'coaster_added')) + 1)";

// Credits are the headline number (distinct rides — a relocated coaster's two
// rows are one, see getSummary); rides counts the laps.
async function userTotal(env, slug) {
  let t;
  try {
    t = await env.DB.prepare(
      "SELECT COUNT(DISTINCT COALESCE(sr.ride, r.coaster_id)) AS credits, COUNT(*) AS rides " +
      "FROM rides r LEFT JOIN same_ride sr ON sr.coaster = r.coaster_id WHERE r.user_slug = ?"
    ).bind(slug).first();
  } catch (e) {
    t = await env.DB.prepare(
      "SELECT COUNT(DISTINCT coaster_id) AS credits, COUNT(*) AS rides FROM rides WHERE user_slug = ?"
    ).bind(slug).first();
  }
  if (!t) return { credits: 0, rides: 0 };
  return { credits: t.credits + (await doublesOf(env, slug)).length - (await oneRows(env, slug)).length, rides: t.rides };
}

// Add rides in one batch: { user, d:"YYYY-MM-DD"|null, entries:[{c,n}] }.
//
// Two ways in, one write path. A park day carries a date and a lap count per
// coaster. A list built from memory carries neither: d is null and every entry
// is a single row, because "I have ridden this" is one ride's worth of fact.
// Passing d null is therefore explicit, not a missing field — see the null
// check below, which distinguishes "no date given" from "bad date given".
//
// EVERY coaster id is validated up front and the whole batch is rejected if any
// is unknown — a typo must never half-log a day. Returns {added, total, date}.
// Change a day that is already logged: laps up or down, a coaster off the day,
// a coaster onto it, or the whole day onto another date. Carter's follow-up
// from the day /log shipped, built 2026-09-21.
//
// Rides are one row per lap, so a lap count is a number of rows and editing
// it means making the rows match: fewer wanted than held deletes the newest
// extras, more inserts the difference, a coaster left out of `entries` loses
// every row it had that day. Rows that stay are the SAME rows — nothing is
// deleted and re-inserted — which is what keeps ride ids stable for anything
// holding one, and it is why moving the day is an UPDATE of `d` on the rows
// rather than a copy: the handoff's note on this was right. A move onto a date
// that already has rides merges the two days, which is what "put this on the
// 14th" means when the 14th exists.
//
// `entries` is the whole day as it should be afterwards, not a diff. An empty
// list is allowed and empties the day — with no `to`, that removes it.
async function editDay(env, b) {
  const slug = String(b && b.user || "").toLowerCase();
  const u = await env.DB.prepare("SELECT * FROM users WHERE slug = ?").bind(slug).first();
  if (!u) return { bad: [400, "no such user"] };
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const d = String(b && b.d || "");
  // A park's rides with only a year or a month: they can be deleted, not changed.
  if (ABOUT.test(d) && b.park && Array.isArray(b.entries) && !b.entries.length) {
    const { results } = await env.DB.prepare(
      "SELECT id, coaster_id AS c FROM rides WHERE user_slug = ? AND d IS NULL AND about = ? AND coaster_id IN (SELECT id FROM coasters WHERE park = ?)"
    ).bind(slug, d, String(b.park)).all();
    if (!results.length) return { bad: [404, "no rides there with that date"] };
    await env.DB.prepare("DELETE FROM rides WHERE d IS NULL AND id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(results.map((r) => r.id))).run();
    const off = [...new Set(results.map((r) => r.c))];
    await untick(env, slug, off);
    await unrankGone(env, slug, off);
    await moveVisitFairs(env, slug, d, d);
    return { added: 0, removed: results.length, moved: false, onDay: 0, coasters: 0, ...(await userTotal(env, slug)) };
  }
  if (!DAY.test(d)) return { bad: [400, "need d as YYYY-MM-DD"] };
  const to =(b && b.to != null && b.to !== "") ? String(b.to) : null;
  if (to !== null && !DAY.test(to)) return { bad: [400, "need to as YYYY-MM-DD or null"] };
  if (to !== null && to !== d && notYet(to)) return { bad: [400, "that date hasn't happened yet"] };
  if (!Array.isArray(b && b.entries)) return { bad: [400, "need entries"] };

  const want = new Map();                        // coaster -> laps wanted
  for (const e of b.entries) {
    const c = Number(e && e.c);
    if (!Number.isInteger(c) || c <= 0) return { bad: [400, "bad coaster id"] };
    let n = Math.round(Number(e && e.n));
    if (!Number.isFinite(n) || n < 1) n = 1;
    if (n > 200) n = 200;                        // the same laps clamp as addRides
    want.set(c, (want.get(c) || 0) + n);
  }
  for (const [was, now] of await mergedInto(env, [...want.keys()])) {
    want.set(now, (want.get(now) || 0) + want.get(was)); want.delete(was);
  }
  const ids = [...want.keys()];
  if (ids.length) {
    const known = await knownCoasterIds(env, ids);
    const unknown = ids.filter(i => !known.has(i));
    if (unknown.length) return { bad: [400, "unknown coaster id(s): " + unknown.join(", ")] };
  }

  const { results: have } = await env.DB.prepare(
    "SELECT id, coaster_id FROM rides WHERE user_slug = ? AND d = ? ORDER BY id"
  ).bind(slug, d).all();
  if (!have.length) return { bad: [404, "no rides on that day"] };
  const held = new Map();                        // coaster -> [row ids], oldest first
  for (const r of have) { if (!held.has(r.coaster_id)) held.set(r.coaster_id, []); held.get(r.coaster_id).push(r.id); }

  if ((await unopenedIds(env, ids.filter(i => !held.has(i)))).size) return { bad: [400, NOT_OPEN] };

  const batch = [];
  let added = 0, removed = 0;
  for (const [c, rows] of held) {
    const n = want.get(c) || 0;
    // Newest first off the end: the lap you added by mistake is the one you
    // just added, and the oldest row is the one most likely to be referenced.
    // One statement however many laps: a day can hold 200 of one ride.
    const cut = rows.slice(n);
    if (cut.length) { batch.push(env.DB.prepare("DELETE FROM rides WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(cut))); removed += cut.length; }
  }
  const more = [];
  for (const [c, n] of want) for (let k = (held.get(c) || []).length; k < n; k++) more.push(c);
  if (more.length) {
    batch.push(env.DB.prepare("INSERT INTO rides (user_slug,coaster_id,d) SELECT ?, value, ? FROM json_each(?) ORDER BY key").bind(slug, d, JSON.stringify(more)));
    added = more.length;
  }
  const moved = to !== null && to !== d;
  // After the reconcile, so the new rows move with the day too.
  if (moved) batch.push(env.DB.prepare("UPDATE rides SET d = ? WHERE user_slug = ? AND d = ?").bind(to, slug, d));
  if (batch.length) await env.DB.batch(batch);
  const off = [...held.keys()].filter((c) => !want.has(c));
  if (removed && off.length) await untick(env, slug, off);
  if (removed) await unrankGone(env, slug, off);
  if (moved) await moveVisitFairs(env, slug, d, to);
  await moveVisitFairs(env, slug, moved ? to : d, moved ? to : d);
  // A coaster added to the day, or the whole day moved back to when it was.
  await swapTicks(env, slug, moved ? ids : ids.filter((c) => !held.has(c)));

  const after = [...want.values()].reduce((a, n) => a + n, 0);
  await recordActivity(env, "day_edited", {
    actor: slug,
    subject: await parkLabel(env, ids.length ? ids : [...held.keys()]),
    n: after,
    detail: { date: d, to: moved ? to : null, added, removed, rides: after, coasters: ids.length },
  });
  // `rides` and `credits` are the rider's TOTALS, from userTotal, the same two
  // numbers every other write reports; the day's own count is `onDay`. Not
  // `rides: after` — that name is taken by the total and the spread would win.
  return { added, removed, moved, onDay: after, coasters: ids.length, ...(await userTotal(env, slug)) };
}

// "Split by park" (Carter, 2026-12-27, a rider with ten parks in four countries on
// one day): { user, d, split: [{ park, to }] }. Every ride at `park` that day goes
// to `to`: a day, "2019-06", "2019", or null for no date. The same rows, so nothing
// is added or removed; a park not named stays where it is.
async function splitDay(env, b) {
  const slug = String(b && b.user || "").toLowerCase(), d = String(b && b.d || "");
  const u = await env.DB.prepare("SELECT slug FROM users WHERE slug = ?").bind(slug).first();
  if (!u) return { bad: [400, "no such user"] };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return { bad: [400, "need d as YYYY-MM-DD"] };
  if (!Array.isArray(b.split) || !b.split.length || b.split.length > 60) return { bad: [400, "need split"] };
  const abt = await hasAbout(env), today = new Date(Date.now() + 14 * 3600e3).toISOString(), go = new Map();
  for (const s of b.split) {
    const park = String(s && s.park || ""), to = s && s.to != null && s.to !== "" ? String(s.to) : null;
    if (!park || go.has(park)) return { bad: [400, "need each park once"] };
    if (to !== null) {
      const t = /^\d{4}-\d{2}-\d{2}$/.test(to) ? new Date(to + "T00:00:00Z") : null;
      if (t ? isNaN(t) || t.toISOString().slice(0, 10) !== to : !ABOUT.test(to)) return { bad: [400, "pick a real date for " + park] };
      if (to < "1880" || to > today.slice(0, to.length)) return { bad: [400, "that date hasn't happened yet"] };
      if (!t && !abt) return { bad: [503, "run migrations/670-year-rides.sql first"] };
    }
    if (to !== d) go.set(park, to);
  }
  const { results } = await env.DB.prepare(
    "SELECT r.id, r.coaster_id AS c, c.park FROM rides r JOIN coasters c ON c.id = r.coaster_id WHERE r.user_slug = ? AND r.d = ?").bind(slug, d).all();
  const by = {};
  for (const r of results) (by[r.park] = by[r.park] || []).push(r);
  const gone = [...go.keys()].filter((p) => !by[p]);
  if (gone.length) return { bad: [409, "no rides at " + gone[0] + " that day any more. Close this and try again"] };
  if (!go.size) return { bad: [400, "nothing to move"] };
  const batch = [], bare = [], dated = [];
  let moved = 0;
  for (const [park, to] of go) {
    const day = to && to.length === 10 ? to : null, rs = by[park];
    batch.push(env.DB.prepare("UPDATE rides SET d = ?" + (abt ? ", about = ?" : "") + " WHERE user_slug = ? AND d = ? AND id IN (SELECT value FROM json_each(?))")
      .bind(day, ...(abt ? [day ? null : to] : []), slug, d, JSON.stringify(rs.map((r) => r.id))));
    moved += rs.length;
    (to === null ? bare : dated).push(...rs.map((r) => r.c));
  }
  await env.DB.batch(batch);
  if (bare.length) await untick(env, slug, bare);
  await swapTicks(env, slug, dated);
  for (const [park, to] of go) await moveVisitFairs(env, slug, d, to, park);
  // "logged 14 rides at Legendia" says when they were ridden: that park's lines move too.
  try {
    await env.DB.batch([...go].map(([park, to]) => env.DB.prepare(
      "UPDATE activity SET detail = json_set(detail, '$.date', ?, '$.about', ?) WHERE kind = 'rides' AND actor = ? AND subject = ? AND json_extract(detail, '$.date') = ?"
    ).bind(to && to.length === 10 ? to : null, to && to.length < 10 ? to : null, slug, park, d)));
  } catch (e) { console.error("splitDay activity", e); }
  await recordActivity(env, "day_edited", {
    actor: slug, subject: go.size === 1 ? [...go.keys()][0] : go.size + " parks", n: results.length - moved,
    detail: { date: d, to: null, added: 0, removed: 0, split: go.size, rides: results.length - moved },
  });
  return { moved, parks: go.size, left: results.length - moved, ...(await userTotal(env, slug)) };
}

// A ride that has just left a rider's credits leaves their ranking too (Carter,
// 2026-12-24: "rides need to be pulled from rankings if theyre not on credit
// list"), and the places below close up. `ids`: the coasters a write took rides
// off; one still ridden, here or at another stop of the same ride, stays put.
async function unrankGone(env, slug, ids) {
  ids = [...new Set((ids || []).map(Number))].filter((i) => Number.isInteger(i) && i > 0);
  if (!slug || !ids.length) return 0;
  const ridden = "SELECT 1 FROM rides r WHERE r.user_slug = k.user_slug AND ";
  const gone = [];
  for (let i = 0; i < ids.length; i += SQL_VARS - 1) {
    const part = ids.slice(i, i + SQL_VARS - 1), head = "SELECT k.coaster_id AS c, k.pos AS pos FROM rankings k WHERE k.user_slug = ? AND k.coaster_id IN (" +
      part.map(() => "?").join(",") + ") AND NOT EXISTS (" + ridden + "r.coaster_id = k.coaster_id)";
    let got;
    try {
      got = await env.DB.prepare(head + " AND NOT EXISTS (" + ridden + "r.coaster_id IN (SELECT b.coaster FROM same_ride a JOIN same_ride b ON b.ride = a.ride WHERE a.coaster = k.coaster_id))").bind(slug, ...part).all();
    } catch (e) { got = await env.DB.prepare(head).bind(slug, ...part).all(); }   // same_ride not there yet
    gone.push(...got.results);
  }
  if (!gone.length) return 0;
  gone.sort((a, b) => b.pos - a.pos);   // from the bottom, so each place is still right when its turn comes
  const batch = [];
  for (const g of gone) {
    batch.push(env.DB.prepare("DELETE FROM rankings WHERE user_slug = ? AND coaster_id = ?").bind(slug, g.c));
    batch.push(env.DB.prepare("UPDATE rankings SET pos = pos - 1 WHERE user_slug = ? AND pos > ?").bind(slug, g.pos));
  }
  await env.DB.batch(batch);
  return gone.length;
}

// "Edit undated ride count" (Carter, 2026-12-24): { user, coaster_id, was, n }
// makes the rider's undated rows for one coaster number exactly n. Dated rows
// are never touched. `was` is the count their screen showed: if it has moved
// since, nothing changes. Never empties the credit; Remove does that, asking.
const ABOUT = /^\d{4}(-(0[1-9]|1[0-2]))?$/;
async function hasAbout(env) {
  try { await env.DB.prepare("SELECT about FROM rides LIMIT 1").first(); return true; } catch (e) { return false; }
}
// Which fair a fair operator's coasters were ridden at (Carter, 2026-12-27: "when people
// log visits it will say fair not fair operator"). visit_fairs (695) holds one row per
// rider, date (a day, "2019-06" or "2019") and operator; no ride is ever touched. Reads
// answer [[date, operator, fair]], and nothing at all before the migration.
async function fairsOf(env, slug) {
  try {
    const { results } = await env.DB.prepare("SELECT d, operator, fair FROM visit_fairs WHERE user_slug = ? ORDER BY d, operator").bind(slug).all();
    return results.map((r) => [r.d, r.operator, r.fair]);
  } catch (e) { busy(e); return []; }
}
// `want`: { operator: fair or null }. Only a fair the site knows, and only for an
// operator they have rides with on that date. Returns the date's { operator: fair } after.
async function setVisitFairs(env, slug, d, want) {
  try {
    for (const [op, f] of Object.entries(want && typeof want === "object" ? want : {}).slice(0, 20)) {
      if (!f) { await env.DB.prepare("DELETE FROM visit_fairs WHERE user_slug = ? AND d = ? AND operator = ?").bind(slug, d, op).run(); continue; }
      await env.DB.prepare("INSERT OR REPLACE INTO visit_fairs (user_slug, d, operator, fair, at) SELECT ?1, ?2, p.name, ?4, ?5 FROM parks p WHERE p.name = ?3 AND p.travel = 1 " +
        "AND (EXISTS (SELECT 1 FROM fair_events WHERE fair = ?4) OR EXISTS (SELECT 1 FROM fair_lineups WHERE fair = ?4)) " +
        "AND EXISTS (SELECT 1 FROM rides r JOIN coasters c ON c.id = r.coaster_id WHERE r.user_slug = ?1 AND " + (d.length === 10 ? "r.d = ?2" : "r.d IS NULL AND r.about = ?2") + " AND c.park = ?3)")
        .bind(slug, d, op, String(f), new Date().toISOString()).run();
    }
    const { results } = await env.DB.prepare("SELECT operator, fair FROM visit_fairs WHERE user_slug = ? AND d = ?").bind(slug, d).all();
    return Object.fromEntries(results.map((r) => [r.operator, r.fair]));
  } catch (e) {
    if (!/no such table/i.test(String(e && e.message || e))) console.error("visit fairs", e);
    return null;
  }
}
// The fairs of a day follow it to another date (`to` null: forgotten), for one operator or
// all; a fair already there wins. Then any with no rides left behind them go.
async function moveVisitFairs(env, slug, d, to, op) {
  const mine = "user_slug = ?1 AND d = ?2" + (op ? " AND operator = ?3" : ""), b = op ? [slug, d, op] : [slug, d];
  try {
    if (to && to !== d) await env.DB.prepare("UPDATE OR IGNORE visit_fairs SET d = ?" + (b.length + 1) + " WHERE " + mine).bind(...b, to).run();
    if (to !== d) await env.DB.prepare("DELETE FROM visit_fairs WHERE " + mine).bind(...b).run();
    else await env.DB.prepare("DELETE FROM visit_fairs WHERE " + mine + " AND NOT EXISTS (SELECT 1 FROM rides r JOIN coasters c ON c.id = r.coaster_id " +
      "WHERE r.user_slug = visit_fairs.user_slug AND " + (d.length === 10 ? "r.d = visit_fairs.d" : "r.d IS NULL AND r.about = visit_fairs.d") + " AND c.park = visit_fairs.operator)").bind(...b).run();
  } catch (e) { if (!/no such table/i.test(String(e && e.message || e))) console.error("visit fairs", e); }
}
// "Add fair" on a day already logged: { user, d, operator, fair or null }. The day's line
// in the feed changes with it.
async function visitFair(env, b) {
  const slug = String(b && b.user || "").toLowerCase(), d = String(b && b.d || ""), op = String(b && b.operator || ""), fair = b && b.fair ? String(b.fair) : null;
  if (!slug || !op || !(/^\d{4}-\d{2}-\d{2}$/.test(d) || ABOUT.test(d))) return { bad: [400, "need user, d and operator"] };
  const was = await setVisitFairs(env, slug, d, {});
  if (was === null) return { bad: [503, "run migrations/695-visit-fairs.sql first"] };
  const now = await setVisitFairs(env, slug, d, { [op]: fair });
  if (fair && (!now || now[op] !== fair)) return { bad: [400, "that fair isn't on the site, or there are no rides with " + op + " that day"] };
  try {
    await env.DB.prepare("UPDATE activity SET subject = ? WHERE kind = 'rides' AND actor = ? AND subject IN (?, ?) AND json_extract(detail, ?) = ?")
      .bind(fair || op, slug, op, was[op] || op, d.length === 10 ? "$.date" : "$.about", d).run();
  } catch (e) { console.error("visit fair activity", e); }
  return { d, operator: op, fair };
}

async function setUndated(env, b) {
  const slug = String(b && b.user || "").toLowerCase(), c = Number(b && b.coaster_id);
  const n = b && b.n, was = b && b.was;
  if (!slug || !Number.isInteger(c) || c <= 0) return { bad: [400, "need user + coaster_id"] };
  if (!Number.isInteger(n) || n < 0 || n > 2000 || !Number.isInteger(was)) return { bad: [400, "need a whole number from 0 to 2000"] };
  // One with a year or month (`about`) has a date, as far as this goes.
  const abt = await hasAbout(env), bare = abt ? "d IS NULL AND about IS NULL" : "d IS NULL";
  const { results } = await env.DB.prepare(
    "SELECT id, " + (abt ? "COALESCE(d, about) AS d" : "d") + " FROM rides WHERE user_slug = ? AND coaster_id = ? ORDER BY id").bind(slug, c).all();
  if (!results.length) return { bad: [404, "that coaster isn't in your credits"] };
  const und = results.filter((x) => x.d == null), dated = results.length - und.length;
  if (und.length !== was) return { bad: [409, "your count changed since you opened this. Close it and try again"] };
  if (n === 0 && !dated) return { bad: [400, "keep at least 1, or remove the coaster from your credits"] };
  if (n < was) {
    // The newest go first, as in editDay. d IS NULL is in the DELETE itself.
    await env.DB.prepare(
      "DELETE FROM rides WHERE d IS NULL AND id IN (SELECT id FROM rides WHERE user_slug = ? AND coaster_id = ? AND " + bare + " ORDER BY id DESC LIMIT ?)"
    ).bind(slug, c, was - n).run();
  } else if (n > was) {
    await env.DB.prepare(
      "WITH RECURSIVE k(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM k WHERE i < ?) INSERT INTO rides (user_slug, coaster_id, d) SELECT ?, ?, NULL FROM k"
    ).bind(n - was, slug, c).run();
  }
  return { undated: n, dated, ...(await userTotal(env, slug)) };
}

// Dating a ride replaces the undated credit it stood for (Carter, 2026-12-26:
// "remove the single undated ride every time someone uploads an actual ride ...
// for that same credit"). Only the tick: the rider's ONE undated row on that
// coaster row, saved before any dated ride there, and only when the ride was
// before the day it was ticked (10 hours' slack, `added` being UTC) — somebody
// who ticked it last month and rides it today has two real rides. A typed count
// or an estimate saved beside a dated ride stays. Each stop of a moved ride is
// its own row, so a day at one park never touches the other. Every tick taken
// out is kept in swapped_rides (667) for untick() below. Runs after the rides
// are in; returns how many went.
async function swapTicks(env, slug, ids) {
  ids = [...new Set(ids)];
  if (!slug || !ids.length) return 0;
  try {
    // A ride with only a year or month (`about`) counts as dated here: it replaces a
    // tick the same way, and is never taken for one.
    const from = "(SELECT id, user_slug, coaster_id, added, " + (await hasAbout(env) ? "COALESCE(d, about) AS d" : "d") + " FROM rides) ";
    const { results } = await env.DB.prepare(
      "SELECT coaster_id AS c, MAX(CASE WHEN d IS NULL THEN id END) AS id FROM " + from +
      "WHERE user_slug = ? AND coaster_id IN (SELECT value FROM json_each(?)) GROUP BY coaster_id " +
      "HAVING SUM(d IS NULL) = 1 AND MIN(CASE WHEN d IS NOT NULL THEN id END) > MAX(CASE WHEN d IS NULL THEN id END) " +
      // No `added`: ticked before 2026-12-01, when it began. Counts were first ticked in
      // September, so a ride from before that month came before the tick (2026-12-26).
      "AND MIN(d) < date(COALESCE(MAX(CASE WHEN d IS NULL THEN added END), '2026-09-01'), '-10 hours')").bind(slug, JSON.stringify(ids)).all();
    if (!results.length) return 0;
    const go = JSON.stringify(results.map((r) => r.id));
    await env.DB.batch([
      env.DB.prepare("INSERT OR REPLACE INTO swapped_rides (ride_id, user_slug, coaster_id, added, at) " +
        "SELECT id, user_slug, coaster_id, added, ? FROM rides WHERE d IS NULL AND id IN (SELECT value FROM json_each(?))").bind(new Date().toISOString(), go),
      env.DB.prepare("DELETE FROM rides WHERE d IS NULL AND id IN (SELECT value FROM json_each(?))").bind(go),
    ]);
    return results.length;
  } catch (e) {
    // Before migration 667 (or rides.added) nothing is swapped; the rides are saved either way.
    if (!/no such (table|column)/i.test(String(e && e.message || e))) console.error("swapTicks", e);
    return 0;
  }
}
// The other way: a dated ride taken off again (a day logged by mistake) gives
// the rider their undated credit back, when nothing else on it is left. Before
// unrankGone, so its place in the ranking stays too.
async function untick(env, slug, ids) {
  ids = JSON.stringify([...new Set((ids || []).map(Number))]);
  try {
    const mine = "user_slug = ? AND coaster_id IN (SELECT value FROM json_each(?))";
    const dated = await hasAbout(env) ? "COALESCE(r.d, r.about)" : "r.d";
    await env.DB.batch([
      env.DB.prepare("INSERT INTO rides (user_slug, coaster_id, d, added) SELECT s.user_slug, s.coaster_id, NULL, MIN(s.added) FROM swapped_rides s " +
        "WHERE s." + mine.replace("AND coaster_id", "AND s.coaster_id") + " AND EXISTS (SELECT 1 FROM coasters c WHERE c.id = s.coaster_id) " +
        "AND NOT EXISTS (SELECT 1 FROM rides r WHERE r.user_slug = s.user_slug AND r.coaster_id = s.coaster_id) GROUP BY s.coaster_id").bind(slug, ids),
      env.DB.prepare("DELETE FROM swapped_rides WHERE " + mine + " AND NOT EXISTS (SELECT 1 FROM rides r WHERE r.user_slug = swapped_rides.user_slug " +
        "AND r.coaster_id = swapped_rides.coaster_id AND " + dated + " IS NOT NULL)").bind(slug, ids),
    ]);
  } catch (e) { if (!/no such (table|column)|has no column named/i.test(String(e && e.message || e))) console.error("untick", e); }
}

async function addRides(env, b) {
  let park = null;   // the day's park label, for the followers' notification
  const slug = String(b && b.user || "").toLowerCase();
  const u = await env.DB.prepare("SELECT * FROM users WHERE slug = ?").bind(slug).first();
  if (!u) return { bad: [400, "no such user"] };

  // null/absent d = undated. Anything else must be a real date; a malformed
  // string is a bug worth surfacing, not something to silently treat as blank.
  const d = (b && b.d != null && b.d !== "") ? String(b.d) : null;
  if (d !== null && !/^\d{4}-\d{2}-\d{2}$/.test(d)) return { bad: [400, "need d as YYYY-MM-DD or null"] };
  // Keltan's July 2026 day went in as 2027 (2026-12-27). An import's own dates are its business.
  if (d !== null && !b.bulk && notYet(d)) return { bad: [400, "that date hasn't happened yet"] };
  // `about`: "2019" or "2019-06", when that is all they know (/log, 2026-12-26).
  const about = (b && b.about != null && b.about !== "") ? String(b.about) : null;
  if (about !== null) {
    if (d !== null || b.bulk || !ABOUT.test(about)) return { bad: [400, "need about as YYYY or YYYY-MM, with no d"] };
    // Half a day's slack, for riders whose New Year is before UTC's.
    if (about < "1880" || about > new Date(Date.now() + 14 * 3600e3).toISOString().slice(0, about.length)) return { bad: [400, "that date hasn't happened yet"] };
    if (!(await hasAbout(env))) return { bad: [503, "run migrations/670-year-rides.sql first"] };
  }

  const entries =Array.isArray(b && b.entries) ? b.entries : [];
  if (!entries.length) return { bad: [400, "no entries"] };

  const norm = [];
  for (const e of entries) {
    const c = Number(e && e.c);
    if (!Number.isInteger(c) || c <= 0) return { bad: [400, "bad coaster id"] };
    let n = Math.round(Number(e && e.n));
    if (!Number.isFinite(n) || n < 1) n = 1;
    if (n > 200) n = 200;                     // laps clamp: a typo can't insert 5000 rows (200: Carter, 2026-12-27; was 50)
    // `extra`: rides ON TOP, undated — the "about how many times?" estimate
    // /welcome asks for (2026-09-27, Carter: "so people can estimate how many
    // rides they've taken on each ride for later stats"). Unlike the undated
    // credit itself these are not guarded: the rider typed the number.
    let extra = Math.round(Number(e && e.extra));
    if (!Number.isFinite(extra) || extra < 0) extra = 0;
    if (extra > 500) extra = 500;
    // /import sends a whole list in one bulk call, each entry with its own day
    // (or null for none); without one it is the call's `d`, as ever.
    let day = d;
    if (b.bulk && e.d !== undefined) {
      day = e.d == null || e.d === "" ? null : String(e.d);
      if (day !== null && !/^\d{4}-\d{2}-\d{2}$/.test(day)) return { bad: [400, "need d as YYYY-MM-DD or null"] };
    }
    // An import says itself which days replace a tick: it knows when the list
    // holds an undated ride besides (import.html planOf).
    norm.push({ c: c, n: n, extra: extra, d: day, swap: b.bulk ? e.swap === true : true });
  }
  const went = await mergedInto(env, [...new Set(norm.map(e => e.c))]);
  for (const e of norm) if (went.has(e.c)) e.c = went.get(e.c);

  const ids = [...new Set(norm.map(e => e.c))];
  const known = await knownCoasterIds(env, ids);
  const unknown = ids.filter(i => !known.has(i));
  if (unknown.length) return { bad: [400, "unknown coaster id(s): " + unknown.join(", ")] };
  // One that hasn't opened is left out and the rest still saves.
  const early = await unopenedIds(env, ids);
  if (early.size) {
    norm.splice(0, norm.length, ...norm.filter(e => !early.has(e.c)));
    if (!norm.length && !b.bulk) return { bad: [400, NOT_OPEN] };
  }

  // All of it or none of it (2026-12-26): this went in as batches of 90 inserts,
  // and one rider's import stopped at exactly 90 when the second batch failed,
  // 59 rides short with nothing in the feed. Now it is at most three statements,
  // the rows as JSON, in one batch, which D1 runs as a transaction.
  const laps = [], bare = [], extras = [];
  // One row per lap, so each ride stays individually deletable.
  //
  // An undated entry is only inserted if that coaster has no undated row yet:
  // ticking the same coaster off a list twice means "yes, I have ridden it",
  // not "I rode it twice". Dated rides have no such guard — riding something
  // twice on one day is a real thing to record.
  for (const e of norm) {
    if (about !== null) {
      for (let k = 0; k < e.n; k++) laps.push([e.c, null]);   // each one typed, as on a day
    } else if (e.d === null) {
      // Laps are unknown, so an undated entry is a single row — and only if
      // the rider has NO row for that coaster yet. "I have ridden this" adds
      // nothing when we already know they have, whether from a logged day or
      // an earlier pass through the list, and inserting anyway would inflate
      // their ride count with a ride that never happened.
      bare.push(e.c);
    } else {
      for (let k = 0; k < e.n; k++) laps.push([e.c, e.d]);
    }
    for (let k = 0; k < e.extra; k++) extras.push(e.c);
  }

  // Credits before the write, so the feed can say how many of these were new
  // to the rider rather than re-rides. Has to be read first — afterwards the
  // difference is unrecoverable. The same goes for which undated ones are new:
  // the feed line lists them (Carter, 2026-12-12: "let me see what Patrick rode").
  const wasCredits = (await userTotal(env, slug)).credits;
  const bareOnce = [...new Set(about !== null ? norm.map(e => e.c) : bare)];
  let newIds = [];
  if (bareOnce.length) {
    const { results: had } = await env.DB.prepare(
      "SELECT DISTINCT coaster_id AS c FROM rides WHERE user_slug = ? AND coaster_id IN (SELECT value FROM json_each(?))"
    ).bind(slug, JSON.stringify(bareOnce)).all();
    const own = new Set(had.map(r => r.c).concat(about !== null ? [] : laps.map(l => l[0])));
    newIds = bareOnce.filter(c => !own.has(c));
  }

  const batch = [];
  if (laps.length && about !== null) batch.push(env.DB.prepare(
    "INSERT INTO rides (user_slug,coaster_id,d,about) SELECT ?, json_extract(value,'$[0]'), NULL, ? FROM json_each(?) ORDER BY key"
  ).bind(slug, about, JSON.stringify(laps)));
  else if (laps.length) batch.push(env.DB.prepare(
    "INSERT INTO rides (user_slug,coaster_id,d) SELECT ?, json_extract(value,'$[0]'), json_extract(value,'$[1]') FROM json_each(?) ORDER BY key"
  ).bind(slug, JSON.stringify(laps)));
  if (newIds.length && about === null) batch.push(env.DB.prepare(
    "INSERT INTO rides (user_slug,coaster_id,d) SELECT ?, j.value, NULL FROM json_each(?) j WHERE NOT EXISTS " +
    "(SELECT 1 FROM rides r WHERE r.user_slug = ? AND r.coaster_id = j.value) ORDER BY j.key"
  ).bind(slug, JSON.stringify(newIds), slug));
  if (extras.length) batch.push(env.DB.prepare(
    "INSERT INTO rides (user_slug,coaster_id,d) SELECT ?, value, NULL FROM json_each(?) ORDER BY key"
  ).bind(slug, JSON.stringify(extras)));
  if (batch.length) await env.DB.batch(batch);
  const swapped = await swapTicks(env, slug, norm.filter(e => (e.d !== null || about !== null) && e.swap).map(e => e.c));
  // Not meta.changes: that counts the rides_added trigger's UPDATE as well
  // (it doubled every total, 2026-12-11 to 21).
  const inserted = laps.length + (about === null ? newIds.length : 0) + extras.length;

  // The fair they said it was at (/log asks), or the one that date already has.
  const dayFairs = !b.bulk && (d || about) ? await setVisitFairs(env, slug, d || about, b.fairs) : null;
  const dayLabel = async () => { const p = await parkLabel(env, ids); return (dayFairs && dayFairs[p]) || p; };

  const total = await userTotal(env, slug);
  if (inserted) {
    // `bulk` marks a call as part of one import. Somebody's whole count
    // arrives as many calls — one per day they rode, which is what keeps the
    // dates — and each one used to write its own feed line. Nick's 183 credits
    // came in as twenty. (Carter, 2026-09-20: "can you compress it so he
    // 'imported 183 credits' as one line item".)
    if (b && b.bulk) {
      await recordImport(env, slug, { rides: inserted,
                                      credits: total.credits - wasCredits,
                                      dates: [...new Set(norm.map(e => e.d).filter(Boolean))] });
    } else if (about !== null) {
      // "logged 4 rides at Disneyland in 2009", the same kind of row as a day so the feed
      // groups it with the rest of the sitting (Carter, 2026-12-26). `at`: which parks.
      park = await dayLabel();
      let at;
      if (/^\d+ parks$/.test(park || "")) {
        const { results } = await env.DB.prepare("SELECT id, park FROM coasters WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(ids)).all();
        const of = new Map(results.map((r) => [r.id, r.park])), sum = {};
        for (const e of norm) sum[of.get(e.c)] = (sum[of.get(e.c)] || 0) + e.n + e.extra;
        at = Object.keys(sum).map((p) => ({ park: p, rides: sum[p] }));
      }
      await recordActivity(env, "rides", { actor: slug, subject: park, n: inserted,
        detail: { rides: inserted, coasters: norm.length, newCredits: total.credits - wasCredits, date: null, about, ...(at ? { at } : {}) } });
    } else if (d === null) {
      await recordCredits(env, slug, { rides: inserted, coasters: norm.length,
                                       newCredits: total.credits - wasCredits, ids: newIds });
    } else {
      // A day copied from a friend's (/log's "Copy to a friend", `copyOf` is
      // the rider it came from) sits in the feed one minute after THEIR line
      // for that date rather than at the moment Copy was pressed — Carter's
      // standing practice (2026-09-26: "mine was 10:46pm so maybe make his
      // 10:47pm - one minute later as standard practice"). No such line, or
      // no copyOf, and it is stamped now as usual.
      let at = null;
      const from = b && typeof b.copyOf === "string" ? b.copyOf.toLowerCase() : null;
      if (from) {
        try {
          const src = await env.DB.prepare(
            "SELECT at FROM activity WHERE kind = 'rides' AND actor = ? AND detail LIKE ? ORDER BY at LIMIT 1"
          ).bind(from, '%"date":"' + d + '"%').first();
          const t = src && Date.parse(src.at);
          if (t) at = new Date(t + 60 * 1000).toISOString();
        } catch (e) { /* stamped now, as any other day */ }
      }
      park = await dayLabel();
      await recordActivity(env, "rides", {
        actor: slug,
        subject: park,
        n: inserted,
        detail: { rides: inserted, coasters: norm.length,
                  newCredits: total.credits - wasCredits, date: d,
                  ...(from ? { copiedFrom: from } : {}) },
        at,
      });
    }
  }
  return {
    added: inserted,
    swapped: swapped,
    coasters: norm.length,
    total: total.rides,
    credits: total.credits,
    newCredits: total.credits - wasCredits,
    date: d,
    park: park,
  };
}

// ---- Google Sheets, for /import -------------------------------------------
// Only docs.google.com spreadsheet links, rebuilt from the id (and the tab's
// gid, when the link names one) rather than fetched as given, so this is never
// a way to make the Worker fetch anything else. A sheet that is not shared
// publicly answers with Google's sign-in page, not CSV; that is the message
// people need, so it gets one. Capped at 2 MB — a count is a few hundred rows.
async function readSheet(link) {
  const m = String(link).match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/);
  if (!m) return { bad: [400, "That isn't a Google Sheets link."] };
  const gid = (String(link).match(/[#&?]gid=(\d+)/) || [])[1];
  const PRIVATE = "That sheet isn't shared. In Google Sheets: Share \u2192 General access \u2192 Anyone with the link, then paste the link again.";
  let r;
  try {
    r = await fetch("https://docs.google.com/spreadsheets/d/" + m[1] + "/export?format=csv" + (gid ? "&gid=" + gid : ""),
                    { redirect: "follow" });
  } catch (e) { return { bad: [502, "Couldn't reach Google Sheets just now. Try again in a minute."] }; }
  if (r.status === 401 || r.status === 403) return { bad: [403, PRIVATE] };
  if (r.status === 404) return { bad: [404, "No sheet at that link."] };
  if (!r.ok) return { bad: [502, "Google Sheets answered " + r.status + ". Try again in a minute."] };
  if (/text\/html/i.test(r.headers.get("content-type") || "")) return { bad: [403, PRIVATE] };
  const csv = await r.text();
  if (csv.length > 2_000_000) return { bad: [413, "That sheet is too big to read here. Download it as .csv or .xlsx and drop the file in instead."] };
  return { csv };
}

// ---- Activity feed --------------------------------------------------------
// A plain record of what changed, so five people sharing one password can see
// each other's work. There are no accounts here and this is not an audit log:
// `actor` is whoever the request already identified — the rider picked on /log,
// the slug in a /rankings URL — and it is NULL for the database-editing routes,
// which carry no rider at all. Those read impersonally ("X was added") rather
// than guessing a name, because a wrong name is worse than no name.
//
// Never let this break a write: an activity row is a nice-to-have, the edit is
// not. Every call is wrapped and failures are swallowed.
async function recordActivity(env, kind, { actor = null, subject = null, n = null, detail = null, at = null } = {}) {
  // A rename that only touches punctuation or capitals reads as "X is now X"
  // (Carter, 2026-12-26: "the name doesnt change these lines arent good").
  if (/_renamed$/.test(kind) && detail && detail.from && subject) {
    const bare = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    if (bare(subject) && bare(subject) === bare(detail.from)) return;
  }
  try {
    await env.DB.prepare(
      "INSERT INTO activity (at, actor, kind, subject, n, detail) VALUES (?,?,?,?,?,?)"
    ).bind(at || new Date().toISOString(), actor, kind, subject, n,
           detail == null ? null : JSON.stringify(detail)).run();
  } catch (e) { return; /* the edit already succeeded; a missing feed row is not worth a 500 */ }
  // Every feed row is a notification to the admins (pushAdmins), sent after
  // the answer through the request's own waitUntil.
  const ctx = REQ.getStore();
  if (ctx && !ctx.quietPush && env.FCM_SERVICE_ACCOUNT) ctx.waitUntil(pushAdmins(env, kind, actor, subject, n, null, detail).catch(() => {}));
}

// Ranking arrives in bursts. Building a list is fifty small saves — drag one
// coaster, save, drag the next — and one row each turned the feed into a column
// of "Carter ranked 1 new coaster" with the running total ticking up beside it.
// So a ranking event MERGES into this rider's last one while that one is under
// an hour old: the counts add up, the total and the timestamp become the newest,
// and the feed carries a single line that grows as you work.
//
// The merge happens on write rather than on read because the feed is fetched
// with a LIMIT — left alone, one long session would fill the whole page and
// push everyone else's activity off it. `saves` keeps the honest count of how
// many times it was actually saved.
const RANKING_MERGE_MS = 60 * 60 * 1000;
async function recordRanking(env, slug, { added, removed, reordered, credited, total }) {
  const now = new Date().toISOString();
  try {
    const prev = await env.DB.prepare(
      "SELECT id, at, detail FROM activity WHERE kind = 'ranking' AND actor = ? ORDER BY at DESC, id DESC LIMIT 1"
    ).bind(slug).first();
    // A legacy row carrying a bare date parses to midnight and is days old, so
    // it fails this test on its own — no special case needed for it.
    if (prev && Date.parse(now) - Date.parse(prev.at) < RANKING_MERGE_MS) {
      const d = JSON.parse(prev.detail || "{}");
      const merged = {
        added: (d.added || 0) + added,
        removed: (d.removed || 0) + removed,
        reordered: !!(d.reordered || reordered),
        credited: (d.credited || 0) + (credited || 0),
        total: total,                       // the newest total, not a sum
        saves: (d.saves || 1) + 1,
      };
      await env.DB.prepare("UPDATE activity SET at = ?, n = ?, detail = ? WHERE id = ?")
        .bind(now, merged.added || merged.removed || total, JSON.stringify(merged), prev.id).run();
      return;
    }
  } catch (e) { /* fall through and just record it normally */ }
  await recordActivity(env, "ranking", {
    actor: slug, n: added || removed || total,
    detail: { added, removed, reordered, credited: credited || 0, total, saves: 1 },
  });
}

// Adding credits arrives in bursts too, for the same reason ranking does: you
// tick a park's list, save, pick the next park, save again. Six saves in ten
// minutes is one sitting, not six things that happened, and left alone it filled
// the feed with a column of "added 1 coaster to their count".
//
// Merges into this rider's last credits row while that one is under an hour old,
// exactly like recordRanking. DATED rides are deliberately NOT merged: each one
// is a day out at a named park and reads as a fact on its own.
// One import, one line, however many calls it took. Merges into this rider's
// last import for an hour — the same window a ranking or a burst of credits
// already merges over, and for the same reason: the feed is a record of what
// somebody DID, and importing a count is one thing they did.
//
// The days are kept as a list rather than a count so a second call for a date
// already seen does not inflate it; nothing else needs them.
async function recordImport(env, slug, { rides, credits, dates }) {
  const now = new Date().toISOString();
  try {
    const prev = await env.DB.prepare(
      "SELECT id, at, n, detail FROM activity WHERE kind = 'import' AND actor = ? ORDER BY at DESC, id DESC LIMIT 1"
    ).bind(slug).first();
    if (prev && Date.parse(now) - Date.parse(prev.at) < RANKING_MERGE_MS) {
      const d = JSON.parse(prev.detail || "{}");
      const days = new Set(Array.isArray(d.days) ? d.days : []);
      for (const day of dates) days.add(day);
      const merged = {
        rides: (d.rides || 0) + rides,
        credits: (d.credits || prev.n || 0) + credits,
        days: [...days],
        calls: (d.calls || 1) + 1,
      };
      await env.DB.prepare("UPDATE activity SET at = ?, n = ?, detail = ? WHERE id = ?")
        .bind(now, merged.credits, JSON.stringify(merged), prev.id).run();
      return;
    }
  } catch (e) { /* fall through and record it as its own row */ }
  await recordActivity(env, "import", {
    actor: slug, n: credits,
    detail: { rides: rides, credits: credits, days: dates, calls: 1 },
  });
}

// `ids`: the coasters this added, so the feed line opens to list them. Capped,
// since a merged hour can be a whole park list and the line only needs names.
const CREDIT_IDS_MAX = 300;
async function recordCredits(env, slug, { rides, coasters, newCredits, ids }) {
  ids = Array.isArray(ids) ? ids : [];
  const now = new Date().toISOString();
  try {
    const prev = await env.DB.prepare(
      "SELECT id, at, n, detail FROM activity WHERE kind = 'credits' AND actor = ? ORDER BY at DESC, id DESC LIMIT 1"
    ).bind(slug).first();
    if (prev && Date.parse(now) - Date.parse(prev.at) < RANKING_MERGE_MS) {
      const d = JSON.parse(prev.detail || "{}");
      const merged = {
        rides: (d.rides || prev.n || 0) + rides,
        coasters: (d.coasters || 0) + coasters,
        newCredits: (d.newCredits || 0) + (newCredits || 0),
        date: null,
        saves: (d.saves || 1) + 1,
        ids: [...new Set([...(Array.isArray(d.ids) ? d.ids : []), ...ids])].slice(0, CREDIT_IDS_MAX),
      };
      await env.DB.prepare("UPDATE activity SET at = ?, n = ?, detail = ? WHERE id = ?")
        .bind(now, merged.rides, JSON.stringify(merged), prev.id).run();
      return;
    }
  } catch (e) { /* fall through and just record it normally */ }
  await recordActivity(env, "credits", {
    actor: slug, n: rides,
    detail: { rides, coasters, newCredits: newCredits || 0, date: null, saves: 1, ids: ids.slice(0, CREDIT_IDS_MAX) },
  });
}

// Curation is recorded and not published. Renaming a model, merging two
// spellings of one, moving a handful of rides between them, building or
// deleting a category: every one of those is Carter tidying the shared list,
// and a tidying session is dozens of them. They buried what /changes is for —
// somebody logged rides, a coaster was added, a rider joined — under a column
// of housekeeping nobody reads. (Carter, 2026-09-20: "remove all the category
// changes from /changes it's a lot of clutter", "and all the model name
// changes".)
//
// Excluded in the QUERY, not in the page: filtering after the LIMIT would let
// a curation session eat all 300 rows and leave the feed looking empty. The
// rows stay in `activity` — they are the record of what changed and when, and
// the /qc and admin panes can still read them.
// A relocated ride being linked (same_ride_set) is NOT hidden: it changes
// riders' counts, which is what the feed is for (Carter, 2026-09-26: "show the
// merge in /changes").
const FEED_HIDDEN = ["clone_set", "clone_removed",
                     "model_renamed", "model_merged", "model_assigned",
                     // "Kumba had 6 details updated" is the same housekeeping
                     // wearing a coaster's name: filling in the specs of rows
                     // nobody had got to yet is a thousand of these, and it is
                     // not what anybody opens /changes to read. A coaster being
                     // ADDED, renamed or merged still shows — those change what
                     // the list IS, not what it says about itself.
                     "coaster_edited"];
// What a rider does to their own count, as opposed to the shared list changing
// (changes-feed.js has the same list). ?riders=1 returns only these, for the
// home page's You & friends: a day of adding parks writes thousands of
// coaster_added rows, which buried every ride in the last 300 rows (2026-11-20).
// trip_saved / trip_renamed (Carter, 2026-12-20: "make trip updates show in
// /updates too"): who, the trip's name and how many parks; never its link.
const RIDER_FEED_KINDS = ["rides", "credits", "ranking", "ride_removed", "user_added", "claimed", "import", "day_edited", "trip_saved", "trip_renamed"];
// A trip address's stop count: its p= list ("p=cedar-point,kings-island").
function tripStops(u) {
  const m = String(u || "").match(/[?&]p=([^&]*)/);
  return m && m[1] ? decodeURIComponent(m[1]).split(",").filter(Boolean).length : 0;
}
// A batch of database changes reads as one line (changes-feed.js foldAdds has
// the same rule): coaster rows added, merged, relocated, renamed or removed
// within two hours of the newest of them, five or more, become one
// "coaster_bulk" event carrying the counts. Done here for ?fold=1 because the
// page only ever sees `limit` rows: Home read 40 and said "28 coasters added"
// for the batch /updates called 115 (Carter, 2026-12-14: "it should always be
// consistent").
const FOLD_KINDS = { coaster_added: "added", coaster_merged: "merged", same_ride_set: "relocated",
                     coaster_renamed: "renamed", coaster_deleted: "removed" };
const FOLD_MS = 2 * 60 * 60 * 1000, FOLD_MIN = 5;
const atMs = at => {
  const s = String(at || "");
  if (s.length <= 10) return Date.parse(s);
  return Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s.replace(" ", "T") : s.replace(" ", "T") + "Z");
};
function foldActivity(rows) {
  const out = [];
  let g = null;
  const flush = () => {
    if (!g) return;
    if (g.members.length < FOLD_MIN) out.push(...g.members);
    else {
      const counts = {};
      for (const m of g.members) counts[FOLD_KINDS[m.kind]] = (counts[FOLD_KINDS[m.kind]] || 0) + 1;
      out.push({ id: "b" + g.members[0].id, at: g.members[0].at, actor: null, kind: "coaster_bulk",
                 subject: null, n: g.members.length, detail: JSON.stringify({ counts }) });
    }
    g = null;
  };
  for (const r of rows) {
    if (String(r.at).length <= 10) { out.push(r); continue; }
    // Chained: a batch runs on while each change is within two hours of the
    // one after it, so an addition an hour all day is one line, not one per
    // two-hour window (Carter, 2026-12-14: "keep it all together").
    if (g && g.last - atMs(r.at) > FOLD_MS) flush();
    if (!g) g = { members: [] };
    g.last = atMs(r.at);
    g.members.push(r);
  }
  flush();
  return out;
}
// Photos riders added (Carter, 2026-12-22: "Add photo uploads", as "just a
// line/link", no thumbnails), read off the approved uploads themselves rather
// than written to `activity`: a photo taken down leaves the feed with it,
// several approved at once cannot miscount, and no notification goes out. One
// line per rider for a sitting (each photo within two hours of the next going
// live, the feed's usual window).
async function photoEvents(env) {
  let rows;
  try {
    rows = (await env.DB.prepare(
      "SELECT p.id, p.coaster_id, p.slug, p.park AS ppark, COALESCE(p.reviewed_at, p.at) AS live, c.name, c.park FROM photo_uploads p " +
      "JOIN users u ON u.slug = p.slug LEFT JOIN coasters c ON c.id = p.coaster_id " +
      "WHERE p.status = 'approved' ORDER BY live DESC, p.id DESC LIMIT 1000"
    ).all()).results || [];
  } catch (e) { return []; /* no uploads table yet */ }
  const open = new Map(), out = [];
  for (const r of rows) {
    if (r.coaster_id && !r.name) continue;
    let g = open.get(r.slug);
    if (!g || g.last - atMs(r.live) > FOLD_MS) {
      g = { id: "p" + r.id, at: r.live, slug: r.slug, n: 0, of: new Map() };
      open.set(r.slug, g); out.push(g);
    }
    g.last = atMs(r.live);
    g.n++;
    const o = r.coaster_id ? { name: r.name, park: r.park } : { name: null, park: r.ppark };
    g.of.set((o.name || "") + "|" + o.park, o);
  }
  return out.map(g => ({ id: g.id, at: g.at, actor: g.slug, kind: "photos", subject: null, n: g.n,
                         detail: JSON.stringify({ of: [...g.of.values()] }) }));
}
// `actor`: only what that one rider did, the You tab on /updates (2026-12-22).
async function getActivity(env, limit, ridersOnly, fold, actor) {
  const foldKinds = Object.keys(FOLD_KINDS);
  fold = fold && !ridersOnly;
  let { results } = await env.DB.prepare(
    "SELECT id, at, actor, kind, subject, n, detail FROM activity " +
    "WHERE kind NOT IN (" + FEED_HIDDEN.map(() => "?").join(",") + ") " +
    (ridersOnly ? "AND kind IN (" + RIDER_FEED_KINDS.map(() => "?").join(",") + ") " : "") +
    (fold ? "AND kind NOT IN (" + foldKinds.map(() => "?").join(",") + ") " : "") +
    // One value however many riders (You & friends): D1 caps bound parameters.
    (actor ? "AND actor IN (SELECT value FROM json_each(?)) " : "") +
    "ORDER BY at DESC, id DESC LIMIT ?"
  ).bind(...FEED_HIDDEN, ...(ridersOnly ? RIDER_FEED_KINDS : []), ...(fold ? foldKinds : []), ...(actor ? [JSON.stringify(actor)] : []), limit).all();
  if (fold) {
    // Every coaster row back to the oldest of the others (three days of margin:
    // the two `at` formats sort apart, and a chained batch can run long), so a
    // batch is counted whole.
    const oldest = results.length >= limit ? atMs(results[results.length - 1].at) : NaN;
    const since = isNaN(oldest) ? "" : new Date(oldest - 3 * 86400000).toISOString().slice(0, 10);
    const fr = await env.DB.prepare(
      "SELECT id, at, actor, kind, subject, n, detail FROM activity WHERE kind IN (" +
      foldKinds.map(() => "?").join(",") + ") AND at >= ? " + (actor ? "AND actor IN (SELECT value FROM json_each(?)) " : "") + "ORDER BY at DESC, id DESC LIMIT 5000"
    ).bind(...foldKinds, since, ...(actor ? [JSON.stringify(actor)] : [])).all();
    results = results.concat(foldActivity(fr.results))
      .sort((a, b) => (atMs(b.at) || 0) - (atMs(a.at) || 0)).slice(0, limit);
  }
  const pics = (await photoEvents(env)).filter(e => !actor || actor.includes(e.actor));
  if (pics.length) results = results.concat(pics).sort((a, b) => (atMs(b.at) || 0) - (atMs(a.at) || 0)).slice(0, limit);
  const names = await env.DB.prepare("SELECT slug, name FROM users").all();
  const by = {};
  for (const u of names.results) by[u.slug] = u.name;
  const events = results.map(r => ({
    id: r.id, at: r.at, actor: r.actor, actorName: r.actor ? (by[r.actor] || r.actor) : null,
    kind: r.kind, subject: r.subject, n: r.n,
    detail: r.detail ? JSON.parse(r.detail) : null,
  }));
  await trimLoggedDays(env, events);
  return { events };
}

// A "logged N rides on <day>" line says what was logged THEN; the day can be
// corrected afterwards — a copy that doubled every lap, fixed in the D1
// console, went on saying "30 rides" over a 15-ride day (Carter, 2026-09-26:
// "should say 15 because it was corrected"). So each such line is checked
// against the rider's day as it stands: never more rides or coasters than the
// day now holds, and a day that no longer exists drops its line. Capped rather
// than replaced, because two separate logs of one day are two lines that each
// said their own part, and neither should swell to the whole day.
//
// The same goes for a day's "changed" lines: a day logged and then removed
// leaves no trace in the feed at all (Carter, 2026-10-02: "if i created and
// removed a day hide it from changes altogether"). A changed line is about
// the day where it ended up — `to` when it was moved — so it goes when that
// day is gone, and the "Remove this day" line itself goes with it.
function dayOf(e) {
  if (!e.actor || !e.detail || !e.detail.date) return null;
  if (e.kind === "rides") return e.detail.date;
  if (e.kind === "day_edited") return e.detail.to || e.detail.date;
  return null;
}
async function trimLoggedDays(env, events) {
  const want = events.filter(dayOf);
  if (!want.length) return;
  const dates = [...new Set(want.map(dayOf))];
  const now = {};
  for (let i = 0; i < dates.length; i += SQL_VARS) {
    const part = dates.slice(i, i + SQL_VARS);
    const { results } = await env.DB.prepare(
      "SELECT user_slug AS s, d, COUNT(*) AS n, COUNT(DISTINCT coaster_id) AS c FROM rides " +
      "WHERE d IN (" + part.map(() => "?").join(",") + ") GROUP BY user_slug, d"
    ).bind(...part).all();
    for (const r of results) now[r.s + "|" + r.d] = r;
  }
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i], at = dayOf(e);
    if (!at) continue;
    const day = now[e.actor + "|" + at];
    if (!day) { events.splice(i, 1); continue; }
    // What the day holds, so a change folded into its log never counts past it.
    e.detail.now = day.n;
    if (e.kind !== "rides") continue;
    if (e.detail.rides != null && e.detail.rides > day.n) e.detail.rides = day.n;
    if (e.n != null && e.n > day.n) e.n = day.n;
    if (e.detail.coasters != null && e.detail.coasters > day.c) e.detail.coasters = day.c;
    if (e.detail.newCredits != null && e.detail.newCredits > day.c) e.detail.newCredits = day.c;
  }
  // A day across parks says "2 parks", not which: the feed's grouped line ("logged
  // 500 rides at 24 parks over 36 days") needs their names to count each park once.
  const multi = events.filter(e => dayOf(e) && /^\d+ parks$/.test(e.subject || ""));
  const asked = [...new Set(multi.map(e => e.actor + "|" + dayOf(e)))], at = {};
  for (let i = 0; i < asked.length; i += SQL_VARS) {
    const part = asked.slice(i, i + SQL_VARS);
    const { results } = await env.DB.prepare(
      "SELECT r.user_slug AS s, r.d AS d, c.park AS park, COUNT(*) AS n FROM rides r JOIN coasters c ON c.id = r.coaster_id " +
      "WHERE r.d IN (" + part.map(() => "?").join(",") + ") GROUP BY r.user_slug, r.d, c.park"
    ).bind(...part.map(k => k.split("|")[1])).all();
    for (const r of results) { const k = r.s + "|" + r.d; (at[k] = at[k] || {})[r.park] = r.n; }
  }
  for (const e of multi) {
    const t = at[e.actor + "|" + dayOf(e)];
    if (t) e.detail.at = Object.keys(t).map(p => ({ park: p, rides: t[p] }));
  }
}

// The park a batch of coasters belongs to, for "logged 5 rides at Kings Island".
// One name when they all share a park, otherwise a count — a day that spans two
// parks is real, and naming only the first would misreport it.
async function parkLabel(env, ids) {
  if (!ids.length) return null;
  const known = new Set();
  for (let i = 0; i < ids.length; i += SQL_VARS) {
    const part = ids.slice(i, i + SQL_VARS);
    const { results } = await env.DB.prepare(
      "SELECT DISTINCT park FROM coasters WHERE id IN (" + part.map(() => "?").join(",") + ")"
    ).bind(...part).all();
    for (const r of results) if (r.park) known.add(r.park);
  }
  const list = [...known];
  return list.length === 1 ? list[0] : (list.length ? list.length + " parks" : null);
}

// ---- Rankings -------------------------------------------------------------
// A rider's personal order of the coasters they've ridden, best first. Stored as
// (user, coaster, pos) with pos 1 = favorite.
//
// Writes are OPEN on purpose. Carter's call (2026-07-30): gating them made his
// own rankings page demand a password to reorder his own list, which is friction
// in exactly the wrong place — ranking is the enjoyable part of the site, and
// the people doing it are the four riders. Logging rides (/log) and adding to
// the shared coaster list (/add) stay gated, because those write data that
// everyone else's pages read.
//
// The exposure, stated plainly: anyone who finds this endpoint can PUT any
// rider's order. Nothing else is reachable through it — it touches only the
// `rankings` table, ride and credit counts are unaffected, and a scrambled order
// is repairable by dragging it back. Set this to true to gate it; the page will
// need its unlock UI back, which is in git history at c27b43b.
const RANKINGS_NEED_TOKEN = false;

// Every rider's order in one answer (2026-09-28): the Global list and every
// Rankings section used to fetch /api/rankings/<slug> once per rider — 13
// requests on /rankings. { rankings: [{ slug, user, order: [ids] }] }.
async function getAllRankings(env) {
  const [{ results: us }, { results }] = await Promise.all([
    env.DB.prepare("SELECT slug, name FROM users ORDER BY name").all(),
    env.DB.prepare("SELECT user_slug, coaster_id FROM rankings ORDER BY user_slug, pos").all()]);
  const by = {};
  results.forEach((x) => { (by[x.user_slug] = by[x.user_slug] || []).push(x.coaster_id); });
  return us.map((u) => ({ slug: u.slug, user: u.name, order: by[u.slug] || [] }));
}
// Who has ridden a set of coasters (one ride, or a relocated ride's rows),
// how many times and first when — the coaster page used to read every
// rider's whole log for this. { riders: { <coasterId>: [{slug,name,n,first}] } }.
async function getCoasterRiders(env, ids) {
  if (!ids.length) return {};
  const q = ids.map(() => "?").join(",");
  const { results } = await env.DB.prepare(
    "SELECT r.coaster_id AS c, r.user_slug AS slug, u.name AS name, COUNT(*) AS n, MIN(r.d) AS first " +
    "FROM rides r JOIN users u ON u.slug = r.user_slug " +
    "WHERE r.coaster_id IN (" + q + ") GROUP BY r.coaster_id, r.user_slug").bind(...ids).all();
  const out = {};
  results.forEach((x) => { (out[x.c] = out[x.c] || []).push({ slug: x.slug, name: x.name || x.slug, n: x.n, first: x.first || null }); });
  return out;
}
async function getRankings(env, slug) {
  const [u, { results }, own] = await Promise.all([
    env.DB.prepare("SELECT * FROM users WHERE slug = ?").bind(slug).first(),
    env.DB.prepare("SELECT coaster_id, pos FROM rankings WHERE user_slug = ? ORDER BY pos").bind(slug).all(),
    env.DB.prepare("SELECT id FROM accounts WHERE slug = ?").bind(slug).first()
      .catch((e) => { busy(e); return null; })]);   // accounts table not there yet: nothing is claimed
  if (!u) return null;
  // `claimed` drives the page's read-only mode. Without it /rankings had no way
  // to know whose list it was showing, so it offered drag handles and a Save
  // button to everyone and only revealed the truth on a refused save.
  return { user: u.name, slug: slug, claimed: !!own, order: results.map(r => r.coaster_id) };
}

// Replace a rider's whole list in one shot: { order:[coasterId, ...] }. Doing it
// wholesale keeps add / remove / reorder / head-to-head insert on one code path,
// and means a half-applied reorder can't leave gaps or duplicate positions.
async function putRankings(env, slug, body) {
  const u = await env.DB.prepare("SELECT * FROM users WHERE slug = ?").bind(slug).first();
  if (!u) return { bad: [404, "no such user"] };

  const raw = Array.isArray(body && body.order) ? body.order : null;
  if (!raw) return { bad: [400, "need order: [coasterId, ...]"] };
  if (raw.length > 5000) return { bad: [400, "order too long"] };

  const seen = new Set(), order = [];
  const went = await mergedInto(env, [...new Set(raw.map(Number).filter((i) => Number.isInteger(i) && i > 0))]);
  for (const v of raw) {
    let id = Number(v);
    if (!Number.isInteger(id) || id <= 0) return { bad: [400, "bad coaster id: " + v] };
    if (went.has(id)) id = went.get(id);
    if (seen.has(id)) continue;            // a coaster can only sit in one place
    seen.add(id); order.push(id);
  }

  if (order.length) {
    const known = await knownCoasterIds(env, order);
    const unknown = order.filter(i => !known.has(i));
    if (unknown.length) return { bad: [400, "unknown coaster id(s): " + unknown.join(", ")] };
    // Ranking gives a credit, so one that hasn't opened can't be ranked either.
    const early = await unopenedIds(env, order);
    for (const id of early) { order.splice(order.indexOf(id), 1); seen.delete(id); }
  }

  // Read the old order BEFORE replacing it. A PUT carries the whole list, so
  // "what changed" only exists as the difference between the two — and after
  // the DELETE below it is gone. This is what lets the feed say "ranked 20 new
  // coasters" instead of the useless "saved 562 coasters" every single time.
  const prev = await env.DB.prepare(
    "SELECT coaster_id FROM rankings WHERE user_slug = ? ORDER BY pos"
  ).bind(slug).all();
  const before = prev.results.map(r => r.coaster_id);
  const beforeSet = new Set(before);
  const added = order.filter(id => !beforeSet.has(id)).length;
  const removed = before.filter(id => !seen.has(id)).length;
  // Reordered only counts when the list is otherwise the same, so a save that
  // adds rides doesn't also claim a reshuffle it didn't really do.
  const reordered = added === 0 && removed === 0
    && before.some((id, i) => order[i] !== id);

  // The DELETE leads the batch so the replace is atomic within its chunk; the
  // inserts that follow are ordered, so a mid-way failure truncates the list
  // rather than scrambling it. Validation above is what keeps that from
  // happening for the reason it used to (an over-long IN clause).
  const batch = [env.DB.prepare("DELETE FROM rankings WHERE user_slug = ?").bind(slug)];
  order.forEach((id, i) => {
    batch.push(env.DB.prepare("INSERT INTO rankings (user_slug,coaster_id,pos) VALUES (?,?,?)")
      .bind(slug, id, i + 1));
  });
  for (let i = 0; i < batch.length; i += SQL_VARS) await env.DB.batch(batch.slice(i, i + SQL_VARS));

  // Ranking a coaster means you have ridden it, so it becomes a credit.
  //
  // Before this, the two lists could disagree: a rider could rank twenty
  // coasters and still show a count of zero, which is what a new account
  // looked like after its first session with the head-to-head. Nobody ranks a
  // ride they have not been on.
  //
  // It only ever ADDS. Un-ranking something does not delete the credit, and
  // that asymmetry is deliberate: dropping a coaster off your favorites list
  // says something about the ranking, not about whether you rode it, and a
  // reorder must never be able to destroy ride history. Removing a credit
  // stays an explicit act on /log.
  //
  // The rows are undated (d NULL) — the same shape as ticking a coaster off a
  // list there — because a ranking carries no date. A rider who later logs the
  // real day gets a dated row alongside it.
  const credited = await creditRanked(env, slug, order);

  // A save that changed nothing is not news — dragging a row and dropping it
  // back would otherwise fill the feed with noise.
  // Credits earned this way ride along IN the ranking entry rather than as a
  // second row. It is one action by the rider, and two lines saying "ranked 20
  // new coasters" and "added 20 credits" would read as two things happening.
  if (added || removed || reordered || credited) {
    await recordRanking(env, slug,
      { added, removed, reordered, credited, total: order.length });
  }

  return { ok: true, count: order.length, credited: credited };
}

// Give the rider an undated credit for every coaster they have ranked but have
// no ride row for. Returns how many were added.
//
// INSERT ... SELECT ... WHERE NOT EXISTS, so it is idempotent: re-saving the
// same order adds nothing the second time. Chunked because the ids are bound
// parameters and D1 caps those per statement — the same limit that once broke
// Save on a long ranking.
async function creditRanked(env, slug, order) {
  if (!order.length) return 0;
  let added = 0;
  for (let i = 0; i < order.length; i += SQL_VARS) {
    const part = order.slice(i, i + SQL_VARS);
    const batch = part.map(id => env.DB.prepare(
      "INSERT INTO rides (user_slug,coaster_id,d) SELECT ?,?,NULL WHERE NOT EXISTS " +
      "(SELECT 1 FROM rides WHERE user_slug = ? AND coaster_id = ?)"
    ).bind(slug, id, slug, id));
    const res = await env.DB.batch(batch);
    for (const r of res) added += (r && r.meta && r.meta.changes) ? 1 : 0;   // the trigger counts as a change too
  }
  return added;
}

// ---- Seeding: read the static JSON already in the repo, load into D1 ------
async function fetchAsset(env, url, path) {
  const res = await env.ASSETS.fetch(new URL(path, url).toString());
  if (!res.ok) throw new Error("asset " + path + " -> " + res.status);
  return res.json();
}

async function seed(env, origin) {
  const coasters = (await fetchAsset(env, origin, "/coasters.json")).coasters;
  const parks = await fetchAsset(env, origin, "/parks.json");
  const users = [
    // The riders' current files (2026-09-25; the old ones were frozen copies).
    { slug: "carter", name: "Carter", file: "/crblanchard.json" },
    { slug: "cole",   name: "Cole",   file: "/colegarff.json" },
    { slug: "max",    name: "Max",    file: "/flyingdino.json" },
    { slug: "keltan", name: "Keltan", file: "/bugmonster1.json" },
  ];

  const batch = [];
  const P = (sql, ...b) => batch.push(env.DB.prepare(sql).bind(...b));

  // wipe (idempotent reseed)
  for (const t of ["rides","coasters","parks","users"]) batch.push(env.DB.prepare("DELETE FROM " + t));

  for (const c of coasters) {
    P("INSERT INTO coasters (id,name,park,type,manu,model,h,s,l,inv,dur,laps,yr,opened,openedPrec,closed,closedPrec) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      c.id, c.name??null, c.park??null, c.type??null, c.manu??null, c.model??null,
      c.h??null, c.s??null, c.l??null, c.inv??null, c.dur??null, c.laps??null, c.yr??null,
      c.opened??null, c.openedPrec??null, c.closed??null, c.closedPrec??null);
  }
  for (const [name, p] of Object.entries(parks)) {
    P("INSERT INTO parks (name,lat,lon,region) VALUES (?,?,?,?)", name, p.lat??null, p.lon??null, p.region??null);
  }
  for (const u of users) {
    const data = await fetchAsset(env, origin, u.file);
    P("INSERT INTO users (slug,name,mode,email,created) VALUES (?,?,'rides',?,datetime('now'))", u.slug, data.user || u.name, null);
    for (const r of (data.rides || [])) {
      const c = typeof r === "object" ? r.c : r;
      const d = typeof r === "object" ? (r.d ?? null) : null;
      P("INSERT INTO rides (user_slug,coaster_id,d) VALUES (?,?,?)", u.slug, c, d);
    }
  }
  // D1 batch has a per-call statement cap; chunk it.
  const CHUNK = 90;
  for (let i = 0; i < batch.length; i += CHUNK) {
    await env.DB.batch(batch.slice(i, i + CHUNK));
  }
  return { statements: batch.length, coasters: coasters.length, parks: Object.keys(parks).length };
}

// ---- Geocoding: fill lat/lon for parks referenced by coasters but not yet in
//      the parks table, using OpenStreetMap Nominatim (server-side). ----------
const MISSING_PARKS_COUNT =
  "SELECT COUNT(*) AS n FROM (SELECT DISTINCT park FROM coasters " +
  "WHERE park IS NOT NULL AND park NOT IN (SELECT name FROM parks))";

async function geocodeMissing(env, limit) {
  const { results } = await env.DB.prepare(
    "SELECT DISTINCT park FROM coasters WHERE park IS NOT NULL AND park NOT IN (SELECT name FROM parks) " +
    "ORDER BY RANDOM() LIMIT ?"
  ).bind(limit).all();

  let added = 0; const failed = [];
  for (const row of results) {
    const park = row.park;
    if (!park || park.indexOf("?") >= 0) { failed.push(park); continue; }
    const q = encodeURIComponent(park);
    let lat = null, lon = null;
    try {
      const res = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" + q,
        { headers: { "User-Agent": "coasterhub.org park geocoder (carter.r.blanchard@gmail.com)", "Accept": "application/json" } });
      if (res.ok) { const arr = await res.json(); if (arr && arr[0]) { lat = parseFloat(arr[0].lat); lon = parseFloat(arr[0].lon); } }
    } catch (e) {}
    if (lat != null && lon != null && !isNaN(lat) && !isNaN(lon)) {
      await env.DB.prepare("INSERT OR REPLACE INTO parks (name,lat,lon,region) VALUES (?,?,?,?)")
        .bind(park, lat, lon, null).run();
      added++;
    } else { failed.push(park); }
    await new Promise(r => setTimeout(r, 1100)); // Nominatim usage policy: <= 1 request/second
  }
  const remain = await env.DB.prepare(MISSING_PARKS_COUNT).first();
  return { ok: true, added: added, failed: failed, remaining: remain.n };
}

// Is saving paused? SAVES_PAUSED is "0" (no), "1" (yes) or, better, a time such
// as "2026-12-24T07:25:00Z": paused until then, at most an hour ahead, so a
// pause nobody lifts lifts itself.
function savesPaused(env, now) {
  const v = String(env.SAVES_PAUSED || "0");
  if (v === "1") return true;
  const left = /^20\d\d-/.test(v) ? Date.parse(v) - (now || Date.now()) : 0;
  return left > 0 && left <= 3600e3;
}

// ---- Router ---------------------------------------------------------------
export default {
  // The cron in wrangler.jsonc: the weekly Global snapshot. The morning push
  // of friends' park days (dailyRecap) is off (Carter, 2026-11-29: "remove the
  // notif when your friends log rides"); the function stays, unused, for if it
  // comes back.
  async scheduled(event, env, ctx) {
    if (savesPaused(env)) return;   // see handle(): the site is moving database
    const t = event && event.scheduledTime || Date.now();
    ctx.waitUntil(weeklyRankSnapshot(env, t).catch(() => {}));
    ctx.waitUntil(adminDaily(env, t).catch(() => {}));
    ctx.waitUntil(tellApproved(env, new Date(Date.now() - 60e3).toISOString()).catch(() => {}));   // any the review itself didn't get to
  },

  async fetch(request, env, ctx) {
    return REQ.run(ctx, () => this.handle(request, env, ctx));
  },

  async handle(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Force HTTPS. Typing "coasterhub.org" gets you http://, and without this
    // the page is served over plain HTTP — Safari then shows "Not Secure" in
    // the address bar. Cloudflare's "Always Use HTTPS" toggle does the same
    // job at the edge; this is here so it holds even if that gets switched off.
    // x-forwarded-proto is what Cloudflare sets; url.protocol is the fallback.
    const proto = request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
    if (proto === "http") {
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }

    // Saving paused while the site moves to another database (2026-12-24):
    // reading works, writing is told to come back, so nothing anyone enters is
    // lost. SAVES_PAUSED in wrangler.jsonc: "1" on, "0" off. Never just remove
    // it: keep_vars would leave the last value in place.
    // /api/status says which database this Worker is really talking to
    // (db_marker exists only in one the site was moved to).
    if (path === "/api/status" && request.method === "GET") {
      // "original" only when the table really is not there; "unknown" when it could
      // not be read, which used to look the same (2026-12-25).
      const m = await env.DB.prepare("SELECT name FROM db_marker LIMIT 1").first()
        .catch(e => ({ name: /no such table/i.test(String(e && e.message || e)) ? "original" : "unknown" }));
      return json({ db: m ? m.name : "original", paused: savesPaused(env) });
    }
    if (savesPaused(env) && path.startsWith("/api/") && request.method !== "GET" && request.method !== "HEAD") {
      return err(503, "Saving is paused for a few minutes of maintenance. Nothing was saved, so please try again shortly.");
    }

    // The iPhone app's claim on coasterhub.org (2026-10-30): a coasterhub.org
    // link tapped in Mail or Messages opens the app instead of Safari (a
    // password-reset email included), and iCloud Keychain offers the site's
    // saved passwords in the app. Apple fetches this file; it must be JSON at
    // exactly this path with no redirect. Team ID CA3NDC8BLZ is Carter's
    // (public: it is in every app he ships). The app's half is
    // app/ios/App/App/App.entitlements.
    if (path === "/.well-known/apple-app-site-association" || path === "/apple-app-site-association") {
      const app = "CA3NDC8BLZ.org.coasterhub.app";
      return new Response(JSON.stringify({
        applinks: { details: [{ appIDs: [app], components: [
          { "/": "/api/*", exclude: true }, { "/": "/avatars/*", exclude: true }, { "/": "/photos/*", exclude: true }, { "/": "/*" }] }] },
        webcredentials: { apps: [app] },
      }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" } });
    }

    // Avatars come out of R2 rather than the asset bundle, so they are on
    // coasterhub.org like everything else and no third party sees who is
    // looking at whom. Immutable + a year: the key changes on every upload, so
    // a cached picture is never the wrong picture.
    const av = path.match(/^\/avatars\/([A-Za-z0-9._-]{1,120})$/);
    if (av && request.method === "GET") {
      if (!env.AVATARS) return new Response("not found", { status: 404 });
      const obj = await env.AVATARS.get(av[1]);
      if (!obj) return new Response("not found", { status: 404 });
      return new Response(obj.body, {
        headers: {
          "content-type": obj.httpMetadata && obj.httpMetadata.contentType || "image/png",
          "cache-control": "public, max-age=31536000, immutable",
        },
      });
    }

    // Riders' uploaded coaster photos (Carter, 2026-12-09), from R2 like the
    // avatars. The key carries a random token, so a pending photo is only seen
    // by whoever has its address (the review page). Immutable: a key is never reused.
    const ph = path.match(/^\/photos\/([A-Za-z0-9._-]{1,140})$/);
    if (ph && request.method === "GET") {
      if (!env.AVATARS) return new Response("not found", { status: 404 });
      const obj = await env.AVATARS.get("photos/" + ph[1]);
      if (!obj) return new Response("not found", { status: 404 });
      return new Response(obj.body, {
        headers: {
          "content-type": obj.httpMetadata && obj.httpMetadata.contentType || "image/jpeg",
          "cache-control": "public, max-age=31536000, immutable",
        },
      });
    }

    // Short links, coasterhub.org/t/<code> (Carter, 2026-11-25: "is there an
    // auto bitly thing ... the url is sooo long"): our own, so a shared trip
    // stays on the site and nobody else sees who opened it. See /api/short.
    // Carter then, same day: "just trips. call it /trip and let me name the
    // trip/set personal url" — coasterhub.org/trip/<name or code>, the name
    // carried along so the planner can title the trip.
    const tm = path.match(/^\/trip\/([a-z0-9][a-z0-9-]{1,47})\/?$/i);
    if (tm) {
      const code = tm[1].toLowerCase();
      // Without the private column (563) nothing is private; any other failure
      // of that read opens nothing, rather than a trip that may be private.
      const row = await env.DB.prepare("SELECT url, name, owner, private FROM trip_links WHERE code = ?").bind(code).first()
        .catch(e => /no such column/i.test(String(e && e.message || e))
          ? env.DB.prepare("SELECT url, name, owner FROM trip_links WHERE code = ?").bind(code).first().catch(() => null) : null);
      if (!row) return Response.redirect(new URL("/trip", url).toString(), 302);
      // A private trip opens for the people on it only (Carter, 2026-12-24).
      // Anyone else gets the planner and a line saying so, never its name.
      if (row.private) {
        const who = devAs(env) ? await devAccount(env) : (cookieToken(request) ? await currentAccount(request, env).catch(() => null) : null);
        if (!who || !who.slug || !tripEditors(row).includes(who.slug)) return new Response(null, { status: 302, headers: { location: new URL("/trip?private=" + code, url).toString(), "cache-control": "no-store" } });
      }
      // waitUntil: a write nobody awaits can be cut off when the response goes.
      const hit = env.DB.prepare("UPDATE trip_links SET hits = hits + 1 WHERE code = ?").bind(code).run().catch(() => {});
      if (ctx && ctx.waitUntil) ctx.waitUntil(hit);
      const to = new URL(row.url, url).toString();
      const full = row.name ? to + (to.includes("?") ? "&" : "?") + "name=" + encodeURIComponent(row.name) : to;
      // A named trip is served right here rather than redirected, with its
      // name in the title tags, so a shared link's preview reads "China 2027
      // trip plan" (Carter, 2026-11-25; previews never run the page's script).
      // The page then puts the trip's full address in the bar and runs as usual.
      // The address stays /trip/<name> (Carter, 2026-11-25: "make the url still
      // be /trip/china-2027 after you open it"): the trip is handed to the page
      // as window.TRIP_QS instead of a redirect to the long address.
      if (typeof HTMLRewriter !== "undefined" && env.ASSETS) try {
        // A fresh request, not the browser's headers: its If-None-Match made
        // the assets answer 304 on a second visit, which is not ok, so the trip
        // fell through to the redirect to the long address (Carter, 2026-11-26).
        const page = await env.ASSETS.fetch(new Request(new URL("/trip", url).toString(), { headers: { accept: "text/html" } }));
        if (page.ok) {
          const qs = new URL(full).search;
          let rw = new HTMLRewriter()
            .on("head", { element(e) { e.prepend("<script>window.TRIP_QS=" + JSON.stringify(qs).replace(/</g, "\\u003c") + ";window.TRIP_CODE=" + JSON.stringify(code) + ";window.TRIP_PRIVATE=" + (row.private ? "true" : "false") + ";window.TRIP_EDITORS=" + JSON.stringify(tripEditors(row)).replace(/</g, "\\u003c") + "</script>", { html: true }); } });
          if (row.name) {
            const title = row.name + " trip plan";
            rw = rw.on("title", { element(e) { e.setInnerContent(title + " — Coaster Hub"); } })
              .on('meta[property="og:title"]', { element(e) { e.setAttribute("content", title); } })
              .on('meta[property="og:description"]', { element(e) { e.setAttribute("content", "A coaster trip on Coaster Hub: the parks, the route and every new credit."); } });
          }
          return rw.transform(new Response(page.body, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }));
        }
      } catch (e) { /* the plain redirect below still opens the trip */ }
      return Response.redirect(full, 302);
    }

    if (!path.startsWith("/api/")) {
      const res = await env.ASSETS.fetch(request);
      // The pretty URLs are _redirects rewrites, and live the model pages
      // (/manufacturer/<m>/<model>) came back as a blank white screen every time
      // (Carter, 2026-09-25, "0/5") while working everywhere locally — the
      // rewrite never matched, so the request fell through to here and got the
      // assets' empty 404. So the Worker answers any page-shaped 404 itself,
      // from the same table: whatever _redirects does or does not do, the page
      // loads. Keep prettyPage() in step with the 200 rules there.
      if (res.status === 404 && (request.method === "GET" || request.method === "HEAD")) {
        const page = prettyPage(path);
        if (page) {
          const alt = await env.ASSETS.fetch(new Request(new URL(page, request.url).toString(), request));
          if (alt.ok) return devSkin(await withPreview(alt, path, env), env);
        }
        // Page not found (Carter, 2026-12-22): 404.html, still answering 404.
        // Here and not as wrangler's not_found_handling, which answers a page
        // visit WITHOUT running this Worker: /trip/<name> would stop opening.
        // A fresh request, or the browser's If-None-Match could get a 304.
        if (!/\.[a-z0-9]{2,5}$/i.test(path)) {
          const nf = await env.ASSETS.fetch(new Request(new URL("/404", request.url).toString(), { headers: { accept: "text/html" } }));
          if (nf.ok) return new Response(request.method === "HEAD" ? null : nf.body, { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
        }
      }
      return devSkin(path.startsWith("/park/") || path.startsWith("/user/") ? await withPreview(res, path, env) : res, env);
    }
    if (!env.DB) return err(503, "database not bound yet");

    try {
      // The shared lists first, before asking who this is: the answer is the same for
      // everyone, and looking the session up cost a signed-in rider a trip or two to the
      // database for a list already sitting at the edge (2026-12-28, speed).
      if (request.method === "GET" && EDGE_CACHED[path]) {
        const hit = await edgeGet(request);
        if (hit) return forReader(request, notModified(request, hit));
      }
      // Who is signed in, resolved once for the whole request. Skipped entirely
      // when there is no cookie, so the public read paths — which is most
      // traffic — cost no extra query.
      const acct = devAs(env)
        ? await devAccount(env)
        : (cookieToken(request) ? await currentAccount(request, env) : null);

      // ---- public reads ----
      // Aliases ride along with the coaster list rather than living on their own
      // endpoint: every consumer that needs them already fetches this, and it
      // means the static coasters.json fallback carries them too (sync-static
      // writes this response verbatim).
      // (The edge copy was looked for above, before the account.)
      if (request.method === "GET" && path === "/api/coasters") {
        const [cs, al] = await Promise.all([getCoasters(env), getAliases(env)]);
        return edgePut(ctx, request, json({ coasters: cs, ...al }, 200, LIST_CACHE));
      }
      if (request.method === "GET" && path === "/api/coasters-packed") {
        const [cs, al] = await Promise.all([getCoasters(env), getAliases(env)]);
        return notModified(request, edgePut(ctx, request, tagged({ cols: packCoasters(cs), ...al }, LIST_CACHE)));
      }
      if (request.method === "GET" && path === "/api/parks") {
        return notModified(request, edgePut(ctx, request, tagged(await getParks(env), LIST_CACHE)));
      }
      // Which coasters are the same ride. Public and cacheable for the same
      // reason the coaster list is: it changes when Carter curates it, not when
      // anybody rides anything. An empty list before the migration rather than
      // a 503 — a ranking page that cannot collapse clones still works, and
      // failing it would take the whole editor down for a nicety.
      if (request.method === "GET" && path === "/api/clones") {
        if (!await haveClones(env)) return json({ groups: [] }, 200, LIST_CACHE);
        return edgePut(ctx, request, json({ groups: await getClones(env) }, 200, LIST_CACHE));
      }
      // /cutover's data (2026-11-19): the open dataset being built beside the
      // live one, in the four categories worked through before the
      // switch. Read only; nothing the site shows reads these tables yet.
      // After the switch: what to review (read only). Approvals go to POST
      // /api/cutover/apply, which writes to the live coasters (admins).
      // /sources: counts of where the live stats come from. Public, cached.
      if (request.method === "GET" && path === "/api/sources") {
        try { await env.DB.prepare("SELECT 1 FROM coaster_sources LIMIT 1").first(); }
        catch (e) { return err(503, "the review data is not set up yet"); }
        return edgePut(ctx, request, json(await getSourcesSummary(env), 200, LIST_CACHE));
      }
      if (request.method === "GET" && path === "/api/cutover/review") {
        try { await env.DB.prepare("SELECT 1 FROM coaster_sources LIMIT 1").first(); }
        catch (e) { return err(503, "the review data is not set up yet"); }
        return json(await getPostLaunch(env));
      }
      if (request.method === "GET" && path === "/api/cutover") {
        try { await env.DB.prepare("SELECT 1 FROM open_launch_baseline LIMIT 1").first(); }
        catch (e) { return err(503, "run migrations/193-open-launch-baseline.sql first"); }
        return json(await getCutover(env));
      }
      // ---- summaries (2026-09-25) ------------------------------------------
      // One request where pages used to make one per rider. The home page
      // fetched every rider's full ride log and ranking just to print "562
      // credits / 221 ranked"; the park page and the everyone view of /count
      // fetched every log to see who had ridden what.
      //
      // /api/summary: per rider, credits (distinct coasters that still exist),
      // rides (null unless a re-ride is on record — computeStats' rideCounts
      // rule) and ranked.
      if (request.method === "GET" && path === "/api/park-days") {
        return edgePut(ctx, request, json(await parkDays(env), 200, LIST_CACHE));
      }
      // ?from= where to start, ?who= only these riders, with commas.
      if (request.method === "GET" && path === "/api/park-days/archive") {
        const from = Math.max(0, Math.floor(Number(url.searchParams.get("from")) || 0));
        const who = (url.searchParams.get("who") || "").toLowerCase().split(",").filter(Boolean).slice(0, 500);
        // latest=1: one ticket a rider, as Home draws them. Here and not on
        // /api/park-days, whose edge copy does not look at the query.
        // With you among `who` it is never cached, so a day you just logged is there.
        const keep = acct && acct.slug && who.includes(acct.slug) ? {} : SUMMARY_CACHE;
        if (url.searchParams.get("latest") === "1" && who.length) return json(await parkDays(env, who), 200, keep);
        return json(await parkDaysArchive(env, from, who.length ? who : null), 200, keep);
      }
      if (request.method === "GET" && path === "/api/summary") {
        return edgePut(ctx, request, json({ users: await getSummary(env) }, 200, SUMMARY_CACHE));
      }
      // /api/rides-all: every rider's log in one answer, same row shape as
      // /api/rides/:slug. For the everyone view of /count.
      if (request.method === "GET" && path === "/api/rides-all") {
        return edgePut(ctx, request, json({ riders: await getAllRides(env) }, 200, SUMMARY_CACHE));
      }
      // The same, packed (2026-12-28): each rider's rides grouped by day,
      // p: [[day or null, [coaster, ...]], ...], in the same order. At 110,000
      // rides the list above had reached 510 KB zipped; this is about 120.
      // app.js fetchAllRides unpacks it. No ride ids: nothing read them.
      if (request.method === "GET" && path === "/api/rides-packed") {
        return edgePut(ctx, request, json({ riders: packRides(await getAllRides(env)) }, 200, SUMMARY_CACHE));
      }
      // /api/park-riders?park=<name>: for one park, who has ridden each coaster
      // and how many times. { riders: { <coasterId>: [{slug,name,n}] } }.
      // The latest weekly copy of every list, for Home's up/down arrows
      // (2026-11-27). Null until the first Monday's run makes the table.
      if (request.method === "GET" && path === "/api/rank-snapshot") {
        let row = null;
        // The copy from seven days ago (or the nearest before it); while the
        // daily copies are newer than that, the oldest there is.
        const ago = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
        try {
          row = await env.DB.prepare("SELECT week, at, data FROM rank_snapshots WHERE week <= ? ORDER BY week DESC LIMIT 1").bind(ago).first()
             || await env.DB.prepare("SELECT week, at, data FROM rank_snapshots ORDER BY week LIMIT 1").first();
        } catch (e) { busy(e); row = null; }   // a blank one was kept ten minutes, and the arrows went
        let snap = null;
        if (row) { try { snap = Object.assign({ week: row.week, at: row.at }, JSON.parse(row.data)); } catch (e) { snap = null; } }
        return json({ snapshot: snap }, 200, { "cache-control": "public, max-age=600" });
      }
      if (request.method === "GET" && path === "/api/rankings-all") {
        return edgePut(ctx, request, json({ rankings: await getAllRankings(env) }, 200, SUMMARY_CACHE));   // (forReader: no-store to a signed-in one)
      }
      if (request.method === "GET" && path === "/api/coaster-riders") {
        const ids = (url.searchParams.get("ids") || "").split(",").map(Number).filter((n) => n > 0).slice(0, 50);
        if (!ids.length) return err(400, "need ?ids=");
        return json({ riders: await getCoasterRiders(env, ids) });
      }
      // A coaster's photo for its page (Carter, 2026-11-24), from open_images
      // (tools/open-data/images-pull.py): its own source records first, then
      // the same ride's other rows (a relocated ride is one track), Coasterpedia
      // before Wikipedia; free-licensed photos only, never a logo. With the
      // table not there yet, no photo rather than an error.
      // A coaster's POV video (Carter, 2026-12-02: "use Coasterforce videos
      // only"): the first Coasterpedia-named video, from a channel in
      // POV_CHANNELS, of this ride or its other rows (a relocated ride is one
      // track). open_povs comes from tools/open-data/pov-pull.py. No table yet
      // or no such video: { pov: null }.
      if (request.method === "GET" && path === "/api/coaster-pov") {
        const id = +(url.searchParams.get("id") || 0);
        if (!id) return err(400, "need ?id=");
        let pov = null;
        // The channel's own list first (open_povs_yt, yt-pov-pull.py: the most
        // recent POV matched to this ride or its other rows by title), then
        // the video Coasterpedia names.
        try {
          pov = await env.DB.prepare(
            // Every placeholder numbered: a bare "?" before ?1 in the text took
            // index 1 and compared the channel with the coaster id, so no POV
            // ever showed (2026-12-02).
            "SELECT video, title, channel, channel_url FROM open_povs_yt WHERE channel IN (" + POV_CHANNELS.map((_, i) => "?" + (i + 2)).join(",") + ") " +
            // The id as TEXT bound from JS ("463"), never CAST(?1 AS TEXT): a
            // number can bind as a REAL and cast to "463.0" (2026-12-02).
            "AND (coaster_id = ?" + (POV_CHANNELS.length + 2) + " OR coaster_id IN (SELECT CAST(b.coaster AS TEXT) FROM same_ride a JOIN same_ride b ON b.ride = a.ride WHERE a.coaster = ?1)) " +
            // A "warped" (360, little-planet) POV only when there is no other
            // (Carter, 2026-12-14, of Boulder Dash's).
            "ORDER BY (coaster_id = ?" + (POV_CHANNELS.length + 2) + ") DESC, (IFNULL(title, '') LIKE '%warped%') ASC, published DESC LIMIT 1"
          ).bind(id, ...POV_CHANNELS, String(id)).first();
        } catch (e) { pov = null; }
        if (!pov || /warped/i.test(pov.title || "")) try {
          const alt = await env.DB.prepare(
            "SELECT p.video, p.title, p.channel, p.channel_url FROM open_povs p JOIN open_links l ON l.source = p.source AND l.ref = p.ref " +
            // No horizon-levelled videos (2026-12-04), as yt-pov-pull.py skips them.
            "WHERE p.channel IN (" + POV_CHANNELS.map((_, i) => "?" + (i + 2)).join(",") + ") AND IFNULL(p.title, '') NOT LIKE '%horizon%' AND (l.coaster_id = ?1 OR l.coaster_id IN " +
            "(SELECT b.coaster FROM same_ride a JOIN same_ride b ON b.ride = a.ride WHERE a.coaster = ?1)) ORDER BY (l.coaster_id = ?1) DESC, (IFNULL(p.title, '') LIKE '%warped%') ASC, (p.channel = ?2) DESC LIMIT 1"
          ).bind(id, ...POV_CHANNELS).first();
          if (alt && (!pov || !/warped/i.test(alt.title || ""))) pov = alt;
        } catch (e) { /* keep what the channel list gave */ }
        if (!pov) pov = POV_PICKS[id] || null;
        // A found POV may be kept an hour; "none" is not kept, so a POV loaded
        // later shows on the next visit (2026-12-02: Untamed stayed blank).
        return json({ pov }, 200, pov ? { "cache-control": "public, max-age=3600" } : {});
      }
      if (request.method === "GET" && path === "/api/coaster-photo") {
        const id = +(url.searchParams.get("id") || 0);
        if (!id) return err(400, "need ?id=");
        // ?all=1 (the admin's Change photo picker): every candidate, not four.
        const all = url.searchParams.get("all") === "1";
        // ?many=1: up to 24 for the photo carousel (Carter, 2026-11-25: "let
        // them scroll through all uploaded photos"), still honouring the pick
        // and its "no photo".
        const many = url.searchParams.get("many") === "1";
        const photos = await coasterPhotos(env, id, all, false, many ? 24 : 0);
        // picked: the first photo is Carter's own pick (Home's featured card
        // keeps it even when it is tall; otherwise it takes the first wide one).
        let picked = 0;
        try { const pk = await env.DB.prepare("SELECT url FROM coaster_photo_pick WHERE coaster_id = ?").bind(id).first(); picked = pk && pk.url !== "none" && photos[0] && photos[0].url === pk.url ? 1 : 0; } catch (e) { picked = 0; }
        // No browser copy (no-store, the default): a 5-minute one made a
        // Change photo look unsaved on refresh (Carter, 2026-11-25). Pages warm
        // and keep the list themselves, so speed comes from that instead.
        return json({ photo: photos[0] || null, photos, picked });
      }
      // One of a coaster's photos from this address, for the story picture
      // (story.js, 2026-12-25): a canvas can only be saved if the site keeping
      // the photo allows it, and not all do. Only a photo the site already
      // lists for that coaster, so it fetches nothing else for anybody.
      if (request.method === "GET" && path === "/api/photo-file") {
        const id = +(url.searchParams.get("id") || 0), want = String(url.searchParams.get("u") || "");
        if (!id || !/^https:\/\//.test(want)) return err(400, "need ?id= and ?u=");
        const p = (await coasterPhotos(env, id, false, false, 24)).find((x) => (x.thumb || x.url) === want);
        if (!p) return err(404, "not one of this coaster's photos");
        let r = null;
        try { r = await fetch(want, { headers: { "user-agent": "CoasterHub/1.0 (+https://coasterhub.org)" }, signal: AbortSignal.timeout(8000) }); } catch (e) { r = null; }
        const type = r && r.ok ? String(r.headers.get("content-type") || "").split(";")[0].toLowerCase() : "";
        if (!/^image\/(jpeg|png|webp|avif)$/.test(type) || +(r.headers.get("content-length") || 0) > 15e6) return err(502, "that photo did not load");
        return new Response(r.body, { headers: { "content-type": type, "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } });
      }
      // A trip's link (see /trip/<code> above): {url, name?} -> {code, short}.
      // Only a trip planner address on this site, so it can't dress up a link
      // elsewhere. With a name, the link is that name ("Ohio run" ->
      // /trip/ohio-run), and a name already used for a different trip is
      // refused rather than taken over; without one, a short code, the same
      // one each time for the same trip. The table makes itself the first time
      // (migrations/241-short-links.sql records it).
      // Delete a saved trip (Carter, 2026-12-19: "Can you rename/full delete
      // from here?"): the people on it only, the same ones who may save it.
      if (request.method === "DELETE" && path === "/api/trip-link") {
        const code = String(url.searchParams.get("code") || "").toLowerCase();
        if (!/^[a-z0-9][a-z0-9-]{1,47}$/.test(code)) return err(400, "not a trip link");
        const row = await env.DB.prepare("SELECT url, owner FROM trip_links WHERE code = ?").bind(code).first().catch(() => null);
        if (!row) return err(404, "no such trip link");
        if (!acct || !acct.slug) return err(401, "Sign in to delete this trip");
        if (!tripEditors(row).includes(acct.slug)) return err(403, "Only people on this trip can delete it");
        await env.DB.prepare("DELETE FROM trip_links WHERE code = ?").bind(code).run();
        return json({ deleted: code });
      }
      if (request.method === "POST" && path === "/api/trip-link") {
        let b; try { b = await request.json(); } catch (e) { return err(400, "bad JSON"); }
        let u = String((b && b.url) || "");
        try {
          const x = new URL(u, url);
          if (x.host !== url.host && !/(^|\.)coasterhub\.org$/i.test(x.hostname)) return err(400, "only links on this site");
          // The name rides separately; the rest stays exactly as written.
          const q = x.search.replace(/^\?/, "").split("&").filter(kv => kv && !/^name=/.test(kv)).join("&");
          u = x.pathname + (q ? "?" + q : "");
        } catch (e) { return err(400, "not a link"); }
        if (!/^\/trip(\?|$)/.test(u) || u.length > 6000) return err(400, "only trip planner links");
        const name = String((b && b.name) || "").replace(/\s+/g, " ").trim().slice(0, 60);
        await env.DB.prepare("CREATE TABLE IF NOT EXISTS trip_links (code TEXT PRIMARY KEY, url TEXT NOT NULL, name TEXT, created TEXT, hits INTEGER NOT NULL DEFAULT 0, owner TEXT)").run();
        const now = new Date().toISOString();
        // {code, url}: save an edited trip back to its link (Carter, 2026-11-25:
        // "edit then click save ... so you can keep the url and other people can
        // edit it too via the shared link"). Anyone with the link may, like a
        // shared document; the name stays.
        const edit = String((b && b.code) || "").toLowerCase();
        if (edit) {
          if (!/^[a-z0-9][a-z0-9-]{1,47}$/.test(edit)) return err(400, "not a trip link");
          // Only the people on the trip may save it (Carter, 2026-11-26: "make it
          // so anyone added to the trip can edit it"): whoever made the link and
          // every rider on it (its with= list, which always includes its maker).
          const row = await env.DB.prepare("SELECT url, owner, name FROM trip_links WHERE code = ?").bind(edit).first().catch(() => null);
          if (!row) return err(404, "no such trip link");
          if (!acct || !acct.slug) return err(401, "Sign in to save changes to this trip");
          if (!tripEditors(row).includes(acct.slug)) return err(403, "Only people on this trip can save changes to it");
          // {code, private: true|false}: the page's Make private / Make public,
          // which changes nothing else. Its lines on /updates go when it does.
          if (b && typeof b.private === "boolean") {
            if (!row.name) return err(400, "Name the trip first");
            try {
              await env.DB.prepare("UPDATE trip_links SET private = ? WHERE code = ?").bind(b.private ? 1 : 0, edit).run();
            } catch (e) {
              if (/no such column/i.test(String(e && e.message || e))) return err(503, "private trips need migrations/563-private-trips.sql");
              throw e;
            }
            if (b.private) await forgetTripActivity(env, row);
            return json({ code: edit, private: b.private });
          }
          const hush = !!(await env.DB.prepare("SELECT private FROM trip_links WHERE code = ?").bind(edit).first().catch(() => null) || {}).private;
          // updated: for Open a trip's last-edited-first order (252); before
          // that migration has run, the save still goes through without it.
          // nameOnly: the page's Rename, which leaves the stops alone.
          if (!(b && b.nameOnly)) await env.DB.prepare("UPDATE trip_links SET url = ?, updated = ? WHERE code = ?").bind(u, now, edit).run()
            .catch(() => env.DB.prepare("UPDATE trip_links SET url = ? WHERE code = ?").bind(u, edit).run());
          // A new name from the full map's rename (Carter, 2026-12-19): the
          // link keeps its address, the trip takes the name.
          if (name) await env.DB.prepare("UPDATE trip_links SET name = ? WHERE code = ?").bind(name, edit).run();
          if (name && !hush && name !== (row.name || "")) ctx.waitUntil(recordActivity(env, row.name ? "trip_renamed" : "trip_saved",
            { actor: acct.slug, subject: name, n: tripStops((b && b.nameOnly) ? row.url : u), detail: row.name ? { from: row.name } : null }).catch(() => {}));
          return json({ code: edit, short: url.origin + "/trip/" + edit, saved: true, name: name || undefined });
        }
        if (name) {
          const code = name.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
          if (code.length < 3) return err(400, "Give the trip a name of at least 3 letters or numbers");
          const had = await env.DB.prepare("SELECT url FROM trip_links WHERE code = ?").bind(code).first();
          if (had && had.url !== u) return err(409, "coasterhub.org/trip/" + code + " is already another trip. Try another name.");
          const priv = !!(b && b.private === true);
          if (priv && !(acct && acct.slug)) return err(401, "Sign in to make a private trip");
          if (!had && priv) {
            try {
              await env.DB.prepare("INSERT INTO trip_links (code, url, name, created, owner, private) VALUES (?, ?, ?, ?, ?, 1)").bind(code, u, name, now, acct.slug).run();
            } catch (e) {
              if (/no column named|no such column/i.test(String(e && e.message || e))) return err(503, "private trips need migrations/563-private-trips.sql");
              throw e;
            }
          } else if (!had) await env.DB.prepare("INSERT INTO trip_links (code, url, name, created, owner) VALUES (?, ?, ?, ?, ?)").bind(code, u, name, now, (acct && acct.slug) || null).run();
          // Someone else already saved this very trip under this very name.
          else if (priv) return err(409, "coasterhub.org/trip/" + code + " is already saved. Open it to make it private.");
          // A new named trip from a signed-in rider goes on /updates, unless private.
          if (!had && priv) { /* nothing to announce */ }
          else if (!had && acct && acct.slug) ctx.waitUntil(recordActivity(env, "trip_saved", { actor: acct.slug, subject: name, n: tripStops(u) }).catch(() => {}));
          else await env.DB.prepare("UPDATE trip_links SET name = ? WHERE code = ?").bind(name, code).run();
          return json({ code, short: url.origin + "/trip/" + code });
        }
        let row = await env.DB.prepare("SELECT code FROM trip_links WHERE url = ? AND name IS NULL").bind(u).first();
        const A = "abcdefghijkmnpqrstuvwxyz23456789";
        for (let tries = 0; tries < 5 && !row; tries++) {
          const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), n => A[n % A.length]).join("");
          const r = await env.DB.prepare("INSERT OR IGNORE INTO trip_links (code, url, created, owner) VALUES (?, ?, ?, ?)").bind(code, u, now, (acct && acct.slug) || null).run();
          if (r.meta && r.meta.changes) row = { code };
        }
        if (!row) return err(500, "could not make a link");
        return json({ code: row.code, short: url.origin + "/trip/" + row.code });
      }
      // Notes on assumptions behind a coaster's facts (coaster_notes, 260):
      // ?id= for one coaster, else every note with its coaster's name and park.
      // Internal for now: admins see all, everyone else only public = 1 rows.
      if (request.method === "GET" && path === "/api/notes") {
        const admin = adminOk(request, env, acct);
        const id = +url.searchParams.get("id") || 0;
        try {
          const rows = (await env.DB.prepare("SELECT n.id, n.coaster_id, n.note, n.url, n.kind, n.public, n.added, c.name, c.park FROM coaster_notes n LEFT JOIN coasters c ON c.id = n.coaster_id WHERE (?1 = 0 OR n.coaster_id = ?1) AND (?2 = 1 OR n.public = 1) ORDER BY c.park, c.name, n.id").bind(id, admin ? 1 : 0).all()).results || [];
          return json({ notes: rows, admin: !!admin });
        } catch (e) {
          if (/no such table/i.test(String(e && e.message || e))) return json({ notes: [], admin: !!admin });
          throw e;
        }
      }
      // Everyone's saved trips (Carter, 2026-11-26: "a page/list where you can
      // publicly see trips saved by everyone"): the named ones only, newest
      // first; an unnamed link is somebody's scratch pad, not a trip.
      if (request.method === "GET" && path === "/api/trips") {
        try {
          // Last edited first (Carter, 2026-11-26), a trip never edited by when
          // it was made; by when it was made alone until 252 has run.
          // SELECT *, so a column a database lacks is simply absent: naming them
          // needed a fallback query, and that one listed private trips.
          const when = r => String(r.updated || r.created || "");
          const rows = ((await env.DB.prepare("SELECT * FROM trip_links WHERE name IS NOT NULL AND name != ''").all()).results || [])
            // A private one (563) is listed to the people on it only.
            .filter(r => !r.private || (acct && acct.slug && tripEditors(r).includes(acct.slug)))
            .sort((a, b) => when(b).localeCompare(when(a))).slice(0, 200);
          return json({ trips: rows.map(r => {
            let parks = [];
            try { parks = (new URL(r.url, "https://x").searchParams.get("p") || "").split(",").filter(Boolean); } catch (e) {}
            return { code: r.code, name: r.name, created: r.created, edited: r.updated || r.created || null, hits: r.hits || 0, riders: [...new Set(tripEditors(r))], parks, private: r.private ? true : undefined };
          }) });
        } catch (e) {
          if (/no such (table|column)/i.test(String(e && e.message || e))) return json({ trips: [] });
          throw e;
        }
      }
      // A park's photos, best first (Carter, 2026-11-25), for the carousel on
      // its page: open_park_gallery (park-photos-pull.py), free licences only.
      // A park renamed since the last pull also answers to its former names.
      if (request.method === "GET" && path === "/api/park-photos") {
        const park = url.searchParams.get("park") || "";
        if (!park) return err(400, "need ?park=");
        // Carter's pick (park_photo_pick, Change photo on the park page) leads;
        // "none" hides them all. ?all=1 (the picker) lists every one regardless.
        const all = url.searchParams.get("all") === "1";
        const base = "SELECT g.thumb, g.url, g.width, g.height, g.author, g.license, g.license_url, g.page, 'wikidata' AS source, g.taken";
        const where = " FROM open_park_gallery g WHERE g.nonfree = 0 AND (g.park = ?1 OR g.park IN (SELECT former_name FROM park_aliases WHERE park = ?1))";
        try {
          let pick = null;
          try { pick = await env.DB.prepare("SELECT url FROM park_photo_pick WHERE park = ?").bind(park).first(); } catch (e) { pick = null; }
          if (pick && pick.url === "none" && !all) return json({ photos: [] });
          let rows = [];
          try {
            rows = (await env.DB.prepare(base + ", (g.url = ?2) AS picked" + where + " ORDER BY picked DESC, g.score DESC, g.width DESC LIMIT " + (all ? 200 : 24))
              .bind(park, (pick && pick.url) || "").all()).results || [];
          } catch (e) { if (!/no such table/i.test(String(e && e.message || e))) throw e; }
          // Riders' own photos of the park, approved on /photo-review (Carter,
          // 2026-12-13), lead as they do on a coaster's page; the pick still
          // goes first.
          try {
            const upq = cols => env.DB.prepare("SELECT key, width, height, slug" + cols + " FROM photo_uploads WHERE status = 'approved' AND coaster_id = 0 AND (park = ?1 OR park IN (SELECT former_name FROM park_aliases WHERE park = ?1)) ORDER BY reviewed_at DESC, id DESC LIMIT 24").bind(park).all();
            let upr; try { upr = await upq(", taken"); } catch (e) { if (!/no such column/i.test(String(e && e.message || e))) throw e; upr = await upq(""); }
            const ups = upr.results || [];
            const mine = ups.map(u => ({ url: "/photos/" + u.key, thumb: "/photos/" + u.key, width: u.width || null, height: u.height || null,
              author: "@" + u.slug, license: "", license_url: null, page: "/user/" + encodeURIComponent(u.slug), source: "upload", taken: u.taken || null,
              picked: pick && pick.url === "/photos/" + u.key ? 1 : 0 }));
            const lead = rows.length && rows[0].picked ? [rows.shift()] : [];
            const pickedUp = mine.filter(p => p.picked);
            rows = pickedUp.length ? pickedUp.concat(mine.filter(p => !p.picked), rows) : lead.concat(mine, rows);
            if (!all) rows = rows.slice(0, 24);
          } catch (e) { /* no table or no park column yet: no uploads */ }
          return json({ photos: rows, pick: (pick && pick.url) || null });
        } catch (e) {
          if (/no such table/i.test(String(e && e.message || e))) return json({ photos: [] });
          throw e;
        }
      }
      // Carter's pick for a park's lead photo (admins only, 2026-11-26): {park,
      // url} with url one of the park's photos, "none" for no photos, or null
      // to go back to the scores. Makes its table on first use.
      if (request.method === "POST" && path === "/api/park-photo-pick") {
        if (!adminOk(request, env, acct)) return err(401, "admins only");
        let b; try { b = await request.json(); } catch (e) { return err(400, "bad JSON"); }
        const park = String(b.park || "");
        if (!park) return err(400, "park required");
        await env.DB.prepare("CREATE TABLE IF NOT EXISTS park_photo_pick (park TEXT PRIMARY KEY, url TEXT NOT NULL, by TEXT, at TEXT)").run();
        if (b.url == null) {
          await env.DB.prepare("DELETE FROM park_photo_pick WHERE park = ?").bind(park).run();
        } else {
          if (b.url !== "none") {
            let hit = null;
            try { hit = await env.DB.prepare("SELECT 1 AS x FROM open_park_gallery WHERE url = ?2 AND (park = ?1 OR park IN (SELECT former_name FROM park_aliases WHERE park = ?1))").bind(park, String(b.url)).first(); } catch (e) { hit = null; }
            // A rider's approved photo of the park can lead too.
            if (!hit && /^\/photos\//.test(String(b.url))) {
              try { hit = await env.DB.prepare("SELECT 1 AS x FROM photo_uploads WHERE status = 'approved' AND coaster_id = 0 AND key = ?").bind(String(b.url).slice(8)).first(); } catch (e) { hit = null; }
            }
            if (!hit) return err(404, "that photo is not one of this park's");
          }
          await env.DB.prepare("INSERT OR REPLACE INTO park_photo_pick (park, url, by, at) VALUES (?, ?, ?, ?)")
            .bind(park, String(b.url), (acct && acct.slug) || null, new Date().toISOString()).run();
        }
        return json({ ok: true });
      }
      // /how-credits-work's log flume table (Carter, 2026-12-31: "where we can select do we include or
      // not ... add some justification"). Only a record of the call: it adds and removes no coaster.
      // Riders get the included ones on the site; admins (on /admin) get, and save, all of them.
      if (path === "/api/flume-calls" && (request.method === "GET" || request.method === "POST")) {
        const admin = adminOk(request, env, acct);
        try {
          if (request.method === "GET") {
            const { results } = await env.DB.prepare("SELECT id, name, park, coaster_id, closed, decision, reason FROM flume_calls" +
              (admin ? "" : " WHERE decision = 'yes' AND coaster_id IS NOT NULL") + " ORDER BY name, park").all();
            return json({ admin, rows: results });
          }
          if (!admin) return err(401, "admins only");
          let b; try { b = await request.json(); } catch (e) { return err(400, "bad JSON"); }
          const decision = b.decision || null, reason = String(b.reason || "").trim();
          if (decision && decision !== "yes" && decision !== "no") return err(400, "decision must be yes, no or empty");
          if (reason.length > 600) return err(400, "Keep the reason under 600 characters.");
          const res = await env.DB.prepare("UPDATE flume_calls SET decision = ?, reason = ?, by = ?, at = ? WHERE id = ?")
            .bind(decision, reason || null, (acct && acct.slug) || null, new Date().toISOString(), +b.id || 0).run();
          return res.meta && res.meta.changes ? json({ ok: true }) : err(404, "no such ride");
        } catch (e) {
          if (/no such table/i.test(String(e && e.message || e))) return err(503, "run migrations/798-flume-calls.sql first");
          throw e;
        }
      }
      // Carter's own pick for a coaster's photo (Change photo, admins only):
      // {id, url} where url is one of /api/coaster-photo?all=1's, or "none" for
      // no photo, or null to go back to the automatic choice.
      if (request.method === "POST" && path === "/api/coaster-photo-pick") {
        if (!adminOk(request, env, acct)) return err(401, "admins only");
        let b; try { b = await request.json(); } catch (e) { return err(400, "bad JSON"); }
        const id = +b.id;
        if (!id) return err(400, "id required");
        try {
          if (b.url == null) {
            await env.DB.prepare("DELETE FROM coaster_photo_pick WHERE coaster_id = ?").bind(id).run();
          } else if (b.url === "none") {
            await env.DB.prepare("INSERT OR REPLACE INTO coaster_photo_pick (coaster_id, url, by, at) VALUES (?, 'none', ?, ?)")
              .bind(id, (acct && acct.slug) || null, new Date().toISOString()).run();
          } else {
            const p = (await coasterPhotos(env, id, true, true)).find(x => x.url === b.url);
            if (!p) return err(404, "that photo is not one of this coaster's");
            await env.DB.prepare("INSERT OR REPLACE INTO coaster_photo_pick (coaster_id, url, thumb, width, height, author, license, license_url, page, source, by, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
              .bind(id, p.url, p.thumb || null, p.width || null, p.height || null, p.author || null, p.license || null, p.license_url || null, p.page || null, p.source || null, (acct && acct.slug) || null, new Date().toISOString()).run();
          }
          return json({ ok: true, photos: await coasterPhotos(env, id, false) });
        } catch (e) {
          if (/no such table/i.test(String(e && e.message || e))) return err(503, "run migrations/236-coaster-photo-pick.sql first");
          throw e;
        }
      }
      // A rider's own photo of a coaster (Carter, 2026-12-09: "Upload photo ...
      // photos must be taken by you ... set up a moderation page so I can review
      // and approve photos before they go live"). Raw image body, already shrunk
      // by the page; ?id= the coaster, ?w=&h= its size. It waits as 'pending'
      // until an admin approves it on /photo-review. The table makes itself
      // (migrations/389-photo-uploads.sql records it).
      if (request.method === "POST" && path === "/api/photo-upload") {
        if (!acct || !acct.slug) return err(401, "sign in first");
        if (!env.AVATARS) return err(503, "photo uploads are not set up on this deployment yet");
        // ?park= instead of ?id= is a photo of the park itself (Carter, 2026-12-13,
        // from Keltan); it is stored with coaster_id 0 and the park's name.
        const id = +url.searchParams.get("id") || 0;
        const parkName = url.searchParams.get("park") || "";
        if (!id && !parkName) return err(400, "id or park required");
        let subject = parkName;
        if (id) {
          const c = await env.DB.prepare("SELECT id, name FROM coasters WHERE id = ?").bind(id).first();
          if (!c) return err(404, "no such coaster");
          subject = c.name;
        } else {
          const p = await env.DB.prepare("SELECT name FROM parks WHERE name = ?").bind(parkName).first();
          if (!p) return err(404, "no such park");
        }
        const type = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
        const ext = AVATAR_TYPES[type];
        if (!ext) return err(400, "that image has to be a PNG, JPEG or WebP");
        const bytes = await request.arrayBuffer();
        if (!bytes.byteLength) return err(400, "that image is empty");
        if (bytes.byteLength > 6 * 1024 * 1024) return err(413, "that image is too big");
        await env.DB.prepare("CREATE TABLE IF NOT EXISTS photo_uploads (id INTEGER PRIMARY KEY AUTOINCREMENT, coaster_id INTEGER NOT NULL, slug TEXT NOT NULL, key TEXT NOT NULL, width INTEGER, height INTEGER, status TEXT NOT NULL DEFAULT 'pending', at TEXT NOT NULL, reviewed_by TEXT, reviewed_at TEXT, park TEXT, taken TEXT, told TEXT)").run();
        // 200 waiting at once (Carter, 2026-12-20: "20 isn't much"; it was 20).
        const waiting = await env.DB.prepare("SELECT COUNT(*) AS n FROM photo_uploads WHERE slug = ? AND status = 'pending'").bind(acct.slug).first();
        if (waiting && waiting.n >= 200) return err(429, "you have 200 photos waiting for review already");
        const w = Math.max(0, Math.min(20000, +url.searchParams.get("w") || 0)) || null, h = Math.max(0, Math.min(20000, +url.searchParams.get("h") || 0)) || null;
        const key = (id || "park") + "-" + randomToken().slice(0, 20) + "." + ext;
        if (!id) {
          // Code ahead of its migration says so rather than 500ing.
          try { await env.DB.prepare("SELECT park FROM photo_uploads LIMIT 1").first(); }
          catch (e) { if (/no such column/i.test(String(e && e.message || e))) return err(503, "run migrations/431-park-photo-uploads.sql first"); throw e; }
        }
        await env.AVATARS.put("photos/" + key, bytes, { httpMetadata: { contentType: type } });
        if (id) {
          await env.DB.prepare("INSERT INTO photo_uploads (coaster_id, slug, key, width, height, status, at) VALUES (?, ?, ?, ?, ?, 'pending', ?)")
            .bind(id, acct.slug, key, w, h, new Date().toISOString()).run();
        } else {
          await env.DB.prepare("INSERT INTO photo_uploads (coaster_id, slug, key, width, height, status, at, park) VALUES (0, ?, ?, ?, ?, 'pending', ?, ?)")
            .bind(acct.slug, key, w, h, new Date().toISOString(), parkName).run();
        }
        // When it was taken (Carter, 2026-12-20: "put years on peoples' photos ...
        // auto please"): the page reads the photo's own date (EXIF) before it
        // shrinks it and sends ?taken=YYYY-MM-DD. Before migration 499 there is
        // no column; the photo still goes in, undated.
        const takenQ = url.searchParams.get("taken") || "";
        const taken = /^(19[5-9]\d|20\d\d)(-\d\d(-\d\d)?)?$/.test(takenQ) ? takenQ : null;
        if (taken) { try { await env.DB.prepare("UPDATE photo_uploads SET taken = ? WHERE key = ?").bind(taken, key).run(); } catch (e) { /* no column yet */ } }
        // An admin's own photos go straight up (Carter, 2026-12-20: "don't make
        // me approve my own"), featured the way an approval would.
        if (acct.admin) {
          await env.DB.prepare("UPDATE photo_uploads SET status = 'approved', reviewed_by = ?, reviewed_at = ? WHERE key = ?")
            .bind(acct.slug, new Date().toISOString(), key).run();
          let featured = false;
          try { const row = await env.DB.prepare("SELECT * FROM photo_uploads WHERE key = ?").bind(key).first(); featured = await featureUpload(env, row, acct); } catch (e) {}
          return json({ ok: true, approved: true, featured });
        }
        // Everyone else's: a push to the admins (Carter only, ADMIN_PUSH_TO;
        // Carter, 2026-12-20: "give me photo upload notifications"), once per
        // batch: not when the same rider sent another in the last five minutes.
        const ctx = REQ.getStore();
        if (ctx && env.FCM_SERVICE_ACCOUNT) {
          const since = new Date(Date.now() - 5 * 60e3).toISOString();
          const prev = await env.DB.prepare("SELECT COUNT(*) AS n FROM photo_uploads WHERE slug = ? AND at >= ? AND key <> ?").bind(acct.slug, since, key).first();
          if (!prev || !prev.n) ctx.waitUntil(pushAdmins(env, "photo", acct.slug, subject, null).catch(() => {}));
        }
        return json({ ok: true });
      }
      // The review queue (admins): ?status=pending (default), approved or rejected.
      if (request.method === "GET" && path === "/api/photo-uploads") {
        if (!adminOk(request, env, acct)) return err(401, "admins only");
        const st = ["pending", "approved", "rejected"].includes(url.searchParams.get("status")) ? url.searchParams.get("status") : "pending";
        try {
          // A park's own photo (coaster_id 0) has no coaster name: `park` alone.
          // Before 431 there is no p.park column, so ask the old way.
          const q = (cols) => "SELECT p.id, p.coaster_id, p.slug, p.key, p.width, p.height, p.status, p.at, p.reviewed_by, p.reviewed_at, c.name, " + cols + " FROM photo_uploads p LEFT JOIN coasters c ON c.id = p.coaster_id WHERE p.status = ? ORDER BY p.id " + (st === "pending" ? "ASC" : "DESC") + " LIMIT 200";
          let rows;
          try { rows = (await env.DB.prepare(q("COALESCE(c.park, p.park) AS park")).bind(st).all()).results || []; }
          catch (e) { if (!/no such column/i.test(String(e && e.message || e))) throw e; rows = (await env.DB.prepare(q("c.park")).bind(st).all()).results || []; }
          const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM photo_uploads WHERE status = 'pending'").first();
          return json({ photos: rows.map(r => Object.assign(r, { url: "/photos/" + r.key })), pending: (n && n.n) || 0 });
        } catch (e) {
          if (/no such table/i.test(String(e && e.message || e))) return json({ photos: [], pending: 0 });
          throw e;
        }
      }
      // Approve or reject one (admins): {id, action: "approve" | "reject"}. A
      // rejected photo's file is deleted; its row stays, so the queue shows it.
      if (request.method === "POST" && path === "/api/photo-upload-review") {
        if (!adminOk(request, env, acct)) return err(401, "admins only");
        let b; try { b = await request.json(); } catch (e) { return err(400, "bad JSON"); }
        const id = +b.id, act = b.action;
        if (!id || (act !== "approve" && act !== "reject")) return err(400, "id and action (approve or reject) required");
        let row; try { row = await env.DB.prepare("SELECT * FROM photo_uploads WHERE id = ?").bind(id).first(); } catch (e) { row = null; }
        if (!row) return err(404, "no such photo");
        const reviewedAt = new Date().toISOString();
        await env.DB.prepare("UPDATE photo_uploads SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?")
          .bind(act === "approve" ? "approved" : "rejected", (acct && acct.slug) || null, reviewedAt, id).run();
        if (act === "reject" && env.AVATARS) { try { await env.AVATARS.delete("photos/" + row.key); } catch (e) {} }
        let featured = false;
        if (act === "approve") { try { featured = await featureUpload(env, row, acct); } catch (e) { featured = false; } }
        // Once the reviewing goes quiet, tell the riders (tellApproved). 25 seconds:
        // Workers stops work left running 30 seconds after the answer.
        if (env.FCM_SERVICE_ACCOUNT) ctx.waitUntil(new Promise(r => setTimeout(r, env.PHOTO_QUIET_MS != null ? +env.PHOTO_QUIET_MS : 25000))   // env: the test harness
          .then(() => tellApproved(env, reviewedAt)).catch(() => {}));
        return json({ ok: true, featured });
      }
      if (request.method === "GET" && path === "/api/park-riders") {
        const park = url.searchParams.get("park") || "";
        if (!park) return err(400, "need ?park=");
        return json({ riders: await getParkRiders(env, park) });
      }
      // A Google Sheet, as CSV, for /import (2026-10-04): a browser cannot read
      // one (Google sends no CORS headers), the Worker can.
      if (request.method === "GET" && path === "/api/sheet") {
        const r = await readSheet(url.searchParams.get("url") || "");
        return r.bad ? err(r.bad[0], r.bad[1]) : json(r);
      }
      // Who exists. Public: the rider pickers and every /user/<slug>/ page read it.
      if (request.method === "GET" && path === "/api/users") return json({ users: await getUsers(env) });
      // Public read: the feed says what changed, never who is allowed to change it.
      if (request.method === "GET" && path === "/api/activity") {
        const n = Math.min(Math.max(Number(url.searchParams.get("limit")) || 100, 1), 500);
        // ?actor= one rider, or several with commas (/updates' You & friends).
        const actors = (url.searchParams.get("actor") || "").toLowerCase().split(",").filter(Boolean).slice(0, 500);
        return json(await getActivity(env, n, url.searchParams.get("riders") === "1", url.searchParams.get("fold") === "1", actors.length ? actors : null));
      }
      const um = path.match(/^\/api\/user\/([a-z0-9-]+)$/i);
      if (request.method === "GET" && um) {
        const u = await getUser(env, um[1].toLowerCase());
        return u ? json(u) : err(404, "no such user");
      }
      const rm = path.match(/^\/api\/rides\/([a-z0-9-]+)$/i);
      if (request.method === "GET" && rm) {
        const r = await getRides(env, rm[1].toLowerCase());
        return r ? json(r) : err(404, "no such user");
      }
      const km = path.match(/^\/api\/rankings\/([a-z0-9-]+)$/i);
      if (request.method === "GET" && km) {
        const r = await getRankings(env, km[1].toLowerCase());
        return r ? json(r) : err(404, "no such user");
      }
      // Ungated on purpose — see RANKINGS_NEED_TOKEN — *until* the rider has an
      // account. Claiming your rider is what closes your own list: before that
      // it stays as open as it has always been, so the riders who predate
      // accounts do not lose the ability to drag their own order while they wait
      // for an invite. No rider is worse off than yesterday, and every one that
      // claims is better off.
      //
      // A claimed rider's order is theirs ALONE — this is the one write on the
      // site with no admin override, by Carter's call on 2026-09-15 when he
      // found he could reorder someone else's favorites. Everywhere else an
      // admin override earns its keep because the data can need repairing: a
      // mistyped ride, a merged coaster, a park in the wrong place. A ranking
      // cannot be wrong. It is one person's opinion of what they enjoyed, and
      // there is no support request that ends in someone else reordering it.
      // If a list ever genuinely has to be repaired, D1 is still there.
      if (request.method === "PUT" && km) {
        const slug = km[1].toLowerCase();
        const claimed = await haveAccounts(env)
          ? await env.DB.prepare("SELECT id FROM accounts WHERE slug = ?").bind(slug).first()
          : null;
        if (claimed && !(acct && acct.slug === slug)) return err(401, "unauthorized");
        if (RANKINGS_NEED_TOKEN && !tokenOk(request, env)) return err(401, "unauthorized");
        const out = await putRankings(env, km[1].toLowerCase(), await request.json());
        if (out.bad) return err(out.bad[0], out.bad[1]);
        return afterWrite(ctx, env, request, json(out));
      }

      // ---- categories ----------------------------------------------------
      //
      // Two kinds, one endpoint. The site's categories (012) are Carter's and
      // the same for everybody; a rider's own (013) are theirs alone. What a
      // rider may do to the site's is switch it off and pull single rides out
      // of it in their ranking — NOT rename it, NOT change its members. Forking
      // one into a private copy is the thing this deliberately does not allow:
      // two definitions of "Batman: The Ride" means a merge every time the
      // site's changes and no answer to "have you been on more than me".
      //
      // Reading is public, exactly as a ranking is — a category is part of how
      // somebody's list reads, and that list is already open to look at.
      const ctm = path.match(/^\/api\/categories\/([a-z0-9-]+)(?:\/(prefs|\d+))?$/i);
      if (ctm) {
        const slug = ctm[1].toLowerCase();
        const tail = ctm[2] || "";

        if (request.method === "GET" && !tail) {
          const who = await env.DB.prepare("SELECT slug FROM users WHERE slug = ?")
            .bind(slug).first();
          if (!who) return err(404, "no such user");
          return json(await getCategories(env, slug));
        }

        // The same gate a ranking has, for the same reason and by the same
        // 2026-09-15 call: once a rider has claimed their page, what they think
        // of their own rides is theirs, with no admin override. Before they
        // claim it, it is as open as their order already is.
        const claimed = await haveAccounts(env)
          ? await env.DB.prepare("SELECT id FROM accounts WHERE slug = ?").bind(slug).first()
          : null;
        if (claimed && !(acct && acct.slug === slug)) return err(401, "unauthorized");
        if (!await haveRiderCats(env)) return err(503, "run migrations/013-rider-categories.sql first");

        // What is switched off, and what shows numbers. One blob, replaced
        // whole — there is nothing here worth merging field by field.
        if (request.method === "PUT" && tail === "prefs") {
          const b = await request.json();
          const keys = (a) => Array.from(new Set((Array.isArray(a) ? a : [])
            .map((x) => String(x)).filter((x) => /^[crd][0-9]{1,9}$/.test(x)))).slice(0, 500);
          const ids = (a) => Array.from(new Set((Array.isArray(a) ? a : [])
            .map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0))).slice(0, 2000);
          // `kept`: categories the rider said to leave split up (Carter, 2026-12-29: "make an option to
          // x out the gather them suggestions"). Sent alone it changes nothing else, so it can be saved
          // in the middle of an edit; every other save leaves it as it was.
          let was = {};
          const old = await env.DB.prepare("SELECT prefs FROM category_prefs WHERE user_slug = ?").bind(slug).first();
          if (old && old.prefs) { try { was = JSON.parse(old.prefs) || {}; } catch (e) { was = {}; } }
          const only = b && Array.isArray(b.kept) && b.off === undefined && b.nums === undefined && b.pulled === undefined;
          const src = only ? was : b;
          const prefs = { on: !!src && src.on !== false, off: keys(src && src.off),
                          nums: keys(src && src.nums), pulled: ids(src && src.pulled),
                          kept: keys(only ? b.kept : was.kept) };
          await env.DB.prepare(
            "INSERT INTO category_prefs (user_slug,prefs,updated) VALUES (?,?,datetime('now')) " +
            "ON CONFLICT(user_slug) DO UPDATE SET prefs = excluded.prefs, updated = excluded.updated"
          ).bind(slug, JSON.stringify(prefs)).run();
          return json({ ok: true, ...prefs });
        }

        // Shared by create and replace. Everything is checked before anything is
        // written: D1 has no transaction across these statements, so whatever
        // can fail has to fail while nothing has moved.
        const readCat = async (b, selfId) => {
          const name = String(b && b.name || "").trim().replace(/\s+/g, " ");
          if (!name) return { bad: err(400, "a category needs a name") };
          if (name.length > 60) return { bad: err(400, "that name is too long") };
          const note = String(b && b.note || "").trim().slice(0, 60);
          const ids = Array.from(new Set((Array.isArray(b && b.ids) ? b.ids : [])
            .map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0)));
          if (ids.length < 2) return { bad: err(400, "a category needs at least two rides") };
          if (ids.length > 200) return { bad: err(400, "that is too many rides for one category") };
          const marks = ids.map(() => "?").join(",");

          const { results: found } = await env.DB.prepare(
            "SELECT id, name, park FROM coasters WHERE id IN (" + marks + ")").bind(...ids).all();
          if (found.length !== ids.length) return { bad: err(404, "one of those rides does not exist") };
          // Named with its park in the refusals below: a clone family is five
          // rides with the SAME name, so "Batman: The Ride is already in Batman:
          // The Ride" tells nobody which one.
          const rideName = (cid) => {
            const c = found.filter((f) => f.id === cid)[0];
            return c ? c.name + (c.park ? " at " + c.park : "") : "that ride";
          };

          // The rule. A ride that is in one of the site's categories cannot be
          // in one of yours — switch that one off and it is an ordinary row
          // again, which is the supported way to disagree with it.
          if (await haveClones(env)) {
            const { results: site } = await env.DB.prepare(
              "SELECT m.coaster AS coaster, g.name AS name FROM clone_members m " +
              "JOIN clone_groups g ON g.id = m.group_id WHERE m.coaster IN (" + marks + ")"
            ).bind(...ids).all();
            if (site.length) {
              return { bad: err(409, rideName(site[0].coaster) + " is in the Coaster Hub " +
                "category \u201c" + site[0].name + "\u201d. Switch that one off first.") };
            }
          }

          const { results: mine } = await env.DB.prepare(
            "SELECT m.coaster AS coaster, c.name AS name FROM rider_category_members m " +
            "JOIN rider_categories c ON c.id = m.cat_id " +
            "WHERE m.user_slug = ? AND m.coaster IN (" + marks + ")" +
            (selfId ? " AND m.cat_id <> ?" : "")
          ).bind(...(selfId ? [slug, ...ids, selfId] : [slug, ...ids])).all();
          if (mine.length) {
            return { bad: err(409, rideName(mine[0].coaster) + " is already in your " +
              "\u201c" + mine[0].name + "\u201d category") };
          }
          return { name, note, ids };
        };

        if (request.method === "POST" && !tail) {
          const g = await readCat(await request.json(), null);
          if (g.bad) return g.bad;
          const id = (await env.DB.prepare(
            "INSERT INTO rider_categories (user_slug,name,note,created) " +
            "VALUES (?,?,?,datetime('now')) RETURNING id"
          ).bind(slug, g.name, g.note || null).first()).id;
          await env.DB.batch(g.ids.map((cid) => env.DB.prepare(
            "INSERT INTO rider_category_members (user_slug,coaster,cat_id) VALUES (?,?,?)")
            .bind(slug, cid, id)));
          return json({ ok: true, key: "r" + id, id, name: g.name, note: g.note, ids: g.ids });
        }

        if (tail && tail !== "prefs" && (request.method === "PUT" || request.method === "DELETE")) {
          const cid = Number(tail);
          const row = await env.DB.prepare(
            "SELECT id, name FROM rider_categories WHERE id = ? AND user_slug = ?")
            .bind(cid, slug).first();
          // Scoped to the slug, so somebody else's category id is a 404 rather
          // than a 403 — there is nothing to learn from the difference.
          if (!row) return err(404, "no such category");

          if (request.method === "DELETE") {
            // Members first: no foreign keys here, so a category deleted on its
            // own would leave rows pointing at nothing and those rides stuck in
            // a category that does not exist.
            await env.DB.prepare("DELETE FROM rider_category_members WHERE cat_id = ? AND user_slug = ?")
              .bind(cid, slug).run();
            await env.DB.prepare("DELETE FROM rider_categories WHERE id = ? AND user_slug = ?")
              .bind(cid, slug).run();
            return json({ ok: true });
          }

          const g = await readCat(await request.json(), cid);
          if (g.bad) return g.bad;
          await env.DB.prepare("UPDATE rider_categories SET name = ?, note = ? WHERE id = ? AND user_slug = ?")
            .bind(g.name, g.note || null, cid, slug).run();
          await env.DB.prepare("DELETE FROM rider_category_members WHERE cat_id = ? AND user_slug = ?")
            .bind(cid, slug).run();
          await env.DB.batch(g.ids.map((c2) => env.DB.prepare(
            "INSERT INTO rider_category_members (user_slug,coaster,cat_id) VALUES (?,?,?)")
            .bind(slug, c2, cid)));
          return json({ ok: true, key: "r" + cid, id: cid, name: g.name, note: g.note, ids: g.ids });
        }
      }

      // ---- push tokens (085) ----
      // The app sends its phone's FCM token after you allow notifications, and
      // again whenever it changes; signing out of the app removes it. A token
      // moves to whoever registers it last, so a shared phone follows its
      // current rider.
      if (path === "/api/push/token" && (request.method === "POST" || request.method === "DELETE")) {
        const b = await request.json().catch(() => ({}));
        const token = String(b && b.token || "");
        if (!token || token.length > 4096) return err(400, "need a token");
        try {
          if (request.method === "DELETE") {
            await env.DB.prepare("DELETE FROM push_tokens WHERE token = ?").bind(token).run();
            return json({ ok: true });
          }
          if (!(acct && acct.slug)) return err(401, "sign in first");
          const platform = /^(ios|android)$/.test(b.platform) ? b.platform : null;
          const now = new Date().toISOString();
          await env.DB.prepare(
            "INSERT INTO push_tokens (token,slug,platform,created,seen) VALUES (?,?,?,?,?) " +
            "ON CONFLICT(token) DO UPDATE SET slug = excluded.slug, platform = excluded.platform, seen = excluded.seen")
            .bind(token, acct.slug, platform, now, now).run();
          return json({ ok: true });
        } catch (e) {
          if (/no such table/i.test(String(e && e.message || e))) return err(503, "run migrations/085-push-tokens.sql first");
          throw e;
        }
      }

      // Is notification sending working? Admins only (2026-10-31, after a
      // follow sent nothing): sends a test to your own phones and shows what
      // each step answered — the secret, Google's sign-in, and FCM per phone.
      // Open https://coasterhub.org/api/push/test signed in as an admin.
      // A pick where the open sources disagree (/open-compare). Admins only;
      // writes open_choices, never `coasters`. Body {id, field, source|null}.
      if (request.method === "POST" && path === "/api/open-choice") {
        if (!adminOk(request, env, acct)) return err(401, "admins only");
        let b; try { b = await request.json(); } catch (e) { return err(400, "bad JSON"); }
        const id = +b.id;
        if (!id) return err(400, "id required");
        return setOpenChoice(env, acct, id, String(b.field || ""), b.source ? String(b.source) : null, b.value);
      }
      // The switch to the open dataset (/cutover's Switch panel). Admins only.
      // {dry: true} previews; {dry: false, confirm: "SWITCH"} does it, once.
      if (request.method === "POST" && path === "/api/cutover/switch") {
        if (!adminOk(request, env, acct)) return err(401, "admins only");
        let b; try { b = await request.json(); } catch (e) { return err(400, "bad JSON"); }
        if (!b.dry && b.confirm !== "SWITCH") return err(400, "confirm required");
        return runCutover(env, acct, !!b.dry);
      }
      if (request.method === "POST" && path === "/api/cutover/apply") {
        if (!adminOk(request, env, acct)) return err(401, "admins only");
        let b; try { b = await request.json(); } catch (e) { return err(400, "bad JSON"); }
        // Review decisions write many /changes rows at once (a bulk add is
        // dozens of coasters). They are an admin's own, so pushAdmins would only
        // look up the admins to skip them: one extra query per row that the
        // database was short of on launch night (Carter, 2026-12-01: adding
        // through the review was what slowed the site). Quiet for this request.
        const qs = REQ.getStore(); if (qs) qs.quietPush = true;
        return applyPostLaunch(env, acct, b, ctx, request);
      }
      // A decision on /open-review. Admins only; open dataset only.
      if (request.method === "POST" && path === "/api/open-review") {
        if (!adminOk(request, env, acct)) return err(401, "admins only");
        let b; try { b = await request.json(); } catch (e) { return err(400, "bad JSON"); }
        return setOpenReview(env, acct, b);
      }
      // /admin's "Send a test to my phone" (2026-12-22): the ordinary send, to your
      // own phones only, now or in a few seconds so there is time to leave the app.
      if (request.method === "POST" && path === "/api/push/test") {
        if (!(acct && acct.admin && acct.slug)) return err(401, "admins only");
        if (!env.FCM_SERVICE_ACCOUNT) return err(503, "Sending isn't set up (FCM_SERVICE_ACCOUNT).");
        const b = await request.json().catch(() => ({}));
        const wait = Math.min(15, Math.max(0, Number(b && b.wait) || 0));
        let phones = [];
        try { phones = (await env.DB.prepare("SELECT platform FROM push_tokens WHERE slug = ?").bind(acct.slug).all()).results.map(r => r.platform); } catch (e) {}
        if (!phones.length) return err(404, "No phone is set up for your account. Allow notifications in the app first.");
        const send = async () => {
          if (wait) await new Promise(r => setTimeout(r, wait * 1000));
          return sendPush(env, [acct.slug], { title: "Test notification", body: "Tap to open your page.", url: "/user/" + acct.slug });
        };
        if (wait && ctx && ctx.waitUntil) { ctx.waitUntil(send().catch(() => {})); return json({ ok: true, phones, wait }); }
        return json({ ok: true, phones, sent: (await send()).sent });
      }
      if (request.method === "GET" && path === "/api/push/test") {
        if (!(acct && acct.admin)) return err(401, "admins only");
        const out = { secret: !!env.FCM_SERVICE_ACCOUNT };
        if (!out.secret) return json({ ...out, fix: "Set the Worker secret FCM_SERVICE_ACCOUNT (the Firebase service-account JSON)." });
        const raw = String(env.FCM_SERVICE_ACCOUNT), sa = readServiceAccount(raw);
        // What arrived, without the secret: how long, and how it starts and ends.
        out.received = { length: raw.length, starts: JSON.stringify(raw.trim().slice(0, 12)), ends: JSON.stringify(raw.trim().slice(-6)),
                         hasPrivateKey: /"private_key"/.test(raw), hasEmail: /"client_email"/.test(raw) };
        if (!sa) return json({ ...out, fix: "FCM_SERVICE_ACCOUNT is not valid JSON: paste the whole file, from { to }." });
        if (!sa.private_key || !sa.client_email) return json({ ...out, fix: "That JSON is not a service-account key (no private_key or client_email)." });
        out.project = sa.project_id; out.email = sa.client_email;
        FCM_AUTH = null;
        let auth = null;
        try { auth = await fcmAuth(env); } catch (e) { out.authError = String(e && e.message || e); }
        out.signedIn = !!auth;
        if (!auth) return json({ ...out, fix: out.authError ? "The service-account key could not be used." : "Google refused the service account's sign-in." });
        let rows = [];
        try { rows = (await env.DB.prepare("SELECT token, platform FROM push_tokens WHERE slug = ?").bind(acct.slug).all()).results; } catch (e) {}
        out.phones = [];
        for (const r of rows) {
          const res = await fetch("https://fcm.googleapis.com/v1/projects/" + auth.project + "/messages:send", {
            method: "POST", headers: { authorization: "Bearer " + auth.token, "content-type": "application/json" },
            body: JSON.stringify({ message: { token: r.token, notification: { title: "Test from Coaster Hub", body: "Notifications work." },
              data: { url: "/" }, apns: { payload: { aps: { sound: "default" } } } } }),
          });
          let body = null; try { body = await res.json(); } catch (e) {}
          out.phones.push({ platform: r.platform, status: res.status, answer: body });
        }
        if (!rows.length) out.fix = "No phone registered for your account: allow notifications in the app.";
        return json(out);
      }

      // ---- what an import could not match (618) ----
      // Carter, 2026-12-25: an admin list of coasters riders couldn't match. The
      // page sends the lines left with no ride, and the ones a rider had to pick by
      // hand (with what they picked), which is how the matcher's misses show up.
      // One row per rider and line, so reading the same list again adds nothing.
      if (request.method === "POST" && path === "/api/import-misses") {
        if (!(acct && acct.slug)) return err(401, "sign in first");
        const b = await request.json().catch(() => ({}));
        const clean = (v) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, 120);
        const seen = new Set(), at = new Date().toISOString(), out = [];
        for (const l of Array.isArray(b && b.lines) ? b.lines.slice(0, 900) : []) {
          const name = clean(l && l.n), park = clean(l && l.p), k = name.toLowerCase() + "|" + clean(l && l.t || park).toLowerCase();
          if (name.length < 2 || seen.has(k)) continue;
          seen.add(k);
          const c = Number.isInteger(l.c) && l.c > 0 ? l.c : null;
          out.push(env.DB.prepare("INSERT INTO import_misses (user_slug, k, name, park, coaster_id, at) VALUES (?,?,?,?,?,?) " +
            "ON CONFLICT(user_slug, k) DO UPDATE SET coaster_id = excluded.coaster_id, park = excluded.park, at = excluded.at").bind(acct.slug, k, name, park, c, at));
        }
        // Lines the rider took off with Remove: nothing left for an admin to look at.
        const gone = [];
        for (const l of Array.isArray(b && b.gone) ? b.gone.slice(0, 900) : []) {
          const k = clean(l && l.n).toLowerCase() + "|" + clean(l && l.t || l && l.p).toLowerCase();
          if (!seen.has(k)) gone.push(env.DB.prepare("DELETE FROM import_misses WHERE user_slug = ? AND k = ? AND done IS NULL").bind(acct.slug, k));
        }
        try {
          if (gone.length) await env.DB.batch(gone);
          if (out.length) {
            const had = await env.DB.prepare("SELECT COUNT(*) n FROM import_misses WHERE user_slug = ?").bind(acct.slug).first();
            if (had && had.n > 3000) return json({ ok: true, kept: 0 });
            await env.DB.batch(out);
          }
        } catch (e) { return err(503, "run migrations/618-import-misses.sql first"); }
        return json({ ok: true, kept: out.length });
      }

      // ---- the lists riders import, kept until they are on the count (650) ----
      // Carter, 2026-12-26: "save an import as soon as it is uploaded so if something
      // fails we still have the data". Private: the rider and the admins.
      if (path === "/api/import-list") {
        const b = request.method === "GET" ? { user: url.searchParams.get("user") } : await request.json().catch(() => ({}));
        const slug = String(b && b.user || "").toLowerCase();
        if (!slug || !mayWriteRider(request, env, slug, acct)) return err(401, "sign in first");
        try {
          if (request.method === "GET") {
            // Only the newest list: one read since, or already added, settles it.
            const l = await env.DB.prepare("SELECT id, at, text, picks, lines, state FROM import_lists WHERE user_slug = ? ORDER BY at DESC, id DESC LIMIT 1").bind(slug).first();
            if (!l || l.state === "done") return json({ ok: true, list: null });
            let picks = {}; try { picks = JSON.parse(l.picks) || {}; } catch (e) {}
            return json({ ok: true, list: { ...l, picks } });
          }
          if (request.method === "DELETE") {
            await env.DB.prepare("DELETE FROM import_lists WHERE id = ? AND user_slug = ?").bind(Number(b.id) || 0, slug).run();
            return json({ ok: true });
          }
          if (request.method === "POST") {
            // D1 holds 2 MB a row; a list of every coaster there is comes to under 300 KB.
            const text = String(b.text == null ? "" : b.text).slice(0, 400000);
            if (!text.trim()) return err(400, "no list");
            const count = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 ? n : null; };
            let picks = JSON.stringify(b.picks && typeof b.picks === "object" ? b.picks : {}); if (picks.length > 200000) picks = "{}";
            const state = ["read", "saving", "failed", "done"].includes(b.state) ? b.state : "read", now = new Date().toISOString();
            const vals = [now, text, picks, count(b.lines), count(b.chosen), state, state === "failed" ? String(b.error || "").slice(0, 300) : null, count(b.added)];
            const old = Number(b.id) ? await env.DB.prepare(
              "UPDATE import_lists SET at = ?, text = ?, picks = ?, lines = ?, chosen = ?, state = ?, error = ?, added = ? WHERE id = ? AND user_slug = ? RETURNING id")
              .bind(...vals, Number(b.id), slug).first() : null;
            if (old) return json({ ok: true, id: old.id });
            const ago = (d) => new Date(Date.now() - d * 864e5).toISOString();
            await env.DB.prepare("DELETE FROM import_lists WHERE at < ? OR (state = 'done' AND at < ?)").bind(ago(90), ago(30)).run();
            // At most 20 a rider, oldest out first.
            await env.DB.prepare("DELETE FROM import_lists WHERE user_slug = ? AND id NOT IN (SELECT id FROM import_lists WHERE user_slug = ? ORDER BY id DESC LIMIT 19)").bind(slug, slug).run();
            const made = await env.DB.prepare(
              "INSERT INTO import_lists (at, text, picks, lines, chosen, state, error, added, user_slug) VALUES (?,?,?,?,?,?,?,?,?) RETURNING id").bind(...vals, slug).first();
            return json({ ok: true, id: made.id });
          }
        } catch (e) {
          if (/no such table/i.test(String(e && e.message || e))) return err(503, "run migrations/650-import-lists.sql first");
          throw e;
        }
      }

      // ---- which location was it (718) ----
      if (path === "/api/place-asks" && (request.method === "GET" || request.method === "POST")) {
        if (!(acct && acct.slug)) return err(401, "sign in first");
        const open = await placeAsks(env, acct.slug);
        if (request.method === "GET") {
          const mine = new Set((open.length ? (await env.DB.prepare("SELECT DISTINCT coaster_id c FROM rides WHERE user_slug = ?").bind(acct.slug).all()).results : []).map((r) => r.c));
          const asks = [];
          for (const c of open) {
            const options = (await placeOptions(env, c)).map((o) => ({ ...o, had: mine.has(o.id) || undefined }));
            if (options.length) asks.push({ ...c, options });
          }
          return json({ asks });
        }
        const b = await request.json().catch(() => ({}));
        const c = open.find((x) => x.id === Number(b && b.id));
        if (!c) return err(409, "that one has already been answered");
        const to = Number(b.to);
        if (b.to === 0) {   // not sure: never asked again, and the admins see it is theirs to settle
          await env.DB.prepare("UPDATE place_asks SET answer = 0, answered_at = ? WHERE user_slug = ? AND coaster_id = ?").bind(new Date().toISOString(), acct.slug, c.id).run();
          return json({ ok: true });
        }
        if (!(await placeOptions(env, c)).some((o) => o.id === to)) return err(400, "pick one of the locations");
        await placeAnswer(env, acct.slug, c, to);
        return afterWrite(ctx, env, request, json({ ok: true, moved: to }));
      }

      // ---- suggest a fix (494) ----
      // Whether the form can be offered at all: the link stays hidden until
      // the migration has run, rather than showing a form that can only fail.
      if (request.method === "GET" && path === "/api/fix") return json({ ready: await haveFixes(env) });
      if (request.method === "POST" && path === "/api/fix") {
        if (!(acct && acct.slug)) return err(401, "sign in to suggest a fix");
        if (!await haveFixes(env)) return err(503, "run migrations/494-fix-suggestions.sql first");
        const b = await request.json().catch(() => ({}));
        // One or several, stored "name,dates" (Carter, 2026-12-26: "let them select multiple").
        const kinds = [...new Set([].concat(b && (b.kinds || b.kind) || []).map(String))];
        if (!kinds.length || !kinds.every(k => Object.hasOwn(FIX_KINDS, k))) return err(400, "pick what is wrong");
        const kind = kinds.join(",");
        const note =String(b && b.note || "").trim().slice(0, 1000);
        if (note.length < 3) return err(400, "say what it should be");
        let source = String(b && b.source || "").trim().slice(0, 500) || null;
        if (source && !/^https?:\/\/\S+$/i.test(source)) return err(400, "the source should be a link (https://...)");
        let cid = null, park = null, label = null;
        if (b && b.coaster_id != null) {
          const c = await env.DB.prepare("SELECT id, name, park FROM coasters WHERE id = ?").bind(+b.coaster_id).first();
          if (!c) return err(404, "no such coaster");
          cid = c.id; park = c.park; label = c.name + " (" + c.park + ")";
        } else {
          const p = await env.DB.prepare("SELECT name FROM parks WHERE name = ?").bind(String(b && b.park || "")).first();
          if (!p) return err(404, "no such park");
          park = p.name; label = p.name;
        }
        const recent = await env.DB.prepare("SELECT COUNT(*) n FROM fix_suggestions WHERE reporter = ? AND at > ?")
          .bind(acct.slug, new Date(Date.now() - 86400e3).toISOString()).first();
        if (recent && recent.n >= 20) return err(429, "that's a lot of fixes for one day, thank you! Try again tomorrow");
        await env.DB.prepare("INSERT INTO fix_suggestions (at, reporter, coaster_id, park, kind, note, source) VALUES (?,?,?,?,?,?,?)")
          .bind(new Date().toISOString(), acct.slug, cid, park, kind, note, source).run();
        ctx.waitUntil(pushAdmins(env, "fix", acct.slug, label, null, null, { note }).catch(() => {}));
        return json({ ok: true });
      }
      if (request.method === "GET" && path === "/api/fixes") {
        if (!adminOk(request, env, acct)) return err(401, "admins only");
        if (!await haveFixes(env)) return json({ fixes: [], missing: "494-fix-suggestions.sql" });
        const { results } = await env.DB.prepare(
          "SELECT f.id, f.at, f.reporter, f.coaster_id, f.park, f.kind, f.note, f.source, c.name AS coaster, u.name AS byName"
          + " FROM fix_suggestions f LEFT JOIN coasters c ON c.id = f.coaster_id LEFT JOIN users u ON u.slug = f.reporter"
          + " WHERE f.status = 'open' ORDER BY f.at DESC LIMIT 500").all();
        return json({ fixes: results.map(r => ({ ...r, kindLabel: String(r.kind).split(",").map(k => FIX_KINDS[k] || k).join(", ") })) });
      }
      const fxm = path.match(/^\/api\/fixes\/(\d+)$/);
      if (request.method === "POST" && fxm) {
        if (!adminOk(request, env, acct)) return err(401, "admins only");
        if (!await haveFixes(env)) return err(503, "run migrations/494-fix-suggestions.sql first");
        const b = await request.json().catch(() => ({}));
        const decision = String(b && b.decision || "");
        if (decision !== "done" && decision !== "dismissed") return err(400, "done or dismissed");
        const f = await env.DB.prepare("SELECT f.*, c.name AS coaster FROM fix_suggestions f LEFT JOIN coasters c ON c.id = f.coaster_id WHERE f.id = ?").bind(+fxm[1]).first();
        if (!f) return err(404, "no such fix");
        await env.DB.prepare("UPDATE fix_suggestions SET status = ?, decided_at = ?, decided_by = ? WHERE id = ?")
          .bind(decision, new Date().toISOString(), (acct && acct.slug) || "admin", f.id).run();
        if (decision === "done" && f.status === "open") {
          const what = f.coaster || f.park;
          const url = f.coaster ? "/park/" + pageSlug(f.park) + "/" + pageSlug(f.coaster) : "/park/" + pageSlug(f.park);
          ctx.waitUntil(sendPush(env, [f.reporter], { title: "Your fix went in", body: "Thanks! " + what + " is updated.", url }).catch(() => {}));
        }
        return json({ ok: true });
      }

      // ---- report and block (084; both app stores require them) ----
      // Signed in only: a report from nobody is a spam channel, and a block
      // belongs to a rider.
      const rpm = path.match(/^\/api\/report\/([A-Za-z0-9_-]+)$/);
      if (request.method === "POST" && rpm) {
        if (!(acct && acct.slug)) return err(401, "sign in to report a rider");
        if (!await haveBlocks(env)) return err(503, "run migrations/084-reports-blocks.sql first");
        const slug = rpm[1].toLowerCase();
        if (slug === acct.slug) return err(400, "you cannot report yourself");
        const them = await env.DB.prepare("SELECT name FROM users WHERE slug = ?").bind(slug).first();
        if (!them) return err(404, "no such rider");
        const b = await request.json().catch(() => ({}));
        const reason = String(b && b.reason || "");
        if (!REPORT_REASONS[reason]) return err(400, "pick a reason");
        const note = String(b && b.note || "").trim().slice(0, 1000) || null;
        await env.DB.prepare("INSERT INTO reports (at,reporter,target,reason,note) VALUES (?,?,?,?,?)")
          .bind(new Date().toISOString(), acct.slug, slug, reason, note).run();
        // Emailed to every admin, after the answer: a report must never fail
        // because mail did. Without RESEND_API_KEY it sits in the table.
        ctx.waitUntil(pushAdmins(env, "report", acct.slug, them.name + " — " + REPORT_REASONS[reason], null, null, { note }).catch(() => {}));
        if (mailConfigured(env)) ctx.waitUntil((async () => {
          try {
            const { results } = await env.DB.prepare("SELECT email FROM accounts WHERE is_admin = 1").all();
            const text = acct.name + " (@" + acct.slug + ") reported " + them.name + " (@" + slug + ").\n\n"
              + "Reason: " + REPORT_REASONS[reason] + (note ? "\n\nThey wrote: " + note : "");
            for (const r of results) {
              if (r.email) await sendMail(env, { to: r.email, subject: "Report: " + them.name, text,
                action: { href: "https://coasterhub.org/user/" + slug, label: "Open their profile" } });
            }
          } catch (e) {}
        })());
        return json({ ok: true });
      }

      const blm = path.match(/^\/api\/block\/([A-Za-z0-9_-]+)$/);
      if (blm && (request.method === "POST" || request.method === "DELETE")) {
        if (!(acct && acct.slug)) return err(401, "sign in to block a rider");
        if (!await haveBlocks(env)) return err(503, "run migrations/084-reports-blocks.sql first");
        const slug = blm[1].toLowerCase();
        if (slug === acct.slug) return err(400, "you cannot block yourself");
        const them = await env.DB.prepare("SELECT name FROM users WHERE slug = ?").bind(slug).first();
        if (!them) return err(404, "no such rider");
        if (request.method === "POST") {
          await env.DB.prepare("INSERT INTO blocks (blocker,blocked,at) VALUES (?,?,?) ON CONFLICT DO NOTHING")
            .bind(acct.slug, slug, new Date().toISOString()).run();
          if (await haveFollows(env)) {
            await env.DB.prepare(
              "DELETE FROM follows WHERE (follower = ? AND followee = ?) OR (follower = ? AND followee = ?)")
              .bind(acct.slug, slug, slug, acct.slug).run();
          }
        } else {
          await env.DB.prepare("DELETE FROM blocks WHERE blocker = ? AND blocked = ?").bind(acct.slug, slug).run();
        }
        return json({ ok: true, blocked: await blockedBy(env, acct.slug) });
      }

      // ---- following ----
      // Public to read: the counts sit under every bio, including for people
      // who are not signed in.
      const fm = path.match(/^\/api\/follows\/([A-Za-z0-9_-]+)$/);
      if (request.method === "GET" && fm) {
        if (!await haveFollows(env)) return err(503, "run migrations/010-follows.sql first");
        const slug = fm[1].toLowerCase();
        const outP = getFollows(env, slug);
        outP.catch(() => {});
        // Whether the reader can act, answered here rather than left for the
        // button to work out: you cannot follow yourself, and you cannot follow
        // a rider whose page nobody has claimed — there is no one on the other
        // end of it yet. Both relax on their own as people claim their pages.
        const claimed = await haveAccounts(env)
          ? !!await env.DB.prepare("SELECT id FROM accounts WHERE slug = ?").bind(slug).first()
          : false;
        const out = await outP;
        const me = acct && acct.slug || null;
        return json({ slug, followers: out.followers, following: out.following, claimed,
                      me, you: me ? out.followers.some(f => f.slug === me) : false });
      }

      // Follow and unfollow. Needs an account with a rider of its own: this is
      // one rider following another, and the shared admin password is nobody.
      // Sits above the write gate because that gate is admin-shaped and this is
      // the most ordinary thing a signed-in person can do.
      // Who follows whom, the whole site in one answer, for /users to show
      // follow buttons, who follows you and mutual friends on every row
      // (Carter, 2026-12-13). Each profile's lists are public already; this
      // is the same facts at once, for a signed-in reader. [follower, followee].
      if (request.method === "GET" && path === "/api/follow-graph") {
        if (!await haveFollows(env)) return json({ edges: [] });
        if (!(acct && acct.slug)) return err(401, "sign in first");
        const rs = (await env.DB.prepare("SELECT follower, followee FROM follows").all()).results || [];
        return json({ edges: rs.map(r => [r.follower, r.followee]) });
      }
      const fw = path.match(/^\/api\/follow\/([A-Za-z0-9_-]+)$/);
      if (fw && (request.method === "POST" || request.method === "DELETE")) {
        if (!await haveFollows(env)) return err(503, "run migrations/010-follows.sql first");
        if (!(acct && acct.slug)) return err(401, "sign in to follow someone");
        const slug = fw[1].toLowerCase();
        if (slug === acct.slug) return err(400, "you cannot follow yourself");
        const them = await env.DB.prepare("SELECT name FROM users WHERE slug = ?").bind(slug).first();
        if (!them) return err(404, "no such rider");
        if (request.method === "POST") {
          const claimed = await env.DB.prepare("SELECT id FROM accounts WHERE slug = ?")
            .bind(slug).first();
          if (!claimed) return err(409, "nobody has claimed that page yet");
          if (await eitherBlocked(env, acct.slug, slug)) return err(403, "you can't follow this rider");
          // DO NOTHING, so following twice — two tabs, a double tap — is the
          // same as following once rather than a constraint error.
          const fresh = await env.DB.prepare(
            "INSERT INTO follows (follower,followee,at) VALUES (?,?,?) ON CONFLICT DO NOTHING")
            .bind(acct.slug, slug, new Date().toISOString()).run();
          if (fresh && fresh.meta && fresh.meta.changes) {
            ctx.waitUntil(sendPush(env, [slug], { title: (acct.name || acct.slug) + " followed you!",
              body: "See their count and follow them back.", url: "/user/" + acct.slug }).catch(() => {}));
            // Every follow, to the admins too (Carter, 2026-12-01: "Do I get
            // notifications if anyone follows anyone else ... Just me"). An
            // admin being followed already has the "followed you" one above.
            ctx.waitUntil(pushAdmins(env, "followed", acct.slug, them.name || slug, null, slug).catch(() => {}));
          }
        } else {
          await env.DB.prepare("DELETE FROM follows WHERE follower = ? AND followee = ?")
            .bind(acct.slug, slug).run();
        }
        // The fresh lists come back with the answer: the page has to redraw the
        // counts and both lists anyway, and a second fetch to do it would show
        // the button flip before the number under it moved.
        const out = await getFollows(env, slug);
        // No afterWrite(): the static JSON snapshots are counts and rankings,
        // and a follow changes neither, so there is nothing to re-sync.
        return json({ ok: true, you: request.method === "POST", slug,
                      followers: out.followers, following: out.following });
      }

      // Bootstrap seed: allowed WITHOUT a token while the DB is still empty, so
      // the site can be populated once right after the D1 binding goes live.
      // After that it requires the admin token like every other write.
      if (request.method === "POST" && path === "/api/admin/seed") {
        const cnt = await env.DB.prepare("SELECT COUNT(*) AS c FROM coasters").first();
        const empty = !cnt || cnt.c === 0;
        if (!empty && !adminOk(request, env, acct)) return err(401, "unauthorized");
        return json({ ok: true, ...(await seed(env, url.origin)) });
      }

      // Geocode parks that have no lat/lon yet (so they plot on the map). Open
      // while parks are still missing coordinates (bootstrap fill); once every
      // referenced park is placed, it requires the admin token.
      if (path === "/api/admin/geocode" && (request.method === "POST" || request.method === "GET")) {
        const miss = await env.DB.prepare(MISSING_PARKS_COUNT).first();
        if ((miss.n || 0) === 0 && !adminOk(request, env, acct)) return err(401, "unauthorized");
        return afterWrite(ctx, env, request, json(await geocodeMissing(env, 10)));
      }

      // ---- accounts ----
      // A clear answer beats a 500 from a missing table in the window between
      // this Worker deploying and the migration being run.
      if (path.startsWith("/api/auth/") && !await haveAccounts(env)) {
        return path === "/api/auth/me"
          ? json({ account: null })        // "nobody is signed in" is true, and every page copes
          : err(503, "accounts are not set up on this deployment yet");
      }

      // Public by necessity: these are how you get a session in the first place,
      // so they sit above the write gate. Each one is individually rate-limited
      // by nothing at all — worth revisiting if the site is ever found by
      // anyone but friends, but D1 writes are the natural brake for now.

      // Who am I? The header and /log ask on every page load, so a signed-out
      // answer is a 200 with a null account, not a 401 — a 401 here would make
      // "not signed in" look like an error in the console on every page.
      if (request.method === "GET" && path === "/api/auth/me") {
        const asks = acct && acct.slug ? (await placeAsks(env, acct.slug)).length : 0;   // app.js askPlaces
        const linked = (await linkedAccounts(request, env, acct)).map((x) => ({ slug: x.slug, name: x.name, avatar: x.avatar || null }));
        return json({ account: acct && { ...(asks ? { asks } : {}), ...(linked.length ? { linked } : {}), email: acct.email, slug: acct.slug, name: acct.name,
                                         admin: acct.admin, bio: acct.bio, avatar: acct.avatar,
                                         // null before 084: the page then hides Report/Block.
                                         blocked: await haveBlocks(env) ? await blockedBy(env, acct.slug) : null } });
      }

      // Sign up. Open to anyone: creating an account also creates the rider it
      // owns, so a new person lands on an empty count of their own rather than
      // anywhere near an existing one.
      // What the sign-up forms need to know before they draw: the Turnstile
      // site key, or null while the human check is off.
      if (request.method === "GET" && path === "/api/auth/config") {
        return json({ turnstile: turnstileOn(env) ? env.TURNSTILE_SITEKEY : null });
      }

      if (request.method === "POST" && path === "/api/auth/signup") {
        const b = await request.json();
        const email = String(b && b.email || "").trim().toLowerCase();
        if (!emailOk(email)) return err(400, "that does not look like an email address");
        const problem = passwordProblem(b && b.password);
        if (problem) return err(400, problem);
        const taken = await env.DB.prepare("SELECT id FROM accounts WHERE lower(email) = ?").bind(email).first();
        // Deliberately explicit rather than a vague "could not sign up": the
        // rider list is public anyway, so which emails are registered is not the
        // secret here, and a silent failure is a support conversation.
        if (taken) return err(409, "there is already an account for that email — sign in instead");

        // Spam: a human check (Cloudflare Turnstile, once its keys are set) and
        // at most SIGNUPS_PER_HOUR new accounts an hour from one address
        // (migrations/120-signup-limit.sql). Both before anything is written.
        const human = await turnstileProblem(env, request, b && b.turnstile);
        if (human) return err(403, human);
        const ipKey = await signupKey(request);
        if (await signupsLately(env, ipKey) >= SIGNUPS_PER_HOUR) {
          return err(429, "too many new accounts from here lately — try again in an hour");
        }

        // Hash FIRST. addUser() writes a rider row and an activity entry, and D1
        // has no transaction spanning these statements, so anything that can
        // fail has to fail before the first write — otherwise a signup that
        // breaks halfway leaves a rider nobody owns on the public site. That is
        // not hypothetical: it is what the 210000-iteration bug did.
        let pwHash;
        try { pwHash = await hashPassword(b.password); }
        catch (e) { return err(500, "could not secure that password: " + (e && e.message || e)); }

        const made = await addUser(env, { name: b && b.name, slug: b && b.slug });
        if (made.bad) return err(made.bad[0], made.bad[1]);
        await env.DB.prepare("UPDATE users SET email = ? WHERE slug = ?").bind(email, made.slug).run();
        const acctId = (await env.DB.prepare(
          "INSERT INTO accounts (email,pw,slug,is_admin,created) VALUES (?,?,?,0,datetime('now')) RETURNING id"
        ).bind(email, pwHash, made.slug).first()).id;
        await noteSignup(env, ipKey);
        const raw = await startSession(env, acctId);
        return afterWrite(ctx, env, request, json({ ok: true, slug: made.slug, name: made.name },
          200, { "set-cookie": setCookie(raw) }));
      }

      // Sign in.
      if (request.method === "POST" && path === "/api/auth/login") {
        const b = await request.json();
        // One box takes an email or a username (Carter, 2026-11-03: riders who
        // signed up with a username could not get in from the app). It cannot
        // be ambiguous: an email always has an @ and a username never can
        // (slugProblem refuses anything email-shaped), so the @ decides which
        // column to look in. A leading "@" on a username is the handle as
        // the site prints it, so it is dropped.
        const who = String(b && (b.login != null ? b.login : b.email) || "").trim().toLowerCase();
        const byEmail = who.indexOf("@") > 0;
        const row = await env.DB.prepare(byEmail
          ? "SELECT id, pw, slug, seen FROM accounts WHERE lower(email) = ?"
          : "SELECT id, pw, slug, seen FROM accounts WHERE lower(slug) = ?").bind(byEmail ? who : who.replace(/^@/, "")).first();
        // Verify against a dummy hash when the email is unknown, so "no such
        // account" and "wrong password" take the same time and the response is
        // the same either way.
        const ok = row ? await verifyPassword(String(b && b.password || ""), row.pw)
                       : await verifyPassword("x", DUMMY_HASH);
        if (!row || !ok) return err(401, "wrong email, username or password");
        await env.DB.prepare("UPDATE accounts SET seen = datetime('now') WHERE id = ?").bind(row.id).run();
        notifyOn(env, row.slug, "signed_in");
        const raw = await startSession(env, row.id);
        return json({ ok: true, slug: row.slug }, 200, { "set-cookie": setCookie(raw) });
      }

      // Switch to a linked account without its password. The old session is spent and the new
      // one remembers where the sign-in began.
      if (request.method === "POST" && path === "/api/auth/switch") {
        if (!acct) return err(401, "sign in first");
        const b = await request.json().catch(() => ({}));
        const want = String(b && b.slug || "").toLowerCase();
        const to = (await linkedAccounts(request, env, acct)).find((x) => x.slug === want);
        if (!to) return err(403, "that account is not linked to yours");
        const old = await sha256hex(cookieToken(request));
        const was = await env.DB.prepare("SELECT via FROM sessions WHERE token = ?").bind(old).first();
        const raw = await startSession(env, to.id);
        await env.DB.prepare("UPDATE sessions SET via = ? WHERE token = ?").bind((was && was.via) || acct.id, await sha256hex(raw)).run();
        await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(old).run();
        return json({ ok: true, slug: to.slug, name: to.name }, 200, { "set-cookie": setCookie(raw) });
      }

      // Sign out. Drops the row as well as the cookie, so a copied cookie from
      // another device stops working too.
      if (request.method === "POST" && path === "/api/auth/logout") {
        const raw = cookieToken(request);
        if (raw) await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(await sha256hex(raw)).run();
        return json({ ok: true }, 200, { "set-cookie": clearCookie() });
      }

      // Claim an existing rider with a one-time invite. This is how the riders
      // who predate accounts (and their rides) get a login without anything
      // moving in the database — the account attaches to the slug that is
      // already there.
      if (request.method === "GET" && path === "/api/auth/invite") {
        const inv = await env.DB.prepare(
          "SELECT i.slug AS slug, i.used AS used, u.name AS name FROM invites i " +
          "LEFT JOIN users u ON u.slug = i.slug WHERE i.code = ?"
        ).bind(String(url.searchParams.get("code") || "")).first();
        if (!inv) return err(404, "that invite link is not valid");
        if (inv.used) return err(410, "that invite link has already been used");
        return json({ ok: true, slug: inv.slug, name: inv.name });
      }
      if (request.method === "POST" && path === "/api/auth/claim") {
        const b = await request.json();
        const code = String(b && b.code || "");
        const email = String(b && b.email || "").trim().toLowerCase();
        if (!emailOk(email)) return err(400, "that does not look like an email address");
        const problem = passwordProblem(b && b.password);
        if (problem) return err(400, problem);
        const inv = await env.DB.prepare("SELECT slug, used FROM invites WHERE code = ?").bind(code).first();
        if (!inv) return err(404, "that invite link is not valid");
        if (inv.used) return err(410, "that invite link has already been used");
        const taken = await env.DB.prepare("SELECT id FROM accounts WHERE lower(email) = ?").bind(email).first();
        if (taken) return err(409, "there is already an account for that email — sign in instead");
        const owned = await env.DB.prepare("SELECT id FROM accounts WHERE slug = ?").bind(inv.slug).first();
        if (owned) return err(409, "that rider has already been claimed");
        // The name and username a rider arrives with are PLACEHOLDERS Carter
        // typed to get their count into the site — "Keltan", "@keltan". Claiming
        // is the moment they become somebody's own, so both can be set here and
        // the temporary ones need never be seen (Carter's call, 2026-09-17).
        // Both optional: send neither and nothing moves.
        let wantName = null, wantSlug = null;
        if (b && b.name !== undefined && String(b.name).trim()) {
          wantName = String(b.name).trim().replace(/\s+/g, " ");
          if (wantName.length > 40) return err(400, "that name is too long");
        }
        if (b && b.username !== undefined && String(b.username).trim()) {
          wantSlug = slugify(String(b.username));
          // selfSlug is the rider being claimed, so keeping the existing
          // username is not a clash with itself.
          const bad = await slugProblem(env, wantSlug, inv.slug, b.username);
          if (bad) return err(400, bad);
        }

        // Hash FIRST, before anything is written — same rule as signup: D1 has
        // no transaction across these statements, so whatever can fail has to
        // fail while nothing has moved.
        let claimHash;
        try { claimHash = await hashPassword(b.password); }
        catch (e) { return err(500, "could not secure that password: " + (e && e.message || e)); }

        // Rename BEFORE the account is attached. renameRider moves every table
        // that stores a slug — rides, rankings, activity, invites, follows — so
        // doing it first means the account is inserted against the final name
        // and there is no window where the two disagree.
        let slug = inv.slug;
        if (wantSlug && wantSlug !== slug) { await renameRider(env, slug, wantSlug, true); slug = wantSlug; }
        if (wantName) {
          await env.DB.prepare("UPDATE users SET name = ? WHERE slug = ?").bind(wantName, slug).run();
        }

        const acctId = (await env.DB.prepare(
          "INSERT INTO accounts (email,pw,slug,is_admin,created) VALUES (?,?,?,0,datetime('now')) RETURNING id"
        ).bind(email, claimHash, slug).first()).id;
        // Mark the invite spent in the same breath, so a link shared twice by
        // accident cannot make a second account for the same rider.
        await env.DB.prepare("UPDATE invites SET used = datetime('now') WHERE code = ?").bind(code).run();
        await env.DB.prepare("UPDATE users SET email = COALESCE(email, ?) WHERE slug = ?").bind(email, slug).run();
        // The news here is not a new rider — that page has existed for months —
        // it is that the person it is about now owns it.
        const who = await env.DB.prepare("SELECT name FROM users WHERE slug = ?").bind(slug).first();
        await recordActivity(env, "claimed", { actor: slug, subject: who && who.name || slug });
        const raw = await startSession(env, acctId);
        return afterWrite(ctx, env, request, json({ ok: true, slug }, 200, { "set-cookie": setCookie(raw) }));
      }

      // Edit your profile: display name, username, bio — any combination, each
      // optional and independent, so a page can send just the one field it
      // changed.
      //
      // The three are validated differently because they are different kinds of
      // thing. A display name is free text nobody joins on. A username is a
      // public URL and a key in five tables. A bio is a caption with a length
      // limit. Only the username is expensive to change.
      if (request.method === "POST" && path === "/api/account/profile") {
        if (!acct) return err(401, "sign in first");
        const b = await request.json();
        // Admins may edit anyone; everyone else may edit only themselves. Note
        // the REFUSAL rather than a silent fallback to your own row: quietly
        // retargeting "rename ravi" onto the caller renames the wrong person,
        // which is worse than an error, and it is what the first cut did.
        const asked = b && b.slug_of ? String(b.slug_of).toLowerCase() : null;
        if (asked && asked !== acct.slug && !acct.admin) return err(401, "unauthorized");
        const target = asked || acct.slug;
        if (!target) return err(400, "this account is not attached to a rider");
        const who = await env.DB.prepare("SELECT slug, name FROM users WHERE slug = ?").bind(target).first();
        if (!who) return err(404, "no such rider");

        // Bio is optional and independent: sending only a bio leaves the
        // username alone, and an empty string clears it.
        if (b && b.bio !== undefined) {
          const bio = String(b.bio || "").trim().replace(/\s+/g, " ");
          if (bio.length > BIO_MAX) return err(400, "that bio is too long (" + BIO_MAX + " characters max)");
          if (rude(bio)) return err(400, RUDE_MSG);
          try {
            await env.DB.prepare("UPDATE users SET bio = ? WHERE slug = ?")
              .bind(bio || null, who.slug).run();
          } catch (e) { return err(503, "run migrations/008-profiles.sql before editing a profile"); }
          if (b.username === undefined && b.name === undefined) {
            return afterWrite(ctx, env, request, json({ ok: true, slug: who.slug, name: who.name,
              bio: bio || null, renamed: false, was: who.slug }));
          }
        }

        // Display name: free text, within reason. NOT required to be unique —
        // two riders both called Dave are two riders called Dave, and the
        // username is what tells them apart.
        if (b && b.name !== undefined) {
          const nm = String(b.name || "").trim().replace(/\s+/g, " ");
          if (!nm) return err(400, "give yourself a name");
          if (nm.length > 40) return err(400, "that name is too long");
          if (rude(nm)) return err(400, RUDE_MSG);
          await env.DB.prepare("UPDATE users SET name = ? WHERE slug = ?").bind(nm, who.slug).run();
          who.name = nm;
          if (b.username === undefined) {
            return afterWrite(ctx, env, request, json({ ok: true, slug: who.slug, name: nm,
              renamed: false, was: who.slug }));
          }
        }

        const wanted = String(b && b.username || "").trim();
        if (!wanted) return err(400, "give yourself a username");
        const wantSlug = slugify(wanted);
        const slugBad = await slugProblem(env, wantSlug, who.slug, wanted);
        if (slugBad) return err(409, slugBad);

        if (wantSlug !== who.slug) await renameRider(env, who.slug, wantSlug);
        return afterWrite(ctx, env, request, json({ ok: true, slug: wantSlug, name: who.name,
          renamed: wantSlug !== who.slug, was: who.slug }));
      }

      // Forgot your password: ask for a link.
      //
      // ALWAYS answers the same way, whether or not that email has an account.
      // The alternative tells anyone who asks which addresses are registered,
      // and the people it would help most are the ones guessing.
      if (request.method === "POST" && path === "/api/auth/forgot") {
        if (!mailConfigured(env) || !await haveResets(env)) {
          return err(503, "password reset is not set up on this deployment yet");
        }
        const b = await request.json();
        const email = String(b && b.email || "").trim().toLowerCase();
        const sameAnswer = json({ ok: true, sent: true });
        if (!emailOk(email)) return sameAnswer;
        const acc = await env.DB.prepare(
          "SELECT id, email FROM accounts WHERE lower(email) = ?").bind(email).first();
        if (!acc) return sameAnswer;

        const raw = randomToken();
        const now = new Date();
        await env.DB.prepare("INSERT INTO resets (token,account,created,expires) VALUES (?,?,?,?)")
          .bind(await sha256hex(raw), acc.id, now.toISOString(),
                new Date(now.getTime() + RESET_MINUTES * 60000).toISOString()).run();

        const link = url.origin + "/account?reset=" + raw;
        const sent = await sendMail(env, {
          to: acc.email,
          subject: "Reset your Coaster Hub password",
          text: "Someone asked to reset the password for this Coaster Hub account.\n\n"
              + "Set a new one here:\n" + link + "\n\n"
              + "The link works once and expires in " + RESET_MINUTES + " minutes.\n\n"
              + "If this wasn't you, you can ignore this email — nothing has changed, and "
              + "your current password still works.\n",
          action: { href: link, label: "Set a new password" },
        });
        // The sender failing is worth surfacing: the person is staring at a
        // screen that says "check your email" and no email is coming.
        if (sent.bad) return err(502, sent.bad);
        return sameAnswer;
      }

      // Is this reset link still good? The page asks before showing the form,
      // so an expired or spent link says so instead of taking a new password
      // and then refusing it.
      if (request.method === "GET" && path === "/api/auth/reset") {
        if (!await haveResets(env)) return err(503, "password reset is not set up on this deployment yet");
        const raw = String(url.searchParams.get("token") || "");
        if (!raw) return err(400, "no token");
        const row = await env.DB.prepare(
          "SELECT r.expires AS expires, r.used AS used, a.email AS email FROM resets r " +
          "JOIN accounts a ON a.id = r.account WHERE r.token = ?"
        ).bind(await sha256hex(raw)).first();
        if (!row) return err(404, "that reset link is not valid");
        if (row.used) return err(410, "that reset link has already been used");
        if (!(new Date(row.expires) > new Date())) return err(410, "that reset link has expired");
        return json({ ok: true, email: row.email });
      }

      // Set the new password.
      if (request.method === "POST" && path === "/api/auth/reset") {
        if (!await haveResets(env)) return err(503, "password reset is not set up on this deployment yet");
        const b = await request.json();
        const raw = String(b && b.token || "");
        const problem = passwordProblem(b && b.password);
        if (problem) return err(400, problem);
        const hashed = await sha256hex(raw);
        const row = await env.DB.prepare(
          "SELECT account, expires, used FROM resets WHERE token = ?").bind(hashed).first();
        if (!row) return err(404, "that reset link is not valid");
        if (row.used) return err(410, "that reset link has already been used");
        if (!(new Date(row.expires) > new Date())) return err(410, "that reset link has expired");

        let pwHash;
        try { pwHash = await hashPassword(b.password); }
        catch (e) { return err(500, "could not secure that password: " + (e && e.message || e)); }
        await env.DB.prepare("UPDATE accounts SET pw = ? WHERE id = ?").bind(pwHash, row.account).run();
        // Spend this link, and every other outstanding one for the account: if
        // two were requested, the older must not still be a way in.
        await env.DB.prepare("UPDATE resets SET used = datetime('now') WHERE token = ?").bind(hashed).run();
        await env.DB.prepare(
          "UPDATE resets SET used = datetime('now') WHERE account = ? AND used IS NULL")
          .bind(row.account).run();
        // Whoever was signed in is signed out — that is the whole point of a
        // reset when someone else has been in the account.
        await endSessions(env, row.account);
        const fresh = await startSession(env, row.account);
        const who = await env.DB.prepare("SELECT slug FROM accounts WHERE id = ?").bind(row.account).first();
        return json({ ok: true, slug: who && who.slug }, 200, { "set-cookie": setCookie(fresh) });
      }

      // Upload your own picture. Raw image body, not multipart: the page has
      // already drawn it to a canvas to crop and shrink it, so what arrives is
      // a small square blob and multipart would only add parsing.
      if (request.method === "POST" && path === "/api/account/avatar") {
        if (!acct) return err(401, "sign in first");
        if (!env.AVATARS) return err(503, "picture uploads are not set up on this deployment yet");
        const asked = acct.admin && url.searchParams.get("slug_of");
        if (asked && asked !== acct.slug && !acct.admin) return err(401, "unauthorized");
        const slug = asked || acct.slug;
        if (!slug) return err(400, "this account is not attached to a rider");

        const type = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
        const ext = AVATAR_TYPES[type];
        if (!ext) return err(400, "that image has to be a PNG, JPEG or WebP");
        const bytes = await request.arrayBuffer();
        if (!bytes.byteLength) return err(400, "that image is empty");
        if (bytes.byteLength > AVATAR_MAX_BYTES) return err(413, "that image is too big");

        // A fresh key every time, so the old picture cannot be served from a
        // cache after someone replaces it — the reason the cache header above
        // can be immutable.
        const key = slug + "-" + randomToken().slice(0, 16) + "." + ext;
        await env.AVATARS.put(key, bytes, { httpMetadata: { contentType: type } });
        const prev = await env.DB.prepare("SELECT avatar FROM users WHERE slug = ?").bind(slug).first();
        try {
          await env.DB.prepare("UPDATE users SET avatar = ? WHERE slug = ?").bind(key, slug).run();
        } catch (e) { return err(503, "run migrations/008-profiles.sql before uploading a picture"); }
        // Best effort: a leftover object costs a fraction of a cent and a
        // failure here must not lose the upload that just succeeded.
        if (prev && prev.avatar) { try { await env.AVATARS.delete(prev.avatar); } catch (e) {} }
        return afterWrite(ctx, env, request, json({ ok: true, avatar: key, url: "/avatars/" + key }));
      }

      // Remove it again, back to the initial in a circle.
      if (request.method === "DELETE" && path === "/api/account/avatar") {
        if (!acct || !acct.slug) return err(401, "sign in first");
        const prev = await env.DB.prepare("SELECT avatar FROM users WHERE slug = ?").bind(acct.slug).first();
        try {
          await env.DB.prepare("UPDATE users SET avatar = NULL WHERE slug = ?").bind(acct.slug).run();
        } catch (e) { return err(503, "run migrations/008-profiles.sql first"); }
        if (env.AVATARS && prev && prev.avatar) { try { await env.AVATARS.delete(prev.avatar); } catch (e) {} }
        return afterWrite(ctx, env, request, json({ ok: true, avatar: null }));
      }

      // Change your own password. Requires the current one: a borrowed session
      // should not be able to lock the owner out of their own count.
      if (request.method === "POST" && path === "/api/auth/password") {
        if (!acct) return err(401, "sign in first");
        const b = await request.json();
        const problem = passwordProblem(b && b.password);
        if (problem) return err(400, problem);
        const row = await env.DB.prepare("SELECT pw FROM accounts WHERE id = ?").bind(acct.id).first();
        if (!row || !await verifyPassword(String(b && b.current || ""), row.pw)) {
          return err(401, "that is not your current password");
        }
        await env.DB.prepare("UPDATE accounts SET pw = ? WHERE id = ?")
          .bind(await hashPassword(b.password), acct.id).run();
        // Every other session for this account dies; the one making the change
        // gets a fresh cookie. This is what makes a password change useful after
        // "I think someone has my login".
        await endSessions(env, acct.id);
        const raw = await startSession(env, acct.id);
        return json({ ok: true }, 200, { "set-cookie": setCookie(raw) });
      }

      // Delete my account (Carter, 2026-10-30; Apple 5.1.1(v) and Google Play
      // both require it in any app with sign-up). Everything goes: the rider,
      // their rides, rankings, categories, follows both ways, their activity
      // lines, their picture, every session and reset, and the account. The
      // password is asked again so a stray tap or a borrowed phone cannot wipe a
      // count. An admin account is refused, so the site's owner cannot lock
      // themselves out of /edit by accident.
      if (request.method === "POST" && path === "/api/account/delete") {
        if (!acct) return err(401, "sign in first");
        if (acct.adm) return err(403, "an admin account can't be deleted here");
        const b = await request.json().catch(() => ({}));
        const row = await env.DB.prepare("SELECT pw, slug FROM accounts WHERE id = ?").bind(acct.id).first();
        if (!row || !await verifyPassword(String(b && b.password || ""), row.pw)) {
          return err(401, "that is not your password");
        }
        const slug = row.slug;
        const u = slug ? await env.DB.prepare("SELECT avatar FROM users WHERE slug = ?").bind(slug).first() : null;
        const q = (sql, ...v) => env.DB.prepare(sql).bind(...v);
        const batch = [
          q("DELETE FROM sessions WHERE account = ?", acct.id),
          q("DELETE FROM resets WHERE account = ?", acct.id),
          q("DELETE FROM account_links WHERE account = ?", acct.id),
          q("DELETE FROM accounts WHERE id = ?", acct.id),
        ];
        if (slug) batch.push(
          q("DELETE FROM rides WHERE user_slug = ?", slug),
          q("DELETE FROM rankings WHERE user_slug = ?", slug),
          q("DELETE FROM rider_category_members WHERE user_slug = ?", slug),
          q("DELETE FROM rider_categories WHERE user_slug = ?", slug),
          q("DELETE FROM category_prefs WHERE user_slug = ?", slug),
          q("DELETE FROM follows WHERE follower = ? OR followee = ?", slug, slug),
          q("DELETE FROM blocks WHERE blocker = ? OR blocked = ?", slug, slug),
          q("DELETE FROM push_tokens WHERE slug = ?", slug),
          q("DELETE FROM recaps WHERE slug = ?", slug),
          q("DELETE FROM rider_archive WHERE user_slug = ?", slug),
          q("DELETE FROM swapped_rides WHERE user_slug = ?", slug),
          q("DELETE FROM import_misses WHERE user_slug = ?", slug),
          q("DELETE FROM import_lists WHERE user_slug = ?", slug),
          q("DELETE FROM visit_fairs WHERE user_slug = ?", slug),
          q("DELETE FROM reports WHERE target = ?", slug),
          q("UPDATE reports SET reporter = NULL WHERE reporter = ?", slug),
          q("DELETE FROM invites WHERE slug = ?", slug),
          q("DELETE FROM user_aliases WHERE slug = ?", slug),
          q("DELETE FROM activity WHERE actor = ?", slug),
          q("DELETE FROM users WHERE slug = ?", slug),
        );
        // A table an older database never got (follows, categories) must not
        // stop the rest: run them one by one, skipping only "no such table".
        for (const st of batch) {
          try { await st.run(); }
          catch (e) { if (!/no such table/i.test(String(e && e.message || e))) throw e; }
        }
        if (u && u.avatar) { try { await env.AVATARS.delete(u.avatar); } catch (e) {} }
        return afterWrite(ctx, env, request, json({ ok: true }, 200, { "set-cookie": clearCookie() }));
      }

      // ---- rider-owned writes ----
      // These carry their own authorization (mayWriteRider) instead of the
      // blanket admin check below: the whole point of accounts is that Cole can
      // log Cole's day without holding a key to the coaster database.

      // Log a whole park day (see addRides) — used by /log.
      if (request.method === "POST" && path === "/api/rides") {
        const b = await request.json();
        // /log's "Also log for": one day saved for the accounts linked to yours too (Carter, 2027-01-01).
        if (!mayWriteRider(request, env, b && b.user, acct) &&
            !(await linkedAccounts(request, env, acct)).some((x) => x.slug === String(b && b.user || "").toLowerCase())) return err(401, "unauthorized");
        const out = await addRides(env, b);
        if (out.bad) return err(out.bad[0], out.bad[1]);
        // No "X hit N credits" push to followers any more (Carter, 2026-12-08:
        // "Remove these notifs"); one logged day could send three at once.
        return afterWrite(ctx, env, request, json({ ok: true, ...out }));
      }
      // Change a day that is already logged — see editDay. The body names the
      // rider, so it authorizes the same way adding a day does.
      if (request.method === "PUT" && path === "/api/day") {
        const b = await request.json();
        if (!mayWriteRider(request, env, b && b.user, acct)) return err(401, "unauthorized");
        const out = b && b.split ? await splitDay(env, b) : await editDay(env, b);
        if (out.bad) return err(out.bad[0], out.bad[1]);
        return afterWrite(ctx, env, request, json({ ok: true, ...out }));
      }
      // Which fair a logged day was at (visitFair).
      if (request.method === "PUT" && path === "/api/visit-fair") {
        const b = await request.json();
        if (!mayWriteRider(request, env, b && b.user, acct)) return err(401, "unauthorized");
        const out = await visitFair(env, b);
        if (out.bad) return err(out.bad[0], out.bad[1]);
        return afterWrite(ctx, env, request, json({ ok: true, ...out }));
      }
      // Add a rider's credit — one undated ride, unless they already have the
      // coaster, in which case there is nothing to add.
      if (request.method === "POST" && path === "/api/credit") {
        const b = await request.json();
        if (!b.user || !b.coaster_id) return err(400, "need user + coaster_id");
        if (!mayWriteRider(request, env, b.user, acct)) return err(401, "unauthorized");
        if ((await unopenedIds(env, [Number(b.coaster_id)])).size) return err(400, NOT_OPEN);
        await env.DB.prepare(
          "INSERT INTO rides (user_slug,coaster_id,d) SELECT ?,?,? WHERE NOT EXISTS " +
          "(SELECT 1 FROM rides WHERE user_slug = ? AND coaster_id = ?)"
        ).bind(b.user, b.coaster_id, b.first??null, b.user, b.coaster_id).run();
        return afterWrite(ctx, env, request, json({ ok: true }));
      }
      // Remove a rider's credit — every ride of it, not just one lap.
      if (request.method === "DELETE" && path === "/api/credit") {
        const b = await request.json();
        if (!mayWriteRider(request, env, b && b.user, acct)) return err(401, "unauthorized");
        await env.DB.prepare("DELETE FROM rides WHERE user_slug = ? AND coaster_id = ?").bind(b.user, b.coaster_id).run();
        try { await env.DB.prepare("DELETE FROM swapped_rides WHERE user_slug = ? AND coaster_id = ?").bind(b.user, b.coaster_id).run(); } catch (e) {}
        await unrankGone(env, b.user, [b.coaster_id]);
        try { await env.DB.prepare("DELETE FROM double_credits WHERE user_slug = ? AND coaster_id = ?").bind(b.user, b.coaster_id).run(); } catch (e) {}
        return afterWrite(ctx, env, request, json({ ok: true }));
      }
      // "Log as two credits" on a Möbius coaster (see doublesOf): { user,
      // coaster_id, on }. Only for a coaster flagged mobius that the rider has
      // logged. No activity row: it is a way of counting, not a new ride.
      if (request.method === "PUT" && path === "/api/double") {
        const b = await request.json();
        const cid = Number(b && b.coaster_id);
        if (!b || !b.user || !Number.isInteger(cid)) return err(400, "need user + coaster_id");
        if (!mayWriteRider(request, env, b.user, acct)) return err(401, "unauthorized");
        let c;
        try { c = await env.DB.prepare("SELECT mobius FROM coasters WHERE id = ?").bind(cid).first(); }
        catch (e) { return err(503, "run migrations/381-mobius-default.sql first"); }
        if (!c) return err(404, "no such coaster");
        if (!c.mobius) return err(400, "this coaster can't count as two credits");
        const conv = c.mobius === 2;   // a floorless conversion: only its own row changes
        // Ticking one is the rider's default for every Möbius coaster; a no
        // after that is remembered per coaster, and no ticks left at all
        // clears the default (see DOUBLE_SQL).
        try {
          if (b.on) {
            const has = await env.DB.prepare("SELECT 1 FROM rides WHERE user_slug = ? AND coaster_id = ? LIMIT 1").bind(b.user, cid).first();
            if (!has) return err(400, "log the coaster first");
            await env.DB.batch([
              ...(conv ? [] : [env.DB.prepare("UPDATE users SET mobius2 = 1 WHERE slug = ?").bind(b.user)]),
              env.DB.prepare("INSERT OR REPLACE INTO double_credits (user_slug, coaster_id, two) VALUES (?, ?, 1)").bind(b.user, cid),
            ]);
          } else if (conv) {
            await env.DB.prepare("DELETE FROM double_credits WHERE user_slug = ? AND coaster_id = ?").bind(b.user, cid).run();
          } else {
            await env.DB.prepare("INSERT OR REPLACE INTO double_credits (user_slug, coaster_id, two) VALUES (?, ?, 0)").bind(b.user, cid).run();
            const convs = (await env.DB.prepare("SELECT id FROM coasters WHERE mobius = 2").all()).results.map((r) => r.id);
            if (!(await doublesOf(env, b.user)).some((id) => !convs.includes(id))) {
              await env.DB.batch([
                env.DB.prepare("UPDATE users SET mobius2 = NULL WHERE slug = ?").bind(b.user),
                env.DB.prepare("DELETE FROM double_credits WHERE user_slug = ? AND coaster_id NOT IN (SELECT id FROM coasters WHERE mobius = 2)").bind(b.user),
              ]);
            }
          }
        } catch (e) { return err(503, "run migrations/381-mobius-default.sql first"); }
        return afterWrite(ctx, env, request, json({ ok: true, doubles: await doublesOf(env, b.user), ...(await userTotal(env, b.user)) }));
      }
      // Old and new versions as one credit or two (see setVersions).
      if (request.method === "PUT" && path === "/api/versions") {
        const b = await request.json();
        const cid = Number(b && b.coaster_id);
        if (!b || !b.user || !Number.isInteger(cid)) return err(400, "need user + coaster_id");
        if (!mayWriteRider(request, env, b.user, acct)) return err(401, "unauthorized");
        let bad;
        try { bad = await setVersions(env, b.user, cid, !!b.two); }
        catch (e) {
          if (/no such (table|column)/i.test(String(e && e.message || e))) return err(503, "run migrations/785-versions.sql first");
          throw e;
        }
        if (bad) return err(400, bad);
        return afterWrite(ctx, env, request, json({ ok: true, ones: await onesOf(env, b.user), ...(await userTotal(env, b.user)) }));
      }
      if (request.method === "PUT" && path === "/api/undated") {
        const b = await request.json();
        if (!mayWriteRider(request, env, b && b.user, acct)) return err(401, "unauthorized");
        const out = await setUndated(env, b);
        if (out.bad) return err(out.bad[0], out.bad[1]);
        return afterWrite(ctx, env, request, json({ ok: true, ...out }));
      }
      // Undo a single mis-tapped ride (dated ride log only). The owner is on the
      // row, not in the body, so this reads first and authorizes second.
      if (request.method === "DELETE" && path === "/api/ride") {
        const b = await request.json();
        const i = Number(b && b.i);
        if (!Number.isInteger(i) || i <= 0) return err(400, "need i (ride row id)");
        const row = await env.DB.prepare(
          "SELECT r.user_slug AS slug, r.coaster_id AS c, c.name AS name FROM rides r " +
          "LEFT JOIN coasters c ON c.id = r.coaster_id WHERE r.id = ?"
        ).bind(i).first();
        if (!row) return err(404, "no such ride");
        if (!mayWriteRider(request, env, row.slug, acct)) return err(401, "unauthorized");
        await env.DB.prepare("DELETE FROM rides WHERE id = ?").bind(i).run();
        await untick(env, row.slug, [row.c]);
        await unrankGone(env, row.slug, [row.c]);
        await recordActivity(env, "ride_removed", { actor: row.slug, subject: row.name });
        return afterWrite(ctx, env, request, json({ ok: true, ...(await userTotal(env, row.slug)) }));
      }

      // ---- writes (auth required) ----
      //
      // Putting a missing coaster or park on the shared list is NOT an admin job
      // (Carter's call, 2026-09-16). An account is enough — the same bar as
      // logging your own rides. A rider who has just ridden something the site
      // has never heard of is exactly who should be able to add it, and making
      // them ask first is how a coaster list falls behind.
      //
      // Only these two, and only creating. Editing and merging what is already
      // there stays admin: /edit rewrites rows every rider's count depends on,
      // and a wrong merge is much harder to notice than a duplicate row.
      const openToAccounts =
        (request.method === "POST" && path === "/api/coaster") ||
        (request.method === "PUT" && path === "/api/park");
      const needsAuth = path.startsWith("/api/admin/") || request.method !== "GET";
      if (needsAuth) {
        const allowed = openToAccounts
          ? (!!acct || tokenOk(request, env))
          : adminOk(request, env, acct);
        if (!allowed) return err(401, "unauthorized");
      }

      // The /admin dashboard: every rider, when they were last on, and the size
      // of the site. Admin only (the gate above covers every /api/admin/ path,
      // GETs included). Emails stay out of it: the page lists people, and an
      // address is one lookup away in D1 when it is actually needed.
      // A decision on a rider's add (getRiderAdds): {id, decision: approve|reject}.
      // Reject is recorded after the page has deleted the coaster.
      if (request.method === "POST" && path === "/api/admin/rider-add-review") {
        const b = await request.json().catch(() => ({}));
        const id = Number(b.id), dec = b.decision === "reject" ? "reject" : b.decision === "approve" ? "approve" : null;
        if (!id || !dec) return err(400, "need id and decision");
        // Approved under a better name (Carter, 2026-12-28: "let me rename the suggested
        // coasters"). The rider's spelling was never the ride's name, so it is no former
        // name and no "renamed" on /updates: the add itself reads right, and what they
        // typed stays as a 'search' alias, which finds it but is never shown.
        const name = String(b.name == null ? "" : b.name).replace(/\s+/g, " ").trim();
        let renamed = false;
        if (dec === "approve" && name) {
          if (name.length > 120) return err(400, "that name is too long");
          const was = await env.DB.prepare("SELECT name, park FROM coasters WHERE id = ?").bind(id).first();
          if (!was) return err(404, "no such coaster");
          if (was.name !== name) {
            if (await env.DB.prepare("SELECT 1 FROM coasters WHERE park = ? AND lower(name) = lower(?) AND id <> ?").bind(was.park, name, id).first())
              return err(409, was.park + " already has a " + name + ". Use Merge instead");
            const alias = recordAlias(env, id, was.name, "search");
            await env.DB.batch([
              env.DB.prepare("UPDATE coasters SET name = ? WHERE id = ?").bind(name, id),
              ...(alias && sqName(was.name) !== sqName(name) ? [alias] : []),
              env.DB.prepare("DELETE FROM coaster_aliases WHERE coaster_id = ? AND former_name = ?").bind(id, name),
              env.DB.prepare("UPDATE activity SET subject = ? WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = ?").bind(name, id),
            ]);
            renamed = true;
            await matchNewCoaster(env, id);   // the right name may be one the sources know
          }
        }
        await env.DB.prepare("CREATE TABLE IF NOT EXISTS rider_add_reviews (coaster_id INTEGER PRIMARY KEY, decision TEXT NOT NULL, by TEXT, at TEXT)").run();
        await env.DB.prepare("INSERT OR REPLACE INTO rider_add_reviews (coaster_id, decision, by, at) VALUES (?, ?, ?, ?)")
          .bind(id, dec, acct ? acct.slug : "password", new Date().toISOString()).run();
        const done = json({ ok: true, renamed });
        return renamed ? afterWrite(ctx, env, request, done) : done;
      }
      // Ask whoever holds it which location it was (718): {id}. Asking again reopens a "not sure".
      if (request.method === "POST" && path === "/api/admin/place-ask") {
        const b = await request.json().catch(() => ({}));
        const c = await env.DB.prepare("SELECT id, name, park FROM coasters WHERE id = ?").bind(Number(b && b.id) || 0).first();
        if (!c) return err(404, "no such coaster");
        if ((await placeOptions(env, c)).length < 2) return err(400, "there are no locations to choose from");
        let res;
        try {
          res = await env.DB.prepare("INSERT OR REPLACE INTO place_asks (user_slug, coaster_id, at, by) SELECT DISTINCT user_slug, coaster_id, ?, ? FROM rides WHERE coaster_id = ?")
            .bind(new Date().toISOString(), acct ? acct.slug : "password", c.id).run();
        } catch (e) { return err(503, "run migrations/718-place-asks.sql first"); }
        if (!res.meta || !res.meta.changes) return err(400, "nobody has it on their count yet");
        return json({ ok: true });
      }
      // What is waiting for an admin, for the bubbles on their picture (app.js
      // waitBubbles; Carter, 2026-12-26: "like iphone notification bubbles").
      if (request.method === "GET" && path === "/api/admin/waiting") {
        const [p, adds, fx] = await Promise.all([
          env.DB.prepare("SELECT COUNT(*) AS n FROM photo_uploads WHERE status = 'pending'").first().catch(() => null),
          riderAddRows(env).catch(() => []),
          env.DB.prepare("SELECT COUNT(*) AS n FROM fix_suggestions WHERE status = 'open'").first().catch(() => null)]);
        const fixes = (fx && fx.n) || 0;
        // One its rider has been asked about waits for them, not for an admin.
        const asked = new Set(((await env.DB.prepare("SELECT coaster_id c FROM place_asks WHERE answered_at IS NULL").all().catch(() => null)) || { results: [] }).results.map((r) => r.c));
        // Both kinds in one number (Carter, 2026-12-28: "Make the number count both added by riders and fixes").
        return json({ photos: (p && p.n) || 0, coasters: adds.filter((r) => !asked.has(r.id)).length + fixes, fixes });
      }
      if (request.method === "GET" && path === "/api/admin/overview") {
        if (!await haveAccounts(env)) return err(503, "run migrations/003-accounts.sql first");
        return json(await adminOverview(env));
      }
      if (request.method === "GET" && path === "/api/admin/visits") {
        try { return json(await adminVisits(env)); }
        catch (e) { return err(503, "Couldn't read the latest visits: " + e.message); }
      }
      // Lines riders' imports could not match (618), grouped by ride and park; a
      // ride added since, by that name at that park, drops off by itself.
      if (request.method === "GET" && path === "/api/admin/import-misses") {
        try {
          const rows = (await env.DB.prepare(
            // Only what is still open (2026-12-29): not a line from a first try the rider finished in
            // a later list, or read again after finishing it, nor one whose coaster they have now.
            // `site`: how many coasters go by that name, so the page can tell missing from unclear.
            "WITH m AS (SELECT * FROM import_misses m WHERE m.done IS NULL AND (m.coaster_id IS NOT NULL OR NOT EXISTS (SELECT 1 FROM import_lists l "
            + "WHERE l.user_slug = m.user_slug AND l.state = 'done' AND (julianday(l.at) > julianday(m.at) + 0.0014 "
            + "OR EXISTS (SELECT 1 FROM import_lists x WHERE x.user_slug = l.user_slug AND x.id > l.id AND x.state = 'read' AND x.text = l.text))))), "
            + "nm AS (SELECT LOWER(name) n, COUNT(*) site, MIN(name) only, MIN(park) onlyPark FROM coasters GROUP BY 1), "
            + "own AS (SELECT DISTINCT r.user_slug u, LOWER(c.name) n FROM rides r JOIN coasters c ON c.id = r.coaster_id WHERE r.user_slug IN (SELECT user_slug FROM m)) "
            + "SELECT m.k, MIN(m.name) name, MIN(m.park) park, m.coaster_id, c.name picked, c.park pickedPark, COUNT(*) n, MAX(m.at) at, "
            + "COALESCE(nm.site, 0) site, nm.only, nm.onlyPark, json_group_array(json_array(m.user_slug, COALESCE(u.name, m.user_slug))) who "
            + "FROM m LEFT JOIN coasters c ON c.id = m.coaster_id LEFT JOIN users u ON u.slug = m.user_slug "
            + "LEFT JOIN nm ON nm.n = LOWER(m.name) LEFT JOIN own ON own.u = m.user_slug AND own.n = LOWER(m.name) "
            + "WHERE CASE WHEN m.coaster_id IS NULL THEN own.n IS NULL ELSE c.id IS NOT NULL END "
            + "GROUP BY m.k, m.coaster_id ORDER BY n DESC, at DESC LIMIT 1000").all()).results || [];
          return json({ ok: true, rows: rows.map((r) => ({ ...r, who: JSON.parse(r.who) })) });
        } catch (e) { return err(503, "run migrations/618-import-misses.sql first"); }
      }
      // Each rider's newest list, when it never got onto their count (650). Ones read in
      // the last few minutes are still being worked on.
      if (request.method === "GET" && path === "/api/admin/import-lists") {
        try {
          const id = Number(url.searchParams.get("id"));
          if (id) {
            const l = await env.DB.prepare("SELECT l.text, COALESCE(u.name, l.user_slug) name FROM import_lists l LEFT JOIN users u ON u.slug = l.user_slug WHERE l.id = ?").bind(id).first();
            return l ? json({ ok: true, ...l }) : err(404, "no such list");
          }
          const rows = (await env.DB.prepare(
            "SELECT l.id, l.user_slug, COALESCE(u.name, l.user_slug) name, l.at, l.lines, l.chosen, l.state, l.error, l.added FROM import_lists l "
            + "LEFT JOIN users u ON u.slug = l.user_slug WHERE l.state <> 'done' AND (l.state = 'failed' OR l.at < ?) "
            + "AND NOT EXISTS (SELECT 1 FROM import_lists n WHERE n.user_slug = l.user_slug AND n.id > l.id) ORDER BY l.at DESC LIMIT 200")
            .bind(new Date(Date.now() - 5 * 60e3).toISOString()).all()).results || [];
          return json({ ok: true, rows });
        } catch (e) { return err(503, "run migrations/650-import-lists.sql first"); }
      }
      // Done with a line, for every rider who had it. Nobody's list is touched.
      if (request.method === "POST" && path === "/api/admin/import-misses") {
        const b = await request.json().catch(() => ({}));
        const k = String(b && b.k || ""), c = Number.isInteger(b && b.c) ? b.c : null;
        if (!k) return err(400, "which line?");
        await env.DB.prepare("UPDATE import_misses SET done = ? WHERE k = ? AND coaster_id IS ?")
          .bind(b.undo ? null : new Date().toISOString(), k, c).run();
        return json({ ok: true });
      }
      // Page views from Cloudflare's own traffic analytics (adminTraffic).
      if (request.method === "GET" && path === "/api/admin/traffic") {
        return adminTraffic(env, Number(url.searchParams.get("days")) || 7);
      }
      // Every day's saved numbers (adminDaily), oldest first, for charts.
      if (request.method === "GET" && path === "/api/admin/history") {
        try {
          const rows = (await env.DB.prepare("SELECT day, data FROM admin_stats ORDER BY day").all()).results || [];
          return json({ ok: true, days: rows.map((r) => ({ day: r.day, ...JSON.parse(r.data) })) });
        } catch (e) { return err(503, "run migrations/295-admin-stats.sql first"); }
      }

      // Invite an existing rider to claim their count. Admin only, and it hands
      // back a URL rather than mailing it — there is no mail out of this Worker.
      if (request.method === "POST" && path === "/api/admin/invite") {
        if (!await haveAccounts(env)) return err(503, "run migrations/003-accounts.sql first");
        const b = await request.json();
        const slug = String(b && b.slug || "").toLowerCase();
        const u = await env.DB.prepare("SELECT slug, name FROM users WHERE slug = ?").bind(slug).first();
        if (!u) return err(404, "no such rider");
        const owned = await env.DB.prepare("SELECT id FROM accounts WHERE slug = ?").bind(slug).first();
        if (owned) return err(409, "that rider already has an account");
        const code = randomToken();
        await env.DB.prepare("INSERT INTO invites (code,slug,created) VALUES (?,?,datetime('now'))")
          .bind(code, slug).run();
        return json({ ok: true, slug: slug, name: u.name, url: url.origin + "/account?claim=" + code });
      }

      // ---- same ride, relocated (admin) -----------------------------------
      //
      // Two coaster rows that are one physical ride which moved parks
      // (migrations/023-same-ride.sql). Each row stays — the park pages and
      // the riders' logs keep showing it where it was ridden — and the link
      // makes every count treat them as one credit. Curated in /edit, never
      // guessed: a shared name across parks is far more often a clone or a
      // theme than a move.
      const SAME_503 = "run migrations/023-same-ride.sql first";
      const haveSameRide = async () => {
        try { await env.DB.prepare("SELECT 1 FROM same_ride LIMIT 1").first(); return true; }
        catch (e) { return false; }
      };
      // What each of `ids` counts as now: its set's home, or null for none.
      const sameOf = async (ids) => {
        const out = {};
        ids.forEach((x) => { out[x] = null; });
        if (!ids.length) return out;
        const { results } = await env.DB.prepare(
          "SELECT coaster, ride FROM same_ride WHERE coaster IN (" + ids.map(() => "?").join(",") + ")"
        ).bind(...ids).all();
        results.forEach((r) => { out[r.coaster] = r.ride; });
        return out;
      };

      // Link { ids:[...], home? }. Linking a coaster that is already in a set
      // brings the whole set along, so the third park of a ride that moved
      // twice is one more link, not a rebuild. `home` is the id the ride
      // counts as — where it is now — and defaults to the existing set's home,
      // else the first id given.
      if (request.method === "POST" && path === "/api/same-ride") {
        if (!await haveSameRide()) return err(503, SAME_503);
        const b = await request.json();
        const ids = Array.from(new Set((Array.isArray(b && b.ids) ? b.ids : [])
          .map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0)));
        if (ids.length < 2) return err(400, "a relocated ride needs at least two coasters");
        if (ids.length > 20) return err(400, "that is too many coasters for one ride");
        const marks = ids.map(() => "?").join(",");
        const { results: old } = await env.DB.prepare(
          "SELECT coaster, ride FROM same_ride WHERE ride IN " +
          "(SELECT ride FROM same_ride WHERE coaster IN (" + marks + "))"
        ).bind(...ids).all();
        const all = Array.from(new Set(ids.concat(old.map((r) => r.coaster))));
        const allMarks = all.map(() => "?").join(",");
        const { results: found } = await env.DB.prepare(
          "SELECT id, name, park FROM coasters WHERE id IN (" + allMarks + ")").bind(...all).all();
        if (found.length !== all.length) return err(404, "one of those coasters does not exist");
        const asked = Number(b && b.home);
        const oldHome = old.length ? old.find((r) => r.coaster === r.ride) : null;
        const home = all.includes(asked) ? asked : (oldHome ? oldHome.ride : ids[0]);
        await env.DB.batch([
          env.DB.prepare("DELETE FROM same_ride WHERE coaster IN (" + allMarks + ")").bind(...all),
          ...all.map((cid) => env.DB.prepare(
            "INSERT INTO same_ride (coaster, ride) VALUES (?, ?)").bind(cid, home)),
        ]);
        // Two separate sets that were each already linked become one, and the
        // set that lost its home to this one is tidied rather than stranded.
        await tidySameRide(env);
        const h = found.find((c) => c.id === home);
        await recordActivity(env, "same_ride_set", {
          subject: h.name, n: all.length,
          detail: { ride: home, at: found.map((c) => ({ id: c.id, park: c.park, name: c.name })) },
        });
        return afterWrite(ctx, env, request, json({ ok: true, ride: home, ids: all, same: await sameOf(all) }));
      }

      // Unlink one coaster from its set. The rest stay linked; a set left with
      // one coaster goes, and one that lost its home picks a new one.
      const srm = path.match(/^\/api\/same-ride\/(\d+)$/);
      if (srm && request.method === "DELETE") {
        if (!await haveSameRide()) return err(503, SAME_503);
        const id = Number(srm[1]);
        const row = await env.DB.prepare("SELECT ride FROM same_ride WHERE coaster = ?").bind(id).first();
        if (!row) return err(404, "that coaster is not linked to another");
        const { results: mates } = await env.DB.prepare(
          "SELECT coaster FROM same_ride WHERE ride = ?").bind(row.ride).all();
        await env.DB.prepare("DELETE FROM same_ride WHERE coaster = ?").bind(id).run();
        await tidySameRide(env);
        const c = await env.DB.prepare("SELECT name, park FROM coasters WHERE id = ?").bind(id).first();
        const h = await env.DB.prepare("SELECT name, park FROM coasters WHERE id = ?").bind(row.ride).first();
        await recordActivity(env, "same_ride_removed", { subject: c ? c.name : null,
          detail: { id: id, park: c ? c.park : null, from: h ? { name: h.name, park: h.park } : null } });
        return afterWrite(ctx, env, request, json({ ok: true, same: await sameOf(mates.map((m) => m.coaster)) }));
      }

      // ---- relocation triage (admin, 2026-10-17) --------------------------
      //
      // Carter: "trying to think about how to best identify them". A relocated
      // ride keeps its hardware, so the rule is: same maker and model, one row
      // closed and the other opened at a DIFFERENT park within four years of
      // that, height within 3% and length within 3% when both have one. It
      // only proposes; /edit's Relocations tab links (POST /api/same-ride) or
      // answers "not the same" (relocation_skipped, 046), and a pair already
      // in one set or already answered never comes back.
      const RELOC_503 = "run migrations/046-relocation-skipped.sql first";
      if (request.method === "GET" && path === "/api/admin/relocations") {
        if (!await haveSameRide()) return err(503, SAME_503);
        let skipWhere = "";
        try {
          await env.DB.prepare("SELECT 1 FROM relocation_skipped LIMIT 1").first();
          skipWhere = " AND NOT EXISTS (SELECT 1 FROM relocation_skipped k WHERE k.a = a.id AND k.b = b.id)";
        } catch (e) { /* before 046: nothing has been set aside yet */ }
        const { results } = await env.DB.prepare(
          "SELECT a.id AS aid, b.id AS bid, " +
          "(SELECT COUNT(DISTINCT r1.user_slug) FROM rides r1 WHERE r1.coaster_id = a.id AND EXISTS " +
          " (SELECT 1 FROM rides r2 WHERE r2.coaster_id = b.id AND r2.user_slug = r1.user_slug)) AS both, " +
          // How many rows share this exact model and height. A Vekoma
          // Boomerang is the same 116.5 ft everywhere, so a match there proves
          // nothing: the rule linked Zoomerang to Six Flags St. Louis's
          // Boomerang, and RCDB says it went to Wonderla as Recoil (2026-10-17).
          "(SELECT COUNT(*) FROM coasters t WHERE t.manu = a.manu AND t.model = a.model AND t.h = a.h) AS twins " +
          "FROM coasters a JOIN coasters b ON a.id <> b.id AND a.park <> b.park " +
          "AND a.manu = b.manu AND a.model = b.model AND a.closed IS NOT NULL AND b.opened IS NOT NULL " +
          "AND CAST(substr(b.opened,1,4) AS INTEGER) BETWEEN CAST(substr(a.closed,1,4) AS INTEGER) " +
          "AND CAST(substr(a.closed,1,4) AS INTEGER) + 4 " +
          "AND a.h IS NOT NULL AND b.h IS NOT NULL AND ABS(a.h - b.h) <= 0.03 * a.h " +
          "AND (a.l IS NULL OR b.l IS NULL OR ABS(a.l - b.l) <= 0.03 * a.l) " +
          "LEFT JOIN same_ride sa ON sa.coaster = a.id LEFT JOIN same_ride sb ON sb.coaster = b.id " +
          "WHERE NOT (sa.ride IS NOT NULL AND sa.ride = sb.ride)" + skipWhere +
          " ORDER BY a.manu, a.model, a.id LIMIT 200"
        ).all();
        const ids = Array.from(new Set(results.flatMap((r) => [r.aid, r.bid])));
        const rowsById = {};
        if (ids.length) {
          const { results: cs } = await env.DB.prepare(
            "SELECT id, name, park, manu, model, h, s, l, inv, opened, closed FROM coasters WHERE id IN (" +
            ids.map(() => "?").join(",") + ")").bind(...ids).all();
          cs.forEach((c) => { rowsById[c.id] = c; });
        }
        return json({ pairs: results.map((r) => ({ from: rowsById[r.aid], to: rowsById[r.bid], both: r.both || 0, twins: r.twins || 0 })) });
      }
      // "Not the same ride": the pair stops being proposed. { a, b } in the
      // order the list gave them (a closed, b opened later).
      if (request.method === "POST" && path === "/api/admin/relocations/skip") {
        const b = await request.json();
        const a1 = Number(b && b.a), b1 = Number(b && b.b);
        if (!(a1 > 0 && b1 > 0) || a1 === b1) return err(400, "need two coaster ids");
        try {
          await env.DB.prepare("INSERT OR IGNORE INTO relocation_skipped (a, b, at) VALUES (?, ?, datetime('now'))")
            .bind(a1, b1).run();
        } catch (e) { return err(503, RELOC_503); }
        return json({ ok: true });
      }

      // ---- clone groups (admin) ------------------------------------------
      //
      // Curated here rather than computed, because no rule gets it right on its
      // own: name alone puts a B&M Invert, a FreeSpin and an SLC under "Batman:
      // The Ride", and model alone makes every B&M Invert one ride. The suggest
      // endpoint proposes name+model families and Carter answers them.
      const CLONE_503 = "run migrations/012-clone-groups.sql first";

      if (request.method === "GET" && path === "/api/admin/categories") {
        if (!await haveRiderCats(env)) return json({ categories: [] });
        const { results } = await env.DB.prepare(
          "SELECT c.id AS id, c.user_slug AS slug, u.name AS who, c.name AS name, " +
          "c.note AS note, c.created AS created, COUNT(m.coaster) AS n " +
          "FROM rider_categories c LEFT JOIN users u ON u.slug = c.user_slug " +
          "LEFT JOIN rider_category_members m ON m.cat_id = c.id " +
          "GROUP BY c.id ORDER BY LOWER(c.name), c.id"
        ).all();
        // How many DIFFERENT riders wrote a category by this name. Two or more
        // and it has stopped being one person's opinion.
        const seen = new Map();
        for (const r of results) {
          const k = String(r.name).trim().toLowerCase();
          if (!seen.has(k)) seen.set(k, new Set());
          seen.get(k).add(r.slug);
        }
        return json({ categories: results.map((r) => ({
          id: r.id, slug: r.slug, who: r.who || r.slug, name: r.name, note: r.note || "",
          n: r.n, riders: seen.get(String(r.name).trim().toLowerCase()).size,
        })) });
      }

      if (request.method === "GET" && path === "/api/admin/clones/suggest") {
        if (!await haveClones(env)) return err(503, CLONE_503);
        return json({ groups: await suggestClones(env) });
      }

      // Shared by create and replace: a group is a name and at least two real
      // coasters, none of which belongs to somebody else's family. Everything is
      // checked before anything is written — D1 has no transaction across these
      // statements, so whatever can fail has to fail while nothing has moved.
      const readGroup = async (b, selfId) => {
        const name = String(b && b.name || "").trim().replace(/\s+/g, " ");
        if (!name) return { bad: err(400, "a group needs a name") };
        if (name.length > 60) return { bad: err(400, "that name is too long") };
        const note = String(b && b.note || "").trim().slice(0, 60);
        const ids = Array.from(new Set((Array.isArray(b && b.ids) ? b.ids : [])
          .map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0)));
        // One coaster is not a family — it is just a coaster, and collapsing it
        // would hide a row behind a disclosure for no reason.
        if (ids.length < 2) return { bad: err(400, "a group needs at least two coasters") };
        const marks = ids.map(() => "?").join(",");
        const { results: found } = await env.DB.prepare(
          "SELECT id FROM coasters WHERE id IN (" + marks + ")").bind(...ids).all();
        if (found.length !== ids.length) return { bad: err(404, "one of those coasters does not exist") };
        const { results: taken } = await env.DB.prepare(
          "SELECT m.coaster AS coaster, g.name AS name FROM clone_members m " +
          "JOIN clone_groups g ON g.id = m.group_id WHERE m.coaster IN (" + marks + ")" +
          (selfId ? " AND m.group_id <> ?" : "")
        ).bind(...(selfId ? [...ids, selfId] : ids)).all();
        if (taken.length) {
          return { bad: err(409, "already in " + taken[0].name + ": coaster " + taken[0].coaster) };
        }
        return { name, note, ids };
      };

      if (request.method === "POST" && path === "/api/clones") {
        if (!await haveClones(env)) return err(503, CLONE_503);
        const g = await readGroup(await request.json(), null);
        if (g.bad) return g.bad;
        const id = (await env.DB.prepare(
          "INSERT INTO clone_groups (name,note,created) VALUES (?,?,datetime('now')) RETURNING id"
        ).bind(g.name, g.note || null).first()).id;
        await env.DB.batch(g.ids.map((cid) => env.DB.prepare(
          "INSERT INTO clone_members (coaster,group_id) VALUES (?,?)").bind(cid, id)));
        await recordActivity(env, "clone_set",
          { subject: g.name, n: g.ids.length, detail: { made: true } });
        return afterWrite(ctx, env, request, json({ ok: true, id, name: g.name, note: g.note, ids: g.ids }));
      }

      const cg = path.match(/^\/api\/clones\/(\d+)$/);
      if (cg && (request.method === "PUT" || request.method === "DELETE")) {
        if (!await haveClones(env)) return err(503, CLONE_503);
        const gid = Number(cg[1]);
        const row = await env.DB.prepare("SELECT id, name FROM clone_groups WHERE id = ?")
          .bind(gid).first();
        if (!row) return err(404, "no such group");

        if (request.method === "DELETE") {
          // Members first: no foreign keys here, so a group deleted on its own
          // would leave its members pointing at nothing and every coaster in it
          // invisible to the suggester forever.
          await env.DB.prepare("DELETE FROM clone_members WHERE group_id = ?").bind(gid).run();
          await env.DB.prepare("DELETE FROM clone_groups WHERE id = ?").bind(gid).run();
          await recordActivity(env, "clone_removed", { subject: row.name });
          return afterWrite(ctx, env, request, json({ ok: true }));
        }

        const g = await readGroup(await request.json(), gid);
        if (g.bad) return g.bad;
        await env.DB.prepare("UPDATE clone_groups SET name = ?, note = ? WHERE id = ?")
          .bind(g.name, g.note || null, gid).run();
        await env.DB.prepare("DELETE FROM clone_members WHERE group_id = ?").bind(gid).run();
        await env.DB.batch(g.ids.map((cid) => env.DB.prepare(
          "INSERT INTO clone_members (coaster,group_id) VALUES (?,?)").bind(cid, gid)));
        await recordActivity(env, "clone_set", { subject: g.name, n: g.ids.length });
        return afterWrite(ctx, env, request, json({ ok: true, id: gid, name: g.name, note: g.note, ids: g.ids }));
      }

      // login check (lets the /edit page validate the password)
      // Reached only once adminOk() has passed, so it answers for an admin
      // ACCOUNT as well as for a correct password — which is what lets /add,
      // /edit and /import skip their gate for someone already signed in.
      if (request.method === "POST" && path === "/api/admin/login") {
        return json({ ok: true, via: tokenOk(request, env) ? "password" : "account" });
      }

      // add a rider, so a new person can be logged/imported the moment they turn
      // up rather than after a code change. They start with no rides at all.
      if (request.method === "POST" && path === "/api/user") {
        const out = await addUser(env, await request.json());
        if (out.bad) return err(out.bad[0], out.bad[1]);
        return afterWrite(ctx, env, request, json(out));
      }

      // create coaster (id = max+1)
      if (request.method === "POST" && path === "/api/coaster") {
        const b = await request.json();
        // One of several an import is adding: only the last tells the admins.
        if (b.more === true) { const qs = REQ.getStore(); if (qs) qs.quietPush = true; }
        if (typeof b.opened === "string" && /^\d{4}/.test(b.opened)) b.yr = Number(b.opened.slice(0, 4));
        const id = (await env.DB.prepare(
          "INSERT INTO coasters (id,name,park,type,manu,model,h,s,l,inv,dur,laps,yr,opened,openedPrec,closed,closedPrec) VALUES (" + NEXT_COASTER_ID + ",?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id"
        ).bind(b.name??null, b.park??null, b.type??"Steel", b.manu??null, b.model??null,
          b.h??null, b.s??null, b.l??null, b.inv??null, b.dur??null, b.laps??1, b.yr??null,
          b.opened??null, b.openedPrec??null, b.closed??null, b.closedPrec??null).first()).id;
        // Who added it (2026-12-02): a rider's add goes to the Sources review's
        // "Added by riders" tab, and that tab wants to say whose it was.
        await recordActivity(env, "coaster_added",
          { actor: acct ? acct.slug : null, subject: b.name ?? null, detail: { id: id, park: b.park ?? null } });
        // Matched against Coasterpedia, Wikipedia, Wikidata and OSM straight
        // away, blanks filled from them (matchNewCoaster, 2026-12-06).
        const linked = await matchNewCoaster(env, id);
        return afterWrite(ctx, env, request, json({ ok: true, id, linked }));
      }

      // update coaster fields
      const cm = path.match(/^\/api\/coaster\/(\d+)$/);
      if (request.method === "PUT" && cm) {
        const id = Number(cm[1]);
        const b = await request.json();
        const sets = [], vals = [];
        // yr follows the opening date's year whenever an opening date is sent
        // (migration 347: the two had drifted apart on 403 rows).
        if (typeof b.opened === "string" && /^\d{4}/.test(b.opened)) b.yr = Number(b.opened.slice(0, 4));
        for (const f of COASTER_FIELDS) if (f in b) { sets.push(f + " = ?"); vals.push(b[f]); }
        if (!sets.length) return err(400, "no fields");
        // Read the old name BEFORE the update — a rename is the moment a former
        // name exists, and it is unrecoverable afterwards. Read unconditionally
        // now, so an edit that only fills in specs still has a name to report.
        const prev = await env.DB.prepare("SELECT name, park FROM coasters WHERE id = ?").bind(id).first();
        vals.push(id);
        await env.DB.prepare("UPDATE coasters SET " + sets.join(", ") + " WHERE id = ?").bind(...vals).run();
        if ("name" in b && prev && prev.name && prev.name !== b.name) {
          const when = typeof b.renamedOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.renamedOn)
            ? b.renamedOn : null;
          const st = recordAlias(env, id, prev.name, "rename", when);
          // A name that has become current again is no longer a FORMER name.
          // Without this, renaming A->B->A leaves "A" aliased to a coaster
          // called A, and /add would answer "that's the old name, it's now A".
          const undo = env.DB.prepare(
            "DELETE FROM coaster_aliases WHERE coaster_id = ? AND former_name = ?"
          ).bind(id, b.name);
          await env.DB.batch(st ? [st, undo] : [undo]);
        }
        // A rename is worth naming in the feed; a spec fill-in is just upkeep,
        // so it says which fields moved rather than listing every value.
        if ("name" in b && prev && prev.name && prev.name !== b.name) {
          // The park rides along so /changes can say WHERE it happened: two names
          // and no place is a riddle when the same retheme lands at six parks.
          await recordActivity(env, "coaster_renamed",
            { subject: b.name, detail: { id: id, from: prev.name, park: (b.park ?? prev.park) || null,
              ...(typeof b.renamedOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.renamedOn) ? { on: b.renamedOn } : {}) } });
        } else {
          await recordActivity(env, "coaster_edited",
            { subject: (prev && prev.name) || null, n: sets.length,
              detail: { id: id, fields: COASTER_FIELDS.filter(f => f in b) } });
        }
        return afterWrite(ctx, env, request, json({ ok: true }));
      }

      // who still has this coaster — drives the delete button's label in /edit,
      // so you know what you are about to remove before you click it
      const um2 = path.match(/^\/api\/coaster\/(\d+)\/usage$/);
      if (request.method === "GET" && um2) {
        const id = Number(um2[1]);
        const row = await env.DB.prepare("SELECT id, name, park FROM coasters WHERE id = ?").bind(id).first();
        if (!row) return err(404, "no such coaster");
        const { results } = await env.DB.prepare(
          "SELECT r.user_slug AS slug, u.name AS name, COUNT(*) AS rides " +
          "FROM rides r LEFT JOIN users u ON u.slug = r.user_slug " +
          "WHERE r.coaster_id = ? GROUP BY r.user_slug, u.name ORDER BY u.name"
        ).bind(id).all();
        return json({
          id, name: row.name, park: row.park,
          riders: results,
          rides: results.reduce((a, r) => a + r.rides, 0),
        });
      }

      // delete a coaster — refuses while anyone still has it
      //
      // A ride is a fact about a person, so this never cascades. If riders hold
      // the coaster the right move is /api/merge, which moves them onto the
      // surviving row; deleting would silently take credits off their count.
      // The 409 carries the breakdown so the UI can say exactly who.
      if (request.method === "DELETE" && cm) {
        const id = Number(cm[1]);
        const row = await env.DB.prepare("SELECT id, name, park FROM coasters WHERE id = ?").bind(id).first();
        if (!row) return err(404, "no such coaster");
        const { results } = await env.DB.prepare(
          "SELECT r.user_slug AS slug, u.name AS name, COUNT(*) AS rides " +
          "FROM rides r LEFT JOIN users u ON u.slug = r.user_slug " +
          "WHERE r.coaster_id = ? GROUP BY r.user_slug, u.name ORDER BY u.name"
        ).bind(id).all();
        const rides = results.reduce((a, r) => a + r.rides, 0);
        // The rule: a coaster riders hold is merged, not deleted — deleting
        // would take a credit off somebody. The one exception, ?dropRides=1: a
        // thing on the list that is not a roller coaster at all (Berserker and
        // Tiki Twirl at Great America — Carter, 2026-09-21), where the credit
        // was never a credit. Then the rides go with it, and the activity row
        // names every rider whose count just changed and by how much, because
        // that row is the only trace the rides leave.
        const drop = new URL(request.url).searchParams.get("dropRides") === "1";
        // Reject on an out-of-date review page must not delete a coaster that
        // has been approved since (2026-12-24).
        if (new URL(request.url).searchParams.get("review") === "1" &&
            await env.DB.prepare("SELECT 1 FROM rider_add_reviews WHERE coaster_id = ? AND decision = 'approve'").bind(id).first().catch(() => null)) {
          return err(409, "it has already been approved, so nothing was deleted. Reload the page");
        }
        if (results.length && !drop) {
          return json({
            error: results.length + " rider" + (results.length === 1 ? "" : "s") +
                   " still have this coaster — merge it instead of deleting it",
            riders: results,
            rides: rides,
          }, 409);
        }
        if (drop && results.length) {
          await archiveRiders(env, "delete " + id + " " + row.name, id);
          await env.DB.prepare("DELETE FROM rides WHERE coaster_id = ?").bind(id).run();
        }
        // Belt and braces: the guard above is a separate read, so re-assert it in
        // the statement itself rather than trusting nothing landed in between.
        const res = await env.DB.prepare(
          "DELETE FROM coasters WHERE id = ? AND id NOT IN (SELECT coaster_id FROM rides)"
        ).bind(id).run();
        if (!res.meta || res.meta.changes === 0) return err(409, "coaster is still in use");
        // Its former names go with it — an alias pointing at a deleted id would
        // resolve to nothing and quietly suppress the "not listed" warning. So
        // does every other row keyed by the id: a ranking of it, its place in a
        // category, a clone-group membership.
        await env.DB.prepare("DELETE FROM coaster_aliases WHERE coaster_id = ?").bind(id).run();
        for (const [table, col] of KEYED_BY_COASTER) {
          try { await env.DB.prepare("DELETE FROM " + table + " WHERE " + col + " = ?").bind(id).run(); }
          catch (e) { /* that table is not in this database yet */ }
        }
        await tidySameRide(env);
        const detail = { id: id, park: row.park };
        if (drop && results.length) {
          detail.riders = results.map((r) => ({ slug: r.slug, name: r.name, rides: r.rides }));
          detail.rides = rides;
        }
        await recordActivity(env, "coaster_deleted", { subject: row.name, detail: detail });
        return afterWrite(ctx, env, request, json({
          ok: true, deleted: id, name: row.name, park: row.park,
          dropped: drop && results.length ? { riders: results.length, rides: rides } : null,
        }));
      }

      // merge coaster `from` into `to` (repoints every ride, deletes `from`)
      if (request.method === "POST" && path === "/api/merge") {
        const body = await request.json();
        // Numbers, always. SQLite compares a text '137' against an INTEGER
        // column happily enough, so a caller passing ids as strings merged
        // correctly — and then the activity row recorded them as strings,
        // where json_extract hands back text that does not compare equal to an
        // integer id. That is what made the merge unrecoverable for
        // migrations/018, which had to find the survivor by reading that row
        // back. The record is the only trace a merge leaves; it gets one shape.
        const from = Number(body && body.from), to = Number(body && body.to);
        if (!Number.isInteger(from) || !Number.isInteger(to) || !from || !to || from === to) {
          return err(400, "need distinct from/to");
        }
        // The disappearing row's name is a former name of the survivor, and any
        // alias it already carried has to come with it — otherwise merging a
        // coaster silently throws away everything it was ever called.
        const src = await env.DB.prepare("SELECT name, park FROM coasters WHERE id = ?").bind(from).first();

        // Fill the survivor's GAPS from the row that is about to go, the way a
        // park merge already fills its survivor's coordinates.
        //
        // Without this a merge is a spec-shredder, and it does its worst in the
        // case people actually merge: a ride that was rethemed exists twice,
        // once as the old row with every number filled in and once as a stub
        // somebody typed the new name into. Merging the old into the new — the
        // right way round, because the new name is the one that stays — deleted
        // all of it. Carter merged Goliath (Six Flags Fiesta Texas, a B&M
        // Invert with its full specs) into Chupacabra and Chupacabra was left
        // with nothing but "Steel". (2026-09-20.)
        //
        // COALESCE only ever fills a NULL, so nothing the survivor already says
        // about itself is touched, and `name` and `park` are not in the list:
        // the survivor's identity is the whole point of choosing it.
        const MERGE_FILLS = ["type", "manu", "model", "h", "s", "l", "inv", "dur",
                             "laps", "yr", "opened", "openedPrec", "closed", "closedPrec"];
        const fills = MERGE_FILLS.map(
          (c) => c + " = COALESCE(" + c + ", (SELECT " + c + " FROM coasters WHERE id = ?1))"
        ).join(", ");

        await archiveRiders(env, "merge " + from + " into " + to, from);

        // A ride with a year or month (`about`) is a real one, never a double.
        const bare = await hasAbout(env) ? " AND about IS NULL" : "";
        const batch = [
          env.DB.prepare("UPDATE coasters SET " + fills + " WHERE id = ?2").bind(from, to),
          // A rider with undated rides on both rows has the same rides typed
          // twice, so they keep the LARGER of the two counts: as many of the
          // disappearing row's undated rides go as the survivor already has, and
          // the rest move over (2026-12-24: "make sure no data is lost"). ONLY
          // these two coasters: this once swept every duplicate undated ride on
          // the site, and each merge wiped everybody's counts.
          env.DB.prepare(
            "DELETE FROM rides WHERE id IN (SELECT x.id FROM (SELECT id, user_slug, " +
            "ROW_NUMBER() OVER (PARTITION BY user_slug ORDER BY id) n FROM rides WHERE d IS NULL" + bare + " AND coaster_id = ?1) x " +
            "WHERE x.n <= (SELECT COUNT(*) FROM rides k WHERE k.coaster_id = ?2 AND k.d IS NULL" + bare.replace("about", "k.about") + " AND k.user_slug = x.user_slug))"
          ).bind(from, to),
          env.DB.prepare("UPDATE rides SET coaster_id = ? WHERE coaster_id = ?").bind(to, from),
          env.DB.prepare("UPDATE OR IGNORE coaster_aliases SET coaster_id = ? WHERE coaster_id = ?").bind(to, from),
          env.DB.prepare("DELETE FROM coaster_aliases WHERE coaster_id = ?").bind(from),
          env.DB.prepare("DELETE FROM coasters WHERE id = ?").bind(from),
        ];
        // alias:false = the name was a rider's typo or duplicate, never a name
        // the ride had (the Sources review's Merge, 2026-12-23).
        const rec = src && body.alias !== false && recordAlias(env, to, src.name, "merge");
        if (rec) batch.unshift(rec);
        await env.DB.batch(batch);

        // Everything else keyed by the coaster that just disappeared.
        //
        // The merge moved the rides and the aliases and nothing else, so a
        // merged coaster silently fell out of its category and out of every
        // ranking holding it. Carter merged Goliath (Fiesta Texas) into
        // Chupacabra and the Batman clones category was left showing "#137" —
        // an id with no coaster behind it — while Chupacabra inherited
        // nothing. (2026-09-20.) Rankings were worse and quieter: the row
        // survives pointing at an id nothing can resolve, so the ride just
        // stops appearing in the list.
        //
        // UPDATE OR IGNORE, then DELETE, one table at a time. OR IGNORE is
        // what decides a collision: the survivor may already be in a category
        // or already ranked by that rider, and then ITS row wins and the dead
        // one is dropped rather than the update failing. Each table gets its
        // own try because several of them belong to migrations a database may
        // not have run yet, and a merge must not fail over a table that is not
        // there.
        for (const [table, col] of KEYED_BY_COASTER) {
          try {
            await env.DB.batch([
              env.DB.prepare("UPDATE OR IGNORE " + table + " SET " + col + " = ? WHERE " + col + " = ?")
                .bind(to, from),
              env.DB.prepare("DELETE FROM " + table + " WHERE " + col + " = ?").bind(from),
            ]);
          } catch (e) { /* that table is not in this database yet */ }
        }
        await tidySameRide(env, from, to);
        const dst = await env.DB.prepare("SELECT name, park FROM coasters WHERE id = ?").bind(to).first();
        await recordActivity(env, "coaster_merged", {
          subject: dst ? dst.name : null,
          // The surviving coaster's park, falling back to the one that was
          // merged away — read before the delete, while its row still existed.
          detail: { from: from, to: to, fromName: src ? src.name : null,
                    park: (dst && dst.park) || (src && src.park) || null },
        });
        return afterWrite(ctx, env, request, json({ ok: true }));
      }

      // every park referenced by a coaster, with coords (null = not on the map yet) + coaster count
      // ---- triage -------------------------------------------------------
      //
      // Which coasters have been LOOKED AT and deliberately left out of every
      // category. With clone_members, that is enough to split the whole
      // database three ways — in a category, set aside, not looked at — and
      // the third one is the work queue. A coaster added tomorrow lands there
      // by doing nothing, which is the point.
      if (request.method === "GET" && path === "/api/admin/categories/skipped") {
        try {
          const { results } = await env.DB.prepare(
            "SELECT coaster FROM category_skipped").all();
          return json({ ids: results.map((r) => r.coaster) });
        } catch (e) {
          // Before the migration: nothing is set aside, which is true, and the
          // page still works — it just shows a longer queue.
          return json({ ids: [], need: "015-category-triage.sql" });
        }
      }

      if (request.method === "POST" && path === "/api/admin/categories/skipped") {
        const b = await request.json();
        const ids = Array.from(new Set((Array.isArray(b && b.ids) ? b.ids : [])
          .map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0))).slice(0, 500);
        if (!ids.length) return err(400, "which coasters?");
        const marks = ids.map(() => "?").join(",");
        try {
          if (b && b.on === false) {
            await env.DB.prepare(
              "DELETE FROM category_skipped WHERE coaster IN (" + marks + ")").bind(...ids).run();
          } else {
            await env.DB.batch(ids.map((id) => env.DB.prepare(
              "INSERT OR REPLACE INTO category_skipped (coaster,at) VALUES (?,datetime('now'))")
              .bind(id)));
          }
        } catch (e) {
          return err(503, "run migrations/015-category-triage.sql first");
        }
        return json({ ok: true, n: ids.length, on: !(b && b.on === false) });
      }

      // ---- models -------------------------------------------------------
      //
      // Every distinct `model` with how many coasters carry it and which makers
      // build it. A model is free text typed into /add and /edit, so "SLC",
      // "Suspended Looping Coaster" and "Vekoma SLC" are three strings for one
      // thing — which matters twice over now: the shared list reads worse for
      // it, and a category is far easier to assemble by filtering on a model
      // that means what it says.
      if (request.method === "GET" && path === "/api/admin/models") {
        const { results } = await env.DB.prepare(
          "SELECT model, COUNT(*) AS n, COUNT(DISTINCT manu) AS makers, " +
          "  MIN(manu) AS manu, SUM(CASE WHEN closed IS NOT NULL THEN 1 ELSE 0 END) AS gone " +
          "FROM coasters WHERE model IS NOT NULL AND TRIM(model) <> '' " +
          "GROUP BY model ORDER BY n DESC, model"
        ).all();
        const blank = await env.DB.prepare(
          "SELECT COUNT(*) AS n FROM coasters WHERE model IS NULL OR TRIM(model) = ''"
        ).first();
        return json({ models: results, blank: (blank && blank.n) || 0 });
      }

      // The models queue's other answer: "I looked at this one and there is no
      // model to give it". Same shape and the same reasoning as
      // category_skipped above — a table of decisions, so a coaster added
      // tomorrow is in the queue by doing nothing, and one that is given a
      // model later leaves it without anything having to tidy up.
      if (request.method === "GET" && path === "/api/admin/models/skipped") {
        try {
          const { results } = await env.DB.prepare(
            "SELECT coaster FROM model_skipped").all();
          return json({ ids: results.map((r) => r.coaster) });
        } catch (e) {
          // Before the migration: nothing is set aside, which is true, and the
          // pane still works — the queue is just longer than it needs to be.
          return json({ ids: [], need: "017-model-triage.sql" });
        }
      }

      if (request.method === "POST" && path === "/api/admin/models/skipped") {
        const b = await request.json();
        const ids = Array.from(new Set((Array.isArray(b && b.ids) ? b.ids : [])
          .map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0))).slice(0, 500);
        if (!ids.length) return err(400, "which coasters?");
        const marks = ids.map(() => "?").join(",");
        try {
          if (b && b.on === false) {
            await env.DB.prepare(
              "DELETE FROM model_skipped WHERE coaster IN (" + marks + ")").bind(...ids).run();
          } else {
            await env.DB.batch(ids.map((id) => env.DB.prepare(
              "INSERT OR REPLACE INTO model_skipped (coaster,at) VALUES (?,datetime('now'))")
              .bind(id)));
          }
        } catch (e) {
          return err(503, "run migrations/017-model-triage.sql first");
        }
        return json({ ok: true, n: ids.length, on: !(b && b.on === false) });
      }

      // Rename one model, or merge it into another by renaming it to a name
      // that already exists. One statement either way — the only difference is
      // whether the target was already there, which is what the answer says.
      if (request.method === "POST" && path === "/api/admin/models/rename") {
        const b = await request.json();
        const from = String(b && b.from || "").trim();
        const to = String(b && b.to || "").trim().replace(/\s+/g, " ").slice(0, 60);
        if (!from) return err(400, "which model?");
        if (!to) return err(400, "a model needs a name");
        if (from === to) return err(400, "that is the name it already has");
        const had = await env.DB.prepare(
          "SELECT COUNT(*) AS n FROM coasters WHERE model = ?").bind(from).first();
        if (!had || !had.n) return err(404, "no coaster carries that model");
        const into = await env.DB.prepare(
          "SELECT COUNT(*) AS n FROM coasters WHERE model = ?").bind(to).first();
        const merged = !!(into && into.n);
        await env.DB.prepare("UPDATE coasters SET model = ? WHERE model = ?").bind(to, from).run();
        await recordActivity(env, merged ? "model_merged" : "model_renamed",
          { subject: to, n: had.n, detail: { from: from } });
        return afterWrite(ctx, env, request, json({ ok: true, from, to, moved: had.n, merged,
                                           total: had.n + ((into && into.n) || 0) }));
      }

      // Move a handful of coasters onto a model, rather than the whole string
      // at once.
      //
      // Rename above answers "every carrier of this name is the same thing and
      // should move together". This is the other half, and it is the bigger
      // half: the three Boomerangs somebody typed as "Vekoma Boomerang" while
      // the other ten say "Boomerang", and the 545 coasters carrying no model
      // at all, which can only ever be sorted a handful at a time. Same UPDATE,
      // a different WHERE.
      if (request.method === "POST" && path === "/api/admin/models/assign") {
        const b = await request.json();
        const ids = Array.from(new Set((Array.isArray(b && b.ids) ? b.ids : [])
          .map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0))).slice(0, 500);
        if (!ids.length) return err(400, "which coasters?");
        // An empty model is a real answer — "that is not a model, take it off"
        // — and it is stored as NULL rather than as a blank string: every read
        // tests `IS NULL OR TRIM(model) = ''` and there is no reason to keep
        // both shapes in the column.
        //
        // But it has to be ASKED for. A caller that sends the name under the
        // wrong key, or forgets the field, is not saying "erase it", and this
        // read that as a wipe: /edit's split-by-maker posted `to` instead of
        // `model` and took the model off thirteen Arrow coasters while
        // reporting a successful split. An empty model without `clear` is a
        // 400 now, so that mistake cannot be silent.
        const to = String((b && b.model) || "").trim().replace(/\s+/g, " ").slice(0, 60);
        if (!to && !(b && b.clear === true)) {
          return err(400, "no model given — pass clear:true to take the model off instead");
        }
        // The maker, optionally, in the same write. 544 of the 545 rides
        // carrying no model carry no manufacturer either — they are rows
        // nobody has filled in yet rather than rows missing one field — and
        // Carter is filling both in one pass (2026-09-20: "prob will do
        // manufacturer & model then maybe second pass at a later date to do
        // actual stats"). Two calls per ride would mean two feed rows and two
        // chances to half-save a ride.
        //
        // Only ever SET, never cleared: an empty box is "I am not saying
        // anything about the maker", not "delete what is there". Taking a
        // maker off is the Coasters tab's job, where it is the thing you are
        // looking at.
        const manu = String((b && b.manu) || "").trim().replace(/\s+/g, " ").slice(0, 60);
        const marks = ids.map(() => "?").join(",");
        const had = await env.DB.prepare(
          "SELECT COUNT(*) AS n FROM coasters WHERE id IN (" + marks + ")").bind(...ids).first();
        if (!had || !had.n) return err(404, "no such coaster");
        // What is about to CHANGE, not what was asked for: ticking a row that
        // already carries the model is the normal way to use a list like this,
        // and counting it as moved would make the answer a lie.
        const diff = await env.DB.prepare(
          "SELECT COUNT(*) AS n FROM coasters WHERE id IN (" + marks + ") " +
          "AND COALESCE(model,'') <> ?").bind(...ids, to).first();
        const into = to ? await env.DB.prepare(
          "SELECT COUNT(*) AS n FROM coasters WHERE model = ?").bind(to).first() : null;
        // The name they came off, for the feed — but only when they all came
        // off the SAME one. Half a dozen models collapsing into one has no
        // "from" to name, and inventing one would be wrong.
        const { results: were } = await env.DB.prepare(
          "SELECT DISTINCT COALESCE(model,'') AS m FROM coasters WHERE id IN (" + marks + ")")
          .bind(...ids).all();
        const from = were.length === 1 ? (were[0].m || null) : null;
        await env.DB.prepare(
          "UPDATE coasters SET model = ?" + (manu ? ", manu = ?" : "") +
          " WHERE id IN (" + marks + ")")
          .bind(...(manu ? [to || null, manu] : [to || null]), ...ids).run();
        const moved = (diff && diff.n) || 0;
        const already = (into && into.n) || 0;
        // Nothing changed — every row already carried it. No feed line for a
        // no-op, and no repo-dispatch either; the answer still says what it
        // found.
        if (moved || manu) {
          await recordActivity(env, "model_assigned", {
            subject: to || null, n: moved,
            detail: { from: from, to: to || null, ids: ids, manu: manu || null,
                    created: !!to && !already },
          });
        }
        // A maker written on its own is still a change worth flushing, even
        // when every ride already carried the model.
        const touched = moved || (manu ? had.n : 0);
        const out = json({ ok: true, model: to || null, manu: manu || null, picked: had.n,
                           moved: moved, created: !!to && !already,
                           total: to ? already + moved : 0 });
        return touched ? afterWrite(ctx, env, request, out) : out;
      }

      // Rename a park, and every coaster standing in it, in one move.
      //
      // Before this there was no such thing as renaming a park: you edited each
      // of its coasters by hand, and nothing recorded that the two names were
      // the same place. So /add would offer to create the park again under its
      // old name, and any URL carrying that name became a dead end. This writes
      // the former name into park_aliases the same way a coaster rename writes
      // one into coaster_aliases, which is what keeps /park/<park> and
      // /park/<park>/<coaster> resolving for both spellings — see findPark and
      // findCoaster in app.js.
      //
      // Modelled on /api/admin/models/rename above, including that renaming
      // ONTO a name that already exists is a merge and is allowed: two
      // spellings of one park is exactly the mess this is for. It says so in
      // the answer, because a merge does not come back by renaming in reverse.
      if (request.method === "POST" && path === "/api/admin/parks/rename") {
        const b = await request.json();
        const from = String(b && b.from || "").trim();
        const to = String(b && b.to || "").trim().replace(/\s+/g, " ").slice(0, 120);
        if (!from) return err(400, "which park?");
        if (!to) return err(400, "a park needs a name");
        if (from === to) return err(400, "that is the name it already has");

        // A park can exist as a row in `parks` with nothing standing in it yet,
        // or as a name on coasters with no row of its own. Either is renameable;
        // neither is a 404 on its own.
        const had = await env.DB.prepare(
          "SELECT COUNT(*) AS n FROM coasters WHERE park = ?").bind(from).first();
        const row = await env.DB.prepare("SELECT name FROM parks WHERE name = ?").bind(from).first();
        if ((!had || !had.n) && !row) return err(404, "no such park");

        const into = await env.DB.prepare(
          "SELECT COUNT(*) AS n FROM coasters WHERE park = ?").bind(to).first();
        const target = await env.DB.prepare("SELECT name FROM parks WHERE name = ?").bind(to).first();
        const merged = !!(into && into.n) || !!target;

        // The parks row first. Merging keeps the surviving row but fills any gap
        // in it from the one going away — a park being merged INTO may be the
        // one that never got geocoded, and dropping the other's coordinates
        // would quietly lose them.
        if (target && row) {
          await env.DB.prepare(
            "UPDATE parks SET lat = COALESCE(lat, (SELECT lat FROM parks WHERE name = ?1)), " +
            "lon = COALESCE(lon, (SELECT lon FROM parks WHERE name = ?1)), " +
            "region = COALESCE(region, (SELECT region FROM parks WHERE name = ?1)) " +
            "WHERE name = ?2").bind(from, to).run();
          try {
            await env.DB.prepare("UPDATE parks SET city = COALESCE(city, (SELECT city FROM parks WHERE name = ?1)) WHERE name = ?2").bind(from, to).run();
          } catch (e) { /* no city column before migration 515 */ }
          await env.DB.prepare("DELETE FROM parks WHERE name = ?").bind(from).run();
        } else if (row) {
          await env.DB.prepare("UPDATE parks SET name = ? WHERE name = ?").bind(to, from).run();
        }
        await env.DB.prepare("UPDATE coasters SET park = ? WHERE park = ?").bind(to, from).run();

        // Then the aliases, in one batch:
        //  - every former name the old park answered to now points at the new
        //    one, because an alias aimed at a park that no longer exists is a
        //    dead end;
        //  - the old name itself becomes a former name, guarded rather than
        //    INSERT OR IGNOREd because these tables carry no unique constraint
        //    before migrations/016;
        //  - and a name that has become current again stops being a former one,
        //    the same undo a coaster rename does for an A->B->A round trip.
        await env.DB.batch([
          env.DB.prepare("UPDATE park_aliases SET park = ? WHERE park = ?").bind(to, from),
          env.DB.prepare(
            "INSERT INTO park_aliases (park, former_name) SELECT ?1, ?2 WHERE NOT EXISTS " +
            "(SELECT 1 FROM park_aliases WHERE park = ?1 AND former_name = ?2)").bind(to, from),
          env.DB.prepare("DELETE FROM park_aliases WHERE park = ?1 AND former_name = ?1").bind(to),
          env.DB.prepare(
            "DELETE FROM park_aliases WHERE rowid NOT IN " +
            "(SELECT MIN(rowid) FROM park_aliases GROUP BY park, former_name)"),
        ]);
        // An operator's fairs follow it to its new name (none before 299 ran).
        try { await env.DB.prepare("UPDATE OR IGNORE fair_events SET operator = ? WHERE operator = ?").bind(to, from).run(); } catch (e) { /* table not there yet */ }
        try { await env.DB.prepare("UPDATE OR IGNORE visit_fairs SET operator = ? WHERE operator = ?").bind(to, from).run(); } catch (e) { /* before 695 */ }

        await recordActivity(env, merged ? "park_merged" : "park_renamed",
          { subject: to, n: (had && had.n) || 0, detail: { from: from } });
        return afterWrite(ctx, env, request, json({ ok: true, from, to, moved: (had && had.n) || 0, merged,
                                           total: ((had && had.n) || 0) + ((into && into.n) || 0) }));
      }

      if (request.method === "GET" && path === "/api/parks-all") {
        const list = city => env.DB.prepare(
          "SELECT c.park AS name, p.lat AS lat, p.lon AS lon, p.region AS region, " + city + "COUNT(*) AS coasters " +
          "FROM coasters c LEFT JOIN parks p ON p.name = c.park " +
          "WHERE c.park IS NOT NULL GROUP BY c.park ORDER BY c.park"
        ).all();
        // No city column before migration 515.
        const { results } = await list("p.city AS city, ").catch(() => list(""));
        return json({ parks: results });
      }
      // upsert a park's coordinates / region (used by the parks editor)
      if (request.method === "PUT" && path === "/api/park") {
        const b = await request.json();
        if (!b.name) return err(400, "need name");
        // An ordinary account may CREATE the park its new coaster needs, but not
        // touch one that is already on the map: /add sends a name and a region,
        // and a park that exists has both already. So for them the conflict is a
        // no-op rather than an update — nobody moves Cedar Point by adding a
        // coaster to it.
        //
        // For an admin: COALESCE, not a plain overwrite. Adding a park that
        // already exists must never blank its coordinates. The geocoder and the
        // parks editor still set values, they just cannot clear them from here.
        const mayEditExisting = adminOk(request, env, acct);
        await env.DB.prepare(
          "INSERT INTO parks (name,lat,lon,region) VALUES (?,?,?,?) " +
          (mayEditExisting
            ? "ON CONFLICT(name) DO UPDATE SET lat=COALESCE(excluded.lat,lat), " +
              "lon=COALESCE(excluded.lon,lon), region=COALESCE(excluded.region,region)"
            : "ON CONFLICT(name) DO NOTHING")
        ).bind(b.name, b.lat ?? null, b.lon ?? null, b.region ?? null).run();
        // The city is only a label, so unlike the rest an admin can blank it.
        if (mayEditExisting && b.city !== undefined) {
          try {
            await env.DB.prepare("UPDATE parks SET city = ? WHERE name = ?").bind(String(b.city || "").trim().slice(0, 80) || null, b.name).run();
          } catch (e) { return err(503, "City names need migrations/515-park-cities.sql"); }
        }
        return afterWrite(ctx, env, request, json({ ok: true }));
      }

      return err(404, "no such endpoint");
    } catch (e) {
      // The database too busy: a shared list goes out as it last was, not as an error.
      if (request.method === "GET" && EDGE_CACHED[path]) {
        const last = await edgeLast(request);
        if (last) return last;
      }
      return err(500, String(e && e.message || e));
    }
  }
};
