# CLAUDE.md

Working notes for Claude Code sessions on this repo. Short on purpose — the long
version, with every decision and why it went that way, is **`COASTERHUB_HANDOFF.md`**.
Read that before anything non-trivial, and add to it when a call gets made, so the
next session doesn't undo it.

Static site (HTML/CSS/vanilla JS) on Cloudflare Workers, D1 for data, R2 for avatars.
Live at coasterhub.org. **Push to `main` and it deploys** — no PRs, Carter's call.
Carter, 2026-09-24: *"everything I say please push to main unless you need to clarify
anything"* — so ship each ask straight to `main` without asking first, even when the
session was started on a feature branch. **Except major changes — ask first** (Carter, 2026-09-27: *"Ask before you do major changes
such as bottom bar on mobile. It's pretty good as is so just looking for improvements"*).
Navigation, page structure, a redesign of a whole page, anything that moves where things live:
propose it and wait. Fixes and small improvements still go straight to `main`.
**"Manufacturer", never "maker"**, in anything riders read (Carter, 2026-12-26).
**No period on short copy** (Carter, 2026-12-28): headings, counts ("610 credits"), one-line subtitles, "Nothing matches".
Two short facts on a line get a " · " between them. Full sentences in a paragraph and error messages keep theirs. So do Home's
signed-out lines ("Track your credits."), which Carter wants to replace altogether, and the three big
numbers on a profile ("179 credits." / "179 ranked." / "527 rides."; Carter, 2026-12-28), and "Not on your count yet." on Home's card (Carter, 2026-12-29).
**Page names and titles capitalise the first word only** (Carter, 2026-12-29): "Terms of use", "Trip planner", "Patrick's profile". This replaces the older Title Case top-bar titles.
**The name is "Coaster Hub", two words**, in replies, pages and copy (Carter, 2026-12-14:
"coaster hub two spaces again please"); `coasterhub` only in the domain and code.
And keep replies short: say what changed once (no migration numbers in replies;
Carter, 2026-12-04: "I don't need migration number every time"),
and leave out the local test-harness narration (still run the checks; just don't report them).

## Write a site update for /updates, every session

Carter, 2026-09-27: *"after every session write a short summary of changes made to the
site. say if i'm in here making changes within 2 hrs they're grouped together otherwise
they're separate entries"*. **`site-updates.json`** feeds the "Site update" rows on
/updates (and its Site filter). With each push that changes what riders see:
- If the newest entry's `at` is within 2 hours of now, fold your change into its `text`
  and move its `at` to now. Otherwise put a new `{at, text}` on top.
- `text` is **at most two sentences, major highlights only** (Carter, 2026-09-27: "Always
  limit to two sentences with major changes it doesn't matter if it doesn't include
  everything done"). When folding into an entry, REWRITE it to two sentences — never
  append a third. Minor changes get a fragment, not a sentence, and only the
  couple that riders would notice ("Also: relocated rides list their other
  stops, park search handles typos"; Carter, 2026-12-01). Keep it to about
  200 characters so it shows whole in the two lines Home gives it, with no
  "..." (Carter, 2026-12-01: "Keep it two lines"). `at` is UTC ISO
  (`date -u +%Y-%m-%dT%H:%M:%SZ`). Skip handoff/CLAUDE.md-only commits.
- **No new parks or coasters in it** (Carter, 2026-10-17: "remove new parks from the
  /updates site updates"). Data additions already show on /updates as their own
  activity rows; a site update is for what changed about the site itself.

## The iPhone and Android apps stay identical

Carter, 2026-12-08: *"every time I ask for an iphone/google play update it applies
to both because we want the apps to be exactly the same."* Any native change (icon,
launch screen, plugin, version) goes into both `app/ios` and `app/android` in the
same push, with the same version number (iOS MARKETING_VERSION = Android
versionName). Building iOS (`ios.yml`, TestFlight) and Android (`android.yml`, .aab
on the `android-test` release, uploaded to Play by hand) both follow. Carter plans one
Play upload near the end of the 14-day closed test (7 of 12 testers on 2026-12-08).
The one exception: the iPhone has a light and a dark icon, Android only the dark (it has
no such switch; Carter knows, 2026-12-22).
**Store banners stay
centred:** a phone shows only a ~1.55:1 centre crop of the header, and a left-set logo got
jammed on its edge (Carter, 2026-12-22: "make the spacing not messed up ... remember that").
`make-banners.mjs` checks it.

## The impeccable design skill

Paul Bakaus's **impeccable** (Apache 2.0, github.com/pbakaus/impeccable, copied at
commit 508d7e8, v4.5.0) lives in the repo as a project skill — `.claude/skills/impeccable/`
plus its helper agents in `.claude/agents/` — because cloud sessions refuse plugins
("Plugins aren't available in this environment", Carter 2026-10-02). So `/impeccable
critique`, `audit`, `polish` … work in any session here. Its launcher downloads a binary
to `~/.impeccable`, not the repo. To update: copy `plugin/skills/impeccable` and
`plugin/agents` from a newer checkout over these. Its critiques land in `.impeccable/`.
`.claude/` and `.impeccable/` are in `.assetsignore` — never served from coasterhub.org.

## Never access rcdb.com

Carter, 2026-11-05: "I don't want you to ever access it, I can just do
screenshots." No fetching, no curl, no web-fetch agent, no environment change
that allows it. Coaster and park data comes from the RCDB screenshots Carter
sends. (The coasterhub cloud environment had rcdb.com allowed for a few
minutes that day; it was removed at his request.)

## What this sandbox can and cannot reach

Reachable: GitHub, npm, usually the CDNs.

**Not reachable over the network: coasterhub.org, Cloudflare's own endpoints,
Resend, map tile servers, coaster-count.com.** The egress proxy denies CONNECT to
all of them, and so does the server-side fetcher WebFetch. Re-tested many times
across sessions; it is the environment, not a transient failure. So you cannot
call the site's API, deploy, send a real email or load a basemap tile — the API
path runs in Carter's browser, not here.

**But D1 is READABLE from 2026-09-20**, through the Cloudflare connector Carter
added (`mcp__Cloudflare_Developer_Platform__d1_database_query`, database
`coasterhub`, id `f9fa05d4-c39f-434b-bccd-b5c5c0fd2ec2`). Use it: checking the
live row beats guessing from a snapshot, and it is how the Chupacabra mess was
finally diagnosed.

If that tool is missing (it signed out 2026-12-30), use `mcp__Cloudflare__execute`: POST `/accounts/${accountId}/d1/database/<id>/query`
with `{sql}`, reads and writes alike.

**Writes work too, when Carter asks for them** (2026-10-17: "for the sql thing
you can do it now right" — 037 and the Lightning Rod merge ran this way). The
session's safety check refused a write made on my own initiative and refused a
session granting itself a standing permission; it allowed writes Carter had
just asked for. So: still write the migration file (reasoning in comments,
idempotent, dry-run first), then run it one statement per call, SELECT before
any UPDATE/DELETE, verify after, and start the Sync static JSON action. SQL
skips the Worker, so add the `activity` rows it would have written
(coaster_added {id, park}, coaster_renamed {id, from, park}, coaster_merged
{from, to, fromName, park}, park_renamed …) or the change never reaches
/updates — Carter wants every data change there.

The GitHub connector can also start Actions, which matters for the next section.

## How a data change actually ships

1. **A migration file.** `migrations/NNN-name.sql`, with the reasoning in comments.
   Dry-run it first against `node:sqlite` using the repo's `coasters.json` and
   `<rider>.json` snapshots — they are real exports, so "670 → 672" is checkable
   before Carter touches anything. Then he pastes it into the D1 console. Every
   database change since 001 has gone this way.

   **The console's query box is one line, and a paste loses the newlines** — at
   which point the first `--` comment swallows the whole file and D1 answers
   *"The request is malformed: Requests without any query are not supported."*
   The file is fine; the paste is not. Hand him
   `node tools/paste-sql.mjs migrations/NNN-name.sql` output (comments stripped,
   one statement per line; `--one-line` joins them) rather than the file, and
   keep writing the reasoning into the file, where it belongs.
2. **Or a browser-console `fetch`**, when the API already does what you want and
   Carter is signed in as admin. That path goes through the Worker, so it records
   activity and fires the repo-dispatch that re-syncs the static JSON. Raw SQL in
   the D1 console does neither — after SQL, the `<rider>.json` files sit stale until
   the Sync static JSON action is run by hand.

### The static JSON syncs itself after site edits; SQL still needs a manual sync

`coasters.json`, `parks.json` and each `<rider>.json` are the fallback the site
uses when D1 is unreachable, and they are what every local tool here matches
against. They are refreshed by the **Sync static JSON from D1** action. Since
2026-12-10 the Worker's `dispatchSync` really does start it after each write made
through the site (Carter replaced a dead `GITHUB_TOKEN` secret with a fine-grained
token, Contents read/write; the first `repository_dispatch` run ever was 20:17 UTC
that day). Raw SQL on D1 (the MCP tool, the console) skips the Worker, so after
SQL you still start the sync yourself. It also runs Mondays on a schedule.

**So refresh them yourself when the answer depends on them** — before matching
somebody's list, before quoting a count, and at the start of a session that will
touch data. Carter's standing ask (2026-09-20: *"make a note ... to pull it every
now and then"*):

```
Actions -> "Sync static JSON from D1" -> Run workflow   (or the GitHub connector's
                                                         run_workflow)
git fetch origin main && git pull --ff-only origin main
```

Started by hand it runs at once (edits on the site gather for 20 minutes) and commits only what actually changed. A sync run
that commits nothing means the snapshot was already current, which is also an
answer.

Write migrations so a second run is a no-op (`NOT EXISTS`, `IF NOT EXISTS`), and
match rows on something visible (name + park) rather than an id you read off a
snapshot. Never hand-edit a `<rider>.json` to fake a data change: D1 is the truth,
those files are the fallback, and the sync overwrites them.

## Adding parks and coasters from Carter's screenshots

The routine job: Carter sends RCDB screenshots (he takes them; **you never open
rcdb.com**) and you add what's missing. Migrations 121-169 are worked examples;
copy 167 (`167-six-flags-new-orleans.sql`) for the full pattern. Carter has
authorised running these on D1 yourself (the Cloudflare D1 MCP tool, database
`f9fa05d4-c39f-434b-bccd-b5c5c0fd2ec2`), so the paste-into-console path above is
no longer needed.

**Steps, every time:**
1. Query D1 first: does the park exist (try `LIKE`, names vary)? Do any of the
   coasters, or their relocation partners, already exist? What exact model/manu
   strings do similar rides use (`SELECT manu, model, COUNT(*) ... GROUP BY`)?
   Reuse an existing string; never invent a near-duplicate ("Maurer SC 2000" is
   stored as `Maurer Spinner`, a Zamperla Dragon as `Zamperla Powered`).
2. Write `migrations/NNN-name.sql` (next number), reasoning in the comments,
   idempotent (`WHERE NOT EXISTS`, `INSERT OR IGNORE`), rows matched by name + park.
3. Run it on D1 **one statement at a time**, then a SELECT to verify.
4. Commit + push to `main`, then trigger the **Sync static JSON** workflow
   (`sync-static.yml`, GitHub `run_workflow`).
5. Tell Carter in a few lines what went in, and ask about anything unclear.
No `site-updates.json` entry for data (see above).

**Archive first, every time** (Carter, 2026-12-24: "in every instance we address new
coasters please save archives beforehand of everyone affected so we can restore if
something goes wrong"). Before any SQL that merges, moves or deletes a coaster, copy
everyone holding it into `rider_archive` (migration 554 has the statement; the Worker's
`archiveRiders` does it for the site's Merge and Delete), check its counts against
live, and compare again after. Undated rows are real ride counts: move them, never
delete them as "duplicates".

**What each migration does, in order:**
- **Park:** `INSERT INTO parks (name, lat, lon, region, travel, city)`. Region is
  `"State, US"` for the US, the country name elsewhere (`"Germany"`, `"Kuwait"`,
  `"United Kingdom"`). `travel` = 1 for a travelling fair/showman, 2 for a cruise ship (no pin; region and city are its home port, 636), else 0.
  Also `city` (migration 515): the town as plain English text, NULL for travelling shows
  or when unsure. It is a label on park and coaster pages; nothing filters or counts by it.
- **Coasters:** one `INSERT ... SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER()
  OVER (), v.* FROM (VALUES ...) v WHERE NOT EXISTS (same name + park)`. Columns:
  name, park, type (Steel/Wood), manu, model, h (ft), s (mph), l (ft), inv, dur
  (seconds), yr, opened, openedPrec, closed, closedPrec, laps (1). Dates are
  `YYYY-MM-DD`/`day`, `YYYY-MM`/`month`, or `YYYY`/`year`; NULL what you don't know.
- **Never reuse a deleted id:** if the newest coasters were just merged or deleted, `MAX(id) + 1`
  hands their ids out again and old activity rows claim the new ride. Copy 538's id expression.
- **Activity:** a `coaster_added` row for each new coaster (copy 167's statement),
  with `'via', 'sql'` in its `json_object(...)` detail: without it the coaster lands in
  the Sources review's "Added by riders" tab (Carter, 2026-12-11: "don't need them to
  go into added by riders").
  A rename gets `coaster_renamed`; a new category `clone_set`. A rename that only changes
  punctuation or capitals gets NO row (Carter, 2026-12-26: "the name doesnt change these
  lines arent good"); the Worker skips those itself.
- **Former names:** `coaster_aliases (coaster_id, former_name, note, added)`, note
  `'rcdb'`. Use note `'renamed'`, with the day in `added`, only for a rename Carter
  reports happening now (it orders the names; no dates show, Carter 2026-12-22).
- **Categories:** after any batch of new coasters, re-run `migrations/216-categories-catch-up.sql`
  (all four statements). It adds every coaster whose model IS a category and writes the `clone_set`
  rows. Batman clones, Blue Fire clones (518) and Superman flyers are hand-picked, so add those by hand.
  A category's `note` shows to riders: maker and model only (613).
  `clone_members (coaster, group_id)` by `clone_groups.name`:
  Vekoma Boomerangs, Vekoma SLCs, Vekoma SFCs, Zierer Tivolis, Schwarzkopf Jet
  Stars, SDC Galaxis, Wacky Worms, Dragon Wagons (Wisdom), Go Gators, RES Roller
  Balls, Zyklons (Pinfari + Interpark, 284), Butterflies (Heege + Sunkid, 578), Batman clones. Roller Skaters are
  one model, `Vekoma Roller Skater`, in two categories by length: (207m) and (335m) (774; 216 sorts them). Add every matching new ride.
- **Relocations:** `same_ride (coaster, ride)` where `ride` is the HOME row's id,
  and the home links to itself too. The home is the row running now, else the
  latest one (a future row counts). Then a `same_ride_set` activity row per home
  (copy 167). If an old home exists, re-point its group (`UPDATE same_ride SET
  ride = new WHERE ride = old`). Stops at parks not in the DB are noted in
  `missing-parks.md`, not added. After linking, re-run `migrations/223-relocation-stats.sql`:
  it fills a relocated row's blank height/speed/length/inversions/duration/maker/model
  from the ride's other rows (dates are per location and are not copied).
  Coasterpedia park tables find moved rides too (2026-11-30): a row whose ride
  page lives at another park keeps it as open_raw k='page'. The review's add
  links such a stop itself (worker `linkMovedRide`); migration 282 links pairs
  already both on the site — re-run it after an import, then 223.

**Carter's naming and data rules:**
- English names only: no Hangul/Chinese/Hebrew unless the name itself uses it
  (keep `€uro Coaster`, `Wilde Biene`, `Marienkäferbahn`).
- Two rides with the same name at one park: the older one gets " (Old)"
  (`Wildcat (Old)`). Duelling/racing tracks are two rows, `X (Left)` / `X (Right)`
  or their side names (`Battlestar Galactica (Human)` / `(Cylon)`).
- SBNO spells are not recorded; a ride is operating or closed. Its closing date is
  when it last ran. A source's rough closing time ("c.1970s") is a year (the last
  named; a decade as its first year), and a closed ride with no closing time at all
  goes in as `closed '?'`, `closedPrec 'unknown'` ("date unknown") rather than being
  left out (Carter, 2026-11-25; this reverses the 2026-11-24 rule behind 222).
- **A rider's list that doesn't say which side of a two-sided coaster:** assume the left, or the first
  listed (Carter, 2027-01-02: "Whenever two sides just assume left/first").
- A ride that never opened at a park is left out (Alpen Coaster at Safariland).
- A relocated ride's storage-only stop (the source says stored / in storage /
  unbuilt there, no opening date) is left out too (Carter, 2026-12-01, migrations
  297-298). Its open_reviews 'add' row gets decision 'storage' with the source's
  status as the note; the review offers it again once a re-import changes that.
- Rides that closed last century go in like any other (Carter, 2026-12-14: "forget that
  old pre-2000 rule"; it used to say skip them unless he asked).
- Future rides: `yr` = the opening year, opened `'2027'`/`year`; the site shows
  them as Under construction. Unnamed ones are called `Unknown`.
- Model: no model when Carter says so; NULL beats a guess.
- **Keep models and categories consistent as you go** (Carter, 2026-11-30:
  "continue to assign models and categories to rides as you see fit to please
  keep everything consistent"). Whenever coasters are added or fixed, give
  each a model the site already uses when a source supports it (same maker's
  existing string; "Kiddie" for kiddie coasters), and re-run 216 so every ride
  whose model is a category joins it. No standing ask needed for this.
- **Log flumes (a select few), Disk'Os with a hill (no-hill ones aren't counted, don't add them; Carter, 2026-12-31), Bayern Kurves, Intamin FreeFalls and Butterflies (792) are Bonus** (shown as a small + after the name; Carter, 2026-12-28; 716, 717: "not standard credits but smaller additional rides only if people want to
  add them. Like Dudley"): `coasters.optional = 1`. MACK/Intamin water coasters stay ordinary credits, except five Carter made Bonus (801): Atlantis, Biberburg, Fuga da Atlantide, Water Jumper, Zum Rittersturz.
- Unnamed rides are `Unknown` ("Unknown (2)" for a second at the park). The
  review's add path does this itself for a source name of Q123 / "unknown…" /
  "unnamed…" (worker `openName`, Carter 2026-11-30).
- Filling in stats or a maker on an EXISTING coaster gets no activity row (Carter,
  2026-11-05: those "don't need /updates additions").

**Coordinates:** look them up yourself (Wikipedia/Wikidata via WebSearch; never
RCDB). If you can only estimate, place the pin anyway and add the park to the
estimated-pins list in `missing-parks.md` so Carter can send real ones.

**`missing-parks.md`** is the running to-do: the Boomerang park sweep (cross off
pages as they're done), relocation stops not yet in the DB, estimated pins, and
the model sweeps for later (SLCs, Zierer Tivolis, TOGO Ultra Twisters).

## Verify before pushing — pushing is deploying

- `node tools/test-rides-api.mjs` — the real `worker.js` against `node:sqlite`.
- `node tools/check-inline-js.mjs` — parses every inline `<script>`.
- `node tools/check-pages.mjs` — opens every page and fails on a script error or a
  "Couldn't load the data" box (needs the dev server; see its header). Run it after
  any edit or cleanup that touches page scripts: a deleted `var` broke /credits for
  everyone for half a day (2026-12-23) and parsing alone could not see it.
- For anything visual: `node tools/shot.mjs` (see the **coasterhub-ui** skill,
  `.claude/skills/coasterhub-ui/`, which is the UI checklist). It shoots phone +
  desktop, light + dark, signed in as a local copy of the test account;
  `--compare` diffs HEAD against your edits. After a deploy the **Live
  screenshots** action shoots coasterhub.org onto the `live-shots` branch.
  Underneath it is the real-worker harness (serve the repo's files,
  route `/api/*` and `/avatars/*` through `worker.js`, fake D1 with `node:sqlite`)
  and drive it with `playwright-core` + `/opt/pw-browsers/chromium`. Look at the
  screenshot. Reasoning about CSS has been wrong more often than the screenshot has.
  When a CDN is blocked, vendor the library from `node_modules` and route the
  request to it rather than skipping the check.

## Traps that have each cost a deploy

- **Show a height, length or speed through the units helpers** (2026-12-01):
  `CoasterHub.fmtLen(ft)` / `fmtSpd(mph)` for "94 m", or `lenVal`/`spdVal` plus
  `lenUnit()`/`spdUnit()` for a number and its label. Map and track distances: `fmtDist(miles)`. The data stays in feet
  and mph; riders pick ft or m in the footer or Account menu (default: metres
  outside the US). A bare `Math.round(c.h)+' ft'` shows feet to a metric rider.

- **The iPhone status-bar strip follows a light/dark flip only on the next page
  load** (2026-10-01, Carter's phone, both Safari and the home-screen app). The
  theme-color code in applyTheme (since 2026-08-03) is unchanged from when it
  flipped live, so this looks like iOS 26. A whole afternoon went on it: removing
  the theme-color tag left the home-screen app with no colour at all, removing
  the home-screen tags changed nothing, and reloading on every flip worked but
  Carter did not want the delay. Leave it unless iOS changes again. Also: this
  clone was SHALLOW (history from 2026-09-24 only) and that misled the diagnosis —
  run `git fetch --unshallow` before blaming a commit on a date.

- **Bump `HERO_V` in index.html when you change `#heroyou`'s markup.** Home draws
  a saved copy of the whole hero before the data arrives and fills the fresh
  numbers into it, so an old copy kept an old layout for good (a Log a day
  button on phones, 2026-11-29). Copies with another `HERO_V` are not drawn.

- **Bump the `?v=` on `style.css`, `lists.css` and `app.js` when you change them**
  (every `.html` links them; one `sed` over `*.html`). `_headers` says no-cache,
  but a home-screen web app kept serving a weeks-old `style.css` anyway — the
  dark-blue palette shipped and Carter's phone still showed the old one
  (2026-10-01). A new `?v=` is a new address, and nothing can serve a stale copy of it.

- **CRLF files:** `README.md`, `style.css`. Edit them
  in binary mode; a text-mode write flattens the line endings and the diff
  becomes the entire file. (Checked 2026-09-18: `index.html` is LF and has been
  for a while, and `stats.html` is gone — this list used to name both. Check with
  `git show HEAD:<file> | grep -c $'\r'` rather than trusting it.)
- **A phone photo is not the shape it looks.** It is a landscape bitmap plus an
  EXIF tag saying "rotate 90". Browsers apply that when DISPLAYING an `<img>`,
  so `naturalWidth/Height` and CSS backgrounds are upright — but
  `drawImage()`'s nine-argument source-rectangle form has a WebKit history of
  reading those coordinates in the RAW unrotated space, which crops a
  different region than the preview showed. `profile-edit.js` bakes every
  upload onto a canvas first (orientation applied once, in the plain
  three-argument draw) and measures that. This used to say no test here could
  see the bug, because a synthetic PNG carries no EXIF. **It can now:**
  `node tools/test-crop.mjs` (dev server + `playwright-core`) builds its own
  EXIF-tagged JPEG — an Orientation tag is 36 bytes in front of an ordinary
  file — whose every pixel encodes its own position, drives the real dialog,
  and reads the saved 256x256 back to prove it IS the region the preview
  showed. Run it if you touch the crop.
- **Workers cap PBKDF2 at 100,000 iterations.** Node's WebCrypto does not, so a
  higher number passes every local test and 500s in production.
- **CSS shorthands reset their longhands** (`background` kills `background-image`
  and `background-size`, `font` kills `font-size`), and a more specific selector
  added later silently wins every property it repeats — `.profedit button.edit`
  over `.profedit .av`/`.nm`/`.un`/`.bioline`, and a second `select.userpick`
  rule over the first `.userpick` one, which erased the picker's chevron for
  weeks. Five bugs so far, all this one family. Grep for an existing rule before
  adding another for the same thing, and never use the shorthands. (That picker
  is gone as of 2026-09-17 — the rider switcher is the hero badge — but the
  lesson is not.)
- **`.hero p + p` outranks a bare class.** The follow line is a `<p>` after the
  bio's `<p>`, so that rule — one class, two elements — was silently deciding
  both its margins and everything `.followline{}` said about them was dead. The
  rules are `.hero .followline` now. Seventh instance: before adding a rule,
  check what *already* matches the element, not just what you are writing.
- **A CSS rule that names an element rather than what it means** breaks the day
  the element changes. `.herocount h1 span{display:block}` was what put one hero
  number per line; the numbers became links, and all three collapsed onto one
  line. Same family as the shorthands above — sixth instance. **Eighth
  instance, 2026-09-19:** `.rrow .mhead .tiny` styled the little buttons inside
  a category's header, so when "Pull all back in" was added to `.excl` — the
  same button, a few lines down — it rendered as a raw browser `<button>`, serif
  face and all. The rule is `.rrow .tiny` now. Scope to the thing, not the
  place it first appeared.
- **A bordered circle with `background-size:cover` has a rim, and the rim reads as
  a shift.** `cover` fills the padding box, so a 1px border ring sits OUTSIDE the
  picture showing the background-colour; against a light edge it is a dark line,
  against a dark edge it vanishes, and the eye reads that as the picture sitting
  low. Cost an evening of re-cropping a crop that was right (2026-09-21).
  `background-origin:border-box` on every avatar circle; keep it there.
- **An inline `padding` beats every stylesheet rule, media query included.** The
  heroes set `--hero-t`/`--hero-b` and let `style.css` do the padding, which is
  the only reason the phone layout can tighten it. Give a new page those, not a
  `padding`.
- **Nothing may set `.hero .badge`'s `textContent` on `/count`, `/rankings` or a
  profile.** That badge is a `<button>` built by `CoasterHub.riderBadge()` and
  writing text into it takes the chevron and the menu with it. `account.html`'s
  badge is a plain one and is fine.
- **`.hero` is `overflow:hidden`.** Anything that has to escape it — a dropdown,
  a popover — gets clipped at the hero's bottom edge, and the shorter phone hero
  hides less of the damage. The rider menu lives at the end of `<body>` and is
  positioned `fixed` for exactly this reason, the same lesson `profile-edit.js`
  records for the crop dialog. Do not nest the next one inside the hero.
- **No `cache-control` does NOT mean "do not cache".** With no max-age and no
  validator a browser falls back to *heuristic* freshness and may serve a
  cached copy without asking — which is how a profile came back wearing its
  owner's previous picture after they replaced it. Every JSON answer is
  `no-store` by default now (`JSON_HEADERS`); `/api/coasters` and `/api/parks`
  opt back in with an explicit short max-age. A new endpoint that returns live
  or per-user data needs nothing; one that wants caching must say so.
- **`html{scroll-behavior:smooth}` makes every programmatic scroll an ANIMATION.**
  `scrollBy`/`scrollTo` do not jump, and a new call replaces the running animation
  before it has travelled — so anything that scrolls in a loop (the drag-to-reorder
  edge scroll) crawls no matter how big the numbers are. It asked for 5,531px over
  two seconds and moved 70. Pass `behavior:'instant'` for any scroll the code
  drives itself. It also confounds tests: read `pageYOffset` right after a
  `scrollTo` and you get a value from the middle of the animation.
- **`_redirects` placeholders must not be prefixes of each other.** `/manufacturer/:m/:model`
  never matched on Cloudflare (`:m` starts `:model`), so every model page was a blank
  white 404 live while `tools/dev-server.mjs`, which hand-copies the rules, served it fine.
  To test `_redirects` for real, run wrangler's local dev server — handoff, 2026-09-25.
- **Don't commit a `wrangler.jsonc` binding that isn't provisioned yet** — the
  automatic deploy fails on it.
- **What goes live is `.site/`, not the repo** (Carter, 2026-12-27, on our comments showing in
  the page source: "clean up backend stuff"). `wrangler.jsonc` runs `tools/build-site.mjs` on each
  deploy: it copies the repo and takes the comments out of every page, script and stylesheet.
  Keep writing comments in the repo; never put a note in a string or in visible page text.
  `node tools/dev-server.mjs --site` serves the stripped copy. The rest of this entry still holds:
- **The deploy uploads the whole repo folder, minus `.assetsignore`.** `.git`
  was not in it until 2026-11-30: a git pack passed Workers' 25 MiB per-file
  cap and every build failed silently for a day ("Asset too large"). Check a
  push actually deployed (the commit's "Workers Builds" check), and test with
  `npx wrangler deploy --dry-run --outdir /tmp/x` — it reports what the real
  build would choke on.
- **Playwright's `page.route` hides `cache:"no-store"` from sw.js**, so routed tests read
  saved copies that real browsers don't. `?fresh=1` on a GET skips the service worker; use
  it for any read a write is worked out from (/import's `loadHave`, 2026-12-26).
- **No `--` inside an XML comment** (Android `res/*.xml`): Gradle's resource merger
  rejects it, and a `--bg` in splash_colors.xml failed every Android build for a day
  (2026-12-08) without anyone noticing. Push emails were the only sign.
- **Code that needs a migration must degrade to a 503 naming the file**, never a
  500, because there is always a window where the code is live and the migration
  isn't.
