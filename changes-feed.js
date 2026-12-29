/* The recent-changes feed, shared by /changes and the bottom of /riders.
 *
 * It lived inside changes.html until 2026-09-16, when the riders page wanted the
 * same thing underneath its list. Two copies of a hundred lines of sentence
 * building would have drifted the first time an event kind was added, so it
 * moved out here whole. changes.html mounts it with its filter buttons and the
 * full history; /riders mounts a short one with neither.
 *
 *   CoasterHubFeed.mount({ feed: el, note: el, filter: el, limit: 40, poll: true })
 *
 * `who` (an array of rider slugs) keeps only what THOSE riders did — the home
 * page's "Friend activity" (2026-09-26) — `days` keeps only the last N calendar
 * days (today counts as one), applied with `limit` so whichever is shorter
 * wins, and `empty` is what an empty feed says instead of "Nothing here yet."
 *
 * `compact` (the home page) drops a logged day's date when it is the day the
 * line sits under anyway — "logged 5 rides at Cedar Point on Oct 2, 2026"
 * under an Oct 2 heading wrapped to two lines on a phone for nothing.
 * The handle `mount` returns has `exclude(slugs)`: leave those riders out, for
 * the home page's Recent changes, which sits under Friend activity and was
 * showing the same lines twice (Carter, 2026-10-02).
 *
 * `feed` is the only required one. Every mount keeps its own events, filter and
 * park lookup, so two on a page would not tread on each other.
 */
(function (global) {
  "use strict";

  function esc(s){ return String(s == null ? '' : s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function plural(n, one, many){ return n + ' ' + (n === 1 ? one : (many || one + 's')); }

  var ICONS = {
    // A coaster car on its track (2026-11-17, critique: the feed's icons were
    // generic; a logged day is a day on the rides).
    rides:    '<path d="M2 20h20"/><path d="M4 15v-4.5A1.5 1.5 0 0 1 5.5 9H14l4 3.5V15z"/><path d="M8 9V6.5M8 6.5h3"/><circle cx="7.5" cy="17.5" r="1.2"/><circle cx="14.5" cy="17.5" r="1.2"/>',
    credits:  '<path d="M12 5v14M5 12h14"/>',
    // A podium: a ranking is an order, not a prize.
    ranking:  '<path d="M3 20h18M9 20V8h6v12M3 20v-7h6M15 20v-5h6v5"/>',
    // A lift hill with a plus: a coaster new to the database.
    newcoaster: '<path d="M2 20c3.5 0 5-9 8.5-9S14 20 17 20h5"/><path d="M18 3v6M15 6h6"/>',
    removed:  '<path d="M5 12h14"/>',
    added:    '<path d="M12 5v14M5 12h14"/>',
    edited:   '<path d="M4 20h4L19 9l-4-4L4 16zM14 5l4 4"/>',
    merged:   '<path d="M7 4v6a4 4 0 0 0 4 4h6M17 10l3 4-3 4"/>',
    deleted:  '<path d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13"/>',
    // Layers: several rides answering as one.
    stack:    '<path d="M12 3 3 8l9 5 9-5-9-5M3 13l9 5 9-5M3 18l9 5 9-5"/>',
    // A person with a tick: somebody is now behind a page that was already here.
    claimed:  '<path d="M15 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M8.5 7a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M16 11l2 2 4-4"/>',
    // Angle brackets: the site itself changed.
    site:     '<path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 4l-4 16"/>',
    // A route between two pins: a trip planned (2026-12-20).
    photos:   '<path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/>',
    trip:     '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>'
  };
  // Which of the two feeds an event belongs to: something a rider did to their own
  // count, or something that changed the shared list everyone draws from.
  var RIDER_KINDS = { rides:1, credits:1, ranking:1, ride_removed:1, user_added:1,
                      claimed:1, import:1, day_edited:1, trip_saved:1, trip_renamed:1, photos:1 };
  
  function icon(kind){
    var k = kind === 'ride_removed' ? 'removed'
          : kind === 'coaster_added' || kind === 'coaster_bulk' ? 'newcoaster'
          : kind === 'user_added' ? 'added'
          : kind === 'coaster_edited' || kind === 'coaster_renamed' ? 'edited'
          : kind === 'coaster_merged' ? 'merged'
          : kind === 'clone_removed' ? 'deleted'
          : kind === 'clone_set' ? 'stack'
          : kind === 'model_renamed' ? 'edited'
          : kind === 'model_merged' ? 'merged'
          : kind === 'model_assigned' ? 'edited'
          : kind === 'import' ? 'stack'
          : kind === 'day_edited' ? 'edited'
          : kind === 'park_renamed' ? 'edited'
          : kind === 'park_merged' ? 'merged'
          : kind === 'coaster_deleted' ? 'deleted'
          : kind === 'same_ride_set' ? 'merged'
          : kind === 'same_ride_removed' ? 'edited'
          : kind === 'site_update' ? 'site'
          : kind === 'trip_saved' || kind === 'trip_renamed' ? 'trip'
          : kind;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
      + 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + (ICONS[k] || ICONS.edited) + '</svg>';
  }
  
  // Every sentence is built from what the row actually recorded. Where no rider
  // was known the subject leads instead of a name — see recordActivity in
  // worker.js for why those rows are deliberately anonymous rather than guessed.
  // Which park a rename or a merge happened at. Two names in a sentence and no
  // place is a riddle — "Batgirl was merged into Batgirl Batarang" could be any of
  // the six Six Flags parks that have both.
  //
  // New events carry the park in their detail (see the write paths in worker.js).
  // The 99 backfilled ones never did, but every one of them carries the coaster id
  // it ended up as, so the park is looked up from the coaster list instead. A
  // merge writes that id as `to`; the backfill wrote it as `id`.
  var PARK_BY_ID = null;   // filled in once the coaster list arrives, see load()
  // Which park names are real ones, and which coaster names name exactly one
  // coaster. Both only so a name can be turned into a link it will not 404 on
  // — see the linking block below. Filled in the same place as PARK_BY_ID.
  var PARKS = {}, COASTER_PARK = {}, NAME_BY_ID = {};
  function parkName(e){
    var d = e.detail || {};
    return d.park || (PARK_BY_ID && PARK_BY_ID[d.to != null ? d.to : d.id]) || null;
  }
  function parkOf(e){
    var park = parkName(e);
    return park ? ' <span class="at">(' + parkLink(park, esc(park)) + ')</span>' : '';
  }

  // ---- Every name in a sentence is a way in --------------------------------
  // A rider goes to their page, a park to the park, a coaster to the coaster
  // (Carter, 2026-09-20). The hrefs come out of CoasterHub rather than being
  // spelled here, the same rule every other page follows — see the note on
  // userPageHref in app.js.
  //
  // Anything the feed cannot place keeps saying its name plainly rather than
  // linking somewhere that 404s. That is not a rare case: an admin write records
  // no rider, a day out across two parks records "3 parks" where a park name
  // would go, a deleted coaster no longer has a page, and a coaster cannot be
  // addressed at all without its park, because the park leads in the URL. None
  // of them links until the coaster list has landed either — PARKS and
  // COASTER_PARK are empty before that, and the feed is drawn again when it
  // arrives.
  function anchor(u, html){ return u ? '<a href="' + esc(u) + '">' + html + '</a>' : html; }
  function CH(){ return global.CoasterHub || null; }
  function riderLink(slug, html){
    var ch = CH();
    return (slug && ch && ch.userPageHref) ? anchor(ch.userPageHref(slug, 'profile'), html) : html;
  }
  // Counts of ranked coasters open that rider's list (Carter, 2026-12-21).
  function ranksLink(slug, html){
    var ch = CH();
    return '<span class="sub">' + ((slug && ch && ch.userPageHref) ? anchor(ch.userPageHref(slug, 'rankings'), html) : html) + '</span>';
  }
  function parkLink(park, html){
    var ch = CH();
    return (park && PARKS[park] && ch && ch.parkHref) ? anchor(ch.parkHref(park), html) : html;
  }
  // A coaster needs its park, which the events carry in three different places:
  // `detail.park` on the ones written since the park was thought worth recording,
  // the coaster list by id for the rest, and — for a removed ride, which records
  // neither — the name itself, but ONLY when it names one coaster. 93 names in
  // the database are used at more than one park, and a link to the wrong Wacky
  // Worm is worse than no link at all.
  function rideLink(name, park, html){
    var ch = CH();
    if (!park && name) park = COASTER_PARK[name] || null;
    return (name && park && ch && ch.coasterHref) ? anchor(ch.coasterHref(name, park), html) : html;
  }
  
  var COMPACT = false;   // set per render by the mount drawing; see mount()
  function ymd(t){ var x = new Date(t); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
  function sentence(e){
    // A site update (site-updates.json): a short summary of one working
    // session's changes to the site itself, as a list.
    if (e.kind === 'site_update') {
      // A sentence or two (Carter, 2026-09-27); `items` is the older list form.
      return '<b>Site update</b>' + (e.text ? '<p class="upd">' + esc(e.text) + '</p>'
        : '<ul class="upd">' + (e.items || []).map(function(t){ return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>');
    }
    var who = e.actorName ? riderLink(e.actor, '<b>' + esc(e.actorName) + '</b>') : null;
    var d = e.detail || {};
    var sub = e.subject ? '<span class="sub">' + esc(e.subject) + '</span>' : null;
    // Where the subject of this event IS a coaster, the park it stands at.
    var park = parkName(e);
  
    // Trips (Carter, 2026-12-20): the name and how many parks, never the link.
    if (e.kind === 'trip_saved') return (who || 'Someone') + ' planned a trip'
      + (sub ? ', <b>' + esc(e.subject) + '</b>' : '') + (e.n ? ' &middot; ' + plural(e.n, 'park') : '');
    if (e.kind === 'trip_renamed') return (who || 'Someone') + ' renamed a trip'
      + (d.from ? ' from ' + esc(d.from) : '') + (sub ? ' to <b>' + esc(e.subject) + '</b>' : '');
    // Photos added (2026-12-22): a line and links, no pictures. Several rides
    // open to a list, the way added credits do.
    if (e.kind === 'photos') {
      var of = d.of || [], nc = of.filter(function(o){ return o.name; }).length, np = of.length - nc;
      var item = function(o, at){ return o.name
        ? rideLink(o.name, o.park, '<span class="sub">' + esc(o.name) + '</span>') + at(parkLink(o.park, esc(o.park)))
        : parkLink(o.park, '<span class="sub">' + esc(o.park) + '</span>'); };
      var pre = (who || 'Someone') + ' added ' + plural(e.n || of.length, 'photo') + ' of ';
      if (of.length === 1) return pre + item(of[0], function(p){ return ' at ' + p; });
      return pre + '<button type="button" class="cl" aria-expanded="false">'
        + [nc ? plural(nc, 'coaster') : '', np ? plural(np, 'park') : ''].filter(Boolean).join(' and ') + '</button><ul class="cl" hidden>'
        + of.map(function(o){ return '<li>' + item(o, function(p){ return ' <span class="at">' + p + '</span>'; }) + '</li>'; }).join('') + '</ul>';
    }
    // A sitting of three or more parks or days (foldDays): "logged 512 rides at 24
    // parks over 36 days", one line that opens to the days. The date is said once
    // when they share it, else per park.
    if (e.kind === 'rides' && d.parks) {
      var one = d.days === 1 && !d.about ? d.parks[0].date : null;
      var open = function(t){ return '<button type="button" class="cl" aria-expanded="false">' + t + '</button>'; };
      return (who || 'Someone') + ' logged ' + plural(d.rides, 'ride') + ' at '
        + (d.count > 1 ? open(plural(d.count, 'park')) + (d.days > 1 ? ' over ' + plural(d.days, 'day') : '')
                       : parkLink(d.parks[0].park, esc(d.parks[0].park)) + (d.days ? ' over ' : ' in ') + open(d.days ? plural(d.days, 'day') : plural(d.parks.length, 'year')))
        + (one && !(COMPACT && one === ymd(atTime(e.at))) ? ' on ' + niceDate(one) : '')
        + (d.newCredits ? ' &mdash; ' + plural(d.newCredits, 'new credit') : '')
        + '<ul class="cl" hidden>' + d.parks.map(function(p){
            return '<li>' + parkLink(p.park, esc(p.park)) + ' <span class="at">' + (p.rides ? plural(p.rides, 'ride') : '')
              + (!one && p.date ? (p.date.length > 7 ? ' on ' : ' in ') + niceDate(p.date) : '') + '</span></li>';
          }).join('') + '</ul>';
    }
    if (e.kind === 'rides') {
      var s = (who || 'Someone') + ' logged ' + plural(d.rides || e.n || 0, 'ride');
      if (sub) s += ' at ' + parkLink(e.subject, sub);
      if (d.date && !(COMPACT && d.date === ymd(atTime(e.at)))) s += ' on ' + niceDate(d.date);
      else if (d.about) s += ' in ' + niceDate(d.about);   // only the year or month is known
      if (d.newCredits) s += ' &mdash; ' + plural(d.newCredits, 'new credit');
      return s;
    }
    // A whole count arriving at once. Twenty calls to keep the dates, one line
    // to read. (Carter, 2026-09-20.)
    if (e.kind === 'import') {
      // A list of the days, or just how many there were — the repair that
      // collapsed the twenty rows Nick's import wrote could not reasonably
      // carry nineteen dates through a console paste.
      var days = Array.isArray(d.days) ? d.days.length : (+d.days || 0);
      return (who || 'Someone') + ' imported ' + (!e.n && d.rides ? plural(d.rides, 'ride') : plural(e.n || 0, 'credit'))
        + (days ? ' <span class="sub">across ' + plural(days, 'day') + '</span>' : '');
    }
    // A logged day changed after the fact: laps, a coaster on or off it, or the
    // date itself. Says what moved and where it ended up; the row count after
    // is in `n` for anyone who wants it, but "changed" is the news.
    if (e.kind === 'day_edited') {
      var moves = [];
      if (d.added) moves.push('added ' + plural(d.added, 'ride'));
      if (d.removed) moves.push('removed ' + plural(d.removed, 'ride'));
      if (d.to) moves.push('moved it to ' + niceDate(d.to));
      if (d.split) moves.push('gave ' + plural(d.split, 'park') + ' ' + (d.split === 1 ? 'its' : 'their') + ' own date');
      return (who || 'Someone') + ' changed ' + (d.date ? niceDate(d.date) : 'a day')
        + (sub && !d.split ? ' at ' + parkLink(e.subject, sub) : '')
        + (moves.length ? ' \u2014 ' + moves.join(', ') : '');
    }
    if (e.kind === 'credits') {
      // New credits when the row knows them: "added 2 coasters" was the ride
      // count, and one coaster plus an extra lap on it is one coaster (2026-12-13).
      // Rerides with no date, nothing new to the count (/log's No date, 2026-12-21).
      if (d.newCredits === 0 && d.rides) return (who || 'Someone') + ' logged ' + plural(d.rides, 'ride') + ' with no date';
      var n = d.newCredits || d.rides || e.n || 0;
      // Rows written since 2026-12-12 carry the coasters' ids: the count opens to
      // list them (Carter: "any easy way to let me see what Patrick rode? So I
      // can click"). Older rows only know how many.
      var ids = (Array.isArray(d.ids) ? d.ids : []).filter(function(id){ return NAME_BY_ID[id]; });
      if (!ids.length) return (who || 'Someone') + ' added ' + plural(n, 'coaster') + ' to their count';
      var list = ids.map(function(id){
        var nm = NAME_BY_ID[id], pk = PARK_BY_ID && PARK_BY_ID[id];
        return '<li>' + rideLink(nm, pk, esc(nm)) + (pk ? ' <span class="at">' + parkLink(pk, esc(pk)) + '</span>' : '') + '</li>';
      }).join('');
      return (who || 'Someone') + ' added <button type="button" class="cl" aria-expanded="false">'
        + plural(n, 'coaster') + '</button> to their count<ul class="cl" hidden>' + list + '</ul>';
    }
    if (e.kind === 'ride_removed') {
      return (who || 'Someone') + ' removed a ride'
        + (sub ? ' of ' + rideLink(e.subject, null, sub) : '');
    }
    if (e.kind === 'ranking') {
      var bits = [];
      // With no total after it, the count itself is the link.
      var tot = d.total && !(d.added === d.total && !d.removed);
      if (d.added) bits.push('ranked ' + (tot ? plural(d.added, 'new coaster') : ranksLink(e.actor, plural(d.added, 'new coaster'))));
      // Ranking something you had not logged adds it to your count (see
      // creditRanked in worker.js), and a count moving is worth saying out loud.
      if (d.credited) bits.push('picked up ' + plural(d.credited, 'new credit'));
      if (d.removed) bits.push('dropped ' + plural(d.removed, 'coaster'));
      if (!bits.length) bits.push('reordered their rankings');
      return (who || 'Someone') + ' ' + bits.join(' and ')
        // The running total only when it says something the sentence did not:
        // "ranked 180 new coasters (180 ranked)" repeated itself (home
        // critique, 2026-11-17).
        + (tot ? ' ' + ranksLink(e.actor, '(' + d.total + ' ranked)') : '');
    }
    if (e.kind === 'coaster_bulk')    return bulkLine(e);
    if (e.kind === 'coaster_added')   return (sub ? rideLink(e.subject, park, sub) : 'A coaster')
      + ' was added' + (d.park ? ' at ' + parkLink(d.park, esc(d.park)) : '');
    if (e.kind === 'coaster_renamed') return (d.from ? esc(d.from) : 'A coaster')
      + ' was renamed to ' + (sub ? rideLink(e.subject, park, sub) : 'something else') + parkOf(e);
    if (e.kind === 'coaster_merged'){
      // The live path records the name it merged away as `fromName` and keeps `from`
      // for the id; the backfill put the NAME in `from`. Read both, or 44 rows of
      // history say "A duplicate" when they know exactly what it was called.
      var gone = d.fromName || (typeof d.from === 'string' ? d.from : null);
      return (gone ? esc(gone) : 'A duplicate')
        + ' was merged into ' + (sub ? rideLink(e.subject, park, sub) : 'another coaster') + parkOf(e);
    }
    if (e.kind === 'coaster_deleted'){
      // Deleted with riders' rides on it (?dropRides=1 — not a roller coaster):
      // the row names them, and so does the sentence, since their counts moved.
      var lost = d.riders || [], nr = d.rides || lost.length;
      return (sub || 'A coaster') + ' was deleted' + parkOf(e)
        + (lost.length ? ' — the ' + nr + ' ride' + (nr === 1 ? '' : 's') + ' on it by '
            + lost.map(function(r){ return riderLink(r.slug, esc(r.name || r.slug)); }).join(', ')
            + ' went with it' : '');
    }
    // A relocated ride linked as one (023-same-ride.sql), in Carter's words
    // (2026-09-26): "Pandemonium at Six Flags Discovery Kingdom merged with
    // Joker at Six Flags Mexico — ride relocated". `detail.at` is every row of
    // it; `ride` the one it counts as now.
    if (e.kind === 'same_ride_set'){
      var rows = d.at || [], home = null, olds = [];
      rows.forEach(function(x){
        x = { id: x.id, park: x.park, name: x.name || NAME_BY_ID[x.id] || (x.id === d.ride ? e.subject : null) };
        if (x.id === d.ride) home = x; else olds.push(x);
      });
      if (!home || !olds.length) return (sub || 'A coaster') + ' merged with its other park — ride relocated';
      var place = function(x){ return (x.name ? rideLink(x.name, x.park, '<span class="sub">' + esc(x.name) + '</span>') : 'A coaster')
        + (x.park ? ' at ' + parkLink(x.park, esc(x.park)) : ''); };
      return olds.map(place).join(' and ') + ' merged with ' + place(home) + ' — ride relocated';
    }
    if (e.kind === 'same_ride_removed'){
      var f = d.from;
      return (sub ? rideLink(e.subject, d.park, sub) : 'A coaster') + (d.park ? ' at ' + parkLink(d.park, esc(d.park)) : '')
        + ' unmerged' + (f && f.name ? ' from ' + rideLink(f.name, f.park, '<span class="sub">' + esc(f.name) + '</span>')
          + (f.park ? ' at ' + parkLink(f.park, esc(f.park)) : '') : '');
    }
    if (e.kind === 'clone_set'){
      var made = !!d.made, again = (d.saves || 1) > 1;
      return (sub || 'A category') + ' category '
        + (made && again ? 'created and modified' : made ? 'created' : 'modified');
    }
    if (e.kind === 'clone_removed') return (sub || 'A category') + ' category deleted';
    if (e.kind === 'model_renamed') return esc(d.from || 'A model') + ' is now '
      + (sub || 'something else') + ' \u2014 ' + plural(e.n || 0, 'coaster');
    // A park rename moves every coaster standing in it, so the count is the
    // part worth saying — unlike a coaster rename, where the ride is the story.
    if (e.kind === 'park_renamed') return esc(d.from || 'A park') + ' is now '
      + (sub ? parkLink(e.subject, sub) : 'something else') + (e.n ? ' — ' + e.n + ' coaster' + (e.n === 1 ? '' : 's') + ' moved' : '');
    if (e.kind === 'park_merged') return esc(d.from || 'A park') + ' was merged into '
      + (sub ? parkLink(e.subject, sub) : 'another park') + (e.n ? ' — ' + e.n + ' coaster' + (e.n === 1 ? '' : 's') + ' moved' : '');
    if (e.kind === 'model_merged') return esc(d.from || 'A model') + ' was merged into '
      + (sub || 'another model') + ' \u2014 ' + plural(e.n || 0, 'coaster') + ' moved';
    // Coasters moved onto a model one handful at a time, which is the half of
    // the tidying a rename cannot do. `from` is only recorded when they all
    // came off the same name, so the sentence loses it rather than guessing.
    if (e.kind === 'model_assigned') return sub
      ? plural(e.n || 0, 'coaster')
        + (d.from ? ' moved from ' + esc(d.from) + ' to ' : ' given the model ') + sub
      : plural(e.n || 0, 'coaster') + ' no longer '
        + ((e.n || 0) === 1 ? 'carries' : 'carry') + ' a model';
    // Just the linked name: the /user/... path after it repeated the link and
    // read as plumbing (Carter, 2026-12-01, from Kyle's note).
    var at = '';
    if (e.kind === 'user_added')      return (sub ? riderLink(e.actor, sub) : 'A rider') + ' joined' + at;
    if (e.kind === 'claimed')         return (sub ? riderLink(e.actor, sub) : 'A rider')
      + ' created an account' + at;
    if (e.kind === 'user_renamed')    return (who || sub || 'A rider') + ' changed username to '
      + '<b>' + esc(d.to || e.actor || 'something else') + '</b>';
    if (e.kind === 'coaster_edited')  return (sub ? rideLink(e.subject, park, sub) : 'A coaster') + ' had '
      + plural(e.n || (d.fields || []).length || 1, 'detail') + ' updated';
    return esc(e.kind);
  }
  
  function niceDate(iso){
    if (/^\d{4}(-\d{2})?$/.test(iso)) return iso.length < 5 ? iso : new Date(iso + '-01T00:00').toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
    var d = new Date(iso + 'T00:00');
    if (isNaN(d)) return esc(iso);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }
  
  // `at` comes in two shapes: an ISO instant for anything this feed recorded, and
  // a bare YYYY-MM-DD for the backfilled rows, which never had a time. They have
  // to be read differently or the day headings go out of order: new Date("2026-08-05")
  // is midnight UTC, which is the 4th in any western timezone, so a dated row and
  // a backfilled row from the same day landed under two different headings — and
  // the server sorts them as strings, which interleaves the two formats. Parse the
  // bare ones as LOCAL midnight, then sort on the parsed value here.
  function isDayOnly(iso){ return /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')); }
  function atTime(iso){ return new Date(isDayOnly(iso) ? (iso + 'T00:00') : iso).getTime(); }
  // The site's date format, "Sep 28, 2026" (2026-10-01), not the long weekday one.
  function dayKey(iso){ return new Date(atTime(iso)).toLocaleDateString('en-US',
    { month: 'short', day: 'numeric', year: 'numeric' }); }
  // A backfilled row has no time to show, and inventing midnight for it would be
  // a fact this feed does not have.
  function clock(iso){ return isDayOnly(iso) ? '' : new Date(atTime(iso)).toLocaleTimeString(undefined,
    { hour: 'numeric', minute: '2-digit' }); }
  
  // Bursts are merged when they are written (see recordRanking and recordCredits
  // in worker.js), which leaves the rows already in the table ungrouped. Fold
  // those together the same way on the way in: one rider's events of the same
  // kind chain into a single line while each is within an hour of the one
  // before it, reported at the newest timestamp. Chaining rather than a fixed
  // window is deliberate — an hour of steady work is one sitting, however many
  // times it was saved.
  //
  // Two kinds group, and the third deliberately does not. Ranking and adding
  // credits are both one job done in installments: nobody means "I did six
  // separate things" by ticking a park's list in six saves. A dated RIDE is
  // different — each one is a day out, at a named park, and reads as a fact on
  // its own (until three parks in one sitting: foldDays).
  //
  // A category is the third: it is edited a few times in a row while you get it
  // right, and six rows saying "Batman clones category modified" is noise about
  // one afternoon's decision. It chains on the SUBJECT rather than the actor,
  // because the actor on an admin write is nobody.
  //
  // Two hours, not one, since 2026-12-14 (Carter: "same two-hour breakdown"
  // as /updates), and a rider's run no longer has to be unbroken in the list:
  // on You & friends another friend's line in between used to split one
  // sitting into three "ranked 5 new coasters" lines.
  var GROUP_MS = 2 * 60 * 60 * 1000;
  var GROUPS = { ranking: 1, credits: 1, clone_set: 1 };
  var BY_SUBJECT = { clone_set: 1 };
  function groupRuns(list){
    var out = [], open = {};
    list.forEach(function(e){
      var key = GROUPS[e.kind] ? e.kind + '|' + (BY_SUBJECT[e.kind] ? e.subject : e.actor) : null;
      var last = key ? open[key] : null;
      if (last && !isDayOnly(e.at) && !isDayOnly(last.at)
          && atTime(last._oldest || last.at) - atTime(e.at) < GROUP_MS) {
        last._oldest = e.at;
        var a = last.detail || {}, b = e.detail || {};
        // Whichever half of the run created it, the run created it. `last` is
        // the newer, so its member count is the one that survives.
        if (e.kind === 'clone_set') {
          last.detail = { made: !!(a.made || b.made), saves: (a.saves || 1) + (b.saves || 1) };
          return;
        }
        // `last` is the newer of the two (the list is newest-first), so its
        // running total and its timestamp are the ones that survive.
        if (e.kind === 'ranking') {
          last.detail = {
            added: (a.added || 0) + (b.added || 0),
            removed: (a.removed || 0) + (b.removed || 0),
            reordered: !!(a.reordered || b.reordered),
            credited: (a.credited || 0) + (b.credited || 0),
            total: a.total,
            saves: (a.saves || 1) + (b.saves || 1)
          };
        } else {
          // Credits have no running total to keep; the counts simply add up.
          // `n` is summed as well as detail.rides because a row written before
          // this had a detail carries only n, and the sentence reads whichever
          // it finds.
          last.detail = {
            rides: (a.rides || 0) + (b.rides || 0),
            coasters: (a.coasters || 0) + (b.coasters || 0),
            newCredits: (a.newCredits || 0) + (b.newCredits || 0),
            saves: (a.saves || 1) + (b.saves || 1),
            ids: (Array.isArray(a.ids) ? a.ids : []).concat((Array.isArray(b.ids) ? b.ids : []).filter(function(x){ return !(a.ids || []).includes(x); }))
          };
          last.n = (a.rides ? 0 : (last.n || 0)) + (b.rides ? 0 : (e.n || 0));
        }
        return;
      }
      var copy = Object.assign({}, e, { detail: Object.assign({}, e.detail) });
      if (key) open[key] = copy;
      out.push(copy);
    });
    return out;
  }

  // One rider logging three or more parks in one sitting is one line (Carter,
  // 2026-12-23: "say someone rode x rides at x parks when it's more than say 2
  // separate parks"): 25 parks logged in ten minutes filled the page. Chained
  // like the rest, two hours from one save to the next; one or two parks keep
  // their own lines. Three or more days count too, and the line says how many
  // (Carter, 2026-12-26, a rider dating years of rides: "logged x rides at x parks over x days").
  var PARKS_MIN = 3, DAYS_MIN = 3;
  // A "changed Sep 10" row in the same sitting goes into it (Carter, 2026-12-26:
  // "it doesn't need its own row if within the hour"): rides it added count, a correction
  // that added nothing just goes. A day MOVED to another date keeps its line, being the
  // only trace of it. `detail.now` is how many rides the day holds (worker).
  function foldDays(list){
    var open = {}, of = new Array(list.length);
    list.forEach(function(e, i){
      var edit = e.kind === 'day_edited' && e.detail && e.detail.date && !e.detail.to;
      if ((e.kind !== 'rides' && !edit) || !e.actor || !e.subject || isDayOnly(e.at)) return;
      var g = open[e.actor];
      if (!g || g.last - atTime(e.at) > GROUP_MS) g = open[e.actor] = { first: i, parks: {}, days: {}, logged: {}, rows: [], edits: [] };
      g.last = atTime(e.at); of[i] = g;
      if (edit) { g.edits.push(e); return; }
      g.rows.push(e);
      if (e.detail && e.detail.date) g.logged[e.detail.date] = 1;
    });
    function parksOf(e){ return (e.detail && e.detail.at) || [{ park: e.subject }]; }   // "2 parks" is not a park: the worker sends which
    function capped(n, now){ return now == null ? n : Math.min(n, now); }
    // Once per sitting: which changes add to it, and whether it is one line.
    function settle(g){
      if (g.settled) return; g.settled = 1;
      var old = {};
      g.edits.forEach(function(x){ var d = x.detail;
        if (!g.logged[d.date]) old[d.date] = (old[d.date] || 0) + (d.added || 0) - (d.removed || 0); });
      // Rides added to a day logged some other time: that day is in the sitting too.
      g.extra = Object.keys(old).filter(function(k){ return old[k] > 0; }); g.old = old;
      g.rows.forEach(function(x){ if (x.detail && x.detail.date) g.days[x.detail.date] = 1; parksOf(x).forEach(function(p){ g.parks[p.park] = 1; }); });
      g.edits = g.edits.filter(function(x){ return g.logged[x.detail.date] ? x.detail.added > 0 : g.extra.indexOf(x.detail.date) >= 0; });
      g.edits.forEach(function(x){ g.days[x.detail.date] = 1; parksOf(x).forEach(function(p){ g.parks[p.park] = 1; }); });
      g.one = g.extra.length || Object.keys(g.parks).length >= PARKS_MIN || Object.keys(g.days).length >= DAYS_MIN;
    }
    var out = [];
    list.forEach(function(e, i){
      var g = of[i];
      if (!g || !g.rows.length) { out.push(e); return; }   // changes with nothing logged around them
      settle(g);
      if (!g.one) {
        if (e.kind !== 'rides') return;
        // Rides added by a change go on the newest line for that day.
        var dt = e.detail && e.detail.date, more = 0;
        if (dt && !(g.used || (g.used = {}))[dt]) { g.used[dt] = 1; g.edits.forEach(function(x){ if (x.detail.date === dt) more += x.detail.added; }); }
        if (more) { var n1 = capped((e.detail.rides || e.n || 0) + more, e.detail.now);
          e = Object.assign({}, e, { n: n1, detail: Object.assign({}, e.detail, { rides: n1 }) }); }
        out.push(e); return;
      }
      if (g.first !== i) return;
      var fresh = 0, by = {}, parks = [], per = {};
      function add(x, n){
        var d = x.detail || {}, dk = d.date || d.about || '', whole = d.at && g.logged[dk], day = per[dk] || (per[dk] = { n: 0, now: d.now });
        day.n += n;
        parksOf(x).forEach(function(p){
          var k = p.park + '|' + dk;
          if (!by[k]) parks.push(by[k] = { park: p.park, date: dk || null, rides: 0 });
          // d.at is that day as it stands, already whole; a single park's row is its own part.
          // A year or month (`about`) carries its own save's rides, not a day's.
          by[k].rides = d.about ? by[k].rides + (d.at ? p.rides : n) : whole ? Math.max(by[k].rides, p.rides) : d.at ? by[k].rides : capped(by[k].rides + n, d.now);
        });
      }
      g.rows.forEach(function(x){ fresh += (x.detail || {}).newCredits || 0; add(x, (x.detail || {}).rides || x.n || 0); });
      var seen = {};
      g.edits.forEach(function(x){ var dt = x.detail.date;
        if (g.logged[dt]) add(x, x.detail.added);
        else { add(x, seen[dt] ? 0 : g.old[dt]); seen[dt] = 1; } });
      var rides = Object.keys(per).reduce(function(t, k){ return t + capped(per[k].n, per[k].now); }, 0);
      // The same park on two dates is two entries in the list but one park.
      out.push(Object.assign({}, e, { kind: 'rides', n: rides, detail: { rides: rides, newCredits: fresh, parks: parks, count: Object.keys(g.parks).length,
        days: Object.keys(g.days).length, about: g.rows.some(function(x){ return x.detail && x.detail.about; }) } }));
    });
    return out;
  }

  // A batch of database changes is one line (Carter, 2026-12-01): every coaster
  // added, merged, relocated, renamed, removed or updated, chained while each is
  // within two hours of the next (Carter, 2026-12-14: "auto group additions within 2 hrs
  // to one item"), when there are 5 or more, reads "339 coasters added,
  // 12 merged and 3 relocated". Park merges and renames and model changes keep
  // their own lines; so does anything riders did. The worker folds them the
  // same way (?fold=1, foldActivity) so a short list counts the whole batch:
  // Home read 40 rows and said "28 added" where /updates said 115.
  var FOLD_MS = 2 * 60 * 60 * 1000, FOLD_MIN = 5;
  var FOLD = { coaster_added: 'added', coaster_merged: 'merged', same_ride_set: 'relocated', coaster_renamed: 'renamed',
               coaster_deleted: 'removed', coaster_edited: 'updated', model_assigned: 'updated', clone_set: 'categorized' };
  var FOLD_ORDER = ['added', 'merged', 'relocated', 'renamed', 'removed', 'updated', 'categorized'];
  function foldAdds(list){
    var cluster = new Array(list.length), groups = [];
    for (var i = 0; i < list.length; i++) {
      if (cluster[i] != null || !FOLD[list[i].kind] || isDayOnly(list[i].at)) continue;
      // Chained, not a fixed window: the batch runs on while each change is
      // within two hours of the one before it (Carter, 2026-12-14: an update
      // an hour all day should end as one line, "keep it all together").
      var last = atTime(list[i].at), g = { first: i, members: [] };
      for (var k = i; k < list.length; k++) {
        var e = list[k];
        if (isDayOnly(e.at) || !FOLD[e.kind] || cluster[k] != null) continue;
        if (last - atTime(e.at) > FOLD_MS) break;
        cluster[k] = groups.length; g.members.push(e); last = atTime(e.at);
      }
      groups.push(g);
    }
    var out = [];
    list.forEach(function(e, idx){
      var c = cluster[idx];
      if (c == null || groups[c].members.length < FOLD_MIN) { out.push(e); return; }
      if (groups[c].first !== idx) return;
      var counts = {}; groups[c].members.forEach(function(m){ var t = FOLD[m.kind]; counts[t] = (counts[t] || 0) + 1; });
      out.push({ kind: 'coaster_bulk', at: e.at, n: groups[c].members.length, detail: { counts: counts } });
    });
    return out;
  }
  function bulkLine(e){
    var c = (e.detail && e.detail.counts) || { added: e.n }, parts = [];
    FOLD_ORDER.forEach(function(t){ if (c[t]) parts.push(Number(c[t]).toLocaleString() + ' ' + (parts.length ? '' : (c[t] === 1 ? 'coaster ' : 'coasters ')) + t); });
    var last = parts.pop();
    return esc((parts.length ? parts.join(', ') + ' and ' : '') + last);
  }

  function mount(opts) {
    var feedEl = opts && opts.feed;
    if (!feedEl) return null;
    var noteEl = opts.note || null, filterEl = opts.filter || null;
    var limit = opts.limit || 0;
    var EVENTS = [], FILTER = 'all';
    // The You & friends filter (Carter, 2026-12-22; it was You for a few hours):
    // what you and the riders you follow did, read on its own, and as far back
    // as the read goes rather than the last `days`. Not coasters added to the
    // site (Carter, same day). null until it arrives.
    var MINE = null, ME = null, WITH = null, NOPE = [];
    var WHO = null, NOT = null;
    // Local midnight at the start of the oldest day still in the window.
    var SINCE = 0;
    if (opts.days) { var d0 = new Date(); d0.setHours(0, 0, 0, 0); d0.setDate(d0.getDate() - (opts.days - 1)); SINCE = d0.getTime(); }
    // Kinds left out: Home's list leaves out park days, which are tickets above it.
    var SKIP = {}; (opts.skip || []).forEach(function(k){ SKIP[k] = 1; });
    if (opts.who) { WHO = {}; opts.who.forEach(function(s){ WHO[s] = 1; }); }

    function render(){
      // "joined" and "created an account" for the same rider are one event.
      var you = FILTER === 'you', ALL = you ? MINE : EVENTS;
      if (!ALL) { if (feedEl.dataset.saved) return;   // Home's copy from last time stays up
        feedEl.innerHTML = '<div class="empty">Loading&hellip;</div>'; return; }
      var claimed = {}; ALL.forEach(function(e){ if (e.kind === 'claimed' && e.actor) claimed[e.actor] = 1; });
      var list = groupRuns(ALL.filter(function(e){
        if (e.kind === 'user_added' && e.actor && claimed[e.actor]) return false;
        if (WHO && !(e.actor && WHO[e.actor])) return false;
        // Only what riders did to their own counts: an admin adding coasters
        // or renaming parks is the shared list changing, not friend news
        // (Carter, 2026-11-20: "the 'you & friends' list shows new coasters").
        if (WHO && !RIDER_KINDS[e.kind]) return false;
        if (NOT && e.actor && NOT[e.actor]) return false;
        if (SKIP[e.kind] && e.kind !== 'rides') return false;
        if (you) return true;
        if (SINCE && atTime(e.at) < SINCE) return false;
        if (FILTER === 'database') return !RIDER_KINDS[e.kind] && e.kind !== 'site_update';
        return true;
      }));
      list = foldDays(foldAdds(list));
      // Home's park days are the tickets above its list, but years being filled in are not
      // days out: a sitting of three or more days stays (2026-12-26).
      if (SKIP.rides) list = list.filter(function(e){ return e.kind !== 'rides' || (e.detail && (e.detail.days >= DAYS_MIN || e.detail.about)); });
      if (limit) list = list.slice(0, limit);
      if (!list.length){
        feedEl.innerHTML = '<div class="empty">' + esc(you ? 'Nothing yet. Log a day or rank a few coasters and it shows up here.' : opts.empty || 'Nothing here yet') + '</div>';
        if (opts.onEmpty) opts.onEmpty();
        return;
      }
      var html = '', lastDay = null;
      COMPACT = !!opts.compact;
      list.forEach(function(e){
        var k = dayKey(e.at);
        if (k !== lastDay){ html += '<div class="day">' + esc(k) + '</div>'; lastDay = k; }
        html += '<div class="ev' + (RIDER_KINDS[e.kind] ? ' log' : '') + '" data-k="' + esc(e.kind) + '">'
          + '<span class="ic">' + icon(e.kind) + '</span>'
          + '<span class="tx">' + sentence(e) + '</span>'
          + '<span class="when">' + esc(clock(e.at)) + '</span>'
          + '</div>';
      });
      COMPACT = false;
      feedEl.innerHTML = html;
      if (!feedEl._cl) {
        feedEl._cl = 1;
        feedEl.addEventListener('click', function(ev){
          var b = ev.target.closest && ev.target.closest('button.cl'); if (!b) return;
          var ul = b.parentNode.querySelector('ul.cl'); if (!ul) return;
          ul.hidden = !ul.hidden; b.setAttribute('aria-expanded', String(!ul.hidden));
        });
      }
    }

    if (filterEl) {
      Array.prototype.forEach.call(filterEl.querySelectorAll('button'), function(b){
        b.addEventListener('click', function(){
          Array.prototype.forEach.call(filterEl.querySelectorAll('button'), function(x){
            x.classList.toggle('on', x === b);
          });
          FILTER = b.getAttribute('data-f');
          if (FILTER === 'you') loadMine();
          render();
        });
      });
      // First and the one it opens on when you are signed in; signed out there
      // is no "you" to show and All stays on.
      var yb = filterEl.querySelector('[data-f="you"]'), touched = location.hash === '#everything';   // Home's All updates
      filterEl.addEventListener('click', function(){ touched = true; });
      if (yb && global.CoasterHub && global.CoasterHub.me) global.CoasterHub.me().then(function(a){
        ME = (a && a.slug) || null; NOPE = (a && a.blocked) || []; yb.hidden = !ME;
        if (ME && !touched) yb.click();
      }).catch(function(){});
    }

    // Always the feed as it is now: sw.js hands an ordinary read its saved copy after half a second,
    // and /updates opened on yesterday's (Carter, 2026-12-29). With no signal the copy still shows.
    var LIVE = { cache: 'no-store' };
    function loadMine(){
      if (!ME) return;
      (WITH ? Promise.resolve(WITH) : global.CoasterHub.follows(ME).then(function(f){
        WITH = [ME].concat(((f && f.following) || []).map(function(x){ return x.slug || x; })
          .filter(function(s){ return s !== ME && NOPE.indexOf(s) < 0; }));
        return WITH;
      }).catch(function(){ return [ME]; }))
        .then(function(w){ return fetch('/api/activity?limit=500&riders=1&actor=' + w.map(encodeURIComponent).join(','), LIVE); })
        .then(function(r){ if (!r.ok) throw new Error('api ' + r.status); return r.json(); })
        .then(function(j){
          MINE = (j.events || []).sort(function(a, b){ return atTime(b.at) - atTime(a.at); });
          if (FILTER === 'you') render();
        })
        .catch(function(){ if (!MINE && FILTER === 'you') feedEl.innerHTML = '<div class="empty">Couldn&rsquo;t load this.</div>'; });
    }
    function load(quiet){
      if (FILTER === 'you') loadMine();
      // A short list (the home page) needs only enough rows to fold into its few
      // lines, not the 300 /changes reads: ranking saves and credit bursts fold
      // together, so a few rows per line is plenty.
      // A `who` feed is a few riders out of everyone, so it reads the long list.
      // Site updates (opts.site: /changes, and Home again since 2026-10-04): a static file written with each
      // working session on the site (Carter, 2026-09-27: "after every session
      // write a short summary of changes made to the site"). Its failure costs
      // the updates, never the feed.
      var site = opts.site
        ? fetch('/site-updates.json', { cache: 'no-store' }).then(function(r){ return r.ok ? r.json() : null; })
            .then(function(j){ return ((j && j.updates) || []).map(function(u){
              return { kind: 'site_update', at: u.at, text: u.text || '', items: u.items || [] }; })
              // A short list carries the newest one only; /changes has the rest.
              .slice(0, limit ? 1 : undefined); })
            .catch(function(){ return []; })
        : Promise.resolve([]);
      // Riders you blocked (2026-10-30) drop out of your feed entirely.
      var me = global.CoasterHub && global.CoasterHub.me ? global.CoasterHub.me().catch(function(){ return null; }) : Promise.resolve(null);
      // The full page also reads riders' rows on their own: a batch of a few
      // hundred new coasters filled the 300 newest rows, and the Users filter
      // came up empty (Carter, 2026-12-01).
      var full = !limit && !WHO && !NOT;
      var riders = full ? fetch('/api/activity?limit=300&riders=1', LIVE).then(function(r){ return r.ok ? r.json() : { events: [] }; }).catch(function(){ return { events: [] }; })
                        : Promise.resolve({ events: [] });
      return Promise.all([fetch('/api/activity?limit=' + (limit && !WHO && !NOT ? Math.max(160, limit * 8) : full ? 500 : 300) + (WHO ? '&riders=1&actor=' + opts.who.map(encodeURIComponent).join(',') : '&fold=1'), LIVE)
        .then(function(r){ if (!r.ok) throw new Error('api ' + r.status); return r.json(); }), site, me, riders])
        .then(function(both){
          var j = both[0], blocked = (both[2] && both[2].blocked) || [];
          var seenId = {}; (j.events || []).forEach(function(e){ seenId[e.id] = 1; });
          j.events = (j.events || []).concat((both[3].events || []).filter(function(e){ return !seenId[e.id]; }));
          if (blocked.length) j.events = (j.events || []).filter(function(e){ return blocked.indexOf(e.actor) < 0; });
          // Sort here rather than trusting the order back: the two `at` formats are
          // sorted as strings by SQL, which interleaves them. See atTime above.
          EVENTS = (j.events || []).concat(both[1]).sort(function(a, b){ return atTime(b.at) - atTime(a.at); });
          if (noteEl) {
            // Say plainly where the history starts. Nothing before the feed shipped was
            // timestamped anywhere, so the older entries are reconstructed from the
            // alias table and carry a date but not a time or a name.
            var back = EVENTS.filter(function(e){ return e.detail && e.detail.backfilled && !(SINCE && atTime(e.at) < SINCE); }).length;
            // "Recorded as it happens." went (Carter, 2026-09-26); the note is
            // only there now when it has something to explain.
            noteEl.innerHTML = back
              ? 'The ' + back + ' oldest entries were rebuilt from the '
                + 'record of former names &mdash; those have a date but no time, and no-one attached, '
                + 'because nothing before this page existed was ever timestamped.'
              : '';
            noteEl.hidden = !back;
          }
          render();
        })
        .catch(function(){
          // A failed refresh must not wipe a feed that is already on screen.
          if (!quiet) feedEl.innerHTML = '<div class="empty">Couldn&rsquo;t load recent changes.</div>';
        });
    }
    load(false);

    // The coaster list, only so a rename or a merge can say which park it was at.
    // Fetched alongside the feed rather than before it: the feed is what the page is
    // for, and it should not wait on 1,100 coasters to draw. When the list lands the
    // feed is drawn again with the parks filled in. A failure here is silent — the
    // sentences simply stay as they were.
    if (global.CoasterHub && global.CoasterHub.fetchCoasters) {
      global.CoasterHub.fetchCoasters().then(function(res){
        PARK_BY_ID = {}; PARKS = {}; COASTER_PARK = {}; NAME_BY_ID = {};
        (res.coasters || []).forEach(function(c){
          if (c.park){ PARK_BY_ID[c.id] = c.park; PARKS[c.park] = 1; }
          if (c.name) NAME_BY_ID[c.id] = c.name;
          if (!c.name) return;
          // Second sighting of a name means it names two coasters, and a link
          // built from the name alone would be a coin toss. Null it rather than
          // letting the last one win.
          COASTER_PARK[c.name] = Object.prototype.hasOwnProperty.call(COASTER_PARK, c.name)
            ? null : (c.park || null);
        });
        if (EVENTS.length || MINE) render();
      }).catch(function(){});
    }

    // Keep it live. Ranking in another tab merges into one line here as you work, so
    // the page is worth watching rather than reloading. Only while it is on screen —
    // a background tab polling forever is rude to the phone it is sitting on.
    if (opts.poll) {
      setInterval(function(){ if (document.visibilityState === 'visible') load(true); }, 60000);
      document.addEventListener('visibilitychange', function(){
        if (document.visibilityState === 'visible') load(true);
      });
    }
    // Leaving riders out can empty a short read, so it reads the long one again.
    function exclude(slugs){
      NOT = {}; (slugs || []).forEach(function(s){ NOT[s] = 1; });
      return load(true);
    }
    return { reload: load, render: render, exclude: exclude };
  }

  global.CoasterHubFeed = { mount: mount };
})(typeof window !== "undefined" ? window : globalThis);
