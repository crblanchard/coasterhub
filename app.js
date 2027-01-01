/* Coaster Hub — shared data engine.
   Loads normalized JSON (coasters + parks + a user's data) and computes
   every stat the site shows. Pure computeStats() is Node-testable.

   Every rider has ONE shape — a list of rides, each with an optional date:

     {user, rides:[{c:"id", d:"YYYY-MM-DD"}, ...]}   // d null = date unknown

   That single shape covers both ways of using the site. Ticking coasters off a
   list leaves one undated row each; logging a park day leaves one dated row per
   lap. Most riders end up with a mix, and the difference is only how much
   detail a given row carries — not a different kind of account.

   The engine reads three INDEPENDENT capabilities off that data and flags each,
   so the UI shows only what is actually supported and dashboards otherwise look
   the same (richer data just adds panels):
     • firstDates  — some rows are dated -> timeline (cumulative + new-per-year)
     • rideCounts  — a reride exists    -> total rides, most-ridden, reride distance
     • activity    — both of the above   -> calendar heatmap, rides-per-year, biggest days
   None of them is stored; each turns itself on as a rider logs more.
   (Legacy: computeStats may also be called with a bare rides array.) */
(function (global) {
  // Smooth scrolling (style.css html.smoothok) switches on only after the page
  // has loaded and the browser has put the scroll back where it was, and
  // off again whenever a page is shown from the back/forward cache, so Back
  // lands in place instead of gliding there (Carter, 2026-11-26).
  if (typeof document !== "undefined" && typeof window !== "undefined") {
    // Country flags on Windows: style.css .winflags.
    if (/Windows/.test(navigator.userAgent)) document.documentElement.classList.add("winflags");
    var smoothOn = function () { setTimeout(function () { document.documentElement.classList.add("smoothok"); }, 700); };
    if (document.readyState === "complete") smoothOn(); else window.addEventListener("load", smoothOn);
    window.addEventListener("pageshow", function (e) { if (e.persisted) { document.documentElement.classList.remove("smoothok"); smoothOn(); } });
    window.addEventListener("pagehide", function () { document.documentElement.classList.remove("smoothok"); });
  }

  // The time-of-day sky on every page's band (Carter, 2026-11-26: "make every
  // page consistent with the time of day color that's on the homepage"). The
  // colour only: Home keeps the seasonal touches (and its fright/frost skies).
  // Sets --skyl and --skyd on <html> (style.css reads them in every .hero rule)
  // and remembers them for the head script, which puts them on before paint.
  // Home's own sky script (index.html) uses skyNow and sunTimes from here.
  var CHSky = (function () {
    var FROZEN = true;   // see skyNow
    var SKIES = {
      sunrise:  '#8fb6e3 0%,#f3c7a8 62%,#fde3c3 100%',
      day:      '#86c6f2 0%,#c4e4fa 58%,#fbe3c4 100%',
      golden:   '#e9a85c 0%,#f6cf8e 55%,#fde8bf 100%',
      twilight: '#6f86ab 0%,#9fb0cb 56%,#d8cbc4 100%',
      frost:    '#c9d6e2 0%,#e3eaf0 60%,#f3f5f7 100%',
      predawn:  '#0c1838 0%,#2b2f63 60%,#9c5a74 100%',
      deep:     '#0a1630 0%,#132a52 62%,#1e3a66 100%',
      dusk:     '#26285e 0%,#7b4a8c 58%,#ee8a5c 100%',
      night:    '#070b22 0%,#0d1233 62%,#1d1a45 100%',
      fright:   '#140b24 0%,#3b1748 55%,#d9601c 100%'
    };
    // Sunrise and sunset in local clock hours, from the standard sunrise
    // equation. Where you are comes without asking: longitude from your time
    // zone's standard offset (15° an hour), latitude a typical one for its
    // region. Within half an hour or so, which is all a sky needs.
    function sunTimes(d) {
      var y = d.getFullYear(), std = Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset());
      var lon = -std / 4, tz = "";
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
      var lat = /^Australia|^Pacific\/(Auckland|Chatham)|^America\/(Argentina|Sao_Paulo|Santiago|Montevideo)|^Africa\/(Johannesburg|Maputo)/.test(tz) ? -34
              : /^Europe|^Atlantic\/Reykjavik/.test(tz) ? 50 : /^Asia/.test(tz) ? 33 : /^Africa/.test(tz) ? 8 : 38;
      var rad = Math.PI / 180, n = Math.round((d.getTime() / 86400000 + 2440587.5) - 2451545 + 0.0008);
      var J = n - lon / 360, M = (357.5291 + 0.98560028 * J) % 360;
      var C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
      var L = (M + C + 282.9372) % 360, Jt = 2451545 + J + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
      var dec = Math.asin(Math.sin(L * rad) * Math.sin(23.44 * rad));
      var cw = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
      cw = Math.max(-1, Math.min(1, cw));
      var w = Math.acos(cw) / rad;
      var hrs = function (jd) { var t = new Date((jd - 2440587.5) * 86400000); return t.getHours() + t.getMinutes() / 60; };
      return { rise: hrs(Jt - w / 360), set: hrs(Jt + w / 360) };
    }
    // The sky for now in one theme family: day mode runs sunrise, day, golden
    // hour and twilight; night mode pre-dawn, deep blue, dusk and night.
    // ?sky= previews one on any page.
    function skyNow(light, now) {
      now = now || new Date();
      var q = null; try { q = new URLSearchParams(location.search).get("sky"); } catch (e) {}
      if (q && SKIES[q]) return q;
      // Paused: one sky in each theme, and no seasonal touches on Home
      // (Carter, 2026-11-30: for App Store review the app should look like its
      // screenshots; "want to bring it back soon"). FROZEN = false brings back
      // the time of day and the seasons; ?sky= still previews any of them.
      if (FROZEN) return light ? "day" : "night";
      var h = now.getHours() + now.getMinutes() / 60, sun = sunTimes(now), rise = sun.rise, set = sun.set;
      if (light) return h >= rise - 0.5 && h < rise + 1.5 ? "sunrise" : h >= rise + 1.5 && h < set - 1.5 ? "day" : h >= set - 1.5 && h < set + 0.33 ? "golden" : "twilight";
      return h >= rise - 1 && h < rise + 1 ? "predawn" : h >= rise + 1 && h < set - 1 ? "deep" : h >= set - 1 && h < set + 1 ? "dusk" : "night";
    }
    function grad(sky) { return "linear-gradient(180deg," + SKIES[sky] + ")"; }
    function apply() {
      var r = document.documentElement, l = skyNow(true), d = skyNow(false);
      r.style.setProperty("--skyl", grad(l));
      r.style.setProperty("--skyd", grad(d));
      r.setAttribute("data-skyl", l); r.setAttribute("data-skyd", d);
      try { window.localStorage.setItem("ch_sky", JSON.stringify({ t: Date.now(), l: l, d: d, gl: grad(l), gd: grad(d) })); } catch (e) {}
    }
    return { SKIES: SKIES, sunTimes: sunTimes, skyNow: skyNow, grad: grad, apply: apply, frozen: FROZEN };
  })();
  if (typeof document !== "undefined" && typeof window !== "undefined") {
    window.CHSky = CHSky;
    CHSky.apply();
    // Coming back to a tab later picks up the hour.
    document.addEventListener("visibilitychange", function () { if (!document.hidden) CHSky.apply(); });
  }
  "use strict";

  var US_STATES = new Set(["Alabama","Alaska","Arizona","Arkansas","California","Colorado",
    "Connecticut","Delaware","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa",
    "Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota",
    "Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey",
    "New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon",
    "Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah",
    "Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming",
    "Washington DC","District of Columbia","NorCal","SoCal"]);

  // A coaster's state is its park's, except at a park the line runs through:
  // Carowinds is filed under North Carolina, and these load in South Carolina
  // (Carter, 2026-12-29, by station). Id -> its own [region, town]. Anything that
  // asks where a COASTER is goes through regionOf, never parks[c.park].region.
  var SC = ["South Carolina, US", "Fort Mill"];
  var OWN_PLACE = { 592: SC, 595: SC, 598: SC, 600: SC, 602: SC, 604: SC, 605: SC, 1181: SC, 1241: SC };
  function regionOf(c, parks) {
    if (!c) return "";
    return OWN_PLACE[c.id] ? OWN_PLACE[c.id][0] : ((parks && parks[c.park]) || {}).region || "";
  }
  function townOf(c, parks) {
    return OWN_PLACE[c.id] ? OWN_PLACE[c.id][1] : ((parks && parks[c.park]) || {}).city || "";
  }

  function regionKind(reg) {
    if (reg === "NorCal" || reg === "SoCal") return ["state", "California"];
    // Standardized US locations from the Captain Coaster import: "<State>, US".
    var mUS = /^(.*),\s*US$/.exec(reg || "");
    if (mUS) return ["state", mUS[1]];
    // A bare state name is an old US region, except Georgia: parks.json uses
    // bare "Georgia" for the country (Tbilisi), and US parks say "Georgia, US".
    if (US_STATES.has(reg) && reg !== "Georgia") return ["state", reg];
    if (reg === "Abu Dhabi" || reg === "Dubai") return ["country", "United Arab Emirates"];
    if (reg === "US") return ["country", "United States"];   // a US showman whose state is unknown: no country of its own
    return ["country", reg];
  }

  function topN(counter, n, keyName, valName) {
    return Object.keys(counter)
      .map(function (k) { var o = {}; o[keyName] = k; o[valName] = counter[k]; return o; })
      .sort(function (a, b) { return b[valName] - a[valName]; })
      .slice(0, n);
  }

  // A coaster's credit key: a relocated ride's rows share one (`same`, from
  // /api/coasters — see migrations/023-same-ride.sql), every other coaster is
  // its own. Anything that counts credits or dedupes a list of coasters by
  // "is this the same ride" goes through this, never through the bare id.
  function rideKey(c) { return c ? (c.same || c.id) : null; }
  // The same, for one rider: old and new versions they count as one credit share a key
  // (`ones`, [[folded, kept]], from worker.js oneRows). `x` is their log or their stats.
  function foldKey(x) {
    var m = {};
    ((x && x.ones) || []).forEach(function (p) { m[p[0]] = p[1]; });
    return function (c) { var k = rideKey(c); return m[k] || k; };
  }
  // Every coaster by id as this rider counts it: an old version folded into the new one reads as
  // the new one (Carter, 2026-12-31: "default to new and show them all as rides on new in other
  // spots on the website"). It keeps its own id, so editing a ride still finds its row.
  function asCounted(byId, x) {
    ((x && x.ones) || []).forEach(function (p) { if (byId[p[0]] && byId[p[1]]) byId[p[0]] = Object.assign({}, byId[p[1]], { id: p[0] }); });
    return byId;
  }
  // rideKeys of every credit this rider has at least one UNDATED ride on, from
  // computeStats' output. Such a credit is never marked new on a dated day.
  function undatedKeys(s) {
    var by = (s && s.coastersById) || {}, m = {}, K = foldKey(s);
    ((s && s.rides) || []).forEach(function (r) { if (!r.d && !r.a && by[r.c]) m[K(by[r.c])] = 1; });
    return m;
  }
  // The row whose page a relocated ride lives on: its home. Every other coaster
  // is its own.
  function rideHome(coasters, c) {
    if (!c || !c.same || c.same === c.id) return c;
    for (var i = 0; i < coasters.length; i++) if (coasters[i].id === c.same) return coasters[i];
    return c;
  }
  // One row per ride per park (Carter, 2026-12-11: "for stuff like m&ds only
  // show one row for the same ride"). A ride that ran at one park under several
  // names (M&D's Cobra, Express, Space Coaster) is shown once: the running row,
  // else the latest. The kept row is a COPY carrying alsoIds / alsoNames, so a
  // credit on any of the names ticks it (see hasAny). Other parks' stops are
  // not touched: leaving a park is still a defunct ride there.
  function collapseSamePark(cs) {
    var groups = {}, order = [];
    cs.forEach(function (c) {
      var k = c.same ? c.same + "|" + c.park : "id" + c.id;
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(c);
    });
    var when = function (c) { return String(c.closed && c.closed !== "?" ? c.closed : c.opened || c.yr || ""); };
    return order.map(function (k) {
      var g = groups[k];
      if (g.length === 1) return g[0];
      var keep = g.filter(function (c) { return !c.closed; })[0]
        || g.slice().sort(function (a, b) { return when(b).localeCompare(when(a)); })[0];
      var rest = g.filter(function (c) { return c !== keep; });
      var out = {}; Object.keys(keep).forEach(function (p) { out[p] = keep[p]; });
      out.alsoIds = rest.map(function (c) { return c.id; });
      out.alsoNames = rest.map(function (c) { return c.name; });
      return out;
    });
  }
  // A rider's log entry for a (possibly collapsed) row: its own, else one of
  // the names it absorbed.
  function hasAny(mine, c) {
    if (!mine || !c) return null;
    if (mine[c.id]) return mine[c.id];
    var ids = c.alsoIds || [];
    for (var i = 0; i < ids.length; i++) if (mine[ids[i]]) return mine[ids[i]];
    return null;
  }
  // The other rows of c's relocated ride, oldest park first by opening date.
  function sameRideRows(coasters, c) {
    if (!c || !c.same) return [];
    return coasters.filter(function (x) { return x.same === c.same && x.id !== c.id; })
      .sort(function (a, b) { return String(a.opened || a.yr || "").localeCompare(String(b.opened || b.yr || "")); });
  }

  function yearOf(d) { return parseInt(String(d).slice(0, 4), 10); }

  function computeStats(coasters, parks, userInput) {
    var byId = {};
    coasters.forEach(function (c) { byId[c.id] = c; });
    asCounted(byId, userInput);
    // A relocated ride is one credit ridden in two places (023-same-ride.sql):
    // every count below is by CREDIT KEY — `same`, the set's home id, or the
    // coaster's own id. Where it was ridden (parks, regions, the day log) still
    // reads the row it was ridden at. `rep` is the row that stands for each
    // credit: the home if this rider rode it there, else the first they rode.
    var foldK = foldKey(userInput);
    function keyOf(id) { var c = byId[id]; return c ? foldK(c) : +id; }
    var rep = {}, placeCount = {}, places = {};

    // ---- Normalize any input into: a full dated log (if any), per-credit ride
    // counts (if known), a first-ridden date per credit (if known), the credit
    // set, and the three capability flags. ------------------------------------
    var abouts = [];         // the year or month of rides without a day
    var log = [];            // [{c,d}] — only present with a full dated ride log
    var creditCount = {};    // id -> number of rides (when counts are known)
    var firstRidden = {};    // id -> earliest date string ('YYYY' or 'YYYY-MM-DD')
    var creditSet = {};      // id -> true
    var hasFullLog = false, hasCounts = false;

    // One shape for every rider: rides:[{c, d}], with d null when the date is
    // not known. A credit is a distinct coaster id; first-ridden is the
    // earliest date seen for it. An undated row still counts as a credit —
    // that is what lets someone put their list together without remembering
    // when they rode any of it.
    var ridesInput = Array.isArray(userInput) ? userInput
                   : (userInput && userInput.rides) ? userInput.rides : [];

    ridesInput.forEach(function (r) {
      if (!(r.c in byId)) return;
      var k = keyOf(r.c);
      creditSet[k] = true;
      creditCount[k] = (creditCount[k] || 0) + 1;
      if (!placeCount[r.c]) (places[k] = places[k] || []).push(+r.c);
      placeCount[r.c] = (placeCount[r.c] || 0) + 1;
      if (!rep[k] || r.c === k) rep[k] = r.c;
      if (r.d) {
        log.push({ c: r.c, d: r.d });
      }
      // `a`: "2019" or "2019-06", when that is all the rider knows (670-year-rides.sql).
      // As text it sorts before every day in it, so it never makes one of those "new".
      var w = r.d || r.a;
      if (w && (!firstRidden[k] || w < firstRidden[k])) firstRidden[k] = w;
      if (!r.d && r.a) abouts.push(r.a);
    });

    // "Counts are known" means a reride has actually been recorded somewhere.
    // A list built by ticking coasters off leaves exactly one row each, which
    // says nothing about how many times they were ridden — so ride totals,
    // miles and airtime stay hidden rather than quietly reporting the floor as
    // if it were the number. A full log needs dates on top of that. Both flip
    // on by themselves as a rider logs more; neither is stored anywhere.
    var creditIds = Object.keys(creditSet);
    hasCounts = ridesInput.length > creditIds.length;
    hasFullLog = hasCounts && log.length > 0;

    var hasFirstDates = Object.keys(firstRidden).length > 0;

    var creditList = creditIds.map(function (k) { return byId[rep[k]]; });
    // Möbius coasters this rider counts as two credits ("Log as two credits",
    // 380-mobius-two-credits.sql): each adds one to their credit total and to
    // the collection breakdowns below. Only for a credit they actually have.
    var doubles = ((userInput && userInput.doubles) || []).filter(function (id) {
      return byId[id] && byId[id].mobius && creditSet[keyOf(id)];
    });
    var countList = creditList.concat(doubles.map(function (id) { return byId[id]; }));
    // Every row ridden, a relocated ride's two included: what the park and
    // region counts read, because riding it in Ohio and then in Texas is two
    // places visited even though it is one credit.
    var placeList = Object.keys(placeCount).map(function (id) { return byId[id]; });

    // ---- Timeline aggregates (need first-ridden dates; work for log OR dates) -
    var newByYear = {}, years = new Set();
    Object.keys(firstRidden).forEach(function (id) {
      var y = yearOf(firstRidden[id]);
      if (!isNaN(y)) { newByYear[y] = (newByYear[y] || 0) + 1; years.add(y); }
    });
    doubles.forEach(function (id) {
      var y = firstRidden[keyOf(id)] ? yearOf(firstRidden[keyOf(id)]) : NaN;
      if (!isNaN(y)) newByYear[y] = (newByYear[y] || 0) + 1;
    });

    // ---- Full-activity aggregates (need every dated ride) --------------------
    var ridesByYear = {}, dayCount = {}, dayParks = {},
        visitSet = {}, parkVisitDays = {};
    log.forEach(function (r) {
      var c = byId[r.c];
      var yr = yearOf(r.d); years.add(yr);
      ridesByYear[yr] = (ridesByYear[yr] || 0) + 1;
      dayCount[r.d] = (dayCount[r.d] || 0) + 1;
      (dayParks[r.d] = dayParks[r.d] || {})[c.park] = (dayParks[r.d][c.park] || 0) + 1;
      var vkey = c.park + "|" + r.d;
      if (!visitSet[vkey]) { visitSet[vkey] = true; parkVisitDays[c.park] = (parkVisitDays[c.park] || 0) + 1; }
    });
    if (log.length) abouts.forEach(function (a) { var y = yearOf(a); years.add(y); ridesByYear[y] = (ridesByYear[y] || 0) + 1; });

    var yrMin = null, yrMax = null, yearList = [], cumulative = [];
    if (years.size) {
      yrMin = Math.min.apply(null, [...years]); yrMax = Math.max.apply(null, [...years]);
      for (var y = yrMin; y <= yrMax; y++) yearList.push(y);
      var run = 0; cumulative = yearList.map(function (y) { run += (newByYear[y] || 0); return run; });
    }

    // ---- Collection aggregates (available to everyone) ----------------------
    var steel = 0, wood = 0, manu = {}, loc = {}, uniqueFt = 0, invUnique = 0, parkCredits = {};
    countList.forEach(function (c) {
      if (c.type === "Wood") wood++; else steel++;
      if (c.manu) manu[c.manu] = (manu[c.manu] || 0) + 1;
    });
    // Unique track is the same track however it is counted: no doubles here.
    creditList.forEach(function (c) { uniqueFt += (c.l || 0); invUnique += (c.inv || 0); });
    placeList.forEach(function (c) {
      var lreg = regionOf(c, parks); if (lreg) loc[lreg] = (loc[lreg] || 0) + 1;
      parkCredits[c.park] = (parkCredits[c.park] || 0) + 1;
    });

    // ---- Ride-count aggregates (need per-credit counts; rerides included) ---
    var totalRides = 0, parkTotal = {}, distFt = 0, invExp = 0, rideSec = 0;
    if (hasCounts) {
      Object.keys(placeCount).forEach(function (id) {
        var c = byId[id], n = placeCount[id];
        totalRides += n;
        // Every ride there, dated or not (Cameron, 2026-12-24: the chart left
        // undated ones out while the ride total counted them).
        parkTotal[c.park] = (parkTotal[c.park] || 0) + n;
        // Laps left out until they have a standard (2026-09-28).
        distFt += (c.l || 0) * n;
        invExp += (c.inv || 0) * n;
        rideSec += (c.dur || 0) * n;
      });
    }

    var biggest = Object.keys(dayCount).map(function (d) {
      var pk = Object.keys(dayParks[d]).sort(function (a, b) { return dayParks[d][b] - dayParks[d][a]; })[0];
      return { date: d, rides: dayCount[d], park: pk };
    }).sort(function (a, b) { return b.rides - a.rides; }).slice(0, 10);

    function maxBy(list, f) {
      var best = null, bv = -Infinity;
      list.forEach(function (c) { var v = f(c); if (v != null && v > bv) { bv = v; best = c; } });
      return best;
    }
    var curYear = new Date().getFullYear();
    var tallest = maxBy(creditList, function (c) { return c.h; });
    var fastest = maxBy(creditList, function (c) { return c.s; });
    var longest = maxBy(creditList, function (c) { return c.l; });
    // The longest-serving: a defunct coaster is as old as the years it ran, not the
    // years since it opened (Carter, 2026-12-25). Closed on an unknown date: left out.
    function yearsRun(c) {
      var end = c.closed ? parseInt(c.closed, 10) : curYear;
      return c.yr && end ? end - c.yr : null;
    }
    var oldest = maxBy(creditList, yearsRun);
    var mostRiddenId = hasCounts
      ? Object.keys(creditCount).sort(function (a, b) { return creditCount[b] - creditCount[a]; })[0]
      : null;
    var mostVisitedPark = hasFullLog
      ? Object.keys(parkVisitDays).sort(function (a, b) { return parkVisitDays[b] - parkVisitDays[a]; })[0]
      : null;

    var dayDetail = {};
    Object.keys(dayCount).forEach(function (d) {
      dayDetail[d] = { t: dayCount[d],
        p: Object.keys(dayParks[d]).map(function (pk) { return [pk, dayParks[d][pk]]; })
              .sort(function (a, b) { return b[1] - a[1]; }) };
    });

    var parksGeo = [];
    Object.keys(parkCredits).forEach(function (pk) {
      // Skip parks we can't place: not in parks.json, or present but not yet
      // geocoded (null lat/lon — e.g. traveling carnivals). Plotting a null
      // coordinate crashes Leaflet and takes down the whole stats page; such
      // parks still count toward their region, they just aren't mapped.
      var g = parks[pk]; if (!g || g.lat == null || g.lon == null) return;
      parksGeo.push({ park: pk, lat: g.lat, lon: g.lon, region: g.region,
        rides: parkTotal[pk] || 0, credits: parkCredits[pk] });
    });
    parksGeo.sort(function (a, b) { return (b.rides || b.credits) - (a.rides || a.credits); });

    // Region comes from the coaster's park — the single source of truth for
    // location (one value per park). Coasters whose park isn't in parks.json
    // simply don't contribute a state/country.
    var states = new Set(), countries = new Set();
    placeList.forEach(function (c) {
      var reg = regionOf(c, parks); if (!reg) return;
      var kv = regionKind(reg);
      if (kv[0] === "state") states.add(kv[1]); else countries.add(kv[1]);
    });
    if (states.size) countries.add("United States");
    var nCountries = countries.size;
    // Every park with a credit, fairs and unpinned ones too, as Home counts them
    // (Carter, 2026-12-11: the map said 127, Home 129).
    var nParks = Object.keys(parkCredits).filter(function (p) { return p && p !== "undefined"; }).length;

    var topParks = hasCounts ? topN(parkTotal, 12, "park", "val") : topN(parkCredits, 12, "park", "val");

    // First-ridden events with a full (mm-dd) date — powers "on this day".
    var firstRides = Object.keys(firstRidden)
      .filter(function (id) { return String(firstRidden[id]).length >= 10; })
      .map(function (k) { return { c: rep[k], d: firstRidden[k] }; });

    return {
      // activity  = full dated ride log (unlocks calendar + rides/year + biggest days)
      // timeline  = every credit has a first-ridden date (unlocks cumulative + new/year)
      // firstDates= at least some first-ridden dates exist (unlocks the table column)
      // rideCounts= per-credit ride counts known (unlocks total rides + most-ridden)
      has: {
        activity: hasFullLog,
        timeline: hasFullLog || (hasFirstDates && Object.keys(firstRidden).length === creditList.length),
        firstDates: hasFirstDates,
        rideCounts: hasCounts
      },
      kpi: {
        credits: countList.length,
        rides: hasCounts ? totalRides : null,
        visits: hasFullLog ? Object.keys(visitSet).length : null,
        steel: steel, wood: wood,
        year_min: yrMin, year_max: yrMax, span: yrMin != null ? yrMax - yrMin + 1 : null,
        parks: nParks, states: states.size, countries: nCountries,
        miles: hasCounts ? Math.round(distFt / 5280) : null,
        miles_unique: Math.round(uniqueFt / 5280),
        inversions: hasCounts ? invExp : null,
        inversions_unique: invUnique,
        ride_hours: hasCounts ? Math.round(rideSec / 3600) : null
      },
      years: yearList,
      rides_per_year: yearList.map(function (y) { return ridesByYear[y] || 0; }),
      new_credits_per_year: yearList.map(function (y) { return newByYear[y] || 0; }),
      cumulative_credits: cumulative,
      biggest_days: biggest,
      top_parks: topParks,
      top_credit_park: topN(parkCredits, 1, "park", "credits")[0] || null,
      top_parks_metric: hasCounts ? "rides" : "credits",
      top_manufacturers: topN(manu, 10, "name", "credits"),
      top_locations: topN(loc, 12, "loc", "credits"),
      records: {
        // The park too (Carter, 2026-11-25): "Jack Rabbit" alone is nine rides.
        tallest: tallest && { name: tallest.name, park: tallest.park, val: lenVal(tallest.h), unit: lenUnit() },
        fastest: fastest && { name: fastest.name, park: fastest.park, val: metric() ? spdVal(fastest.s) : fastest.s, unit: spdUnit() },
        longest: longest && { name: longest.name, park: longest.park, val: lenVal(longest.l), unit: lenUnit() },
        oldest: oldest && { name: oldest.name, park: oldest.park, val: yearsRun(oldest), unit: "yrs" },
        most_ridden: mostRiddenId && { name: byId[rep[mostRiddenId]].name, park: byId[rep[mostRiddenId]].park, val: creditCount[mostRiddenId], unit: "rides" },
        most_visited_park: mostVisitedPark && { name: mostVisitedPark, val: parkVisitDays[mostVisitedPark], unit: "visits" }
      },
      day_detail: dayDetail,
      first_rides: firstRides,
      geo: { states: [...states].sort(), countries: [...countries].sort(),
             n_states: states.size, n_countries: nCountries, n_parks: nParks },
      parksGeo: parksGeo,
      // One entry per CREDIT, keyed by the row that stands for it (`rep`), so
      // a list built from this shows a relocated ride once. Its rides, first
      // and last cover every row of it; `also` names the other rows this rider
      // rode it at, for a "also ridden at Old Park" line.
      byCoaster: (function () {
        var m = {};
        Object.keys(creditSet).forEach(function (k) {
          var dates = log.filter(function (r) { return keyOf(r.c) == k; }).map(function (r) { return r.d; }).sort();
          var e = m[rep[k]] = {
            rides: creditCount[k] != null ? creditCount[k] : (dates.length || null),
            first: firstRidden[k] || null,
            last: dates[dates.length - 1] || null, dates: dates
          };
          var also = places[k].filter(function (id) { return id != rep[k]; });
          if (also.length) e.also = also;
        });
        return m;
      })(),
      coastersById: byId,
      // Coaster ids counted twice (see `doubles` above).
      doubles: doubles,
      // Versions counted as one credit, [[folded, kept]] (see foldKey).
      ones: (userInput && userInput.ones) || []
    };
  }

  // Active user from a pretty path (/user/<name>, /user/<name>/count) or
  // ?user=<name>. Null = the everyone view. The regex stops at the slug, so the
  // bare profile URL and the pages under it both read the same.
  function currentUser() {
    if (typeof location === "undefined") return null;
    var m = location.pathname.match(/\/user\/([^\/]+)/);
    if (m) return decodeURIComponent(m[1]);
    return new URLSearchParams(location.search).get("user");
  }

  // Data loading: prefer the D1-backed API, fall back to the static JSON files
  // (kept in the repo as the seed + a safety net) if the API is unavailable.
  // API first, static snapshot second. The two failures are NOT the same thing
  // and callers need to tell them apart: a 404 from the API with no snapshot
  // behind it means the thing genuinely is not there — a rider who renamed, say,
  // since a rename deletes the old username outright — whereas anything else
  // means we could not reach the data. Without the distinction, a visitor
  // following a stale link used to get advice about running a local web server,
  // because r.json() on the missing snapshot threw a parse error and every
  // failure looked alike.
  // Every API read goes out with cache:"no-store".
  //
  // The Worker sends `cache-control: no-store` now, but a response cached
  // BEFORE it started doing so is still in people's browsers, and heuristic
  // freshness will keep serving it. That is not hypothetical: the riders list
  // kept drawing Carter's previous profile picture — from a cached /api/users
  // naming the old avatar key — while the header, off a different endpoint,
  // showed the new one. Two avatars of the same person on one screen.
  //
  // This asks the browser to skip its HTTP cache for the request itself, so a
  // stale entry cannot be used or revalidated into use, and nobody has to know
  // to hard-refresh. Belt and braces with the header, deliberately: the header
  // stops new stale entries, this gets past the old ones.
  var LIVE = { cache: "no-store" };

  // opts is LIVE for anything per-rider or per-account. The coaster and park
  // lists are deliberately left to the HTTP cache: the Worker gives them an
  // explicit `max-age=300` now, so there is no heuristic guessing to escape,
  // and they are ~900 rows that nearly every page asks for.
  function fetchJSON(apiPath, staticPath, opts) {
    return fetch(apiPath, opts).then(function (r) {
      if (!r.ok) { var e = new Error("api " + r.status); e.status = r.status; throw e; }
      return r.json();
    }).catch(function (apiErr) {
      return fetch(staticPath).then(function (r) {
        if (!r.ok) {
          var gone = !!(apiErr && apiErr.status === 404);
          var e2 = new Error(gone ? "not found" : "could not load data");
          e2.missing = gone;
          throw e2;
        }
        return r.json();
      });
    });
  }
  // The shared list and the park list are the two biggest things any page
  // loads, and more than one part of a page wants them: the home page asked for
  // all 1,114 coasters TWICE on every visit, because index.html fetches them and
  // so does loadUser().
  //
  // Deliberately only while the request is IN FLIGHT. A finished one is dropped,
  // so a page that adds a coaster and asks again gets the new list — /add and
  // /import both do exactly that, and a longer-lived cache would quietly show
  // them the list from before their own edit.
  var inFlight = {};
  // ...and after a write, not even the HTTP cache. The lists carry max-age=300,
  // so a coaster fixed on /edit went on reading the old way on every other page
  // for five minutes (Carter, 2026-09-24: "changes not yet applied to website?
  // please update so things refresh once changes are pushed"). Every page that
  // writes calls noteWrite(), and for ten minutes after one THIS browser reads
  // the lists with no-store. Only the browser that wrote: going no-store for
  // everybody would put the 1,239-row read back on every page view, which is
  // the D1 bill the cache exists to avoid (see EDGE_CACHED in worker.js).
  // Other readers get the change within the five minutes, as before.
  var WROTE_KEY = "ch_wrote", WROTE_FOR = 10 * 60 * 1000;
  function noteWrite() {
    // Every write a person makes ends here, so this is the one place a saved
    // ranking, a logged day or an added credit buzzes (Carter, 2026-10-30).
    haptic();
    try { window.localStorage.setItem(WROTE_KEY, String(Date.now())); } catch (e) {}
    // A write makes this page's remembered answers old: forget them, so the
    // next read goes to the network (no-store, per wroteLately).
    inFlight = {}; ridesMemo = {}; allRankP = null; globalTallyP = null; once = {};
  }
  // Anything sent to the site (a follow, a new name or picture, signing out) drops the saved
  // answers about you, before and after, so the next page asks (2026-12-28). Here, and not in
  // each button: follows alone are sent from five files.
  function forgetMine() {
    try { ["ch_acct", "ch_fol", "ch_users_at"].forEach(function (k) { window.localStorage.removeItem(k); }); } catch (e) {}
  }
  (function () {
    var plain = window.fetch;
    if (!plain) return;
    window.fetch = function (url, opts) {
      var m = String(opts && opts.method || "GET").toUpperCase(), p = plain.apply(window, arguments);
      if (m === "GET" || m === "HEAD" || String(url).indexOf("/api/") !== 0 || /^\/api\/(hit|seen|push)/.test(url)) return p;
      forgetMine();
      p.then(forgetMine, forgetMine);
      return p;
    };
  })();
  // Pulled down to refresh: that load reads everything from the site, not the saved copies
  // (Carter, 2026-12-27, on /stats). The mark is for the one page it reloads.
  var PULLED = false;
  try { PULLED = window.sessionStorage.getItem("ch_pull") === "1"; window.sessionStorage.removeItem("ch_pull"); } catch (e) {}
  function wroteLately() {
    if (PULLED) return true;
    try { return Date.now() - (+window.localStorage.getItem(WROTE_KEY) || 0) < WROTE_FOR; }
    catch (e) { return false; }
  }
  // /api/coasters-packed (2026-12-28): the list by column, a third less to
  // download and half the JSON. packCoasters on the server says what each part is.
  function unpackCoasters(j) {
    if (!j || !j.cols || !j.cols.id) throw new Error("coasters: not a packed list");
    var C = j.cols, n = 0, list = C.id.map(function (step) { return { id: (n += step) }; });
    Object.keys(C).forEach(function (k) {
      if (k === "id") return;
      var c = C[k];
      if (Array.isArray(c)) c.forEach(function (x, i) { if (x != null) list[i][k] = x; });
      else if (c.s) Object.keys(c.s).forEach(function (i) { list[i][k] = c.s[i]; });
      else c.a.forEach(function (x, i) { if (x >= 0) list[i][k] = c.v[x]; });
    });
    var out = { coasters: list };
    Object.keys(j).forEach(function (k) { if (k !== "cols") out[k] = j[k]; });
    return out;
  }
  function packedCoasters(opts) {
    return fetch("/api/coasters-packed", opts)
      .then(function (r) { if (!r.ok) throw new Error("api " + r.status); return r.json(); }).then(unpackCoasters);
  }
  function shared(key, apiPath, staticPath) {
    if (inFlight[key]) return inFlight[key];
    // no-cache, not no-store (2026-12-28, speed): still asks the site every time, but a list
    // that has not changed is answered "same as yours" instead of downloaded again.
    var opts = wroteLately() ? { cache: "no-cache" } : undefined;
    var p = key === "coasters" ? packedCoasters(opts).catch(function () { return fetchJSON(apiPath, staticPath, opts); })
      : fetchJSON(apiPath, staticPath, opts);
    inFlight[key] = p;
    // Kept for the page's life (2026-09-28): /api/coasters and /api/parks were
    // fetched two or three times a page as its parts started one after another.
    // A failure is forgotten, and noteWrite() clears the lot.
    p.catch(function () { if (inFlight[key] === p) delete inFlight[key]; });
    return p;
  }
  // A closing date still ahead is not closed (Carter, 2026-09-27: "If a ride has
  // a defunct date in the future make it group with operating and show 'CLOSING
  // SOON'"). Moved once, here, where every page gets the list: `closed` is
  // cleared so every "operating" test on the site counts it as open, and the
  // date moves to `closing` for the pages that say "Closing soon". Compared at
  // the date's own precision, so a closing month or year that is this one has
  // arrived. /edit reads the API directly and still sees the real `closed`.
  function stillOpen(v, prec) {
    var t = new Date(), today = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
    var s = String(v), n = prec === "year" ? 4 : prec === "month" ? 7 : (s.length >= 10 ? 10 : s.length);
    return s.slice(0, n) > today.slice(0, n);
  }
  // Not open yet (Carter, 2026-11-06: "make them yellow with 'under
  // construction' like closing soon rather than operating"). An opening day
  // still ahead marks the coaster `building`. A bare month opens on its 1st and
  // a bare year on June 1 ("by default change all of them on june 1"), so a
  // 2027 coaster reads as under construction until 2027-06-01.
  function openingDay(c) {
    // Announced with no year yet (openedPrec 'soon', no date: migration 244):
    // under construction, "Opening soon" (Carter, 2026-11-25).
    if (!c.opened && !c.yr && c.openedPrec === "soon") return "9999-12-31";
    var o = c.opened ? String(c.opened) : (c.yr ? String(c.yr) : "");
    if (!o) return "";
    var prec = c.opened ? c.openedPrec : "year";
    if (prec === "year" || o.length === 4) return o.slice(0, 4) + "-06-01";
    if (prec === "month" || o.length === 7) return o.slice(0, 7) + "-01";
    return o.slice(0, 10);
  }
  function markClosing(r) {
    ((r && r.coasters) || []).forEach(function (c) {
      // "?" is closed with the date unknown: defunct, never "closing soon".
      if (c.closed && c.closed !== "?" && !c.closing && stillOpen(c.closed, c.closedPrec)) {
        c.closing = c.closed; c.closingPrec = c.closedPrec; c.closed = null; c.closedPrec = null;
      }
      var od = !c.closed && openingDay(c);
      if (od && stillOpen(od, "day")) c.building = true;
    });
    return r;
  }
  // The last list fetched, for the "Formerly ..." line in an opened row.
  var COASTERS_SEEN = [];
  // A bonus credit (coasters.optional; Dudley Do-Right's) says so beside its name
  // wherever it is listed, and counts like any other (Carter, 2026-12-25: "I'd say
  // 611 not 610+1"). By id, because several pages build their own copy of a coaster.
  var BONUS = {};
  function bonusTag(c) { return c && (c.optional || BONUS[c.id != null ? c.id : c.c]) ? ' <span class="bonus" role="img" aria-label="Bonus credit">+</span>' : ''; }
  // Hover or tap the + and it says what it is (Carter, 2026-12-31: "click on the plus or at least hover so
  // you can see that 'Bonus credit' language"). One bubble for the page; the tap stops there, so it never opens the row.
  (function () {
    if (typeof document === "undefined" || !document.addEventListener) return;
    var tip = null, off = 0;
    function hide() { clearTimeout(off); if (tip) { tip.remove(); tip = null; } }
    function show(el, ms) {
      hide();
      tip = document.createElement("div"); tip.className = "bonustip"; tip.setAttribute("role", "status"); tip.textContent = "Bonus credit";
      (el.closest("dialog") || document.body).appendChild(tip);
      var r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, up = r.top - h - 8;
      tip.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, document.documentElement.clientWidth - w - 8)) + "px";
      tip.style.top = (up > 8 ? up : r.bottom + 8) + "px";
      if (ms) off = setTimeout(hide, ms);
    }
    var at = function (e) { return e.target && e.target.closest ? e.target.closest(".bonus") : null; };
    document.addEventListener("click", function (e) {
      var el = at(e); if (!el) return hide();
      e.preventDefault(); e.stopPropagation(); show(el, 2500);
    }, true);
    document.addEventListener("pointerover", function (e) { if (e.pointerType === "mouse") { var el = at(e); if (el) show(el); } });
    document.addEventListener("pointerout", function (e) { if (e.pointerType === "mouse" && at(e)) hide(); });
    addEventListener("scroll", hide, { passive: true, capture: true });
  })();
  function fetchCoasters() { return shared("coasters", "/api/coasters", "/coasters.json").then(markClosing).then(function (l) { if (l && l.coasters) { COASTERS_SEEN = l.coasters; FAIRS_SEEN = l; l.coasters.forEach(function (c) { if (c.optional) BONUS[c.id] = 1; }); } return l; }); }
  // "Closing soon" in red, for any status spot (see markClosing).
  var CLOSING_SOON = '<span class="stat soon" style="color:var(--bad)">Closing soon</span>';
  // And yellow for one not open yet (see markClosing).
  var UNDER_CONSTRUCTION = '<span class="stat soon" style="color:var(--accent)">Under construction</span>';
  // The summaries (2026-09-25): one request instead of one per rider. Both
  // resolve to null when the API cannot answer, and the caller falls back to
  // reading each rider's log, which also works from the static files.
  // Speed (2026-10-31): each of these is asked for ONCE per page however many
  // parts of the page want it (Home asked for /api/summary four times), and,
  // unless you changed something lately, without no-store, so the service
  // worker answers from its saved copy at once and refreshes it behind
  // (sw.js SHARED). noteWrite() forgets them all.
  var once = {};
  function onceJSON(path, pick) {
    if (once[path]) return once[path];
    var p = once[path] = fetch(path, wroteLately() ? LIVE : { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return pick ? (j && j[pick]) || null : j; })
      .catch(function () { return null; });
    return p;
  }
  function fetchSummary() { return onceJSON("/api/summary", "users"); }
  // With any coaster newer than the saved list added first (2026-12-28: Bradley's 2,198
  // read as 1,866 for a while, short the 332 their own import had just put on the site).
  function fetchAllRides() {
    if (once.allRides) return once.allRides;
    // Packed by day since 2026-12-28 (a quarter of the download); the old list if that fails.
    return (once.allRides = onceJSON("/api/rides-packed", "riders").then(function (all) {
      if (!all) return onceJSON("/api/rides-all", "riders");
      return all.map(function (u) {
        var rides = [];
        (u.p || []).forEach(function (g) { g[1].forEach(function (c) { rides.push({ c: c, d: g[0] }); }); });
        return { slug: u.slug, user: u.user, rides: rides };
      });
    }).then(function (all) {
      if (!all) return all;
      return withTheirCoasters({ rides: [].concat.apply([], all.map(function (u) { return u.rides || []; })) }).then(function () { return all; });
    }));
  }
  // Who a rider follows and who follows them; { following, followers, ... } or null.
  // Your own from last time at once, with the fresh one kept for the next page (2026-12-28,
  // speed: Home's friends waited on it). Anybody else's is read live: see sw.js on Follow.
  var FOL_KEY = "ch_fol";
  function follows(slug) {
    var path = "/api/follows/" + encodeURIComponent(slug), mine = false, was = null;
    if (once[path]) return once[path];
    try {
      mine = slug === window.localStorage.getItem(ME_KEY);
      var f = mine && !wroteLately() && JSON.parse(window.localStorage.getItem(FOL_KEY) || "null");
      if (f && f.slug === slug && Date.now() - f.at < 864e5) was = f.j;
    } catch (e) {}
    var live = onceJSON(path).then(function (j) {
      if (mine && j) try { window.localStorage.setItem(FOL_KEY, JSON.stringify({ slug: slug, at: Date.now(), j: j })); } catch (e) {}
      return j;
    });
    return (once[path] = was ? Promise.resolve(was) : live);
  }
  // A rider's ranking, { order } or null — for reading. A page about to change
  // it reads it fresh itself.
  function rankingsOf(slug) { return onceJSON("/api/rankings/" + encodeURIComponent(slug)); }
  // Kept where coasterRow can reach it: a row's "park · place" needs the region.
  var PARKS_SEEN = {}, FAIRS_SEEN = {};
  function fetchParks() { return shared("parks", "/api/parks", "/parks.json").then(function (p) { PARKS_SEEN = p || {}; return p; }); }
  function fetchUser(slug) { return fetchJSON("/api/user/" + slug, "/" + slug + ".json", LIVE); }

  // Ride log for one rider: { user, mode, rides:[{i?, c, d, num?, n?}] }.
  // The API returns that shape directly; the static fallback file is the older
  // per-rider shape, so normalise it here and both paths render identically.
  // One rider's log, once per page load per rider (same rules as shared()).
  var ridesMemo = {};
  function fetchRides(slug) {
    if (ridesMemo[slug]) return ridesMemo[slug];
    // The rider's display name, not their username, wherever a page titles a
    // log by its .user (Credits and Map headed it "crblanchard"; Carter,
    // 2026-11-20, from the critique).
    // Read from the users list already in hand (seeded from the cache), so a
    // page never waits on it.
    var p = ridesMemo[slug] = fetchRidesNow(slug)
      .then(function (j) {
        var u = null;
        for (var i = 0; i < USERS.length; i++) if (USERS[i].slug === slug) { u = USERS[i]; break; }
        if (j && u && u.name) j.user = u.name;
        return withTheirCoasters(j);
      });
    p.catch(function () { if (ridesMemo[slug] === p) delete ridesMemo[slug]; });
    return p;
  }
  // A log can name a coaster added minutes ago, newer than the saved coaster
  // list the page has (Carter, 2026-12-06: a new park's three rides showed as
  // "#6487"). Then the list is asked for again, fresh, once per page, and the
  // missing rows are added to the SAME list every part of the page already
  // holds, before the log is handed over.
  var freshCoastersP = null;
  function withTheirCoasters(j) {
    if (!j || !j.rides || !j.rides.length) return Promise.resolve(j);
    return fetchCoasters().then(function (l) {
      if (!l || !l.coasters) return j;
      var have = {};
      l.coasters.forEach(function (c) { have[c.id] = 1; });
      if (!j.rides.some(function (r) { return !have[r.c]; })) return j;
      if (!freshCoastersP) freshCoastersP = packedCoasters(LIVE).catch(function () { return null; });
      return freshCoastersP.then(function (f) {
        if (f && f.coasters) {
          markClosing(f);
          // looked up again: another log on the page may have added them meanwhile
          have = {}; l.coasters.forEach(function (c) { have[c.id] = 1; });
          f.coasters.forEach(function (c) { if (!have[c.id]) { have[c.id] = 1; l.coasters.push(c); if (c.optional) BONUS[c.id] = 1; } });
        }
        return j;
      });
    }).catch(function () { return j; });
  }
  // Every rider's ranking in one request (/api/rankings-all, 2026-09-28) — it
  // was one request per rider. [{slug, user, order}]. Falls back to the old
  // way if the endpoint is not there.
  var allRankP = null;
  // The latest weekly copy of every list (null until the first Monday's run).
  function fetchRankSnapshot() {
    return fetch("/api/rank-snapshot").then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j && j.snapshot; }).catch(function () { return null; });
  }
  function fetchAllRankings() {
    if (allRankP) return allRankP;
    allRankP = fetch("/api/rankings-all", wroteLately() ? LIVE : undefined)
      .then(function (r) { if (!r.ok) throw new Error("api " + r.status); return r.json(); })
      .then(function (j) { return j.rankings || []; })
      .catch(function () {
        return fetchUsers().then(function (users) {
          return Promise.all((users || []).map(function (u) {
            return fetch("/api/rankings/" + encodeURIComponent(u.slug))
              .then(function (r) { return r.ok ? r.json() : { order: [] }; }).catch(function () { return { order: [] }; })
              .then(function (j) { return { slug: u.slug, user: u.name, order: j.order || [] }; });
          }));
        });
      });
    return allRankP;
  }
  function fetchRidesNow(slug) {
    return fetch("/api/rides/" + slug, wroteLately() ? LIVE : undefined)
      .then(function (r) { if (!r.ok) throw new Error("api " + r.status); return r.json(); })
      .catch(function () {
        return fetch("/" + slug + ".json").then(function (r) { return r.json(); }).then(function (u) {
          if (u.rides) {
            return { user: u.user, mode: "rides", doubles: u.doubles, ones: u.ones,fairs: u.fairs,
                     rides: u.rides.map(function (r) { return { c: r.c, d: r.d == null ? null : r.d, a: r.a }; }) };
          }
          return { user: u.user, mode: "credits", doubles: u.doubles, ones: u.ones,rides: (u.credits || []).map(function (c) {
            var o = { c: (typeof c === "object") ? c.c : c, d: null };
            if (typeof c === "object") {
              if (c.first != null) o.d = c.first;
              if (c.num != null) o.num = c.num;
              if (c.n != null) o.n = c.n;
            }
            return o;
          }) };
        });
      });
  }

  function loadUser(userFile) {
    // No rider in the URL means the everyone view (/riders, /count).
    // Kept in step with the seed above when that rider renames.
    if (!userFile) { var u = currentUser(); userFile = u ? u + ".json" : "crblanchard.json"; }
    var slug = userFile.replace(/\.json$/, "");
    return Promise.all([
      fetchCoasters(),
      fetchParks(),
      fetchUser(slug)
    ]).then(function (res) {
      var coasters = res[0].coasters, parks = res[1], user = res[2];
      var stats = computeStats(coasters, parks, user);
      stats.userName = user.user;
      stats.bio = user.bio || null;
      stats.avatar = user.avatar || null;
      // Whether anybody owns this page. The ride TOTALS are hidden until they
      // do — see the note on claimedSlugs() in worker.js. The static fallback
      // file carries no such field, so an offline read is treated as unclaimed,
      // which is the quieter of the two wrong answers.
      stats.claimed = !!user.claimed;
      stats.coasters = coasters;
      stats.parks = parks;
      stats.rides = user.rides || [];
      stats.fairs = user.fairs || [];
      return stats;
    });
  }

  // ---- Multi-user site config + shared nav --------------------------------
  var USERS = [
    // Seed + offline fallback only: the live list comes from /api/users and
    // REPLACES this (adoptUsers). Kept in step by hand when a rider renames —
    // carter became crblanchard on 2026-09-14, and <slug>.json was renamed with
    // it so the fallback still resolves.
    { slug: "crblanchard",  name: "Carter" },
    { slug: "colegarff",    name: "Cole"   },
    { slug: "bugmonster1",  name: "Keltan Kemp" },
    { slug: "maxg",         name: "MaxG"   },
    { slug: "seanpcoakley", name: "Sean"   }
  ];

  // ---- Riders are whoever is in D1, not only the array above ---------------
  // Someone added on /log or /import exists in the database immediately; the
  // array is the seed and the offline fallback. Two things follow:
  //
  //  • The API list is merged into USERS in place, so anything holding the
  //    array (every page's boot code) sees the new rider without a deploy.
  //  • It is cached, because home/riders/count read USERS *synchronously* at
  //    boot — without a cache a new rider would be missing from the page that
  //    triggered the fetch and only appear on the one after. The cache holds
  //    the API's list verbatim, so a rider removed from D1 stops being merged
  //    on the next load rather than sticking around forever.
  var USERS_KEY = "ch_users";
  function escAttr(t) {
    return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  // mergeUsers is additive on purpose — the seed and the cache fill gaps, they
  // never contradict. But the live API is different: when it answers, it is the
  // whole truth, and a rider who has been renamed or removed has to DISAPPEAR.
  // Without this, a renamed rider showed up twice in the picker forever — once
  // from the API under their new slug, once from the stale seed under the old
  // one, both under the same display name.
  //
  // Mutates USERS in place rather than reassigning it: pages hold the array
  // reference (CoasterHub.USERS), so swapping it would leave them on the old one.
  function adoptUsers(list) {
    var fresh = [];
    (list || []).forEach(function (u) {
      if (u && u.slug) fresh.push({ slug: u.slug, name: u.name || u.slug, avatar: u.avatar || null,
                                    created: u.created || null, claimed: !!u.claimed });
    });
    if (!fresh.length) return;              // never let an empty answer erase the seed
    USERS.length = 0;
    fresh.forEach(function (u) { USERS.push(u); });
  }

  function mergeUsers(list) {
    var have = {}, changed = false;
    USERS.forEach(function (u) { have[u.slug] = u; });
    (list || []).forEach(function (u) {
      if (!u || !u.slug) return;
      if (have[u.slug]) {
        if (u.name && have[u.slug].name !== u.name) { have[u.slug].name = u.name; changed = true; }
        if (u.avatar !== undefined && have[u.slug].avatar !== u.avatar) {
          have[u.slug].avatar = u.avatar; changed = true;
        }
        if (u.claimed !== undefined && have[u.slug].claimed !== !!u.claimed) {
          have[u.slug].claimed = !!u.claimed; changed = true;
        }
        return;
      }
      var rec = { slug: u.slug, name: u.name || u.slug, avatar: u.avatar || null,
                  claimed: !!u.claimed };
      USERS.push(rec); have[u.slug] = rec; changed = true;
    });
    return changed;
  }
  if (typeof window !== "undefined") {
    try {
      var cachedUsers = JSON.parse(window.localStorage.getItem(USERS_KEY) || "null");
      // Replaces the seed: a renamed seed rider was counted twice whenever the live
      // list didn't come (603 riders on Explore, 602 on /stats, 2026-12-28).
      if (Array.isArray(cachedUsers)) adoptUsers(cachedUsers);
    } catch (e) { /* a blocked or corrupt cache just means the built-in list */ }
  }
  // The last rider you looked at is remembered across pages. If that rider has
  // since been renamed away, every nav link would point at a URL that now 404s,
  // and the picker would sit on a name that is not in it. Drop it and fall back
  // to Everyone — which is what the site shows a first-time visitor anyway.
  function forgetUnknownRider() {
    try {
      var remembered = window.localStorage.getItem("ch_rider");
      if (!remembered) return;
      var known = USERS.some(function (u) { return u.slug === remembered; });
      if (!known) window.localStorage.removeItem("ch_rider");
    } catch (e) { /* blocked storage: nothing remembered, nothing to forget */ }
  }

  var usersPromise = null, USERS_AT = "ch_users_at";
  function fetchUsers() {
    if (!usersPromise) {
      // The saved list (already in USERS, above) if it is from the last day: no page waits
      // for the names (2026-12-28, speed). The live one is kept for the next page, not
      // swapped in under this one. After a change of yours, or a pull, the live one is waited for.
      var had = false;
      try { had = !wroteLately() && !!window.localStorage.getItem(USERS_KEY) && Date.now() - (+window.localStorage.getItem(USERS_AT) || 0) < 864e5; } catch (e) {}
      if (had) {
        fetch("/api/users", LIVE).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
          if (j && j.users && j.users.length) { window.localStorage.setItem(USERS_KEY, JSON.stringify(j.users)); window.localStorage.setItem(USERS_AT, String(Date.now())); }
        }).catch(function () {});
        return (usersPromise = Promise.resolve(USERS));
      }
      usersPromise = fetch("/api/users", LIVE)
        .then(function (r) { if (!r.ok) throw new Error("api " + r.status); return r.json(); })
        .then(function (j) {
          var list = (j && j.users) || [];
          if (!list.length) return USERS;          // never let an empty answer erase the seed
          adoptUsers(list);
          // Overwrite rather than merge, so the cache cannot resurrect a rider
          // the API has stopped listing.
          try { window.localStorage.setItem(USERS_KEY, JSON.stringify(list)); window.localStorage.setItem(USERS_AT, String(Date.now())); } catch (e) {}
          forgetUnknownRider();
          return USERS;
        })
        .catch(function () { return USERS; });     // offline: the built-in list still works
    }
    return usersPromise;
  }

  // URL for a given person's page. The default user lives at the site root
  // (/riders, /count); everyone else lives under /user/<slug>/.
  // Every link to a rider's page comes through here, so the shape of those URLs
  // is decided in exactly one place.
  //
  // A rider's profile is /user/<slug> — not /user/<slug>/stats (2026-09-16),
  // and profile.html serves it.
  // The page IS the person: it opens with their picture, name and count, and
  // "stats" was a filename showing through. Their other pages keep the suffix
  // because they are pages ABOUT that person: /user/<slug>/count, /rankings.
  function userPageHref(slug, page) {
    if (page === "home") return "/";
    // Nobody picked: the page's own everyone view. A profile needs a person, and
    // with nobody signed in the useful answer is the page that gets you one —
    // /account, which bounces a signed-in visitor to their own page anyway.
    // The "count" page's URL says credits (2026-09-25); the key stayed "count"
    // everywhere else, so this is the only place that translates it.
    var seg = page === "count" ? "credits" : page;
    if (!slug) return page === "profile" ? "/account" : "/" + seg;
    return page === "profile" ? "/user/" + slug : "/user/" + slug + "/" + seg;
  }

  // ---- Parks and coasters have URLs too ------------------------------------
  // /park/<park> and /park/<park>/<coaster>.
  //
  // The park leads because a coaster cannot exist without one: chop the last
  // segment off a coaster's URL and you land on its park, which is a page that
  // exists. A flat /coaster/<name> was never on the table — 93 names in the
  // database are used at more than one park ("Wacky Worm" at ten of them) —
  // while the park+coaster pair is unique across all 1,114.
  //
  // This is the only place that knows the shape, for the same reason
  // userPageHref is: build one by hand and it will be the one that rots.

  // Deliberately NOT the same function as slugify() in worker.js, in one
  // respect: an apostrophe is DROPPED here rather than becoming a separator, so
  // Knott's Berry Farm is knotts-berry-farm and not knott-s-berry-farm. That is
  // 27 parks and 51 coasters spelled the way somebody would read them out, and
  // it introduces no collision — the park slugs stay unique, and so do all
  // 1,114 park+coaster pairs.
  //
  // The two can diverge because they are not the same kind of thing. A rider's
  // slug is STORED: it is their identity, a column in five tables and the URL
  // they hand people, so changing the rule that made it would rename existing
  // riders. A park's is DERIVED fresh from its name on every render and owned by
  // nothing, so the rule that makes it can be the better one. Don't "fix" this
  // by making them match again without moving the riders too.
  function slugify(s) {
    return String(s == null ? "" : s).toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/['\u2019]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }
  function parkHref(park) { return "/park/" + slugify(park); }
  // A manufacturer's page, /manufacturer/<maker>, and a model's,
  // /manufacturer/<maker>/<model> — derived the same way a park's is, and
  // owned by nothing. (A model was a #card on the maker's page until
  // 2026-09-24; manufacturer.html still opens that card for an old link.)
  function makerHref(manu, model) {
    return "/manufacturer/" + slugify(manu) + (model ? "/" + slugify(model) : "");
  }
  // A location's page: a US state ("Ohio, US" -> /location/ohio-us), a
  // country ("Japan" -> /location/japan), or the whole of the US (/location/us).
  function locationHref(region) { return "/location/" + slugify(region); }
  // A date as Carter reads one: 7/24/2021 (2026-09-25: "make dates show as
  // m/d/yyyy"). A bare year stays a year; anything else comes back as it was.
  // "Jul 2014" for a date known only to the month (openedPrec 'month').
  // Where coaster `c` sits among a ranked list's rides by the same maker and
  // of the same model: { manu: "3 of 12", model: "1 of 4" } for coasterFacts'
  // grey counts. `order` is coaster ids best-first, `byId` id -> coaster; one
  // entry per ride (rideKey), so a relocated ride is counted once.
  function amongIn(order, byId, c) {
    var mi = 0, mn = 0, di = 0, dn = 0, seen = {}, me = rideKey(byId[c.id] || c);
    order.forEach(function (id) {
      var o = byId[id]; if (!o) return;
      var k = rideKey(o); if (seen[k]) return; seen[k] = 1;
      if (c.manu && o.manu === c.manu) { mn++; if (k === me) mi = mn; }
      if (c.model && o.model === c.model && o.manu === c.manu) { dn++; if (k === me) di = dn; }
    });
    return { manu: mi ? mi + " of " + mn : "", model: di ? di + " of " + dn : "" };
  }
  // "Add <coaster> to your credits?" with an optional first-ridden date
  // (Carter, 2026-09-27: "can you get a 'are you sure?' popup with the option
  // to add first ridden date"). Used by the park page's ring and the coaster
  // page's "+ add". Resolves to the saved answer, or null if cancelled. Built
  // at the end of <body>, fixed — never inside .hero, which clips (CLAUDE.md).
  // opts.again: another ride on a coaster you already have — worded as a ride,
  // not a credit (Carter, 2026-10-01).
  function confirmAdd(c, slug, opts) {
    var again = !!(opts && opts.again);
    return new Promise(function (resolve) {
      var t = new Date(), today = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
      var wrap = document.createElement("div");
      wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true");
      wrap.className = "chdlg";
      wrap.innerHTML = '<div class="chdlg-box">'
        + '<b style="display:block;font-size:1.05rem;line-height:1.3">' + (again ? 'Add a ride on ' + searchEsc(c.name) + '?' : 'Add ' + searchEsc(c.name) + ' to your credits?') + '</b>'
        + '<span style="display:block;color:var(--muted);font-size:.86rem;margin-top:2px">' + searchEsc(c.park || "") + '</span>'
        + '<label for="ca_date" style="display:block;font-size:.78rem;color:var(--muted);margin:16px 0 6px">' + (again ? 'Ride date' : 'First ridden') + ' <span style="opacity:.8">(optional)</span></label>'
        + '<input id="ca_date" type="date" max="' + today + '" style="width:100%;font:inherit;font-size:16px;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:9px 10px">'
        + '<p id="ca_msg" style="color:var(--bad);font-size:.84rem;margin:8px 0 0;min-height:1em"></p>'
        + '<div class="chdlg-acts">'
        + '<button type="button" id="ca_no" style="font:inherit;font-weight:600;background:transparent;color:var(--fg);border:1px solid var(--line);border-radius:10px;padding:9px 16px;cursor:pointer">Cancel</button>'
        + '<button type="button" id="ca_yes" style="font:inherit;font-weight:700;background:var(--accentfill);color:var(--onaccent);border:0;border-radius:10px;padding:9px 18px;cursor:pointer">' + (again ? 'Add ride' : 'Add') + '</button>'
        + '</div></div>';
      document.body.appendChild(wrap);
      var q = function (id) { return wrap.querySelector("#" + id); };
      var close = function (v) { document.removeEventListener("keydown", key); wrap.remove(); resolve(v); };
      var key = function (e) { if (e.key === "Escape") close(null); };
      document.addEventListener("keydown", key);
      wrap.addEventListener("click", function (e) { if (e.target === wrap) close(null); });
      q("ca_no").onclick = function () { close(null); };
      q("ca_yes").onclick = function () {
        var d = q("ca_date").value || null;
        if (d && d > today) { q("ca_msg").textContent = "That date hasn't happened yet."; return; }
        q("ca_yes").disabled = true; q("ca_msg").textContent = "";
        fetch("/api/rides", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" },
          body: JSON.stringify({ user: slug, d: d, entries: [{ c: c.id, n: 1 }] }) })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ("error " + r.status)); return j; }); })
          .then(function (j) { noteWrite(); close({ d: d, result: j }); })
          .catch(function (e) { q("ca_yes").disabled = false; q("ca_msg").textContent = "Couldn't add it: " + (e.message || e); });
      };
      q("ca_yes").focus();
    });
  }
  // "Remove <coaster> from your credits?" (Carter, 2026-09-27: "for removing
  // coasters you can go here click your ride and a remove popup comes up").
  // Deletes every ride of that coaster row (DELETE /api/credit) and takes it
  // out of the rider's ranking too — saving a ranking credits whatever it holds
  // (creditRanked in worker.js), so leaving it ranked would bring it back.
  function confirmRemove(c, slug, laps) {
    return new Promise(function (resolve) {
      var wrap = document.createElement("div");
      wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true");
      wrap.className = "chdlg";
      wrap.innerHTML = '<div class="chdlg-box">'
        + '<b style="display:block;font-size:1.05rem;line-height:1.3">Remove ' + searchEsc(c.name) + ' from your credits?</b>'
        + '<span style="display:block;color:var(--muted);font-size:.86rem;margin-top:6px">' + searchEsc(c.park || "")
        + (laps > 1 ? ' &middot; all ' + laps + ' rides, dated ones included' : '') + '. It comes off your ranking too.</span>'
        + '<p id="cr_msg" style="color:var(--bad);font-size:.84rem;margin:8px 0 0;min-height:1em"></p>'
        + '<div class="chdlg-acts">'
        + '<button type="button" id="cr_no" style="font:inherit;font-weight:600;background:transparent;color:var(--fg);border:1px solid var(--line);border-radius:10px;padding:9px 16px;cursor:pointer">Cancel</button>'
        + '<button type="button" id="cr_yes" style="font:inherit;font-weight:700;background:var(--bad);color:#fff;border:0;border-radius:10px;padding:9px 18px;cursor:pointer">Remove</button>'
        + '</div></div>';
      document.body.appendChild(wrap);
      var q = function (id) { return wrap.querySelector("#" + id); };
      var close = function (v) { document.removeEventListener("keydown", key); wrap.remove(); resolve(v); };
      var key = function (e) { if (e.key === "Escape") close(false); };
      document.addEventListener("keydown", key);
      wrap.addEventListener("click", function (e) { if (e.target === wrap) close(false); });
      q("cr_no").onclick = function () { close(false); };
      var send = function (method, url, body) {
        return fetch(url, { method: method, credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ("error " + r.status)); return j; }); });
      };
      q("cr_yes").onclick = function () {
        q("cr_yes").disabled = true; q("cr_msg").textContent = "";
        fetch("/api/rankings/" + encodeURIComponent(slug), { cache: "no-store", credentials: "same-origin" })
          .then(function (r) { return r.ok ? r.json() : { order: [] }; }).catch(function () { return { order: [] }; })
          .then(function (k) {
            var order = (k && k.order) || [];
            var drop = order.indexOf(c.id) >= 0 ? send("PUT", "/api/rankings/" + encodeURIComponent(slug), { order: order.filter(function (x) { return x !== c.id; }) }) : Promise.resolve();
            return drop.then(function () { return send("DELETE", "/api/credit", { user: slug, coaster_id: c.id }); });
          })
          .then(function () { noteWrite(); close(true); })
          .catch(function (e) { q("cr_yes").disabled = false; q("cr_msg").textContent = "Couldn't remove it: " + (e.message || e); });
      };
      q("cr_no").focus();
    });
  }
  // "Change ride count" (Carter, 2026-12-25: "Edit undated language isn't great"): how many rides on this
  // coaster have no date. Dated ones stay as they are. The count is read live
  // first, never from a cache. Resolves to the saved answer, or null.
  function editUndated(c, slug) {
    return new Promise(function (resolve) {
      var wrap = document.createElement("div"), was = null, dated = 0, min = 0;
      wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true"); wrap.setAttribute("aria-labelledby", "eu_t");
      wrap.className = "chdlg";
      var step = 'style="font:inherit;font-size:1.3rem;font-weight:600;line-height:1;width:46px;height:46px;flex:none;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:10px;cursor:pointer"';
      wrap.innerHTML = '<div class="chdlg-box">'
        + '<b id="eu_t" style="display:block;font-size:1.05rem;line-height:1.3">How many times have you ridden ' + searchEsc(c.name) + '?</b>'
        + '<span id="eu_sub" style="display:block;color:var(--muted);font-size:.86rem;margin-top:4px">Loading&hellip;</span>'
        + '<div style="display:flex;align-items:center;gap:10px;margin-top:16px">'
        + '<button type="button" id="eu_minus" aria-label="One fewer" disabled ' + step + '>\u2212</button>'
        + '<input id="eu_n" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" aria-label="Number of rides" disabled style="flex:1;min-width:0;height:46px;text-align:center;font:inherit;font-size:1.2rem;font-weight:700;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:10px">'
        + '<button type="button" id="eu_plus" aria-label="One more" disabled ' + step + '>+</button></div>'
        + '<p id="eu_msg" role="alert" style="color:var(--bad);font-size:.84rem;margin:8px 0 0;min-height:1em"></p>'
        + '<div class="chdlg-acts">'
        + '<button type="button" id="eu_no" style="font:inherit;font-weight:600;background:transparent;color:var(--fg);border:1px solid var(--line);border-radius:10px;padding:9px 16px;cursor:pointer">Cancel</button>'
        + '<button type="button" id="eu_yes" disabled style="font:inherit;font-weight:700;background:var(--accentfill);color:var(--onaccent);border:0;border-radius:10px;padding:9px 18px;cursor:pointer">Save</button>'
        + '</div></div>';
      document.body.appendChild(wrap);
      var q = function (id) { return wrap.querySelector("#" + id); };
      var close = function (v) { document.removeEventListener("keydown", key); wrap.remove(); resolve(v); };
      var key = function (e) { if (e.key === "Escape") close(null); };
      document.addEventListener("keydown", key);
      wrap.addEventListener("click", function (e) { if (e.target === wrap) close(null); });
      q("eu_no").onclick = function () { close(null); };
      q("eu_no").focus();
      var val = function () { var v = q("eu_n").value.trim(); return /^\d+$/.test(v) ? Number(v) : NaN; };
      var paint = function () {
        var v = val(), ok = v >= min && v <= 2000;
        q("eu_minus").disabled = !(v > min); q("eu_plus").disabled = v >= 2000;
        ["eu_minus", "eu_plus", "eu_yes"].forEach(function (id) { q(id).style.opacity = q(id).disabled ? ".45" : ""; });
        q("eu_yes").disabled = !ok || v === was;
        q("eu_yes").style.opacity = q("eu_yes").disabled ? ".45" : "";
        q("eu_msg").textContent = q("eu_n").value.trim() && !ok ? (v < min ? "To take it off completely, use Remove from my credits." : "Enter a number up to 2,000.") : "";
      };
      var bump = function (k) { var v = val(); if (isNaN(v)) v = was; q("eu_n").value = Math.max(min, Math.min(2000, v + k)); paint(); };
      q("eu_minus").onclick = function () { bump(-1); };
      q("eu_plus").onclick = function () { bump(1); };
      q("eu_n").oninput = paint;
      q("eu_n").onkeydown = function (e) { if (e.key === "Enter" && !q("eu_yes").disabled) q("eu_yes").onclick(); };
      fetch("/api/rides/" + encodeURIComponent(slug), LIVE)
        .then(function (r) { if (!r.ok) throw new Error("error " + r.status); return r.json(); })
        .then(function (j) {
          var n = 0;
          j.rides.forEach(function (x) { if (x.c === c.id) { if (x.d == null && !x.a) n++; else dated++; } });
          was = n; min = dated ? 0 : 1;
          // With dated rides, this number is only the ones on top of them.
          if (dated) q("eu_t").textContent = "How many more times have you ridden " + c.name + "?";
          q("eu_sub").textContent = dated ? "On top of the " + dated + " ride" + (dated === 1 ? "" : "s") + " you logged with a date." : "Your best guess is fine.";
          q("eu_n").value = was; q("eu_n").disabled = false; paint();
        })
        .catch(function () { q("eu_sub").textContent = ""; q("eu_msg").textContent = "Couldn\u2019t load your rides. Close this and try again."; });
      q("eu_yes").onclick = function () {
        var n = val();
        q("eu_yes").disabled = true; q("eu_msg").textContent = "";
        fetch("/api/undated", { method: "PUT", credentials: "same-origin", headers: { "content-type": "application/json" },
          body: JSON.stringify({ user: slug, coaster_id: c.id, was: was, n: n }) })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ("error " + r.status)); return j; }); })
          .then(function (j) { noteWrite(); close(j); })
          .catch(function (e) { q("eu_yes").disabled = false; q("eu_msg").textContent = "Couldn\u2019t save it: " + (e.message || e); });
      };
    });
  }
  function monthYear(d) {
    var p = String(d).split("-");
    return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][(+p[1] || 1) - 1] + " " + p[0];
  }
  // One date format across the site (Carter, 2026-09-28): "Sep 27, 2026" —
  // the visits', the activity feed's and /changes' — not 9/27/2026. The name
  // stays mdy (month, day, year) so every caller follows without a change.
  function mdy(d) {
    var m = String(d == null ? "" : d).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+m[2] - 1] + " " + (+m[3]) + ", " + m[1]
             : /^\d{4}-\d{2}$/.test(d) ? monthYear(d)
             : String(d == null ? "" : d);
  }
  // Takes a coaster row, or a name and a park.
  function coasterHref(c, park) {
    var obj = c && typeof c === "object";
    return "/park/" + slugify(obj ? c.park : park) + "/" + slugify(obj ? c.name : c);
  }

  // ---- ...and a URL resolves back through every rename ----------------------
  // A rename is not an edge case here, it is how this hobby works: a retheme
  // renames the ride, a buyout renames the park, and a relocation moves one to
  // the other. So the database records every former name — coaster_aliases and
  // park_aliases, which ride along with /api/coasters and therefore with the
  // static coasters.json too — and these two functions spend them.
  //
  // The pages do not redirect on what these return. They look up the thing,
  // then compare parkHref/coasterHref of what they found against the URL that
  // was asked for, and replace the address only when the two differ. That way
  // there is one rule — the canonical URL is whatever the current names make —
  // and no path through here can invent a redirect loop.
  function parkWas(list, slug) {
    var pa = (list && list.parkAliases) || [];
    for (var i = 0; i < pa.length; i++) if (slugify(pa[i].n) === slug) return pa[i].p;
    return null;
  }
  // `list` is what fetchCoasters() resolves to: { coasters, aliases, parkAliases }.
  // `parks` is the fetchParks() map, so a park with no coasters on it yet still
  // has a page.
  function findPark(list, parks, slug) {
    var names = Object.create(null), cs = (list && list.coasters) || [], k, i;
    for (k in (parks || {})) names[k] = 1;
    for (i = 0; i < cs.length; i++) if (cs[i].park) names[cs[i].park] = 1;
    for (k in names) if (slugify(k) === slug) return k;
    var was = parkWas(list, slug);
    return (was && names[was]) ? was : null;
  }
  // Four attempts, in the order they are most likely, and each one narrower
  // than a plain name search would be. Returns the coaster row or null.
  function findCoaster(list, parkSlug, nameSlug) {
    var cs = (list && list.coasters) || [], i, c;
    // 1. Both segments as they stand. The overwhelmingly common case.
    for (i = 0; i < cs.length; i++)
      if (slugify(cs[i].park) === parkSlug && slugify(cs[i].name) === nameSlug) return cs[i];
    // 2. The park was renamed and the ride was not — a buyout, a sponsor.
    var pk = parkWas(list, parkSlug);
    if (pk) for (i = 0; i < cs.length; i++)
      if (cs[i].park === pk && slugify(cs[i].name) === nameSlug) return cs[i];
    // 3. The ride was renamed at a park that still has its name — a retheme.
    //    Intimidator at Carowinds is Thunder Striker now, and the old link
    //    should land on it rather than read as a missing coaster.
    var byId = Object.create(null);
    for (i = 0; i < cs.length; i++) byId[cs[i].id] = cs[i];
    var al = (list && list.aliases) || [], elsewhere = [];
    for (i = 0; i < al.length; i++) {
      if (slugify(al[i].n) !== nameSlug) continue;
      c = byId[al[i].c];
      if (!c) continue;
      if (slugify(c.park) === parkSlug || (pk && c.park === pk)) return c;
      if (elsewhere.indexOf(c) < 0) elsewhere.push(c);
    }
    // 4. Nothing in the URL's park matched. A ride that moved — a relocation,
    //    or a park rename nobody recorded — is still findable by name alone,
    //    but ONLY where the name picks out exactly one ride: "wacky-worm" is
    //    ten different coasters and guessing between them is worse than a 404.
    var byName = cs.filter(function (x) { return slugify(x.name) === nameSlug; });
    if (byName.length === 1) return byName[0];
    if (!byName.length && elsewhere.length === 1) return elsewhere[0];
    return null;
  }
  // Every former name this coaster has worn, for the line that says so.
  //
  // Minus the ones that are the current name in different punctuation. Seventeen
  // of the table's aliases are exactly that — "Flash: Vertical Velocity*" under
  // Flash: Vertical Velocity, "Rollies Coaster" under Rollie's Coaster — because
  // they came in from imports that spelled it differently, not from a rename.
  // They are real and they still resolve; they are just not news, and printing
  // "Formerly Flash: Vertical Velocity" on Flash: Vertical Velocity reads as a
  // bug. Same slug, same name as far as a URL is concerned.
  //
  // Widened 2026-09-26 when search started labelling old names ("formerly
  // Vortex"): the table also holds spellings off import sheets that are more
  // than punctuation — "Space Mountain (2005-)", "Racer 75 [left]", "The
  // Voyage", "Top Thrill" under Top Thrill 2, "Catwoman's Whip". isPastName()
  // drops a name that is the current one once brackets, asterisks, a leading
  // "The" and punctuation are gone, that contains or is contained by it, or
  // that is two letters off it. What is left is a real rename: Vortex ->
  // Patriot, Intimidator -> Thunder Striker, Avalanche -> Reptilian. A few
  // import labels still pass ("Pinfari Galaxy" on a traveling show's coaster),
  // because nothing in the name says they are not one.
  function squashName(t) {
    return String(t || "").toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, "").replace(/\*/g, "")
      .replace(/^\s*the\s+/, "").replace(/[^a-z0-9]/g, "");
  }
  function nearlySame(a, b) {
    if (Math.abs(a.length - b.length) > 2) return false;
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++)
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length] <= 2;
  }
  function isPastName(former, current) {
    var x = squashName(former), y = squashName(current);
    if (!x || x === y) return false;
    // The current name plus a subtitle it dropped is a real past name:
    // "Rita - Queen of Speed" under Rita (Carter, 2026-12-11).
    var f = String(former || ""), cur = String(current || "");
    if (cur && f.toLowerCase().indexOf(cur.toLowerCase()) === 0 && /^\s*[-–—:]\s+\S/.test(f.slice(cur.length))) return true;
    if ((x.length >= 4 && y.indexOf(x) >= 0) || (y.length >= 4 && x.indexOf(y) >= 0)) return false;
    return !nearlySame(x, y);
  }
  // A park's former name worth saying: not the current one minus its city in
  // brackets ("Boomers!" under "Boomers! (El Cajon)" is only how the site told
  // two parks apart) or minus punctuation (Carter, 2026-12-11).
  // A park's alias is shown as "Formerly ..." only when it reads as a different
  // name. Near-copies stay in the data (search and list imports match on them)
  // but are not shown (Carter, 2026-12-14, of "Woodlands Park, Maidenhead" on
  // Woodlands Park (Maidenhead): "find similar parks where former names are very
  // very similar"): the same words give or take filler (Park, Family, Resort,
  // the town in a qualifier: Barth / Barth Family, Heide Park / Heide Park
  // Resort, Woodlands Park, Maidenhead / Woodlands Park (Maidenhead)), or a
  // spelling slip of two letters or fewer (Friezeitpark). Paramount's Kings
  // Island or Six Flags Kentucky Kingdom still show: those words are the name.
  var PARK_FILLER = /^(the|and|of|park|parc|parque|amusement|amusements|theme|family|families|travelling|resort|fec|inc|zoo|water)$/;
  function parkWords(t) {
    return String(t || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
  }
  // The qualifier's words: in brackets, after a comma, or after " - ".
  function parkPlaceWords(t) {
    var s = String(t || ""), q = [];
    s.replace(/\(([^)]*)\)/g, function (m, x) { q.push(x); return ""; });
    var c = s.replace(/\([^)]*\)/g, "").split(/,| - /); if (c.length > 1) q = q.concat(c.slice(1));
    return parkWords(q.join(" "));
  }
  function nearName(a, b) {
    var x = parkWords(a), y = parkWords(b), place = parkPlaceWords(a).concat(parkPlaceWords(b));
    var extra = function (p, q) { return p.filter(function (w) { return q.indexOf(w) < 0; }); };
    var filler = function (ws) { return ws.every(function (w) { return PARK_FILLER.test(w) || place.indexOf(w) >= 0; }); };
    if (filler(extra(x, y)) && filler(extra(y, x))) return true;
    var s = x.join(""), t = y.join("");
    if (Math.min(s.length, t.length) < 8 || Math.abs(s.length - t.length) > 2) return false;
    var prev = [], cur, i, j;
    for (j = 0; j <= t.length; j++) prev[j] = j;
    for (i = 1; i <= s.length; i++) {
      cur = [i];
      for (j = 1; j <= t.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[t.length] <= 2;
  }
  function parkPastName(former, current) {
    var x = squashName(former);
    return !!x && x !== squashName(current) && !nearName(former, current);
  }
  function formerNames(list, id, current) {
    var seen = {};
    return ((list && list.aliases) || [])
      .filter(function (a) {
        if (a.c !== id || a.s || !isPastName(a.n, current)) return false;
        var k = squashName(a.n); if (seen[k]) return false; seen[k] = 1; return true;
      })
      // Names only, no years (Carter, 2026-12-22: "remove dates altogether");
      // where the day of a rename is known (`d`), the latest name comes first.
      .sort(function (a, b) { return a.d === b.d ? 0 : !a.d ? 1 : !b.d ? -1 : a.d < b.d ? 1 : -1; })
      .map(function (a) { return a.n; });
  }

  // The pages that exist per rider, i.e. everything but Home. Used for both
  // the header links and the rider picker so the two can't disagree.
  // Pages that belong to one rider and take a /user/<slug>/ prefix. Add new is
  // deliberately absent: it edits the shared database, so it reads the same
  // whoever is looking at it.
  var PER_RIDER = ["count", "profile", "rankings", "map"];

  // Wire the header for a page ("home" | "profile" | "riders" | "count" |
  // "rankings"): point the per-rider links at the current person, mark the
  // active link, and render the rider picker (alphabetical).
  // ---- Theme ---------------------------------------------------------------
  // LIGHT is the default (Carter, 2026-09-27: "make the site default to light
  // mode when opening for the first time"); it used to be dark. The CSS still
  // draws dark without help and light under data-theme="light", which the
  // snippet in every page's <head> sets before paint unless "dark" is stored.
  // The toggle stores both answers, so anyone who ever chose dark keeps it.
  //
  // The system preference is deliberately NOT consulted: one site-wide default,
  // then the toggle.
  var THEME_KEY = "ch_theme";
  // Light or dark is the device's setting (Carter, 2026-10-30: "if light/dark
  // mode follows the phone reliably remove the toggle"). On a desktop the
  // toggle came back the same day ("readd dark mode toggle to desktop only"),
  // so there a choice made with it wins; a phone never reads it.
  function phoneTheme() { return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; }
  function isDesktop() { return !!(window.matchMedia && window.matchMedia("(min-width:681px)").matches); }
  function readTheme() {
    var t = null;
    try { if (isDesktop()) t = window.localStorage.getItem(THEME_KEY); } catch (e) {}
    return t === "dark" || t === "light" ? t : phoneTheme();
  }
  if (typeof window !== "undefined" && window.matchMedia) {
    var _mq = window.matchMedia("(prefers-color-scheme: dark)"), _onMq = function () { applyTheme(readTheme()); };
    if (_mq.addEventListener) _mq.addEventListener("change", _onMq); else if (_mq.addListener) _mq.addListener(_onMq);
  }
  // ---- inside the iPhone/Android app (Capacitor, 2026-10-30) ---------------
  // The app is this site in a native shell (app/). Capacitor puts its bridge on
  // window before any page script runs; a browser has none of it, so every use
  // here is a no-op on the web.
  function inApp() {
    var C = typeof window !== "undefined" && window.Capacitor;
    return !!(C && C.isNativePlatform && C.isNativePlatform());
  }
  function nativePlugin(name) {
    return inApp() && window.Capacitor.Plugins ? window.Capacitor.Plugins[name] || null : null;
  }
  // Once per page: mark <html> for CSS, and open links off coasterhub.org in an
  // in-app browser sheet instead of leaving the app for Safari.
  // ---- swipe from the left edge = Back, done by the page (2026-11-17) --------
  // iOS's own back gesture slides a snapshot of the WHOLE screen, bars and
  // all, and where it has no snapshot of the page underneath it paints a flat
  // colour — so a swipe turned everything white (or black) (Carter,
  // 2026-11-17: "make it where the bars at the top and bottom stay"). Here the
  // finger moves only what is between the bars; let go past a third of the
  // screen (or flick) and it is history.back(), with the arriving page shown
  // as is, since the slide already happened. Only in an app build that has
  // turned the native gesture off and says so in its user agent ("CHSwipe/1",
  // app/capacitor.config.json) — any older build keeps the native gesture,
  // and no browser ever runs this.
  // What each page looked like (its header band and title), kept so the swipe
  // back can draw a stand-in for the page underneath: a web page cannot draw
  // the previous page itself (Carter, 2026-11-26: "still getting white screens
  // in the back"). And which page each one was opened from.
  function ghostKey(path) { return "ch_ghost_" + path; }
  function saveGhost() {
    try {
      var hero = document.querySelector("section.hero"), h1 = hero && hero.querySelector("h1");
      var cs = hero ? getComputedStyle(hero) : null, nav = document.querySelector("header.nav");
      var g = { t: h1 ? h1.textContent.replace(/\s+/g, " ").trim().slice(0, 60) : (document.title || "").split(" \u2014 ")[0],
        bi: cs ? cs.backgroundImage : "", bc: cs ? cs.backgroundColor : "", bs: cs ? cs.backgroundSize : "", bp: cs ? cs.backgroundPosition : "",
        fg: cs ? cs.color : "", h: hero ? Math.min(hero.offsetHeight, 420) : 0, top: nav ? nav.offsetHeight : 0 };
      // And a copy of what was on screen, with the page's own styles, so the
      // swipe back shows the real page rather than a title (Carter,
      // 2026-11-26: "old pages have titles but they're not loaded at all").
      // Only down to just past the bottom of the screen, and only while it is
      // small enough to keep; a big page falls back to its header band.
      try {
        // Only what is on screen: anything above it becomes empty space of the
        // same height, anything below it is left out, and a big element is
        // opened up and taken apart the same way (a long list keeps only the
        // rows you could see). Small enough to keep, even on /parks.
        var vh = window.innerHeight, parts = [], size = 0;
        var esc = function (t) { return t.replace(/&/g, "&amp;").replace(/</g, "&lt;"); };
        var snap = function (el, depth) {
          var r = el.getBoundingClientRect();
          if (r.top > vh * 1.15) return "";
          if (r.bottom < -40) return r.height ? '<div style="height:' + Math.round(r.height) + 'px"></div>' : "";
          var h = el.outerHTML;
          if (h.length < 24000 || depth > 7 || !el.children.length) return h;
          var shell = el.cloneNode(false).outerHTML, cut = shell.lastIndexOf("</");
          var open = cut > 0 ? shell.slice(0, cut) : shell, close = cut > 0 ? shell.slice(cut) : "";
          var inner = "";
          Array.prototype.forEach.call(el.childNodes, function (n) {
            if (n.nodeType === 1) inner += snap(n, depth + 1);
            else if (n.nodeType === 3) inner += esc(n.textContent);
          });
          return open + inner + close;
        };
        Array.prototype.forEach.call(document.body.children, function (el) {
          if (size < 0) return;
          var t = el.tagName;
          if (t === "SCRIPT" || t === "STYLE" || t === "LINK" || t === "TEMPLATE" || el.hidden) return;
          if (el.matches("header.nav, .tabbar, .edgeghost, .edgeshade, footer.site")) return;
          var csx = getComputedStyle(el);
          if (csx.position === "fixed" || csx.display === "none") return;
          var h = snap(el, 0); size += h.length;
          if (size > 300000) { size = -1; return; }
          parts.push(h);
        });
        if (size > 0) {
          var css = Array.prototype.map.call(document.querySelectorAll("head style"), function (st) { return st.textContent; }).join("\n");
          if (css.length < 150000) g.css = css;
          g.html = parts.join("");
          g.y = Math.round(window.scrollY);
        }
      } catch (e2) {}
      var key = ghostKey(location.pathname + location.search);
      try { sessionStorage.setItem(key, JSON.stringify(g)); }
      catch (e3) { delete g.html; delete g.css; try { sessionStorage.setItem(key, JSON.stringify(g)); } catch (e4) {} }
      // Keep the last dozen pages' copies, so the storage never fills.
      try {
        var list = JSON.parse(sessionStorage.getItem("ch_ghosts") || "[]").filter(function (k) { return k !== key; });
        list.push(key);
        while (list.length > 12) sessionStorage.removeItem(list.shift());
        sessionStorage.setItem("ch_ghosts", JSON.stringify(list));
      } catch (e5) {}
    } catch (e) {}
  }
  function notePrev() {
    try {
      var nav0 = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
      if (nav0 && nav0.type !== "navigate") return;
      var r = document.referrer ? new URL(document.referrer) : null;
      if (r && r.origin === location.origin && r.pathname + r.search !== location.pathname + location.search)
        sessionStorage.setItem("ch_prev_" + location.pathname + location.search, r.pathname + r.search);
    } catch (e) {}
  }
  function ghostEl() {
    var g = null;
    try {
      var prev = sessionStorage.getItem("ch_prev_" + location.pathname + location.search);
      if (prev) g = JSON.parse(sessionStorage.getItem(ghostKey(prev)) || "null");
    } catch (e) {}
    var el = document.createElement("div"); el.className = "edgeghost";
    if (g && g.html) {
      // The page's own styles, kept to the copy (@scope, iOS 17.4+): a browser
      // without it shows the copy in the site's shared styles only.
      var scoped = g.css && typeof CSSScopeRule !== "undefined" ? "<style>@scope (.edgeghost) {" + g.css + "}</style>" : "";
      el.innerHTML = scoped + '<div class="ghbody" style="margin-top:' + (g.top || 0) + 'px;transform:translateY(' + (-(g.y || 0)) + 'px)">' + g.html + "</div>";
      return el;
    }
    if (g) {
      var hd = document.createElement("div"); hd.className = "gh";
      hd.style.marginTop = (g.top || 0) + "px";
      hd.style.minHeight = (g.h || 0) + "px";
      if (g.bi && g.bi !== "none") hd.style.backgroundImage = g.bi;
      if (g.bc) hd.style.backgroundColor = g.bc;
      if (g.bs) hd.style.backgroundSize = g.bs;
      if (g.bp) hd.style.backgroundPosition = g.bp;
      if (g.fg) hd.style.color = g.fg;
      var b = document.createElement("b"); b.textContent = g.t || ""; hd.appendChild(b);
      el.appendChild(hd);
    }
    for (var i = 0; i < 3; i++) { var l = document.createElement("div"); l.className = "gl"; el.appendChild(l); }
    return el;
  }
  function edgeSwipe() {
    if (!/CHSwipe\/1/.test(navigator.userAgent || "")) return;
    notePrev();
    window.addEventListener("pagehide", saveGhost);
    document.addEventListener("visibilitychange", function () { if (document.hidden) saveGhost(); });
    // Saved once the page has drawn its header too, for a swipe from the next page.
    setTimeout(saveGhost, 1500);
    var ghost = null;
    var EDGE = 24, sx = 0, sy = 0, st = 0, dx = 0, trail = [], on = false, dead = false, els = [], shade = null;
    // With no history to go back to, a page you went into still swipes back,
    // to its parent (Parks, Coasters, Locations … go to Explore; Carter,
    // 2026-11-26: "I can't go back again to explore").
    var canBack = function () {
      if (document.documentElement.classList.contains("detail") && window.__chBack) return true;
      var n = window.navigation;
      if (n && typeof n.canGoBack === "boolean") return n.canGoBack;
      return history.length > 1;
    };
    var movers = function () {
      return Array.prototype.filter.call(document.body.children, function (el) {
        var t = el.tagName;
        // Not the bars, and nothing fixed (pull-to-refresh, pills, menus):
        // those position themselves, and their own transform must survive.
        return t !== "SCRIPT" && t !== "STYLE" && t !== "LINK" && t !== "TEMPLATE"
          && !el.matches("header.nav, .tabbar") && !el.hidden && getComputedStyle(el).position !== "fixed";
      });
    };
    var set = function (x, ms) {
      var tr = ms ? "transform " + ms + "ms cubic-bezier(.2,.8,.2,1)" : "none";
      els.forEach(function (el) { el.style.transition = tr; el.style.transform = x ? "translateX(" + x + "px)" : ""; });
      if (shade) { shade.style.transition = ms ? "transform " + ms + "ms cubic-bezier(.2,.8,.2,1), opacity " + ms + "ms" : "none";
        shade.style.transform = "translateX(" + x + "px)"; shade.style.opacity = x ? "1" : "0"; }
      // The page underneath eases in from a little to the left, as on iOS.
      if (ghost) { var w0 = window.innerWidth; ghost.style.transition = ms ? "transform " + ms + "ms cubic-bezier(.2,.8,.2,1)" : "none";
        var off = -0.28 * (w0 - x);
        ghost.style.transform = "translateX(" + off + "px)";
        // Only the strip the page has uncovered, so it never shows through gaps in the page.
        ghost.style.clipPath = "inset(0 " + Math.max(0, w0 - x + off) + "px 0 0)";
        if (ms) ghost.style.transition += ", clip-path " + ms + "ms cubic-bezier(.2,.8,.2,1)"; }
    };
    var reset = function () {
      els.forEach(function (el) { el.style.transition = ""; el.style.transform = ""; el.style.willChange = ""; });
      els = []; if (shade && shade.parentNode) shade.parentNode.removeChild(shade); shade = null;
      if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost); ghost = null;
      document.documentElement.classList.remove("edgeswiping");
    };
    document.addEventListener("touchstart", function (e) {
      on = false; dead = false;
      if (e.touches.length !== 1) return;
      var t = e.touches[0];
      if (t.clientX > EDGE || !canBack()) return;
      sx = t.clientX; sy = t.clientY; st = Date.now(); dx = 0; trail = []; on = true;
    }, { passive: true });
    document.addEventListener("touchmove", function (e) {
      if (!on || dead) return;
      var t = e.touches[0], mx = t.clientX - sx, my = t.clientY - sy;
      if (!els.length) {
        if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { dead = true; return; }   // a scroll, not a swipe
        if (mx < 8) return;
        els = movers();
        els.forEach(function (el) { el.style.willChange = "transform"; });
        shade = document.createElement("div"); shade.className = "edgeshade"; document.body.appendChild(shade);
        // Under the top bar, not through it (Carter, 2026-11-26).
        var nb = document.querySelector("header.nav"); if (nb) shade.style.top = nb.getBoundingClientRect().bottom + "px";
        ghost = ghostEl(); document.body.appendChild(ghost);
        document.documentElement.classList.add("edgeswiping");
      }
      e.preventDefault();
      dx = Math.max(0, mx);
      var now = Date.now(); trail.push([now, dx]);
      while (trail.length > 2 && now - trail[0][0] > 100) trail.shift();
      set(dx, 0);
    }, { passive: false });
    var end = function () {
      if (!on) return; on = false;
      if (!els.length) return;
      // A flick is speed over the last tenth of a second, not the whole drag:
      // a slow pull let go early must snap back.
      var w = window.innerWidth, f = trail[0] || [st, 0], v = (dx - f[1]) / Math.max(1, Date.now() - f[0]);
      if (dx > w / 3 || (v > 0.5 && dx > 40)) {
        set(w, 180);
        try { haptic(); } catch (x) {}
        // The page under the bars has already slid away: the arriving one
        // must not slide in again.
        markTransition("same");
        setTimeout(function () { if (window.__chBack) window.__chBack(true); else history.back(); }, 170);
      } else {
        set(0, 200);
        setTimeout(reset, 210);
      }
    };
    document.addEventListener("touchend", end, { passive: true });
    document.addEventListener("touchcancel", end, { passive: true });
    // Back here from the page cache, still slid out: put it back.
    window.addEventListener("pageshow", function (e) { if (e.persisted) reset(); });
  }
  // The wordmark as ten letters, one sprite row each, for the fold into CH
  // (508 units wide: Hub moved 18 further from Coaster on 2026-12-08, then 12 of those back):
  // the phone header's logo and the app's launch screen both draw it.
  function chLetters() {
    var LET = [["c", 0, 95], ["o", 95, 145], ["a", 145, 196], ["s", 196, 234], ["t", 234, 261], ["e", 261, 309],
               ["r", 309, 345], ["H", 351, 410], ["u", 410, 458], ["b", 458, 508]], S = 30 / 120;
    return '<span class="g">' + LET.map(function (L, i) {
      var mid = (L[1] + L[2]) / 2, k = L[0] === "c" ? "ring" : L[0] === "H" ? "h" : "x";
      return '<i class="' + k + '" style="background-position:0 ' + (-30 * i) + 'px;--dx:' + (-(mid - 60) * S * 0.8).toFixed(1)
        + 'px;--dc:' + Math.round((508 - mid) / 508 * 50) + 'ms;--de:' + Math.round(80 + (mid - 60) / 508 * 120) + 'ms"></i>';
    }).join("") + '</span>';
  }
  // The app's launch screen: once per cold start, CH big on the page's own light
  // or dark background (the native splash's, too) unfolds into the Coaster Hub
  // wordmark — the phone header's fold played backwards — then fades into the
  // page (Carter, 2026-12-08: "small to big", reversing the first cut, which
  // folded the wordmark into CH). The native splash is hidden the moment this
  // is drawn over the page.
  // ?launch=1 shows it in a browser.
  var LAUNCH_CSS = "#chlaunch{position:fixed;inset:0;z-index:2147483000;background:var(--bg,#080e20);display:flex;align-items:center;justify-content:center;transition:opacity .35s ease}"
    + "#chlaunch.out{opacity:0;pointer-events:none}"
    + "#chlaunch .w{position:relative;width:127px;height:30px;transform:scale(2.2);transition:transform .5s cubic-bezier(.3,.7,.2,1) .05s}"
    + "#chlaunch.go .w{transform:scale(2.2) translateX(43px)}"
    + "#chlaunch .g{position:absolute;left:0;top:0;width:127px;height:30px;transform-origin:15px 15px;transition:transform .42s cubic-bezier(.3,.7,.2,1) .06s}"
    + "#chlaunch i{position:absolute;left:0;top:0;width:127px;height:30px;background-image:url(/ch-launch-letters.png?v=20261226a);background-repeat:no-repeat;background-size:127px 300px;"
    + "transition:transform .34s cubic-bezier(.5,0,.3,1) var(--de),opacity .2s ease calc(var(--de) + 150ms)}"
    + ":root[data-theme=light] #chlaunch i{background-image:url(/ch-launch-letters-light.png?v=20261226a)}"
    + "#chlaunch i.ring{transform-origin:15.4px 15px;transition:transform .7s cubic-bezier(.45,0,.2,1)}"
    + "#chlaunch i.h{transition:transform .34s cubic-bezier(.5,0,.3,1)}"
    + "#chlaunch.go .g{transform:scale(1.08)}"
    + "#chlaunch.go i.x{opacity:0;transform:translateX(var(--dx)) scaleX(.4);transition-delay:var(--dc),var(--dc)}"
    + "#chlaunch.go i.h{transform:translateX(-64.6px);transition-delay:70ms}"
    + "#chlaunch.go i.ring{transform:rotate(-360deg)}";
  function launchIntro() {
    var preview = /[?&]launch=1\b/.test(location.search);
    if (!preview) {
      if (!inApp()) return;
      try { if (sessionStorage.getItem("ch_launched")) return; sessionStorage.setItem("ch_launched", "1"); } catch (e) { return; }
    }
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var st = document.createElement("style"); st.textContent = LAUNCH_CSS; document.head.appendChild(st);
    var ov = document.createElement("div"); ov.id = "chlaunch"; ov.className = "go"; ov.setAttribute("aria-hidden", "true");
    ov.innerHTML = '<span class="w">' + chLetters() + '</span>';
    document.body.appendChild(ov);
    var sp = nativePlugin("SplashScreen");
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      if (sp && sp.hide) try { var h = sp.hide({ fadeOutDuration: 150 }); if (h && h.catch) h.catch(function () {}); } catch (e) {}
      var t = still ? 0 : 450;
      if (!still) setTimeout(function () { ov.classList.remove("go"); }, t);
      setTimeout(function () { ov.classList.add("out"); setTimeout(function () { ov.remove(); st.remove(); }, 400); }, t + 1100);
    }); });
  }
  function appShell() {
    launchIntro();
    if (!inApp()) return;
    document.documentElement.classList.add("inapp");
    edgeSwipe();
    pushWire();
    shareWire();
    // A coasterhub.org link tapped elsewhere (Mail, Messages) opens the app
    // (apple-app-site-association, worker.js): go to the page it names.
    var ap = nativePlugin("App");
    if (ap) ap.addListener("appUrlOpen", function (ev) {
      try {
        var u = new URL(ev.url);
        if (u.hostname === "coasterhub.org" && u.pathname + u.search !== location.pathname + location.search) location.href = u.pathname + u.search + u.hash;
      } catch (e) {}
    });
    // Android's back button and back gesture (2026-12-07). An open sheet or
    // menu closes first (they all close on Escape); a page you went into goes
    // back the way the Back arrow does; a tab page goes Home; Home leaves the app.
    if (ap && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === "android") ap.addListener("backButton", function () {
      var open = document.querySelector(".chdlg:not([hidden]), .rbmenu.open, .rbmenu.sheet:not([hidden]), [role=dialog]:not([hidden])");
      var shown = function (el) { return el && document.contains(el) && el.getClientRects().length > 0; };
      if (shown(open)) {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        if (!shown(open)) return;
      }
      if (document.documentElement.classList.contains("detail") && window.__chBack) { window.__chBack(); return; }
      if (location.pathname !== "/") { markTransition("tab"); location.href = "/"; return; }
      ap.exitApp();
    });
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a || e.defaultPrevented) return;
      var u; try { u = new URL(a.href, location.href); } catch (x) { return; }
      if (!/^https?:$/.test(u.protocol) || u.hostname === location.hostname) return;
      var br = nativePlugin("Browser"); if (!br) return;
      e.preventDefault();
      br.open({ url: u.href });
    });
  }

  // ---- notifications, in the app (2026-10-30) ------------------------------
  // The phone's Firebase token goes to /api/push/token once you allow
  // notifications; worker.js sends "X followed you" and "X logged a day".
  // Asked at a moment it makes sense (after you follow someone, after you log a
  // day), never on a cold launch. Re-sent weekly, or when the token or rider
  // changes, so the server's copy stays fresh.
  var PUSH_KEY = "ch_push";
  function pushSend(tok, slug) {
    var key = tok + "|" + slug, was = null;
    try { was = JSON.parse(window.localStorage.getItem(PUSH_KEY) || "null"); } catch (e) {}
    if (was && was.k === key && Date.now() - was.at < 7 * 86400000) return Promise.resolve(true);
    return fetch("/api/push/token", { method: "POST", credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: tok, platform: (window.Capacitor.getPlatform && window.Capacitor.getPlatform()) || null }) })
      .then(function (r) {
        if (r.ok) { try { window.localStorage.setItem(PUSH_KEY, JSON.stringify({ k: key, at: Date.now() })); } catch (e) {} }
        return r.ok;
      });
  }
  function pushSync(ask) {
    var fm = nativePlugin("FirebaseMessaging");
    if (!fm) return Promise.resolve(false);
    return me().then(function (a) {
      if (!a || !a.slug) return false;
      return fm.checkPermissions().then(function (p) {
        if (p.receive === "granted") return true;
        if (p.receive === "prompt" && ask) return fm.requestPermissions().then(function (q) { return q.receive === "granted"; });
        return false;
      }).then(function (ok) {
        return ok ? fm.getToken().then(function (t) { return t && t.token ? pushSend(t.token, a.slug) : false; }) : false;
      });
    }).catch(function () { return false; });
  }
  function askPush() { return pushSync(true); }
  // Signing out: this phone stops getting the account's notifications.
  function pushForget() {
    var fm = nativePlugin("FirebaseMessaging");
    try { window.localStorage.removeItem(PUSH_KEY); } catch (e) {}
    if (!fm) return Promise.resolve();
    return fm.getToken().then(function (t) {
      if (!t || !t.token) return;
      return fetch("/api/push/token", { method: "DELETE", credentials: "same-origin",
        headers: { "content-type": "application/json" }, body: JSON.stringify({ token: t.token }) });
    }).catch(function () {});
  }
  // A notification drawn by the page: a card at the top, tap to open, flick up
  // or wait to dismiss (Carter, 2026-12-22: "Popups would be cool").
  var popEl = null, popT = null;
  function popup(o) {
    if (popEl) popEl.remove();
    clearTimeout(popT);
    var to = o.url && /^\/(?!\/)/.test(o.url) ? o.url : "";
    var el = popEl = document.createElement(to ? "a" : "div");
    if (to) el.href = to;
    el.className = "chpop"; el.setAttribute("role", "status");
    el.innerHTML = '<img src="/apple-touch-icon.png" alt="" width="38" height="38"><span><b></b><i></i></span>';
    el.querySelector("b").textContent = o.title || "Coaster Hub";
    el.querySelector("i").textContent = o.body || "";
    document.body.appendChild(el);
    var hide = function () { el.classList.remove("show"); clearTimeout(popT); setTimeout(function () { el.remove(); if (popEl === el) popEl = null; }, 300); };
    var y0 = null, flicked = false;
    el.addEventListener("touchstart", function (e) { y0 = e.touches[0].clientY; flicked = false; }, { passive: true });
    el.addEventListener("touchmove", function (e) { if (y0 != null && y0 - e.touches[0].clientY > 18) { flicked = true; y0 = null; hide(); } }, { passive: true });
    el.addEventListener("click", function (e) { if (flicked) { e.preventDefault(); return; } hide(); });
    void el.offsetWidth; el.classList.add("show");
    haptic();
    popT = setTimeout(hide, 6000);
  }
  function pushWire() {
    var fm = nativePlugin("FirebaseMessaging");
    if (!fm) return;
    // Tapped a notification: open the page it is about.
    fm.addListener("notificationActionPerformed", function (ev) {
      var u = ev && ev.notification && ev.notification.data && ev.notification.data.url;
      if (u && u.charAt(0) === "/") location.href = u;
    });
    fm.addListener("tokenReceived", function () { pushSync(false); });
    // One arriving while the app is open. Android shows nothing itself then, so
    // the page does (popup). The iPhone shows its own banner, except in builds
    // that say CHPop/1 (capacitor.config.json turns the banner off there).
    fm.addListener("notificationReceived", function (ev) {
      var n = ev && ev.notification, os = window.Capacitor.getPlatform && window.Capacitor.getPlatform();
      if (!n || !(n.title || n.body)) return;
      if (os === "ios" && !/CHPop\/1/.test(navigator.userAgent || "")) return;
      popup({ title: n.title, body: n.body, url: n.data && n.data.url });
    });
    pushSync(false);
  }

  function applyTheme(t) {
    var el = document.documentElement;
    if (t === "light") el.setAttribute("data-theme", "light");
    else el.removeAttribute("data-theme");
    // Colour the browser's own chrome (iOS status bar, Android address bar) to
    // match, or a light page keeps a dark notch above it. Since 2026-08-03.
    // On Carter's iPhone (2026-10-01) the strip only picks up a change when a
    // page loads, not on the flip itself; that looks like iOS, not this code,
    // which is unchanged from when it flipped live. Without the tag the
    // home-screen app had nothing to go on and never changed at all.
    var m = document.querySelector('meta[name="theme-color"]');
    if (!m) {
      m = document.createElement("meta");
      m.setAttribute("name", "theme-color");
      document.head.appendChild(m);
    }
    m.setAttribute("content", t === "light" ? "#f5f5f3" : "#080e20");
    // In the app the status bar is native: tell it directly, which also
    // sidesteps the next-page-load lag above.
    var sb = nativePlugin("StatusBar");
    if (sb) { try { sb.setStyle({ style: t === "light" ? "LIGHT" : "DARK" }); } catch (e) {} }

    // Anything painted with JS rather than CSS — Chart.js canvases, Leaflet
    // markers — has to be told, or it keeps the palette it was built with.
    try {
      el.dispatchEvent(new CustomEvent("ch:themechange", { detail: { theme: t } }));
    } catch (e) { /* CustomEvent is everywhere we support; never block the toggle */ }
  }

  var SUN = '<path d="M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4'
          + 'M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4"/><circle cx="12" cy="12" r="4"/>';
  var MOON = '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>';

  // `atStart` is true only inside the #people group, where the toggle sits to
  // the left of "Viewing <rider>". Log and Add have no picker, so there it is
  // appended to the nav instead — prepending put it left of the wordmark and
  // shoved the whole brand into the middle of the header.
  // ---- who is signed in ----------------------------------------------------
  // One request per page load, shared by everything that asks.
  // Since 2026-12-28 (speed) a page starts from the last answer (ACCT_KEY) while the site is
  // asked again: every page used to wait on this before it could draw anything of yours.
  // If the site says somebody else, or nobody, the saved answer goes and the page loads
  // again. Never on the pages that act on who you are (STRICT); every save is still
  // checked by the site, whatever this says. No email is kept in it.
  var mePromise = null;
  var ME_KEY = "ch_me";   // the last signed-in slug, for decisions made before /api/auth/me answers
  // Your picture, drawn at once in the header and on the Me tab (Carter,
  // 2026-12-23: signed in, every page looked signed out for a second). For
  // drawing only: whether you ARE signed in is still /api/auth/me's to say.
  var FACE_KEY = "ch_face";
  function savedFace() {
    try { var f = JSON.parse(window.localStorage.getItem(FACE_KEY) || "null"); return f && f.slug && f.slug === window.localStorage.getItem(ME_KEY) ? f : null; }
    catch (e) { return null; }
  }
  // Draw the saved face now, then again only if the real answer differs.
  function withFace(draw) {
    var was = savedFace(), key = function (a) { return a ? [a.slug, a.name, a.avatar].join("|") : ""; };
    if (was) draw(was);
    me().then(function (a) {
      if (!a && savedFace()) return;   // no answer (offline): the saved one stands
      if (key(a) !== key(was)) draw(a);
    });
  }
  // "Which location did you ride it at?" (Carter, 2026-12-28): a rider added a chain's ride
  // without the branch. Asked once, wherever they next open the site; the answer moves it on
  // their count (worker placeAnswer). Tapped away unanswered, it waits for the next visit.
  function askPlaces() {
    try { if (window.sessionStorage.getItem("ch_askp") || STRICT.test(location.pathname)) return; } catch (e) { return; }
    fetch("/api/place-asks", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.ok ? r.json() : { asks: [] }; }).then(function (d) {
      var asks = (d && d.asks) || [], i = 0, moved = false, busy = false, E = searchEsc, was = document.activeElement;
      if (!asks.length || document.querySelector(".chdlg")) return;
      var w = document.createElement("div");
      w.className = "chdlg fpdlg"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.setAttribute("aria-labelledby", "fp_t");
      var draw = function () {
        var a = asks[i];
        w.innerHTML = '<div class="chdlg-box" tabindex="-1"><b id="fp_t">' + E(a.name) + ' at ' + E(a.park) + '</b>'
          + '<p class="fphint">This credit was logged in your coaster count. Which location did you ride it at?' + (asks.length > 1 ? ' (' + (i + 1) + ' of ' + asks.length + ')' : '') + '</p>'
          + '<div class="fplist">' + a.options.map(function (o) {
              var y = function (t) { return String(t || "").slice(0, 4).replace("?", ""); };
              var yrs = o.closed ? (y(o.opened) && y(o.closed) ? y(o.opened) + "\u2013" + y(o.closed) : "Closed") : y(o.opened) ? "Opened " + y(o.opened) : "";
              var town = o.city ? o.city + (o.region ? ", " + o.region.replace(/, US$/, "") : "") : o.park;
              return '<button type="button" class="fprow" data-to="' + o.id + '"><b>' + E(town) + '</b><span>'
                + [E(o.park), E(yrs), o.had ? "already on your count" : ""].filter(Boolean).join(" \u00b7 ") + '</span></button>';
            }).join("") + '</div>'
          + '<div class="chdlg-acts"><button type="button" class="btn sm fpno" data-to="0">I\u2019m not sure</button></div></div>';
        w.querySelector(".chdlg-box").focus();
      };
      var close = function () {
        document.removeEventListener("keydown", key); w.remove();
        try { window.sessionStorage.setItem("ch_askp", "1"); } catch (e) {}
        if (moved) location.reload(); else if (was && was.focus) was.focus();
      };
      var key = function (e) { if (e.key === "Escape" && !busy) close(); };
      w.addEventListener("click", function (e) {
        if (busy) return;
        if (e.target === w) { close(); return; }
        var b = e.target.closest && e.target.closest("[data-to]"); if (!b) return;
        var to = +b.getAttribute("data-to"); busy = true; b.disabled = true;
        fetch("/api/place-asks", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: asks[i].id, to: to }) })
          .then(function (r) {
            // 409: answered already, on another device.
            if (!r.ok && r.status !== 409) throw new Error(r.status);
            if (r.ok && to) { moved = true; noteWrite(); }
            busy = false; i++;
            if (i < asks.length) draw(); else close();
          })
          .catch(function () { busy = false; b.disabled = false; toast("That didn\u2019t save. Please try again."); });
      });
      document.addEventListener("keydown", key);
      document.body.appendChild(w); draw();
    }).catch(function () {});
  }
  // Accounts linked to this one (worker linkedAccounts; Carter, 2027-01-01, for a parent who keeps
  // her kids' counts too): signed into the other without its password. Rides still waiting for
  // signal are this account's, and the other one could not send them, so they have to go first.
  // `page` is the kind of page to land on: theirs of the one you were on. Unsaved edits stop it
  // (rankings.html sets CoasterHub.unsaved), since they belong to the account being left.
  function switchTo(slug, page) {
    if (api.unsaved && api.unsaved()) return Promise.reject(new Error("You have changes that aren\u2019t saved. Save or cancel them first."));
    if (outbox().length) { flushOutbox(); return Promise.reject(new Error("You have rides waiting to send. Switch once they\u2019ve gone.")); }
    return fetch("/api/auth/switch", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug: slug }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error("Couldn\u2019t switch. Please try again."); return d; }); })
      .then(function (d) {
        try {
          [ME_KEY, FACE_KEY, ACCT_KEY, FOL_KEY, "ch_hero3", "ch_home", "ch_feat"].forEach(function (k) { window.localStorage.removeItem(k); });
          window.localStorage.setItem("ch_rider", d.slug);
          window.sessionStorage.setItem("ch_switched", d.name || d.slug);
        } catch (e) {}
        noteWrite();
        location.href = userPageHref(d.slug, page || "profile");
      });
  }
  if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", function () {
    try {
      var n = window.sessionStorage.getItem("ch_switched"); if (!n) return;
      window.sessionStorage.removeItem("ch_switched"); toast("<span>Switched to " + searchEsc(n) + "</span>");
    } catch (e) {}
  });
  // Asked again: signing up happens on a page that has already heard "nobody".
  function refreshMe() { mePromise = null; try { window.localStorage.removeItem(ACCT_KEY); } catch (e) {} return me(); }
  var ACCT_KEY = "ch_acct", STRICT = /^\/(account|admin|edit|sources|welcome|import|add|cutover)(\/|$)/;
  function savedAccount() {
    try {
      if (STRICT.test(location.pathname) || wroteLately()) return null;
      var s = JSON.parse(window.localStorage.getItem(ACCT_KEY) || "null");
      return s && s.a && s.a.slug && s.a.slug === window.localStorage.getItem(ME_KEY) && Date.now() - s.at < 7 * 864e5 ? s.a : null;
    } catch (e) { return null; }
  }
  function saveAccount(a) {
    try {
      if (!a || !a.slug) { window.localStorage.removeItem(ACCT_KEY); return; }
      var c = {}; Object.keys(a).forEach(function (k) { if (k !== "email") c[k] = a[k]; });
      window.localStorage.setItem(ACCT_KEY, JSON.stringify({ at: Date.now(), a: c }));
    } catch (e) {}
  }
  function me() {
    if (!mePromise) {
      // No answer is not "signed out" (Keltan and Carter, 2026-12-28: tapping around quickly,
      // Home and /account asked them to sign in): asked three times, then whoever was
      // signed in here last. Only the server saying "nobody" signs a page out.
      var ask = function (left) {
        return fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
          .then(function (r) { if (!r.ok) throw new Error("auth/me " + r.status); return r.json(); })
          .then(function (d) { if (!d || !("account" in d)) throw new Error("auth/me: no answer"); return d; })
          .catch(function (e) {
            if (!left) throw e;
            return new Promise(function (go) { setTimeout(go, left > 1 ? 300 : 1200); }).then(function () { return ask(left - 1); });
          });
      };
      var was = savedAccount();
      var live = ask(2)
        .then(function (d) {
          var a = (d && d.account) || null; MY_SLUG = a && a.slug;
          saveAccount(a);
          if (a && a.asks) askPlaces();
          try {
            if (a && a.slug) {
              window.localStorage.setItem(ME_KEY, a.slug);
              window.localStorage.setItem(FACE_KEY, JSON.stringify({ slug: a.slug, name: a.name, avatar: a.avatar }));
            } else [ME_KEY, FACE_KEY, FOL_KEY, "ch_hero3", "ch_home", "ch_feat"].forEach(function (k) { window.localStorage.removeItem(k); });
          } catch (e) {}
          return a;
        })
        .catch(function () { var f = was || savedFace(); MY_SLUG = f && f.slug; return f; });   // offline, or the API is down
      if (was) {
        MY_SLUG = was.slug;
        live.then(function (a) { if ((a && a.slug) !== was.slug) location.reload(); });   // the saved answer is gone by now, so once
      }
      mePromise = was ? Promise.resolve(was) : live;
    }
    return mePromise;
  }

  // The header's account control: your initial when signed in, a person outline
  // when not. Both go to /account — one to manage it, one to make one.
  var PERSON = '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0"/>';
  function buildAccountLink(wrap) {
    var a = document.createElement("a");
    wrap.appendChild(a);
    function out() {
      a.className = "acctlink";
      a.removeAttribute("style");
      a.href = "/account";
      a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
        + 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + PERSON + "</svg>";
      a.setAttribute("aria-label", "Sign in");
      a.setAttribute("title", "Sign in");
    }
    out();
    withFace(function (acct) {
      out();
      if (!acct) return;
      var label = acct.name || acct.slug || acct.email;
      // Signed in, this goes to your own profile: that is where the account
      // lives now, and /account only holds the signed-out forms.
      if (acct.slug) a.href = userPageHref(acct.slug, "profile");
      a.className = "acctlink on";
      a.setAttribute("aria-label", "Signed in as " + label);
      a.setAttribute("title", "Signed in as " + label);
      if (acct.avatar) {
        // The picture fills the circle the initial would have sat in, so the
        // control keeps its size and place in the header either way.
        a.innerHTML = "";
        a.style.backgroundImage = 'url("/avatars/' + acct.avatar + '")';
        a.style.backgroundSize = "cover";
        a.style.backgroundPosition = "center";
      } else {
        a.textContent = String(label).trim().charAt(0).toUpperCase();
        if (acct.slug) a.style.cssText += ";" + tint(acct.slug);
      }
      drawWaiting(a);
    });
    me().then(function (acct) { if (acct && acct.admin) waitBubbles(); });
  }
  // How much is waiting for an admin, as bubbles on their picture (Carter,
  // 2026-12-26: "like iphone notification bubbles ... yellow for photos and red
  // for new coasters"). Tapping one opens that queue. The review pages call
  // waitBubbles() after each decision. Nobody else asks for or sees them.
  var WAITING = null, waitT = null;
  // Ask again when the app comes back into view or a page is swiped back to:
  // the number stayed at 1 after the coaster was approved (Carter, 2026-12-27).
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", function () { if (WAITING && !document.hidden) waitBubbles(); });
    window.addEventListener("pageshow", function (e) { if (WAITING && e.persisted) waitBubbles(); });
  }
  // "coasters" is new coasters and suggested fixes together (Carter, 2026-12-28:
  // "Make the number count both"); with only fixes waiting it opens their tab.
  function reviewTab() { return "/sources/review#" + (WAITING && WAITING.fixes && WAITING.fixes >= WAITING.coasters ? "fixes" : "riderAdds"); }
  function drawWaiting(a) {
    a.querySelectorAll(".wb").forEach(function (x) { x.remove(); });
    if (!WAITING) return;
    [["photos", "ph", "photo", "/photo-review"], ["coasters", "co", "new coaster", reviewTab()]].forEach(function (t) {
      var n = WAITING[t[0]]; if (!n) return;
      var s = document.createElement("span");
      s.className = "wb " + t[1]; s.textContent = n > 99 ? "99+" : n;
      s.title = t[0] === "coasters" ? n + " new coasters and fixes waiting" : n + " " + t[2] + (n === 1 ? "" : "s") + " waiting";
      s.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        var here = location.pathname === t[3].split("#")[0];
        location.href = t[3]; if (here) location.reload();
      };
      a.appendChild(s);
    });
  }
  function waitBubbles() {
    clearTimeout(waitT);
    waitT = setTimeout(function () {
      fetch("/api/admin/waiting", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j) return;
        WAITING = j;
        document.querySelectorAll(".acctlink.on").forEach(drawWaiting);
        // The same numbers on the Account menu's review buttons (profile-edit.js).
        document.querySelectorAll("[data-wait]").forEach(function (b) {
          var k = b.getAttribute("data-wait"), n = j[k], was = b.querySelector(".wbn");
          if (k === "coasters") b.setAttribute("data-tab", reviewTab());
          if (was) was.remove();
          if (n) b.insertAdjacentHTML("beforeend", '<span class="wbn ' + (k === "photos" ? "ph" : "co") + '">' + (n > 99 ? "99+" : n) + "</span>");
        });
      }).catch(function () {});
    }, 300);
  }

  // Desktop only: style.css hides it at phone width, where the device decides.
  function buildThemeToggle(wrap, atStart) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "themetoggle";
    b.innerHTML = '<svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
      + 'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + MOON + '</svg>'
      + '<svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
      + 'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SUN + '</svg>';
    function label() {
      var next = readTheme() === "light" ? "dark" : "light";
      b.setAttribute("aria-label", "Switch to " + next + " mode");
      b.setAttribute("title", "Switch to " + next + " mode");
    }
    label();
    b.addEventListener("click", function () {
      var next = readTheme() === "light" ? "dark" : "light";
      try { if (next === phoneTheme()) window.localStorage.removeItem(THEME_KEY); else window.localStorage.setItem(THEME_KEY, next); } catch (e) {}
      applyTheme(next);
      label();
    });
    if (atStart) wrap.insertBefore(b, wrap.firstChild);
    else wrap.appendChild(b);
  }

  // The rider switcher, worn as the hero badge.
  //
  // It used to be a "Viewing <name>" pill in the header. Two controls answering
  // "whose page is this?" — a pill top right and a badge over the headline —
  // was one too many, and the header one was the one nobody looked at: the
  // answer belongs beside the words it changes (Carter's call, 2026-09-17).
  //
  // Global is only offered where there IS an everyone view. /count and
  // /rankings both have one; a profile is one person by definition, so its
  // menu is riders only.
  // /count lost its everyone view on 2026-09-25 (it is /coasters and /parks now).
  var GLOBAL_PAGES = { rankings: 1 };

  function riderBadge(host, page, slug) {
    if (!host || typeof document === "undefined") return;
    slug = slug || "";

    var wrap = document.createElement("div");
    wrap.className = "riderbadge";
    if (host.id) wrap.id = host.id;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "badge pick";
    btn.setAttribute("aria-haspopup", "true");
    btn.setAttribute("aria-expanded", "false");
    var label = document.createElement("span");
    btn.appendChild(label);
    // A chevron, because a badge has been decoration everywhere else on the
    // site and nothing about this one otherwise says there is a list behind it.
    btn.insertAdjacentHTML("beforeend",
      '<svg class="rbarrow" viewBox="0 0 24 24" width="12" height="12" fill="none"'
      + ' stroke="currentColor" stroke-width="3" stroke-linecap="round"'
      + ' stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');

    var menu = document.createElement("div");
    menu.className = "rbmenu";
    menu.hidden = true;
    menu.setAttribute("role", "menu");

    wrap.appendChild(btn);
    host.parentNode.replaceChild(wrap, host);
    // The MENU lives at the end of <body>, not inside the badge.
    //
    // `.hero` is `overflow:hidden` (it clips its own gradients and the track
    // SVG), so a menu absolutely positioned inside it is clipped at the hero's
    // bottom edge. On a desktop the hero is tall enough to hide the problem; on
    // a phone — more so since the hero padding was tightened — the list was cut
    // off mid-way and the last rider could not be reached or scrolled to at all.
    // Exactly the trap profile-edit.js records for the crop dialog: nesting
    // something that has to escape its parent inside a box that clips.
    document.body.appendChild(menu);

    function nameFor(s) {
      if (!s) return "Global";
      for (var i = 0; i < USERS.length; i++) if (USERS[i].slug === s) return USERS[i].name;
      return s;                           // the list has not arrived yet
    }
    function item(value, text, on) {
      return '<button type="button" role="menuitem" class="rbitem' + (on ? " on" : "")
        + '" data-v="' + escAttr(value) + '">' + escAttr(text) + "</button>";
    }
    // A rider row: picture (or initial), name, credits — "Aiden · 187" is also
    // what tells the two Aidens apart (Carter, 2026-10-29).
    var LINKED = [];
    var DUPE = {}, CRED = {}, ME = "", FRIENDS = null;
    function riderItem(u) {
      var av = u.avatar
        ? '<span class="rbav" style="background-image:url(&quot;/avatars/' + escAttr(u.avatar) + '&quot;)"></span>'
        : '<span class="rbav" style="' + tint(u.slug) + '">' + escAttr(String(u.name || u.slug || "?").trim().charAt(0).toUpperCase()) + "</span>";
      var n = CRED[u.slug];
      return '<button type="button" role="menuitem" class="rbitem rbrider' + (u.slug === slug ? " on" : "")
        + '" data-v="' + escAttr(u.slug) + '">' + av
        + '<span class="rbnm">' + escAttr(u.name) + (DUPE[String(u.name).toLowerCase()] ? ' <i>@' + escAttr(u.slug) + "</i>" : "") + "</span>"
        + (n != null ? '<span class="rbct">' + Number(n).toLocaleString() + "</span>" : "") + "</button>";
    }
    // Refilled rather than rebuilt: this runs once before the rider list has
    // loaded, so the badge reads something immediately, and again once it has.
    //
    // Global is PINNED above the scroll rather than being the first row in it.
    // It is not one of the riders — it is the way out of looking at a rider —
    // and at seven riders it had already scrolled off the top of its own menu,
    // which is the one thing it exists to not do.
    //
    // With 20-odd riders an A-Z list was a scroll hunt (Carter, 2026-10-29), so:
    // a search box, then just the people you would pick — you, the riders you
    // follow (most credits first), and whoever this page is showing — and
    // "All riders" to open the rest. Typing searches everyone. Signed out, or
    // following nobody, it is everyone, most credits first.
    var ALL = false;
    function fill() {
      label.textContent = nameFor(slug);
      DUPE = {}; var seenN = {};
      USERS.forEach(function (u) { var k = String(u.name).toLowerCase(); if (seenN[k]) DUPE[k] = 1; seenN[k] = 1; });
      menu.innerHTML =
        '<div class="rbpin"><input type="search" class="rbq" placeholder="Search riders\u2026" autocomplete="off" aria-label="Search riders">'
        + (GLOBAL_PAGES[page] ? item("__all__", "Global", !slug) : "") + "</div>"
        + '<div class="rbscroll"></div>';
      var q = menu.querySelector(".rbq");
      q.addEventListener("input", function () { rows(q.value); });
      q.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { var f = menu.querySelector(".rbscroll .rbitem[data-v]"); if (f) f.click(); }
      });
      rows("");
    }
    function rows(query) {
      var box = menu.querySelector(".rbscroll"); if (!box) return;
      var byCred = function (a, b) { return (CRED[b.slug] || 0) - (CRED[a.slug] || 0) || String(a.name).localeCompare(String(b.name)); };
      var t = String(query || "").trim().toLowerCase();
      if (t) {
        var hit = USERS.filter(function (u) {
          return String(u.name).toLowerCase().indexOf(t) >= 0 || String(u.slug).toLowerCase().indexOf(t) >= 0;
        }).sort(byCred);
        box.innerHTML = hit.map(riderItem).join("") || '<div class="rbnone">No rider called that</div>';
        return;
      }
      var by = {}; USERS.forEach(function (u) { by[u.slug] = u; });
      var short = FRIENDS && FRIENDS.length;
      // Accounts linked to yours, switched into from here onto the same page (Carter, 2027-01-01).
      var sw = LINKED.length ? '<div class="rbhd">Your other accounts</div>' + LINKED.map(function (x) {
        return '<button type="button" class="rbitem rbsw" data-sw="' + searchEsc(x.slug) + '">Switch to ' + searchEsc(x.name || x.slug) + "</button>"; }).join("") : "";
      if (!short) { box.innerHTML = sw + USERS.slice().sort(byCred).map(riderItem).join(""); return; }
      var shown = {}, h = "";
      var add = function (u) { if (u && !shown[u.slug]) { shown[u.slug] = 1; h += riderItem(u); } };
      if (ME && by[ME]) { h += '<div class="rbhd">You</div>'; add(by[ME]); }
      h += sw;
      if (slug && by[slug] && slug !== ME && FRIENDS.indexOf(slug) < 0) { h += '<div class="rbhd">Viewing</div>'; add(by[slug]); }
      h += '<div class="rbhd">Friends</div>';
      FRIENDS.map(function (s) { return by[s]; }).filter(Boolean).sort(byCred).forEach(add);
      // "All riders" opens the rest under your friends, not a search
      // (Carter, 2026-12-09): the click scrolls to this heading.
      if (ALL) { h += '<div class="rbhd rbhall">All riders</div>'; USERS.slice().sort(byCred).forEach(add); }
      else h += '<button type="button" class="rbitem rball">All ' + USERS.length + " riders\u2026</button>";
      box.innerHTML = h;
    }
    fill();
    fetchUsers().then(fill).catch(function () { /* the badge still reads a name */ });
    // Credits and friends arrive after; each redraws the list in place.
    fetchSummary().then(function (list) {
      (list || []).forEach(function (x) { CRED[x.slug] = x.credits; });
      rows(menu.querySelector(".rbq") ? menu.querySelector(".rbq").value : "");
    });
    me().then(function (acct) {
      if (!acct || !acct.slug) return;
      ME = acct.slug; LINKED = acct.linked || [];
      if (LINKED.length) rows(menu.querySelector(".rbq") ? menu.querySelector(".rbq").value : "");
      return follows(ME)
        .then(function (j) {
          FRIENDS = j ? (j.following || []).map(function (f) { return f.slug; }).filter(function (x) { return x !== ME; }) : null;
          rows(menu.querySelector(".rbq") ? menu.querySelector(".rbq").value : "");
        });
    }).catch(function () {});

    // Positioned against the button's rect each time it opens, because it is no
    // longer inside the badge and cannot inherit its place. Fixed, not absolute:
    // the page can scroll under it, and the one thing this must never do again
    // is get clipped by an ancestor.
    function place() {
      // A phone gets it as a sheet up from the bottom, over a dimmed page.
      var sheet = isPhone();
      menu.classList.toggle("sheet", sheet);
      if (sheet) { menu.style.left = ""; menu.style.top = ""; return; }
      var r = btn.getBoundingClientRect();
      menu.style.position = "fixed";
      menu.style.left = Math.round(r.left) + "px";
      menu.style.top = Math.round(r.bottom + 6) + "px";
      // Nor off the right edge. On /map the badge sits in the top-right corner,
      // so a menu hung from its left edge ran off the side of a phone (Carter,
      // 2026-09-24, with a screenshot). Slide it left until it fits.
      var w = menu.offsetWidth;
      if (r.left + w > window.innerWidth - 8) {
        menu.style.left = Math.round(Math.max(8, window.innerWidth - 8 - w)) + "px";
      }
      // Then, if that would run off the bottom, lift it until it fits. Measured
      // after it is visible, or the height is 0 and this does nothing.
      var h = menu.offsetHeight;
      var room = window.innerHeight - 8;
      if (r.bottom + 6 + h > room) {
        // Above the badge if there is room up there, otherwise pinned to the
        // bottom of the screen — never off it.
        menu.style.top = Math.round(r.top - 6 - h >= 8 ? r.top - 6 - h : Math.max(8, room - h)) + "px";
      }
    }
    var shade = document.createElement("div");
    shade.className = "rbback";
    document.body.appendChild(shade);
    function open(on) {
      menu.hidden = !on;
      shade.classList.toggle("on", on && isPhone());
      wrap.classList.toggle("open", on);
      btn.setAttribute("aria-expanded", on ? "true" : "false");
      if (!on) return;
      // Each opening starts from the short list with an empty search; the box
      // takes the cursor on a computer, but not on a phone, where focusing it
      // would throw the keyboard up before you have decided to type.
      ALL = false;
      var q = menu.querySelector(".rbq");
      if (q) { q.value = ""; rows(""); }
      place();
      if (q && window.matchMedia && window.matchMedia("(pointer: fine)").matches) q.focus();
      // Open onto whoever you are reading, centred, so a name a long way down
      // the list is not something you have to go hunting for.
      //
      // Measured from rects and applied as a DELTA. scrollTop by hand rather
      // than scrollIntoView(), which is entitled to scroll the page as well as
      // the box; and rects rather than offsetTop, which is measured from the
      // nearest positioned ancestor — that is .rbmenu, not the scroll box, so
      // it silently included the pinned Global above it and centred on the
      // wrong row.
      var box = menu.querySelector(".rbscroll");
      var cur = box && box.querySelector(".rbitem.on");
      if (!cur) return;
      var r = cur.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (LINKED.length && box.scrollTop + r.bottom <= b.bottom) { box.scrollTop = 0; return; }   // in sight from the top: keep "Your other accounts" there
      box.scrollTop += (r.top - b.top) - (b.height - r.height) / 2;
    }
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      open(menu.hidden);
    });
    menu.addEventListener("click", function (e) {
      e.stopPropagation();                // the search box is inside: typing must not close it
      if (e.target.closest && e.target.closest(".rball")) {
        ALL = true; rows("");
        var bx = menu.querySelector(".rbscroll"), hd = menu.querySelector(".rbhall");
        if (bx && hd) bx.scrollTo({ top: bx.scrollTop + hd.getBoundingClientRect().top - bx.getBoundingClientRect().top, behavior: "instant" });
        return;
      }
      var s = e.target.closest && e.target.closest(".rbsw");
      if (s) {
        s.disabled = true;
        switchTo(s.getAttribute("data-sw"), page).catch(function (x) { s.disabled = false; open(false);
          toast("<span>" + (x instanceof TypeError ? "Couldn\u2019t switch. Please try again." : x.message) + "</span>"); });
        return;
      }
      var b = e.target;
      while (b && b !== menu && !(b.className && String(b.className).indexOf("rbitem") >= 0)) {
        b = b.parentNode;
      }
      if (!b || b === menu || !b.getAttribute("data-v")) return;
      var v = b.getAttribute("data-v");
      // Same bookkeeping the old header picker did: the choice is remembered so
      // the rest of the nav follows you to the next page.
      try {
        if (v === "__all__") window.localStorage.removeItem("ch_rider");
        else window.localStorage.setItem("ch_rider", v);
      } catch (e2) {}
      markTransition("same");   // the same page, someone else's: no slide
      window.location.href = v === "__all__" ? ("/" + page) : userPageHref(v, page);
    });
    document.addEventListener("click", function () { if (!menu.hidden) open(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !menu.hidden) { open(false); btn.focus(); }
    });
    // A fixed menu does not travel with the page, so scrolling away from the
    // badge would leave it floating over the middle of the screen. Close it
    // instead of chasing the button. The scroll box inside it has
    // overscroll-behavior:contain, so scrolling the LIST does not reach here.
    // Not while you are typing in it: a phone scrolls the page to make room for
    // the keyboard, and that is not you scrolling away.
    window.addEventListener("scroll", function () {
      if (!menu.hidden && !(document.activeElement && document.activeElement.className === "rbq")) open(false);
    }, { passive: true });
    window.addEventListener("resize", function () { if (!menu.hidden) place(); });
  }

  // Page transitions (style.css @view-transition, phones): a page you open
  // slides in from the right, Back slides it away, a tab change crossfades.
  // The kind is read here, on the arriving page, before its first frame.
  if (typeof window !== "undefined") window.addEventListener("pagereveal", function (e) {
    // Read and clear the mark FIRST, transition or not: a tab tap opts the page
    // it leaves out, so the page it opens has no transition, and a mark left
    // unread here was read by the NEXT page instead, which then skipped its
    // slide (Carter, 2026-11-26: no sliding from Home, Explore or any tab page).
    var t = null;
    try { t = window.sessionStorage.getItem("ch_vt"); window.sessionStorage.removeItem("ch_vt"); } catch (x) {}
    if (!e.viewTransition) return;
    var act = window.navigation && window.navigation.activation;
    if (!t && act && act.navigationType === "traverse") t = "back";
    // Same tier (Carter, 2026-10-30: "don't do the screen slide for my rankings
    // to global rankings and other things that are visually on the same
    // level"): the page simply changes, no slide.
    // A tab change is the same: an app's tabs switch, they do not slide
    // (Carter, 2026-10-30: Rankings "slides even when I do it directly from
    // the menu bar").
    if (t === "same" || t === "tab") { try { e.viewTransition.skipTransition(); } catch (x) {} return; }
    // The kind goes on <html> as data-vt rather than as a view-transition
    // type: WebKit in the iPhone app ignored the types, so Back slid the
    // wrong way and tabs slid at all.
    if (t) {
      var root = document.documentElement;
      root.setAttribute("data-vt", t);
      try { e.viewTransition.finished.then(function () { root.removeAttribute("data-vt"); }, function () { root.removeAttribute("data-vt"); }); } catch (x) {}
    }
  });
  // A tab tap or a same-level switch never slides (Carter, 2026-10-31: "not
  // when you use the bottom menu bar to go between pages in any situation").
  // Skipping on the arriving page was not enough in the app's WebKit, so the
  // page being LEFT also opts out at the tap: a navigation animates only if
  // both pages opt in. Back still slides.
  var NOVT = null;
  function markTransition(kind) {
    try { window.sessionStorage.setItem("ch_vt", kind); window.sessionStorage.setItem("ch_vt_last", kind); } catch (e) {}
    if (kind === "same" || kind === "tab") {
      if (!NOVT) { NOVT = document.createElement("style"); NOVT.textContent = "@view-transition{navigation:none}"; }
      if (!NOVT.parentNode) document.head.appendChild(NOVT);
    }
  }
  // Coming back to this page from the browser's cache: it may still carry the
  // opt-out from the tap that left it.
  if (typeof window !== "undefined") window.addEventListener("pageshow", function (e) {
    if (e.persisted && NOVT && NOVT.parentNode) NOVT.parentNode.removeChild(NOVT);
  });
  // Links between views on one level: Mine | Global, a rider's Overview ·
  // Credits · Map tabs, and your own list from Global's "Personal lists".
  var MY_SLUG = null;
  if (typeof document !== "undefined") document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || e.defaultPrevented || a.target === "_blank") return;
    if (a.closest(".segsw, .navseg, .metabs")) { markTransition("same"); return; }
    var mine = MY_SLUG && ("/user/" + MY_SLUG + "/rankings");
    var here = location.pathname, there = a.pathname;
    if (mine && ((here === "/rankings" && there === mine) || (here === mine && there === "/rankings"))) markTransition("same");
  }, true);

  // ---- The phone layout (Carter, 2026-10-30: "a more app-like mobile layout",
  // all of it but moving search and the theme switch, which he is still deciding).
  // Everything here is for screens 680px and narrower; style.css scopes the looks
  // the same way, so a computer sees no change.
  function isPhone() { return !!(window.matchMedia && window.matchMedia("(max-width: 680px)").matches); }

  // A small buzz when a ride is added. In the iPhone/Android app this becomes the
  // native haptic (Capacitor's Haptics plugin, once the app exists); in a phone
  // browser only Android vibrates, and iPhones ignore it.
  function haptic() {
    try {
      var H = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
      if (H && H.impact) { H.impact({ style: "LIGHT" }); return; }
      if (navigator.vibrate) navigator.vibrate(10);
    } catch (e) { /* nothing to buzz */ }
  }

  // A list of choices that slides up from the bottom of a phone. items: [{label,
  // danger, run}]. The same .chdlg shell as confirmAdd, so it looks like one of them.
  function actionSheet(title, items) {
    var wrap = document.createElement("div");
    wrap.className = "chdlg";
    wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true");
    wrap.innerHTML = '<div class="chdlg-box sheetlist">'
      + (title ? '<b class="sheettitle">' + searchEsc(title) + '</b>' : '')
      + items.map(function (it, i) {
          return '<button type="button" class="sheetitem' + (it.danger ? ' danger' : '') + '" data-i="' + i + '">' + searchEsc(it.label) + '</button>';
        }).join("")
      + '<button type="button" class="sheetitem cancel">Cancel</button></div>';
    document.body.appendChild(wrap);
    var close = function () { document.removeEventListener("keydown", key); wrap.remove(); };
    var key = function (e) { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", key);
    wrap.addEventListener("click", function (e) {
      if (e.target === wrap) { close(); return; }
      var b = e.target.closest && e.target.closest(".sheetitem");
      if (!b) return;
      close();
      // Cancel has no data-i, and +null is 0: without this it ran the first item.
      if (!b.hasAttribute("data-i")) return;
      var it = items[+b.getAttribute("data-i")];
      if (it && it.run) it.run();
    });
  }

  // The states or countries behind a rider's credits, most credits first; each opens
  // their credits there (Carter, 2026-12-25: "How can I see list of countries with
  // credits can you let me click"). kind: "state" or "country"; cs: coasters ridden.
  function placesSheet(kind, slug, cs, parks) {
    var by = {}, list = [];
    cs.forEach(function (c) {
      var reg = regionOf(c, parks); if (!reg) return;
      var kv = regionKind(reg), us = kv[0] === "state";
      if (kind === "state" && !us) return;
      var n = kind === "country" && us ? "United States" : kv[1], g = by[n];
      if (!g) list.push(g = by[n] = { n: n, loc: n === "United States" ? "*US" : reg, k: {}, p: {}, nc: 0, np: 0 });
      var key = rideKey(c); if (!g.k[key]) { g.k[key] = 1; g.nc++; }
      if (!g.p[c.park]) { g.p[c.park] = 1; g.np++; }
    });
    list.sort(function (a, b) { return b.nc - a.nc || a.n.localeCompare(b.n); });
    var pl = function (n, w) { return n.toLocaleString() + " " + w + (n === 1 ? "" : "s"); };
    placesList(list.length === 1 ? pl(1, kind) : list.length + (kind === "state" ? " states" : " countries"), list.map(function (g) {
      return { n: g.n, flag: kind === "country", href: userPageHref(slug, "count") + "?view=parks&loc=" + encodeURIComponent(g.loc), note: pl(g.nc, "credit") + " \u00b7 " + pl(g.np, "park") };
    }));
  }
  // Everyone's credits by country, for /stats and /admin (Carter, 2026-12-25: "not
  // just for my list for the global stats"). riders: fetchAllRides. A
  // cruise ship is not a country, and the US is one.
  function countryTally(riders, coasters, parks) {
    var byId = {}, by = {};
    coasters.forEach(function (c) { byId[c.id] = c; });
    riders.forEach(function (u) {
      // Where it was RIDDEN, not where it stands now: Cedar Point's Jumbo Jet is in
      // Belarus today, and nobody here has been (Carter, 2026-12-25: 51 against 47).
      var got = {}, been = {};
      (u.rides || []).forEach(function (x) {
        var c = byId[x.c], reg = c && (parks[c.park] || {}).region; if (!reg || reg === "ship") return;
        var n = /(^|, )US$/.test(reg) ? "United States" : reg, k = n + "|" + rideKey(c); if (got[k]) return;
        got[k] = 1; var g = by[n] || (by[n] = { n: n, credits: 0, riders: 0 });
        g.credits++; if (!been[n]) { been[n] = 1; g.riders++; }
      });
    });
    return Object.keys(by).map(function (n) { return by[n]; }).sort(function (a, b) { return b.credits - a.credits || a.n.localeCompare(b.n); });
  }
  function countriesSheet(list) {
    var pl = function (n, w) { return n.toLocaleString() + " " + w + (n === 1 ? "" : "s"); };
    placesList(list.length + (list.length === 1 ? " country" : " countries") + " with credits", list.map(function (g) {
      return { n: g.n, flag: true, href: g.n === "United States" ? "/location/us" : locationHref(g.n), note: pl(g.credits, "credit") + " \u00b7 " + pl(g.riders, "rider") };
    }));
  }
  // rows: {n, flag, href, note}, in the .chdlg shell.
  function placesList(title, rows) {
    var wrap = document.createElement("div");
    wrap.className = "chdlg"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true"); wrap.setAttribute("aria-label", title);
    wrap.innerHTML = '<div class="chdlg-box plsheet" tabindex="-1"><b class="plhd">' + searchEsc(title) + '</b><div class="pllist">'
      + rows.map(function (g) {
          return '<a href="' + searchEsc(g.href) + '">' + (g.flag ? flagImg(g.n) || '<i class="cflag"></i>' : "") + '<b>' + searchEsc(g.n) + '</b><span>' + searchEsc(g.note) + '</span></a>'; }).join("")
      + '</div><button type="button" class="sheetitem cancel">Close</button></div>';
    var back = document.activeElement;
    document.body.appendChild(wrap);
    var close = function () { document.removeEventListener("keydown", key); wrap.remove(); if (back && back.focus) back.focus({ preventScroll: true }); };
    var key = function (e) { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", key);
    wrap.addEventListener("click", function (e) { if (e.target === wrap || e.target.closest(".sheetitem")) close(); });
    wrap.firstChild.focus({ preventScroll: true });
  }

  // What the top bar calls a page once its big title scrolls away (Carter,
  // 2026-10-30, with screenshots: the profile's and credits' headlines are stat
  // lines, "610 coasters.2,466 rides.61…"). Whose-page pages get "Your profile"
  // or "Patrick's profile"; the rest a fixed name. First word only capitalised (Carter, 2026-12-29). null means the big title
  // itself reads fine up there — a park, a coaster, a maker, a place.
  var BAR_WHOSE = { profile: "Profile", count: "Credits", rankings: "Rankings", map: "Map" };
  var BAR_FIXED = { explore: "Explore", log: "Log rides", updates: "Updates", "park-days": "Park days", stats: "Stats", coasters: "Coasters", parks: "Parks", fairs: "Fairs",
                    categories: "Categories", compare: "Compare", trip: "Trip planner", users: "Riders",
                    sitemap: "Sitemap", account: "Your profile", "how-rankings": "Ranking methodology",
                    terms: "Terms of use", privacy: "Privacy policy" };
  function barTitle(page, urlSlug) {
    var w = BAR_WHOSE[page];
    if (!w) return Promise.resolve(BAR_FIXED[page] || null);
    if (!urlSlug) return Promise.resolve(page === "rankings" ? "Global rankings" : page === "count" ? "All credits" : w);
    return Promise.all([me().catch(function () { return null; }), fetchUsers()]).then(function (r) {
      if (r[0] && r[0].slug === urlSlug) return "Your " + w.toLowerCase();
      var u = (r[1] || []).filter(function (x) { return x.slug === urlSlug; })[0];
      return ((u && u.name) || urlSlug) + "\u2019s " + w.toLowerCase();
    }).catch(function () { return w; });
  }

  // The tab pages are the roots; everything else is a page you went INTO, and
  // gets a Back button where the logo was.
  var TAB_ROOTS = { riders: 1, explore: 1, log: 1, rankings: 1, account: 1 };
  function phoneShell(page, urlSlug) {
    var root = document.documentElement;
    root.classList.add("pg-" + page);
    var mine = page === "profile" || page === "count" || page === "map" || page === "rankings";
    // Somebody else's rankings is a page you went into too (Carter,
    // 2026-10-30: "the back button is gone"), though Rankings is a tab.
    // Your own profile, count and rankings are Me's pages, not somewhere you
    // went into: no Back. Who "you" are comes from /api/auth/me, which answers
    // after the first paint, so the last answer is remembered (ch_me) and
    // decides the first frame; Back no longer shows and then vanishes on your
    // own pages while they load (Carter, 2026-10-30, in the app).
    var known = null;
    try { known = window.localStorage.getItem(ME_KEY); } catch (e) {}
    var yours = function (slug) { return mine && !!urlSlug && slug === urlSlug && page !== "map"; };
    var detail = (!TAB_ROOTS[page] || (page === "rankings" && !!urlSlug)) && !(mine && !urlSlug) && !yours(known);
    if (detail) root.classList.add("detail");
    if (mine && urlSlug) me().then(function (a) {
      root.classList.toggle("detail", (!TAB_ROOTS[page] || page === "rankings") && !yours(a && a.slug));
    }).catch(function () {});

    var inner = document.querySelector(".nav-inner"), brand = inner && inner.querySelector(".brand");
    if (inner && brand && !inner.querySelector(".navback")) {
      var back = document.createElement("button");
      back.type = "button"; back.className = "navback"; back.setAttribute("aria-label", "Back");
      // Back is a plain arrow (Carter, 2026-12-04: the CH logo "doesn't work as
      // a back arrow"; it was the old pin turned sideways). A 44px target,
      // Apple's minimum.
      // In the logo's orange-to-red (Carter, 2026-12-05: "arrow a").
      back.innerHTML = '<svg class="backmark" viewBox="0 0 24 24" fill="none" aria-hidden="true"><defs><linearGradient id="chbackg" x1="0" y1="3" x2="0" y2="21" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffb001"/><stop offset=".5" stop-color="#ff6a01"/><stop offset="1" stop-color="#ff1401"/></linearGradient></defs><path d="M15.5 4.5L8 12l7.5 7.5" stroke="url(#chbackg)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      var going = false;
      back.onclick = function () {
        if (going) return;
        going = true;
        goBack();
      };
      // Forward again restores this page from the browser's cache with the
      // button locked; unlock it.
      window.addEventListener("pageshow", function (e) { if (e.persisted) going = false; });
      var goBack = function (quiet) {
        var fromHere = document.referrer && document.referrer.indexOf(location.origin) === 0;
        // quiet: the swipe already slid the page away; the next must not slide in.
        markTransition(quiet === true ? "same" : "back");
        if (fromHere && history.length > 1) {
          try { var r = new URL(document.referrer); window.sessionStorage.setItem("ch_back", r.pathname + r.search); } catch (e) {}
          history.back(); return;
        }
        var k = navKey(page);
        location.href = k === "explore" ? "/explore" : k === "rankings" ? "/rankings" : k === "profile" ? "/account" : "/";
      };
      // The app's swipe-back uses the same way back (edgeSwipe): history when
      // there is some, else this page's parent tab page.
      window.__chBack = goBack;
      // The pin as the logo (a tab page): on Home it does not reload Home, which
      // slid and scrolled its way back to where you already were (Carter,
      // 2026-11-29, in the app); it jumps to the top if you are scrolled down.
      // From another tab page it goes Home the way a tab does, without a slide.
      brand.addEventListener("click", function (e) {
        if (root.classList.contains("detail")) return;
        if (location.pathname === "/") {
          e.preventDefault();
          if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
          return;
        }
        markTransition("tab");
      });
      var title = document.createElement("span");
      title.className = "navtitle"; title.setAttribute("aria-hidden", "true");
      // The wordmark beside Back until the page's name scrolls up (2026-12-04).
      var WORD;
      // The wordmark that folds into CH as the page's name scrolls up (Carter,
      // 2026-12-05, version B: the letters slide back into the C as its track
      // does a lap, the H closes up, the name fades in). One sprite per theme,
      // a letter per row; style.css draws it, phones only. Where it is drawn
      // the bar's title holds just the page's name.
      var logo = document.createElement("span");
      logo.className = "chlogo"; logo.setAttribute("role", "img"); logo.setAttribute("aria-label", "Coaster Hub");
      logo.innerHTML = chLetters();
      logo.addEventListener("click", function () { if (!root.classList.contains("detail")) brand.click(); });
      root.classList.add("chanim", "chstill");
      WORD = "";
      title.innerHTML = WORD;
      brand.insertAdjacentElement("afterend", back);
      back.insertAdjacentElement("afterend", logo);
      logo.insertAdjacentElement("afterend", title);
      // No animation for the first answer (a page that opens scrolled down).
      setTimeout(function () { root.classList.remove("chstill"); }, 400);
      // The page's big title shrinks into the top bar once it scrolls under it.
      // Watched on the band, not the h1: some pages redraw their hero, which
      // would leave an observer holding a heading that is no longer there.
      var band = document.querySelector(".hero"), named = null;
      // A long name steps down a size before it is cut off with an ellipsis.
      var fit = function () {
        title.classList.remove("small");
        if (title.scrollWidth > title.clientWidth + 1) title.classList.add("small");
      };
      // The CH mark beside the page's name (Carter, 2026-12-04: "put the CH
      // icon next to other text like your rankings"); CSS shows it only on
      // pages with Back, where the logo's own CH is not already there.
      var setTitle = function (t) {
        title.textContent = t || "";
        fit();
      };
      window.addEventListener("resize", fit);
      barTitle(page, urlSlug).then(function (t) { named = t; if (t && root.classList.contains("navscrolled")) setTitle(t); });
      if (band && window.IntersectionObserver) {
        new IntersectionObserver(function (es) {
          var gone = !es[0].isIntersecting && es[0].boundingClientRect.top < 0;
          var h1 = band.querySelector("h1");
          // Until the page's name scrolls up into it, the bar says Coaster Hub
          // beside the Back pin (Carter, 2026-10-30).
          if (gone) setTitle(named || (h1 ? h1.textContent : ""));
          else { title.innerHTML = WORD; title.classList.remove("small"); }
          root.classList.toggle("navscrolled", gone);
          root.classList.toggle("chc", gone && page !== "riders");
          // A switch in the band (Rankings' Mine | Global) stays in reach: it
          // takes the title's place in the top bar (Carter, 2026-10-30: "YES!!!
          // hide the other title stuff if necessary").
          // Not on somebody else's page: there the bar says whose it is
          // ("Emma's Rankings") rather than offering Mine | Global.
          // Off again (Carter, 2026-11-22): the bar says "Your rankings" /
          // "Global rankings" like every other page's title, not the switch.
          var sw = null;
          if (gone && sw) {
            var c = sw.cloneNode(true);
            c.removeAttribute("id"); c.className = "navseg";
            Array.prototype.forEach.call(c.querySelectorAll("[id]"), function (x) { x.removeAttribute("id"); });
            var old = inner.querySelector(".navseg");
            if (old) old.replaceWith(c); else title.insertAdjacentElement("afterend", c);
          }
          root.classList.toggle("hasseg", !!(gone && sw));
        }, { rootMargin: "-64px 0px 0px 0px" }).observe(band);
      }
    }

    // Grey placeholder shapes while a page loads. The words stay for a screen
    // reader, and on a computer, where style.css hides the shapes instead.
    var ld = document.getElementById("loading");
    if (ld && !ld.querySelector(".skel")) {
      ld.innerHTML = '<span class="skeltext">' + ld.innerHTML + '</span>'
        + '<div class="skel" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>';
    }

    // Home, the feed, your profile and credits, Rankings and park pages (Carter, 2026-10-30).
    if (/^(riders|changes|profile|count|rankings|park|sources|admin|stats)$/.test(page)) pullToRefresh();

    // Each tab remembers where you were (see buildTabBar); this page's scroll
    // position is kept for when a tab brings you back to it.
    // Keyed by the address at the moment you leave, not when the page opened:
    // several pages tidy their own address once they load (/manufacturer/
    // Mack%20Rides becomes /manufacturer/mack-rides), and Back returns to the
    // tidied one — the position saved under the first was never found
    // (Carter, 2026-10-31: back to Mack Rides landed at the top).
    var here = location.pathname + location.search;
    window.addEventListener("pagehide", function () {
      try { window.sessionStorage.setItem("ch_y_" + location.pathname + location.search, String(Math.round(window.scrollY))); } catch (e) {}
    });
    // Back (or a tab) returns you to exactly where you were (Carter,
    // 2026-10-30). The browser tries, but these pages draw their lists after
    // their data arrives, so its jump lands on a short page and stops at the
    // top. This keeps trying as the page grows, until it gets there, you touch
    // the screen, or four seconds pass.
    var want = null;
    try {
      var nav0 = window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
      // Back, however the browser says so: Navigation Timing's type, the older
      // performance.navigation (2 = back/forward), or the note the Back pin
      // leaves (goBack). The iPhone landed at the top where Chromium did not
      // (Carter, 2026-10-31, rankings → coaster → Back).
      var noted = false;
      try { noted = window.sessionStorage.getItem("ch_back") === location.pathname + location.search; window.sessionStorage.removeItem("ch_back"); } catch (e) {}
      var wasBack = (nav0 && nav0.type === "back_forward") || (window.performance && performance.navigation && performance.navigation.type === 2) || noted;
      // A switch between views on one level (Mine | Global, a profile's
      // Overview · Credits · Map) returns to where you were in that view too
      // (Carter, 2026-10-31). Taps on the tab bar and links into pages start
      // at the top.
      var sameTier = false;
      try { sameTier = window.sessionStorage.getItem("ch_vt_last") === "same"; window.sessionStorage.removeItem("ch_vt_last"); } catch (e) {}
      if (wasBack || sameTier) want = +window.sessionStorage.getItem("ch_y_" + here) || 0;
      if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    } catch (e) {}
    // A page the browser kept in memory comes back as it was left; if it comes
    // back somewhere else, put it where it was.
    window.addEventListener("pageshow", function (e) {
      if (!e.persisted) return;
      var y = 0; try { y = +window.sessionStorage.getItem("ch_y_" + location.pathname + location.search) || 0; } catch (x) {}
      if (y > 0 && Math.abs(window.scrollY - y) > 40) window.scrollTo({ top: y, behavior: "instant" });
    });
    if (want > 0) {
      var gaveUp = false, t0 = Date.now();
      var stop = function () { gaveUp = true; };
      window.addEventListener("touchstart", stop, { once: true, passive: true });
      window.addEventListener("wheel", stop, { once: true, passive: true });
      // Once there, it keeps watching for a moment: a page that redraws its
      // list after its data lands (or drops its "last time" copy) can knock
      // the position back, which is how Back sometimes landed at the top on
      // one page and halfway down on another (Carter, 2026-10-31). Settled
      // means 1.5 s at the spot with nothing moving it.
      var at = 0;
      (function tryIt() {
        if (gaveUp) return;
        var room = document.documentElement.scrollHeight - window.innerHeight;
        var late = Date.now() - t0 > 6000;
        if (room >= want - 4) {
          if (Math.abs(window.scrollY - want) > 4) { window.scrollTo({ top: want, behavior: "instant" }); at = Date.now(); }
          else if (!at) at = Date.now();
          if (Date.now() - at > 1500 || late) return;
        } else {
          if (late) { window.scrollTo({ top: Math.min(want, room), behavior: "instant" }); return; }
          window.scrollTo({ top: room, behavior: "instant" }); at = 0;
        }
        setTimeout(tryIt, 80);
      })();
    }
  }

  // Swipe a coaster row and it is logged: one ride, today, no questions
  // (Carter, 2026-10-30: "'added to your log for today' kind of thing without
  // adding a popup"). A card at the bottom says so, with a link to the day on
  // /log, where it can be changed or taken back.
  function todayStr() {
    var t = new Date();
    return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
  }
  var toastEl = null, toastT = null;
  // The "I'm human" check on the sign-up forms (Cloudflare Turnstile,
  // 2026-11-02). Draws nothing until the Worker reports a site key
  // (/api/auth/config), so the forms work exactly as before while it is off.
  // token() is what the sign-up body sends; reset() after a failed attempt,
  // because each token is good once.
  function humanCheck(box) {
    var st = { id: null, tok: "" };
    fetch("/api/auth/config").then(function (r) { return r.ok ? r.json() : {}; }).then(function (cfg) {
      if (!cfg || !cfg.turnstile || !box) return;
      var draw = function () {
        st.id = window.turnstile.render(box, { sitekey: cfg.turnstile, theme: "auto",
          callback: function (t) { st.tok = t; }, "expired-callback": function () { st.tok = ""; } });
      };
      if (window.turnstile) return draw();
      window.chTurnstileReady = draw;
      var sc = document.createElement("script");
      sc.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=chTurnstileReady&render=explicit";
      sc.async = true; document.head.appendChild(sc);
    }).catch(function () {});
    return {
      token: function () { return st.tok; },
      reset: function () { st.tok = ""; if (st.id != null && window.turnstile) try { window.turnstile.reset(st.id); } catch (e) {} }
    };
  }

  function toast(html) {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "chtoast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
    toastEl.innerHTML = html;
    toastEl.classList.remove("show"); void toastEl.offsetWidth; toastEl.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove("show"); }, 6000);
  }
  function swipeLog(row) {
    var cid = +row.getAttribute("data-cid"), d = todayStr();
    Promise.all([me(), fetchCoasters()]).then(function (r) {
      var a = r[0];
      if (!a || !a.slug) { location.href = "/account"; return; }
      var c = ((r[1] && r[1].coasters) || []).filter(function (x) { return x.id === cid; })[0] || { name: "that coaster" };
      return fetch("/api/rides", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" },
        body: JSON.stringify({ user: a.slug, d: d, entries: [{ c: cid, n: 1 }] }) })
        .then(function (res) { if (!res.ok) throw new Error(res.status); noteWrite(); })
        .then(function () {
          var t = row.querySelector(".tick");
          if (t) { t.className = "tick"; t.textContent = "✓"; t.removeAttribute("data-tick"); }
          row.classList.remove("miss"); row.classList.add("got");
          toast('<span>Added a ride on <b>' + searchEsc(c.name) + '</b> today</span><a href="/log?edit=' + d + '">View your day</a>');
        })
        .catch(function (e) {
          if (!isNetErr(e)) { toast('<span>Couldn’t log that ride. Try again in a moment.</span>'); return; }
          queueRides({ user: a.slug, d: d, entries: [{ c: cid, n: 1 }] });
          toast('<span>No signal. <b>' + searchEsc(c.name) + '</b> is saved on this phone and sends when you’re back online.</span>');
        });
    });
  }

  // Swipe a coaster row to the right to log a ride (phones). Only a clearly
  // sideways drag counts, so scrolling the list never trips it; a short one
  // springs back, a long one logs it (swipeLog). The tap that ends a swipe is
  // swallowed, so the row does not also open.
  if (typeof document !== "undefined") (function () {
    var row = null, x0 = 0, y0 = 0, dx = 0, mode = 0, GO = 84, eat = null;
    document.addEventListener("touchstart", function (e) {
      if (!isPhone() || e.touches.length !== 1) return;
      // A park's page and Log only (Carter, 2026-10-31): elsewhere a coaster
      // row is something to read, and long-press still offers "Log a ride".
      var rc = document.documentElement.classList;
      if (!rc.contains("pg-park") && !rc.contains("pg-log")) return;
      row = e.target.closest && e.target.closest("a.crow[data-cid]");
      if (!row) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; mode = 0;
    }, { passive: true });
    document.addEventListener("touchmove", function (e) {
      if (!row) return;
      var mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
      if (!mode) {
        if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { row = null; return; }
        if (mx > 12 && mx > Math.abs(my) * 1.5) { mode = 1; row.classList.add("swiping"); }
        else return;
      }
      dx = Math.max(0, Math.min(140, mx));
      row.style.transform = "translateX(" + dx + "px)";
      row.classList.toggle("swipego", dx >= GO);
    }, { passive: true });
    document.addEventListener("touchend", function () {
      if (!row) return;
      var r = row; row = null;
      if (!mode) return;
      eat = r;
      r.style.transform = "";
      r.classList.remove("swiping", "swipego");
      if (dx >= GO) swipeLog(r);
      setTimeout(function () { eat = null; }, 400);
    }, { passive: true });
    document.addEventListener("click", function (e) {
      if (eat && e.target.closest && e.target.closest("a.crow") === eat) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  })();

  // Long-press a coaster row (phones): the row lifts, the page blurs, and a menu
  // of what you can do with it opens beside it — the way an iPhone does it
  // (Carter picked style A from two mockups, 2026-10-30).
  function rowMenu(row) {
    var cid = +row.getAttribute("data-cid");
    Promise.all([me().catch(function () { return null; }), fetchCoasters()]).then(function (r) {
      var a = r[0], c = ((r[1] && r[1].coasters) || []).filter(function (x) { return x.id === cid; })[0];
      if (!c) return;
      var href = row.getAttribute("href") || coasterHref(c);
      var items = [
        { t: "Log a ride today", i: '<path d="M12 5v14M5 12h14"/>', go: function () { swipeLog(row); }, strong: true },
        { t: "Open " + c.name, i: '<path d="M9 6l6 6-6 6"/>', go: function () { location.href = href; } },
        { t: "Who’s ridden it", i: '<path d="M16 19v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1M10 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 19v-1a4 4 0 0 0-3-3.9M15 4.1a3 3 0 0 1 0 5.8"/>', go: function () { location.href = href + "#riders"; } }
      ];
      if (a && a.slug) items.push({ t: "Rank it", i: '<path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0z"/>', go: function () { location.href = userPageHref(a.slug, "rankings") + "?rank=" + cid; } });
      if (c.park) items.push({ t: c.park, i: '<path d="M3 21h18M5 21V9l7-5 7 5v12"/>', go: function () { location.href = parkHref(c.park); } });

      var rect = row.getBoundingClientRect();
      var shade = document.createElement("div"); shade.className = "lpshade";
      var card = document.createElement("div"); card.className = "lpcard"; card.innerHTML = row.outerHTML;
      var menu = document.createElement("div"); menu.className = "lpmenu"; menu.setAttribute("role", "menu");
      menu.innerHTML = items.map(function (it, k) {
        return '<button type="button" role="menuitem" data-k="' + k + '"' + (it.strong ? ' class="strong"' : '') + '><span>' + searchEsc(it.t) + '</span>'
          + '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + it.i + '</svg></button>';
      }).join("");
      document.body.appendChild(shade); document.body.appendChild(card); document.body.appendChild(menu);
      // The lifted row sits where the row was; the menu goes under it, or above
      // it when the row is low on the screen.
      var top = Math.max(70, Math.min(rect.top, window.innerHeight - 120));
      card.style.top = top + "px";
      var mh = menu.offsetHeight, below = top + rect.height + 10;
      menu.style.top = (below + mh < window.innerHeight - 90 ? below : Math.max(70, top - mh - 10)) + "px";
      var close = function () { shade.remove(); card.remove(); menu.remove(); };
      // The finger that opened it is still down: the tap its lifting sends
      // must not land on the shade and close it again. Live once it is up.
      [shade, card, menu].forEach(function (el) { el.style.pointerEvents = "none"; });
      var arm = function () {
        document.removeEventListener("touchend", arm, true);
        setTimeout(function () { [shade, card, menu].forEach(function (el) { el.style.pointerEvents = ""; }); }, 80);
      };
      if (lpDown) document.addEventListener("touchend", arm, true); else arm();
      shade.addEventListener("click", close);
      card.addEventListener("click", function (e) { e.preventDefault(); close(); });
      menu.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest("button[data-k]");
        if (!b) return;
        close(); items[+b.getAttribute("data-k")].go();
      });
    });
  }
  var lpDown = false;          // a finger is on the screen (rowMenu waits for it to lift)
  if (typeof document !== "undefined") (function () {
    var timer = null, x0 = 0, y0 = 0, fired = null;
    document.addEventListener("touchstart", function () { lpDown = true; }, { passive: true, capture: true });
    document.addEventListener("touchend", function () { lpDown = false; }, { passive: true, capture: true });
    var cancel = function () { clearTimeout(timer); timer = null; };
    document.addEventListener("touchstart", function (e) {
      if (!isPhone() || e.touches.length !== 1) return;
      var row = e.target.closest && e.target.closest("a.crow[data-cid]");
      if (!row || e.target.closest(".tick.add, .tick.undo")) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
      cancel();
      timer = setTimeout(function () { timer = null; fired = row; haptic(); rowMenu(row); }, 480);
    }, { passive: true });
    document.addEventListener("touchmove", function (e) {
      if (timer && (Math.abs(e.touches[0].clientX - x0) > 8 || Math.abs(e.touches[0].clientY - y0) > 8)) cancel();
    }, { passive: true });
    document.addEventListener("touchend", function () { cancel(); setTimeout(function () { fired = null; }, 450); }, { passive: true });
    document.addEventListener("touchcancel", cancel, { passive: true });
    // The tap that ends a long press must not also open the row; and Android's
    // own long-press menu stays out of the way.
    document.addEventListener("click", function (e) {
      if (fired && e.target.closest && e.target.closest("a.crow") === fired) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    document.addEventListener("contextmenu", function (e) {
      if (isPhone() && e.target.closest && e.target.closest("a.crow[data-cid]")) e.preventDefault();
    });
  })();

  // Pull down at the top of the page to reload it (Home and the activity feed).
  function pullToRefresh() {
    if (!("ontouchstart" in window) || !isPhone()) return;
    var ind = document.createElement("div");
    ind.className = "ptr"; ind.setAttribute("aria-hidden", "true");
    ind.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5"/></svg>';
    document.body.appendChild(ind);
    var y0 = null, d = 0, GO = 64;
    var show = function () {
      ind.style.opacity = Math.min(1, d / 40);
      ind.style.transform = "translateY(" + (d - 44) + "px) rotate(" + (d * 4) + "deg)";
      ind.classList.toggle("ready", d >= GO);
    };
    window.addEventListener("touchstart", function (e) {
      // Not over a sheet or menu, and never while Rankings is being reordered
      // (#mine loses .readonly while you edit) — a pull there is a drag.
      var busy = document.querySelector(".chdlg") || document.querySelector(".rbmenu:not([hidden])")
        || document.querySelector(".lpmenu") || document.querySelector("#mine:not(.readonly)");
      y0 = (window.scrollY <= 0 && e.touches.length === 1 && !busy) ? e.touches[0].clientY : null; d = 0;
    }, { passive: true });
    window.addEventListener("touchmove", function (e) {
      if (y0 == null) return;
      d = window.scrollY > 0 ? 0 : Math.max(0, Math.min(96, (e.touches[0].clientY - y0) * 0.5));
      show();
    }, { passive: true });
    window.addEventListener("touchend", function () {
      if (y0 == null) return;
      y0 = null;
      if (d >= GO) { ind.classList.add("spin"); ind.style.transform = "translateY(" + (GO - 44) + "px)"; try { window.sessionStorage.setItem("ch_pull", "1"); } catch (e) {} location.reload(); return; }
      d = 0; show();
    }, { passive: true });
  }

  var RELOADS_ON_WRITE = { riders: 1, count: 1, map: 1, park: 1, coaster: 1, changes: 1, qc: 1, sitemap: 1,
                           manufacturer: 1, location: 1, coasters: 1, parks: 1 };
  // Rides logged with no signal wait on this phone and send themselves once
  // there is a connection again (Carter, 2026-10-30: a park is where the
  // signal drops). Only adding rides queues: they add, so sending one late can
  // never undo anything. Changing or deleting a day still needs a connection.
  var OUTBOX = "ch_outbox";
  function outbox() { try { return JSON.parse(window.localStorage.getItem(OUTBOX) || "[]"); } catch (e) { return []; } }
  function setOutbox(q) { try { if (q.length) window.localStorage.setItem(OUTBOX, JSON.stringify(q)); else window.localStorage.removeItem(OUTBOX); } catch (e) {} updatePill(); }
  function ridesIn(body) { return (body.entries || []).reduce(function (m, e) { return m + (e.n || 1); }, 0); }
  function waitingRides() { return outbox().reduce(function (k, x) { return k + ridesIn(x.body); }, 0); }
  // A failure to reach the server at all, as opposed to the server saying no.
  function isNetErr(e) { return (typeof navigator !== "undefined" && navigator.onLine === false) || e instanceof TypeError; }
  function queueRides(body) { var q = outbox(); q.push({ body: body, at: Date.now() }); setOutbox(q); }
  var flushing = false;
  function flushOutbox() {
    if (flushing || !outbox().length || navigator.onLine === false) return;
    flushing = true;
    var sent = 0;
    (function next() {
      var q = outbox();
      if (!q.length) { flushing = false; if (sent) { noteWrite(); toast("<span>Sent " + sent + " ride" + (sent === 1 ? "" : "s") + " you logged with no signal</span>"); } return; }
      var item = q[0];
      fetch("/api/rides", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(item.body) })
        .then(function (r) {
          // Sent, or refused for good (a 4xx will not get better by retrying):
          // either way it leaves the queue. A 5xx stays for next time.
          if (r.ok) sent += ridesIn(item.body);
          if (r.ok || (r.status >= 400 && r.status < 500)) { setOutbox(outbox().slice(1)); next(); }
          else flushing = false;
        })
        .catch(function () { flushing = false; });
    })();
  }
  var pillEl = null;
  function updatePill() {
    if (!pillEl) return;
    var off = navigator.onLine === false, w = waitingRides(), wt = w + " ride" + (w === 1 ? "" : "s") + " waiting to send";
    pillEl.textContent = off ? "No signal \u00b7 " + (w ? wt : "showing what this phone saved") : (w ? wt : "");
    pillEl.classList.toggle("on", off || w > 0);
  }

  // No signal: sw.js keeps a copy of what you open and uses it only when the
  // network fails (Carter, 2026-10-30). A note at the top says when that is
  // what you are looking at.
  // Warm the tabs (2026-10-31, speed): once a visit, after the page has
  // finished, fetch the big shared lists the other tabs open with, so the
  // service worker has them saved and a tab tap draws without waiting.
  function warmTabs() {
    if (!("serviceWorker" in navigator) || !navigator.serviceWorker.controller) return;
    try { if (window.sessionStorage.getItem("ch_warm")) return; window.sessionStorage.setItem("ch_warm", "1"); } catch (e) { return; }
    var go = function () {
      ["/api/coasters-packed", "/api/parks", "/api/summary", "/api/rankings-all", "/api/rides-packed"].forEach(function (u) {
        fetch(u, { credentials: "same-origin" }).catch(function () {});
      });
    };
    var later = function () { (window.requestIdleCallback || function (f) { setTimeout(f, 1500); })(go); };
    if (document.readyState === "complete") later(); else window.addEventListener("load", later);
  }

  // ---- "last time" snapshots (2026-10-31, speed) ----------------------------
  // Carter: "your profile is still a plain loading screen then your
  // picture/name, rankings is still the loading text then your favorites
  // ranked ... maybe populate it with something we think will be right".
  // Leaving a page saves how it looked; opening it again shows that copy at
  // once while the real page loads behind it, and the copy goes the moment the
  // page hides its "Loading…" (#loading) — or after 10 seconds regardless.
  //
  // The copy is laid OVER the page (style.css .snapcopy), not swapped in: the
  // real page keeps laying out underneath, so its charts and map measure
  // their real width. The copy carries NO ids — a page that asks "is my Share
  // button there yet?" must never find the copy's — so each id becomes
  // data-sid, and the page's #id rules are repeated for [data-sid] inside the
  // copy (snapStyles), as :is(#snap-x,[data-sid="x"]) so they keep an id's
  // weight — #mine.readonly #save has to beat a class rule there too. It is a picture, not the page: links work, buttons do
  // nothing until the swap.
  function snapStyles() {
    var out = [];
    var walk = function (rules, wrap) {
      Array.prototype.forEach.call(rules || [], function (r) {
        if (r.selectorText && r.selectorText.indexOf("#") >= 0) {
          var sel = r.selectorText.split(",").filter(function (x) { return x.indexOf("#") >= 0; })
            .map(function (x) { return ".snapcopy " + x.trim().replace(/#([A-Za-z][\w-]*)/g, ':is(#snap-$1,[data-sid="$1"])'); }).join(",");
          out.push(wrap[0] + sel + "{" + r.style.cssText + "}" + wrap[1]);
        } else if (r.cssRules && r.media) walk(r.cssRules, ["@media " + r.media.mediaText + "{", "}"]);
      });
    };
    Array.prototype.forEach.call(document.styleSheets, function (sh) { try { walk(sh.cssRules, ["", ""]); } catch (e) { /* another site's sheet */ } });
    return out.join("\n");
  }
  var SNAP_PAGES = { profile: 1, count: 1, rankings: 1 };
  var SNAP_MAX = 180000, SNAP_KEEP = 12;
  function snapKey() { return "ch_snap2:" + location.pathname; }
  function snapRegion() {
    var out = [], on = false;
    Array.prototype.forEach.call(document.body.children, function (el) {
      if (el.matches("header.nav")) { on = true; return; }
      if (el.matches("footer.site")) { on = false; return; }
      if (on && !el.matches("script, .snapcopy")) out.push(el);
    });
    return out;
  }
  function snapshots(page) {
    var loading = document.getElementById("loading");
    if (!SNAP_PAGES[page] || !loading) return;
    var showing = null;
    var done = function () { if (showing) { showing.remove(); showing = null; } };
    var ready = function () { return !loading.isConnected || getComputedStyle(loading).display === "none"; };
    // Show last time's copy.
    var saved = null;
    try { saved = window.localStorage.getItem(snapKey()); } catch (e) {}
    if (saved && !ready()) {
      showing = document.createElement("div");
      showing.className = "snapcopy"; showing.setAttribute("aria-hidden", "true");
      showing.innerHTML = saved;
      var st = document.createElement("style"); st.textContent = snapStyles(); showing.appendChild(st);
      var head = document.querySelector("header.nav");
      showing.style.top = (head ? head.getBoundingClientRect().bottom + window.scrollY : 0) + "px";
      var foot = document.querySelector("footer.site");
      document.body.insertBefore(showing, foot || null);
      var mo = new MutationObserver(function () { if (ready()) { mo.disconnect(); done(); } });
      mo.observe(document.body, { attributes: true, childList: true, subtree: true, attributeFilter: ["style", "hidden", "class"] });
      setTimeout(function () { mo.disconnect(); done(); }, 10000);
    }
    // Save this one on the way out, if it finished loading.
    var save = function () {
      if (showing || !ready()) return;
      try {
        var box = document.createElement("div");
        snapRegion().forEach(function (el) { box.appendChild(el.cloneNode(true)); });
        // Long lists keep their first screens' worth; charts and maps are
        // drawn by script and come back empty.
        Array.prototype.forEach.call(box.querySelectorAll("*"), function (el) {
          if (el.children.length > 40) while (el.children.length > 40) el.removeChild(el.lastElementChild);
        });
        Array.prototype.forEach.call(box.querySelectorAll("canvas, .leaflet-container > *, script"), function (el) { el.remove(); });
        Array.prototype.forEach.call(box.querySelectorAll("[id]"), function (el) {
          el.setAttribute("data-sid", el.id); el.removeAttribute("id");
        });
        var html = box.innerHTML;
        if (html.length > SNAP_MAX) return;
        var ls = window.localStorage, idx = JSON.parse(ls.getItem("ch_snaps") || "[]").filter(function (k) { return k !== snapKey(); });
        idx.push(snapKey());
        while (idx.length > SNAP_KEEP) ls.removeItem(idx.shift());
        ls.setItem(snapKey(), html);
        ls.setItem("ch_snaps", JSON.stringify(idx));
      } catch (e) { /* storage full or off: no copy next time */ }
    };
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") save(); });
  }

  function offlineSupport() {
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
      navigator.serviceWorker.register("/sw.js").catch(function () {});
    }
    pillEl = document.createElement("div");
    pillEl.className = "offpill"; pillEl.setAttribute("role", "status");
    document.body.appendChild(pillEl);
    updatePill();
    window.addEventListener("online", function () { updatePill(); flushOutbox(); });
    window.addEventListener("offline", updatePill);
    flushOutbox();
  }

  function initNav(page) {
    if (typeof document === "undefined") return;
    appShell();
    // Your own rides, ranking and follows start loading now, not after
    // /api/auth/me answers who you are (2026-10-31): the last answer is
    // remembered (ch_me), and the page's own calls pick these up in flight.
    try { var known = window.localStorage.getItem(ME_KEY); if (known) { fetchRides(known).catch(function () {}); rankingsOf(known); follows(known); } } catch (e) {}
    applyTheme(readTheme());
    phoneShell(page, currentUser());
    offlineSupport();
    warmTabs();
    snapshots(page);

    // A write in another tab (noteWrite, or /edit's copy of it) reloads a page
    // that only SHOWS data, so the map or the count you left open beside /edit
    // is showing the change when you look back at it. At once if it is the tab
    // you are looking at, otherwise the moment it is shown again. Never a page
    // you type into — /log, /add, /import, /rankings, /account and the profile
    // (its edit dialog) — where a reload would throw away what you were doing.
    if (RELOADS_ON_WRITE[page]) {
      var stale = false;
      window.addEventListener("storage", function (e) {
        if (e.key !== WROTE_KEY) return;
        if (document.visibilityState === "visible") location.reload(); else stale = true;
      });
      document.addEventListener("visibilitychange", function () {
        if (stale && document.visibilityState === "visible") location.reload();
      });
      // Going Back to a page restores it from the browser's back/forward cache,
      // frozen as it was — Safari does this all the time — so home still said
      // 285 ranked after 20 more were saved (Carter, 2026-09-29). If a write
      // happened after this copy was drawn, draw it again.
      var drawnAt = Date.now();
      window.addEventListener("pageshow", function (e) {
        var w = 0;
        try { w = +window.localStorage.getItem(WROTE_KEY) || 0; } catch (x) {}
        if (e.persisted && w > drawnAt) location.reload();
      });
    }

    // Active rider persists between pages: the URL wins (/user/<slug>/...),
    // otherwise fall back to the last rider we remembered.
    //
    // Home is the exception. It shows everyone, so it clears the remembered
    // rider rather than displaying a name the page has nothing to do with. It
    // has to actually clear it, not just hide it: leaving it set would send the
    // next click on Coasters back to that rider while the picker said Everyone.
    var urlSlug = currentUser(), slug;
    try {
      if (page === "home") { window.localStorage.removeItem("ch_rider"); slug = ""; }
      else if (urlSlug) { window.localStorage.setItem("ch_rider", urlSlug); slug = urlSlug; }
      else { slug = window.localStorage.getItem("ch_rider") || ""; }
    } catch (e) { slug = (page === "home") ? "" : (urlSlug || ""); }

    // Every page except Home is per-rider. Keep this list complete: anything
    // missing from it loses the rider on navigation and, worse, sends the
    // picker to PER_RIDER's fallback instead of back to the page you're on.
    // querySelectorAll, not querySelector: Coasters is no longer in the header,
    // so its only links are the "Full credit list" ones in the Rides and Stats
    // heroes, and those need the rider too.
    // Profile is always YOUR profile when we know who you are — it is the way
    // back (Carter's call, 2026-09-16). Since 2026-09-25 Count and Rankings are
    // yours too once signed in (they used to follow whoever you were reading);
    // a visitor's still follow the page. myOwn is
    // filled in once /api/auth/me answers, and is null for a visitor — for whom
    // Profile keeps meaning the page they are on.
    // From the saved answer until then, so a quick tap on Me opens your page, not /account.
    var myOwn = (savedFace() || {}).slug || null;
    function applyRiderLinks(forSlug) {
      for (var p = 0; p < PER_RIDER.length; p++) {
        var key = PER_RIDER[p];
        // Profile is YOURS, always: your page when we know who you are, the
        // sign-in page when we do not. Never the rider you happen to be reading
        // — signed out that made "Profile" a link to Cole, or on /riders a link
        // to the page you were already standing on.
        // Rankings and Credits open on YOUR list too (2026-09-25) — the
        // rider badge in their hero is how you look at someone else's, and
        // Rankings has a Mine | Global switch. Signed out, they follow the
        // page you are reading, as before.
        // ...but only in the header and the tab bar. A button on the page
        // itself — "View Sean's map" / "View Sean's count" on Sean's profile —
        // is about the rider you are reading, and pointing it home took you to
        // your own map every time (Carter, 2026-09-25).
        var els = document.querySelectorAll('[data-nav="' + key + '"]');
        for (var q = 0; q < els.length; q++) {
          var inNav = !!(els[q].closest && els[q].closest("nav.links, .tabbar"));
          var target = (key === "profile") ? myOwn : (inNav ? (myOwn || forSlug) : forSlug);
          els[q].setAttribute("href", userPageHref(target, key));
        }
      }
    }
    applyRiderLinks(slug);

    // Who you are arrives from /api/auth/me, after the links are already on
    // screen. Re-apply rather than patch one selector: the mobile tab bar is
    // built further down this function and has to be pointed home too, and a
    // later applyRiderLinks (the rider list landing) must not undo this.
    // Which tab is lit. Me only on YOUR pages (Carter, 2026-10-02): somebody
    // else's profile, count or map lights nothing, so it waits for
    // /api/auth/me to say whose page this is before lighting Me.
    var lit = navKey(page), meWait = lit === "profile" && !!urlSlug;
    if (meWait) lit = "";
    me().then(function (acct) {
      if (!acct || !acct.slug) { if (myOwn) { myOwn = null; applyRiderLinks(slug); } return; }
      myOwn = acct.slug;
      applyRiderLinks(slug);
      if (meWait && acct.slug === urlSlug) lightNav("profile");
    }).catch(function () { /* signed out, or the API is down: leave it alone */ });
    lightNav(lit);

    // No rider picker in the header any more (2026-09-17). Whose page this is
    // is now asked and answered by the hero badge, next to the headline it
    // changes. #people still exists on every page — it is the third column that
    // keeps the menu centred, and it holds the theme toggle and the account
    // avatar.
    var wrap = document.getElementById("people");
    // The links above are written from localStorage before the rider list has
    // arrived, because waiting would leave the nav dead on first paint. Once the
    // real list is here, a remembered rider who no longer exists (renamed away)
    // has been dropped by forgetUnknownRider — so re-apply, or the whole nav
    // would keep pointing at URLs that now 404 until the next page load.
    fetchUsers().then(function () {
      var now = slug;
      try {
        if (page !== "home" && !urlSlug) now = window.localStorage.getItem("ch_rider") || "";
      } catch (e) { /* storage blocked: keep what we started with */ }
      if (now !== slug) { slug = now; applyRiderLinks(slug); }
    });

    // Every page gets the same three-column header, even the ones with no rider
    // picker (Log, Import). The right-hand column has to EXIST for the menu to
    // stay centred — without it the menu inherits the slack and jumps sideways
    // as you navigate. So build an empty .people here rather than hanging the
    // toggle off .nav-inner as a fourth child.
    var themeHost = wrap;
    if (!themeHost) {
      var inner = document.querySelector("header.nav .nav-inner");
      if (inner) {
        themeHost = document.createElement("div");
        themeHost.className = "people";
        inner.appendChild(themeHost);
      }
    }
    accountCorner(themeHost);

    buildTabBar(lit, slug);
    meTabs(page, urlSlug);
    applyRiderLinks(slug);
    // Footer is the six ways around the site and nothing else (Carter,
    // 2026-09-27: "change footer to home / coasters / parks / manufacturers /
    // locations / map"). Add new, Edit and QC are at /add, /edit and /qc.
    // footerContrib();
    footerUnits();
    footerStores();
    socialLinks();
    storePopup(page);
    loadFriends();
  }

  // The controls every header carries on its right: search and whoever is
  // signed in. (The theme toggle is desktop only since 2026-10-30.) Split out of initNav so a page with its own header
  // and no site nav — /qc — can wear the same corner without inheriting
  // the rest of it (Carter, 2026-09-18).
  function accountCorner(host) {
    if (!host) return;
    if (!host.querySelector(".srchbtn")) buildSearchButton(host);
    if (!host.querySelector(".themetoggle")) buildThemeToggle(host, true);
    if (!host.querySelector(".acctlink")) buildAccountLink(host);
  }

  // The five pages, in one order, used by the header, this mobile tab bar and
  // the footer alike (Carter's call, 2026-09-16):
  //
  //   Riders · Rankings · Profile · Count · Log
  //
  // Riders is everyone, Profile is one person, and they sit either side of each
  // other on purpose: the middle slot is the easiest to hit with a thumb, and
  // your own page is what you reach for most. `fixed` = the same URL for
  // everyone, so Riders and Log take no /user/<slug>/ prefix the way the other
  // three do.
  //
  // Add new is still not here: adding a coaster to the shared list is
  // occasional and rarely done one-handed. Header on desktop, footer
  // everywhere, and a link on /log at the moment you find something missing.
  //
  // The words: "Count" is /count — the day log, every ride and the full credit
  // list in one place, where "Rides" named one of the three and read as a twin
  // of "Log". "Profile" is /user/<slug>, a rider's page rather than a chart
  // screen. "Riders" is /riders, which is where /stats used to point.
  // 2026-09-25, Carter: Home · Rankings · [+] · Credits · Profile. Logging a
  // ride is the reason to open the site, so it is the raised button in the
  // middle (`plus`). Home is the everyone hub; Rankings, Credits (/count) and
  // Profile are YOURS once we know who you are — see applyRiderLinks. The
  // desktop header lists the same five in the same order.
  // 2026-10-02, Carter (from the interview's plan, after a mockup): Home ·
  // Explore · [+] · Rankings · Me. Explore is search and the database's front
  // door (/explore, which took Home's hub); Credits went inside Me — the
  // profile's Overview · Credits · Map tabs — so the bar no longer duplicates
  // them (the worry that parked profile tabs on 2026-09-27).
  var TABS = [
    { k: "riders",   label: "Home",     path: "/",         fixed: true },
    { k: "explore",  label: "Explore",  path: "/explore",  fixed: true },
    { k: "log",      label: "Log",      path: "/log",      fixed: true, plus: true },
    { k: "rankings", label: "Rankings", path: "/rankings" },
    { k: "profile",  label: "Me",       path: "/account" }
  ];
  // Which tab a page lights up. The database pages are Explore's; your count,
  // a profile and the account page are Me's. /map is both: the everyone map
  // is Explore, a rider's own (/user/<slug>/map) is Me.
  function navKey(page) {
    if (page === "count" || page === "account") return "profile";
    if (page === "categories") return "rankings";
    if (page === "map") return (typeof location !== "undefined" && /^\/user\//.test(location.pathname)) ? "profile" : "explore";
    if (/^(coasters|coaster|parks|park|manufacturer|location|users)$/.test(page)) return "explore";
    return page;
  }
  // Five is the ceiling, and this is five: measured at 320px (the narrowest
  // phone) the widest label, "Rankings", fills 58 of its 64px slot. A sixth tab
  // would need shorter labels or icons only.
  // One per tab in TABS, no spares. `profile` is the odd one out: it is drawn
  // from the signed-in account's picture when there is one (see buildTabBar),
  // and this outline of a person is the same placeholder /riders uses.
  var TAB_ICONS = {
    riders:   '<path d="M4 10.5 12 4l8 6.5V20h-5v-6h-6v6H4z"/>',
    explore:  '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    rankings: '<path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0zM7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3"/>',
    profile:  '<path d="M19 20v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7"/>',
    log:      '<path d="M12 5v14M5 12h14"/>'
  };
  // Overview · Credits · Map under a rider's hero (2026-10-02): Credits left
  // the tab bar for Me, so a profile and its count are two tabs of one place.
  // Only for a named rider — /credits with nobody is the everyone view. Overview
  // and Credits wear the same header (profile-head.js); a map has none.
  function meTabs(page, slug) {
    if (!slug || (page !== "profile" && page !== "count" && page !== "map")) return;
    if (Array.prototype.some.call(document.querySelectorAll(".metabs"), function (n) { return !n.closest(".snapcopy"); })) return;
    var hero = document.querySelector("section.hero");
    // A rider's map is full screen: the tabs sit right under the bar, no header (Carter, 2026-12-26).
    if (page === "map") hero = document.querySelector("header.nav");
    if (!hero) return;
    var nav = document.createElement("nav");
    nav.className = "metabs";
    nav.setAttribute("aria-label", "This rider");
    nav.innerHTML = '<div class="container">' + [["profile", "Overview"], ["count", "Credits"], ["map", "Map"]].map(function (t) {
      return '<a href="' + userPageHref(slug, t[0]) + '"' + (t[0] === page ? ' class="on" aria-current="page"' : '') + '>' + t[1] + '</a>';
    }).join("") + '</div>';
    hero.parentNode.insertBefore(nav, hero.nextSibling);
  }
  // Light one tab, in the header and the tab bar alike ("" = none).
  function lightNav(key) {
    if (typeof document === "undefined") return;
    var hs = document.querySelectorAll('nav.links a[data-nav]');
    for (var i = 0; i < hs.length; i++) hs[i].classList.toggle("active", hs[i].getAttribute("data-nav") === key);
    var ts = document.querySelectorAll('.tabbar a[data-nav]');
    for (var j = 0; j < ts.length; j++) {
      var is = ts[j].getAttribute("data-nav") === key;
      ts[j].classList.toggle("on", is);
      if (is) ts[j].setAttribute("aria-current", "page"); else ts[j].removeAttribute("aria-current");
    }
  }
  // `on` is the tab to light, already through navKey (initNav decides).
  function buildTabBar(on, slug) {
    if (typeof document === "undefined" || document.querySelector(".tabbar")) return;
    var nav = document.createElement("nav");
    nav.className = "tabbar";
    nav.setAttribute("aria-label", "Primary");
    nav.innerHTML = TABS.map(function (t) {
      var href = (t.fixed || !slug) ? t.path : userPageHref(slug, t.k);
      var cls = (t.plus ? "plus" : "") + (t.k === on ? " on" : "");
      var svg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'
        + (t.plus ? "2.4" : "1.8") + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
        + TAB_ICONS[t.k] + '</svg>';
      return '<a href="' + href + '" data-nav="' + t.k + '"'
        + (cls.trim() ? ' class="' + cls.trim() + '"' : '')
        + (t.k === on ? ' aria-current="page"' : '') + '>'
        + (t.plus ? '<i class="plusdisc">' + svg + '</i>' : svg)
        + '<span>' + t.label + '</span></a>';
    }).join("");
    document.body.appendChild(nav);

    // A tab opens its main page, always (Carter, 2026-10-30: going back to
    // Explore after Home "brought me back to the coaster instead of the main
    // explore page" — tabs that remembered their last page were dropped). The
    // tab you are on scrolls to the top when tapped, then from the top goes to
    // its main page. Back is the pin's job.
    nav.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[data-nav]");
      if (!a) return;
      if (a.classList.contains("on")) {
        if (window.scrollY > 8) { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
        if (a.pathname === location.pathname) { e.preventDefault(); return; }
      }
      markTransition("tab");
    });

    // Your own face on the Profile tab, the way every app you already use does
    // it. No picture, or signed out, and the outline of a person stays — the
    // same placeholder the riders list draws.
    var meTab = nav.querySelector('a[data-nav="profile"]'), person = meTab && meTab.querySelector("svg");
    if (person) withFace(function (acct) {
      var old = meTab.querySelector(".tabav"), pic = person;
      if (acct && acct.avatar) {
        pic = document.createElement("span");
        pic.className = "tabav";
        pic.style.backgroundImage = 'url("/avatars/' + acct.avatar + '")';
      }
      meTab.replaceChild(pic, old || person);
    });
  }

  // The MODEL, not "manufacturer model" — most models already carry the maker's
  // name ("RMC Hybrid", "S&S 4D") and the pair read as a stutter: "Rocky
  // Mountain Construction RMC Hybrid". Carter's call, 2026-09-17.
  //
  // A coaster with a manufacturer and no model falls back to the manufacturer,
  // because there is no stutter to remove there and "Philadelphia Toboggan
  // Coasters" beats an empty space. Neither filled gives an empty string and no
  // separator anywhere.
  // Long model names said short in lists, the way coaster people say them
  // (Carter, 2026-11-26: "shorten vekoma suspended looping coaster to slc in
  // other places then full name when you get to the page"). The model's own
  // page and its links keep the full name; this is only what a row shows.
  var MODEL_SHORT = {
    "Vekoma Suspended Looping Coaster": "Vekoma SLC",
    "Vekoma Suspended Family Coaster": "Vekoma SFC"
  };
  function modelLabel(mo) { mo = String(mo || "").trim(); return MODEL_SHORT[mo] || mo; }
  // And makers by the names riders use (Carter, same day: "rmc too", "mack",
  // "s&s is shorthand"): the short form most of their models already start
  // with. The maker's own page keeps its full name.
  var MAKER_SHORT = {
    "Bolliger & Mabillard": "B&M", "Rocky Mountain Coasters": "RMC", "Great Coasters International": "GCI",
    "Custom Coasters International": "CCI", "Roller Coaster Corporation of America": "RCCA", "Philadelphia Toboggan Coasters": "PTC", "Philadelphia Toboggan Company": "PTC",
    "MACK Rides": "MACK", "S&S Worldwide": "S&S", "S&S Sansei": "S&S", "Arrow Dynamics": "Arrow", "Maurer Rides": "Maurer"
  };
  function manuLabel(m) { m = String(m || "").trim(); return MAKER_SHORT[m] || m; }
  function maker(c) {
    if (!c) return "";
    var mo = String(c.model || "").trim();
    // "Kiddie" says nothing on its own, so its maker goes in front (Carter,
    // 2026-12-22: "kiddie should be broken up so here we can see for example
    // zamperla kiddie"). The model's name itself stays "Kiddie".
    if (mo === "Kiddie" && c.manu && !/^in-house$/i.test(c.manu)) return manuLabel(c.manu) + " Kiddie";
    return mo ? modelLabel(mo) : manuLabel(c.manu);
  }

  // The line a hero wears while its numbers are still on the way. One pool for
  // the whole site, picked at random per page load, so it does not greet you
  // with the same word every time. Carter writes these in the copy desk; the
  // list lives here and nowhere else, so a new page only has to put
  // data-loading on its <h1> to join in.
  // The ellipsis belongs to the loading state, not to the phrase, so it is added
  // here rather than asked of whoever writes the list: a line in the copy desk
  // reads "Reriding" and the page shows "Reriding…".
  var LOADING = [
    "Credit whoring",
    "Reriding",
    "Getting in line",
    "Ropedropping",
    "Counting rides",
    "Tracking stats",
    "Loop-de-looping",
    // A true minus (U+2212), not a hyphen: at hero size a hyphen sits low and
    // short beside a numeral and reads as a dash rather than a sign.
    "Hitting \u22122",
    // The ellipses inside this one are Carter's; the mapper below only strips a
    // trailing one, so the internal beats survive and it still ends "1\u2026".
    "3\u2026 2\u2026 1"
  ].map(function (t) { return t.replace(/[.\u2026]+$/, "") + "\u2026"; });
  function loadingLine() { return LOADING[Math.floor(Math.random() * LOADING.length)]; }

  // Swapped in as app.js runs — before any page's own script and, because this
  // is a blocking <script> at the end of <body>, before the hero is painted.
  // Doing it on DOMContentLoaded would show the markup's line first and then
  // visibly change it.
  //
  // One shuffle per page load, dealt out in document order rather than a fresh
  // pick each time: a page with both a hero line and a smaller one below it
  // would otherwise sometimes print the same phrase twice, which reads as a bug
  // rather than as a joke.
  if (typeof document !== "undefined") {
    var _load = document.querySelectorAll("[data-loading]");
    if (_load.length) {
      var _bag = LOADING.slice();
      for (var _s = _bag.length - 1; _s > 0; _s--) {
        var _r = Math.floor(Math.random() * (_s + 1)), _t = _bag[_s];
        _bag[_s] = _bag[_r]; _bag[_r] = _t;
      }
      for (var _i = 0; _i < _load.length; _i++) _load[_i].textContent = _bag[_i % _bag.length];
    }
  }

  // ---- The database pages' shared parts (2026-09-25) ------------------------
  // Park, coaster, manufacturer, model and location pages each had their own
  // copy of these and drifted (Carter: "feel like it's getting messy"). One
  // copy each, here and in style.css (.crumbs, .tiles, .youline, .facts).

  // Breadcrumbs: [[label, href], ...], the last one the page you are on.
  function crumbs(el, trail) {
    if (!el) return;
    el.className = "crumbs";
    el.innerHTML = trail.filter(function (t) { return t && t[0]; }).map(function (t, i, all) {
      var last = i === all.length - 1;
      return last || !t[1] ? '<span>' + searchEsc(t[0]) + '</span>'
        : '<a href="' + searchEsc(t[1]) + '">' + searchEsc(t[0]) + '</a>';
    }).join('<i aria-hidden="true">\u203a</i>');
  }

  // A travelling show or carnival: a park with no fixed place, so no pin.
  // Carter, 2026-10-17: every park without coordinates is one of these (the
  // last real one, Christmas in the Park, was deleted in 050), and he wants
  // them flagged. Missing coordinates IS the flag — no column to keep in step.
  // Since 2026-11-05 it is an explicit `travel` flag (migration 130): a park
  // can also be pinless because its location is not confirmed yet, and that is
  // not a fair. Without the flag (old static JSON, migration not run) the old
  // rule stands.
  function traveling(g) {
    if (!g) return false;
    if (g.travel !== undefined) return !!g.travel;
    return g.lat == null || g.lon == null;
  }
  // travel 2 is a cruise ship (636; Carter, 2026-12-26: "treat it like a fair"):
  // no pin and no country, like a fair, under its own name.
  function placeKind(g) { return !traveling(g) ? "Park" : +g.travel === 2 ? "Cruise ship" : "Fair operator"; }

  // The line under a database page's name: what kind of page it is, then its
  // parent as a link — "Park · Ohio, US", "Model · Bolliger & Mabillard",
  // "Coaster · Cedar Point" (critique, 2026-10-02: four pages, four styles).
  function kindLine(el, kind, parent, href) {
    if (!el) return;
    el.className = "wide kindline";
    el.innerHTML = '<span>' + searchEsc(kind) + '</span>' + (parent
      ? '<i aria-hidden="true"> \u00b7 </i>' + (href ? '<a href="' + searchEsc(href) + '">' + searchEsc(parent) + '</a>' : searchEsc(parent)) : '');
  }
  // The place half of a breadcrumb, one way everywhere: Locations › United
  // States › Ohio for a state, Locations › Japan for a country, Parks when
  // the park has no location on file.
  function placeTrail(region) {
    if (!region) return [["Parks", "/parks"]];
    var us = region === "US" || /, US$/.test(region);
    return [["Locations", "/locations"], us ? ["United States", "/location/us"] : null,
            region === "US" ? null : [region.replace(/, US$/, ""), locationHref(region)]];
  }

  // Who you are, what you have ridden (id -> {n, first}) and where you rank
  // each coaster (id -> position), fetched once per page. null signed out.
  var youP = null;
  // The places a rider's own list shows (Carter, 2026-12-08): a Möbius coaster
  // they count as two credits takes two places, "#11–12", and everything after
  // it moves down one. Stored rankings stay one row per coaster, which is what
  // Global reads; only the numbers a rider sees on their own list change.
  // Returns id -> [from, to] (to === from for a single place).
  function rankPlaces(order, doubles) {
    var d = {}, out = {}, p = 0;
    (doubles || []).forEach(function (id) { d[id] = 1; });
    (order || []).forEach(function (id) {
      var from = p + 1; p += d[id] ? 2 : 1;
      out[id] = [from, p];
    });
    return out;
  }
  function placeText(pl) { return pl ? (pl[1] > pl[0] ? pl[0] + "\u2013" + pl[1] : String(pl[0])) : ""; }

  // Save or clear the "Log as two credits" tick (worker PUT /api/double).
  // Resolves to the server's answer: {doubles, credits, rides}.
  function setDouble(slug, id, on) {
    return fetch("/api/double", { method: "PUT", credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ user: slug, coaster_id: id, on: !!on }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || ("api " + r.status)); return j; }); })
      .then(function (j) { delete ridesMemo[slug]; youP = null; noteWrite(); return j; });
  }

  // Old and new versions as one credit or two (worker PUT /api/versions).
  function setVersions(slug, id, two) {
    return fetch("/api/versions", { method: "PUT", credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ user: slug, coaster_id: id, two: !!two }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || ("api " + r.status)); return j; }); })
      .then(function (j) { delete ridesMemo[slug]; youP = null; noteWrite(); return j; });
  }

  function you() {
    if (!youP) youP = me().then(function (a) {
      if (!a || !a.slug) return null;
      return Promise.all([
        fetchRides(a.slug).catch(function () { return { rides: [] }; }),
        rankingsOf(a.slug)
      ]).then(function (r) {
        var rides = {}, rank = {}, order = (r[1] && r[1].order) || [];
        (r[0].rides || []).forEach(function (x) {
          var m = rides[x.c] || (rides[x.c] = { n: 0, first: null });
          var w = x.d || x.a;
          m.n++; if (w && (!m.first || w < m.first)) m.first = w;
          if (x.d) (m.days = m.days || []).push(x.d);
          if (!w) m.loose = (m.loose || 0) + 1; else if (!m.last || w > m.last) m.last = w;
        });
        order.forEach(function (id, i) { rank[id] = i + 1; });
        var doubles = (r[0].doubles || []).slice();
        return { slug: a.slug, rides: rides, rank: rank, ranked: order.length,
                 doubles: doubles, ones: r[0].ones || [], places: rankPlaces(order, doubles) };
      });
    }).catch(function () { return null; });
    return youP;
  }

  // Your parks, ranked from your coaster ranking (Carter, 2026-11-17). A ride
  // at #r of N is worth 1 - (r-1)/N (your #1 is 1, your last is near 0); a
  // park scores its best ride in full, its second at half and its third at a
  // quarter, so one great coaster beats a pile of so-so ones, but depth still
  // counts. `rank` is id -> place (you().rank); returns the parks best first:
  // [{park, score, rides:[{id, rank}], n}], rides best first.
  function parkRanks(rank, byId) {
    var ids = Object.keys(rank || {}), N = ids.length, P = {};
    ids.forEach(function (id) {
      var c = byId[id]; if (!c || !c.park) return;
      (P[c.park] = P[c.park] || []).push({ id: id, rank: rank[id] });
    });
    return Object.keys(P).map(function (pk) {
      var rs = P[pk].sort(function (a, b) { return a.rank - b.rank; }), w = [1, .5, .25], score = 0;
      rs.slice(0, 3).forEach(function (r, i) { score += w[i] * (1 - (r.rank - 1) / N); });
      return { park: pk, score: score, rides: rs, n: rs.length };
    }).sort(function (a, b) { return b.score - a.score || a.rides[0].rank - b.rides[0].rank; });
  }

  // The "you" line under a page's tiles: for a set of coasters, how many of
  // the operating ones you have ridden and your best ranked; for one coaster,
  // how many times, since when, and where it ranks. Nothing signed out.
  // `ids`, for one coaster: every row of its ride when it moved parks
  // (023-same-ride.sql), so the line counts the rides at both and the ranking
  // of whichever row the list holds.
  function youStrip(el, cs, ids, none) {
    if (!el) return;
    you().then(function (y) {
      if (!y) { el.hidden = true; return; }
      var bits = [];
      if (cs.length === 1) {
        var c = cs[0], m = y.rides[c.id], rk = y.rank[c.id];
        (ids || []).forEach(function (id) {
          var o = y.rides[id];
          if (id !== c.id && o) {
            m = m ? { n: m.n + o.n, first: !m.first || (o.first && o.first < m.first) ? o.first : m.first } : o;
          }
          if (id !== c.id && y.rank[id] && (!rk || y.rank[id] < rk)) rk = y.rank[id];
        });
        bits.push(m ? "You have ridden it <b>" + (m.n > 1 ? m.n + " times" : "once") + "</b>"
                      + (m.first ? ", first on <b>" + mdy(m.first) + "</b>" : "")
                    : "You have not ridden it yet");
        if (rk) bits.push("ranked <b>#" + rk + "</b> of " + y.ranked);
      } else {
        // No "ridden X of Y operating" (Carter, 2026-09-25: "remove all that" —
        // parked in the handoff's Possible future updates). Your ranking only.
        var rk = cs.filter(function (c) { return y.rank[c.id]; })
          .map(function (c) { return y.rank[c.id]; }).sort(function (a, b) { return a - b; });
        // Led by how many you have ridden (Carter, 2026-09-27: "make the first one
        // say 'you've ridden'"), then your best-placed one.
        // "of N" back, and "Not been yet" when it is none (Carter, 2026-10-01);
        // model and maker pages pass "Not ridden yet" (Carter, 2026-11-06).
        // Out of what still RUNS (critique, 2026-10-02): a defunct one is a
        // count you can no longer add to, so "19 of 23" with three gone read
        // as four to go. A list that is all defunct counts all of it.
        var base = countable(cs, function (c) { return hasAny(y.rides, c); });
        var rode = base.filter(function (c) { return hasAny(y.rides, c); }).length, left = base.length - rode;
        // No word "operating" in it: the Operating tile right beside it says
        // what the number is out of, and with it the line wrapped on a phone.
        // Only defunct ones ridden: say so. "None of the 7 yet" beside a rank
        // read as a contradiction (Carter, 2026-12-22: "a little vague").
        var gone = {};
        if (!rode) cs.forEach(function (c) { if (hasAny(y.rides, c)) gone[rideKey(c)] = 1; });
        gone = Object.keys(gone).length;
        bits.push(!rode ? (gone ? "You&rsquo;ve ridden <b>" + gone + "</b> that " + (gone > 1 ? "are" : "is") + " now defunct" : none || "Not been yet")
          : !left ? "You&rsquo;ve ridden all <b>" + base.length + "</b>"
          // No "N to go" (Carter, 2026-10-05: "Remove 6 to go").
          : "You&rsquo;ve ridden <b>" + rode + "</b> of " + base.length);
        if (rk.length) bits.push("best ranked <b>#" + rk[0] + "</b> of " + y.ranked);
      }
      if (!bits.length) { el.hidden = true; return; }
      el.className = "youline";
      el.innerHTML = bits.join(" \u00b7 ");
      el.hidden = false;
    });
  }

  // One coaster's facts as label / value rows — the park page's open row and
  // a ranking's tapped row. `extra` rows (the reader's own) go last.
  // `among` (optional): { manu: "3 of 12", model: "1 of 4" } — where the coaster
  // sits among the reader's own ranked rides by that maker and of that model,
  // shown small and grey before the value (Carter, 2026-09-27).
  function coasterFacts(c, extra, link, among) {
    // Two groups (Carter, 2026-09-25): what it IS on the left — type, maker,
    // model, dates — and its numbers on the right, with the reader's own rows
    // under the numbers. `link` (e.g. "Coaster page →") sits under the left
    // column, which is usually the shorter. A phone shows one column: the
    // left group, then the right, then the link.
    var info = [], nums = [], mine = [], E = searchEsc;
    function kv(t, v, label) { t.push('<div class="kv"><span>' + E(label) + '</span><b>' + v + '</b></div>'); }
    function when(v, prec) {
      if (String(v) === "?") return "Date unknown";   // closed, date unknown (closedPrec 'unknown')
      if (prec === "day" && /^\d{4}-\d{2}-\d{2}/.test(String(v))) return mdy(v);
      if (prec === "month" && /^\d{4}-\d{2}/.test(String(v))) return monthYear(v);
      return String(v).slice(0, 4);
    }
    if (c.type) kv(info, '<span class="pill ' + (c.type === "Wood" ? "wood" : "steel") + '">' + E(c.type) + '</span>', "Type");
    var amg = function (t) { return t ? '<i class="among" style="font-style:normal;font-weight:400;color:var(--muted);font-size:.8em;margin-right:8px">' + E(t) + '</i>' : ''; };
    if (c.manu) kv(info, amg(among && among.manu) + '<a href="' + E(makerHref(c.manu)) + '">' + E(c.manu) + '</a>', "Manufacturer");
    // The full maker name on its own row (Carter, 2026-11-28: "MACK should be
    // shortened in model ... but not manufacturer"); the short one stays in models.
    if (c.model) kv(info, amg(among && among.model) + (c.manu ? '<a href="' + E(makerHref(c.manu, c.model)) + '">' + E(modelLabel(c.model)) + '</a>' : E(modelLabel(c.model))), "Model");
    if (c.opened) kv(info, E(when(c.opened, c.openedPrec)), c.building ? "Opening" : "Opened"); else if (c.yr) kv(info, E(c.yr), c.building ? "Opening" : "Opened");
    // No year known: say so, the same word everywhere (Carter, 2026-12-11:
    // "just say 'Unknown' everywhere in opening year when it's not known").
    else kv(info, "Unknown", c.building ? "Opening" : "Opened");
    if (c.closed) kv(info, E(when(c.closed, c.closedPrec)), "Closed");
    if (c.closing) kv(info, '<span style="color:var(--bad)">' + E(when(c.closing, c.closingPrec)) + '</span>', "Closing");
    if (c.h != null) kv(nums, lenVal(c.h), "Height (" + lenUnit() + ")");
    if (c.s != null) kv(nums, spdVal(c.s), "Speed (" + spdUnit() + ")");
    if (c.l != null) kv(nums, lenVal(c.l).toLocaleString(), "Length (" + lenUnit() + ")");
    if (c.inv != null) kv(nums, E(c.inv), "Inversions");
    if (c.dur != null) { var d = Math.round(c.dur), mm = Math.floor(d / 60), r = d % 60; kv(nums, mm ? (mm + ":" + (r < 10 ? "0" : "") + r) : (d + "s"), "Ride time"); }
    // No "Laps" (Carter, 2026-09-28): the numbers were inconsistent; hidden
    // sitewide until there is a standard for what one counts.
    (extra || []).forEach(function (x) { kv(mine, x[0], x[1]); });
    // Where else this ride has run (Carter, 2026-12-01): "Formerly Magnum Force
    // at Flamingo Land (2000–2005) and Quimera at Aztlán Parque Urbano
    // (2007–2019)", and "Later ..." for stops after this one.
    var moved = sameRideRows(COASTERS_SEEN, c), was = [], then = [];
    var yr0 = function (x) { return String(x.opened || x.yr || "").slice(0, 4); };
    moved.forEach(function (x) {
      // Not open yet: "(opening 2028)"; opened this year: "(2026–)"; else
      // "(2018–now)" (Carter, 2026-12-02).
      var a = yr0(x), nowY = String(new Date().getFullYear());
      var b = x.closed ? (String(x.closed) === "?" ? "?" : String(x.closed).slice(0, 4)) : a === nowY ? "" : "now";
      var span = !a ? "" : (!x.closed && a > nowY) ? "opening " + a : a === b ? a : yearSpan(a, b);
      var t = '<a href="' + E(coasterHref(x)) + '">' + E(x.name) + '</a> at <a href="' + E(parkHref(x.park)) + '">' + E(x.park) + '</a>' + (span ? ' <span class="nw">(' + E(span) + ')</span>' : '');
      (yr0(c) && a && a > yr0(c) ? then : was).push({ a: a, b: b === "now" || (!b && a) ? "9999" : b === "?" ? "" : b, t: t });
    });
    // Formerly: the latest stop first (Carter, 2026-12-28), one with no dates last.
    // Later: in the order it went there.
    was.sort(function (x, y) { return (y.a || y.b).localeCompare(x.a || x.b) || y.b.localeCompare(x.b); });
    then.sort(function (x, y) { return x.a.localeCompare(y.a); });
    was = was.map(function (x) { return x.t; }); then = then.map(function (x) { return x.t; });
    var join = function (l) { return l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0]; };
    var movedLine = (was.length || then.length) ? (was.length ? '<p class="fwas">Formerly ' + join(was) + '.</p>' : '') + (then.length ? '<p class="fwas">Later ' + join(then) + '.</p>' : '') : '';
    if (!info.length && !nums.length && !mine.length) return '<p class="facts none">No stats on file yet</p>' + (link ? '<div class="fgo">' + link + '</div>' : '');
    // Yours (rides, first ridden, rank) under the left column on a wide
    // screen (Carter, 2026-09-25); last of all on a phone.
    // No numbers on file: the facts themselves run in two columns (style.css
    // .facts.nonum), not one with a blank right half.
    return '<div class="facts' + (nums.length ? '' : ' nonum') + '"><div class="fcol">' + info.join("") + '</div>' + (nums.length ? '<div class="fcol fnum">' + nums.join("") + '</div>' : '')
      + (mine.length ? '<div class="fme">' + mine.join("") + '</div>' : '')
      + movedLine + (link ? '<div class="fgo">' + link + '</div>' : '') + '</div>';
  }

  // Coaster rows that open in place (2026-09-25, Carter: every list should
  // behave like the park page's). Any element with data-cid="<coaster id>"
  // inside `root` — an <a class="crow"> or a table <tr> — toggles a .cx panel
  // right after it: the facts, your rides and rank, and "Coaster page →".
  // Other links in the row (a park, a maker) still go where they point, and a
  // modified click (new tab) still follows the coaster link.
  // `opts` (optional): { noRank: true } drops the "Your rank" line, and
  // among(c) returns coasterFacts' {manu, model} "N of M" strings — the
  // profile's top ten uses both, since the list on screen is the profile
  // owner's, not the reader's (2026-09-27).
  // A coaster's photo into an element (Carter, 2026-11-24: photos in an
  // opened row and while ranking). /api/coaster-photo gives candidates best
  // first; the first that actually loads is shown, nothing at all if none
  // does. opts.w: the width to ask Commons for (it resizes on request);
  // opts.cls: the <img>'s class; opts.first: put it before what is there.
  var PHOTOS = {};
  // A Commons thumbnail at one of Wikimedia's standard widths (Carter,
  // 2026-11-24: photos took seconds). Those are already made and cached;
  // any other width (the 1200 the pull asks for, the 800 this used) is drawn
  // fresh on the first request, which was most of the wait.
  function photoSize(u, w) { return w ? String(u || "").replace(/\/(\d+)px-/, "/" + w + "px-") : u; }
  function photoList(id) {
    // many=1: up to 24, for the carousel; the first is the same one as before.
    return PHOTOS[id] || (PHOTOS[id] = fetch("/api/coaster-photo?many=1&id=" + encodeURIComponent(id))
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return (j && j.photos) || []; })
      .catch(function () { return []; }));
  }
  // Warm a coaster's photo before it is opened: its list, then the picture
  // itself into the browser's cache, so the open is instant.
  // The opened-row photo is three-fifths of the row on a wide screen, so it
  // asks Commons for the 960px size there (a standard width) and 500 elsewhere.
  function cxW() { return window.innerWidth >= 1000 ? 960 : 500; }
  var WARM = {};
  function photoWarm(id, w) {
    if (!id || WARM[id]) return; WARM[id] = 1;
    photoList(id).then(function (list) { if (list[0]) { var i = new Image(); i.referrerPolicy = "no-referrer"; i.src = photoSize(list[0].thumb || list[0].url, w || cxW()); } });
  }
  // A pointer resting on a coaster row (or a finger touching one) starts it.
  ["pointerover", "touchstart"].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var t = e.target && e.target.closest && e.target.closest("[data-cid],[data-gid],.rrow[data-stat],.rrow[data-rid],.srow[data-k]");
      if (!t) return;
      var id = +(t.getAttribute("data-cid") || t.getAttribute("data-gid") || t.getAttribute("data-stat") || t.getAttribute("data-rid") || t.getAttribute("data-k"));
      if (id) photoWarm(id);
    }, { passive: true });
  });
  // A row of photos to swipe through (Carter, 2026-11-25: "let them scroll
  // through all uploaded photos so they can see more of one coaster"), used by
  // opened coasters, the coaster page and park pages. One frame, 3:2; scroll
  // snapping does the swiping, arrows step it on a computer, and the line under
  // it says which photo this is and whose (their licences ask for credit).
  // Photos load as they come into view; one that won't load drops out.
  // opts.w: thumbnail width; opts.cls: extra class; opts.onEmpty: all failed.
  var SRCNAME = { coasterpedia: "Coasterpedia", enwiki: "Wikipedia", wikidata: "Wikimedia Commons" };
  // "Photo: Jun 2019, John Smith. CC-BY-SA." (Carter, 2026-11-25): when it was
  // taken, who took it, the licence, the whole line a link to the photo's own
  // page (where the full credit and licence live). Date and licence only when
  // known. max: how much of a long author name to show.
  // Where a photo is from, by its source or, for an Openverse find, the host
  // of its own page (Flickr mostly; Carter, 2026-12-01).
  function photoFrom(p) {
    if (p.source === "coasterpedia") return "Coasterpedia";
    if (p.source === "upload") return "Coaster Hub";   // a rider's own, approved on /photo-review
    var pg = String(p.page || "");
    if (/flickr\.com/i.test(pg)) return "Flickr";
    if (/geograph\.org\.uk/i.test(pg)) return "Geograph";
    if (/wikimedia\.org|wikipedia\.org/i.test(pg) || p.source !== "openverse") return "Wikimedia";
    var m = /^https?:\/\/(?:www\.)?([^\/]+)/i.exec(pg);
    return m ? m[1] : "Openverse";
  }
  function photoCredit(p, max, cls) {
    var E = searchEsc, who = String(p.author || "unknown").trim();
    if (max && who.length > max) who = who.slice(0, max - 3) + "\u2026";
    var d = p.taken ? (String(p.taken).length >= 7 ? monthYear(p.taken) : String(p.taken).slice(0, 4)) : "";
    var lic = String(p.license || "").trim();
    if (/^cc/i.test(lic)) lic = lic.toUpperCase().replace(/\s+\d+(\.\d+)*$/, "").replace(/\s+/g, "-");
    var t = (d ? d + ", " : "") + who + (lic ? " \u00b7 " + lic : "")   // no "Photo:" (Carter: "very clear")
      + " \u00b7 " + photoFrom(p);  // where it's from, short (Carter, 2026-11-26)
    var c = cls ? ' class="' + cls + '"' : "";
    return p.page ? '<a' + c + ' href="' + E(p.page) + '" target="_blank" rel="noopener">' + E(t) + "</a>" : "<span" + c + ">" + E(t) + "</span>";
  }
  // A page's header made of its first photo (Carter, 2026-11-26: "push it for
  // parks and coasters" — on trial, he may revert). The name sits on the
  // photo; its colour follows the photo: the part behind the words is
  // measured and a light one gets dark text, so it never needs a dark wash.
  // The credit sits in the corner, and the photo count opens every photo.
  function photoHero(hero, list) {
    if (!hero) return;
    Array.prototype.forEach.call(hero.querySelectorAll(".phcred,.phall"), function (x) { x.remove(); });
    hero.classList.remove("photohero", "phdark");
    var p = list && list[0]; if (!p) return;
    var src = photoSize(p.thumb || p.url, window.innerWidth >= 700 ? 1280 : 960);
    var probe = new Image(); probe.crossOrigin = "anonymous"; probe.referrerPolicy = "no-referrer";
    function show(dark) {
      hero.style.setProperty("--phimg", 'url("' + src.replace(/"/g, "%22") + '")');
      hero.classList.add("photohero"); if (dark) hero.classList.add("phdark");
      hero.insertAdjacentHTML("beforeend", photoCredit(p, 40, "phcred")
        + '<button type="button" class="phall">' + (list.length > 1 ? list.length + " photos" : "Photo") + "</button>");
      hero.querySelector(".phall").onclick = function () { photoBox(list, 0); };
    }
    probe.onload = function () {
      var dark = false;
      try {
        // The lower-left of the photo, where the name and the line under it sit.
        var cv = document.createElement("canvas"), w = 48, h = 24; cv.width = w; cv.height = h;
        var cx = cv.getContext("2d"), iw = probe.naturalWidth, ih = probe.naturalHeight;
        cx.drawImage(probe, 0, ih * 0.5, iw * 0.6, ih * 0.5, 0, 0, w, h);
        var d = cx.getImageData(0, 0, w, h).data, sum = 0, n = 0;
        for (var i = 0; i < d.length; i += 4) { sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; }
        dark = sum / n / 255 > 0.6;
      } catch (e) { dark = false; }   // a photo the browser won't let us measure keeps white text and its shadow
      show(dark);
    };
    probe.onerror = function () {
      // No CORS answer: try it plainly; if that loads, show it with white text.
      var plain = new Image(); plain.referrerPolicy = "no-referrer";
      plain.onload = function () { show(false); };
      plain.src = src;
    };
    probe.src = src;
  }
  // Suggest a fix (Carter, 2026-12-17): a rider flags wrong data on a coaster
  // or park page. opts: {name, coaster_id} or {name, park}. It goes to
  // /api/fix and on to the Fixes tab of /sources/review; nothing changes on the
  // page. Styles: .fixkinds and friends in style.css.
  var FIX_KINDS = [["name", "Name"], ["dates", "Dates"], ["stats", "Stats"], ["maker", "Manufacturer/model"],
    ["park", "Wrong park"], ["duplicate", "Duplicate"], ["other", "Other"]];
  function suggestFix(opts) {
    var w = document.createElement("div");
    w.className = "chdlg"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
    w.innerHTML = '<div class="chdlg-box fixbox">'
      + '<b style="display:block;font-size:1.05rem">Suggest a fix for ' + escAttr(opts.name) + '</b>'
      + '<p class="upnote" style="margin-bottom:10px">What\u2019s wrong? Pick all that apply.</p>'
      + '<div class="fixkinds">' + FIX_KINDS.filter(function (k) { return opts.coaster_id != null || (k[0] !== "maker" && k[0] !== "stats" && k[0] !== "park"); })
          .map(function (k) { return '<button type="button" aria-pressed="false" data-k="' + k[0] + '">' + k[1] + '</button>'; }).join("") + '</div>'
      + '<label class="fixlbl" for="fix_note">What should it be?</label>'
      + '<textarea id="fix_note" rows="3" maxlength="1000" placeholder="e.g. Opened May 2019, not 2018"></textarea>'
      + '<label class="fixlbl" for="fix_src">Source <span>(optional)</span></label>'
      + '<input id="fix_src" type="url" inputmode="url" placeholder="https://" maxlength="500">'
      + '<p id="fix_msg" class="upmsg"></p>'
      + '<div class="chdlg-acts"><button type="button" class="cpbtn" id="fix_no">Cancel</button><button type="button" class="cpbtn upgo" id="fix_go" disabled>Send</button></div></div>';
    document.body.appendChild(w);
    var q = function (id) { return w.querySelector("#" + id); }, kinds = [];
    var close = function () { w.remove(); };
    w.addEventListener("click", function (e) { if (e.target === w) close(); });
    q("fix_no").onclick = close;
    var ready = function () { q("fix_go").disabled = !(kinds.length && q("fix_note").value.trim().length >= 3); };
    w.querySelectorAll(".fixkinds button").forEach(function (b) {
      b.onclick = function () {
        var k = b.getAttribute("data-k"), on = kinds.indexOf(k) < 0;
        if (on) kinds.push(k); else kinds.splice(kinds.indexOf(k), 1);
        b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
        ready();
      };
    });
    q("fix_note").oninput = ready;
    q("fix_go").onclick = function () {
      q("fix_go").disabled = true; q("fix_msg").textContent = "";
      var body = { kinds: kinds, note: q("fix_note").value.trim(), source: q("fix_src").value.trim() };
      if (opts.coaster_id != null) body.coaster_id = opts.coaster_id; else body.park = opts.park;
      fetch("/api/fix", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ("error " + r.status)); }); })
        .then(function () {
          w.querySelector(".fixbox").innerHTML = '<b style="display:block;font-size:1.05rem">Thanks!</b><p class="upnote">We\u2019ll take a look. You\u2019ll get a notification when your fix goes in.</p>'
            + '<div class="chdlg-acts"><button type="button" class="cpbtn" id="fix_done">Done</button></div>';
          q("fix_done").onclick = close;
        })
        .catch(function (e) { q("fix_msg").textContent = "Could not send it: " + e.message; ready(); });
    };
    setTimeout(function () { var b = w.querySelector(".fixkinds button"); if (b) b.focus(); }, 0);
  }
  // "Something wrong? Suggest a fix" at the foot of a coaster or park page,
  // for signed-in riders only (as Report is: no spam from nobody).
  function fixLine(el, opts) {
    if (!el) return;
    me().then(function (a) {
      if (!a || !a.slug) return;
      return fetch("/api/fix", { credentials: "same-origin" }).then(function (r) { return r.json(); });
    }).then(function (j) {
      if (!j || !j.ready) return;
      el.hidden = false;
      // Carter, 2026-12-17: "all pages should say incorrect info".
      el.innerHTML = 'Incorrect info? <button type="button" class="fixlink">Suggest a fix</button>';
      el.querySelector("button").onclick = function () { suggestFix(opts); };
    }).catch(function () {});
  }
  // Upload photo (Carter, 2026-12-09; parks too from 2026-12-13): your own
  // photo, shrunk to 2000px on the long side here, sent to /api/photo-upload
  // and held for review on /photo-review. Nothing shows until an admin
  // approves it. opts: {name, query} where query is "id=<coaster>" or
  // "park=<name>". The styles are .upbox and friends in style.css.
  // Up to 10 at once (Carter, 2026-12-20: "upload multiple photos of a coaster
  // in one batch. maybe up to 10"): each is shrunk here and sent on its own, one
  // after another, so the endpoint and the review are unchanged.
  var UP_MAX = 10;
  // When a photo was taken, from its own EXIF (Carter, 2026-12-20: "put years on
  // peoples' photos ... auto please"), as "YYYY-MM-DD", or null. It has to be
  // read from the file as chosen: the canvas copy that is uploaded carries no
  // EXIF. DateTimeOriginal first, then DateTimeDigitized, then DateTime. A file
  // that is not a plain JPEG (a HEIC the browser passed through) is searched
  // for the EXIF date's own "YYYY:MM:DD HH:MM:SS" shape instead.
  function photoTaken(f) {
    var ok = function (s) {
      var m = /^((?:19[5-9]|20\d)\d):(\d\d):(\d\d)/.exec(s || "");
      return m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 && new Date(m[1] + "-" + m[2] + "-" + m[3]) <= new Date() ? m[1] + "-" + m[2] + "-" + m[3] : null;
    };
    return f.slice(0, 262144).arrayBuffer().then(function (buf) {
      var v = new DataView(buf), n = v.byteLength;
      var str = function (at, len) { var s = ""; for (var i = 0; i < len && at + i < n; i++) { var c = v.getUint8(at + i); if (!c) break; s += String.fromCharCode(c); } return s; };
      if (n > 4 && v.getUint16(0) === 0xFFD8) {
        for (var p = 2; p + 4 < n;) {
          if (v.getUint8(p) !== 0xFF) break;
          var mk = v.getUint8(p + 1), len = v.getUint16(p + 2);
          if (mk === 0xE1 && str(p + 4, 4) === "Exif") {
            var t = p + 10, le = v.getUint16(t) === 0x4949;
            var u16 = function (a) { return v.getUint16(a, le); }, u32 = function (a) { return v.getUint32(a, le); };
            var tags = function (ifd) {
              var out = {}; if (t + ifd + 2 > n) return out;
              for (var k = 0, c = u16(t + ifd); k < c; k++) {
                var e = t + ifd + 2 + k * 12; if (e + 12 > n) break;
                out[u16(e)] = { cnt: u32(e + 4), off: u32(e + 8) };
              }
              return out;
            };
            var i0 = tags(u32(t + 4)), ex = i0[0x8769] ? tags(i0[0x8769].off) : {};
            var pick = ex[0x9003] || ex[0x9004] || i0[0x0132];
            if (pick) return ok(str(t + pick.off, pick.cnt));
            break;
          }
          if (mk === 0xDA) break;
          p += 2 + len;
        }
      }
      var all = ""; for (var b = 0; b < n; b++) { var ch = v.getUint8(b); all += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : "\n"; }
      var m = /(?:19[5-9]|20\d)\d:\d\d:\d\d \d\d:\d\d:\d\d/.exec(all);
      return m ? ok(m[0]) : null;
    }).catch(function () { return null; });
  }
  // ---- photos shared to Coaster Hub from the share sheet (2026-12-20) -------
  // Carter: "add a button to upload to coaster hub here? Then when you open the
  // app you select the roller coaster/park ... build it with the nearest park
  // suggestion". The app's ShareIn plugin (app/ios ShareInPlugin.swift, app/android
  // ShareInPlugin.java) holds up to 10 photos, already upright JPEGs, each with
  // the date and GPS place its EXIF had. Here: ask where they are from, the park
  // nearest the first photo's place offered first with its coasters, then the
  // usual upload dialog with the photos in it.
  function shareWire() {
    var SI = nativePlugin("ShareIn"); if (!SI) return;
    var busy = false;
    var go = function () {
      if (busy) return; busy = true;
      var free = function () { busy = false; };
      SI.check().then(function (r) {
        var n = Math.min(UP_MAX, (r && r.count) || 0);
        if (!n) return free();
        return me().then(function (a) {
          // Kept until they sign in: the next page load offers them again.
          if (!a || !a.slug) { toast('Sign in to upload your photos. <a href="/account">Sign in</a>'); return free(); }
          var reads = [];
          for (var i = 0; i < n; i++) reads.push(SI.read({ index: i }).catch(function () { return null; }));
          return Promise.all(reads).then(function (got) {
            SI.clear().catch(function () {});
            var items = [];
            got.forEach(function (x, i) {
              if (!x || !x.data) return;
              var bin = atob(x.data), u8 = new Uint8Array(bin.length);
              for (var k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
              var f = new File([u8], "shared-" + (i + 1) + ".jpg", { type: "image/jpeg" });
              f._taken = /^\d{4}-\d\d-\d\d$/.test(x.taken || "") ? x.taken : null;
              items.push({ f: f, lat: +x.lat, lon: +x.lon });
            });
            if (!items.length) { toast("Could not read those photos."); return free(); }
            sharePick(items, free);
          });
        });
      }).catch(free);
    };
    // An app build without the plugin answers neither; nothing happens.
    try { go(); var l = SI.addListener("shared", go); if (l && l.catch) l.catch(function () {}); } catch (e) {}
  }
  function km(a, b, c, d) {
    var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2);
    return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y));
  }
  function sharePick(items, done) {
    var E = searchEsc, files = items.map(function (it) { return it.f; });
    var urls = files.map(function (f) { return URL.createObjectURL(f); });
    var w = document.createElement("div");
    w.className = "chdlg"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
    w.innerHTML = '<div class="chdlg-box upbox shbox">'
      + '<b style="display:block;font-size:1.05rem">Where ' + (files.length === 1 ? "is this" : "are these") + ' from?</b>'
      + '<div class="shthumbs">' + urls.map(function () { return '<img alt="">'; }).join("") + '</div>'
      + '<div id="sh_near"></div>'
      + '<input type="search" id="sh_q" class="shq" placeholder="Search coasters and parks" autocomplete="off" enterkeyhint="search">'
      + '<div id="sh_hits" class="shlist"></div>'
      + '<div class="chdlg-acts"><button type="button" class="cpbtn" id="sh_no">Cancel</button></div></div>';
    w.querySelectorAll(".shthumbs img").forEach(function (im, i) { im.src = urls[i]; });
    document.body.appendChild(w);
    var q = function (id) { return w.querySelector("#" + id); };
    var shut = function () {
      document.removeEventListener("keydown", esc);
      urls.forEach(function (u) { URL.revokeObjectURL(u); });
      w.remove(); done();
    };
    var esc = function (e) { if (e.key === "Escape") shut(); };
    document.addEventListener("keydown", esc);
    q("sh_no").onclick = shut;
    var pick = function (o) { shut(); uploadPhoto({ name: o.name, query: o.query, files: files }); };
    var row = function (t, sub, o) {
      var b = document.createElement("button"); b.type = "button"; b.className = "shrow";
      b.innerHTML = "<span>" + E(t) + "</span>" + (sub ? "<small>" + E(sub) + "</small>" : "");
      b.onclick = function () { pick(o); };
      return b;
    };
    var asCoaster = function (c) { return { name: c.name, query: "id=" + encodeURIComponent(c.id) }; };
    var asPark = function (p) { return { name: p, query: "park=" + encodeURIComponent(p) }; };
    Promise.all([fetchCoasters().catch(function () { return { coasters: [] }; }), fetchParks().catch(function () { return {}; })]).then(function (r) {
      var cs = (r[0] && r[0].coasters) || [], parks = r[1] || {};
      // Nearest park to the first photo that knows where it was taken, within 5 km.
      var at = items.filter(function (it) { return isFinite(it.lat) && isFinite(it.lon) && (it.lat || it.lon); })[0];
      var best = null, bd = 5;
      if (at) Object.keys(parks).forEach(function (p) {
        var g = parks[p] || {};
        if (traveling(g) || !isFinite(+g.lat) || !isFinite(+g.lon) || g.lat == null) return;
        var d = km(at.lat, at.lon, +g.lat, +g.lon);
        if (d < bd) { bd = d; best = p; }
      });
      if (best) {
        var box = q("sh_near"), list = document.createElement("div");
        box.innerHTML = '<p class="shhead">Near ' + E(best) + '</p>';
        list.className = "shlist";
        var here = cs.filter(function (c) { return c.park === best && !c.closed; })
          .sort(function (a, b) { return a.name.localeCompare(b.name); });
        here.forEach(function (c) { list.appendChild(row(c.name, maker(c), asCoaster(c))); });
        list.appendChild(row(best, "The park itself", asPark(best)));
        box.appendChild(list);
      }
      var byHref = {};
      cs.forEach(function (c) { var h = coasterHref(c); if (!byHref[h] || c.same === c.id) byHref[h] = c; });
      var t = 0;
      q("sh_q").oninput = function () {
        var v = this.value;
        clearTimeout(t);
        t = setTimeout(function () {
          buildSearchIndex().then(function (idx) {
            var hits = searchFor(idx.filter(function (it) { return it.k === "coaster" || it.k === "park"; }), v, 12);
            var out = q("sh_hits"); if (!out) return;
            out.innerHTML = "";
            q("sh_near").hidden = !!v.trim();
            hits.forEach(function (it) {
              if (it.k === "park") return out.appendChild(row(it.t, it.sub, asPark(it.t)));
              var c = byHref[it.h]; if (c) out.appendChild(row(c.name, c.park + (c.closed ? " \u00b7 closed" : ""), asCoaster(c)));
            });
            if (v.trim() && !hits.length) out.innerHTML = '<p class="shhead">Nothing found</p>';
          });
        }, 120);
      };
      if (!best) q("sh_q").focus();
    });
  }
  function uploadPhoto(opts) {
    var w = document.createElement("div");
    w.className = "chdlg"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
    w.innerHTML = '<div class="chdlg-box upbox">'
      + '<b style="display:block;font-size:1.05rem">Upload photos of ' + escAttr(opts.name) + '</b>'
      + '<p class="upnote">Photos must be taken by you, for licensing reasons. By uploading, you give Coaster Hub the right to use them. Every photo is reviewed before it goes live.</p>'
      + '<label class="uppick"><input type="file" id="up_file" accept="image/*" multiple><span id="up_name">Choose photos (up to ' + UP_MAX + ')</span></label>'
      + '<div id="up_grid" class="upgrid" hidden></div>'
      + '<label class="upok"><input type="checkbox" id="up_ok"> I took these photos myself</label>'
      + '<p id="up_msg" class="upmsg"></p>'
      + '<div class="chdlg-acts"><button type="button" class="cpbtn" id="up_no">Cancel</button><button type="button" class="cpbtn upgo" id="up_go" disabled>Upload</button></div></div>';
    document.body.appendChild(w);
    var q = function (id) { return w.querySelector("#" + id); }, shots = [], busy = 0, sending = false;
    var close = function () { w.remove(); };
    w.addEventListener("click", function (e) { if (e.target === w && !sending) close(); });
    q("up_no").onclick = close;
    var ready = function () {
      var n = shots.length;
      q("up_go").disabled = sending || busy > 0 || !n || !q("up_ok").checked;
      q("up_go").textContent = n > 1 ? "Upload " + n : "Upload";
      q("up_name").textContent = n ? n + (n === 1 ? " photo" : " photos") + " chosen. Add more" : "Choose photos (up to " + UP_MAX + ")";
      q("up_grid").hidden = !n;
    };
    var draw = function () {
      var g = q("up_grid"); g.innerHTML = "";
      shots.forEach(function (s, i) {
        var d = document.createElement("div"); d.className = "upthumb" + (s.state ? " " + s.state : "");
        d.innerHTML = '<img alt="">' + (sending ? "" : '<button type="button" aria-label="Remove this photo">&times;</button>')
          + (s.state === "done" ? '<span class="upmark">&#10003;</span>' : s.state === "bad" ? '<span class="upmark">!</span>' : "");
        d.querySelector("img").src = s.url;
        var x = d.querySelector("button");
        if (x) x.onclick = function () { URL.revokeObjectURL(s.url); shots.splice(i, 1); draw(); ready(); };
        g.appendChild(d);
      });
    };
    q("up_ok").onchange = ready;
    var shrink = function (f) {
      busy++; ready();
      var img = new Image(), u = URL.createObjectURL(f), taken = "_taken" in f ? Promise.resolve(f._taken || null) : photoTaken(f);
      var done = function () { busy--; draw(); ready(); };
      img.onload = function () {
        // The three-argument draw: the browser has already turned the photo upright.
        var k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
        var cv = document.createElement("canvas"); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(u);
        cv.toBlob(function (b) {
          if (!b) q("up_msg").textContent = "Could not read " + f.name + ".";
          else if (shots.length < UP_MAX) { var s = { blob: b, dims: [cv.width, cv.height], url: URL.createObjectURL(b), state: "", taken: null }; shots.push(s); return taken.then(function (d) { s.taken = d; done(); }); }
          done();
        }, "image/jpeg", 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(u); q("up_msg").textContent = f.name + " is not a photo this browser can read."; done(); };
      img.src = u;
    };
    q("up_file").onchange = function () {
      var fs = Array.prototype.slice.call(this.files || []); this.value = "";
      q("up_msg").textContent = "";
      var room = UP_MAX - shots.length - busy;
      if (fs.length > room) q("up_msg").textContent = "Up to " + UP_MAX + " photos at a time; " + (fs.length - Math.max(0, room)) + " left out.";
      fs.slice(0, Math.max(0, room)).forEach(shrink);
    };
    // Photos that arrive already chosen (the share sheet, shareWire).
    if (opts.files) opts.files.slice(0, UP_MAX).forEach(shrink);
    q("up_go").onclick = function () {
      var todo = shots.filter(function (s) { return s.state !== "done"; });
      if (!todo.length) return;
      sending = true; ready(); draw();
      q("up_file").disabled = true;
      var sent = 0, i = 0;
      var next = function () {
        if (i >= todo.length) {
          var ok = shots.filter(function (s) { return s.state === "done"; }), n = ok.length;
          var live = n && ok.every(function (s) { return s.live; });
          w.querySelector(".upbox").innerHTML = '<b style="display:block;font-size:1.05rem">Thanks!</b><p class="upnote">'
            + (live ? (n === 1 ? "Your photo is up." : "Your " + n + " photos are up.") + " Reload the page to see " + (n === 1 ? "it." : "them.")
              : (n === 1 ? "Your photo is" : "Your " + n + " photos are") + ' waiting for review. ' + (n === 1 ? "It shows" : "They show") + ' on this page once approved, and we\u2019ll send you a notification in the app.') + '</p>'
            + '<div class="chdlg-acts"><button type="button" class="cpbtn" id="up_done">Done</button></div>';
          q("up_done").onclick = close;
          return;
        }
        var s = todo[i];
        q("up_msg").textContent = todo.length > 1 ? "Uploading " + (i + 1) + " of " + todo.length + "…" : "Uploading…";
        fetch("/api/photo-upload?" + opts.query + "&w=" + s.dims[0] + "&h=" + s.dims[1] + (s.taken ? "&taken=" + s.taken : ""), { method: "POST", credentials: "same-origin", headers: { "content-type": "image/jpeg" }, body: s.blob })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ("error " + r.status)); return j; }); })
          .then(function (j) { s.state = "done"; s.live = !!(j && j.approved); sent++; i++; draw(); next(); })
          .catch(function (e) {
            // Stop at the first refusal (the 200-waiting limit, a dropped connection):
            // what went is kept and marked; the rest can be tried again.
            s.state = "bad"; sending = false; q("up_file").disabled = false; draw(); ready();
            q("up_msg").textContent = (sent ? sent + " uploaded. " : "") + "Could not upload " + (sent ? "the rest" : "it") + ": " + e.message;
          });
      };
      next();
    };
  }
  function photoGallery(list, opts) {
    opts = opts || {};
    var E = searchEsc, g = document.createElement("div");
    g.className = "pgal" + (opts.cls ? " " + opts.cls : "");
    var track = document.createElement("div"); track.className = "pgtrack"; g.appendChild(track);
    // The frame takes the first photo's own shape (Carter, 2026-11-26: "if it is
    // a standard landscape photo just keep it landscape"), within 3:4 to 2:1,
    // so a landscape one is not cropped tall and a square or upright one gets
    // the height it needs. Known from the record, else from the loaded picture.
    // Down to 9:16 since 2026-12-13, so a phone photo taken upright fills its
    // frame instead of sitting in a wide one with grey either side (Keltan, via
    // Carter); style.css keeps a tall frame under 52% of the screen's height by
    // narrowing it, centred, rather than filling the phone with one photo.
    // But an upright first photo leading a mostly landscape set made every
    // other photo small in a tall frame (Carter, 2026-12-13: "it shrinks a lot
    // as soon as you scroll ... maybe we can just default to horizontal"), so a
    // gallery of several takes the upright shape only when most of its photos
    // are upright; otherwise the first landscape photo's, else 3:2.
    var fixed = false;
    function shape(w, h) { if (!fixed && w > 0 && h > 0) g.style.setProperty("--ar", String(Math.max(0.5625, Math.min(2, w / h)))); }
    var dimsOf = function (p) { return +p.width > 0 && +p.height > 0 ? +p.width / +p.height : 0; };
    var upright = list.filter(function (p) { var r = dimsOf(p); return r && r < 0.9; }).length;
    if (list.length > 1 && upright * 2 <= list.length) {
      var wide = list.filter(function (p) { return dimsOf(p) >= 0.9; })[0];
      if (wide) shape(+wide.width, +wide.height); else shape(3, 2);
      fixed = true;
    } else if (list[0]) shape(+list[0].width, +list[0].height);
    var foot = document.createElement("div"); foot.className = "pgfoot"; g.appendChild(foot);
    var live = [];
    // Where the arrows are heading: a click while the last one is still
    // sliding steps on from there instead of being lost (Carter, 2026-11-25).
    var want = null;
    function now() { var n = live.length; var at = want != null ? want : Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); return Math.max(0, Math.min(n - 1, at)); }
    function caption() {
      var n = live.length; if (!n) return;
      var at = now();
      var p = live[at].p;
      foot.innerHTML = (n > 1 ? '<span class="pgn">' + (at + 1) + " / " + n + "</span>" : "") + photoCredit(p, 48, "pgcap");
      g.classList.toggle("atstart", at === 0); g.classList.toggle("atend", at === n - 1);
    }
    list.forEach(function (p, i) {
      var fig = document.createElement("figure"); fig.className = "pgs";
      var img = document.createElement("img"); img.alt = ""; img.decoding = "async"; img.referrerPolicy = "no-referrer";
      if (i > 0) img.loading = "lazy";
      var steps = [photoSize(p.thumb || p.url, opts.w), p.thumb, p.url].filter(Boolean), k = 0;
      img.onload = function () {
        var r = img.naturalWidth / (img.naturalHeight || 1);
        if (i === 0 && !(+p.width > 0 && +p.height > 0)) shape(img.naturalWidth, img.naturalHeight);
        // A photo far from the frame's shape is shown whole rather than cropped.
        var ar = parseFloat(g.style.getPropertyValue("--ar")) || 1.5;
        if (Math.abs(r - ar) / ar > 0.2) img.classList.add("fit");
        img.classList.add("in");
      };
      img.onerror = function () {
        while (++k < steps.length) { if (steps[k] !== img.src) { img.src = steps[k]; return; } }
        fig.remove(); live = live.filter(function (x) { return x.fig !== fig; });
        g.classList.toggle("one", live.length < 2);
        if (!live.length) { if (opts.onEmpty) opts.onEmpty(); g.remove(); } else caption();
      };
      img.src = steps[0];
      fig.appendChild(img); track.appendChild(fig); live.push({ fig: fig, p: p });
    });
    if (list.length > 1) {
      ["prev", "next"].forEach(function (d) {
        var b = document.createElement("button"); b.type = "button"; b.className = "pg" + d;
        b.setAttribute("aria-label", d === "prev" ? "Previous photo" : "Next photo");
        b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (d === "prev" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6") + '"/></svg>';
        b.onclick = function (e) {
          e.stopPropagation(); e.preventDefault();
          want = Math.max(0, Math.min(live.length - 1, now() + (d === "prev" ? -1 : 1)));
          track.scrollTo({ left: want * track.clientWidth, behavior: "smooth" }); caption();
        };
        g.appendChild(b);
      });
    } else g.classList.add("one");
    var t = null;
    track.addEventListener("scroll", function () { clearTimeout(t); t = setTimeout(function () { want = null; caption(); }, 140); }, { passive: true });
    // A click on the photo (not the arrows at its edges) opens them all, big.
    track.addEventListener("click", function (e) {
      if (!live.length) return;
      e.preventDefault();
      photoBox(live.map(function (x) { return x.p; }), now());
    });
    // A swipe inside an opened row must not close it.
    g.addEventListener("click", function (e) { if (!e.target.closest("a")) e.stopPropagation(); });
    setTimeout(caption, 0);
    return g;
  }
  // Every photo, big, over the page: arrows, the count and credit, a strip of
  // thumbnails to jump with, ← → and Esc on a keyboard, swipe on a phone.
  // Opened by clicking a carousel's photo (Carter, 2026-11-25). Built at the
  // end of <body>, fixed, so no list or hero can clip it.
  function photoBox(list, start) {
    var E = searchEsc, old = document.querySelector(".pbox"); if (old) old.remove();
    var box = document.createElement("div"); box.className = "pbox"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Photos");
    var arrow = function (d) { return '<button type="button" class="pb' + d + '" aria-label="' + (d === "prev" ? "Previous" : "Next") + ' photo"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (d === "prev" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6") + '"/></svg></button>'; };
    box.innerHTML = '<div class="pbtop"><span class="pbn"></span><button type="button" class="pbx" aria-label="Close">\u00d7</button></div>'
      + '<div class="pbstage"><div class="pbtrack">' + list.map(function (p) {
          return '<figure class="pbs"><img alt="" decoding="async" referrerpolicy="no-referrer" loading="lazy" src="' + E(photoSize(p.thumb || p.url, 1280)) + '" data-alt="' + E(p.thumb || p.url) + '"></figure>'; }).join("")
      + '</div>' + (list.length > 1 ? arrow("prev") + arrow("next") : "") + '</div>'
      + '<div class="pbcap"></div>'
      + (list.length > 1 ? '<div class="pbthumbs">' + list.map(function (p, i) {
          return '<button type="button" data-i="' + i + '"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + E(photoSize(p.thumb || p.url, 120)) + '"></button>'; }).join("") + '</div>' : "");
    document.body.appendChild(box);
    var root = document.documentElement, track = box.querySelector(".pbtrack"), at = start || 0, want = null;
    root.classList.add("pboxopen");
    box.querySelectorAll(".pbs img").forEach(function (img) {
      img.onerror = function () { var a = img.getAttribute("data-alt"); if (a && img.src !== a) { img.src = a; img.removeAttribute("data-alt"); } };
    });
    function show(i, smooth) {
      at = Math.max(0, Math.min(list.length - 1, i));
      var p = list[at];
      box.querySelector(".pbn").textContent = list.length > 1 ? (at + 1) + " / " + list.length : "";
      box.querySelector(".pbcap").innerHTML = photoCredit(p, 90);
      box.classList.toggle("atstart", at === 0); box.classList.toggle("atend", at === list.length - 1);
      box.querySelectorAll(".pbthumbs button").forEach(function (b, j) { b.classList.toggle("on", j === at); if (j === at && b.scrollIntoView) b.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" }); });
      if (smooth !== null) { want = at; track.scrollTo({ left: at * track.clientWidth, behavior: smooth ? "smooth" : "instant" }); }
    }
    var tt = null;
    track.addEventListener("scroll", function () { clearTimeout(tt); tt = setTimeout(function () { want = null; var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); if (i !== at) show(i, null); }, 140); }, { passive: true });
    function close() { box.remove(); root.classList.remove("pboxopen"); document.removeEventListener("keydown", key); }
    function key(e) {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") show((want != null ? want : at) + 1, true);
      else if (e.key === "ArrowLeft") show((want != null ? want : at) - 1, true);
    }
    document.addEventListener("keydown", key);
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b && b.classList.contains("pbx")) return close();
      if (b && b.classList.contains("pbprev")) return show((want != null ? want : at) - 1, true);
      if (b && b.classList.contains("pbnext")) return show((want != null ? want : at) + 1, true);
      if (b && b.hasAttribute("data-i")) return show(+b.getAttribute("data-i"), true);
      // The dark around the photo closes it, as anywhere else would expect.
      if (!e.target.closest("img, a, .pbthumbs")) close();
    });
    requestAnimationFrame(function () { show(at, false); });
    box.querySelector(".pbx").focus();
  }
  // A row opened in half a page (/stats, two lists side by side): a wide screen,
  // but no room for facts beside a photo. It reads as a phone does, straight
  // down (style.css .slim; Carter, 2026-12-25: "formatting is weird in small column").
  function cxSlim(el) {
    var slim = !!(window.matchMedia && matchMedia("(min-width:700px)").matches && el.clientWidth && el.clientWidth < 600);
    el.classList.toggle("slim", slim);
    return slim;
  }
  function photoInto(el, id, opts) {
    if (!el || !id) return;
    opts = opts || {};
    el.setAttribute("data-photo-for", id);   // a newer call for this element wins
    photoList(id).then(function (list) {
      if (!list.length || !el.isConnected || el.getAttribute("data-photo-for") !== String(id)) return;
      if (opts.cls === "cxphoto") {
        // An opened coaster: every photo, to swipe through.
        var gal = photoGallery(list, { w: opts.w, cls: "cxgal", onEmpty: function () { el.classList.remove("morer"); if (!el.querySelector(":scope > .cxside > .cxpov")) el.classList.remove("hasphoto"); } });
        if (opts.first) el.insertBefore(gal, el.firstChild); else el.appendChild(gal);
        if (cxSlim(el)) return;
        el.classList.add("hasphoto");
        cxSide(el);
        // Balance the two sides: the facts longer than the photo box send the
        // rest (who ranked it, riders) up under the photo.
        var ff = el.querySelector(":scope > .facts");
        el.classList.toggle("morer", !!(ff && gal.offsetHeight && ff.offsetHeight > gal.offsetHeight + 24));
        return;
      }
      // The box goes in at once, at its final size, and the picture fades in
      // when it arrives: the card never changes shape under the reader.
      var img = document.createElement("img"), at = 0;
      img.className = (opts.cls || "cphoto-sm") + " ph"; img.alt = ""; img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      var size = function (u) { return photoSize(u, opts.w); };
      // The ranking pair's photos take the photo's own shape (Carter, 2026-12-13;
      // style.css img.hhphoto.ph): from the record at once, else when it loads.
      var hh = opts.cls === "hhphoto";
      var arOf = function (w, h) { return Math.max(0.5625, Math.min(2, w / h)); };
      if (hh && +list[0].width > 0 && +list[0].height > 0) img.style.setProperty("--ar", String(arOf(+list[0].width, +list[0].height)));
      // Near the box's shape it fills it; square, tall or panoramic is shown whole.
      img.onload = function () {
        var r = img.naturalWidth / (img.naturalHeight || 1);
        if (hh) {
          if (!img.style.getPropertyValue("--ar")) img.style.setProperty("--ar", String(arOf(img.naturalWidth, img.naturalHeight)));
          var box = img.clientWidth / (img.clientHeight || 1);
          img.classList.toggle("fit", Math.abs(r - box) / box > 0.2);
        } else if (r < 1.24 || r > 2.1) img.classList.add("fit");
        img.classList.add("in");
      };
      img.onerror = function () {
        // That size refused (a picture smaller than it): the original, then the next one.
        var p = list[at];
        // Fall back to the size Commons itself handed out, then the original.
        var steps = p ? [p.thumb, p.url].filter(Boolean) : [];
        img._step = (img._step || 0);
        while (img._step < steps.length) { var u = steps[img._step++]; if (u !== img.src) { img.src = u; return; } }
        img._step = 0; at++; if (list[at]) { img.src = size(list[at].thumb || list[at].url); return; }
        img.remove(); el.classList.remove("hasphoto");
      };
      img.src = size(list[0].thumb || list[0].url);
      if (opts.first) el.insertBefore(img, el.firstChild); else el.appendChild(img);
      if (opts.cls === "cxphoto") {
        el.classList.add("hasphoto");
        // Balance the two sides: the facts longer than the photo box send the
        // rest (who ranked it, riders) up under the photo.
        var f = el.querySelector(":scope > .facts");
        el.classList.toggle("morer", !!(f && img.offsetHeight && f.offsetHeight > img.offsetHeight + 24));
      }
    });
  }

  // Opening a row closes the open one, and when that sat above it everything
  // under it slid up: the row you tapped left the screen (Carter, 2026-12-30).
  // el() is asked again after the change, for a list that redraws itself.
  function stayPut(el, change) {
    var a = el(), was = a && a.getBoundingClientRect().top;
    change();
    var b = el(); if (!a || !b) return;
    var dy = b.getBoundingClientRect().top - was;
    if (Math.abs(dy) >= 1) window.scrollBy({ top: dy, left: 0, behavior: "instant" });
  }

  function openableCoasters(root, opts) {
    opts = opts || {};
    if (!root || root._openable) return;
    root._openable = true;
    root.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
      var a = e.target.closest("a");
      // Inside the open panel: links go; anywhere else closes it.
      var cx = e.target.closest(".cx");
      if (cx) {
        if (a) return;
        // "+8 others" under Ridden, not ranked: show them, keep the row open.
        var mb = e.target.closest(".cxwho button.more");
        if (mb) { mb.previousElementSibling.hidden = false; mb.remove(); return; }
        if (notRankedTap(e)) return;
        var prev = cx.previousElementSibling;
        cx.parentNode.removeChild(cx);
        if (prev) prev.classList.remove("open");
        return;
      }
      var row = e.target.closest("[data-cid]");
      if (!row || !root.contains(row)) return;
      var nx = row.nextElementSibling, isOpen = !!(nx && nx.classList.contains("cx"));
      // The same rule as the ranking and park cards (Carter, 2026-09-25): a
      // closed row opens on ANY tap, its links included; an open row's links
      // (name, park, maker — for an a.crow row, its name) go where they point,
      // and a tap anywhere else closes it.
      if (isOpen) {
        if (a && a !== row) return;
        if (a === row && e.target.closest(".cn")) return;
        // Park, place or model in the grey line: go there.
        var go = e.target.closest("[data-href]");
        if (go && row.contains(go)) { e.preventDefault(); location.href = go.getAttribute("data-href"); return; }
      }
      e.preventDefault();
      if (isOpen) { nx.parentNode.removeChild(nx); row.classList.remove("open"); return; }
      // One open at a time (Carter, 2026-09-27: "when you open one the other open
      // one automatically closes").
      stayPut(function () { return row; }, function () {
        Array.prototype.forEach.call(root.querySelectorAll(".cx"), function (o) {
          var pr = o.previousElementSibling; if (pr) pr.classList.remove("open");
          o.parentNode.removeChild(o);
        });
      });
      row.classList.add("open");
      var id = Number(row.getAttribute("data-cid"));
      // Every list is rows now, no tables (2026-09-28), so the panel is a plain div.
      var box = document.createElement("div"), inner = box;
      box.className = "cx";
      inner.innerHTML = '<p class="facts none">Loading&hellip;</p>';
      row.parentNode.insertBefore(box, row.nextSibling);
      cxSlim(box);
      Promise.all([fetchCoasters(), you()]).then(function (r) {
        var c = null, cs = (r[0] && r[0].coasters) || [], y = r[1], extra = [];
        for (var i = 0; i < cs.length; i++) if (cs[i].id === id) { c = cs[i]; break; }
        if (!c) { inner.innerHTML = '<p class="facts none">Not found</p>'; return; }
        // The same lines everywhere a coaster opens (Carter, 2026-09-27: "make
        // this on every page you see coasters ... for consistency"): your
        // ranking rather than your ride count, first ridden, and the grey
        // maker/model counts from your ranking. The profile passes its own
        // (the list on screen is the profile owner's) and no "Your ranking".
        var yl = youLines(c, cs, y, opts.noRank, opts.among ? opts.among(c) : null);
        extra = yl.extra; var among = yl.among;
        inner.innerHTML = coasterFacts(c, extra,
          '<a class="go" href="' + searchEsc(coasterHref(c)) + '">Coaster page &rarr;</a>', among)
          // opts.more(c): what a page adds under the facts (the park page's
          // former names and riders), the same panel otherwise.
          + (opts.more ? '<div class="cxmore" data-more="' + id + '">' + opts.more(c) + '</div>' : '');
        // Your own credit list: take it off from here (Carter, 2026-12-02).
        if (opts.remove && opts.remove() && y && y.rides[id]) {
          var go = inner.querySelector("a.go");
          if (go) {
            go.insertAdjacentHTML("afterend", '<button type="button" class="cxrm cxun">Change ride count</button><button type="button" class="cxrm rmv">Remove from my credits</button>');
            inner.querySelector(".cxun").onclick = function (e) {
              e.preventDefault(); e.stopPropagation();
              editUndated(c, y.slug).then(function (ok) { if (ok) location.reload(); });
            };
            inner.querySelector(".rmv").onclick = function (e) {
              e.preventDefault(); e.stopPropagation();
              confirmRemove(c, y.slug, y.rides[id].n).then(function (ok) { if (ok) location.reload(); });
            };
          }
        }
        // Its Global place on every page (Carter, 2026-12-13: "Some pages have
        // the global ranking and some don't please add this everywhere"), set
        // apart under the facts as the profile has it. A page that draws its
        // own (.tglob in opts.more) keeps that one.
        // Who ranked it where and who rode it without ranking it, as the park
        // page had them, on every page (Carter, 2026-12-21: "make it the same
        // everywhere"). A page with its own (opts.more) keeps that.
        if (!opts.more) cxWho(inner, c, cs, y);
        if (!inner.querySelector(".tglob")) {
          var gk = rideKey(c), gl = document.createElement("div");
          gl.className = "tmine cxglob"; gl.innerHTML = '<span class="tglob"></span>';
          var mo = inner.querySelector(".cxmore");
          if (mo) inner.insertBefore(gl, mo); else inner.appendChild(gl);
          globalTally().then(function (t) {
            var g = t[gk], el = gl.querySelector(".tglob");
            if (g && g.pos) el.innerHTML = 'Global <b>#' + g.pos + (g.to ? "–" + g.to : "") + "</b>"; else gl.remove();
          }).catch(function () { gl.remove(); });
        }
        photoInto(inner, id, { cls: "cxphoto", w: cxW(), first: true });
        povInto(inner, id);   // every page (Carter, 2026-12-02: "povs on every page")
      });
    });
  }
  // The ride's POV in an opened coaster, on every page (Carter, 2026-12-02,
  // first the trip planner, then "povs on every page"): the video's thumbnail under the facts
  // (Carter, 2026-12-02), the player loaded in place only when tapped. Nothing when there is none.
  // "Ridden, not ranked · 11 riders": the riders open on a tap (Carter, 2026-12-23).
  // The .who that follows starts hidden.
  function notRankedLine(n) {
    return '<p class="lbl">Ridden, not ranked &middot; <button type="button" class="nrk" aria-expanded="false">' + n + " rider" + (n === 1 ? "" : "s") + "</button></p>";
  }
  function notRankedTap(e) {
    var b = e.target.closest && e.target.closest("button.nrk"); if (!b) return false;
    var w = b.parentNode.nextElementSibling; w.hidden = !w.hidden; b.setAttribute("aria-expanded", String(!w.hidden));
    return true;
  }
  // Rankings and Ridden, not ranked under an opened coaster (cxWho): by ride,
  // so a relocated coaster ranked at its old park counts too. Every list is
  // read once a page (fetchAllRankings caches it); riders per ride on demand.
  var whoPlaces = null;
  function cxWho(box, c, cs, y) {
    var d = document.createElement("div"); d.className = "cxmore cxwho";
    d.innerHTML = '<p class="lbl">Riders</p><p class="nobody">Loading&hellip;</p>';
    box.appendChild(d);
    var E = searchEsc, me = y && y.slug, k = rideKey(c);
    var rows = cs.filter(function (o) { return rideKey(o) === k; }).map(function (o) { return o.id; });
    if (rows.indexOf(c.id) < 0) rows.push(c.id);
    if (!whoPlaces) whoPlaces = Promise.all([fetchAllRankings(), loadFriends().catch(function () {})]).then(function (r) {
      var byId = {}, out = {}; cs.forEach(function (o) { byId[o.id] = o; });
      (r[0] || []).forEach(function (l) {
        var seen = {}, n = 0;
        (l.order || []).forEach(function (id) {
          var o = byId[id]; if (!o) return;
          var rk = rideKey(o); if (seen[rk]) return; seen[rk] = 1; n++;
          (out[rk] = out[rk] || []).push({ slug: l.slug, name: l.user || l.slug, pos: n });
        });
      });
      return out;
    }).catch(function () { return {}; });
    var riders = fetch("/api/coaster-riders?ids=" + rows.slice(0, 50).join(","))
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    Promise.all([whoPlaces, riders]).then(function (r) {
      if (!d.isConnected) return;
      var ranks = r[0][k] || [], on = {}, who = {}, list = [];
      ranks.forEach(function (x) { on[x.slug] = 1; });
      Object.keys((r[1] && r[1].riders) || {}).forEach(function (id) {
        (r[1].riders[id] || []).forEach(function (w) {
          if (!who[w.slug]) { who[w.slug] = { slug: w.slug, name: w.name || w.slug, n: 0 }; list.push(who[w.slug]); }
          who[w.slug].n += w.n || 1;
        });
      });
      var rest = list.filter(function (w) { return !on[w.slug]; });
      // You, then the riders you follow, then the rest by rides.
      var rank = function (w) { return w.slug === me ? 0 : FRIEND_SET[w.slug] ? 1 : 2; };
      rest.sort(function (a, b) { return rank(a) - rank(b) || b.n - a.n || String(a.name).localeCompare(String(b.name)); });
      var chip = function (w) { return '<a class="' + (w.slug === me ? "me" : "") + '" href="' + E(userPageHref(w.slug, "count")) + '">'
        + riderFace(w.slug, w.name) + (w.slug === me ? "You" : E(w.name)) + (w.n > 1 ? "<i>" + w.n + " rides</i>" : "") + "</a>"; };
      var known = rest.filter(function (w) { return rank(w) < 2; }), more = rest.slice(known.length);
      var gone = c.closed && String(c.closed) <= new Date().toISOString().slice(0, 10);
      d.innerHTML = (ranks.length ? '<p class="lbl">Rankings</p>' + whoByPlace(ranks, me) : "")
        + (ranks.length && rest.length ? notRankedLine(rest.length) + '<div class="who" hidden>' + rest.map(chip).join("") + "</div>"
          : '<p class="lbl">' + (ranks.length ? "Ridden, not ranked" : "Riders") + "</p>"
        + (rest.length ? '<div class="who">' + known.map(chip).join("")
            + (more.length ? '<span class="rest" hidden>' + more.map(chip).join("") + '</span><button type="button" class="more">'
              + (known.length ? "+" + more.length + " other" : more.length + " rider") + (more.length === 1 ? "" : "s") + "</button>" : "") + "</div>"
          : '<p class="nobody">' + (list.length ? "Everyone who rode it has ranked it" : "Nobody on the site has ridden it" + (gone ? "" : " yet")) + "</p>"));
    });
  }
  // Wide screens: the photo and its POV stacked together down the right, so the
  // video sits right under the photo rather than below the whole facts column
  // (Carter, 2026-12-21: "shouldn't the video be higher closer to the photo").
  // Whichever of the two arrives second joins the other there. A video with no
  // photo goes on the right too (Carter, 2026-12-22: "still getting a lot of one
  // column instances when i open rides"): under the facts it left the right blank.
  function cxSide(box) {
    if (!window.matchMedia || !matchMedia("(min-width:700px)").matches || cxSlim(box)) return;
    var gal = box.querySelector(":scope > .cxgal"), pov = box.querySelector(":scope > .cxpov");
    var side = box.querySelector(":scope > .cxside");
    if (!side) {
      if (!pov) return;
      side = document.createElement("div"); side.className = "cxside"; box.insertBefore(side, box.firstChild);
    }
    if (gal) side.insertBefore(gal, side.firstChild);
    if (pov) side.appendChild(pov);
    box.classList.add("hasphoto");
  }
  function povInto(box, id) {
    fetch("/api/coaster-pov?v=3&id=" + encodeURIComponent(id)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var p = j && j.pov; if (!p || !/^[A-Za-z0-9_-]{11}$/.test(p.video || "") || !box.isConnected) return;
      var d = document.createElement("div"); d.className = "cxpov";
      var cap = '<small>' + (p.title ? searchEsc(p.title) + ' &middot; ' : '') + 'by ' + searchEsc(p.channel || "") + '</small>';
      d.innerHTML = '<button type="button" class="cxpovf cxpovt" aria-label="Play the POV video"><img src="https://i.ytimg.com/vi/' + p.video + '/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="pl" aria-hidden="true"></span></button>' + cap;
      box.appendChild(d);
      cxSide(box);
      d.querySelector(".cxpovt").onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        d.innerHTML = '<div class="cxpovf"><iframe src="https://www.youtube-nocookie.com/embed/' + p.video + '?autoplay=1&rel=0" title="POV" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>' + cap;
      };
    }).catch(function () {});
  }

  // Your lines on an opened coaster: "Your ranking #6 of 610", "First ridden",
  // and the grey "2 of 49" maker/model counts from your ranking. Shared by the
  // openable rows and the Global rows, so a coaster opens the same everywhere
  // (Carter, 2026-11-26: "i feel like these should be the same").
  // rides: the Global rows, whose "Ranked by" already shows your place, say
  // how many times you have ridden it instead (Carter, 2026-11-26).
  function youLines(c, cs, y, noRank, among, rides) {
    var extra = [], id = c.id, m = y && y.rides[id];
    if (y && y.rank[id] && (!noRank || rides)) {
      if (!rides) extra.push(["#" + y.rank[id] + " of " + y.ranked, "Your ranking"]);
      if (!among) {
        var byId = {}; cs.forEach(function (o) { byId[o.id] = o; });
        var order = Object.keys(y.rank).map(Number).sort(function (a, b) { return y.rank[a] - y.rank[b]; });
        among = amongIn(order, byId, c);
      }
    }
    if (m && m.first) extra.push([mdy(m.first), "First ridden"]);
    if (rides && m && m.n) extra.push([m.n.toLocaleString(), "Your rides"]);
    return { extra: extra, among: among };
  }

  // Status and years, the right-hand end of a coaster row: the status carries
  // the colour (teal running, orange gone, red closing soon), the years stay
  // body-coloured. The park page's, shared (2026-09-28).
  // val, when given, takes the years' place (a height or a speed on /coasters).
  // A closed row whose ride lives on elsewhere (same_ride home is another
  // row) says Relocated, not Defunct (Carter, 2026-11-24). Same colour.
  // "1984–1990", and "2018–2018" for a ride that opened and closed in one year:
  // a bare "2018" read as still open (Carter, 2026-12-24, reversing 2026-12-23).
  function yearSpan(a, b) { return a + "–" + b; }
  function lifeTag(c, val) {
    var E = searchEsc;
    var op = c.opened ? String(c.opened).slice(0, 4) : (c.yr ? String(c.yr) : "");
    var cl = c.closed ? String(c.closed).slice(0, 4) : "";
    if (!op && c.building) op = "Unknown";   // announced, no year yet (Carter, 2026-12-11)
    if (!op && !cl && val == null)
      return fairRide(c) && !c.building ? '<span class="life"><span class="stat on">Operating</span></span>' : "";
    var years = val != null ? E(val) : cl ? (op ? E(yearSpan(op, cl)) : "closed " + E(cl)) : E(op);
    return '<span class="life">' + (c.building ? UNDER_CONSTRUCTION : c.closing ? CLOSING_SOON : '<span class="stat' + (cl ? ' off' : ' on') + '">' + (cl ? (c.same && c.same !== c.id ? "Relocated" : "Defunct") : "Operating") + '</span>')
      + '<span class="yrs">' + years + '</span></span>';
  }
  // "2 operating · 1 defunct" on the right of a group or link row (Carter,
  // 2026-09-28: the counts moved out of the grey line; no chevrons).
  // Suggested riders to follow, on /explore and at the top of /users (moved
  // here 2026-10-04 so the two are one thing). Riders you don't follow yet,
  // the ones the people you follow already follow first ("2 mutual friends"),
  // then whoever has ranked and logged the most. Each row has a Follow button
  // that works in place. Signed in only — following needs an account — and
  // only claimed riders with something logged or ranked.
  function suggestFriends(listEl, wrapEl, limit) {
    var E = searchEsc, nf = function (n) { return Number(n || 0).toLocaleString(); };
    var followsOf = follows;
    return Promise.all([me().catch(function () { return null; }), fetchUsers(), fetchSummary()]).then(function (r) {
      var who = r[0]; if (!who || !who.slug) return;
      var by = {}; (r[2] || []).forEach(function (x) { by[x.slug] = x; });
      return followsOf(who.slug).then(function (mine) {
        if (!mine) return;
        var fol = {}; (mine.following || []).forEach(function (f) { fol[f.slug] = f.name || f.slug; });
        var keys = Object.keys(fol);
        // Following nobody yet: no mutual friends to go on, so the riders who
        // share the most credits with you lead (Carter, 2026-12-02).
        var sharedP = keys.length ? Promise.resolve(null) : fetchAllRides().catch(function () { return null; });
        return Promise.all([Promise.all(keys.map(followsOf)), sharedP]).then(function (pr) {
          var theirs = pr[0], all = pr[1], shared = {};
          if (all) {
            var mineSet = {}, rs = all.filter(function (x) { return x.slug === who.slug; })[0];
            ((rs && rs.rides) || []).forEach(function (x) { mineSet[x.c] = 1; });
            all.forEach(function (x) { if (x.slug === who.slug) return; var seen = {}, n = 0;
              (x.rides || []).forEach(function (y) { if (mineSet[y.c] && !seen[y.c]) { seen[y.c] = 1; n++; } }); shared[x.slug] = n; });
          }
          var via = {};
          theirs.forEach(function (t, i) { if (!t) return;
            (t.following || []).forEach(function (f) { (via[f.slug] = via[f.slug] || []).push(fol[keys[i]]); }); });
          var x = function (u) { return by[u.slug] || {}; };
          var cands = (api.USERS || []).filter(function (u) { var k = x(u);
            return u.claimed && u.slug !== who.slug && !fol[u.slug] && (who.blocked || []).indexOf(u.slug) < 0
              && ((k.credits || 0) > 0 || (k.ranked || 0) > 0); });
          var m = function (u) { return (via[u.slug] || []).length; };
          // People your friends follow first; then whoever joined most
          // recently (Carter, 2026-10-05: "if you don't have any show
          // 'Joined recently' with most recent users").
          if (all) {
            var sh = function (u) { return shared[u.slug] || 0; };
            var withShared = cands.filter(function (u) { return sh(u) > 0; })
              .sort(function (a, b) { return sh(b) - sh(a) || (x(b).ranked || 0) - (x(a).ranked || 0) || a.name.localeCompare(b.name); });
            if (withShared.length) cands = withShared, via = {};
          }
          var mutual = cands.filter(function (u) { return m(u) > 0; })
            .sort(function (a, b) { return m(b) - m(a) || (x(b).ranked || 0) - (x(a).ranked || 0) || a.name.localeCompare(b.name); });
          // Mixed (Carter, 2026-10-31): mutual friends take at most three of
          // the five; with fewer of either, the other fills the gap. Since
          // 2026-12-05, five or more mutuals take all five (below).
          // All mutuals once there are enough to fill the list (Carter,
          // 2026-12-05: "make all 5 based on mutual friends if you have 5+").
          var lim = limit || 5, NEWS = mutual.length >= lim ? 0 : Math.min(2, lim - 1), took = {};
          var recent = cands.filter(function (u) { return m(u) === 0; });
          if (!all || !Object.keys(shared).some(function (k) { return shared[k] > 0; }))
            recent.sort(function (a, b) { return String(b.created || "").localeCompare(String(a.created || "")) || a.name.localeCompare(b.name); });
          var picked = mutual.slice(0, Math.max(lim - Math.min(NEWS, recent.length), 0));
          picked = picked.concat(recent.slice(0, lim - picked.length));
          picked.forEach(function (u) { took[u.slug] = 1; });
          if (picked.length < lim) picked = picked.concat(mutual.filter(function (u) { return !took[u.slug]; }).slice(0, lim - picked.length));
          if (!picked.length) return;
          listEl.innerHTML = picked.map(function (u) {
            var names = via[u.slug] || [], k = x(u);
            var stats = nf(k.credits) + " credits" + (k.ranked ? " &middot; " + nf(k.ranked) + " ranked" : "");
            // The second line says why they are here: mutual friends, or new.
            var why = names.length
              // Just the count (Carter, 2026-10-05: "Don't need to say who the mutuals are").
              ? "<b>" + names.length + " mutual friend" + (names.length > 1 ? "s" : "") + "</b>"
              // Always five, always "Suggested for you"; the line says why
              // (Carter, 2026-10-05: "X mutual friends or 'Joined recently' no
              // specific date").
              : (all && shared[u.slug] ? "<b>" + nf(shared[u.slug]) + " credit" + (shared[u.slug] > 1 ? "s" : "") + " in common</b>" : "Joined recently");
            var pic = u.avatar ? '<span class="av" style="background-image:url(/avatars/' + encodeURIComponent(u.avatar) + ')"></span>'
                               : '<span class="av" style="' + tint(u.slug) + '">' + E((u.name || "?").charAt(0).toUpperCase()) + "</span>";
            return '<div class="sugrow"><a class="riderrow" href="' + userPageHref(u.slug, "profile") + '">' + pic
              + '<span class="who"><b class="nm">' + E(u.name) + '</b><span class="un">@' + E(u.slug) + '</span>'
              + '<span class="sub">' + stats + '</span>' + (why ? '<span class="sub why">' + why + "</span>" : "") + "</span></a>"
              + '<button type="button" class="sugf" data-slug="' + E(u.slug) + '">Follow</button></div>';
          }).join("");
          if (wrapEl) wrapEl.hidden = false;
          Array.prototype.forEach.call(listEl.querySelectorAll(".sugf"), function (b) {
            b.onclick = function () {
              var on = b.classList.contains("on"); b.disabled = true;
              fetch("/api/follow/" + encodeURIComponent(b.getAttribute("data-slug")), { method: on ? "DELETE" : "POST", credentials: "same-origin" })
                .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
                .then(function (j) { noteWrite(); b.classList.toggle("on", !!j.you); b.textContent = j.you ? "Following" : "Follow"; })
                // Say so rather than look as if it worked.
                .catch(function (e) { console.error(e); b.textContent = "Try again"; })
                .then(function () { b.disabled = false; });
            };
          });
        });
      });
    }).catch(function () { /* no suggestions rather than a broken section */ });
  }

  // A rider's row on home and /users (moved here 2026-09-29 so the two lists are
  // one thing): picture or initial, name over @username over credits (rides only
  // once they have claimed their page), their ranked count on the right.
  function riderRow(u, credits, rides, ranked) {
    var E = searchEsc, nf = function (n) { return n == null ? "\u2014" : Number(n).toLocaleString(); };
    var pic = u.avatar
      ? '<span class="av" style="background-image:url(/avatars/' + encodeURIComponent(u.avatar) + ')"></span>'
      : '<span class="av" style="' + tint(u.slug) + '">' + E((u.name || "?").charAt(0).toUpperCase()) + '</span>';
    var showRides = u.claimed && rides != null;
    // Every row reads the same way, "0 ranked" included, with credits and
    // rides underneath (Carter, 2026-10-31; it used to put credits in the big
    // number when nothing was ranked, so one row read differently).
    var big = [ranked || 0, "ranked"];
    // A dot between every stat, and a stat never breaks in two (Carter,
    // 2026-12-25). The dot leads each .st; the first on a line is clipped.
    var line = '<span class="sts"><span class="st">' + nf(credits) + ' credits</span>' + (showRides ? '<span class="st">' + nf(rides) + ' rides</span>' : '') + '</span>';
    return '<a class="riderrow" href="' + userPageHref(u.slug, "profile") + '">' + pic
      + '<span class="who"><b class="nm">' + E(u.name) + '</b>'
      + '<span class="un">@' + E(u.slug) + '</span>' + '<span class="sub">' + line + '</span>' + '</span>'
      + '<span class="nums"><b>' + nf(big[0]) + '</b><span>' + big[1] + '</span></span></a>';
  }
  // A rider with no picture gets a colour of their own behind their initial
  // (Carter, 2026-12-22: "misc colors like google"), picked from their address so
  // it is the same everywhere. White passes AA on every one of them.
  var TINTS = ["#1565c0", "#00796b", "#c2410c", "#7b1fa2", "#b3261e", "#2e7d32", "#ad1457", "#4f46b8", "#8d5524", "#0e7490", "#546e7a", "#7a6200"];
  function tint(slug) {
    var h = 0, t = String(slug || "?");
    for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0;
    return "background-color:" + TINTS[((h ^ (h >>> 9)) >>> 0) % TINTS.length] + ";color:#fff";
  }
  // A rider's picture as a small circle, or their initial (chips on coaster,
  // park and ranking rows; 2026-10-01). Needs fetchUsers() to have landed for
  // the picture; the initial works either way.
  function riderFace(slug, name) {
    var u = null;
    for (var i = 0; i < USERS.length; i++) if (USERS[i].slug === slug) { u = USERS[i]; break; }
    return u && u.avatar
      ? '<span class="rface" style="background-image:url(/avatars/' + encodeURIComponent(u.avatar) + ')"></span>'
      : '<span class="rface" style="' + tint(slug) + '">' + searchEsc(String(name || slug || "?").charAt(0).toUpperCase()) + '</span>';
  }
  // Operating first, then A–Z. It used to put the ones you still need first
  // (2026-10-01); Carter took that back the next day ("dont show not ridden at
  // the top"), so `mine` is accepted and ignored.
  // Where a row sorts in a list: operating 0, status unknown 1, closed 2.
  // Unknown is a ride with no opening year, no closing and not under
  // construction: the source never said it was running, so it sits between
  // operating and defunct, greyed like defunct, with no tag (Carter, 2026-12-11).
  // A travelling fair's ride with no dates is taken as operating (Carter,
  // 2026-12-11: "assume fair rides are operating unless otherwise specified").
  function fairRide(c) { var g = PARKS_SEEN[c.park]; return !!g && traveling(g); }
  function noStatus(c) { return !c.closed && !c.building && !c.opened && !c.yr && !fairRide(c); }
  function lifeRank(c) { return c.closed ? 2 : noStatus(c) ? 1 : c.optional ? 0.5 : 0; }   // an optional credit goes under the rest
  function needFirst(mine) {
    return function (a, b) {
      // Same name (every Batman: The Ride): by park, A-Z (Carter, 2026-12-02).
      return (lifeRank(a) - lifeRank(b)) || String(a.name).localeCompare(String(b.name)) || String(a.park || "").localeCompare(String(b.park || ""));
    };
  }
  // A long list shows its first n and opens to the rest in place ("Show all N"
  // / "Show fewer"). Leaves short lists alone.
  // Feet or metres (Carter, 2026-12-01: "Should we make a toggle for ft/m?").
  // Stored per device in ch_units; with no choice made, riders outside the US
  // get metres and km/h. The data stays in feet and mph; only what is shown
  // changes, through these helpers. Switching reloads the page.
  function units() {
    try { var u = localStorage.getItem("ch_units"); if (u === "m" || u === "ft") return u; } catch (e) {}
    try {
      var tz = (Intl.DateTimeFormat().resolvedOptions().timeZone) || "";
      if (tz && !/^(America\/|Pacific\/Honolulu|US\/)/.test(tz)) return "m";
      var loc = (navigator.languages && navigator.languages[0]) || navigator.language || "", region = (loc.split("-")[1] || "").toUpperCase();
      return !region || region === "US" ? "ft" : "m";
    } catch (e) { return "ft"; }
  }
  function setUnits(u) { try { localStorage.setItem("ch_units", u === "m" ? "m" : "ft"); } catch (e) {} location.reload(); }
  function metric() { return units() === "m"; }
  function lenUnit() { return metric() ? "m" : "ft"; }
  function spdUnit() { return metric() ? "km/h" : "mph"; }
  // Rounded numbers in the chosen units: a height or length (from feet), a speed (from mph).
  function lenVal(ft) { return ft == null || ft === "" ? null : Math.round(metric() ? +ft * 0.3048 : +ft); }
  function spdVal(mph) { return mph == null || mph === "" ? null : Math.round(metric() ? +mph * 1.609344 : +mph); }
  function fmtLen(ft) { var v = lenVal(ft); return v == null ? "" : v.toLocaleString() + " " + lenUnit(); }
  function fmtSpd(mph) { var v = spdVal(mph); return v == null ? "" : v.toLocaleString() + " " + spdUnit(); }
  // A distance on the map or on the track, from miles: "4.2 mi", "1,204 km"
  // (Carter, 2026-12-25: "Does the trip planner also convert to km").
  function fmtDist(mi) {
    if (mi == null || mi === "" || isNaN(mi)) return "";
    var v = metric() ? +mi * 1.609344 : +mi;
    return (v > 0 && v < 9.95 ? String(Math.round(v * 10) / 10) : Math.round(v).toLocaleString()) + (metric() ? " km" : " mi");
  }
  // The switch itself, as a little "ft · m" pair: the footer and the Account menu.
  function unitsSwitch(cls) {
    var u = units();
    return '<span class="' + (cls || "unitsw") + '" role="group" aria-label="Units">'
      + '<button type="button" data-units="ft"' + (u === "ft" ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>ft</button>'
      + '<i aria-hidden="true">\u00b7</i>'
      + '<button type="button" data-units="m"' + (u === "m" ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>m</button></span>';
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-units]");
    if (b && b.getAttribute("data-units") !== units()) setUnits(b.getAttribute("data-units"));
  });
  // Safe to call again after the list is redrawn (a park page switching whose
  // ticks it shows, Carter 2026-12-01): the old button goes, and the list
  // stays open or folded the way it was left.
  function foldList(el, n) {
    if (!el) return;
    var old = el.nextElementSibling, wasOpen = el.dataset.foldOpen === "1";
    if (old && old.classList.contains("foldp")) old.remove();
    el.classList.remove("isfolded");
    var kids = Array.prototype.slice.call(el.children);
    if (kids.length <= n + 2) return;
    kids.slice(n).forEach(function (k) { k.classList.add("folded"); });
    if (!wasOpen) el.classList.add("isfolded");
    var p = document.createElement("p"); p.className = "rnone foldp";
    var more = kids.length - n;
    p.innerHTML = '<a class="rmore" href="#">' + (wasOpen ? "Show fewer" : "Show " + more + " more") + '</a>';
    el.parentNode.insertBefore(p, el.nextSibling);
    p.firstChild.onclick = function (e) {
      e.preventDefault();
      var shut = el.classList.toggle("isfolded");
      el.dataset.foldOpen = shut ? "" : "1";
      p.firstChild.textContent = shut ? "Show " + more + " more" : "Show fewer";
    };
  }
  // "16/20 ridden" for a group row (a model, a park): out of what still runs,
  // the same rule as the you line; all of it when none does. "" signed out.
  function riddenOf(cs, mine) {
    if (!mine || !cs.length) return "";
    var base = countable(cs, function (c) { return mine[c.id]; });
    return base.filter(function (c) { return mine[c.id]; }).length + "/" + base.length + " ridden";
  }
  // Running now: not closed and not still being built (Carter, 2026-12-09:
  // Magic Mountain said 18 operating with two rides not open yet).
  function isLive(c) { return !c.closed && !c.building; }
  // Can't have been ridden: no year announced, or one after this (the server's
  // unopenedIds). One due this year may have opened early, so it can be logged.
  function notOpen(c) { return !!(c && c.building && !(+String(c.opened || c.yr || 9999).slice(0, 4) <= new Date().getFullYear())); }
  // What an "x of y ridden" is out of: what still runs (everything, when none
  // does), less an OPTIONAL credit (migrations/590, Carter 2026-12-24: most
  // people don't count Dudley Do-Right's) unless this rider does count it.
  function countable(cs, has) {
    var live = cs.filter(isLive), base = live.length ? live : cs;
    var out = base.filter(function (c) { return !c.optional || has(c); });
    return out.length ? out : base;
  }
  // How many in a list are defunct, counting a RIDE rather than a row: a
  // relocated ride whose rows share `same` is defunct only while none of its
  // rows in the list runs, and once however many old homes it had (Carter,
  // 2026-12-14: ArieForce One should stop counting as defunct when it opens at
  // Magic Mountain).
  function goneCount(cs) {
    var live = {}, gone = {};
    cs.forEach(function (c) { var k = c.same || ("#" + c.id); if (isLive(c)) live[k] = 1; else if (c.closed) gone[k] = 1; });
    return Object.keys(gone).filter(function (k) { return !live[k]; }).length;
  }
  function countsTag(open, gone) {
    // Stacked on a phone (vct), so the name keeps the width.
    // No "0 operating" above an all-defunct count (design check, 2026-12-17).
    return '<span class="ct vct">' + (open + gone ? (open ? '<span>' + open + ' operating</span>' : '') + (open && gone ? '<i> \u00b7 </i>' : '') + (gone ? '<span>' + gone + ' defunct</span>' : '') : '<span>No coasters</span>') + '</span>';
  }
  // The one coaster row (lists.css a.crow.std): opts.mine (id -> truthy, or
  // null signed out) gives the tick slot; opts.ctx is the grey detail beside
  // the name (plain text); opts.end replaces the status and years.
  // The grey detail beside a name, as LINKS (Carter, 2026-09-28: "click on row
  // to open stats then click on park/location to open that page"). A row is
  // itself an <a>, and an <a> inside one is not allowed, so these are spans
  // with data-href; openableCoasters follows them once the row is open.
  // kind: "place" (park · region), "park", or "model" (the model, or maker).
  // A country flag for a coaster, from its park's region ("Ohio, US" or a
  // country name). Beside the rank on Global lists (Carter, 2026-11-30, after
  // mockups: flag beside the number, a little smaller on phones). The SVGs are
  // flag-icons (MIT, flags/LICENSE), vendored as /flags/<iso>.svg because
  // Windows draws emoji flags as two letters. "" when the country is unknown.
  var FLAG_ISO = {"Afghanistan":"af","Albania":"al","Algeria":"dz","Andorra":"ad","Angola":"ao","Argentina":"ar","Australia":"au","Austria":"at","Azerbaijan":"az","Bahrain":"bh","Bangladesh":"bd","Belarus":"by","Belgium":"be","Bolivia":"bo","Botswana":"bw","Brazil":"br","Brunei":"bn","Bulgaria":"bg","Canada":"ca","Chile":"cl","China":"cn","Colombia":"co","Costa Rica":"cr","Croatia":"hr","Cuba":"cu","Cyprus":"cy","Czechia":"cz","Denmark":"dk","Dominican Republic":"do","Ecuador":"ec","Egypt":"eg","Estonia":"ee","Ethiopia":"et","Finland":"fi","France":"fr","Georgia":"ge","Germany":"de","Greece":"gr","Guatemala":"gt","Haiti":"ht","Hong Kong":"hk","Hungary":"hu","India":"in","Indonesia":"id","Iraq":"iq","Ireland":"ie","Israel":"il","Italy":"it","Jamaica":"jm","Japan":"jp","Jordan":"jo","Kazakhstan":"kz","Kosovo":"xk","Kuwait":"kw","Kyrgyzstan":"kg","Latvia":"lv","Lithuania":"lt","Malaysia":"my","Malta":"mt","Mauritius":"mu","Mexico":"mx","Moldova":"md","Mongolia":"mn","Montenegro":"me","Morocco":"ma","Myanmar":"mm","Netherlands":"nl","New Zealand":"nz","North Korea":"kp","Norway":"no","Oman":"om","Pakistan":"pk","Peru":"pe","Philippines":"ph","Poland":"pl","Portugal":"pt","Qatar":"qa","Russia":"ru","Saudi Arabia":"sa","Serbia":"rs","Singapore":"sg","Slovakia":"sk","South Africa":"za","South Korea":"kr","Spain":"es","Sri Lanka":"lk","Sweden":"se","Switzerland":"ch","Taiwan":"tw","Thailand":"th","Togo":"tg","Trinidad and Tobago":"tt","Tunisia":"tn","Turkey":"tr","Turkmenistan":"tm","Ukraine":"ua","United Arab Emirates":"ae","United Kingdom":"gb","United States":"us","Uruguay":"uy","Uzbekistan":"uz","Venezuela":"ve","Vietnam":"vn","Yemen":"ye"};
  // The flag for a country name ("United States" for the US), or "".
  function flagImg(name, cls) {
    var iso = FLAG_ISO[name];
    return iso ? '<img class="' + (cls || "cflag") + '" src="/flags/' + iso + '.svg" alt="' + searchEsc(name) + '" title="' + searchEsc(name) + '" width="20" height="15" loading="lazy" decoding="async">' : "";
  }
  // In a row, the flag goes to the country's page the way the park name goes
  // to the park's (Carter, 2026-11-30): a data-href span, followed once the
  // row is open, like ctxLinks' links.
  function flagFor(c) {
    var reg = String((PARKS_SEEN[c.park] || {}).region || "");
    var us = /, US$/.test(reg) || reg === "US", name = us ? "United States" : reg, img = flagImg(name);
    return img ? '<span class="lnk cfl" data-href="' + (us ? "/location/us" : locationHref(name)) + '">' + img + '</span>' : "";
  }
  // A park's name as a row shows it: a travelling show gets " (Fair)" after
  // it (Carter, 2026-12-10: "add (Fair) after fair operators ... everywhere
  // that lists the park"). Only for display: links and lookups keep the bare
  // name. Needs fetchParks() to have run; before that it is the bare name.
  function parkName(p) {
    return p && traveling(PARKS_SEEN[p]) ? p + (+PARKS_SEEN[p].travel === 2 ? " (Ship)" : " (Fair)") : (p || "");
  }
  function ctxLinks(c, kind) {
    var E = searchEsc, parts = [];
    if (kind === "place" || kind === "park") {
      if (c.park && c.park !== "\u2014") parts.push([parkName(c.park), parkHref(c.park)]);
      var reg = kind === "place" ? regionOf(c, PARKS_SEEN) : null;
      if (reg) parts.push([reg, locationHref(reg)]);
    } else if (kind === "model") {
      var mk = maker(c);
      if (mk) parts.push([mk, c.manu ? makerHref(c.manu, c.model || null) : null]);
    }
    var out = parts.map(function (x) {
      return x[1] ? '<span class="lnk" data-href="' + E(x[1]) + '">' + E(x[0]) + '</span>' : E(x[0]);
    });
    // The region in its own span, so a crowded row can drop it on a phone
    // (the Global rankings rows, lists.css).
    if (reg && out.length === 2) return out[0] + '<span class="lc"> \u00b7 ' + out[1] + '</span>';
    return out.join(" \u00b7 ");
  }
  // The same ride at another park that `mine` has, for a row you have not
  // ridden HERE: a relocated ride ridden at one of its other stops (Carter,
  // 2026-12-11: "because I rode these at other parks i want to see it marked").
  var sameIdx = null, sameIdxOf = null;
  function riddenElsewhere(mine, c) {
    if (!mine || !c || !c.same) return null;
    if (sameIdxOf !== COASTERS_SEEN) {
      sameIdx = {}; sameIdxOf = COASTERS_SEEN;
      COASTERS_SEEN.forEach(function (x) { if (x.same) (sameIdx[x.same] = sameIdx[x.same] || []).push(x); });
    }
    var hit = null;
    (sameIdx[c.same] || []).forEach(function (x) { if (!hit && x.park !== c.park && mine[x.id]) hit = x; });
    return hit;
  }
  function coasterRow(c, opts) {
    opts = opts || {};
    var E = searchEsc, got = opts.mine && hasAny(opts.mine, c);
    var away = opts.mine && !got ? riddenElsewhere(opts.mine, c) : null;
    if (away) {
      var at = "Rode it at " + parkName(away.park) + (away.name !== c.name ? " (as " + away.name + ")" : "");
      return '<a class="crow std' + (c.closed || noStatus(c) ? ' gone' : '') + ' got else" data-cid="' + c.id + '" href="' + E(coasterHref(c)) + '">'
        + '<span class="tick else" title="' + E(at) + '">*</span>'
        // "Rode it at ..." waits until the row is opened, on a line of its own
        // under the name (Carter, 2026-12-14: on a phone it cut off "so quick").
        + '<span class="two"><span class="cn">' + E(c.name) + bonusTag(c) + '</span>'
        + (opts.ctx || opts.beside ? '<span class="pk">' + (opts.ctx ? (opts.ctx === "place" || opts.ctx === "park" || opts.ctx === "model" ? ctxLinks(c, opts.ctx) : E(opts.ctx)) + (opts.more ? E(opts.more) : '') : '') + (opts.beside ? ' ' + opts.beside : '') + '</span>' : '')
        + '<span class="elsel">*' + E(at) + '</span></span>'
        + '<span class="end">' + (opts.end != null ? opts.end : lifeTag(c, opts.val)) + '</span></a>';
    }
    // opts.add (the database pages, 2026-10-02: "every coaster row let you
    // add a ride with a tap"): an unridden row's tick slot is a faint ring that
    // adds it to YOUR credits — so only where opts.mine is the reader's own.
    var tick = !opts.mine ? '' : got ? '<span class="tick">✓</span>'
      : opts.add && !c.building ? '<span class="tick add" data-tick="' + c.id + '" role="button" aria-label="Add to your credits" title="Ridden it? Tap to add it to your credits"></span>'
      : '<span class="tick"></span>';
    // opts.paint: a steel or wood dot before the name, as on Home's day cards (Carter, 2026-12-23).
    return '<a class="crow std' + (c.closed || noStatus(c) ? ' gone' : '') + (opts.paint ? (c.type === "Wood" ? ' pwd' : c.type === "Steel" ? ' pst' : '') : '') + (opts.mine ? (got ? ' got' : ' miss') : '') + '" data-cid="' + c.id + '" href="' + E(coasterHref(c)) + '">'
      + tick
      + '<span class="two"><span class="cn">' + E(c.name) + bonusTag(c) + '</span>' + (opts.ctx ? '<span class="pk">' + (opts.ctx === "place" || opts.ctx === "park" || opts.ctx === "model" ? ctxLinks(c, opts.ctx) : E(opts.ctx)) + (opts.more ? E(opts.more) : '') + (opts.beside ? ' ' + opts.beside : '') + '</span>' : '') + '</span>'
      + '<span class="end">' + (opts.end != null ? opts.end : lifeTag(c, opts.val)) + '</span></a>';
  }

  // The add ring on a coaster row (coasterRow opts.add), wherever it is: asks
  // first with an optional first-ridden date (confirmAdd), then shows ✓. A
  // second tap takes back only what THIS visit added — the reader had no row
  // for it, so deleting the coaster's rows deletes exactly the one just made.
  // Capture phase, so the row's own open-in-place and its link never see it.
  if (typeof document !== "undefined") document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest(".tick.add, .tick.undo");
    if (!t || !t.hasAttribute("data-tick")) return;
    e.preventDefault(); e.stopPropagation();
    var id = Number(t.getAttribute("data-tick"));
    Promise.all([me(), fetchCoasters()]).then(function (r) {
      var a = r[0]; if (!a || !a.slug) return;
      var c = null; ((r[1] && r[1].coasters) || []).forEach(function (x) { if (x.id === id) c = x; });
      var mark = function (on, first) {
        t.classList.toggle("add", !on); t.classList.toggle("undo", on); t.textContent = on ? "\u2713" : "";
        t.title = on ? "Added \u2014 tap again to undo" : "Ridden it? Tap to add it to your credits";
        t.setAttribute("aria-label", on ? "Added. Tap to undo" : "Add to your credits");
        if (youP) youP.then(function (y) { if (!y) return; if (on) y.rides[id] = { n: 1, first: first || null }; else delete y.rides[id]; });
      };
      if (t.classList.contains("add")) {
        confirmAdd(c || { id: id, name: "this coaster" }, a.slug).then(function (ok) { if (ok) mark(true, ok.d); });
        return;
      }
      t.classList.add("busy");
      fetch("/api/credit", { method: "DELETE", credentials: "same-origin", headers: { "content-type": "application/json" },
        body: JSON.stringify({ user: a.slug, coaster_id: id }) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); noteWrite(); t.classList.remove("busy"); mark(false); })
        .catch(function () { t.classList.remove("busy"); });
    });
  }, true);

  // A day out — the park, the date, how much was ridden — as a group row that
  // opens to that day's coasters (Carter, 2026-09-28: profile's Recent visits
  // and /credits' Rides tab "should be the same"). o.title: the park(s), plain
  // text; o.date; o.right: "9 rides · 3 coasters"; o.rows: [{c, ctx, n, fresh}]
  // — c a coaster (id, name, park, …), n its laps that day, fresh a first-ever
  // ride on it; o.foot: a grey line under the rows; o.edit: where to change
  // the day, for its owner (a link at the end of that line).
  // "Delete day" on a visit (Carter, 2026-10-30: "there's no way to remove
  // rides once you add them"). Asks in a sheet, then empties the day with the
  // same PUT /api/day that /log's edit mode makes.
  if (typeof document !== "undefined") document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".vdel");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var u = b.getAttribute("data-u"), d = b.getAttribute("data-d"), p = d.split("-"), park = b.getAttribute("data-p");
    var nice = park ? "your " + mdy(d) + " rides" : new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).toLocaleDateString(undefined, { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
    var wrap = document.createElement("div");
    wrap.className = "chdlg"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true");
    wrap.innerHTML = '<div class="chdlg-box"><b style="display:block;font-size:1.05rem;line-height:1.3">Delete ' + searchEsc(nice) + '?</b>'
      + '<span style="display:block;color:var(--muted);font-size:.86rem;margin-top:6px">' + searchEsc(b.getAttribute("data-t") || "") + '. Every ride logged ' + (park ? 'there with that date' : 'that day') + ' comes off your count. A coaster you rode only ' + (park ? 'then' : 'that day') + ' leaves your credits and ranking too.</span>'
      + '<p id="dd_msg" style="color:var(--bad);font-size:.84rem;margin:8px 0 0;min-height:1em"></p>'
      + '<div class="chdlg-acts"><button type="button" id="dd_no" style="font:inherit;font-weight:600;background:transparent;color:var(--fg);border:1px solid var(--line);border-radius:10px;padding:9px 16px;cursor:pointer">Cancel</button>'
      + '<button type="button" id="dd_yes" style="font:inherit;font-weight:700;background:var(--bad);color:#fff;border:0;border-radius:10px;padding:9px 18px;cursor:pointer">' + (park ? 'Delete' : 'Delete day') + '</button></div></div>';
    document.body.appendChild(wrap);
    var close = function () { wrap.remove(); };
    wrap.addEventListener("click", function (ev) { if (ev.target === wrap) close(); });
    wrap.querySelector("#dd_no").onclick = close;
    wrap.querySelector("#dd_yes").onclick = function () {
      var y = wrap.querySelector("#dd_yes"); y.disabled = true;
      fetch("/api/day", { method: "PUT", credentials: "same-origin", headers: { "content-type": "application/json" },
        body: JSON.stringify({ user: u, d: d, to: park ? null : d, entries: [], park: park || undefined }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ("error " + r.status)); }); })
        .then(function () {
          noteWrite(); close();
          // The day folds out of the list where it was, no reload (Carter, 2026-10-30).
          var day = b.closest("details");
          if (day) {
            day.style.height = day.offsetHeight + "px"; day.style.overflow = "hidden";
            day.style.transition = "height .28s ease, opacity .2s ease";
            requestAnimationFrame(function () { day.style.height = "0px"; day.style.opacity = "0"; });
            setTimeout(function () { day.remove(); }, 320);
          }
          toast("<span>Deleted " + searchEsc(nice) + "</span>");
        })
        .catch(function (err) { y.disabled = false; wrap.querySelector("#dd_msg").textContent = "Couldn't delete it: " + (err.message || err); });
    };
  }, true);

  // ---- Which fair (Carter, 2026-12-27) ------------------------------------
  // A fair coaster's park is its operator, so a visit said "Butler Amusements". The rider
  // says which fair it was, kept per date and operator (worker visit_fairs), and the visit
  // carries the fair's name with the operator in grey under it. Coaster pages keep the operator.
  // [[date, operator, fair]] from the API -> {date: {operator: fair}}
  function fairIndex(l) { var o = {}; (l || []).forEach(function (x) { (o[x[0]] = o[x[0]] || {})[x[1]] = x[2]; }); return o; }
  // A day's parks as shown, and where they were. m: that day's {operator: fair}.
  function fairNames(pk, m) { return pk.map(function (p) { return (m && m[p]) || p; }).filter(function (x, i, a) { return a.indexOf(x) === i; }); }
  function fairPlace(f) { var w = ""; (FAIRS_SEEN.fairs || []).forEach(function (x) { if (x.f === f && x.w) w = w || x.w; }); return w; }
  function fairLoc(pk, m, P) {
    var seen = {};
    return pk.reduce(function (l, p) {
      var f = m && m[p];
      return l.concat(f ? [fairPlace(f), p] : [((P || PARKS_SEEN)[p] || {}).region]);
    }, []).filter(function (x) { return x && !seen[x] && (seen[x] = 1); }).join(" \u00b7 ");
  }
  function fairOps(pk) { return pk.filter(function (p) { return PARKS_SEEN[p] && +PARKS_SEEN[p].travel === 1; }); }
  // An operator's fairs, the likeliest first: ones we know had these coasters that year,
  // then had them any year, then the rest it works. Each {f, w, s}.
  function fairsFor(op, d, ids) {
    var y = +String(d).slice(0, 4), S = {};
    (FAIRS_SEEN.fairs || []).forEach(function (x) { if (x.p === op) S[x.f] = S[x.f] || 1; });
    (FAIRS_SEEN.lineups || []).forEach(function (l) {
      if (l.o !== op && !(l.c && ids && ids.indexOf(l.c) >= 0)) return;
      var hit = l.c && ids && ids.indexOf(l.c) >= 0, yr = String(l.y).split(", ").some(function (p) { var r = p.split("-"); return y >= +r[0] && y <= +(r[1] || r[0]); });
      S[l.f] = Math.max(S[l.f] || 1, 1 + (yr ? 2 : 0) + (hit ? 1 : 0));
    });
    return Object.keys(S).map(function (f) { return { f: f, w: fairPlace(f), s: S[f] }; })
      .sort(function (a, b) { return b.s - a.s || a.f.localeCompare(b.f); });
  }
  // The operators on this day /log should ask about: no fair yet, and we know one to offer.
  function fairAsk(pk, d, m) { return d ? fairOps(pk).filter(function (p) { return !(m && m[p]) && fairsFor(p, d).length; }) : []; }
  // The sheet. Resolves to a fair, null for none ("Skip" / "Remove"), or undefined when closed.
  function pickFair(o) {
    return new Promise(function (done) {
      var E = searchEsc, was = document.activeElement, mine = fairsFor(o.op, o.d, o.ids), have = {}, more = [];
      if (o.first) mine.sort(function (a, b) { return (b.f === o.first) - (a.f === o.first); });
      mine.forEach(function (x) { have[x.f] = 1; });
      (FAIRS_SEEN.fairs || []).concat(FAIRS_SEEN.lineups || []).forEach(function (x) { if (!have[x.f]) { have[x.f] = 1; more.push({ f: x.f, w: fairPlace(x.f), s: 0 }); } });
      more.sort(function (a, b) { return a.f.localeCompare(b.f); });
      var w = document.createElement("div");
      w.className = "chdlg fpdlg"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.setAttribute("aria-labelledby", "fp_t");
      w.innerHTML = '<div class="chdlg-box" tabindex="-1"><b id="fp_t">Which fair was this?</b>'
        + '<p class="fphint">' + E(o.op) + ' runs rides at many fairs. ' + E(mdy(o.d)) + ' will show under the fair\u2019s name.</p>'
        + '<input type="search" id="fp_q" placeholder="Search all fairs" aria-label="Search all fairs" autocomplete="off">'
        + '<div class="fplist" id="fp_l"></div>'
        + '<div class="chdlg-acts"><button type="button" class="btn fpno" id="fp_no">' + (o.cur ? "Remove fair" : o.skip || "Cancel") + '</button></div></div>';
      document.body.appendChild(w);
      var q = w.querySelector("#fp_q"), box = w.querySelector("#fp_l");
      var fin = function (v) { document.removeEventListener("keydown", key); w.remove(); if (was && was.focus) was.focus({ preventScroll: true }); done(v); };
      var key = function (e) { if (e.key === "Escape") fin(undefined); };
      var draw = function () {
        var t = q.value.trim().toLowerCase(), l = t ? mine.concat(more).filter(function (x) { return (x.f + " " + x.w).toLowerCase().indexOf(t) >= 0; }) : mine;
        box.innerHTML = l.map(function (x) { return '<button type="button" class="fprow' + (x.f === o.cur ? ' on' : '') + '" data-f="' + E(x.f) + '"><b>' + E(x.f) + '</b><span>' + E(x.w) + '</span></button>'; }).join("")
          || '<p class="fpnone">' + (t ? 'We don\u2019t have that fair yet' : 'Search for the fair above') + '</p>';
      };
      draw(); q.oninput = draw;
      document.addEventListener("keydown", key);
      w.addEventListener("click", function (e) {
        var b = e.target.closest(".fprow");
        if (b) fin(b.getAttribute("data-f")); else if (e.target.id === "fp_no") fin(o.cur || o.skip ? null : undefined); else if (e.target === w) fin(undefined);
      });
      w.firstChild.focus({ preventScroll: true });
    });
  }
  // "Add fair" on your own visit: o.fairs {user, d, parks, m}.
  function fairButtons(o) {
    if (!o.fairs) return "";
    var ops = fairOps(o.fairs.parks), E = searchEsc;
    return ops.map(function (p) { var f = o.fairs.m && o.fairs.m[p];
      return '<button type="button" class="vedit vfair" data-u="' + E(o.fairs.user) + '" data-d="' + E(o.fairs.d) + '" data-o="' + E(p) + '" data-c="' + E(f || "") + '">'
        + (f ? "Change fair" : "Add fair") + (ops.length > 1 ? " (" + E(p) + ")" : "") + '</button>'; }).join("");
  }
  if (typeof document !== "undefined") document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".vfair");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var g = function (k) { return b.getAttribute("data-" + k); }, day = b.closest("details");
    var ids = Array.prototype.map.call(day ? day.querySelectorAll("[data-cid]") : [], function (x) { return +x.getAttribute("data-cid"); });
    pickFair({ op: g("o"), d: g("d"), cur: g("c"), ids: ids }).then(function (f) {
      if (f === undefined || (f || "") === g("c")) return;
      b.disabled = true;
      fetch("/api/visit-fair", { method: "PUT", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ user: g("u"), d: g("d"), operator: g("o"), fair: f }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ("error " + r.status)); }); })
        .then(function () { noteWrite(); location.reload(); })
        .catch(function (err) { b.disabled = false; toast("<span>Couldn\u2019t save the fair: " + searchEsc(err.message || err) + "</span>"); });
    });
  }, true);

  // "Split by park" on your own day at two parks or more (Carter, 2026-12-27: ten parks
  // in four countries on one day): each park gets its own date, a month, a year or none,
  // in one save (PUT /api/day with `split`). The day is read fresh, whole, so a filtered
  // list never splits half a park.
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (typeof document !== "undefined") document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".vsplit");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var u = b.getAttribute("data-u"), d = b.getAttribute("data-d"), E = searchEsc;
    b.disabled = true;
    Promise.all([fetch("/api/rides/" + encodeURIComponent(u) + "?fresh=1", LIVE).then(function (r) { if (!r.ok) throw new Error("error " + r.status); return r.json(); }), fetchCoasters()]).then(function (a) {
      b.disabled = false;
      var byId = {}, n = {};
      a[1].coasters.forEach(function (c) { byId[c.id] = c; });
      a[0].rides.forEach(function (r) { var c = r.d === d && byId[r.c]; if (c && c.park) n[c.park] = (n[c.park] || 0) + 1; });
      var ps = Object.keys(n).sort(function (x, y) { return x.localeCompare(y); }), now = new Date(), yr = now.getFullYear();
      var today = yr + "-" + ("0" + (now.getMonth() + 1)).slice(-2) + "-" + ("0" + now.getDate()).slice(-2);
      var wrap = document.createElement("div"), was = b;
      wrap.className = "chdlg spdlg"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true"); wrap.setAttribute("aria-labelledby", "sp_t");
      wrap.innerHTML = '<div class="chdlg-box" tabindex="-1"><b id="sp_t">Split ' + E(mdy(d)) + ' by park</b>'
        + '<p class="sphint">Pick when you were at each of the ' + ps.length + ' parks. Any you leave alone stay on ' + E(mdy(d)) + '.</p><div class="splist">'
        + ps.map(function (p, i) {
            return '<div class="sprow" data-i="' + i + '"><div class="spp"><b>' + E(p) + '</b><span>' + n[p].toLocaleString() + ' ride' + (n[p] === 1 ? '' : 's') + '</span></div>'
              + '<div class="spw"><select class="spk" aria-label="When you were at ' + E(p) + '"><option value="">' + E(mdy(d)) + '</option><option value="d">Another day</option><option value="m">Just a month</option><option value="y">Just a year</option><option value="n">No date</option></select><span class="spv"></span></div></div>';
          }).join('') + '</div><p class="spmsg" id="sp_msg" role="status"></p>'
        + '<div class="chdlg-acts"><button type="button" class="btn spno" id="sp_no">Cancel</button><button type="button" class="btn" id="sp_yes" disabled>Save</button></div></div>';
      document.body.appendChild(wrap);
      var $ = function (s) { return wrap.querySelector(s); }, rows = Array.prototype.slice.call(wrap.querySelectorAll(".sprow"));
      // undefined: left alone; false: half filled in; else what the server wants.
      function val(row) {
        var k = row.querySelector(".spk").value, y = row.querySelector(".spy"), x = row.querySelector(".spd"), m = row.querySelector(".spm");
        if (!k) return undefined;
        if (k === "n") return null;
        if (k === "d" ? !x : !y) return false;   // the fields are drawn on `change`, after `input`
        if (k === "d") return !x.value || x.value > today || x.value < "1880" ? false : x.value === d ? undefined : x.value;
        if (!/^\d{4}$/.test(y.value) || +y.value < 1880 || +y.value > yr) return false;
        var v = k === "y" ? y.value : m.value && y.value + "-" + m.value;
        return !v || v > today.slice(0, v.length) ? false : v;
      }
      function check() {
        var vs = rows.map(val), go = vs.filter(function (v) { return v !== undefined; });
        $("#sp_yes").disabled = !go.length || go.indexOf(false) >= 0;
      }
      wrap.addEventListener("input", check);
      wrap.addEventListener("change", function (ev) {
        if (ev.target.classList.contains("spk")) {
          var k = ev.target.value, box = ev.target.parentNode.querySelector(".spv");
          box.innerHTML = k === "d" ? '<input type="date" class="spd" aria-label="Date" min="1880-01-01" max="' + today + '">'
            : (k === "m" ? '<select class="spm" aria-label="Month"><option value="">Month</option>' + MONTHS.map(function (m, i) { return '<option value="' + ("0" + (i + 1)).slice(-2) + '">' + m + '</option>'; }).join('') + '</select>' : '')
              + (k === "m" || k === "y" ? '<input type="text" inputmode="numeric" maxlength="4" class="spy" placeholder="Year" aria-label="Year">' : '');
          if (box.firstChild && k !== "d") box.firstChild.focus();
        }
        check();
      });
      function close() { wrap.remove(); document.removeEventListener("keydown", esc); if (was.focus) was.focus({ preventScroll: true }); }
      function esc(ev) { if (ev.key === "Escape") close(); }
      document.addEventListener("keydown", esc);
      wrap.addEventListener("click", function (ev) { if (ev.target === wrap && !rows.some(function (r) { return val(r) !== undefined; })) close(); });
      $("#sp_no").onclick = close;
      $("#sp_yes").onclick = function () {
        var y = this, split = [];
        rows.forEach(function (r, i) { var v = val(r); if (v !== undefined) split.push({ park: ps[i], to: v }); });
        y.disabled = true; y.textContent = "Saving\u2026"; $("#sp_msg").textContent = "";
        fetch("/api/day", { method: "PUT", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ user: u, d: d, split: split }) })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ("error " + r.status)); }); })
          .then(function () { noteWrite(); location.reload(); })
          .catch(function (err) { y.disabled = false; y.textContent = "Save"; $("#sp_msg").textContent = "Couldn\u2019t save it: " + (err.message || err); });
      };
      $(".chdlg-box").focus({ preventScroll: true });
    }).catch(function () { b.disabled = false; toast("<span>Couldn\u2019t open that day. Try again.</span>"); });
  }, true);

  // A visit's park, or its fair, as a link: its own page, else its line on /fairs. The link
  // only takes clicks once the visit is open (lists.css); shut, a tap on the name opens it.
  // Carter, 2026-12-28: "Shouldn't I be able to click on park name".
  function visitName(n) {
    var is = function (x) { return x.f === n; };
    var h = PARKS_SEEN[n] || (FAIRS_SEEN.lineups || []).some(is) ? parkHref(n)
      : (FAIRS_SEEN.fairs || []).some(is) ? "/fairs?q=" + encodeURIComponent(n) : "";
    return h ? '<a class="vpk" href="' + searchEsc(h) + '">' + searchEsc(n) + '</a>' : searchEsc(n);
  }
  function visitRow(o) {
    var E = searchEsc;
    var chev = '<svg class="chev" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" '
      + 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    // A day at many parks would wrap to eight lines on a phone: the first two
    // and "+N more", the full list on hover (critique, 2026-11-21).
    var ns = o.parts || [], shown = !ns.length ? E(o.title)
      : ns.slice(0, 2).map(visitName).join(' &amp; ') + (ns.length > 2 ? ' &amp; ' + (ns.length - 2) + ' more' : '');   // "&", as between the two (Carter, 2026-11-25)
    // A full date makes it a ticket: the day on the stub (lists.css .visit.tk).
    var stub = "";
    if (o.iso && /^\d{4}-\d{2}-\d{2}$/.test(o.iso)) {
      var q = o.iso.split("-"), dt = new Date(Date.UTC(+q[0], +q[1] - 1, +q[2]));
      stub = '<span class="vstub"><small>' + dt.toLocaleDateString(undefined, { timeZone: "UTC", month: "short" })
        + '</small><b>' + (+q[2]) + '</b><small>' + q[0] + '</small></span>';
    } else if (o.about) {   // "2019" or "2019-06": all they know of when
      stub = '<span class="vstub">' + (o.iso && o.iso.length > 4 ? '<small>' + monthYear(o.iso).slice(0, 3) + '</small>' : '') + '<b class="yr">' + E(String(o.iso || o.date).slice(0, 4)) + '</b></span>';
    }
    return '<details class="mdl visit' + (stub ? ' tk' : '') + '"><summary>' + stub
      + '<span class="mtwo"><span class="nm" title="' + E(o.title) + '">' + shown + '</span><span class="msub">' + E(o.date) + '</span>'
      // Whose day it was, when the list is everyone's (/admin, 2026-12-22).
      + (o.people && o.people.length > 1 ? togetherLine(o.people) : o.who ? '<span class="vwho"><a href="/user/' + encodeURIComponent(o.who.slug) + '">' + riderFace(o.who.slug, o.who.name) + E(o.who.name) + '</a></span>' : '')
      // Where it was, in grey under the park (Carter, 2026-12-01), when the caller knows.
      + (o.loc ? '<span class="vloc">' + E(o.loc) + '</span>' : '')
      + (o.more ? '<span class="vloc vmore">' + E(o.more) + '</span>' : '') + '</span>'
      // "15 rides · 13 coasters": one line here, stacked on a phone so the park keeps its width.
      + '<span class="ct vct">' + String(o.right || "").split(" \u00b7 ").map(function (x) { return '<span' + (/^[\d,.]+ new$/.test(x) ? ' class="vnew"' : '') + '>' + E(x) + '</span>'; }).join('<i> \u00b7 </i>') + '</span>' + chev + '</summary>'
      // Park by park on a day with two (Carter, 2026-10-23: Rocky Top Mountain
      // Coaster was landing between Dollywood's rides), keeping the order the
      // caller gave within each park — the sort is stable.
      + (o.rows || []).slice().sort(function (a, b) {
          return String((a.c && a.c.park) || "").localeCompare(String((b.c && b.c.park) || ""));
        }).map(function (r) {
        // The day's laps sit right after the model (Carter, 2026-09-28), not
        // out on the far edge.
        return coasterRow(r.c, { ctx: r.ctx, paint: true, end: r.end != null ? r.end : (r.fresh ? '<span class="nw" title="New credit — first time on this one">New</span>' : '')
            // Where they rank it, on Home's and /park-days' tickets (Carter, 2026-12-23).
            + (r.rank ? '<span class="drk" title="' + E('On ' + (o.who && o.who.name ? o.who.name + "\u2019s" : 'their') + ' rankings') + '"><i>Ranked </i>#' + r.rank.toLocaleString() + '</span>' : ''),
          beside: r.n > 1 ? '<span class="lap">×' + r.n + '</span>' : '' });
      }).join("")
      + (o.foot || o.edit || o.del ? '<div class="vfoot">' + (o.foot ? '<span>' + E(o.foot) + '</span>' : '')
        + (o.edit || o.del ? '<span class="vacts">' + fairButtons(o) + (o.split ? '<button type="button" class="vedit vsplit" data-u="' + E(o.split.user) + '" data-d="' + E(o.split.d) + '">Split by park</button>' : '')
          + (o.edit ? '<a class="vedit" href="' + E(o.edit) + '">Edit day</a>' : '')
          + (o.del ? '<button type="button" class="vdel" data-u="' + E(o.del.user) + '" data-d="' + E(o.del.d) + '" data-t="' + E(o.title) + '"' + (o.del.park ? ' data-p="' + E(o.del.park) + '">Delete' : '>Delete day') + '</button>' : '')
          + '</span>' : '') + '</div>' : '')
      + '</details>';
  }

  // Home's Latest park days (/api/park-days), the same ticket as /admin's: the
  // park, whose day it was, where. It led with the best part of the day ("30 laps
  // on Mystic Timbers") for an hour; Carter, 2026-12-22: just the parks.
  // Resolves to a function that turns a list of days into tickets' HTML.
  function dayTickets() {
    return Promise.all([fetchCoasters(), fetchParks(), me().catch(function () { return null; }), fetchUsers().catch(function () {})]).then(function (a) {
      var by = {}, P = a[1] || {}, no = (a[2] && a[2].blocked) || [];
      a[0].coasters.forEach(function (c) { by[c.id] = c; });
      return function (days) { return (days || []).map(function (v) { return dayTicket(v, by, P, no); }).filter(Boolean); };
    });
  }
  // One day: a rider's, or several people's who went together (`v.with`).
  function dayTicket(v, by, P, no) {
    var uniq = function (l) { return l.filter(function (x, i) { return x && l.indexOf(x) === i; }); };
    var pl = function (n, w) { return n.toLocaleString() + " " + w + (n === 1 ? "" : "s"); };
    var who = [v].concat(v.with || []).filter(function (p) { return no.indexOf(p.slug) < 0; });
    var ids = {}, rows = [];
    who.forEach(function (p) {
      p.rides.forEach(function (r) {
        if (!by[r.c]) return;
        if (!ids[r.c]) rows.push(ids[r.c] = { c: by[r.c], by: [] });
        ids[r.c].by.push({ p: p, n: r.n, fresh: r.fresh, rank: r.rank });
      });
    });
    if (!rows.length) return "";
    // Most-ridden first, A-Z within a count, as on Home's Last park day; a day
    // together is plain A-Z (Carter, 2026-12-23: "it will be cleaner").
    rows.sort(function (x, y) { return (who.length > 1 ? 0 : y.by[0].n - x.by[0].n) || String(x.c.name).localeCompare(String(y.c.name)); });
    var pk = uniq(rows.map(function (r) { return r.c.park; })), many = who.length > 1;
    rows.forEach(function (r) {
      r.ctx = pk.length > 1 ? "park" : "model";
      if (!many) r.rank = r.by[0].rank;   // together, each has their own: the edge is their pictures
      var a = r.by, same = a.every(function (x) { return x.n === a[0].n; }), news = a.filter(function (x) { return x.fresh; });
      if (a.length === who.length && same) {
        // Everyone, the same number of times: a row like any other. New to only
        // some of them: "New to" and their
        // pictures, since a picture on its own means who rode it.
        r.n = a[0].n; r.fresh = news.length === a.length;
        if (news.length && !r.fresh) r.end = '<span class="wmark"><span class="nw">New to</span>' + wMark(news, "", false) + '</span>';
      } else if (same && (!news.length || news.length === a.length)) r.end = wMark(a, a[0].n > 1 ? "\u00d7" + a[0].n : "", news.length);
      else {
        // People who did the same share one mark, most laps first (Carter,
        // 2026-12-23: "group us into x4 and x5").
        var groups = [], at = {};
        a.forEach(function (x) { var k = x.n + (x.fresh ? "n" : ""); (at[k] || (groups.push(at[k] = []), at[k])).push(x); });
        groups.sort(function (x, y) { return y[0].n - x[0].n || y[0].fresh - x[0].fresh; });
        r.end = groups.map(function (g) { return wMark(g, same && g[0].n === 1 ? "" : "\u00d7" + g[0].n, g[0].fresh); }).join("");
      }
      if (r.end) r.end = '<span class="wmarks">' + r.end + '</span>';
    });
    var laps = rows.reduce(function (n, r) { return n + r.by.reduce(function (m, x) { return m + x.n; }, 0); }, 0);
    var nw = rows.filter(function (r) { return r.by[0].fresh; }).length;   // credits new that day (Carter, 2026-12-22)
    var names = fairNames(pk, v.fairs);
    return visitRow({ title: names.join(" & "), parts: names, iso: v.d, date: v.d,
      who: { slug: who[0].slug, name: who[0].name || who[0].slug }, people: who,
      loc: fairLoc(pk, v.fairs, P),
      // Together, laps and new credits are each person's own: they are on the rides.
      right: many ? pl(rows.length, "coaster") : pl(laps, "ride") + " \u00b7 " + pl(rows.length, "coaster") + (nw ? " \u00b7 " + nw + " new" : ""), rows: rows });
  }
  // Who rode it when they did not all do the same (Carter, 2026-12-22: "pictures
  // instead of names"): their pictures, how many times, and whether it was new.
  function wMark(l, n, fresh) {
    var t = l.map(function (x) { return x.p.name || x.p.slug; }).join(", ");
    return '<span class="wmark" title="' + searchEsc(t) + '" aria-label="' + searchEsc(t) + '"><span class="fst">' + l.map(function (x) { return riderFace(x.p.slug, x.p.name); }).join("") + '</span>'
      + (n ? '<b>' + n + '</b>' : '') + (fresh ? '<span class="nw">New</span>' : '') + '</span>';
  }
  // "Carter & Sean" beside their pictures; from four people, "Carter, Cole & 2 more".
  function togetherLine(l) {
    var E = searchEsc, nm = function (p) { return '<a href="/user/' + encodeURIComponent(p.slug) + '">' + E(p.name || p.slug) + '</a>'; };
    var shown = l.length > 3 ? l.slice(0, 2) : l, rest = l.length - shown.length;
    var t = shown.map(nm); if (rest) t.push(rest + " more");
    return '<span class="vwho gp" title="' + E(l.map(function (p) { return p.name || p.slug; }).join(", ")) + '"><span class="fst">'
      + l.slice(0, 5).map(function (p) { return riderFace(p.slug, p.name); }).join("") + '</span><span>' + t.slice(0, -1).join(", ") + ' &amp; ' + t[t.length - 1] + '</span></span>';
  }
  // Draws up to `max` of them into `box`; resolves to how many it drew.
  // `who`: only these riders' days, their latest first.
  // Written only if it is different (2026-12-28): Home paints last time's copy first, and
  // writing the same thing over it made the pictures blink.
  function samePut(el, html) {
    var t = document.createElement("template"); t.innerHTML = html;
    if (t.innerHTML !== el.innerHTML) el.innerHTML = html;
  }
  function parkDays(box, max, who) {
    return Promise.all([fetch(who ? "/api/park-days/archive?latest=1&who=" + who.map(encodeURIComponent).join(",") : "/api/park-days", wroteLately() ? LIVE : undefined).then(function (r) { if (!r.ok) throw new Error("api " + r.status); return r.json(); }), dayTickets()]).then(function (a) {
      var T = a[1](a[0].days).slice(0, max || 3);
      samePut(box, T.join(""));
      if (T.length) openableCoasters(box);
      return T.length;
    });
  }

  // A park group's name is a link (lists.css): while the park is closed a tap
  // on it opens the park instead, the rule every coaster row follows; open,
  // it goes to the park's page (Carter, 2026-11-25).
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("details.mdl > summary a.nm");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    var d = a.closest("details.mdl");
    if (d && !d.open) { e.preventDefault(); d.open = true; }
  });
  // A model or park group (lists.css details.mdl) opens one at a time, like
  // the coaster rows inside it (Carter, 2026-09-28). 'toggle' does not
  // bubble, hence the capture.
  if (typeof document !== "undefined") document.addEventListener("toggle", function (e) {
    var d = e.target; if (!d.matches || !d.matches("details.mdl") || !d.open) return;
    stayPut(function () { return d; }, function () {
      Array.prototype.forEach.call(document.querySelectorAll("details.mdl[open]"), function (o) { if (o !== d) o.open = false; });
    });
  }, true);

  // A "Rankings" section for any set of coasters — a maker, a model, a state
  // (Carter, 2026-09-28) — with the /rankings Mine / Global switch. Mine is
  // the viewer's list; Global is every one of them on 2+ riders' lists by
  // average position (the /rankings master list's arithmetic, one row per
  // ride), "avg #N" over "N lists", opening to a chip per rider and the
  // coaster's facts. opts.model: false to show each coaster's model beside it.
  // Mine rows are data-cid rows, so the page's openableCoasters (on an
  // ancestor) opens them; Global rows carry data-gid and open here.
  var globalTallyP = null;
  // The Global score (Carter, 2026-10-05, "very light" pull agreed). An
  // average position punished long lists (#50 of 400 is a great ride but
  // counted worse than #8 of 10) and let two lists beat twenty. So:
  //  1. Each ranked ride scores by where it falls against the rider's CREDITS,
  //     not their list: 100 at #1, 100*(1-(pos-1)/credits) below. Someone
  //     with 800 credits who ranked only their top 100 gets their #100
  //     scored as top-12% of 800 — they did not bother ranking the back half,
  //     and that is not the same as it being their worst (Carter's idea).
  //     Since 2026-12-22 an unfinished list's lower spots are moved down first
  //     (likelySpot): not everything unranked is worse than everything ranked.
  //  2. A rider counts sqrt(credits), capped at 20 (400 credits): a big count
  //     outweighs a small one without one person drowning the rest.
  //  3. A ride's score is the weighted mean, pulled toward the site-wide mean
  //     as if a QUARTER of an average rider also ranked it. That is the
  //     "very light" pull: Voltron, on 3 lists that all loved it, lands about
  //     #4; a ride two people happen to put first cannot run away with #1.
  //  4. Each ride's lowest 10% of scores are dropped: 1 from 10 lists, 2 from
  //     20 (Carter, 2026-12-23). 5% from 2026-12-09, a tenth and 1 from 5 before.
  // Only lists of 10+ rides count, and only rides on 2+ of those get a Global
  // place. `score` is out of 100.
  // Where a ride at `pos` (0 = first) on a list of `len` probably sits among all
  // D of the rider's credits (Carter, 2026-12-22: kiddie coasters came out too
  // high, "maybe scale the amount of rides mixed in vs below with number of
  // credits people have?"). A #263 of 286 by somebody with 1,044 credits scored
  // 75 as if all 758 others were worse. The share of the unranked rides taken as
  // mixed in among the ranked ones was fitted on the 49 finished lists of 40+,
  // each cut to its tallest rides (Rank more asks tallest first): it falls with
  // credits (.75 at 60, .61 at 140, .51 at 280, .41 at 700, at the very bottom
  // of the list) and grows from none at #1 to that at the last place, since a
  // top ten hardly moves when the rest is ranked. A finished list is untouched.
  function likelySpot(pos, len, D) {
    if (!(D > len)) return pos;
    var mix = Math.min(0.8, 2.1 / Math.pow(D, 0.25));
    return pos * (1 + mix * (pos / len) * (D / len - 1));
  }
  function globalScores(lists, credits, byId) {
    var t = {}, all = [], ws = [];
    lists.forEach(function (rk) {
      var seen = {};
      var order = (rk.order || []).filter(function (id) {
        var c = byId[id]; if (!c) return false; var k = rideKey(c); if (seen[k]) return false; seen[k] = 1; return true;
      });
      // Every list counts, however short (Carter, 2026-12-10: "undo the <10
      // rule"; from 2026-10-05 a list needed 10 rides).
      if (!order.length) return;
      var D = Math.max((credits && credits[rk.slug]) || 0, order.length), w = Math.min(Math.sqrt(D), 20);
      ws.push(w);
      order.forEach(function (id, pos) {
        var k = rideKey(byId[id]);
        var sc = 100 * (1 - likelySpot(pos, order.length, D) / D);
        var x = t[k] || (t[k] = { n: 0, sum: 0, sc: [], who: [], name: String(byId[id].name || "") });
        x.n++; x.sum += pos + 1; x.sc.push([sc, w]); all.push(sc);
        x.who.push({ name: rk.user || rk.slug, slug: rk.slug, pos: pos + 1, of: order.length });
      });
    });
    var mean = function (a) { return a.length ? a.reduce(function (p, q) { return p + q; }, 0) / a.length : 0; };
    // Both guards grow with the site (Carter, 2026-11-04: "will the softening
    // auto-scale if say 200 people had rankings rather than 20" -> "might as
    // well do it now"). Calibrated so today's numbers do not move:
    //   - MIN, the lists a ride needs for a Global place: 2, until there are
    //     60+ lists, then one in twenty of them, rounded down (10 at 200).
    //   - m, the extra vote at the average: a quarter of a typical list when a
    //     typical ride (the median one with a place) is on 4 lists, as on
    //     2026-11-04, and in proportion after that — at a median of 20 it is
    //     worth more than a whole list, so three superfans no longer outrank
    //     sixty riders who all loved something.
    // Rounded DOWN (Carter, 2026-12-01: "keep it rounded down so it's 3 right
    // now. I want obscure coasters up there"): 62 lists is 3, not 4.
    // Since 2026-12-04 (Carter: "2 for first 50 then +1 for each 50"): 2 under
    // 50 lists, 3 at 50-99, 4 at 100-149, and so on. The lines above are history.
    // Since 2026-12-09 one fewer (Carter, at 102 lists: "should it be 3 now"):
    // 1 plus one per 50 lists, never under 2 — 3 at 100-149, 4 at 150-199.
    // Since 2026-12-24 (Carter: "3 until 200 4 until 300 etc"): 2 plus one per
    // 100 lists — 2 under 100, 3 at 100-199, 4 at 200-299.
    // Later that day, at 258 lists (Carter: "Make it 3 now then when we're 300+
    // go to 4"): 3 until 300, then one more per 100 — 4 at 300-399, 5 at 400.
    // Since 2026-12-26, at 336 lists (Carter: "Lower it to 3"): 3 until 400, then one
    // more per 100 — 4 at 400-499, 5 at 500.
    // m is HALF of that since 2026-12-24 (Carter: "push falcons flight higher
    // maybe adjust the formulas a tiny bit", then "let's do half"): three lists,
    // all #1, sat at #38; now #21. Eejanaika (13 lists) passes VelociCoaster.
    // Since 2027-01-01, just past 500 lists (Carter: "2 for 0-200. 3 for 200-400. 4 for
    // 400-600. Etc"), then the same day "switch it to square root": the square root of the
    // lists, over 5, rounded down, never under 2 — 4 at 400, 5 at 625, 6 at 900, 10 at 2,500.
    var MIN = Math.max(2, Math.floor(Math.sqrt(ws.length) / 5));
    var cnts = Object.keys(t).map(function (k) { return t[k].n; }).filter(function (n) { return n >= MIN; })
      .sort(function (a, b) { return a - b; });
    var med = cnts.length ? cnts[Math.floor((cnts.length - 1) / 2)] : 4;
    var C = mean(all), m = Math.max(0.25, med / 16) / 2 * mean(ws);
    Object.keys(t).forEach(function (k) {
      // The lowest 10% of a ride's scores are dropped: 1 from 10 lists, 2 from
      // 20 and so on (Carter, 2026-12-23: Voyage, eight #1s on 24 lists, sat at
      // #23 over a few near-bottom places). It was 5% from 2026-12-09.
      var x = t[k], v = x.sc.slice().sort(function (a, b) { return a[0] - b[0]; }).slice(Math.floor(x.n / 10));
      var sw = 0, ww = 0; v.forEach(function (p) { sw += p[0] * p[1]; ww += p[1]; });
      x.score = (sw + m * C) / (ww + m); delete x.sc;
    });
    // Ties by more lists, then name, so a Global # is the same everywhere.
    // A racing pair takes ONE place, its better side's (Carter, 2026-11-02:
    // "just show the highest rank of the 2 in lists. Then you open and see
    // both"): the lower side gets the same number, .under its partner, and is
    // left out of lists; the leader carries .sides, best first.
    // Unless the sides sit 10 or more places apart: then each is its own row
    // (Carter, 2026-12-24, over Battlestar Galactica's Human and Cylon).
    var fam = racingFamilies(Object.keys(byId).map(function (id) { return byId[id]; })), lead = {}, at = {}, n = 0, units = [];
    Object.keys(t).filter(function (k) { return t[k].n >= MIN; })
      .sort(function (a, b) { var x = t[a], y = t[b]; return y.score - x.score || y.n - x.n || x.name.localeCompare(y.name); })
      .forEach(function (k, i) {
        var f = fam[k]; at[k] = i;
        if (f && lead[f.key] && i - at[lead[f.key]] < 10) { var L = t[lead[f.key]]; t[k].under = lead[f.key]; L.sides.push(k); return; }
        units.push(k);
        if (f) { lead[f.key] = k; t[k].sides = [k]; t[k].race = f.name; }
      });
    // Since 2026-12-05 (Carter: "make it say 25-26"), each side holds its own
    // place, one after the other: the row reads 25–26 (.to), the open panel
    // #25 and #26, and the next ride is 27.
    units.forEach(function (k) {
      t[k].pos = ++n;
      (t[k].sides || []).slice(1).forEach(function (s) { t[s].pos = ++n; });
      if (t[k].sides && t[k].sides.length > 1) t[k].to = n;
    });
    // Sides with rows of their own: opening either still shows them all
    // (Carter, same day: "when you click it you can see both").
    var kin = {};
    Object.keys(lead).length && Object.keys(t).forEach(function (k) { if (t[k].pos && fam[k]) (kin[fam[k].key] = kin[fam[k].key] || []).push(k); });
    Object.keys(kin).forEach(function (f) {
      var ks = kin[f]; if (ks.length < 2 || ks.filter(function (k) { return !t[k].under; }).length < 2) return;
      ks.sort(function (a, b) { return t[a].pos - t[b].pos; });
      ks.forEach(function (k) { t[k].apart = ks; });
    });
    // Not a ride: how many lists a Global place takes, for the "2+" wording.
    Object.defineProperty(t, "min", { value: MIN, enumerable: false });
    return t;
  }
  // Racing and dueling pairs: two tracks named "X (Left)" / "X (Right)" at the
  // same park. The same rule as rankings.html's addRacers (numbered suffixes,
  // commas are not pairs). The old and new versions of a rebuilt coaster (`ver`) are one too
  // (Carter, 2026-12-31: "just show New/old as a racing pair. And same rule group them together
  // unless they're far far apart"). id -> {key, name, ids, side}.
  function racingFamilies(coasters) {
    var fams = {}, out = {};
    (coasters || []).forEach(function (c) {
      var m = c && /^(.*?)\s*\(([^)]+)\)\s*$/.exec(c.name || "");
      if (!m || !c.park) return;
      var side = m[2].trim();
      if (/^unknown$/i.test(m[1])) return;   // two unnamed rides, not two sides
      // A year in the brackets marks a rebuild, not a side (Carter, 2026-12-10:
      // "Runaway Train (2006-2015)").
      if (/^\d+$/.test(side) || side.indexOf(",") >= 0 || /^(old|new)\b/i.test(side) || /\b(1[89]|20)\d\d\b/.test(side)) return;
      var k = c.park + "\u0000" + m[1].toLowerCase();
      (fams[k] = fams[k] || { key: k, name: m[1], ids: [] }).ids.push([c.id, side]);
    });
    (coasters || []).forEach(function (c) {
      if (!c || !c.ver) return;
      var k = c.park + "\u0000v" + c.ver, f = fams[k] = fams[k] || { key: k, name: "", ids: [] }, now = c.id === c.ver;
      f.ids.push([c.id, now ? "New" : "Old"]);
      if (now) f.name = c.name;
    });
    Object.keys(fams).forEach(function (k) {
      var f = fams[k]; if (f.ids.length < 2) return;
      f.ids.forEach(function (p) { out[p[0]] = { key: k, name: f.name, side: p[1], ids: f.ids.map(function (q) { return q[0]; }) }; });
    });
    return out;
  }
  // The open panel of a Global row that stands for a racing pair: each side
  // under its own name, with its score and who put it where.
  function racingWho(g, glob, byId, meSlug) {
    var sides = g && (g.apart || g.sides);
    if (!sides || sides.length < 2) return null;
    var fam = racingFamilies(sides.map(function (k) { return byId[k]; }).filter(Boolean));
    return sides.map(function (k) {
      var x = glob[k], c = byId[k] || {}, f = fam[k];
      return '<div class="wside" style="font-weight:700;margin:10px 0 2px">' + (x.pos ? '<span style="color:var(--accent2)">#' + x.pos + '</span> ' : '') + searchEsc(f ? f.side : c.name || "")
        + ' <span style="color:var(--muted);font-weight:600">&middot; ' + scoreText(x.score) + '</span></div>'
        + whoByPlace(x.who, meSlug);
    }).join("");
  }
  // The same row's stats: each side's under its own name (Carter, 2026-12-24:
  // "it's unclear what the stats are for"), or once, headed "Both sides", when
  // they match. `one(c)` draws a coaster's facts. Null for a lone coaster.
  function pairFacts(g, byId, one) {
    var sides = (g && (g.apart || g.sides) || []).map(function (k) { return byId[k]; }).filter(Boolean);
    if (sides.length < 2) return null;
    var fam = racingFamilies(sides), KS = ["type", "manu", "model", "h", "s", "l", "inv", "dur", "yr", "opened", "closed"];
    var same = sides.every(function (c) { return KS.every(function (k) { return (c[k] == null ? null : c[k]) === (sides[0][k] == null ? null : sides[0][k]); }); });
    var head = function (t, first) { return '<div class="wside" style="font-weight:700;margin:' + (first ? 2 : 14) + 'px 0 2px">' + searchEsc(t) + '</div>'; };
    return '<div class="rsides">' + (same ? head(sides.length > 2 ? "All sides" : "Both sides", true) + one(sides[0])
      : sides.map(function (c, i) { return head(fam[c.id] ? fam[c.id].side : c.name, !i) + one(c); }).join("")) + '</div>';
  }
  // "97.5": one decimal, because the top of the list sits within a point or two.
  // Home's arrow beside a Global place: up, down or new since the snapshot
  // week. The change ("+2 since last week") shows on hover, or on a tap on a
  // phone (index.html opens and closes it). Nothing when the ride held its
  // place or there is no snapshot yet.
  function moveMark(g, since) {
    if (!since || !g || g.prev == null) return "";
    var d = g.prev ? g.prev - g.pos : null;
    if (d === 0) return "";
    var wk = "in the last week";   // the copy from seven days ago (Carter, 2026-12-07)
    var t = d === null ? "New " + wk : (d > 0 ? "+" : "−") + Math.abs(d) + " " + wk;
    var cls = d === null ? "nw" : d > 0 ? "up" : "dn";
    var mark = d === null ? "★" : d > 0 ? "▲" : "▼";
    return '<span class="gmv ' + cls + '" role="button" tabindex="0" aria-label="' + t + '">' + mark + '<span class="gmvtip" aria-hidden="true">' + t + '</span></span>';
  }
  // A tap on an arrow opens its bubble without following the row's link or
  // opening the row; a tap anywhere else closes it. Capture phase, so it runs
  // before the row's own handlers (Home's Global top 10, /rankings' Global list).
  (function () {
    function closeAll(except) {
      Array.prototype.forEach.call(document.querySelectorAll(".gmv.open"), function (m) { if (m !== except) m.classList.remove("open"); });
    }
    document.addEventListener("click", function (e) {
      var m = e.target.closest && e.target.closest(".gmv");
      if (!m) { closeAll(null); return; }
      e.preventDefault(); e.stopPropagation(); closeAll(m); m.classList.toggle("open");
    }, true);
    document.addEventListener("keydown", function (e) {
      var m = e.target.closest && e.target.closest(".gmv");
      if (!m || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault(); e.stopPropagation(); closeAll(m); m.classList.toggle("open");
    }, true);
  })();
  function scoreText(v) { return (Math.round(v * 10) / 10).toFixed(1); }
  function globalTally() {
    if (!globalTallyP) globalTallyP = Promise.all([fetchCoasters(), fetchAllRankings(), fetchSummary(), fetchRankSnapshot(), loadFriends()]).then(function (r) {
      var byId = {}, cr = {};
      (r[0].coasters || []).forEach(function (c) { byId[c.id] = c; });
      (r[2] || []).forEach(function (u) { cr[u.slug] = u.credits || 0; });
      var t = globalScores(r[1] || [], cr, byId), snap = r[3];
      // Where each ride stood at Monday's snapshot (worker.js weeklyRankSnapshot),
      // worked out with the same formula, for Home's arrows (Carter, 2026-11-27:
      // "'+1' '-2' or whatever since last week"). t.since is that week; a ride
      // with a place now and none then has prev 0.
      if (snap && snap.rankings) {
        try {
          var p = globalScores(snap.rankings, snap.credits || {}, byId);
          Object.keys(t).forEach(function (k) { if (t[k].pos) t[k].prev = (p[k] && p[k].pos) || 0; });
          Object.defineProperty(t, "since", { value: snap.week, enumerable: false });
        } catch (e) {}
      } else if (snap && snap.positions) {
        // A hand-entered baseline of places (migrations/267): {coaster id: place}.
        // Partial: a ride it does not name gets no arrow rather than "new".
        var pk = {};
        Object.keys(snap.positions).forEach(function (id) { var c = byId[id]; if (c) pk[rideKey(c)] = snap.positions[id]; });
        Object.keys(t).forEach(function (k) { if (!t[k].pos) return; if (pk[k] != null) t[k].prev = pk[k]; else if (!snap.partial) t[k].prev = 0; });
        Object.defineProperty(t, "since", { value: snap.week, enumerable: false });
      }
      return t;
    }).catch(function () { return {}; });
    return globalTallyP;
  }
  // Home's Global top ten: the model after the park (Carter, 2026-11-24:
  // "take out height / speed / year and replace them with model"); the maker
  // when there is no model, nothing when neither is known.
  function signStats(c) {
    var m = maker(c);
    return m ? '<span class="sg"><span class="sgi">' + searchEsc(m) + '</span></span>' : "";
  }

  // The photo card: any one of these coasters at random, wherever it ranks or
  // if it doesn't (Carter, 2026-12-24: "truly random could be fun even if it's a
  // lower ranked one"). Up to twelve are asked for until one has a photo, then the
  // card goes. On maker, model, category and location pages. Its frame is held meanwhile so the list does not jump.
  function spotlight(wrap, cs, opts){
    // opts.tag / opts.line (/stats): "#1 Most ridden" in place of the Global rank, and
    // a few words after the park.
    opts=opts||{};
    if(!wrap) return;
    wrap.innerHTML='<a class="spot"></a><p class="spotcred"></p>';
    var el=wrap.firstChild, esc=searchEsc, seen={}, list=[], again=false;
    function shuffle(a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)), t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
    wrap.hidden=false;
    Promise.all([globalTally(), you().catch(function(){ return null; })]).then(function(r){
      var g=r[0]||{}, Y=r[1];
      // A moved ride once, as its home row when that is on the page.
      cs.slice().sort(function(a,b){ return (rideKey(b)==b.id)-(rideKey(a)==a.id); }).forEach(function(c){
        var k=rideKey(c); if(seen[k]) return; seen[k]=1;
        list.push({ c:c, k:k, pos:(g[k]&&g[k].pos)||null });
      });
      var order=shuffle(list).slice(0,12);
      (function tryAt(n){
        if(n>=order.length){ wrap.hidden=true; return; }
        var x=order[n], c=x.c;
        fetch('/api/coaster-photo?many=1&id='+c.id).then(function(q){ return q.ok?q.json():null; }).then(function(j){
          // The card is wide: Carter's pick, else the first wide photo, else the first.
          var ps=(j&&j.photos)||[], p0=(j&&j.picked&&ps[0]) || ps.filter(function(q){ return q.width && q.height && q.width>=q.height; })[0] || ps[0];
          if(!p0) return miss();
          // One coaster only (/stats): its other wide photos follow. Its one photo not loading took
          // the whole card away (Carter, 2026-12-28: "I liked the hulk picture here").
          var tries=[p0].concat(order.length>1?[]:ps.filter(function(q){ return q!==p0 && q.width>=q.height; }).slice(0,3)), done=false;
          (function photoAt(pi){
          if(done) return;
          var p=tries[pi]; if(!p) return miss();
          // The same sizes to fall back through as Home's card, and a small one for a
          // slow signal. A photo slower than 8 seconds is still used if it gets there first.
          var steps=[photoSize(p.thumb||p.url,1280), photoSize(p.thumb||p.url,960), photoSize(p.thumb||p.url,500), p.thumb, p.url]
            .filter(function(v,i,a){ return v && a.indexOf(v)===i; }), si=0;
          (function next(){
            if(done) return;
            if(si>=steps.length) return photoAt(pi+1);
            var u=steps[si++], img=new Image(), on=true, go=function(){ if(on){ on=false; clearTimeout(timer); next(); } }, timer=setTimeout(go, 8000);
            img.alt=''; img.referrerPolicy='no-referrer';
            img.onerror=go;
            img.onload=function(){
              clearTimeout(timer); if(done) return; done=true; on=false; wrap.hidden=false;
              var my=Y && Y.rank && (Y.rank[c.id]||Y.rank[x.k]);
              el.href=coasterHref(c);
              el.innerHTML=(opts.tag ? '<span class="sno">#1<small>'+esc(opts.tag)+'</small></span>'
                : x.pos ? '<span class="sno">#'+x.pos+'<small>Global'+(my?' \u00b7 your #'+my:'')+'</small></span>' : '')
                +'<span class="stx"><b>'+esc(c.name)+'</b><span>'+esc(parkName(c.park)+(opts.line?' \u00b7 '+opts.line:''))+'</span></span>';
              el.insertBefore(img, el.firstChild);
              wrap.lastChild.innerHTML=photoCredit(p,40);
            };
            img.src=u;
          })();
          })(0);
        }).catch(miss);
        // The only coaster gets one more go, a few seconds on.
        function miss(){ if(order.length===1 && !again){ again=true; setTimeout(function(){ tryAt(0); }, 4000); } else tryAt(n+1); }
      })(0);
    }).catch(function(){ wrap.hidden=true; });
  }
  function rankSection(el, cs, opts) {
    if (!el) return;
    opts = opts || {};
    var E = searchEsc, st = { view: null, rank: null, known: false, glob: null, rows: {} };
    var chev = '<svg class="chev" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" '
      + 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    el.classList.add("ranksec");
    // Ten, then "Show all N" — a state can have a hundred ranked rides.
    // opts.fold: fewer, where the list is not the page (the database pages: 5).
    var FOLD = opts.fold || 10;
    function cut(a) { return st.all ? a : a.slice(0, FOLD); }
    // opts.moreHref (Home's Global top ten, 2026-10-02): the rest is a page
    // of its own, so link there rather than unfolding hundreds in place.
    function more(n) {
      if (opts.moreHref) return '<p class="rnone"><a class="rfull" href="' + E(opts.moreHref) + '">Full rankings &rarr;</a></p>';
      return n > FOLD ? '<p class="rnone"><a class="rmore" href="#">' + (st.all ? "Show fewer" : "Show all " + n) + '</a></p>' : '';
    }
    // "Global #42" over its score, on the right of a Mine row, as /rankings has
    // it (Carter, 2026-12-22: "should we put global number on the right?").
    var byKey = {};
    cs.forEach(function (c) { byKey[c.id] = rideKey(c); });
    function globPlace(id) {
      var g = st.glob && st.glob !== "loading" && st.glob[byKey[id]];
      return g && g.pos ? "<b>Global #" + g.pos + '</b><span class="gy">' + scoreText(g.score) + "</span>" : "";
    }
    function draw() {
      if (!st.known) return;
      var R = st.rank;
      var mine = R ? cs.filter(function (c) { return R[c.id]; }).sort(function (a, b) { return R[a.id] - R[b.id]; }) : [];
      // Global first (Carter, 2026-10-01: "is it good?" before "where's mine").
      if (!st.view) st.view = "global";
      // Mine shows each ride's Global place too, so either view needs it; Mine's
      // cells are filled in place, so a row opened meanwhile stays open.
      if (!st.glob && (st.view === "global" || mine.length)) {
        st.glob = "loading";
        globalTally().then(function (t) {
          st.glob = t;
          if (st.view === "global") { draw(); return; }
          el.querySelectorAll(".gmeta[data-g]").forEach(function (x) { x.innerHTML = globPlace(x.getAttribute("data-g")); });
        });
      }
      // No switch at all signed out: no Mine to switch to (home critique,
      // 2026-11-17), and a lone "Global" pill looked tappable (2026-12-21).
      var sw = st.me ? '<span class="rsw"><a data-rv="global"' + (st.view === "global" ? ' class="on"' : '') + '>Global</a>'
        + '<a data-rv="mine"' + (st.view === "mine" ? ' class="on"' : '') + '>Mine</a></span>' : '';
      var body;
      // Home paints last time's rows before this runs (data-saved): they stay until there
      // is something better than "Loading".
      if (el.dataset.saved && st.view === "global" && st.glob === "loading") return;
      delete el.dataset.saved;
      if (st.view === "mine") {
        body = mine.length ? '<div class="panel">' + cut(mine).map(function (c) {
          return '<a class="crow" data-cid="' + c.id + '" href="' + E(coasterHref(c)) + '"><span class="rk fl"><span class="rn">' + R[c.id] + '</span>' + (opts.flags === false ? '' : flagFor(c)) + '</span>'
            + '<span class="two"><span class="cn">' + E(c.name) + bonusTag(c) + '</span><span class="pk">' + ctxLinks(c, "place") + (opts.sign ? signStats(c) : '') + '</span></span>'
            // The maker when there is no model (Carter, 2026-12-02).
            + (opts.model !== false && maker(c) ? '<span class="md">' + E(maker(c)) + '</span>' : '')
            + '<span class="gmeta" data-g="' + c.id + '">' + globPlace(c.id) + '</span></a>';
        }).join("") + '</div>' + more(mine.length)
          : '<p class="rnone">' + (R ? "You haven’t ranked any of these yet." : "Sign in to see where these sit in your rankings.") + '</p>';
      } else if (st.glob === "loading") {
        body = '<p class="rnone">Loading&hellip;</p>';
      } else {
        var seen = {}, rows = [], one = 0, low = [], csById = {};
        cs.forEach(function (c) { csById[c.id] = c; });
        cs.forEach(function (c) {
          var k = rideKey(c); if (seen[k]) return; seen[k] = 1;
          // A relocated ride is shown as its home, the row running now (Quimera
          // at Aztlán is All American Triple Loop at Indiana Beach: Carter,
          // 2026-12-01), when the home is in this list.
          if (csById[k]) c = csById[k];
          var g = st.glob[k]; if (!g) return;
          // No Global place (fewer lists than the bar, st.glob.min, which rises
          // with the site: 3 from 41 lists): left out. Testing n < 2 let rides
          // on exactly 2 lists in with no place, and their undefined pos broke
          // the sort, so Home's top 10 showed #1, #2, #3, #14... (2026-12-01).
          if (!g.pos) { one++; low.push({ c: c, n: g.n, score: g.score, who: g.who, g: g }); return; }
          if (g.under) return;   // the pair's other side: shown inside its row
          rows.push({ c: c, n: g.n, score: g.score, who: g.who, pos: g.pos, g: g });
        });
        rows.sort(function (a, b) { return a.pos - b.pos; });
        st.rows = {};
        body = (rows.length ? '<div class="panel">' + cut(rows).map(function (r, i) {
          var c = r.c, me = R && R[c.id]; st.rows[c.id] = r;
          return '<a class="crow g" data-gid="' + c.id + '" href="' + E(coasterHref(c)) + '"><span class="rk fl"><span class="rn' + (r.g.to ? ' rng' : '') + '">' + r.pos + (r.g.to ? '&ndash;' + r.g.to : '') + '</span>' + (opts.flags === false ? '' : flagFor(c)) + '</span>'
            + '<span class="two"><span class="cn">' + E((r.g.sides && r.g.sides.length > 1 && r.g.race) || c.name) + bonusTag(c) + '</span><span class="pk">' + ctxLinks(c, "place") + (opts.sign ? signStats(c) : '') + '</span></span>'
            // The model too, as /rankings' Global list shows it (2026-09-28).
            // The maker when there is no model (Carter, 2026-12-02).
            + (opts.model !== false && maker(c) ? '<span class="md">' + E(maker(c)) + '</span>' : '')
            // Two lines, never three (Carter, 2026-10-02): the average in the
            // accent, and under it in grey "your #3" when you have ranked it —
            // on every Global list, every width (Carter, same day) — else how
            // many lists (Home's card leaves that out: opts.lists false).
            // Up or down since last week, just before the score (Carter,
            // 2026-11-28: "flip score numbers and up/down arrows"; it sat after
            // it from 2026-11-27), inside the score's line so it sits right beside it.
            + '<span class="gmeta"><b>'
            + (opts.moves && st.glob.since && moveMark(r.g, st.glob.since) ? '<span class="pmv">' + moveMark(r.g, st.glob.since) + '</span>' : '') + '<span title="Global score, out of 100">' + scoreText(r.score) + '</span></b>'
            + (me ? '<span class="gy">your #' + me + '</span>' : (opts.lists === false ? '' : r.n + ' lists'))
            + '</span>'
            + chev + '</a>';
        }).join("") + '</div>' + more(rows.length) : low.length && !opts.moreHref ? '' : '<p class="rnone">No Global places here yet: a coaster needs to be on ' + ((st.glob && st.glob.min) || 2) + ' riders’ lists. <a href="/how-rankings-work">Ranking methodology</a></p>')
          // Rides ranked but short of the bar for a Global place (st.glob.min,
          // 3 at 60+ lists), not "only one list" (Carter, 2026-12-01).
          + (one && !opts.moreHref ? lowList() : '');
        // Rides short of the bar, listed rather than only counted (Carter,
        // 2026-12-09, Colombia: "Can we see list here like we do at other
        // spots"): no place number, by score, plain links to the coaster.
        function lowList() {
          var bar = (st.glob && st.glob.min) || 2;
          low.sort(function (a, b) { return b.score - a.score || b.n - a.n; });
          return '<p class="rnone">' + (rows.length ? one + ' more, on fewer than ' + bar + ' lists:' : (low.length === 1 ? 'Ranked on' : 'These are ranked on') + ' fewer than ' + bar + ' lists, so no Global place yet:') + '</p>'
            + '<div class="panel rlow">' + (st.allLow ? low : low.slice(0, FOLD)).map(function (r) {
              // Opens in place like the ranked rows above (Carter, 2026-12-10).
              var c = r.c, me = R && R[c.id]; st.rows[c.id] = r;
              return '<a class="crow g" data-gid="' + c.id + '" href="' + E(coasterHref(c)) + '"><span class="rk fl"><span class="rn">&ndash;</span>' + (opts.flags === false ? '' : flagFor(c)) + '</span>'
                + '<span class="two"><span class="cn">' + E(c.name) + bonusTag(c) + '</span><span class="pk">' + ctxLinks(c, "place") + '</span></span>'
                + (opts.model !== false && maker(c) ? '<span class="md">' + E(maker(c)) + '</span>' : '')
                + '<span class="gmeta"><b></b>' + (me ? '<span class="gy">your #' + me + '</span>' : r.n + (r.n === 1 ? ' list' : ' lists')) + '</span>' + chev + '</a>';
            }).join("") + '</div>'
            + (low.length > FOLD ? '<p class="rnone"><a class="rlowmore" href="#">' + (st.allLow ? "Show fewer" : "Show all " + low.length) + '</a></p>' : '');
        }
      }
      el.innerHTML = '<div class="sect rhead"><span>' + E(opts.title ? opts.title(st.view) : "Rankings") + '</span>' + sw + '</div>' + body;
      Array.prototype.forEach.call(el.querySelectorAll("[data-rv]"), function (a) {
        a.onclick = function (e) { e.preventDefault(); st.view = a.getAttribute("data-rv"); st.all = false; draw(); };
      });
      var mo = el.querySelector(".rmore");
      if (mo) mo.onclick = function (e) { e.preventDefault(); st.all = !st.all; draw(); };
      var lm = el.querySelector(".rlowmore");
      if (lm) lm.onclick = function (e) { e.preventDefault(); st.allLow = !st.allLow; draw(); };
    }
    // A Global row opens in place like every other coaster row, one at a time;
    // taps inside the open panel are openableCoasters' (links go, else close).
    el.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
      if (e.target.closest(".cx")) return;
      var row = e.target.closest("a.crow.g"); if (!row) return;
      var nx = row.nextElementSibling, isOpen = !!(nx && nx.classList.contains("cx"));
      if (isOpen && e.target.closest(".cn")) return;
      e.preventDefault();
      var go = isOpen && e.target.closest("[data-href]");
      if (go) { location.href = go.getAttribute("data-href"); return; }
      stayPut(function () { return row; }, function () {
        Array.prototype.forEach.call(el.querySelectorAll(".cx"), function (o) {
          var pr = o.previousElementSibling; if (pr) pr.classList.remove("open"); o.parentNode.removeChild(o);
        });
      });
      if (isOpen) return;
      var r = st.rows[row.getAttribute("data-gid")]; if (!r) return;
      var box = document.createElement("div"); box.className = "cx";
      var byId = {}; cs.forEach(function (c) { byId[c.id] = c; });
      // Stats, then who ranked it where, the photo beside them (above them on
      // a phone): the same as an opened row on /rankings (Carter, 2026-11-24).
      box.innerHTML = '<p class="facts none">Loading&hellip;</p>';
      row.classList.add("open"); row.parentNode.insertBefore(box, row.nextSibling);
      // Your ranking, first ridden and the maker/model counts too, as every
      // other opened coaster has them (Carter, 2026-11-26).
      Promise.all([fetchCoasters().catch(function () { return null; }), you().catch(function () { return null; })]).then(function (rr) {
        var one = function (c) {
          var yl = youLines(c, (rr[0] && rr[0].coasters) || cs, rr[1], true, null, true);
          return coasterFacts(c, yl.extra, '<a class="go" href="' + E(coasterHref(c)) + '">Coaster page &rarr;</a>', yl.among);
        };
        box.innerHTML = (pairFacts(r.g, byId, one) || one(r.c))
          + '<div class="whol"><p class="lbl">Ranked by</p>' + (racingWho(r.g, st.glob, byId, st.me) || whoByPlace(r.who, st.me)) + '</div>';
        photoInto(box, r.c.id, { cls: "cxphoto", w: cxW(), first: true });
        povInto(box, r.c.id);
      });
    });
    // Park · place beside each name, as /rankings reads.
    var parks = {};
    function ctx(c) { var r = regionOf(c, parks); return [c.park, r].filter(Boolean).join(" \u00b7 "); }
    Promise.all([you().catch(function () { return null; }), fetchParks().catch(function () { return {}; }),
                 fetchUsers().catch(function () { return null; })]).then(function (r) {
      st.rank = r[0] ? r[0].rank : null; st.me = r[0] ? r[0].slug : null; parks = r[1] || {};
    }).then(function () { st.known = true; draw(); });
  }

  // Who put a ride where, one line per place: "#1  Firepheonix, Keltan,
  // Tyler" (Carter, 2026-10-04: fourteen chips were a wall now that so many
  // riders rank). Each name goes to that rider's list; you are in bold.
  if (typeof document !== "undefined") document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".wrest .wmore");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    // "+80 more riders": the whole list in place of the short one, and back.
    var open = b.getAttribute("aria-expanded") !== "true", g = b.closest(".wbox").querySelectorAll(".wplaces");
    g[g.length - 1].hidden = !open; if (g.length > 1) g[0].hidden = open;
    b.setAttribute("aria-expanded", String(open)); b.textContent = open ? "Show fewer" : b.getAttribute("data-t");
  }, true);
  // "10 riders" at one place in that opened list: their names under it, and away again.
  if (typeof document !== "undefined") document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".wpl .wnr");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var open = b.getAttribute("aria-expanded") !== "true";
    b.setAttribute("aria-expanded", String(open)); b.nextElementSibling.hidden = !open;
  }, true);
  // Who you follow, for the Ranked by lists below: loaded once per page as
  // soon as app.js knows who is signed in (and waited for by globalTally, which
  // most of those lists already wait on). Empty signed out.
  var FRIEND_SET = {}, friendsP = null;
  function loadFriends() {
    if (!friendsP) friendsP = me().then(function (a) {
      return a && a.slug ? follows(a.slug).then(function (j) {
        ((j && j.following) || []).forEach(function (f) { if (f && f.slug) FRIEND_SET[f.slug] = 1; });
      }) : null;
    }).catch(function () {});
    return friendsP;
  }
  // One line per place, you (bold) and the riders you follow by name (Carter,
  // 2026-12-01: "always show your friends but no other riders").
  function whoByPlace(who, meSlug) {
    var E = searchEsc, by = {};
    (who || []).forEach(function (w) { (by[w.pos] = by[w.pos] || []).push(w); });
    var link = function (w) {
      return '<a href="' + E(userPageHref(w.slug, "rankings")) + '"' + (w.slug === meSlug ? ' class="me"' : '') + '>'
        + (w.slug === meSlug ? 'You' : E(w.name || w.slug)) + '</a>';
    };
    var mine = function (w) { return w.slug === meSlug || !!FRIEND_SET[w.slug]; };
    // Each place with the riders who gave it, you first, then friends.
    // `count`: you and your friends by name, everyone else a thin grey "+8 riders" (or "1 rider")
    // that opens to their names (Carter, 2026-12-27: "it says You in black maybe bold then in
    // thin grey +8 riders").
    var places = function (keep, count) {
      return Object.keys(by).map(Number).sort(function (a, b) { return a - b; }).map(function (p) {
        var list = by[p].filter(keep).sort(function (a, b) {
          return (b.slug === meSlug) - (a.slug === meSlug) || mine(b) - mine(a) || String(a.name).localeCompare(String(b.name)); });
        var others = count ? list.filter(function (w) { return !mine(w); }) : [], names = (count ? list.filter(mine) : list).map(link).join(', ');
        if (others.length) names += (names ? ' ' : '') + '<button type="button" class="wnr" aria-expanded="false">' + (names ? '+' : '') + others.length + ' rider' + (others.length === 1 ? '' : 's')
          + '</button><span class="wns" hidden>' + others.map(link).join(', ') + '</span>';
        return list.length ? '<div class="wpl"><b>#' + p + '</b><span>' + names + '</span></div>' : '';
      }).filter(Boolean);
    };
    // You and your friends, then everyone else as one count that opens the whole
    // list (Carter, 2026-12-26: "it's getting really busy with a lot of people on
    // the site"). Five or fewer in all need no such button: every place shows, still with
    // names only for you and riders you follow (Carter, 2026-12-28).
    var any = function () { return true; }, rest = (who || []).filter(function (w) { return !mine(w); }).length;
    if (!rest || (who || []).length <= 5) return whoGrid(places(any, true), false);
    var short = places(mine), t = (short.length ? '+' + rest + ' more' : rest) + ' rider' + (rest === 1 ? '' : 's');
    return '<div class="wbox">' + (short.length ? whoGrid(short, false) : '') + whoGrid(places(any, true), true)
      + '<p class="wrest"><button type="button" class="wmore" aria-expanded="false" data-t="' + t + '">' + t + '</button></p></div>';
  }
  function whoGrid(lines, hidden) {
    // Columns only once the list is long (two at most for the opened one, which
    // names everyone), as the follower lists do (Carter,
    // 2026-12-02): up to 8 places one column, 9-16 two, 17+ three.
    var n = lines.length, cols = n > 16 && !hidden ? ' cols3' : n > 8 ? ' cols2' : '';
    // Down each column, then the next (Carter, 2026-12-02); the rows for two
    // and three columns both, since CSS picks two in a narrow spot.
    return '<div class="wplaces' + cols + '"' + (hidden ? ' hidden' : '') + ' style="--r2:' + Math.ceil(n / 2) + ';--r3:' + Math.ceil(n / 3) + '">' + lines.join('') + '</div>';
  }

  // The footer's contributor links: Add new for anyone signed in (adding a
  // coaster is open to riders), Edit and QC for admins only. Everyone else's
  // footer is just the ways around the site.
  // The ft · m switch, on every page's footer (Carter, 2026-12-01).
  function footerUnits() {
    var fi = document.querySelector("footer.site .foot-inner");
    if (fi && !fi.querySelector(".unitsw")) fi.insertAdjacentHTML("beforeend", '<div class="footunits">Units ' + unitsSwitch() + '</div>');
  }
  // ---- The phone apps: store badges and a one-time popup (2026-12-21) -------
  // Carter: "Store badges in the footer and on /welcome ... and set up app
  // store/google play popups". The apps are this site in a shell, so none of
  // this shows inside them. A store with no link (null) shows nothing. Google
  // Play went on 2026-12-21, while still in testing (Carter: "push google
  // play button now - should work to beta").
  // iPhone Safari gets Apple's own Smart App Banner (the apple-itunes-app meta
  // tag in each page's head), so the popup below is for Android and for the
  // other iPhone browsers, which ignore that tag.
  var STORE = {
    ios: "https://apps.apple.com/app/id6828920930",
    android: "https://play.google.com/store/apps/details?id=org.coasterhub.app"
  };
  function storeLinks() {
    return { ios: STORE.ios, android: STORE.android };
  }
  function storeBadges() {
    var l = storeLinks(), h = "";
    if (l.ios) h += '<a class="storebadge" href="' + l.ios + '" rel="noopener"><img src="/badge-app-store.svg" alt="Download on the App Store" width="120" height="40"></a>';
    if (l.android) h += '<a class="storebadge" href="' + l.android + '" rel="noopener"><img src="/badge-google-play.svg" alt="Get it on Google Play" width="135" height="40"></a>';
    return h ? '<div class="storebadges">' + h + '</div>' : "";
  }
  function footerStores() {
    if (inApp()) return;
    var fi = document.querySelector("footer.site .foot-inner");
    if (fi && !fi.querySelector(".storebadges")) fi.insertAdjacentHTML("beforeend", storeBadges());
  }
  // Instagram, by the copyright line of every footer (Carter, 2026-12-26). Phones
  // hide the footer, so Home carries it by "Learn about Coaster Hub" as well.
  // Icon only in the footer (Carter, later that day); the name stays on Home's.
  function igLink(name) {
    return '<a class="iglink" href="https://www.instagram.com/coasterhub/" rel="noopener" target="_blank" aria-label="Coaster Hub on Instagram">'
      + '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/></svg>' + (name || "") + '</a>';
  }
  function socialLinks() {
    var c = document.querySelector("footer.site .foot-inner > div");
    if (c && !c.querySelector(".iglink")) c.insertAdjacentHTML("beforeend", igLink());
    var h = document.querySelector(".fbabout");
    if (h && !h.querySelector(".iglink")) h.insertAdjacentHTML("beforeend", igLink("@coasterhub"));
  }
  function storePopup(page) {
    if (inApp() || page === "welcome") return;
    var ua = navigator.userAgent || "";
    var android = /Android/i.test(ua);
    var ios = /iPhone|iPod|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var iosSafari = ios && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua) && !navigator.standalone;
    var url = android ? storeLinks().android : ios && !iosSafari ? storeLinks().ios : null;
    if (!url) return;
    // Once: a close or a tap and it is gone for 60 days.
    try {
      var t = +localStorage.getItem("ch_storepop") || 0;
      if (Date.now() - t < 60 * 864e5) return;
    } catch (e) { return; }
    function done() {
      try { localStorage.setItem("ch_storepop", String(Date.now())); } catch (e) {}
      var el = document.querySelector(".storepop");
      if (el) el.remove();
    }
    setTimeout(function () {
      if (document.querySelector(".storepop")) return;
      var d = document.createElement("div");
      d.className = "storepop";
      d.setAttribute("role", "dialog");
      d.setAttribute("aria-label", "Get the Coaster Hub app");
      d.innerHTML = '<img class="storepop-ic" src="/icon-192.png" alt="" width="44" height="44">'
        + '<div class="storepop-t"><b>Coaster Hub app</b><span>' + (android ? "Free on Google Play" : "Free on the App Store") + '</span></div>'
        + '<a class="btn storepop-go" href="' + url + '" rel="noopener">Get</a>'
        + '<button type="button" class="storepop-x" aria-label="Close">&times;</button>';
      d.querySelector(".storepop-go").addEventListener("click", done);
      d.querySelector(".storepop-x").addEventListener("click", done);
      document.body.appendChild(d);
    }, 2500);
  }
  function footerContrib() {
    var el = document.querySelector("footer.site [data-contrib]");
    if (!el) return;
    me().then(function (a) {
      if (!a) return;
      var l = [['/add', 'Add new']];
      if (a.admin) l.push(['/edit', 'Edit'], ['/qc', 'QC']);
      el.innerHTML = l.map(function (x) { return ' &nbsp;&middot;&nbsp; <a href="' + x[0] + '">' + x[1] + '</a>'; }).join("");
      el.hidden = false;
    }).catch(function () {});
  }

  // ---- Search, from every page's header (2026-09-25) -----------------------
  // One box that finds coasters, parks, manufacturers, models, locations and
  // riders — the glue that lets the database side of the site go without a
  // tab of its own (Carter: "yes 1": Home is the hub, search is in the
  // header). Everything it searches is already fetched and cached by the
  // pages (coasters, parks, users), so it costs nothing until it is opened,
  // and then one pass over ~1,500 names per keystroke.
  //
  // Abbreviations work by initials: "B&M" and "bm" find Bolliger & Mabillard,
  // "RMC" Rocky Mountain Construction, "KD" Kings Dominion.
  var SEARCH_KINDS = { park: "Park", event: "Fair", fair: "Fair operator", coaster: "Coaster", maker: "Manufacturer",
                       model: "Model", loc: "Location", rider: "Rider", trip: "Trip" };
  // "event" is a fair with a page of its own, ahead of the operators found by its name
  // (Carter, 2026-12-28: "the fair should show up first here"). A park beats it when it matches better.
  // Order among equally good matches: places before the rides in them.
  var SEARCH_RANK = { event: -1, park: 0, fair: 0, maker: 1, loc: 2, model: 3, rider: 4, coaster: 5, trip: 6 };
  var searchIndex = null;
  function norm(t) {
    return String(t == null ? "" : t).toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/['\u2019]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  }
  function initials(n) {
    var w = n.split(" ").filter(function (x) { return x && !/^(the|of|and|de|du|la|le)$/.test(x); });
    return w.length > 1 ? w.map(function (x) { return x.charAt(0); }).join("") : "";
  }
  function buildSearchIndex() {
    if (searchIndex) return searchIndex;
    searchIndex = Promise.all([
      fetchCoasters().catch(function () { return { coasters: [] }; }),
      fetchParks().catch(function () { return {}; }),
      fetchUsers().catch(function () { return USERS; }),
      // Saved trips (Carter, 2026-12-31). The Worker sends a private one only to the riders on it.
      fetch("/api/trips").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (res) {
      var cs = (res[0] && res[0].coasters) || [], parks = res[1] || {}, users = res[2] || [];
      // `w`: every word the row can be found by — its name plus what places it
      // (a coaster's park, a model's maker, a park's region), so "joker six
      // flags" finds Joker at Six Flags Mexico (Carter, 2026-09-26).
      var out = [], add = function (k, t, sub, href, extra) {
        var n = norm(t);
        out.push({ k: k, t: t, sub: sub, c: (extra && extra.c) || null, h: href, n: n, ini: initials(n), gone: !!(extra && extra.gone), bonus: !!(extra && extra.bonus),
                   was: (extra && extra.was) || null, moved: (extra && extra.moved) || null,
                   w: words(t, extra && extra.ctx).concat(extra && extra.city ? norm(extra.city).split(" ") : []),
                   city: extra && extra.city ? norm(extra.city) : "",
                   slug: extra && extra.slug ? norm(extra.slug).replace(/ /g, "") : "" });
      };
      // ...and the place's initials, which is how people write parks: "sfdk".
      function words(t, ctx) {
        var w = norm(t + " " + (ctx || "")).split(" "), ini = initials(norm(ctx || ""));
        if (ini.length > 1) w.push(ini);
        return w;
      }
      var byId = {};
      cs.forEach(function (c) { byId[c.id] = c; });
      var makers = {}, models = {}, locs = {}, pn = {};
      cs.forEach(function (c) {
        if (c.park) pn[c.park] = (pn[c.park] || 0) + 1;
        var m = String(c.manu || "").trim(), mo = String(c.model || "").trim();
        if (m) makers[m] = (makers[m] || 0) + 1;
        if (m && mo) { var key = m + "\u0000" + mo; (models[key] = models[key] || { m: m, mo: mo, n: 0 }).n++; }
        // A relocated ride is one page, the home's (coaster.html sends an old
        // row there), so the old row's entry goes straight to it and says
        // where the ride is now.
        var home = c.same && c.same !== c.id ? byId[c.same] : null;
        add("coaster", c.name, c.park || "", coasterHref(home || c),
            { c: c, gone: !!c.closed, bonus: !!c.optional, moved: home ? (home.name !== c.name ? home.name + " at " : "") + home.park : null,
              ctx: c.park || "" });
      });
      // Former names find the coaster under its current name, labelled with
      // the one that matched (Carter, 2026-09-26: "the new one comes up with a
      // 'formerly called x' label"). Searched on the old name, shown as the new.
      (((res[0] && res[0].aliases) || [])).forEach(function (a) {
        var c = byId[a.c];
        if (!c || norm(a.n) === norm(c.name)) return;
        // Every alias still FINDS the coaster (an import spelling is how
        // somebody may type it); only a real past name gets the label.
        out.push({ k: "coaster", t: c.name, sub: c.park || "", c: c, h: coasterHref(c), n: norm(a.n),
                   ini: initials(norm(a.n)), gone: !!c.closed, bonus: !!c.optional,
                   was: !a.s && isPastName(a.n, c.name) ? a.n : null, moved: null,
                   w: words(a.n, c.park) });
      });
      // A park's former names find it too, labelled with the one that matched
      // (Carter, 2026-11-30: "six flags st louis should still be former name of
      // mid america adventure" — it was, but only for old links).
      (((res[0] && res[0].parkAliases) || [])).forEach(function (a) {
        if (!a || !a.p || !a.n || !parks[a.p] || norm(a.n) === norm(a.p)) return;
        var r = (parks[a.p] && parks[a.p].region) || "";
        out.push({ k: placeKind(parks[a.p] || {}) === "Fair operator" ? "fair" : "park", t: a.p, sub: placeLine(parks[a.p]), h: parkHref(a.p), n: norm(a.n),
                   ini: initials(norm(a.n)), gone: false, was: parkPastName(a.n, a.p) ? a.n : null, moved: null, w: words(a.n, r) });
      });
      // A fair finds the operators who work it, labelled with the fair (Carter,
      // 2026-12-01: "search 'San Mateo county fair' and get butler amusements").
      // A fair with its coasters by year has a page of its own (fair_lineups);
      // for the rest the operator's page lists its fairs.
      // How many years we have coasters for (Carter, 2026-12-28: "maybe x years tracked").
      var fairPg = {}, fairYr = {};
      (((res[0] && res[0].lineups) || [])).forEach(function (x) {
        if (x && x.f) String(x.y || "").split(", ").forEach(function (p) {
          var r = p.split("-"), y = +r[0], o = fairYr[x.f] = fairYr[x.f] || {};
          for (; y && y <= +(r[1] || r[0]); y++) o[y] = 1;
        });
      });
      (((res[0] && res[0].lineups) || [])).forEach(function (x) {
        if (!x || !x.f || fairPg[x.f] || parks[x.f]) return;
        fairPg[x.f] = 1;
        var yn = Object.keys(fairYr[x.f] || {}).length;
        var at = ((res[0].fairs || []).filter(function (a) { return a.f === x.f && a.w; })[0] || {}).w || "";
        out.push({ k: "event", t: x.f, sub: [at, yn ? yn + " year" + (yn === 1 ? "" : "s") + " tracked" : ""].filter(Boolean).join(" \u00b7 "), h: parkHref(x.f), n: norm(x.f), ini: initials(norm(x.f)),
                   gone: false, was: null, moved: null, w: words(x.f, at) });
      });
      (((res[0] && res[0].fairs) || [])).forEach(function (a) {
        if (!a || !a.p || !a.f || !parks[a.p]) return;
        var r = (parks[a.p] && parks[a.p].region) || "";
        out.push({ k: "fair", t: a.p, sub: r, h: parkHref(a.p), n: norm(a.f), ini: initials(norm(a.f)), gone: false,
                   was: null, runs: a.f, moved: null, w: words(a.f, a.w || "") });
      });
      Object.keys(parks).forEach(function (p) {
        var r = (parks[p] && parks[p].region) || "";
        if (r) locs[r] = (locs[r] || 0) + 1;
        // A travelling show is labelled as one (Carter, 2026-11-30: "fair operator instead of park").
        // The city too (Carter, 2026-12-22: "search for cities too"): "Sandusky"
        // finds Cedar Point, and the row says where it is.
        add(placeKind(parks[p] || {}) === "Fair operator" ? "fair" : "park", p, (+(parks[p] || {}).travel === 2 ? ["Cruise ship", placeLine(parks[p])].filter(Boolean).join(" \u00b7 ") : r && placeLine(parks[p])) || ((pn[p] || 0) + " coasters"), parkHref(p), { ctx: r, city: (parks[p] || {}).city });
      });
      Object.keys(makers).forEach(function (m) { add("maker", m, makers[m] + " coaster" + (makers[m] === 1 ? "" : "s"), makerHref(m)); });
      Object.keys(models).forEach(function (k) { var x = models[k]; add("model", x.mo, x.m + " \u00b7 " + x.n, makerHref(x.m, x.mo), { ctx: x.m }); });
      Object.keys(locs).forEach(function (r) { add("loc", r, locs[r] + " park" + (locs[r] === 1 ? "" : "s"), locationHref(r)); });
      users.forEach(function (u) { if (u && u.slug) add("rider", u.name || u.slug, "@" + u.slug, userPageHref(u.slug, "profile"), { slug: u.slug }); });
      // By its name, or its name and a rider's. Not by park: every trip to Cedar Point would crowd the park's own results.
      var who = {};
      users.forEach(function (u) { if (u && u.slug) who[u.slug] = u.name || u.slug; });
      ((res[3] && res[3].trips) || []).forEach(function (t) {
        var names = (t.riders || []).map(function (s) { return who[s]; }).filter(Boolean), np = (t.parks || []).length;
        add("trip", t.name, [names.slice(0, 3).join(", ") + (names.length > 3 ? " +" + (names.length - 3) : ""), np ? np + " park" + (np === 1 ? "" : "s") : "", t.private ? "Private" : ""].filter(Boolean).join(" \u00b7 "),
          "/trip/" + encodeURIComponent(t.code), { ctx: names.join(" ") });
      });
      return out;
    });
    return searchIndex;
  }
  // Edit distance, giving up past `max` (it is only ever asked "is this one
  // or two letters off"), so a keystroke over ~1,500 rows stays cheap.
  // Two swapped letters count as one typo ("kignda", "flgas").
  function editDist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var pp = null, prev = [], cur, i, j, lo;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i]; lo = i;
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
        if (pp && i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1))
          cur[j] = Math.min(cur[j], pp[j - 2] + 1);
        if (cur[j] < lo) lo = cur[j];
      }
      if (lo > max) return max + 1;
      pp = prev; prev = cur;
    }
    return prev[b.length];
  }
  // How far one typed word is from the nearest word of a row: 0 when it
  // starts a word, else the typos between it and a word (or the start of one,
  // for a word still being typed). Short words must be exact — "sx" is not a
  // typo of anything worth guessing. -1 when nothing is close.
  function wordMiss(t, words, fuzzy) {
    var best = -1, tol = !fuzzy || t.length < 4 ? 0 : t.length >= 7 ? 2 : 1;
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (w.indexOf(t) === 0) return 0;
      if (!tol) continue;
      var d = Math.min(editDist(t, w, tol), editDist(t, w.slice(0, t.length), tol),
                       editDist(t, w.slice(0, t.length + 1), tol));
      if (d <= tol && (best < 0 || d < best)) best = d;
    }
    return best;
  }
  // Every typed word found in the row (name + park), and the total typos.
  function wordsMiss(toks, words, fuzzy) {
    var sum = 0;
    for (var i = 0; i < toks.length; i++) {
      var m = wordMiss(toks[i], words, fuzzy);
      if (m < 0) return -1;
      sum += m;
    }
    return sum;
  }
  // "Sandusky, Ohio, US": the city in front of the place, where there is one.
  function placeLine(p) {
    p = p || {};
    return p.city && p.city !== p.region ? p.city + (p.region ? ", " + p.region : "") : p.region || "";
  }
  // Whether typed text starts a word of a city, from three letters on.
  function cityHit(city, q) {
    var c = norm(city), n = norm(q);
    return !!c && n.length >= 3 && (" " + c).indexOf(" " + n) >= 0;
  }
  // Search, with two slips of the finger tried when it finds little (Carter,
  // 2026-12-22: "thunderbolt l;una park" found nothing). A key next to the one
  // meant, landing inside a word, is dropped: "l;una" is luna. Not & or - or a
  // space, which people do type on purpose. Then, with nothing found at all, a
  // stray space: each two neighbouring words joined ("l una").
  function searchFor(items, q, max) {
    var hits = searchOnce(items, q, max), fix;
    var plus = function (more) {
      var once = {};
      hits = more.concat(hits).filter(function (it) { if (once[it.h]) return false; once[it.h] = 1; return true; }).slice(0, max || 40);
    };
    if (hits.length < 3) {
      fix = String(q == null ? "" : q).replace(/([a-z0-9\u00c0-\u024f])[^a-z0-9\u00c0-\u024f\s&\-\u2013\u2014'\u2019]+(?=[a-z0-9\u00c0-\u024f])/gi, "$1");
      if (norm(fix) !== norm(q)) plus(searchOnce(items, fix, max));
    }
    if (!hits.length) {
      var t = norm(q).split(" ");
      for (var i = 0; i < t.length - 1 && t.length <= 6 && !hits.length; i++)
        plus(searchOnce(items, t.slice(0, i).concat(t[i] + t[i + 1], t.slice(i + 2)).join(" "), max));
    }
    return hits;
  }
  function searchOnce(items, q, max) {
    var nq = norm(q), cq = nq.replace(/ /g, "");
    if (!nq) return [];
    // "boomerang model" (Carter, 2026-12-14: "there are a thousand coasters
    // called boomerang"): the word "model" asks for model pages, so they go
    // first, then whatever the rest of the query finds on its own.
    var bare = (" " + nq + " ").replace(/ models? /g, " ").trim();
    if (bare && bare !== nq) {
      var both = searchOnce(items.filter(function (it) { return it.k === "model"; }), bare, max)
        .concat(searchOnce(items, bare, max)), once = {};
      return both.filter(function (it) { if (once[it.h]) return false; once[it.h] = 1; return true; }).slice(0, max || 40);
    }
    var toks = nq.split(" ");
    var hits = [], seenH = {};
    items.forEach(function (it) {
      var sc = -1, i = it.n.indexOf(nq);
      if (it.n === nq) sc = 0;
      else if (i === 0) sc = 1;
      else if (i > 0 && it.n.charAt(i - 1) === " ") sc = 2;
      // An abbreviation almost always means a maker ("B&M", "RMC"), so a maker's
      // initials outrank a park that happens to share them (Bosque Mágico).
      else if (cq.length >= 2 && it.ini && it.ini === cq) sc = it.k === "maker" ? 0.5 : 1.5;
      else if (cq.length >= 2 && it.ini && it.ini.indexOf(cq) === 0) sc = 3;
      else if (i > 0 && nq.length >= 3) sc = 4;
      // Words across the name and what places it: "joker six flags". Better
      // when the first word starts the name itself.
      else if (toks.length > 1 && it.w && wordsMiss(toks, it.w, false) === 0) sc = it.n.indexOf(toks[0]) === 0 ? 2.5 : 3.5;
      // A park by its city: after names that match, ahead of loose word matches.
      if (it.city && (sc < 0 || sc > 2.2)) {
        if (it.city === nq) sc = 2.2;
        else if (cityHit(it.city, nq)) sc = sc < 0 ? 2.8 : Math.min(sc, 2.8);
      }
      // A rider by their @handle too (Carter, 2026-12-26: "minnesota" missed Mason, @minnesotacoast...).
      if (it.slug && cq.length >= 2 && (sc < 0 || sc > 1)) {
        var at = it.slug.indexOf(cq), hs = it.slug === cq ? 0 : at === 0 ? 1.2 : at > 0 && cq.length >= 3 ? 4 : -1;
        if (hs >= 0) sc = sc < 0 ? hs : Math.min(sc, hs);
      }
      if (sc >= 0) { hits.push({ it: it, sc: sc }); seenH[it.h] = 1; }
    });
    // Typos (Carter: "fuzzy return ... when you make a typo things still come
    // up"): only when the exact passes found little, so a good query's list is
    // not padded with near-misses. "kignda ka", "six flgas mexico".
    // Under 3, not 8 (critique, 2026-10-02): "kings" found Kings Island and
    // Kings Dominion, then every park in the United KINGdom ahead of Magic
    // Kingdom. And one typed word is a typo of the NAME, not of where the row
    // is — only a several-word query reaches into the park and place words.
    // Nor when the query IS a city ("vienna" is not a typo of Vietnam).
    if (hits.length < 3 && !hits.some(function (h) { return h.it.city === nq; })) {
      items.forEach(function (it) {
        if (seenH[it.h] || !it.w) return;
        var m = wordsMiss(toks, toks.length > 1 ? it.w : it.n.split(" "), true);
        if (m > 0) { hits.push({ it: it, sc: 5 + m }); seenH[it.h] = 1; }
      });
    }
    // A misspelt city, only when no name came close ("sanduksy").
    if (!hits.length && toks.length === 1) {
      items.forEach(function (it) {
        if (!it.city) return;
        var m = wordsMiss(toks, it.city.split(" "), true);
        if (m >= 0) { hits.push({ it: it, sc: 5 + m }); seenH[it.h] = 1; }
      });
    }
    // Spaces in the wrong place (Carter, 2026-12-01: "cedar poi nt" found
    // nothing): the query and the name compared with every space taken out,
    // a typo or two allowed against the start of the name. Last resort, so
    // it only fills in when everything above found little.
    if (hits.length < 3 && cq.length >= 4 && !hits.some(function (h) { return h.it.city === nq; })) {
      var tol = cq.length >= 9 ? 2 : 1;
      items.forEach(function (it) {
        if (seenH[it.h]) return;
        var sq = it.sq || (it.sq = it.n.replace(/ /g, ""));
        var d = sq.indexOf(cq) >= 0 ? 0 : Math.min(editDist(cq, sq.slice(0, cq.length), tol), editDist(cq, sq.slice(0, cq.length + 1), tol), editDist(cq, sq, tol));
        if (d <= tol) { hits.push({ it: it, sc: 6 + d }); seenH[it.h] = 1; }
      });
    }
    hits.sort(function (a, b) {
      return a.sc - b.sc || SEARCH_RANK[a.it.k] - SEARCH_RANK[b.it.k]
        || (a.it.runs ? 1 : 0) - (b.it.runs ? 1 : 0)   // a page of that name before the operators who work it
        || (a.it.gone ? 1 : 0) - (b.it.gone ? 1 : 0) || a.it.t.length - b.it.t.length
        || a.it.t.localeCompare(b.it.t);
    });
    // One row per page: a coaster matching on its name AND a former name
    // keeps whichever matched better (the sort put it first).
    var seen = {};
    hits = hits.filter(function (h) { if (seen[h.it.h]) return false; seen[h.it.h] = 1; return true; });
    return hits.slice(0, max || 40).map(function (h) { return h.it; });
  }
  // Where Enter should go without a results page: the one hit, or a park the
  // search named (Carter, 2026-12-01: "if you search a park name ... just open
  // that park") — its exact name, or a park whose only company in the hits is
  // its own coasters. null means show the list.
  function searchTarget(hits, q) {
    if (!hits || !hits.length) return null;
    if (hits.length === 1) return hits[0].h;
    var t = hits[0], park = t.k === "park" || t.k === "fair" || t.k === "event";
    if (!park) return null;
    if (norm(t.t) === norm(q || "")) return t.h;
    return hits.slice(1).every(function (h) { return h.h === t.h || (h.k === "coaster" && h.sub === t.t); }) ? t.h : null;
  }
  var searchEl = null;
  // Haversine, in miles (Earth radius 3958.8mi) — the same sum log.html does.
  function milesBetween(a, b, c, d) {
    var r = Math.PI / 180, dLat = (c - a) * r, dLon = (d - b) * r;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a * r) * Math.cos(c * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * 3958.8 * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function searchEsc(t) {
    return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function openSearch(seed) {
    if (typeof document === "undefined") return;
    if (!searchEl) {
      searchEl = document.createElement("div");
      searchEl.className = "srch";
      searchEl.hidden = true;
      searchEl.innerHTML = '<div class="srchbox" role="dialog" aria-label="Search">'
        + '<div class="srchbar"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" '
        + 'stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'
        + '<input type="search" placeholder="Coasters, parks, places, riders, trips&hellip;" '
        + 'autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="Search">'
        + '<button type="button" class="srchx">Close</button></div>'
        + '<div class="srchres" role="listbox"></div></div>';
      document.body.appendChild(searchEl);
      var input = searchEl.querySelector("input"), res = searchEl.querySelector(".srchres");
      // What you opened from here lately (critique, 2026-10-02: every visit
      // started from a blank box). This browser only.
      var recent = function () { try { return JSON.parse(localStorage.getItem("ch_recent") || "[]"); } catch (e) { return []; } };
      res.addEventListener("click", function (e) {
        var a = e.target.closest && e.target.closest(".srchrow"); if (!a) return;
        try {
          var r = { t: a.getAttribute("data-t"), sub: a.getAttribute("data-sub"), h: a.getAttribute("href"), k: a.getAttribute("data-k") };
          var list = [r].concat(recent().filter(function (x) { return x.h !== r.h; })).slice(0, 6);
          localStorage.setItem("ch_recent", JSON.stringify(list));
        } catch (err) {}
      });
      // The empty box (Carter, 2026-10-30): what you opened lately, the parks
      // nearest you when Log already knows where you are (its two-hour fix, so
      // search never asks for your location itself), and the places to browse.
      var emptyBox = function (rec) {
        var here = null;
        try { var g = JSON.parse(localStorage.getItem("ch_here") || "null"); if (g && g.lat != null && Date.now() - g.at < 2 * 3600e3) here = g; } catch (e) {}
        var near = !here ? Promise.resolve([]) : fetchParks().then(function (parks) {
          return Object.keys(parks || {}).map(function (n) {
            var p = parks[n]; if (!p || p.lat == null || p.lon == null) return null;
            return { t: n, sub: placeLine(p), mi: milesBetween(here.lat, here.lon, p.lat, p.lon), h: parkHref(n), k: "park" };
          }).filter(Boolean).sort(function (a, b) { return a.mi - b.mi; }).slice(0, 3).map(function (x) {
            x.sub = (x.sub ? x.sub + " \u00b7 " : "") + fmtDist(x.mi); return x;
          });
        }).catch(function () { return []; });
        return near.then(function (nr) {
          return (rec.length ? '<p class="srchhint">Recent</p>' + rec.map(row).join("") : "")
            + (nr.length ? '<p class="srchhint">Near you</p>' + nr.map(row).join("") : "")
            + '<p class="srchhint">Browse</p><div class="srchbrowse">'
            + [["Parks", "/parks"], ["Coasters", "/coasters"], ["Manufacturers", "/manufacturers"], ["Locations", "/locations"], ["Map", "/map"], ["Riders", "/users"]]
                .map(function (l) { return '<a href="' + l[1] + '">' + l[0] + '</a>'; }).join("") + '</div>';
        });
      };
      var row = function (h, i) {
        return '<a class="srchrow' + (h.gone ? " gone" : "") + '" role="option" href="' + searchEsc(h.h) + '"'
          + ' data-t="' + searchEsc(h.t) + '" data-sub="' + searchEsc(h.sub || "") + '" data-k="' + searchEsc(h.k) + '">'
          + '<span class="st"><b>' + searchEsc(h.t) + (h.bonus ? ' <span class="bonus" role="img" aria-label="Bonus credit">+</span>' : '') + '</b><span>' + searchEsc(h.sub)
          + (h.was ? ' <i class="srchtag">formerly ' + searchEsc(h.was) + '</i>' : '')
          + (h.runs ? ' <i class="srchtag">operates ' + searchEsc(h.runs) + '</i>' : '')
          + (h.moved ? ' <i class="srchtag">now ' + searchEsc(h.moved) + '</i>' : '')
          + '</span></span>'
          + '<span class="sk">' + SEARCH_KINDS[h.k] + '</span></a>';
      };
      var draw = function () {
        buildSearchIndex().then(function (items) {
          var q = input.value, hits = searchFor(items, q);
          if (!norm(q)) {
            var rec = recent().filter(function (x) { return x && x.h && SEARCH_KINDS[x.k]; });
            return emptyBox(rec).then(function (h) { if (!norm(input.value)) res.innerHTML = h; });
          }
          input._hits = hits;
          res.innerHTML = hits.length
              ? hits.map(row).join("")
              : '<p class="srchhint">Nothing called that</p>';
        });
      };
      input.addEventListener("input", function () { input._picked = false; draw(); });
      input.addEventListener("keydown", function (e) {
        // ↑ ↓ move the highlight. Enter opens /search with everything that
        // matched (Carter, 2026-11-30: "if you type a name and hit enter can we
        // generate a search results page ... rather than having to choose
        // within the search box"); a row picked with the arrows opens that row.
        var rows = res.querySelectorAll(".srchrow"), at = Array.prototype.indexOf.call(rows, res.querySelector(".srchrow.hi"));
        if ((e.key === "ArrowDown" || e.key === "ArrowUp") && rows.length) {
          e.preventDefault();
          var to = Math.max(0, Math.min(rows.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)));
          if (rows[at]) rows[at].classList.remove("hi");
          rows[to].classList.add("hi"); rows[to].scrollIntoView({ block: "nearest", behavior: "instant" });
          input._picked = true;
        } else if (e.key === "Enter") {
          e.preventDefault();
          // One result: straight to it (Carter, 2026-11-30).
          if (input._picked && rows[at]) rows[at].click();
          else if (rows.length === 1 && norm(input.value)) rows[0].click();
          else if (norm(input.value) && searchTarget(input._hits, input.value)) location.href = searchTarget(input._hits, input.value);
          else if (norm(input.value)) location.href = "/search?q=" + encodeURIComponent(input.value.trim());
        }
        else if (e.key === "Escape") closeSearch();
      });
      searchEl.querySelector(".srchx").addEventListener("click", closeSearch);
      searchEl.addEventListener("click", function (e) { if (e.target === searchEl) closeSearch(); });
      searchEl._draw = draw;
    }
    var inp = searchEl.querySelector("input");
    if (seed != null) inp.value = seed;
    searchEl.hidden = false;
    document.documentElement.classList.add("srchopen");
    inp.focus();
    searchEl._draw();
    fitSearch();
    if (window.visualViewport) { visualViewport.addEventListener("resize", fitSearch); visualViewport.addEventListener("scroll", fitSearch); }
  }
  // An iPhone keyboard pans the page up under a fixed sheet, which pushed the
  // search bar off the top (Carter, 2026-12-02). The sheet takes the part of
  // the screen the keyboard leaves (visualViewport), so the bar stays put.
  function fitSearch() {
    if (!searchEl || searchEl.hidden || !window.visualViewport) return;
    var v = window.visualViewport;
    searchEl.style.top = v.offsetTop + "px";
    searchEl.style.height = v.height + "px";
    searchEl.style.bottom = "auto";
  }
  function closeSearch() {
    if (!searchEl) return;
    searchEl.hidden = true;
    document.documentElement.classList.remove("srchopen");
    if (window.visualViewport) { visualViewport.removeEventListener("resize", fitSearch); visualViewport.removeEventListener("scroll", fitSearch); }
  }
  function buildSearchButton(host) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "srchbtn";
    b.setAttribute("aria-label", "Search");
    b.title = "Search";
    b.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" '
      + 'stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
    b.addEventListener("click", function () { openSearch(); });
    host.insertBefore(b, host.firstChild);
  }
  // "/" opens it from anywhere on a keyboard, the way most sites do.
  if (typeof document !== "undefined") document.addEventListener("keydown", function (e) {
    if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
    e.preventDefault(); openSearch();
  });

  // ---- No zooming the page on a phone (Carter, 2026-09-27: "disable zoom
  // altogether on mobile ... except for map purposes") ------------------------
  // Three parts, because iOS Safari ignores user-scalable=no on its own: the
  // viewport meta (maximum-scale=1, every page but /map) stops the zoom-in on a
  // focused field, html.nozoom's touch-action stops pinch and double-tap zoom,
  // and gesturestart is Safari's own pinch event. /map is left zoomable
  // entirely, and a Leaflet map anywhere else (the profile's) keeps its pinch:
  // Leaflet zooms the MAP with touch events, and the gesture block skips it.
  if (typeof document !== "undefined" && !/^\/map(\/|$)/.test(location.pathname)) {
    document.documentElement.classList.add("nozoom");
    document.addEventListener("gesturestart", function (e) {
      if (!(e.target && e.target.closest && e.target.closest(".leaflet-container"))) e.preventDefault();
    }, { passive: false });
  }

  var api = { switchTo: switchTo, waitBubbles: waitBubbles, computeStats: computeStats, regionKind: regionKind, placeKind: placeKind, rideKey: rideKey, collapseSamePark: collapseSamePark, hasAny: hasAny, undatedKeys: undatedKeys, sameRideRows: sameRideRows, rideHome: rideHome, maker: maker, modelLabel: modelLabel, manuLabel: manuLabel, loadingLine: loadingLine, loadUser: loadUser, currentUser: currentUser, me: me,
              USERS: USERS, initNav: initNav, userPageHref: userPageHref,
              slugify: slugify, parkHref: parkHref, makerHref: makerHref, locationHref: locationHref, mdy: mdy, monthYear: monthYear, amongIn: amongIn, confirmAdd: confirmAdd, confirmRemove: confirmRemove, editUndated: editUndated, CLOSING_SOON: CLOSING_SOON, bonusTag: bonusTag, fairIndex: fairIndex, fairNames: fairNames, fairLoc: fairLoc, fairAsk: fairAsk, fairOps: fairOps, pickFair: pickFair, placesSheet: placesSheet, countryTally: countryTally, countriesSheet: countriesSheet, UNDER_CONSTRUCTION: UNDER_CONSTRUCTION, coasterHref: coasterHref,
              findPark: findPark, findCoaster: findCoaster, formerNames: formerNames,
              fetchCoasters: fetchCoasters, fetchParks: fetchParks, fetchUser: fetchUser,
              fetchRides: fetchRides, fetchAllRankings: fetchAllRankings, fetchUsers: fetchUsers, fetchSummary: fetchSummary, fetchAllRides: fetchAllRides, mergeUsers: mergeUsers, noteWrite: noteWrite,
              adoptUsers: adoptUsers, riderBadge: riderBadge, accountCorner: accountCorner, storeBadges: storeBadges,
              openSearch: openSearch, searchIndex: buildSearchIndex, searchFor: searchFor, cityHit: cityHit, placeLine: placeLine, searchTarget: searchTarget, flagFor: flagFor, flagImg: flagImg,
              crumbs: crumbs, riddenOf: riddenOf, foldKey: foldKey, asCounted: asCounted, setVersions: setVersions, haptic: haptic, actionSheet: actionSheet, inApp: inApp, follows: follows, rankingsOf: rankingsOf, askPush: askPush, popup: popup, pushForget: pushForget, toast: toast, queueRides: queueRides, isNetErr: isNetErr, isPhone: isPhone, whoByPlace: whoByPlace, loadFriends: loadFriends, isFriend: function (slug) { return !!FRIEND_SET[slug]; }, kindLine: kindLine, placeTrail: placeTrail, you: you, rankPlaces: rankPlaces, placeText: placeText, setDouble: setDouble, parkRanks: parkRanks, youStrip: youStrip, coasterFacts: coasterFacts,
              openableCoasters: openableCoasters, samePut: samePut, spotlight: spotlight, photoInto: photoInto, povInto: povInto, photoWarm: photoWarm, photoGallery: photoGallery, uploadPhoto: uploadPhoto, suggestFix: suggestFix, fixLine: fixLine, photoHero: photoHero, photoSize: photoSize, photoCredit: photoCredit, photoBox: photoBox, rankSection: rankSection, lifeTag: lifeTag, coasterRow: coasterRow, visitRow: visitRow, parkDays: parkDays, dayTickets: dayTickets, yearSpan: yearSpan, refreshMe: refreshMe, tint: tint, countsTag: countsTag, isLive: isLive, notOpen: notOpen, goneCount: goneCount, riderRow: riderRow, suggestFriends: suggestFriends,
              riderFace: riderFace, notRankedLine: notRankedLine, notRankedTap: notRankedTap, traveling: traveling, parkName: parkName, needFirst: needFirst, lifeRank: lifeRank, parkPastName: parkPastName, foldList: foldList, stayPut: stayPut, units: units, setUnits: setUnits, lenUnit: lenUnit, spdUnit: spdUnit, lenVal: lenVal, spdVal: spdVal, fmtDist: fmtDist, fmtLen: fmtLen, fmtSpd: fmtSpd, unitsSwitch: unitsSwitch, globalTally: globalTally, moveMark: moveMark, scoreText: scoreText, racingFamilies: racingFamilies, regionOf: regionOf, townOf: townOf, racingWho: racingWho, pairFacts: pairFacts, humanCheck: humanCheck };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.CoasterHub = api;
})(typeof window !== "undefined" ? window : globalThis);
