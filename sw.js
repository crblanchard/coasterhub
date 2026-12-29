/* Coaster Hub's service worker: the pages you have opened still work with no
 * signal (Carter, 2026-10-30, idea 8 — a park is where the signal goes).
 *
 * NETWORK FIRST for pages and for your own data. A copy is kept of every page,
 * script, style sheet and API answer the site sends, but for those it is only
 * used when the network fails, or hangs for 6 seconds with a copy on hand.
 * Two exceptions, for speed (2026-10-31): files with ?v= come straight from
 * the copy (that address never changes), and the big shared lists below are
 * shown from the copy while a fresh one loads for next time.
 *
 * Never kept: anything but GET, other sites, the admin API and sign-in calls
 * (except /api/auth/me, which says who you are on the offline page).
 * Bump CACHE to throw every saved copy away.
 */
var CACHE = "ch-1";
var OFFLINE = "/offline";
var WAIT = 6000, WAIT_PAGE = 2500;   // a page itself gives up on a bad signal sooner (2026-12-28)

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.add(OFFLINE); }));
  self.skipWaiting();
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () {
    // The packed lists took their place (2026-12-28): 5 MB of dead weight on a phone.
    return caches.open(CACHE).then(function (c) { return Promise.all([c.delete("/api/rides-all"), c.delete("/api/coasters")]); }).catch(function () {});
  }).then(function () { return self.clients.claim(); }));
});

function keep(req) {
  var u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== self.location.origin) return false;
  if (u.pathname === "/sw.js") return false;
  // ?fresh=1: the network or nothing. /import adds on top of this answer, so an old
  // copy after a slow or lost save would add the same rides twice (2026-12-26).
  if (u.searchParams.has("fresh")) return false;
  if (u.pathname.indexOf("/api/") === 0) return !/^\/api\/(admin|auth\/(?!me$))/.test(u.pathname);
  return true;
}

// Speed (2026-10-31: "it doesn't feel like a native app when every time you
// navigate through the menu bar it pulls up a basically blank page").
//
// A file whose address carries ?v= never changes at that address (CLAUDE.md:
// the ?v= is bumped with every edit), so it is served from the saved copy
// with no network at all.
function versioned(req) {
  var u = new URL(req.url);
  return u.origin === self.location.origin && u.searchParams.has("v");
}
// The big shared lists every tab waits on: shown from the saved copy at once
// and refreshed behind it, so the next page has the new one. A request made
// with cache:"no-store" — app.js asks that way for a while after you change
// something (wroteLately) — skips this and waits for the network.
// Since the same evening, also each rider's rides, ranking, follows and
// categories, who has ridden a coaster or park, and the feed: every page
// draws from the saved copy at once instead of "freezing for a sec" (Carter,
// 2026-10-31). Someone else's change shows one page view later; your own
// never lags, because for ten minutes after a write you read no-store.
// Not /api/users or /api/user/<slug> (names and pictures, read live), nor
// /api/auth/*.
// Not /api/follows/<slug> either: its answer says who is LOOKING (me, you),
// and a saved copy from an earlier visit hid the Follow button on a profile's
// first open until a reload (Carter, 2026-10-31).
var SHARED = /^\/api\/(coasters|coasters-packed|parks|summary|rankings-all|rides-all|rides-packed|activity|park-days|rank-snapshot|coaster-riders|park-riders|(rides|rankings|categories)\/[^\/]+)$/;
function sharedList(req) {
  var u = new URL(req.url);
  return u.origin === self.location.origin && SHARED.test(u.pathname) && req.cache !== "no-store" && req.cache !== "no-cache";
}
function save(req, res) {
  if (res && res.ok && res.type === "basic") {
    var copy = res.clone();
    caches.open(CACHE).then(function (c) {
      // Stamped with when it was saved, so a shared list can tell a copy from
      // a minute ago from one left over from last week (see FRESH below).
      return copy.blob().then(function (body) {
        var h = new Headers(copy.headers); h.set("x-sw-saved", String(Date.now()));
        return c.put(req, new Response(body, { status: copy.status, statusText: copy.statusText, headers: h }));
      });
    }).catch(function () {});
  }
  return res;
}
// A saved copy older than this is not shown at once: the page waits up to
// WAIT_STALE for the live answer and uses the copy only if that is slow.
// Without it a profile opened once a week showed last week's numbers — Max's
// "Top ten · all 79" with 101 ranked (Carter, 2026-11-02) — because the fresh
// answer only ever reached the NEXT visit.
// 2026-12-28 (Carter: "I want it to be zippy quick zoom zoom"): a page asks for its lists in
// turn, so 1.5 seconds each was most of a slow refresh. Half a second for a copy from the
// last day, the full wait only past that; and the coaster and park lists, which change by a
// few rows (app.js asks again itself when a log names a coaster it lacks), none within a day.
var FRESH = 5 * 60 * 1000, DAY = 24 * 60 * 60 * 1000, WAIT_STALE = 1500, WAIT_TODAY = 500;
// The rankings are the one list people hold up next to each other, so a copy over an hour old
// waits longer for the real one (Carter, 2026-12-29: two riders saw different top tens).
var RANKS = /^\/api\/rankings-all$/, HOUR = 60 * 60 * 1000, WAIT_RANKS = 6000;
var SLOW_LISTS = /^\/api\/(coasters-packed|coasters|parks)$/;
function age(hit) {
  var t = Number(hit && hit.headers.get("x-sw-saved"));
  return t ? Date.now() - t : Infinity;
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (!keep(req)) return;
  if (versioned(req)) {
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        save(req, res);
        // The file's older versions are dead weight now: drop them.
        var u = new URL(req.url);
        caches.open(CACHE).then(function (c) { return c.keys().then(function (ks) {
          ks.forEach(function (k) {
            var o = new URL(k.url);
            if (o.pathname === u.pathname && o.search !== u.search) c.delete(k);
          });
        }); }).catch(function () {});
        return res;
      });
    }));
    return;
  }
  if (sharedList(req)) {
    var fresh = fetch(req).then(function (res) { return save(req, res); });
    e.waitUntil(fresh.catch(function () {}));
    e.respondWith(caches.match(req, { ignoreVary: true }).then(function (hit) {
      if (!hit) return fresh;
      var old = age(hit);
      if (old < FRESH || (old < DAY && SLOW_LISTS.test(new URL(req.url).pathname))) return hit;
      return Promise.race([
        fresh.then(function (res) { return res.ok ? res : hit; }, function () { return hit; }),
        new Promise(function (r) { setTimeout(function () { r(hit); }, old > HOUR && RANKS.test(new URL(req.url).pathname) ? WAIT_RANKS : old < DAY ? WAIT_TODAY : WAIT_STALE); }),
      ]);
    }));
    return;
  }
  e.respondWith(new Promise(function (resolve) {
    var done = false;
    var finish = function (r) { if (!done) { done = true; resolve(r); } };
    var fallback = function () {
      return caches.match(req, { ignoreVary: true }).then(function (hit) {
        return hit || (req.mode === "navigate" ? caches.match(OFFLINE) : Response.error());
      });
    };
    var timer = setTimeout(function () {
      caches.match(req, { ignoreVary: true }).then(function (hit) { if (hit) finish(hit); });
    }, req.mode === "navigate" ? WAIT_PAGE : WAIT);
    fetch(req).then(function (res) {
      if (res.ok && res.type === "basic") {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { return c.put(req, copy); }).catch(function () {});
      }
      clearTimeout(timer); finish(res);
    }).catch(function () {
      clearTimeout(timer);
      // A page fetch can fail for a reason that is not "no signal" — the app's
      // web view interrupting a load on Back, a blip between cell towers —
      // and "No signal" over a page that was one retry away was showing up
      // mid-browse (Carter, 2026-10-31). Pages get one more try first.
      if (req.mode !== "navigate") { fallback().then(finish); return; }
      fetch(req).then(finish, function () { fallback().then(finish); });
    });
  }));
});
