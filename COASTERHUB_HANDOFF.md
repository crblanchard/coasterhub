# Coaster Hub — Session Handoff

_Last updated 2026-08-05 by a Claude Code session._

This file is tracked in git on purpose so it syncs between machines. Commit your updates to it.

---

## 2026-12-24: Sources review said "0, all clear" with 21 coasters waiting

"Added by riders" looked up who holds each coaster one coaster at a time, and `rides` has no
index on coaster_id, so 500 candidates read the whole table 500 times (~30 million rows) on every
load. That, plus the Models tab reading most of `open_raw`, overloaded D1; the error was caught as
an empty list. Now: one pass over the rides already read, `open_raw` looked up by key from
`open_links`, and `reviewQuery()` retries once and then throws, so the page says it could not load.
Never turn a failed read into an empty list on this page. Carter then OK'd an index on
rides (581, `idx_rides_coaster`), added live the same day; the move's copy is a full export, so it
comes along, and NEW should have it (check in step 2).

## 2026-12-24: /stats has a scoreboard to screenshot

Carter: "something i can screenshot and post on IG to show how the site's doing well". The top
card (rides, riders, coasters, parks, countries) plus the most ridden coaster's photo fit one
phone screen. Riders is every account, the test one too (Carter: "should be 414"). The All time / 2026
switch came off at his ask. Credits and coasters ranked are on the
card in place of miles of track and inversions (Carter's pick, same day). Lists show five, the rest a tap away; the credits total came off.

## 2026-12-24: a random coaster's photo on maker, model, category and location pages

`CoasterHub.spotlight()` (app.js): a shorter version of Home's featured card under the
tiles, with the Global place and yours when it has them. Any coaster on the page can come
up, ranked or not (Carter: "truly random could be fun"); it is not limited to the top ones.
No card when twelve tries find no photo.

## 2026-12-24: a busy database read as "signed out"

Carter's Fill gaps save said "admins only" on an admin account, then worked a minute later. `haveAccounts()` returned
false on ANY error, so an overloaded D1 meant no accounts, so nobody signed in: 401s, and random signed-out screens
(`/api/auth/me` answered `account: null`, which clears the saved face). Now only "no such table" is a no; anything else is
asked once more, then thrown (500, which the pages treat as busy). A heavy `open_raw` LIKE scan (960k rows) was running at
the time: keep those off the live database. /sources/review also names the account when a save really is refused.

## 2026-12-22: city names on parks, and "Zamperla Kiddie"

- **`parks.city`** (migration 515) is a label only (Carter: "don't want to change how
  locations are structured tho"). Shown as plain text before the region link on park and
  coaster pages; region still drives every filter, count, URL and location page. Admins edit
  it in the parks editor. Offered and not built: search by city. Skipped: lists, city pages.
- From Coasterpedia/Wikipedia location text checked against the pins; 25 fixed parks were
  left blank as unconfirmed. China shows the city, not the district; Tokyo's wards are Tokyo.
- **"Kiddie" in lists has its maker in front** ("Zamperla Kiddie"; `maker()` in app.js). The
  stored model is still "Kiddie", and each maker already had its own Kiddie model page.

## 2026-12-22: Wikipedia approvals that overwrote good data (migrations 510-514)

The Dec 20-21 Sources approvals took opening years and makers from Wikipedia's model
tables over values already on the site. Carter checked a sample: the originals were
right, so all 21 years and 17 makers went back ("keep all the originals not the new
ones"). An approval changes `opened` but not `yr`, so `yr <> year(opened)` finds this
kind of overwrite. Two causes, both in the reader: "Unknown" matched "Unknown" on name
and park alone, and model pages got a maker from a wrong hand-made list (Pinfari's Z47
as Zamperla). The maker now comes from the page itself. Treat a source that disagrees
with a filled value as a question, not a correction.

## Project at a glance

- **What it is:** static site (HTML/CSS/vanilla JS) visualising roller-coaster counts for
  several riders. Live at **coasterhub.org** (also `coasterhub.carter-r-blanchard.workers.dev`).
- **Backend:** Cloudflare **D1** (`coasterhub`, id `f9fa05d4-c39f-434b-bccd-b5c5c0fd2ec2`) is
  the source of truth — tables `coasters` / `parks` / `rides` (**everyone**) / `users` /
  `rankings`. `worker.js` serves the API; `app.js` reads it with a **static-JSON fallback**,
  so the `.json` files in the repo stay as seed + safety net. If D1 is unbound every
  `/api/*` returns 503 and the site still works.
- **`credits` still exists but nothing reads it.** It is the backup from the 2026-07-29
  migration (see below). Dropping it is step 3 of `migrations/001-credits-to-rides.sql`,
  left commented out on purpose.
- **Deploy:** push to `main` → Cloudflare Workers Builds deploys automatically.

### How we work — commit straight to `main`, no pull requests

Carter's call (2026-07-28): **don't open PRs, just commit and push to `main`.** One
person owns this repo, every change deploys on merge anyway, and a PR per tweak was
mostly clutter on the backend. So:

```bash
git add -A && git commit -m "..." && git push origin main
```

What replaces the PR as the safety net — do these *before* pushing, because nothing
downstream will catch a mistake now:

- `node --check` any JS you touched, `node tools/check-inline-js.mjs` **always**, and
  `node tools/test-rides-api.mjs` if you went near `worker.js`. The inline check exists
  because a dropped `+` in a string concatenation once killed the whole script on
  `/log` and `/add` — no tab bar, no footer year, and Unlock silently did nothing.
  `node --check` does not look inside HTML.
- Actually render the affected pages and look at them. `playwright-core` + the
  pre-installed Chromium works in a sandbox: serve the repo as static files and the
  `/api/*` calls 404 and fall back to the static JSON, which exercises that path too.
  **Always check a phone width** — most bugs in this project have been mobile-only
  (unstyled pages from relative asset paths, header overflow, iOS overscroll).
- Write a real commit message. With no PR description, the commit *is* the record of
  why a change happened.
- Keep each commit self-contained, since it lands on production directly. To undo:
  `git revert <sha> && git push origin main`.

### Carter's Europe 2025 + Japan 2026 trips were copied to the others (2026-08-05)

Carter's rides from **Europe 2025** (2025-04-11 → 04-19, 98 rides / 66 coasters) and **Japan
2026** (2026-03-07 → 03-16, 64 rides / 46 coasters) were copied to the riders who were there,
written **straight to D1** rather than through the API (there is no bulk endpoint). The rule
was: **credits must not change** — only ride totals — so each rider only received rides for
coasters they already held.

| rider | what they got | rows | credits |
|---|---|---|---|
| cole | already had every coaster dated on the right days; only the **50 re-rides** were missing | 546 → 596 | 546, unchanged |
| max | Japan only, replacing his undated placeholders | 424 → 442 | 424, unchanged |
| sean | both trips, replacing his undated placeholders | 670 → 721 | 669 → **670** |

Two decisions worth keeping:

- **Max was not on the Europe trip.** He held *none* of its 66 coasters, so copying would have
  added 66 credits. Skipped — Carter confirmed.
- **An undated row is a placeholder, so it was replaced, not added to.** "I rode this, date
  unknown" plus the dated rides for the same coaster would count the ride twice. The inserts
  top up to Carter's exact per-coaster-per-day counts, so nobody exceeds his numbers.
- **Sean was missing three — settled 2026-09-16.** Supersplash (Plopsaland) and Free Fall
  (Nagashima) stayed off his list, Roller Coaster (Hanayashiki) was added on Carter's say-so
  (that is his +1 credit). The two left out were carried as a standing note in `RIDER_NOTES`
  in `stats.html` until Carter's call that everyone on those days has them:
  `migrations/009-sean-two-credits.sql` added both, dated to the days he was already logged at
  those parks, and he is now at **672 credits / 723 rides**. The note is gone and `RIDER_NOTES`
  is empty — the mechanism stays for the next one.

Direct SQL bypasses `recordActivity` and the `repository_dispatch` that refreshes the static
JSON, so activity rows were inserted by hand and the sync workflow was run manually
(Actions → *Sync static JSON from D1* → Run workflow). Remember both if you ever write to D1
directly again.

### Current data (2026-08-05)

Every rider lives in `rides`. "Undated" rows are credits with no known date — they
count toward credits, and are excluded from anything calendar-shaped.

| rider | rows | credits | Σ distinct id | undated |
|---|---|---|---|---|
| carter | 2,362 | 562 | 159439 | 0 |
| cole | 596 | 546 | 193652 | 243 |
| keltan | 795 | 795 | 448521 | 198 |
| max | 442 | 424 | 193116 | 378 |
| sean | 721 | 670 | 295201 | 559 |

coasters **1,114** · parks **247**

Checked against D1 on all three columns after the trip copy above; the static JSON in the
repo matches. **Sean and Max have dated rides for the first time** (their trip days), so their
pages now show timelines and day views for that slice — the capability flags turning on, not
new data appearing from nowhere. 63 of Sean's 668 original sheet rows are still not imported;
see the open task below.

The Σ column is a checksum. **Verify migrations on counts _and_ `SUM(DISTINCT coaster_id)`** —
counts alone hide a swapped pair, which is how a bad merge nearly went unnoticed.

### Key files

| file | role |
|---|---|
| `index.html` | home — combined unique credits + a card per rider, driven by `USERS` |
| `stats.html` | per-rider dashboard (KPIs, on-this-day, records, milestones, map, charts) |
| `rides.html` | the count, three ways: by-day cards, a flat ride table, or **Full list** (every coaster once, filterable). The last one was `coasters.html` until it was folded in here — see below |
| `add.html` | gated page for adding **parks and coasters to the shared database**, with duplicate detection. Desktop header + footer only — not in the mobile tab bar |
| `log.html` | the logger, two modes (a dated park day, or a list ticked off). **Middle** slot in the mobile tab bar since 2026-09-14. Signed in it skips the password gate and locks the rider to you |
| `account.html` | sign in, sign up, claim an invite, change password, sign out. Reached from the person icon in the header |
| `migrations/` | one-off SQL, not served (see `.assetsignore`) |
| `edit.html` | gated admin editor (coasters + parks, merge, geocode) |
| `database.html` | unlisted QC page, not in nav |
| `app.js` | data engine (`computeStats`) + nav (`initNav`, `USERS`, `userPageHref`) |
| `worker.js` | Worker entrypoint — static assets + JSON API |
| `tools/sync-static.mjs` | regenerate the static JSON from the live API |
| `tools/test-rides-api.mjs` | **183 endpoint tests** over `node:sqlite` (no network), including the whole of accounts |
| `tools/dev-server.mjs` | local stand-in for the Worker — serves the repo, mirrors `_redirects`, stubs the API so `/log`, `/add`, `/edit` can be driven in a browser. Password `letmein`. It answers `/api/auth/me` as signed-out: it has no accounts table, so to exercise real sign-in run `worker.js` against `node:sqlite` the way the test harness does |
| `tools/check-inline-js.mjs` | parses every page's inline `<script>`. **Run it before pushing** |
| `tools/build-aliases.mjs` | one-off: reconstructed the former-name table from git history |

### Rider data shape — one shape, since 2026-07-29

```
{user, rides:[{c:id, d:"YYYY-MM-DD"}, ...]}   // d absent/null = date not known
```

That is it. There used to be two storage modes — Carter one-row-per-lap in `rides`, everyone
else one-row-per-coaster in `credits` — and every read path branched on `users.mode`. They
could not be reconciled: a credits-mode rider logging a park day had the day silently
flattened away, and a rides-mode rider had nowhere to put a coaster they could not date.
That is what made a single add page impossible, so it went first.

**Anything you hand `computeStats` must be in that shape**, including synthetic input. It reads
`userInput.rides` or a bare array and nothing else — a `{credits:[ids]}` object computes on an
empty list and returns a full set of zeroes rather than throwing. The combined tiles on the
`/stats` hub did exactly that from the migration until 2026-08-06: "0 unique coasters, 0 parks,
0/0 states" sitting above per-rider cards that were all correct. If a panel reads zero while its
neighbours look right, suspect the shape of what was passed in.

Now **a credit is `COUNT(DISTINCT coaster_id)`** and **first-ridden is `MIN(d)`**. `rides.d`
was already nullable, so no schema change was needed. `users.mode` is still a column but is
`'rides'` for everyone and nothing branches on it.

`computeStats` derives three **independent** capabilities rather than storing them, and only
renders panels the data supports:

| flag | test | unlocks |
|---|---|---|
| `firstDates` | any row has a date | timeline (cumulative, new-per-year) |
| `rideCounts` | **rows > distinct coasters** — a re-ride exists | total rides, most-ridden, re-ride distance |
| `activity` | both of the above | calendar heatmap, rides/year, biggest days |

**`rideCounts` is deliberately not "has any rows".** A list ticked off leaves exactly one row
per coaster, which says nothing about how many times they were ridden — reading that as "rode
it once" would have Cole's page announce 546 rides he never claimed. Each flag flips on by
itself as a rider logs more; there is nothing to set and no migration to run.

Adding a rider (since 2026-08-05) = the **+ Person** button on `/import` or the **+** beside
the rider picker on `/log`, which `POST`s `/api/user`. Every picker, the home cards and the
combined total follow from `GET /api/users` — no `<name>.json` and no `USERS` edit needed.
Their `<slug>.json` appears on the next static sync. See "Riders come from D1" below.

---

## Architecture decisions worth knowing

### Location lives on the **park**, never on the coaster

`coasters.loc` was dropped from D1 and from `coasters.json` entirely. Every page derives a
coaster's location from `parks[coaster.park].region`. This was done because the two copies
drifted (coasters reading `"US"` while their park said `"Ohio, US"`).

Park regions are normalised: US parks are `"<State>, US"`, everything else is a country name.
Set a park's region once in the `/edit` Parks tab and every page follows.

### Static JSON auto-syncs after an edit

`worker.js` fires a GitHub `repository_dispatch` (`event_type: "edit"`) after **every**
successful D1 write — fire-and-forget via `ctx.waitUntil`, so it never slows an edit down.
`.github/workflows/sync-static.yml` catches it, waits **2 minutes** for edits to settle
(`concurrency: cancel-in-progress`, so a burst collapses into one run), runs
`tools/sync-static.mjs`, and commits the refreshed JSON to `main` **only if it changed**.
One editing session = one commit = one deploy.

Requires a **`GITHUB_TOKEN`** Worker secret (fine-grained PAT, Contents: read+write). It is
configured. Without it the dispatch is a silent no-op and nothing else breaks.

### The nav, and a rider's URL (2026-09-16)

Five pages, one order, everywhere — header, mobile tab bar, footer (2026-09-16, Carter's call):

**Riders · Rankings · Profile · Count · Log**

Riders is everyone and Profile is one person; they sit either side of the middle, which is the
easiest slot to hit with a thumb. **Home is gone from the nav and `/` 301s to `/riders`** — the
landing page was a tour of a site you are already on. `index.html` is untouched and still served
at `/home`, linked from the site map.

On a phone the **Profile tab wears your picture** when you are signed in and have one (see
`buildTabBar`), and the outline of a person when you do not — the same placeholder the riders
list draws. Tab links carry `data-nav` so the header's retargeting reaches them too.

**Profile always means YOUR profile** when you are signed in (2026-09-16) — header link and
mobile tab alike, on every page, including while you are reading somebody else's. It is the way
back: landing on your own page re-remembers you, so Count and Rankings come with you. Those two
still follow whoever you are reading, which is the point of the picker. `applyRiderLinks` holds
the rule and `myOwn` (from `/api/auth/me`) is null for a visitor, for whom Profile keeps meaning
the page they are on.

**"Viewing <name>" only appears on the three pages that show one rider** (`PER_RIDER`:
profile, count, rankings). On `/riders` it contradicted the page, and on `/log` the rider comes
from the form's own dropdown, so it was two answers to one question.

Add new is not a tab:

- **Log** is a button in the profile hero, under the number it changes, shown only to whoever
  may write to that count (its owner, or Carter for riders who haven't claimed their page). It
  keeps a footer link. It was the centre tab; a tab is somewhere you go, and this is something
  you do, to one rider's count.
- **Add new** stays desktop-header-and-footer, as it always was: admin only, occasional, and
  never one-handed at a park.

**Count** is `/rides` — the day log, every ride and the full credit list in one page. "Rides"
read as a twin of "Log" and neither label said which one wrote.

**Your own profile lists what you can do** (2026-09-16): under the two numbers, three buttons —
**Log a day**, **View your count**, **Update your rankings**. Carter's ask was to make the
options visible rather than scattered across a header; the page already says what you HAVE, and
this says what you do with it. It reached six and came back to three: filling in old credits is
a button on the count page itself, and adding a missing coaster belongs to the shared list
rather than to yours.

Only "View your count" shows to everyone (it reads "View Sean's count" on his page, "See
everyone's rides" on the hub); the two writes would 401 on a visitor, so they appear for the
owner, or for Carter on a rider who has not claimed their page. `?mode=list` on `/log` exists
for the count page's button — the log's two modes are different jobs and a link has to be able
to name one.

**`/stats` is gone (2026-09-16).** It used to serve two different pages from one file: a rider's
profile and the everyone view. They are two files now.

| page | file | URL |
|---|---|---|
| one rider | `profile.html` | `/user/<slug>` (a 200 rewrite; the browser keeps the pretty URL) |
| everyone | `riders.html` | `/riders` |

`/stats` 301s to `/riders`, which is what somebody typing it most likely wanted. The page key is
`profile` now, not `stats` — `PER_RIDER`, `TABS`, `data-nav`, `initNav('profile')`. A profile
with no person is not a thing, so `userPageHref(null, 'profile')` is `/riders`, and
`profile.html` with no rider in the URL redirects: to your own page if you are signed in, to
`/riders` if not.

**`/riders` opens like a front page** (2026-09-16), because it is one: the badge and the track
art came over from the old landing page's hero, the headline is "A home for your coaster count",
and two paragraphs follow — the first about the site ("Welcome to Coaster Hub. Track your
coaster count. Rank your credits. Log your rides."), the second about this page ("Pick a rider
below…"). `.hero p + p` styles that second one quieter and closer. Its `<title>` is the site's,
not the section's.

**The riders list** is one row per person in the same shape as the identity block on a profile
— picture, name, `@username`, then the count as a quiet line underneath ("562 credits / 2,394
rides"). One number sits on the right: **coasters ranked**, from `/api/rankings/<slug>`, one call
each. Parks came out; four numbers of equal weight made every rider read as a spreadsheet row.
The whole row is the link. Underneath the list is the **recent-changes feed**, the same one
`/changes` draws.

`adoptUsers()` carries `avatar` through from `/api/users` — it used to rebuild the list as
`{slug, name}` only, which is why every row drew an initial instead of a photo.

**`changes-feed.js`** is that feed, lifted out of `changes.html` so both pages can draw it:
`CoasterHubFeed.mount({ feed, note, filter, limit, poll })`. `/changes` mounts it whole, with its
filter bar and a 60s refresh; `/riders` mounts twelve rows with neither. Its CSS moved to
`style.css` for the same reason. Add an event kind in one place now, not two.

**A ranking opens read-only, even your own** (2026-09-16). `#mine` carries `.readonly` from the
markup; whoever may edit gets an **Edit** button, which takes it off and brings back the drag
handles, the row buttons, the Add coasters tab and Save. A ranking is read far more often than
it is changed, and a screen of drag handles is a screen you can break by mis-tapping. It also
means your own list looks exactly like everybody else's until you ask for it not to.

Rows are deliberately tight — a ranking is scanned down a screen, so height is coasters you
cannot see. On a phone the name and park used to wrap, which made every row a different height;
both ellipsise now. Editing, the number tucks against the drag handle rather than sitting apart
from it, because everything it is not is name and park.

**`/rankings/all` is the whole shared list** (2026-09-16) — `rankings-all.html`, reached by a
200 rewrite. `/rankings` shows the ten most agreed-on and links here when there are more; it is
deliberately not in the nav. Two sort orders, because "agreed on" means two things: how many
people rank it, or how high the people who rank it put it. Each row names who has it and where
they put it. Only coasters on more than one list qualify — one person's number one is not a
consensus.

The `/rankings` summary itself was reordered the same day: **shared favorites above each
rider's list**, which is the interesting half and was sitting under six cards of other people's
top fives. Those cards are smaller now and show three names instead of five.

**`/count` has three views** (2026-09-16): **Rides** (the day cards), **All coasters** (the credit
list that came over from `/coasters`), **All parks**. Deep links: `?view=list` and `?view=parks`.

The flat ride table went with this change — it was the same rides as the day cards with none of
the grouping, and its sort machinery (`cols`, `buildHead`, `renderAll`) came out with it. A
rider whose credits carry no dates has no day view, so they open on All coasters.

**All parks** is every park in the count, A–Z, each one a `<details>` that opens the way a day
does, listing the coasters ridden there with lap counts. A day answers "what did I ride that
afternoon"; a park answers "what have I ridden here, ever", which is the question you have
standing in a queue somewhere you have been before. Undated credits DO appear here, unlike in
the day view — a credit with no date still happened at a park.

**No dates on a park row** (2026-09-17). Each row used to carry the date that coaster was first
ridden, and nobody could read it: on a park card the obvious meaning is "when I was here", so a
park visited three times showed three different dates down one column. Dates belong to the
Rides view, which is organised by them. Carter's call.

**The model on every list row** (2026-09-17). `CoasterHub.maker(c)` returns the **model**, not
"manufacturer model": most models already carry the maker's name ("RMC Hybrid"), so the pair
read as a stutter — "Rocky Mountain Construction RMC Hybrid". A coaster with a manufacturer
and **no** model falls back to the manufacturer, because there is no stutter to remove there
and "Philadelphia Toboggan Coasters" beats an empty space; with neither filled it returns an
empty string and no separator appears anywhere. `migrations/011-4d-models.sql` folded the maker
into the model for the three 4D coasters, whose model was the bare and meaningless "4D". It is used in four places: the `/count` park rows (beside the name, before the
status), and the sub-line of the three ranking lists — `/rankings`, `/rankings/all` and the
profile's top ten — where it follows the park and region. One definition in `app.js`, because
four copies of the same join is how they drift.

**Status and lifespan on a park row** (2026-09-17). What replaced it, and note it is a
different fact entirely: the COASTER's own years, not the rider's. Running coasters show the
opening year; defunct ones show the span they existed for — `1980–2013` — which says more than
either year alone. "Defunct" means the row has a closing date. The status word carries the
colour (`--accent2` teal for running, `--accent` red for gone, the site's own two accents) and
the years stay in the body colour, because the years are the fact and the status is the flag on
it. Both scopes, global and per rider. Below 560px the word collapses to a coloured dot — a
phone row has no width for a word, a span and a name. `opened` falls back to `yr` when only the
year is known, and a coaster with neither shows nothing rather than an empty gap.

**The global view drops every number that is a sum** (2026-09-17). Viewing everyone, "3 visits"
is not a trip anybody took, "21 rides" is six people's rides added together, and "×3" is not a
re-ride — so visits, the ride total and the per-coaster lap counts are all absent there. How many
coasters the park has between you survives being added up, so it is the one figure the card
keeps. A single rider's view is unchanged and keeps all four.

**The count page is `/count`** (2026-09-16), not `/rides` — `count.html`, `initNav('count')`,
`PER_RIDER`'s `count` key. It holds a rider's whole count (the day log, every ride, the full
credit list) and "rides" named one of the three. Both old paths 301 — `/rides` → `/count` and
`/user/<name>/rides` → `/user/<name>/count` — and `/coasters` now lands on `/count?view=list`.
Its hero carries **Log a day** and **Add to your count** for whoever may write to that count.
`count` joins `rides` in `RESERVED_SLUGS`; both stay, because both still resolve.

**A rider's profile is `/user/<slug>`**, not `/user/<slug>/stats`. The page opens with their
picture, name and count: it is the person, and `stats` was a filename showing through. Their
other pages keep the suffix because they are *about* that person — `/user/<slug>/rides`,
`/user/<slug>/rankings`. `_redirects` 301s the old form to the new one (after the
`/user/:name` rewrite line, since the first matching rule wins), and `<title>` is now
"<Name> — Coaster Hub".

Every link to a rider's page goes through `CoasterHub.userPageHref(slug, page)`. That function
is the only place that knows the shape of these URLs — header links, the rider picker, the tab
bar, the hub cards, the home page and `/account`'s redirects all call it. Build one by hand and
it will be the one that rots.

### A park and a coaster are pages now: `/park/<park>/<coaster>` (2026-09-20)

Wanted since 2026-09-17, built here. `park.html` and `coaster.html`, both reached by 200
rewrites in `_redirects` (and mirrored in `tools/dev-server.mjs`, which hand-rolls the same
rules).

**Why the park leads, and why there is no `/coaster/<name>`.** The park is the parent: a
coaster cannot exist without one, so chopping the last segment off a coaster's URL lands you on
its park, which is a page that exists. A flat coaster URL was never on the table — **93 names in
the database are used at more than one park** (`wacky-worm` at ten of them, `batman-the-ride` at
nine), while the **park+coaster pair is unique across all 1,114**. `/ride/<park>/<coaster>` was
the other candidate and lost on a word collision: in this codebase a *ride* is a logged ride by
a person (`/api/rides`, `DELETE /api/ride`), so `/ride/...` would read as somebody's log entry.
Singular `/park/` matches the `/user/<slug>` precedent, with the plural kept for an index.

**`CoasterHub.parkHref` / `coasterHref` are the only places that know the shape**, for the same
reason `userPageHref` is. Build one by hand and it will be the one that rots.

**The slug rule deliberately differs from `slugify()` in worker.js in one respect**: an
apostrophe is dropped rather than turned into a separator, so Knott's Berry Farm is
`knotts-berry-farm` and not `knott-s-berry-farm`. That is 27 parks and 51 coasters spelled the
way you would read them out, and it collides with nothing — the park slugs stay unique and so do
all 1,114 pairs. The two functions may diverge because they are not the same kind of thing: a
rider's slug is **stored** (their identity, a column in five tables, the URL they hand people),
so changing the rule that made it would rename existing riders; a park's is **derived** fresh on
every render and owned by nothing. Don't make them match again without moving the riders too.

**`park`, `coaster` and `ride` are reserved usernames now** (`RESERVED_SLUGS` in worker.js).

### A renamed park or ride keeps its URL (2026-09-20)

The database has recorded former names since the beginning — `coaster_aliases`, `park_aliases`,
both riding along inside `/api/coasters` and therefore inside the static `coasters.json` too —
and this is what finally spends them. `findPark` and `findCoaster` in app.js try four things, in
the order they are most likely: both segments as they stand; the park renamed and the ride not;
the ride rethemed at a park that kept its name; and finally the name alone, **but only where it
picks out exactly one ride**, since `wacky-worm` is ten different coasters and guessing between
them is worse than a 404. Measured against the real snapshot: 1,114/1,114 coasters and 247/247
parks round-trip, and 99/99 coaster aliases resolve.

**The pages do not redirect from inside the lookup.** They resolve the thing, then compare
`parkHref`/`coasterHref` of what they found against the URL asked for, and `replaceState` only
when the two differ. One rule — the canonical URL is whatever the current names spell — and no
path through the resolver can invent a loop. `replaceState` rather than `location.replace`
because the page is already drawn from the right row.

**`POST /api/admin/parks/rename` is new**, and is what makes this true for parks. Renaming a
park used to mean editing each of its coasters by hand, which recorded nothing — so `/add` would
offer to create the park again under its old name. This moves the coasters, moves or merges the
`parks` row (filling the survivor's gaps from the row going away, because the one being merged
*into* may be the one that never got geocoded), and writes the former name.

**`/edit` → Parks drives it**, under the coordinates that tab already edited — a Rename section
with its own button, deliberately not folded into Save park: coordinates are a correction, a name
rewrites every coaster in the park. Renaming onto a park that exists asks first, because a merge
does not come back by renaming in reverse. Note that **`/edit` does not load `app.js`** (it is
standalone on purpose, see the note by its `api()`), so nothing in there may reach for
`CoasterHub.*` — `check-inline-js` parses but does not run, so that mistake reaches the browser.

**Two known limits, neither a bug.** `Boomers` and `Boomers!` are former names of two *different*
parks and slugify identically, so that one old address lands on one of them; there is no right
answer in the data. And `park_aliases` is only written by the endpoint above — a park renamed by
editing coasters one at a time still records nothing.

**`migrations/016-alias-unique.sql`** dedupes both alias tables and puts a unique index on each.
That also makes an old line honest: `recordAlias()` has always said `INSERT OR IGNORE`, which had
nothing to ignore without a constraint. Dry-run against the snapshot: 101 → 99 and 9 → 7, second
run a no-op.

**The dev server now seeds the alias tables** (106 former names). It did not, which meant every
rename path above was untestable locally and *looked* fine, because every current name still
matched. That is exactly the class of thing this harness exists to catch.

### `min-width:0`, or a field grows out through its card (2026-09-20)

/log's date field pushed out past the right edge of its panel on a phone. The input was not the
problem and `max-width:100%` on it did not help, because **`.fld` is a GRID ITEM and a grid
item's min-width is `auto`** — it refuses to shrink below its content. An input wanting to be
wider than the card stretched `.fld`, and `max-width:100%` then resolved against the stretched
parent and capped nothing. Measured before the fix: a date field asked for 900px got all 900.

Three levels, all of them needed:
- `.fld{min-width:0}` — the grid item may shrink. **`/add` already had this**; /log did not,
  which is the whole difference between the two pages.
- `.grid{grid-template-columns:minmax(0,1fr) …}` — a bare `1fr` is `minmax(auto,1fr)` and the
  track will not go below its content either, the same trap one level up.
- `input[type=date]{min-width:0;max-width:100%}` — and `-webkit-appearance:none`, because iOS
  sizes the native control to its own content and will not shrink it.

Chromium cannot show this one: the same input measures 308px inside a 308px content box, an
exact fit with no slack, so it looks perfect right up until iOS's wider control meets it. Test
it by forcing the width (`el.style.width='900px'`) and checking it still renders at the card's
inner width — that reproduces what iOS does without needing iOS.

Not in `style.css`: a bare `input[...]` rule there reaches into /log, /add and /edit, which all
style their own forms — the same reason everything under `.profedit` is scoped.

### A coaster's year is its opening date, and is not typed (2026-09-20)

**`/edit` has no Year box.** `yr` is the opening year and nothing else: across the 572 rows
carrying both, it has never once disagreed with the year in `opened`. A second box for the same
fact is a second place to get it wrong, and it had already gone wrong — a coaster could sit
flagged "incomplete" for a missing year while showing a full opening date right beside it.
`readForm()` derives `yr` from Opened now, the way `/add` has always done, and sends it on
every save, so clearing the date clears the year with it rather than leaving one behind that
belongs to nothing. `STAT_FIELDS` asks for `opened` rather than `yr` for the same reason: the QC
flag should point at a field you can actually fill in.

**The column is labelled Opened**, on `/count`'s full list and on `/qc`. "Year" said nothing
about which year.

### Tried and taken out: tick boxes on a park page (2026-09-20)

`/park/<park>` briefly carried a checkbox per coaster that wrote an undated credit. Built,
shipped, and reverted the same day — Carter's call, he did not like it. The mechanics all
worked (`POST /api/rides` with `d:null`, a plain tick rather than a disabled box for coasters
with dated rides, counts patched instead of re-fetched); it was the idea he did not want, so
don't rebuild it as a bug fix. The commit is in the history if any of it is ever wanted.

### The QC table is `/qc`, and the count's everyone view is "Database" (2026-09-20)

`database.html` is `qc.html`, and `/database` 301s to `/qc` — after the global count's
headline became **Database**, two pages answered to that word, one of them unlisted and
admin-shaped. Every footer, the sitemap and `RESERVED_SLUGS` moved with it. Carter does his
fixing in `/edit` now and barely opens this page; it is kept because it is the only view that
shows the whole list with its gaps flagged.

### Everything on the global count links out (2026-09-20)

Park cards carry an "Everything at &lt;park&gt; →" line and linked coaster rows; day cards link
their coasters and their per-park headings; the full list links its Name and Park columns. All of
it goes through `clink`/`plink`, which fall back to plain text when a row has no park — a ride
whose coaster has left the shared list would otherwise point at `/park//<name>`.

The links are **not** in the `<summary>` of a card: an `<a>` there both navigates and toggles the
`<details>`, which is why the park's own link sits at the top of the opened body instead.

**Categories on the global count: asked for, deferred by Carter on 2026-09-20** ("nothing for now
we'll do this later"). The three shapes put to him were a fourth view beside Tracked days /
Parks / Coaster list, a Category column and filter in the full list, or a badge on every row.

### Asset paths must stay absolute

`/user/<slug>/…` URLs are **200 rewrites**, so the browser keeps the pretty path. A relative
`href="style.css"` there resolves to `/user/<slug>/style.css` → 404 → **completely unstyled
page**. All asset refs are root-absolute (`/style.css`, `/app.js`, `/mark.svg`), and
`stats/rides/rankings/add/log/database` also carry `<base href="/">`. `index.html` deliberately has
**no** `<base>` — it would break its in-page `#riders` anchor.

### The mark is one path, and the numbers are load-bearing (2026-08-05)

> **Superseded 2026-09-24: the mark is the Solid pin now** — a filled sky-blue map pin with a
> dark window in its head holding a small hill and the yellow car (Carter, picking from two rounds
> of sketches at claude.ai/artifact/HckVneQ1B1DBBwftkX54Q5: *"it shows like this is the hub, this is
> where stuff is"*). The window is `#111315`, the site's dark ground, so it reads the same on both
> themes. The 16px cut drops the hill and grows the car. Same five files carry it (`mark.svg`,
> `favicon.svg`, `favicon-small.svg`, `logo.svg`, `tools/render-icons.mjs`); icon links are at
> `?v=20260924b` and the OG image at `?v=4`. The track notes below are history.

The track in `mark.svg` is a **single continuous stroke** — lift hill, drop, under the loop,
around it, and out. It used to be three pieces: two teal fragments with a coral circle butted
against their ends, which read as a sticker parked next to a hill rather than part of the ride.
Two things carry the fix, and neither is decoration:

- **Entry and exit meet the loop on its tangent**, 45° either side of the bottom — `(50.22,
  32.72)` and `(36.78,32.72)` on a circle centred `(43.5,26)` with `r=9.5`. That is why there is
  no corner where they join.
- **The legs cross below the loop**, at about `(43.6,40.7)`. That crossing is what says
  "track". Remove it and the shape is a balloon.

Change one of those and you have to change all of them. (Colours since 2026-09-24: sky-blue
track `#4cc3ff`, yellow car `#ffcc1f` — the Launch Yellow palette.) The coral is now only the car — a
colour break mid-track was half of why the loop looked detached.

Four SVGs carry the same path and must stay in step: `mark.svg` (header), `favicon.svg` (tile,
no vertical supports), `favicon-small.svg` (16px: no ground line, no supports, no riders' heads,
fatter stroke), and `logo.svg` (mark + wordmark).

**Regenerating the rasters:** `favicon-16/32.png` and `apple-touch-icon.png` are rendered from
that geometry in headless Chromium (see the render script in a scratchpad, or rebuild it — it is
30 lines). `og-image.png` is **composited, not re-rendered**: only the 201×201 tile at `(500,92)`
(fill `#061121`, corner radius 45) is redrawn, because the wordmark and tagline in that file were
set in a font this container does not have and re-rendering the whole card would change the type.
`logo.png` is stale and unused by any page; nothing links it.

---

## The ride log (added 2026-07-28)

### `/rides` — public, per-rider, in the main nav

Reads `GET /api/rides/<slug>` with the usual static fallback. **Three** views:

- **By day** (default, dated riders only) — one expandable card per date: parks visited, ride
  count, coaster count; expanding lists each coaster with a `×N` lap count. 30 days/page.
- **All rides** — flat sortable table (Date / Coaster / Park / Location). 60 rows/page.
- **Full list** — every coaster in the count, once each, with manufacturer/model/height/speed/
  status and its own filters. This *was* the separate `/coasters` page.

Search + year + park filters apply to the first two. Four tiles (rides · coasters · parks ·
days out) recount live against the current filter.

Riders without a dated ride log still render: **Cole** and **Keltan** (first-ridden dates only)
get a "credit log" framing — each coaster once, on the day they first rode it; **Max** (credit
numbers, no dates) gets the flat table with a Credit # column. For those riders only the
**By day** button is hidden — not the whole switch, since Full list still applies.

#### Why `/coasters` was folded in here (2026-07-28)

For three of the four riders `/coasters` and `/rides` were showing the same set of coasters —
Cole, Keltan and Max have **zero** rides, so `/rides` was re-listing their credits in a
different order while `/coasters` listed the same credits in a table. Two nav slots, one
dataset. Carter's call: merge them, keep the name **Rides**, because more people logging
day-by-day is the direction this is going.

Mechanics worth knowing before touching it:

- The two views collide on **eleven element ids** (`q`, `head`, `body`, `count`, `reset`,
  `ui`, `err`, `loading`, `f_park`, `people`, `y`). The full-list markup therefore uses
  `c_`-prefixed ids, and its logic lives in the `CreditList` closure at the bottom of the
  file, which exposes only `open()`. Don't hoist anything out of it.
- `CreditList` loads **lazily** on first open, so the log isn't slowed by fetching the
  coaster table nobody may look at.
- `setView('list')` hides the log's own filters and has to hide `#dayview`/`#allview` itself,
  because `render()` — which normally does that — doesn't run for this view.
- `?view=list` opens straight on it. `/coasters` and `/user/:name/coasters` **301** there, and
  the "Full credit list" link in the Stats hero points at it.

### `/log` — **two modes** (2026-07-29), account-gated since 2026-09-14

Middle slot in the mobile tab bar (2026-09-14 — it is the easiest slot to reach with a
thumb, and logging is the thing done one-handed in a queue). Signed in, the gate is skipped
and the rider dropdown is locked to you; signed out, the shared password still works. One park picker, two ways to add:

**"Near me" sorts the park list by distance (2026-08-06).** 247 parks alphabetically is a long
scroll to reach the one you are standing in. The coordinates are already loaded with the parks,
so this is a **sort, not a lookup** — no service, nothing sent anywhere, the position never
leaves the browser. Parks within 60 miles go in a "Near you" group, nearest first with the
distance in the label; everything else stays A–Z below, including the 16 parks with no
coordinates, which can't be placed but must not disappear.

Three deliberate choices: it is a **button**, because a permission prompt nobody asked for is
worse than a scroll; the fix is kept for **two hours**, long enough for a park day and short
enough that tomorrow at a different park it doesn't silently sort by where you were yesterday;
and it **auto-selects** the nearest park only when it is within a mile *and* nothing is chosen
yet, so it can never move a park you set yourself.

| | **Coaster rides** | **Coaster credits** |
|---|---|---|
| date | shown, required | hidden, posts `d: null` |
| control | `±` stepper, every lap counts | one tick, whole row tappable |
| basket | `×3` lap counts | names only, "no dates" |
| button | Save day | Add to my count |

The only real difference is whether a date is attached; a toggle beats an optional date field
because the *controls* differ, not just the field. **Switching modes clears the basket** —
laps mean nothing in list mode and a tick means nothing in day mode.

List mode loads the rider's existing count and marks it: already-held coasters are shown but
inert (hiding them reads as missing data), and the ones you can still tick **sort to the
top**. Cedar Point reads "23 · 20 in your count" for Cole. Without this you are re-ticking
your own history blind.

Undated writes are guarded server-side: an entry is inserted only if the rider has **no** row
for that coaster, dated or not. Ticking something you already have adds nothing rather than
inventing a ride. A lap count on an undated entry still writes one row, because laps are
unknown. `d: null` is explicit — a *malformed* date is still a 400.

Pick rider + date + park, step lap counts up/down per coaster, save the whole day as one batch.

- Gate reuses the **exact** `/edit` pattern — `POST /api/admin/login` with an `x-admin-token`
  header, password cached in `sessionStorage` under `ch_admin`, so unlocking `/edit` unlocks
  this too.
- Date defaults to **today in local time** (built from `getTimezoneOffset()`, not
  `toISOString()` on the raw date — that logs yesterday for Carter's timezone after 5pm PT).
- Park dropdown lists every park with its coaster count. Leave the park blank and type 2+
  characters to search all coasters instead.
- Right-hand basket shows what's staged with running totals; Save posts once and reports the
  new grand total.
- **Adding a park** — the `+ Park` button beside the dropdown opens an inline form (name +
  region) and `PUT /api/park`. The new park is selected straight away and appears with `(0)`.
  It has no coordinates, so it is skipped on the map until someone runs the geocoder in
  `/edit`.
- **Adding a coaster** — `+ Coaster not listed` appears once a park is chosen (not while
  searching, since a new coaster needs a park to belong to). Name + Steel/Wood, then
  `POST /api/coaster`. The new coaster is **staged at one ride automatically**, because you
  are only adding it if you just rode it. Everything else — height, speed, year, maker — is
  left null for `/edit` later. A same-name coaster in the same park is refused client-side.
- **Both adds ask for confirmation first.** The write is immediate and there is no undo from
  `/log` — removing a bad row means `/edit`, or D1 directly. A test row got into the live
  table within minutes of shipping this, which is why the confirm exists.

### `/add` — the shared database, not your count (2026-07-29)

Same password as `/log` and `/edit` (`sessionStorage.ch_admin` — unlocking one unlocks all).
A locked visitor gets an explanation rather than a dead form, because `/add` is linked from
the public nav. Two forms: new coaster (name + park required, every spec optional) and new
park. The inline `+ Park` / `+ Coaster not listed` buttons **stay in `/log`** — the moment you
find something missing is mid-basket at a park, and bouncing to another page would drop it.

**The duplicate check is why this page exists** rather than being two more boxes on `/log`.
~50 duplicates have been merged by hand here. Two normalisations, because duplicates arrive
in two shapes:

- `norm` — lowercase, strip apostrophes (**every** lookalike: `'` `’` `ʼ` `` ` `` `´`), drop a
  leading "the"/"a", collapse punctuation. Catches `The Underground` → `Underground`,
  `Rollies Coaster` → `Rollie's Coaster`.
- `squash` — the above with **spaces removed**. The only way `SandSerpent` matches
  `Sand Serpent`.

**Picking a park also lists what's already there** (2026-08-05) — every coaster at that park as
a chip with type and year, right under the picker, before a name has been typed. The warnings
below only fire once a typed name looks like something already listed, which is too late for
the commonest case: not knowing the ride is there under a name you didn't think of. Anything
close to what is being typed is highlighted and floats to the front of the list.

Same park + exact match after normalising **blocks** the save and points at renaming the
existing row in `/edit` — renaming keeps everyone's rides attached, a second row strands them.
One name containing the other only warns. Same name at a **different** park just informs:
there are legitimately eight Boomerangs, and the useful reading is "check your park picker".

#### Anyone with the password can add — this is deliberate, and temporary

Carter's call (2026-07-29): let people add parks and coasters directly for now, because the
friction of asking him for every kiddie coaster is worse than the odd bad row. **The
eventual model is request-then-approve**: a rider proposes a park or coaster, it lands in a
pending state, and Carter approves before it joins the shared list.

Nothing in the schema supports that yet. When it is built it needs, roughly: a `pending`
flag (or a separate `proposals` table) on `coasters`/`parks`, an approval view, and the
public pages filtered to approved rows only. Worth doing at the same time as accounts —
"who proposed this" needs a real user identity, which the single shared password cannot
provide.

### `/import` — a whole list at once, and **nothing is skipped** (2026-08-05)

Password-gated, linked from `/log`. Paste a list or drop a `.xlsx`/`.csv`/`.tsv`/`.txt`; it
resolves each line and shows buckets to look over before anything is written.

**The rule this page is built around: a line that doesn't match is work to do, not a line to
drop.** Everything unresolved lands in the **Needs a hand** bucket, where each row carries a
park box (backed by one shared `<datalist>` of every park) and a ride dropdown, and is only
imported once both are set. The old "no park → skip those lines" default is gone; the setting
now defaults to **sort them out below**, with skipping as a deliberate choice.

How a row gets its guess:

- Park resolved, ride not found → the ride dropdown lists that park's coasters, plus an
  **Elsewhere** group for the same name at other parks (picking one moves the row's park —
  that's how a wrong or renamed heading gets corrected).
- No usable park → candidates come from `findAnywhere()`, which searches every coaster.
  **Only an exact name match that is unique in the whole database is taken automatically.**
  Substring and typo passes only ever populate the dropdown: "Batman: The Ride" is at nine
  parks, and a loose substring once auto-matched "Zzzz Nonexistent Coaster" to "Coaster" at
  Playland. The substring pass also requires the two names to be within 60% of each other's
  length for the same reason.
- Naming the park on one row **applies it to every other unfinished row under the same
  heading**, so a forty-line block costs one park lookup, not forty.
- A ride the rider already holds resolves but does **not** tick — it moves to *Already in the
  count* on the next check rather than promising a credit that never appears.

`FIXES` memoises every hand-picked ride against its source line, so re-checking the list,
saving, or hitting **reload** (after adding something on `/add` in another tab) never makes
anyone redo that work. The count next to the save button always says how many lines are still
unmatched, and the save confirm repeats it.

**Parsing changes that came with this**, both about not putting rides in the wrong place:

- A line opening a block that matches nothing — not a coaster at the park above, not a coaster
  anywhere — is carried as an **unknown park heading** rather than as a coaster. Previously
  everything under a park we don't have was silently credited to the park above it.
- The "first row is column titles" rule now requires **every** cell to be a header word
  (`park`, `coaster`, `name`, `date`, …). It used to drop any first line *containing* the word
  "park", which ate exactly the unknown-park headings above.

### Riders come from D1, not only from `USERS` (2026-08-05)

`GET /api/users` serves the rider list and `POST /api/user` (gated) adds one, so a new person
can be added from the **+ Person** button on `/import` or the **+** beside the rider picker on
`/log` and be logged for immediately — no deploy. The slug is derived from the name
(accent-folded, URL-safe), page names are refused, and a clash 409s.

`USERS` in `app.js` is now the **seed and the offline fallback**. `CoasterHub.fetchUsers()`
merges the API's list into it in place and caches it in `localStorage` under `ch_users`; the
cache is read synchronously at load because home/stats/rides read `USERS` while booting, so
without it a new rider would be missing from the page that fetched them. The cache stores the
API's list verbatim, so a rider removed from D1 stops being merged on the next load. Those
pages now also tolerate a rider whose `<slug>.json` doesn't exist yet (`fetchUser` falls back
to the API, and a failed read becomes an empty log instead of an exception), and
`tools/sync-static.mjs` takes its slug list from `/api/users` so new riders get static files.

A new rider's own pages work immediately — `/api/user/:slug` returns an empty ride log rather
than a 404 — they just show nothing until something is logged.

### Home: "Recent days out" opens in place (2026-08-06)

Each day on the home feed is a `<details>` that expands to the coasters ridden, with `×N` on
re-rides — the same shape as the day cards on `/rides`, built from data the page already has

**Neither one repeats the park on every row.** It shows only when the day actually spans more
than one park; otherwise it is already in the summary directly above, and on a phone it stole
the width the coaster names needed (`Flash: Vertical …`). Keep the two in step — they are the
same card in two places.
(it loads every rider's log and the coaster list to compute the leaderboard). The row used to be
a link to that rider's log; that link moved inside the opened panel, so nothing that was
reachable stopped being so.

**The mobile rule to watch:** `.fitem` is the `<details>` now, and the flex row is
`.fitem > summary`. The `@media` block still pointed `flex-wrap` at `.fitem`, which left the
summary unable to wrap — on a phone everything past the date ran off the side. The caret is last
in the markup but is reordered onto the first line at narrow widths, with `margin-left:auto` to
eat the slack; that is what forces the break, rather than hoping the column widths land right.

### `/changes` — the activity feed, and two things that bite (2026-08-06)

**Ranking saves are merged on write.** Building a list is dozens of small saves — drag one
coaster, save, drag the next — and one activity row each turned the feed into a column of
"Carter ranked 1 new coaster" with the total ticking up beside it. `recordRanking` in
`worker.js` merges a ranking event into that rider's previous one while it is **under an hour
old**: counts add up, `total` and `at` become the newest, and `detail.saves` keeps the honest
number of saves behind the line.

It merges on **write**, not on read, because the feed is fetched with a `LIMIT` — one long
ranking session would otherwise fill the whole page and push everyone else off it. `/changes`
*also* folds adjacent ranking events by the same rider on the way in, because the rows written
before this shipped are still one-per-save, and because a burst can straddle a fetch. A reorder
inside the window folds into the burst; on its own it still reads "reordered their rankings".

**`activity.at` holds two formats and they must not be compared as strings.** Anything the feed
recorded is a full ISO instant; the ~99 backfilled rows carry a bare `YYYY-MM-DD` and no time.
That combination produced day headings that ran Aug 6 → Aug 5 → Aug 4 → **Aug 5 again**, because
SQL sorted the two shapes as strings and `new Date("2026-08-05")` is midnight *UTC* — the 4th in
any western timezone — while the rest of the page used local midnight. `/changes` now parses a
bare date as **local** midnight (`atTime`), sorts on the parsed value client-side rather than
trusting the order back, and shows no clock at all on a row that never had one.

The page also refreshes every 60s while it is visible, so a ranking session in another tab grows
that one line as you work.

**Renames and merges name the park.** Two coaster names and no place is a riddle — the same
retheme lands at six Six Flags parks. New events carry `detail.park` (the rename path reports the
*new* park when an edit moved it too; a merge reports the surviving coaster's, falling back to the
one merged away, read before its row is deleted). The 99 backfilled rows never had it, but each
carries the coaster id it ended up as, so `/changes` fetches the coaster list **alongside** the
feed and fills the park in on a second render — the feed never waits on 1,100 coasters to draw,
and a failed fetch just leaves the sentences bare. Note the two shapes when reading old rows: a
merge written live puts the id in `from` and the name in `fromName`, while the backfill put the
**name** in `from`.

### Worker API

| Method | Route | Auth | Notes |
|---|---|---|---|
| GET | `/api/users` | public | `{users:[{slug,name}]}`, name-sorted. The rider pickers read this. |
| POST | `/api/user` | **gated** | `{name}` (optional `slug`). Derives a URL-safe slug, refuses page names (`stats`, `rides`, …) and 409s on a clash. Records a `user_added` activity event. |
| GET | `/api/rides/:slug` | public | One entry per ride **including the row id** (`i`) so a single ride is deletable. `d` is null when the date is unknown. Undated rows sort last. No `mode` field — there is one shape. |
| POST | `/api/rides` | **gated** | `{user, d:"YYYY-MM-DD"\|null, entries:[{c,n}]}`. Validates **every** coaster id up front and 400s the whole batch if any is unknown — a typo can't half-log a day. Laps clamp to 1–50. Chunks the D1 batch at 90 statements. Returns `{added, coasters, total, credits, date}`. |
| DELETE | `/api/ride` | **gated** | `{i:<row id>}` — undo a mis-tapped ride. Returns `{credits, rides}`. |
| PUT | `/api/rankings/:slug` | **open** | Ungated on purpose — `RANKINGS_NEED_TOKEN` is `false`. See below. |

**`d: null` is explicit, not a missing field.** A null date means undated and writes **one**
row per coaster, and only if the rider has no row for that coaster already — dated or not.
"I have ridden this" is not a second ride. A *malformed* date is still a 400; null is not a
free pass for bad input.

`added` counts what the database **actually wrote**, summed from `meta.changes` across the
batch — not what was asked for, since the undated guard skips coasters already held.

#### What's gated, and why it's split that way

Carter's call (2026-07-30), after briefly gating everything and disliking it:

| | gated? | reasoning |
|---|---|---|
| `/log` — logging rides | **yes** | writes counts every other page reads |
| `/add` — new parks/coasters | **yes** | writes the list everyone shares, and there's no undo outside `/edit` |
| `/edit` — merges, deletes, geocode | **yes** | destructive |
| **rankings** | **no** | ranking is the enjoyable part; asking Carter for a password to reorder his own favorites was friction in the wrong place |

The rankings exposure, plainly: anyone who finds `PUT /api/rankings/:slug` can reorder any
rider's list. It reaches nothing else — only the `rankings` table, counts are untouched, and a
scrambled order is fixable by dragging it back. That trade was made knowingly, not overlooked.
Flip `RANKINGS_NEED_TOKEN` to gate it; the page then needs its unlock UI back, which is in git
history at **c27b43b**. The test suite asserts the *current* state both ways, so flipping the
flag fails loudly rather than silently breaking the Save button.

### Tests

```bash
node tools/test-rides-api.mjs        # 112 tests, all passing
```

Runs the real `worker.js` router against `node:sqlite` standing in for D1 — no network, no
wrangler, no `npm install`. Covers auth, validation (a bad batch must write **nothing**),
dated and undated writes, the undated dedupe guard, lap clamping, delete, which routes are
gated and which are not, rider creation (slug derivation, reserved page names, clashes),
and a regression pass over `/api/coasters`, `/api/parks` and `/api/user/:slug`.

**The D1 shim must mirror `meta.changes`.** It used to return `{}` from `run()` and `[]` from
`batch()`, which meant `added` — computed by summing `meta.changes` — was never actually
tested and would have shipped as "Added 0 coasters" unnoticed. If you extend the shim, keep
the result shape faithful.

---

## Claiming picks its own name and username (2026-09-17)

The names the five riders arrived with are **placeholders** Carter typed to get their counts
into the site. Claiming is where a count becomes somebody's own, so the claim form asks for a
**display name** and a **username**, both blank rather than prefilled, and the old ones need
never be seen. The claim pane no longer prints the rider's name either — the invite already
proves which count it is, since it opens exactly one.

Both fields are optional at the API: send neither and nothing moves, which is what the older
tests exercise.

**Order matters, and it is deliberate.** Validate → hash → rename → set the name → insert the
account. The password is hashed before anything is written (same rule as signup: D1 has no
transaction across these statements), and `renameRider()` runs *before* the account is
attached, so the account is inserted against the final slug and there is never a window where
the two disagree. A refused username — taken, reserved, too short — fails before any write, so
the invite stays unspent and no account is made.

**`renameRider(env, from, to, quiet)` gained a fourth argument.** A rename normally belongs in
the activity feed: it is a public name changing under people's links. A rename at claim time
does **not**, and passing `quiet` skips the row — announcing "keltan is now Kel" would publish
the one thing claiming exists to retire. Nothing about the claim reaches the feed.

Everything else already worked and is covered by tests: the rides, the ranking, the invite
being spent, and the old `/user/<placeholder>` going to a clean 404.

**Signup's first field is now labelled "Username"**, not "Your name" — it always was the thing
that becomes `/user/<you>`, and the hint under it said so while the label did not.

---

## Getting to the D1 console

Asked twice now, never written down. The database is named **`coasterhub`**, id
**`f9fa05d4-c39f-434b-bccd-b5c5c0fd2ec2`** (both from `wrangler.jsonc`).

Straight there, without picking the account first:

```
https://dash.cloudflare.com/?to=/:account/workers/d1/databases/f9fa05d4-c39f-434b-bccd-b5c5c0fd2ec2
```

The `?to=/:account/...` form lets the dashboard fill in the account id itself. Then the
**Console** tab, paste, **Execute**.

By hand: dash.cloudflare.com → **Storage & Databases** → **D1 SQL Database** → **coasterhub**
→ **Console**. Cloudflare moves that left-hand menu around (it has been under "Workers & Pages"
and under "Storage & Databases"); if the label has changed again, search the dashboard for
"D1" or use the link above.

**After raw SQL, the static JSON is stale.** A D1 console write does not go through the Worker,
so it records no activity and fires no repo-dispatch — run the **Sync static JSON** action by
hand if the change touched counts or rankings. A schema-only migration (a new table, an index)
changes neither, so there is nothing to sync.

---

## Credit bursts merge in the feed; dated rides do not (2026-09-17)

Ticking a park's list, saving, picking the next park and saving again is **one sitting**, not
six things that happened — but it filled the feed with a column of "added 1 coaster to their
count". Credits now merge exactly the way ranking bursts have since 2026-08: a save folds into
this rider's last credits row while that row is under an hour old, chaining, so an hour of
steady work stays one line however many times it was saved.

**Dated rides are deliberately left alone.** Each is a day out at a named park and reads as a
fact on its own; merging them would throw away the park and the date, which are the only
interesting parts.

Done in **both places**, as ranking is:

- `recordCredits()` in `worker.js` merges on write, so new rows are clean.
- `groupRuns()` in `changes-feed.js` folds adjacent same-kind, same-actor events on the way in.
  This is the half that matters for rows **already in the table** — a server-side merge alone
  would leave every existing "added 1 coaster" line exactly as it is. `groupRankings()` was
  renamed and generalised; `GROUPS` is the set of kinds that fold, and adding a third means
  adding its merge arm.

One trap when testing this: the undated guard skips a coaster the rider already holds, so a
save of one they have writes **no rows and records no event**. A test that re-ticks the same
coaster looks like the merge failing when nothing was recorded at all.

---

## Following (2026-09-17)

`migrations/010-follows.sql` — **Carter still has to paste this into the D1 console.** Until
he does, `/api/follows/:slug` and `/api/follow/:slug` both answer **503 naming the file** and
the profile page draws no follow line and no button at all. That is the designed state, not a
broken one: the page is exactly what it was before.

One table, one row per "A follows B", both sides a **slug**:

```sql
CREATE TABLE follows (follower TEXT, followee TEXT, at TEXT, PRIMARY KEY (follower, followee));
CREATE INDEX follows_followee ON follows(followee);
```

Slugs rather than account ids because everything else here is keyed by slug and a rename
already rewrites them everywhere — `renameRider()` moves `follows` too, in its **own**
try/caught batch rather than the main one, so a rename still works on a database that has not
run 010.

The pair is the primary key, so following twice is a no-op (`ON CONFLICT DO NOTHING`), which
is what two tabs and a double tap actually do.

### The rules, and where they live

| rule | enforced | why not in SQL |
|---|---|---|
| you cannot follow yourself | Worker, 400 | product rule, not a data rule |
| you cannot follow an **unclaimed** rider | Worker, 409 | Carter's call, 2026-09-17: there is nobody on the other end of a page nobody has claimed. It relaxes on its own the day they claim it — no migration, no code change |
| you must be signed in **as a rider** | Worker, 401 | the shared admin password is not a person, and following is one rider doing something to another |

`GET /api/follows/:slug` is public and answers the whole question in one round trip: both
lists as people (`slug`, `name`, `avatar`), plus `claimed`, `me` and `you`, so the button
never has to work out whether it should exist. `POST`/`DELETE /api/follow/:slug` return the
**fresh lists** with the answer, so the count under the bio moves in the same frame as the
button above it.

**Deliberately not in `activity`.** That feed is what changed about the coasters and the
counts; a column of "Carter followed Cole" would bury the rides. Revisit only if the feed
grows a social tab.

**No `afterWrite()` on a follow.** The static JSON snapshots are counts and rankings; a follow
changes neither, so there is nothing to re-sync and no reason to spend a repo-dispatch on it.

### On the page

Under the bio, in the bio's own voice — `.followline` copies `.bioline`'s size and colour
because it is one more line about who this rider is. Both counts are links; clicking one opens
the list of who underneath, clicking it again closes it. The button lives in `#hero_acts`
above "View <name>'s count": **red** (`.btn`, same as "Log a day") while you are not
following, **outline** (`.btn.alt`) once you are — the loud one is always the thing you have
not done yet. It is a real `<button>`, which is why `style.css` has a
`.heroacts button.btn` rule giving back the font a button resets; it is deliberately *less*
specific than `.heroacts .btn.alt` so Unfollow keeps its outline.

Follower counts are not on `/` yet. The eventual idea is that the home page shows only people
you follow; it shows everyone for now, which is right while there are six riders.

---

## Why a replaced avatar came back old (2026-09-17)

Carter, after re-uploading his picture: "at first it looks funky but when I click on it it's
fine — maybe old pfp is still cached?" He was right about the cache and it was not R2's.

**Nothing behind `/api/` was sending `cache-control`.** That is not "do not cache": with no
max-age and no validator, a browser falls back to **heuristic freshness** and may serve a
cached response for a while without revalidating (Safari especially). So `/api/auth/me` came
back from the browser cache carrying the **previous avatar key**, and the page drew that file
— which is also still in the same browser's cache, because avatars are served
`immutable, max-age=31536000`. Two correct caches, one wrong picture. The next real request
fixed it, which is the "fine when I click it" half.

Note what was NOT wrong, so nobody re-fixes it: the upload mints a **fresh key every time**
(`slug + 16 random hex`) precisely so the immutable header is safe, and it deletes the old
object. The crop is faithful too (see the crop section). The bug was only ever that the JSON
naming the key could be stale.

Now: `JSON_HEADERS` carries **`cache-control: no-store`**, so every JSON answer including
errors is uncacheable. `/api/coasters` and `/api/parks` — ~900 rows between them, fetched by
nearly every page, changing only when somebody adds a coaster — opt back in with an explicit
`public, max-age=300`, which is both faster and safer than leaving a browser to guess.

**A new endpoint returning live or per-user data needs nothing. One that wants caching has to
say so.** Ten tests assert the split.

---

## Top ten on a profile (2026-09-17)

**Above** the stat tiles (moved there 2026-09-17, Carter's call: what somebody liked best is
more interesting than how many states they have been to), a rider's ten favorites, with the
**heading as the link** to their whole list — Carter did not want a separate "see all" button repeating it. The `<h2>` carries an
`<a class="toplink">` whose href is built in `render()` (same reason as the hero numbers: the
`data-nav` pass has already run). The trailing arrow reads "all 14 →" when there are more than
ten and "the whole list →" when there are not.

**It costs nothing extra.** Both the rows and the "N ranked." hero line come off the *same*
`/api/rankings/<slug>` fetch, and the names come from `s.coasters`, which `loadUser()` has
already brought in.

It also takes the tightened `padding-top:28px` that belonged to the tiles as the first block
after the hero, and `renderTop()` clears the tiles' own tightened padding when it reveals
itself — so whichever of the two leads the page gets the tight spacing and the other gets the
normal 64px. Hidden outright when nothing is ranked (`#sec_top` starts `display:none` and
`renderTop()` simply returns), and then the tiles lead again with their tight padding intact: an empty top ten is not a fact about somebody, it just means they have not got
round to it. Ids that no longer resolve to a coaster are dropped — an id can outlive the thing
it named.

---

## Closing the gaps on a phone (2026-09-17)

Carter, on the phone profile: "close all those gaps." Three of them, and only one was a
spacing value:

1. **`.hero p + p` was overriding `.followline`.** The follow line is a `<p>` that follows the
   bio's `<p>`, and that selector — one class plus two elements — outranks a bare single
   class, so *every margin `.followline{}` declared was dead*. Its real spacing had been
   coming from a rule meant for a second hero paragraph. Now `.hero .followline`. The
   `margin-top` is deliberately **−18px**, which is what that rule had been giving it and what
   Carter signed off on — not the −8px that never applied.
2. **An empty `.profedit .msg` was holding 29px under every profile, forever.** Its
   `min-height:1.2em` is there so a save message does not shove the card about, but there is
   one at the *bottom* of the card that is empty on every visit. `:empty{display:none}` now
   collapses it; the one small shift when a save reports back is cheaper than the permanent
   gap, and it lands on the thing you just did.
3. The actual spacing: `.herotop` row gap 26 → 12, `.heroacts` margin-top 16 → 10, the follow
   line 14 → 8, all inside the 680px block.

The hero went from 357px to 339px on a 390px screen with the tiles no longer pushed off it, and
on your own page — which also carries the bio and the account buttons — the whole thing now
fits one screen.

---

## The avatar crop bakes the photo first (2026-09-17)

Carter, after re-uploading many times: "still having the issue with photos not cropping
properly". Three separate checks had said the maths was right, and they were all correct —
about the wrong file.

**A photo taken upright on a phone is not stored upright.** It is a landscape bitmap —
4032x3024 — with an EXIF tag saying "rotate this 90 degrees". Browsers apply that when they
*display* an `<img>`, so `naturalWidth/Height` report the upright shape and the crop preview,
which is CSS background sizing, looks perfectly right. But `drawImage()`'s **nine-argument**
form, the one that takes a source rectangle, has a long WebKit history of reading those
coordinates in the **raw, unrotated** space. The preview frames one region and the canvas saves
a different, rotated one, and dragging cannot fix it because both halves are behaving
consistently with themselves.

`loadImage()` now **bakes** the photo onto a canvas before anything measures it: the browser
applies the orientation once, in the plain three-argument draw that every engine gets right,
and a canvas carries no metadata, so every later measurement and the final crop are in the same
space by construction. The working copy is capped at **1800px** on its long edge — the output
is 256px so nothing is lost, and it keeps a 12-megapixel photo well under iOS's canvas limits.
The preview's background comes from a data URL made once at bake time (`canvas.previewUrl`),
since a canvas has no `.src`.

### Why nothing here caught it, and what to do about that

**A synthetic PNG carries no EXIF at all.** Every test written for this — the eight-band
image, the three zoom levels — ran in Chromium against a generated file and agreed the crop
was faithful. It was. The bug lives entirely in the gap between a rotated source and an engine
that disagrees about which space a source rectangle is in.

`scratchpad/rotated.jpg` (built by `mkexif.mjs`) is a landscape JPEG carrying Orientation=6,
with four labelled colour quadrants so the saved region is readable from its pixels. **Use it,
not a generated image, if you touch this code.** Note its limit: Chromium handles the
nine-argument form correctly, so the test produces identical output before and after the fix —
it proves the bake does not regress anything, not that Safari is fixed. Reproducing that needs
a real iOS device.

---

## The avatar crop opens near the top of a portrait (2026-09-17)

Carter said his picture was "cropped weird". **The crop pipeline is faithful** — verified by
framing the middle square of an eight-band test image and reading the saved 256px JPEG back:
bands 2–5, exactly as framed. Nothing between the canvas and R2 distorts anything, and no
avatar box can crop it either, because a square image in a square box under `cover` is an exact
fit.

What was wrong was where the frame *started*. `openCrop()` centred the window vertically, and
faces live in the upper third of a portrait photo, not the middle — so the default reliably
framed somebody's chest, and the result looked wrong for a reason nobody could name. A tall
image now opens with the window near the top (`-sh * 0.10`, clamped); wide and square images
still open centred. Dragging is unchanged.

Anyone whose picture predates this can just re-upload it.

---

## The hero numbers are the navigation (2026-09-17)

On a profile, "562 coasters." and "2,394 rides." go to that rider's count and "125 ranked." to
their list. Carter's call: he did not want a row of link-coloured lines under them saying the
same thing twice.

Real `<a>` elements with a real `href`, not click handlers, so they middle-click and copy and
say where they go. **The href is built in `render()`**, not left to `initNav`'s `data-nav` pass
— that pass runs before `render()` has created these, so a `data-nav` attribute would never be
resolved and every one would point at the bare `/count`.

Styled `color:inherit;text-decoration:none`, with colour on hover as the only cue: an underline
under a 2.3rem headline reads as damage.

**The trap this walked into.** `.herotop.split .herocount h1 span{display:block}` is what puts
one number per line. The moment those spans became anchors all three collapsed onto one line,
because the rule named `span`. The selector now names `span` and `a`. Sixth instance of the
family in CLAUDE.md's list: a rule that names an element rather than what it means.

---

## Hero padding, and why it is not inline any more (2026-09-17)

Every page used to carry `style="padding:56px 0 26px"` on its hero. **An inline padding beats
any stylesheet rule, media query or not**, so there was no way to tighten the top of the page on
a phone without an `!important` or an edit to eleven files every time the number changed.

Each hero now sets **`--hero-t` and `--hero-b`** inline instead, and `.hero` in `style.css`
reads them with longhand `padding-top` / `padding-bottom`. Every page's desktop value is
unchanged (52–60 top, 20–36 bottom); the difference is that the declaration now lives
somewhere a media query can reach.

Below 680px the top drops to **18px** and the badge's bottom margin to 14px. 56px of empty
gradient above a one-line badge was the most expensive thing on a phone screen, and the rider
picker — the first thing you want to reach — started a third of the way down. Each page's
`--hero-b` still decides its own bottom.

If you add a page, give its hero `--hero-t`/`--hero-b`, not `padding`.

---

## /import is open to any signed-in account (2026-09-17)

It used to demand the **admin** password or an admin account. Carter's call: everybody who
would use it is signed in, so the password was a wall in front of a door that is already
locked. Signed out you still get a gate, and it now offers **Sign in** first with the shared
password underneath, the same shape as `/log`'s.

**This is not a hole.** The Worker's `mayWriteRider()` decides whose count may be written to,
and it sits on `/api/rides` *above* the admin gate — an ordinary account importing for someone
else gets a 401 however the page is dressed. What the account level changes is the **rider
picker**: signed in as a rider it is locked to you and disabled, because offering the list
would only be a way to earn that 401. Admins and the shared password keep the full list.
"+ Person" (which calls the admin-only `POST /api/user`) stays hidden for everyone else.

---

## The log page, decluttered (2026-09-17)

Carter: "I like the functionality but the look is too cluttered." Four text rows came out
between the top of the page and the first control:

- **"Coaster or park not in the database? Add it here"** — deleted. The job it pointed at is
  already on screen at the moment you need it: **+ Park** beside the picker, **+ Coaster not
  listed** over the coaster list.
- **The two uppercase field labels** (`PARK`, `OR SEARCH ALL COASTERS`) are no longer drawn.
  The controls under them already say what they are — "— pick a park —", "Search every
  coaster…". The `<label>` elements are still there, carrying `.vh`, so a screen reader still
  gets them; this is a visual change, not a semantic one. **Do not delete the labels.**
- **The mode hints** are one line each now. The long one pointed at `/import`, which is a link
  two inches above it, and spelled out what the `+` buttons already show.

Also: the "Import a list →" link carried `class="ghost"`, which on that page is a **button**
selector (`button.ghost{}`), so it had no styling at all and rendered as bare text beside a
pill switch. It has its own rule now.

---

## Near me, and finding a park at all (2026-09-17)

`/log`'s park field has three ways in now, and the point of all three is not scrolling 247
options.

**The three nearest parks are buttons**, not a sentence. It used to name the closest one
("Closest: Oakland Zoo, 7.9 mi") and then leave you to go and find it in the dropdown, which
is the scroll the button existed to save. All three are pressable, the selected one is marked,
and `choosePark()` is the single way in for every path that picks a park for you — a button,
the standing-in-a-park auto-pick, or a filter that narrows to one match.

**A filter under the select** narrows the dropdown rather than being a second list beside it,
so the park is still chosen in exactly one place. Two rules worth keeping:

- the park you have already chosen always survives the filter, or typing silently blanks your
  selection and empties the coaster list under it;
- at two or more characters, a single remaining match is selected for you — typing IS choosing
  once there is nothing left to choose. Two, not one, so a keystroke cannot land you in a park
  by accident.

The match count rides in the select's placeholder ("— 3 of 247 parks —"), which is chrome the
select already had, so the filter needs no label of its own.

**"Don't worry about the stats."** The add-a-coaster form says so outright now. People were
treating a missing height and speed as something they had to go and look up before they could
log the ride they just took; name and type is all the form asks for, and the rest gets filled
in later.

---

## The profile on a phone (2026-09-17) — **a draft**

Carter's words: "works for me — design will change, so do that as a draft." So this is the
shape, not the finish. Expect to move things; do not treat the order below as settled.

Below 680px the profile reads:

1. **the person** — picture, name, username, followers, the three numbers, the buttons
2. **the five tiles**, two up
3. **the map**
4. **"More stats"** — one button, and behind it: On this day, Personal bests, the calendar,
   and both rows of charts

Everything is done with **`order`** on `#content` inside the 680px media query, not by moving
the markup: the desktop page keeps reading in the order it was written, and there is one page
rather than two. `body.moreclosed` is added on load by the script — always, because the class
does nothing above 680px, so there is no width to test and nothing to get wrong when the phone
turns sideways.

**The one trap.** Chart.js measures its canvas when it draws, and the hidden sections are
`display:none`, so a chart drawn while closed comes back a pixel tall. `drawCharts()` fills in
`MORE_RESIZE()` and the toggle calls it on the way out. If you add anything else that measures
itself — a chart, a map, a virtualised list — behind that button, it needs the same treatment.

The heatmap is fine: it is an SVG built at a fixed cell size, and `.hm-wrap` already scrolls
sideways.

The tiles are forced to `1fr 1fr` rather than left on `auto-fit minmax(140px,1fr)`, which drops
to a single column at 320px and turns five tiles into five screens.

---

## The rider switcher is the hero badge now (2026-09-17)

The "Viewing <name>" pill in the header is **gone**, and with it `renderPeople()`, `sizePicker()`
and the `.userpick` / `.whoami` CSS. Two controls answering "whose page is this?" — a pill top
right and a badge over the headline — was one too many, and the header one was the one nobody
looked at. The answer belongs beside the words it changes.

`CoasterHub.riderBadge(host, page, slug)` replaces a `<span class="badge">` with a button
wearing the same pill, plus a chevron, and a menu of riders under it.

**The menu lives at the end of `<body>`, positioned `fixed` by `place()`** — not inside the
badge. `.hero` is `overflow:hidden` (it clips its own gradients and the track SVG), so a menu
absolutely positioned within it is cut off at the hero's bottom edge. On a desktop the hero was
tall enough to hide that; on a phone, and more so after the hero padding was tightened to 18px,
the list was sliced in half and **the last rider could not be reached or scrolled to at all**.
That is the same trap `profile-edit.js` already records for the crop dialog. `place()` measures
the button on every open and lifts the menu if it would run off the bottom of the screen;
scrolling closes it rather than leaving it floating, and the scroll box's
`overscroll-behavior:contain` keeps scrolling the *list* from reaching that handler. It is on all three
per-rider pages, which is the point: they behave alike.

| page | badge reads | menu |
|---|---|---|
| `/count` | the rider, or **Global** | Global + every rider |
| `/rankings` | the rider, or **Global** | Global + every rider |
| `/user/<slug>` (profile) | the rider | riders only |
| `/rankings/all` | always **Global** | Global + every rider |

On `/rankings/all` the badge is passed `currentUser()`, which is empty there — that page is the
global list whatever rider you last looked at, so it reads "Global" even with one remembered,
and the menu is the way out: a name goes to that rider's list, Global goes back to `/rankings`.

**No Global on a profile** — a profile is one person by definition, and `/profile` is not a
page. `GLOBAL_PAGES` in `app.js` is the switch; anything not in it gets riders only.

Picking a rider does exactly what the old `<select>` did: remembers the choice in `ch_rider`
so the rest of the nav follows you, then goes to `userPageHref(slug, page)`. Global clears the
memory and goes to `/<page>`.

**Nothing may write to `.hero .badge` on these pages any more.** Setting its `textContent`
takes the chevron and the menu with it. `count.html` had two such lines ("The log" / "The
credit log" / "Everyone") and `rankings.html` one ("Everyone"); all three are deleted, and the
headline under the badge already names the rider and the page. `account.html` has its own
`#hero_badge` and does **not** call `riderBadge` — leave its `textContent` writes alone.

`#people` still exists in every header. It is the third column that keeps the menu centred, and
it holds the theme toggle and the account avatar.

---

## The log page, rebuilt around the park (2026-09-17)

Five complaints, one shape: the page made you answer questions before it would let you do the
thing.

**The bug that made a park do nothing.** Browsers restore the value of a `<select>` across a
reload or a back button, and they do it *after* the script has filled the options. You arrive
with a park in the box and the empty "pick a park" list beside it — and picking that same park
again fires **no** change event, because as far as the browser is concerned nothing changed.
There is no way out of it by clicking, which is exactly what Carter reported. `renderList()`
now records the park it drew (`SHOWN`) and `syncPark()` reconciles the select against it on
load, on a `setTimeout(…,0)` after the fill, and on `pageshow`. The picker also listens for
`input` as well as `change`, since mobile browsers disagree about which they send.

**The rider pill is gone.** Signed in as yourself there was never anything to choose — the API
refuses a write to anyone else — so it was a control that could only be wrong. Admins and the
shared password still need it and get a sentence instead: "Logging for Carter · change", which
opens the old picker. The `<select id="rider">` is still in the DOM, so everything that reads
`$('rider').value` is untouched.

**"Near me" always lifts the three nearest parks**, however far away they are. The old 60-mile
cutoff meant the button did nothing at all unless you were already at a park, which is when
you least need it.

**The date moved down beside Save**, because it is the last thing you decide: pick a park,
stage the rides, then say which day.

**The basket groups by park and counts them.** Staging has always survived a change of park —
nothing said so. Credits mode totals "3 coasters / 2 parks" instead of "no dates", which is
the number you are working against on a trip.

Modes are named for the jobs now: **Log rides** and **Add credits**.

**Add credits takes an optional first-ridden date** (2026-09-17). The field stays on screen in
both modes; only its meaning changes. Day mode: "Date", defaults to today, required. Credits
mode: "First ridden", **blank**, optional — blank still writes an undated row exactly as
before, and a date writes it onto the rows in that batch.

It is deliberately **not** defaulted to today in credits mode. Today is almost never the answer
when backfilling years of riding, and a prefilled date is one you have to notice to remove —
which is how every coaster somebody ever rode ends up stamped with the afternoon they typed it
in. The date is kept between batches though, so a trip can be entered park by park without
retyping it.

No API change was needed: `addRides` already took `d` or null on any write. Note the guard it
documents — an *undated* entry is skipped when the rider already holds that coaster, a *dated*
one is not, because riding something twice in a day is real. Credits mode cannot hit that:
coasters you already own render inert there, so they never reach the basket.

---

## A shared-ranking row opens (2026-09-17)

Carter: *"If you click on a coaster in the ranking list show everyone that has it in a list and
where they rank it."* He picked **expand in place** over a separate page. It runs on both
shared lists — the **Shared favorites** ten on `/rankings` and the full list on
`/rankings/all` — and on neither per-rider list, where the question has no answer: one person's
list is one person's opinion.

On `/rankings/all` the tally already carried `who` for the one-line teaser under each coaster;
it now carries the slug too, so each name in the opened panel links straight to that rider's own
rankings. `/rankings` counted lists without recording who was on them, so its tally grows the
same `who` array. The summary row there stays teaser-free — it is the tighter of the two by
design, and opening it is the payoff.

Shape, and why:

- `.srow` is only the card now — background, border, `overflow:hidden` so the opened panel is
  clipped to the rounded corners. The **flex row moved to `.stog`**, a `<button>` wrapping the
  whole row, because the entire row is the target and a button is what a keyboard and a screen
  reader expect. It resets every button default (`background`, `border`, `color`, `font`,
  `text-align`, `padding`) — miss one and it renders as a grey system button.
- **The rows toggle independently.** One-open-at-a-time would close the row you opened this one
  to compare against, which is the whole reason to open two.
- `aria-expanded` on the button is both the accessibility state and the styling hook: it spins
  the chevron and hides the teaser line (`.by`), which says the same thing the opened list says
  in full and only costs height once the panel is there.
- `:hover` is inside `@media (hover:hover)` — on a phone a hover background sticks to the last
  thing tapped and the row looks stuck open after you close it.
- Everything new is scoped under `.srow` on purpose: `.who` is already a class in `style.css`
  under `.riderrow` and `.profedit`. Same lesson as every other specificity trap in CLAUDE.md —
  grep before you name.

Tested in the harness at desktop and 390px, dark and light, on both pages: opens, closes, two
rows open at once, names link to `/user/<slug>/rankings`, no horizontal overflow on a phone.

### The closed row, tightened (2026-09-17)

Carter, from a phone screenshot: *"Don't show rankings from people until we click on it … park /
location then model on the line below … tighten pull size around the text and narrow space
between pills so you can fit more coasters per page. On desktop keep location and model on the
same line."* So:

- **The teaser is gone**, on both lists. It was clipped after two names on a phone — "Firepheonix
  #1 · Keltan Kemp #…" — which is the shape of an answer without being one. Opening the row is
  the answer now.
- **`.pl` (park · region) and `.mk` (model)** replace the anonymous `<span>` inside `.n`, wrapped
  in `.sub`. One line on desktop, joined by a `::before` separator on `.mk`; under 560px `.mk`
  becomes a block and the separator goes. Write that separator as a **literal `·`**: CSS eats the
  whitespace that terminates a hex escape, so `content:" \00b7 "` loses the space after the dot.
- **Tighter:** card gap 8→6px, row padding 11/14→9/12px (8/11 on a phone), explicit line-heights.
  A phone row went 90px → 71px, five rows on the first screen instead of four.

The selectors are named for what they hold rather than for being a span inside `.n` — that row
has gained and lost spans three times now, and CLAUDE.md has the scars.

Then, from the next screenshot: **the count on the right is `align-self:center`**, along with
the chevron, whose `margin-top:4px` went with it. The left-hand side is two lines on a desktop
and three on a phone, and "3 lists / avg #1.3" has no reason to hang off whichever one comes
first.

The same `.sub` / `.pl` / `.mk` split now draws **every ranking row on the site**, not only the
shared ones: `.rrow` (the list you edit on `/user/<name>/rankings`) and `.trow` (the top ten on
a profile). Three copies of the same five rules, one per page's `<style>`, because each page
carries its own — if a fourth list ever wants it, that is the moment to move them into
`style.css` rather than paste them again.

---

## The copy desk, and the loading-line pool (2026-09-17)

Carter is rewriting the site's copy in an artifact — the **Coaster Hub Copy Desk**,
`https://claude.ai/artifact/DpmK3FrUXVCBpj5peW2Ekz`. Every user-visible string is a row:
what is live on the left, an autosaving textarea on the right. Rows save to the artifact's
`db` under collection `copy`, one doc per row, `{text, at}`. He fills it in whenever; a pass
happens when he asks, by reading that collection and editing the repo. **Never write to that
collection** — his text stays there after a pass so he can see what he asked for.

Two conventions he uses inside a replacement:

- **`[arrow]`** — keep the arrow. Becomes `→` (the "go do this" arrow the site ends links
  with). The two directional ones, `← Prev` / `Next →` on the count pager and `↗` on
  `/edit`, keep whichever they already have.
- **`[]`** on its own — delete that string from the site. Remove the whole element, not its
  text: an empty `<p>` still takes its margin and an empty `.badge` still draws a pill.

Row ids are `r-<group>-<row>-<slug of label + live text>`, so **changing a row's live text in
`DATA` orphans whatever he typed against it**. That is why the left column still shows the
old copy for rows already applied — leave it alone.

**First pass (2026-09-17):** home h1, home badge, feedback heading and body, feed heading and
link; profile top-ten subtitles (both deleted), the Records / Rides over time / The breakdown
headings, the dead-link body, and the fallback headline.

**Second pass (2026-09-17):** the whole `/count` hero — both headlines, both subtitles, the
credits-only subtitle deleted — plus its hero button and the view switch (`Rides / Coaster list
/ Park list`); on `/rankings` both headlines, both subtitles, Shared favorites → **Master
list**, Each rider's list → **Personal lists** with new subtitles, and the card's drag hint.

**Third pass (2026-09-18):** the site-map headline and subtitle; on `/log` the sign-in body and
the add-credits hint; on `/import` the headline and subtitle; the signup password hint on
`/account`.

A later pass must skip all of those — their live text is no longer what the desk's left column
claims.

### The loading pool

The big line a hero wears before its numbers arrive is no longer a fixed word. `app.js` holds
one `LOADING` array for the whole site and swaps it into anything carrying **`data-loading`**:

- The heroes: `profile.html` `#hero_h`, `count.html`'s hero `h1`, `rankings.html` `#hero_h1`.
- The small lines under them: `#loading` on the profile, rankings and `/rankings/all`, and the
  feed's `.empty` on the home page and `/changes`.
- On `/rankings` (the everyone view) the headline is set synchronously, so the pool never shows
  in the hero there; on `/user/<slug>/rankings` it does, because that headline waits on a fetch.

The pool is **shuffled once per page load and dealt out in document order**, not picked afresh
per element. A profile has a hero line and a smaller one below it, and independent picks would
sometimes print the same phrase twice on one screen — which reads as a bug rather than a joke.

The swap runs **as `app.js` executes**, not on `DOMContentLoaded`: app.js is a blocking
`<script>` at the end of `<body>`, so it lands before the hero is painted. On
`DOMContentLoaded` you would see the markup's line and then watch it change.

Carter writes the list in the desk's **Loading lines** section — one phrase per line, saved as
the single doc `copy/pool-loading`. It is a pool, not a replacement: whatever he types there is
the whole list, so applying it means replacing `LOADING` in `app.js` wholesale. As of the second
pass it is his six: Credit whoring, Reriding, Getting in line, Ropedropping, Counting rides,
Tracking stats.

**The ellipsis is not his to type.** He wrote the six bare, following the textarea's
placeholder, and then asked for ellipses; rather than editing his words, `LOADING` appends one
(stripping any trailing `.` or `…` first, so a line typed with one does not end up with two). A
line in the desk reads `Reriding` and the page shows `Reriding…`, which keeps the desk the
source of truth and means the next pass can paste his list in unchanged.

Four loading lines are deliberately **out** of the pool, because they name what is on its way
rather than greeting you: `Loading riders…` on the home page, `Loading rides…` and
`Loading the full list…` on `/count`, and `Loading database…` on `/database`. Replacing those
with a random phrase would lose what they are telling you.

---

## Filtering Add coasters (2026-09-17)

Carter, on the picker inside a ranking's **Add coasters** tab: filter by park or
manufacturer; make the search box find a maker; and give the makers a panel showing his most
common with how many are left to place — *"Vekoma 10/50 unranked … then you can click on those
rows"* — as checkboxes, so he can look at every GCI, CCI and RMC at once, with a Clear. Then:
*"do the same thing for location"*, which is why the panel is a **facet** and not a
manufacturer widget.

Four pieces, all in `rankings.html`:

- **The search box reads more.** The haystack is now name + park + **manufacturer + model**, so
  typing `Vekoma` or `Raptor` turns up the coasters without opening anything.
- **A park `<select>`**, built from what is actually in scope with a count per park
  (`Cedar Point (82)`). Rebuilt when *Search all coasters* flips, keeping the current pick if it
  survives — refilling a `<select>` drops its value silently and re-picking the same option
  fires no `change`, which is the trap `/log` already documents.
- **Facet panels** — **Manufacturers** and **Locations** — each opened from a button that wears
  its number of ticks. `FACETS` is a list of `{id, label, sel, key}`; everything else
  (`facetRows`, `renderFacet`, the pool filter, the wiring) loops over it, so a third facet is
  a key function and two `<div>`s, not another copy of the machinery. Element ids are derived
  from the `id`: `<id>panel`, `<id>list`, `<id>note`, `<id>_clear`, `<id>_toggle`.
  Each row is a `<label>` — the whole row is the hit target — with a checkbox, the name, and
  `<left>/<total> unranked`. Sorted by **total descending**, because the one you have ridden
  most is the one you came to find. Two things sink below that, in order: **a row with nothing
  left** (`B&M 0/55` was riding second on its size alone, above every maker that still had
  coasters to place — the row stays, since `0/55` is an answer, but it stops holding the top),
  and then `Unknown`, which is a gap in the data rather than an answer. Unknown sits *below* the
  sink, not above it: an Unknown you still have coasters under is worth more than a maker you
  have finished. A finished row is muted as well as sunk.
- **One panel open at a time** — two of them push the list off the screen. The button keeps its
  highlight while its ticks are set, so closing a panel never hides that it is still filtering.
- **Ticks inside a panel widen, panels narrow each other**: Vekoma OR Intamin, but a Vekoma IN
  Ohio. That is the way round you would say it out loud, and it is what makes two panels worth
  having.
- **Clear**, one per panel, disabled until something is ticked, empties that panel's ticks and
  nothing else. The park select and the search box have their own obvious ways back.

The counts come from `scoped()` — scope plus the park filter — and deliberately **not** from
the finished pool. Applying a panel's ticks to its own counts would hide every row not yet
picked, and applying the search box would collapse a panel out from under you as you typed a
maker's name into it. A ticked row that the park filter leaves empty still appears, so an empty
result reads as "none here" rather than as a bug, and the list below says "Nothing unranked
matches those filters" rather than "Nothing left to add".

---

## The /log coaster rows (2026-09-17)

Carter: *"Take out wood/steel replace with model and squeeze in status somewhere?
(Operating/defunct). Auto sort defunct to the bottom."*

- **Model replaces the type.** `Steel` / `Wood` was the same word on nearly every row in a park;
  the model is the half worth reading. Same `CoasterHub.maker()` every other list uses, so it
  falls back to the manufacturer when there is no model.
- **The park drops out when a park is picked.** That was the other half of "squeeze in": picking
  a park already writes its name across the top of the panel, so repeating it on all nine rows
  was the line's cheapest tenant. Searching spans every park, so there it stays.
- **The status is the flag /count already uses**, down to the colours — a coloured word, and a
  coloured dot under 560px where a phone has no room for one. Nothing is drawn when neither a
  closing nor an opening date is known, the same rule `life()` follows on `/count`.
- **A row with neither a model nor a date gets no second line at all**, rather than an empty one
  that still takes its height.
- **Defunct sinks**, by `byLife` (closed last, then A–Z). In search mode the sort runs **before**
  the 200-row slice, so a query full of closed rides cannot eat the cap.

The list-mode float of what you have *not* got stays **outside** the defunct sink: a closed
coaster you have never logged is still one you can tick, and an operating one you already hold
is not. `Array.sort` is stable, so that second pass keeps defunct-last inside each half.

---

## /database wears the site's header (2026-09-18)

It had a one-off `Coaster database — QC` wordmark and read as a different website. It now uses
the same mark and **Coaster Hub** lockup as every other page, with **Edit** on the right (one
word, not "Edit the list →": the corner has to hold the account controls too) and the same
theme-toggle-plus-avatar corner.

`initNav` was the only way to get that corner, and it brings the whole site nav and the mobile
tab bar with it. So the pair is split out as **`CoasterHub.accountCorner(host)`** — `initNav`
calls it, and a page with its own header calls it directly. `/database` loads `app.js` purely
for that.

The bar is one line at every width: brand, Edit, toggle, avatar. It briefly wrapped on a phone
when it also carried a "Database" tag and the longer link — 454px of content on a 390px screen,
scrolling the whole page sideways. Both are gone; the lead paragraph under the bar already says
what the page is.

---

## Dragging to the bottom of a ranking (2026-09-18)

Carter, on a phone: *"when I drag a coaster to the bottom it doesn't go down fast enough."*

**The cause was not the speed.** `style.css` has `html{scroll-behavior:smooth}`, so every
`window.scrollBy` in `edgeScroll` was an *animation* — and asking for a new one on each of
sixty frames a second replaced each before it had travelled. Measured in the harness: 5,531px
requested over two seconds, **70px** delivered. `behavior:'instant'` is the fix, and it is now
in CLAUDE.md because it applies to any scroll the code drives itself.

Three things were wrong with the ramp as well, and they are worth keeping separate:

- **Pixels per second, not per frame.** The old `MAX=22` per frame meant a 120Hz phone scrolled
  twice as fast as a 60Hz one for exactly the same gesture.
- **An eased ramp** (`depth²`), so entering the band is gentle and the rim is quick, rather than
  linear across the whole 80px.
- **Wind-up**: holding at the edge accelerates to 2.4× over 1.1s, the way a native list does. A
  constant speed is what makes a long list feel unreachable.

The band is also wider on a touch screen (130px vs 90px) — a thumb cannot get as close to the
edge of a phone as a pointer can — and the sub-pixel remainder is carried between frames so a
slow crawl near the top of the band still moves instead of rounding to nothing.

Measured after, 60 rows on a 390px phone: **0 → 4,135px (the bottom) in under two seconds**,
against 370px in three seconds before. Held 110px into the band it still creeps at ~84px/s, so
fine placement survives. Up works the same, ~2,800px/s at the rim.

One trap for whoever tests this next: `scrollTo` is animated too, so a test that sets a scroll
position and immediately reads `pageYOffset` reads the middle of an animation. That sent me
chasing a phantom "upward drag scrolls the wrong way" for a while — it was the test.

---

## Clone groups (2026-09-18)

Carter: *"similar coasters stored together — Batman clones is one item but would take up
110-120 in my rankings."* Answering one question instead of eleven, without lying about how
many positions the family holds.

**The decision that shapes everything else: a ranking is still a flat list of coaster ids.**
`ORDER` is untouched, so positions, `/rankings/all`, the 2+ averages and "N ranked" all keep
working and none of them has to know groups exist. A group only decides how the *editor*
presents a contiguous run of that list.

### Where the definition lives

Shared, curated in `/edit`, admin-only (Carter's call). "These five are the same ride" is a fact
about the coasters, not an opinion about them, so it is stored with the coaster data and every
rider's list can collapse the same families. `migrations/012-clone-groups.sql`:
`clone_groups(id,name,note,created)` and `clone_members(coaster PRIMARY KEY, group_id)` — the
primary key on `coaster` alone is what makes "one group per coaster" a failed insert rather than
a coaster quietly in two families. No foreign keys (D1 has them off), so deleting a group has to
clear its members in the same breath; the Worker does both.

### Why it is curated and not computed

Neither obvious rule works, and the data says so:

- **Name alone**: "Batman: The Ride" is a B&M Invert, a FreeSpin *and* an SLC. "Goliath" spans
  five models.
- **Model alone**: "B&M Invert" is 19 coasters — Batman, Raptor, Montu, Afterburn. "Kiddie" is 43.
- **Name + model** is the honest signal: 30 families, 75 coasters. `suggestClones()` proposes
  exactly those, skipping anything already in a group, and Carter accepts or ignores each. It
  misses clones under different names (the SLCs, the Boomerangs), which is what hand-building in
  the Clones pane is for.

### The API

`GET /api/clones` is public and cacheable like `/api/coasters`; before the migration it answers
an empty list rather than a 503, because a ranking page that cannot collapse clones is just last
week's page. Every write 503s naming the file. `GET /api/admin/clones/suggest`, `POST
/api/clones`, `PUT|DELETE /api/clones/:id` are admin. A group needs a name and **two** members —
one coaster is not a family, and collapsing it would hide a row behind a disclosure for nothing.

### In the editor

`blocks()` folds a **contiguous** run of one group into a single `.rrow.grp`, numbered with the
span it holds (`3–7`), captioned with the note, and carrying `×5`. Move, drag and delete all act
on the block; the expander opens the members with their real positions and a × that drops just
one.

**Nothing is rearranged on load.** A family scattered through an existing ranking stays scattered
— silently hauling somebody's list about because a group was defined last night is not a thing a
page should do. Instead `scattered()` shows one bar offering **Gather them**, which pulls each
family to its best-placed member's position and leaves everything else alone.

### Not done yet

The **Add coasters** panel still lists a group's members as separate rows — ticking one adds one.
Adding a family as a block is the obvious next piece. The shared list also still counts each
clone separately, which is correct today (every coaster keeps its own position) but is the place
to look if "Batman: The Ride" should ever appear once on `/rankings/all`.

---

## Categories, designed in an artifact first (2026-09-18)

The clone-group code that shipped on 2026-09-18 was the *mechanism*. What it is going to look
like was worked out somewhere else entirely — a prototype published as a Claude artifact,
because the whole question is subjective and a screenshot beats an argument.

**The Batman Problem** — <https://claude.ai/artifact/FHbmGbCGi3SWos2VNPcGBH>
Carter's real rides, the real families the suggester finds, and Coaster Hub's own tokens, so a
judgement made there transfers. Twelve versions of back-and-forth. What came out of it:

- **One pill above the list**, reading `Categories 3` or a grey `Categories off`, and *nothing
  else*. Every word of explanation lives behind it. `/rankings` gains one row and no settings,
  and the pill shows for everybody — it is the only way anyone finds out the feature exists.
- **A categories screen** behind the pill: a master checkbox next to the word, how-it-works,
  your categories (each with its own tick, a pencil, and an expander for adding and removing
  rides), the suggester's output with a `+`, and how to write your own.
- **Unticking loses nothing.** A category you switch off puts its rides back as ordinary rows
  in the order you left them; ticking it again brings your order back. This is the promise the
  whole design rests on, and it is only keepable because a ranking stays a flat list of ids.
- **`~` instead of numbers** while a category is on *Same rank*. The rides still hold an order
  underneath and can still be reordered — only the numbers are hidden. Default is off:
  the point of a category is that you did not want to argue about which Batman was 113th.
- **A pulled-out ride** is listed under its category as `Six Flags Great America (+3)` —
  green above the category, red below, counted from the category's own block.
- **A ride that leaves a live run gets moved next to it.** Without that, pulling a ride out of
  the middle splits the category into two rows with the same name. Same for setting one aside,
  and the reverse when one joins.
- Vocabulary is **category** everywhere a reader sees it, except the label inside an open row,
  which Carter chose himself: **In this group**.

### Two traps the prototype caught, both of which apply to the real pages

- **`flex: 0 0 100%` is not 100%.** `min-width` defaults to `auto`, so a panel that is wide at
  its narrowest refuses to shrink and drags its right-hand controls past the card's edge. It
  needs `min-width: 0` as well. This is what put a button outside its own card on a phone.
- **`↩` and `↗` are emoji.** U+21A9 renders as a blue tile in iOS WebKit, and U+2197's text
  form comes out a hairline next to a drawn icon. Both are inline SVG now, like the pencil.
  `↑` and `↓` are safe.

### The premade categories are Carter's to write

**Category Desk** — <https://claude.ai/artifact/DFR3LQkedD5PbRPYtkQpfQ>
An artifact with the `db` capability holding one document per category
(`cats/<slug>` = `{name, note, why, status, members[], updated}`), so the work survives and can
be read back with `ArtifactData` to generate the migration. It carries the whole of
`coasters.json` flattened to index arrays (1,114 rows, 44KB), the 30 name+model families as
suggestions, and a picker that filters by model.

**Why a person has to write these:** 545 of the 1,114 coasters carry **no model at all**, so
name+model finds 30 families over 75 coasters and can never find more. The twelve Suspended
Looping Coasters are called Batman: The Ride, Condor, DareDeviler, Kong, Mind Eraser, Vampire
and six other things. Do not offer to generate the list — it was explicitly asked for as his
job, and the taste is the whole point.

**Models that must NOT become a category** (Carter, 2026-10-18): **Gerstlauer Euro-Fighters**
— "they vary a lot so people can rank them differently". A category says the rides are
interchangeable; only a model whose copies really are the same ride (Boomerangs, SLCs, Wacky
Worms, Galaxis, Jet Stars — 069 made the last two on his yes) qualifies. Ask before proposing
one for a custom-layout model.

### Still dormant

`migrations/012-clone-groups.sql` is **not run**. The clone code on `main` stays dormant, and
the commitment stands: **purge it when the real category feature lands** rather than growing a
second system beside it.

---

### The editor already exists; the mark and the first run (2026-09-18)

**`/edit` → Categories** is the admin editor, and it has been since the clone code landed
— accept a suggestion, rename it, tick members off, search for more, Save, Delete. It was
called "Clones" and it is called Categories now. Driven end to end against the real worker
with `node:sqlite`: accept, rename, save, and `/api/clones` returns the group with its five
members. **The only thing it needs is `migrations/012-clone-groups.sql` pasted into the D1
console.** Before that it 503s naming the file, which is the rule for this repo.

**The mark.** A **Coaster Hub category** — one Carter wrote in `/edit` — carries a
small teal check-in-a-circle after its name. One a rider invented carries nothing. Marking
the preset is the right way round: the fact worth showing is "Max has this one too", and a
category you made yourself is just your list. Not a star (reads as favourite) and not a lock
(nothing is locked — your copy of a preset is yours to rename, trim and pull rides out of).

**The first time somebody ranks.** Two moments, both offers, neither of them a tour:

1. **Building a list a ride at a time** — nothing happens until they place the SECOND
   member of a preset. Then one card where the row would go: *Same ride, twice. You just
   ranked Batman: The Ride at Six Flags Great Adventure. You already have the one at Six
   Flags Great America — and there are three more you have been on.* Make them one row /
   Keep them separate.
2. **A whole count arriving at once** (an import, which is how Sean, Max and Cole arrive)
   — one bar at the top of the ranking: *6 sets of the same ride. 23 of your rides are
   the same ride at different parks. They could be 6 rows.* Review them / Not now.

Answering once sets the default: yes and the next pair folds on its own with a quiet
**Boomerang grouped — undo**; no and the feature goes off, the offer never returns and
only the grey pill remains. Only Coaster Hub categories are ever offered — a rider's own
are never suggested to anybody, including them. And it still never rearranges an existing
list.

**Not built yet: per-rider categories.** Everything above assumes a rider can make their own,
which needs its own table and endpoints. `clone_groups` is the shared set only. When that
lands, `/api/clones` should mark which set a category came from rather than the page guessing.

---

### A rider's own categories, and the rule that keeps them simple (2026-09-18)

`migrations/013-rider-categories.sql` — three tables. `rider_categories` and
`rider_category_members` (a coaster in at most one of a rider's, enforced by the primary key,
the same way `clone_members` does it), and `category_prefs`, one JSON blob per rider:
`{"on":true,"off":["c1","r7"],"nums":["c2"]}`. `c1` is `clone_groups` id 1 and `r7` is
`rider_categories` id 7 — two id spaces that would collide the moment a rider's third
category met the site's third, so every preference is keyed by that string.

A blob rather than rows because **nothing queries across riders' preferences**: the ranking
page reads one rider's and writes one rider's. `rankings` is rows because the shared list
JOINs them; this does not.

**THE RULE (Carter, 2026-09-18): a rider cannot build their own category out of coasters that
are in one of the site's.** Not "should not" — the Worker refuses it with a 409 naming the
ride and its park. Forking "Batman: The Ride" into a private near-copy means two definitions
of the same thing, a merge every time the site's changes, and no answer to "have you been on
more Batmans than me". Don't want the site's? Switch it off and those rides are ordinary rows
again. Switching it off does **not** then free them to be rebuilt as your own — that is
the same fork by another route, and there is a test for it.

What a rider may do to one of the site's categories: **switch it off**, and **pull single
rides out of it in their ranking** (the `(+3)` / `(−2)` design). Neither of those changes
the definition, which is why both are fine.

### The API

    GET    /api/categories/:slug          public, like a ranking
    PUT    /api/categories/:slug/prefs    on/off + which show numbers
    POST   /api/categories/:slug          make one of your own
    PUT    /api/categories/:slug/:id      replace one of your own
    DELETE /api/categories/:slug/:id      delete one of your own
    GET    /api/admin/categories          what riders have built (admin, read only)

The read returns **one flat `categories` array**, the site's and the rider's together, each
carrying `official`, `off` and `nums`. The page should not have to know there are two tables;
it does need to know which is which, because an official one wears the mark.

Writes use **the ranking gate, not the admin gate**: once a rider has claimed their page, only
they write their categories — no admin override, by the same 2026-09-15 call that put
rankings out of Carter's reach. Someone else's category id is a **404, not a 403**: there is
nothing to learn from the difference.

`/api/admin/categories` is not a moderation tool, it is a **source**. It counts how many
different riders wrote a category by the same name, and `/edit` shows it as `Wacky Worms
×2 riders`. Two riders writing the same one by hand is the strongest case there is for
making it a Coaster Hub category, and nothing else on the site would ever say so.

### A bug this turned up: the base schema had `rankings` wrong

`migrations/000-base-schema.sql` and `tools/dev-server.mjs` both declared
`rankings(user_slug PRIMARY KEY, ord TEXT, updated TEXT)`. The Worker reads and writes
`rankings(user_slug, coaster_id, pos)`. Both are mine, from the session that wrote 000, and
the effect was that **`/rankings` 500ed on the dev server** and a staging database built by
following STAGING.md would have had no working rankings at all. The test harness had it right,
which is why 394 tests passed over it. Both files now match the harness, primary key
`(user_slug, coaster_id)` — which is also what stops one coaster appearing twice in a list.

If a schema has to be written down in more than one place again, make the test harness read it
from the file rather than restating it.

### Next: the /rankings UI

The API and the editor exist; **the rider-facing UI does not**. What is needed is the artifact's
design ported onto `/rankings`: the Categories pill, the categories screen behind it, and
`renderRank()` folding on `getCategories()` instead of the dormant `CLONE` map. The folding
half already exists in `rankings.html` from the clone work — `blocks()`, `scattered()`,
`gather()`, the block-aware `move()`. Rewiring it to the new endpoint, with the mark and the
first-run offers, is the remaining piece.

---

### Making an account reaches /changes (2026-09-18)

Signing up already recorded `user_added` — "Wren joined" — because the rider row is new.
**Claiming an invite records no rider**, so it recorded nothing at all, and somebody taking
ownership of the page that has been about them for months went by in silence. Sean claimed his
on 2026-09-18 and the feed never mentioned it.

New kind **`claimed`**: "Cole created an account /user/cole", with a person-and-tick icon, in
the Riders feed beside `user_added`. `migrations/014-claimed-accounts.sql` backfills one row
per existing account, dated from `accounts.created` rather than from today, so the feed reads
in the order things happened. Guarded on the row not already existing, so it is safe to run
again.

### The dev server builds its schema from the migration files now

It used to write the tables out longhand, and that copy had drifted **four** times:

- `rankings` had the JSON `ord` column the Worker has never used — `/rankings` 500ed here.
- `sessions` had `account_id` where the Worker writes `account` — claiming an invite
  half-succeeded: the account row and the activity row were written, then `startSession` threw.
- `users` had no `created`, which `addUser()` writes — **signup 500ed**.
- (and `000-base-schema.sql`, which STAGING.md tells Carter to run on a fresh D1, had the same
  first and third bugs, so a staging database built by the book would have had neither working
  rankings nor working signup.)

All four were invisible because `tools/test-rides-api.mjs` carries a THIRD copy of the schema,
and that one is right. `tools/dev-server.mjs` now runs `000, 003, 007, 010, 012, 013, 014` from
`migrations/` — the order STAGING.md gives — twice each. A migration that is not
re-runnable, or that does not make the shape the Worker queries, now fails when the dev server
starts instead of in the D1 console.

**The harness is still a fourth copy.** It builds its tables inline because it wants a
deliberately minimal fixture, and it is the one that has never been wrong — but if a fifth
drift ever shows up, that is where to look next.

---

### What was actually slow, and what was just sitting there (2026-09-18)

Carter asked for a purge to speed the site up. Measured first, with the dev server and a
headless browser, and **dead code was not the problem** — nothing meaningful was dead, and
the Worker's own size costs a page nothing.

What every page loads, biggest first, is the same thing every time: **`/api/coasters`, 268 KB
decoded** (about 30 KB over the wire gzipped, `public, max-age=300`). Everything the site
writes itself — `app.js` 51 KB, `style.css` 36 KB — is a rounding error beside it.

**The home page asked for it twice**, because `index.html` fetches the coaster list and so does
`loadUser()`. 790 KB → **523 KB**, one fewer request. `fetchCoasters()` and `fetchParks()`
now share a promise **while a request is in flight** and drop it the moment it settles. That is
deliberate and the comment says so: `/add` and `/import` both fetch, write, and fetch again, and
a cache that outlived the request would show them the list from before their own edit.

**1.1 MB of artwork nothing links to** was being deployed and served: `logo-original.png` (1 MB
on its own), `logo.png`, `logo.svg`, `favicon-small.svg`. Nothing requested them, so no page was
ever slowed by them — they were just in the bundle. They are in `.assetsignore` now and
still in git; `logo-original.png` is the master the others were cut from. Delete a line to put
one back.

**And the notes were public.** `CLAUDE.md`, `README.md`, `STAGING.md`, `wrangler.staging.jsonc`
and `.gitignore` were all being served from coasterhub.org. `STAGING.md` explains what `DEV_AS`
does and where it lives — not a hole, since the variable is not set in production, but it is
internal reading on a public URL. All five are ignored now. `COASTERHUB_HANDOFF.md` already was.

**Kept, deliberately, after asking:** the staging kit (`wrangler.staging.jsonc`, `STAGING.md`,
`tools/staging-seed.mjs`) because beta-testing the categories UI with Max and Cole is still
ahead of us; every import tool in `tools/`, because that is how coasters get into the database;
and the static `<rider>.json` and `coasters.json` files, which are the API's fallback, the dev
server's seed and the migration dry-run source all at once.

**If more speed is ever wanted**, the honest next move is a slimmer `/api/coasters` for pages
that only need `id, name, park, model`, keeping the full one for `/count` and `/edit`. It was
left alone because it touches `computeStats()`, and a broken stat is the kind of thing nobody
notices for a week.

---

### /edit read its own writes from cache (2026-09-18)

Carter saved a category with a ride he had just ticked, and the ride did not appear in the
members list. The save was fine — the server had it. **The re-read came out of the browser
cache.**

`/api/clones`, `/api/coasters` and `/api/parks` are sent with `public, max-age=300`, which is
right for a reader and wrong for the page that just changed them. So `loadClones()` got the
copy from before the save, the toast said "Saved", and the editor showed the old list for up to
five minutes. `api()` in `edit.html` passes **`cache: "no-store"`** now.

This is the same family as the avatar that came back wearing its owner's previous picture
(CLAUDE.md, JSON_HEADERS). The rule there was about endpoints that forgot to say anything;
this is the other half: **an endpoint that correctly asks to be cached still has one caller who
must never get the cached copy — the editor that writes it.** Any future admin page that
reads a `LIST_CACHE` endpoint after writing to it needs the same.

### The rest of that pass

- **`+ New category`** in the toolbar. Accepting a suggestion only ever gets the 30 families a
  name+model match can find; the ones worth having — every SLC, every Wacky Worm — are
  named differently at every park and can only be built by hand. Same editor with nothing in
  it, no Delete button until it exists, POST instead of PUT.
- **Saving reopens the category from fresh data**, so a ride ticked out of the search results
  appears where it now lives: in Members, at the top. Accepting a suggestion opens what it just
  made rather than leaving you on the suggestion you have answered. Deleting clears the editor.
- **The left list has real dividers.** `LIVE ON THE SITE` in the accent colour at the top, then
  `RIDERS' OWN` and `SUGGESTED · NOT LIVE` as sticky grey headers with a heavy top border.
  Before this, "Suggested" was just another row and there was no way to see where live stopped.
  The open category carries `.sel`.

---

### The members list is the truth (2026-09-18)

Sorting the rides in a category by name was the ask; the rest followed from Carter's next
sentence — *"when something's in the list make it not come up in search"*.

- **Sorted by name, then park.** Within a clone family every name is identical, so the park is
  what actually separates them; a hand-built category (every SLC) is the other way round. Both
  keys, in that order. The members list and the search results use the same comparator.
- **Search cannot offer a ride the category already has.** It is filtered out.
- **A ride you tick moves straight up into Members**, marked `· new` until saved. The
  `extra` array is gone: it let a ride be ticked below and absent above at the same time, and a
  save could send something the page was not showing. Now `#cgmem` IS what gets saved.
- **A ride in a DIFFERENT category is shown, disabled, "already in Batman: The Ride"** —
  not hidden. The API refuses it on save anyway, and a ride that silently never appears in
  search leaves you wondering; naming the category that holds it answers the question.
- **The row you tick stays where it is**, ticked and dead, instead of being pulled out of the
  list. With six Goliaths on screen, a list that reflows on every tick is a mis-tap waiting to
  happen on a phone. The exclusion happens on the NEXT search, which is where it belongs.

Found while testing: Playwright's `check()` fights a list that re-renders under it — it
clicks, asserts, finds the element gone, resolves `.first()` to the NEXT row and clicks that
too, six times over. Use `click()` for anything that removes itself.

---

### Categories, live on /rankings (2026-09-18)

The artifact's design, on the real page. `/user/<slug>/rankings` reads
**`GET /api/categories/<slug>`** now instead of `/api/clones`, and `CLONE[id]` is the category
a coaster folds into **right now** — a category switched off, or a ride pulled out of one,
is simply absent from that map and every drawing rule below needs to know nothing else.

Open a category row and you get, in the row itself:

- **Same rank / Numbered**, per category. Default `~`. The rides do not move either way, only
  what the column says, so an order set under `~` survives the switch.
- **↑ ↓ inside the category.** Members are contiguous in ORDER, so it is the same swap
  the whole list does — the flat list stays flat, which is what keeps every position honest.
- **↗ pull one out.** It stays IN the category (that is what lets the panel say where it
  went) and stops folding into it.
- **Reset order** — back to alphabetical by park then name, the order the category is
  stored in.
- **Ranked separately: Six Flags Great America (−1)**, green above the category and red
  below, counted from the category's own block — and **Pull all back in**, which was
  Carter's. Both new this pass; the rest came from the artifact.

`snug()` is load-bearing: a ride that stops folding moves next to the category's remaining run
rather than staying put. Without it, pulling one out of the MIDDLE splits the category into two
rows with the same name.

**`pulled` is stored, not inferred.** It lives in `category_prefs` beside `on`, `off` and
`nums`. "Not next to the others" and "deliberately somewhere else" are different things, and
only the second should survive a drag that happens to land next to the family again.

**Two writes, one button.** Save PUTs the order, and then — only once that has succeeded
— PUTs the preferences. The order is the one that matters; preferences are how the same
list is *drawn*, so a failure there is worth a line and never worth losing the save that
already worked.

The `--up` / `--down` colours are defined on `.rrow` in `rankings.html` rather than in
`style.css`: the site has no green, this is the only page that draws them, and `style.css` is
CRLF and not worth opening for two lines.

### Category events read like sentences now (2026-09-18)

`/changes` was showing a raw `clone_set` per save — twelve identical rows for one
afternoon. Now:

> **Wacky Worms** category created and modified
> **Batman clones** category created

A create records `detail: {made: true}`; an edit records nothing, which also makes every row
already in the table read as "modified" without a migration. `groupRuns` chains them within the
hour like ranking and credits bursts, but on the **subject** rather than the actor — the
actor on an admin write is nobody. `BY_SUBJECT` in `changes-feed.js` is that switch. A run that
contains the create says "created and modified"; `clone_removed` says "category deleted". Both
get a layers icon.

---

### /categories — every rider's own page (2026-09-18)

The settings screen from the artifact, made real. `CoasterHub.me()` for the slug, then
`/api/categories/<slug>` — the API already handed the site's and the rider's own back as
**one list with `official` on each**, so the page never has to know there are two tables.

- **Use categories** — the master switch, a real checkbox next to the words, in a card that
  lights up when on.
- **Coaster Hub categories** — all of Carter's, each with a tick, the seal, and
  **"5 of 5 ridden"**. Sorted by how much of it you have actually been on, and the ones where
  that is 0 or 1 sit behind *"Show N more you have barely ridden"*: a category of five Batmans
  is worth nothing to somebody who has ridden one, and the row should say so rather than let
  them wonder why their list did not change. Open one and you see its rides, with the ones you
  have not ridden greyed and labelled. **You cannot edit its members** — the card says why.
- **Your own** — create, rename, add a ride, take one out, delete. The picker searches
  **your count**, not the database: a category is about rides you have been on, and 1,114 rows
  is not a list anybody scrolls. A ride the site already groups comes back disabled and
  labelled with the category holding it, which is the 409 the API would return anyway, said
  before you press the button.
- Taking a ride out of one of yours is refused client-side below two members, with "delete it
  instead" — the same rule the API enforces, in words.

Every change writes immediately: this is a settings page, not a document, so there is no Save
button. `pulled` is carried through the prefs PUT untouched — it is set on the ranking page
and this page has no business moving where somebody ranked something.

**The way in** is a `Categories 3` pill above the ranking list (grey `off` when the master
switch is off), and a footer link on all eleven pages. `/categories` resolves to
`categories.html` through Cloudflare's own extensionless mapping, so it needed no route.

### Two notes that were wrong

- **The CRLF list in CLAUDE.md named `index.html` and `stats.html`.** `index.html` is LF and
  has been since before this session; `stats.html` does not exist any more. The real list is
  `README.md`, `style.css`, `tools/import-credits.js`. Check with
  `git show HEAD:<file> | grep -c $'\r'` rather than trusting the note.
- A **full-page screenshot draws a `position:fixed` bar wherever the scroll happens to be**, so
  the mobile tab bar appeared to be sitting on top of the page's own content. Measured instead:
  the content ends at 604px and the bar starts at 793px. Measure before believing a full-page
  screenshot about anything fixed.

### Next: choosing a category while you rank

Not built. The moment that matters is placing the FIRST member of a category into a list that
has none of it yet: *"Batman: The Ride is one of 5 in a category. Put the whole group here?"*,
defaulting to **not numbered**. Carter's words, 2026-09-18. The second moment — a whole
count arriving at once — is the bar described under "the first time somebody ranks" above.

---

### Add coasters folds too (2026-09-18)

The gap the clone work left open, closed. **Five Batmans you have not ranked are one decision,
not five**, and adding them one at a time is exactly the work a category exists to save.

The pool folds the same way the ranking does. A live category with **two or more** members still
unranked becomes one row — `Batman: The Ride ×5`, in the same wash and with the same
count badge it will wear once it lands — and:

- **Add 5** appends them together and contiguously, so they are already one row by the time you
  look at the list.
- **Rank** compares ONE of them against your list (placing five identical rides by comparison
  would be the same question five times) and the rest follow it into the spot it won. `openHH`
  takes a `mates` array now and splices them in behind the winner.

One left is not a family, it is a coaster, and it reads better as itself. The facets narrow a
group with everything else, so a Vekoma filter over five Batmans says three.

The count line counts COASTERS and says the rest: *"559 of your coasters not ranked yet · 9
of them in 2 categories — showing the first 300 rows"*. It used to compare rows against
coasters and claim it was truncating when it was not.

### A pre-existing bug found while measuring

**`/rankings` scrolled sideways on a phone, and had nothing to do with categories.** A bare
`<select>` sizes to its widest OPTION unless told otherwise, and the park filter holds
"St. Louis's Incredible Pizza Company": 412px wide inside a 400px viewport. `select{max-width:100%}`.

The only reason this turned up is that the browser check measures
`scrollWidth - clientWidth` on every run. Keep doing that — it costs one line and it found a
bug nobody had reported on the most-used page on the site.

---

### Three tools for curating categories (2026-09-19)

**`/edit` → Models.** `model` is free text typed into `/add` and `/edit`, so one layout ends
up under three names — SLC, Suspended Looping Coaster, Vekoma SLC. Every distinct model with
its count, how many makers build it, how many are defunct, and the number carrying none at all
(**121 models, 545 coasters with none**). Open one to see what carries it, then rename it —
or type a name that already exists and the two merge. One `UPDATE` either way; the answer says
which it was, and the feed says it too.

**`/edit` → Triage.** `migrations/015-category-triage.sql` adds `category_skipped`, which
records the OTHER answer: "I looked at this one and it belongs in none". With `clone_members`
that splits the whole database three ways — **in a category, set aside, not looked at** —
and the third is the work queue. It is a table of DECISIONS rather than a flag on `coasters`
precisely so a coaster added tomorrow lands in the queue by doing nothing.

Open one and you get a dropdown to file it and a **Set aside** button, both of which move
straight on to the next — stopping to find your place after every decision is most of the
work. Under that, **"Others with the same model"**: open the SLC at Six Flags Mexico and the
other eleven are right there. Nothing rider-facing reads any of it.

**Filters and suggestions in the category editor.** The picker takes a **maker** and a
**model** alongside the name search, and either works on its own — choosing "Suspended
Looping Coaster" lists all twelve without having to guess a name they do not share. Below it,
**Suggested**: coasters sharing a model or a name with something already in the category, each
tagged **same model** / **same name only** / **same name and model**. That tag is the whole
value: a half-built Batman category suggests the FreeSpins and the B&M Inverts too, and "same
name only" is what stops you ticking them.

**Model matches sort above name-only ones, always, and the ranking happens BEFORE the slice.**
Carter's call, 2026-09-19, and it was hiding real answers: alphabetically, "Batman: The Ride —
Discovery Kingdom" and "— Fiesta Texas" took the first two of twelve slots and pushed two
actual SLCs off the end of the list. Seeding a category with two SLCs now suggests all ten
remaining SLCs first and the name-only Batmans last.

**The SEARCH results are ranked the same way** (2026-09-19). Both lists answer "which of these
belongs with what I already have", and ordering them differently was answering it two ways.
One `affinity()` per redraw serves both, rebuilt each time because ticking one more member
changes what matches — which is most of the value. Four tiers, not three: same name AND
model, same model, same name only, neither. The fourth one mattered — with three tiers a
coaster matching NOTHING sorted level with the name matches, so "Batman Gotham City Escape"
came out above five Batman: The Rides.

Two bugs worth remembering:

- **`hits.map(pickRow)` passes the INDEX as the second argument.** `pickRow(c, why)` took it as
  the reason, so every search result came out tagged "· 1", "· 2", "· 3". Wrap it:
  `map(function(c){ return pickRow(c); })`.
- A browser test against a **file-backed** dev database carries state from the last run. The
  second run of the picker test failed because the coasters it wanted were already categorised
  by the first. `rm -f .dev.db` before a run that asserts on counts.

---

### The comparison card names the category, on both sides (2026-09-19)

Placing a category head-to-head showed whichever member the binary search happened to land on
— "Great Nor'Easter, Morey's Piers" — which asks a question about one ride when the
answer moves five. Both sides name the **category** and its **note** now:

> **Batman: The Ride** / B&M Invert    vs    **Boomerang** / Vekoma Boomerang

The right side matters as much as the left: a position inside a category is one of a run that
sits together, so the real question is "better than the Boomerangs?". Carter's words —
*"a boomerang just came up, I don't even recognize the ride"*. The subtitle says
`Placing Batman: The Ride (5 rides, as one)`, and `Pick 1 · against your #5` is unchanged.

A ride that is not in a category still reads as itself, with its park.

### The row you are moving stays under your finger (2026-09-19)

Carter: *"I just had to click vekoma boomerang three times to sort another category below it."*

The arithmetic was never wrong. One press already moves a block past a **whole** other block:

```
start:   1 Steel Vengeance | 2-5 Boomerang x4 | 6-10 Batman x5 | 11 Millennium Force
press 1: 1 Steel Vengeance | 2-6 Batman x5    | 7-10 Boomerang x4 | 11 Millennium Force
```

What was wrong is where the button went. A five-ride category jumping past another travels
about 200px down the page, so the arrow leaves the pointer, and the next press lands on
whatever slid up into that space — usually the block just jumped, whose own arrow sends the
first one straight back. Press, press, press, and you have moved one place. Reproduced by
clicking a **fixed screen coordinate** three times, which is what a finger actually does;
locating the row again between presses, as the earlier test did, hid the bug completely.

So `keepPut(sel, change)`: note where the row sits, make the change, scroll by exactly how far
it moved. The row does not move on screen; the list moves around it. Every `.rrow` carries
`data-rid="<first coaster id>"` and every `.mrow` a `data-mid` for this — an id survives the
re-render, a DOM node does not. It wraps both the card `move()` and the member `swap()`.

`behavior:'instant'` is not optional here, for the reason already recorded above:
`html{scroll-behavior:smooth}` turns every programmatic scroll into an animation, and a quick
second press would replace the running one before it had travelled.

Measured after: the card's top holds at 556→557px across three presses and the pointer stays
on its own arrow each time; a member row holds at 341px and walks 3→2→1→0, then stops.

---

### Two queues in /edit, and the models pane that feeds them (2026-09-20)

Carter, mid-session: *"update /edit so I can view a list of active models for each ride and
sort rides between models — I want them to be more consistent"*, then *"I don't think we need
new panes there are a bunch already… just within models I want to see a list of coasters not
yet assigned models then in triage we can sort by model"*, then *"I like the triage pane how
it's specific to categories but we need the same for models"*.

**The tab bar is three groups now**, not one row of five: `Coasters Parks` · `Categories
Triage` · `Models Triage`. Two panes are called Triage on purpose; each sits beside the thing
it is a queue for, which is what tells them apart.

**Models.** The list is **alphabetical** (it was by count, which buried the twelve-strong
families worth curating under forty kiddie coasters and made a name impossible to look up),
with **No model yet** pinned to the top as a row of its own — it is the biggest group in the
database, and everything this pane is for comes out of it. Open a model and you get:

- what it is — *14 rides · 11 still operating · 3 defunct · from 2 makers*, because a name
  carried only by rides that have all been torn down is history, not somewhere to file the
  next new coaster;
- **rename**, which takes every carrier at once and merges when the name exists (unchanged);
- **the rides carrying it, with tick boxes and a filter**, each saying its maker, whether it
  is still standing, and which category already holds it. Tick some, type a name, **Move**.
  That is the half of the tidying a rename cannot do: the three Boomerangs somebody typed as
  "Vekoma Boomerang", and the 545 rides carrying nothing, which can only be sorted a handful
  at a time;
- **Split it by maker**, when more than one maker built it. Carter: *"I have Looper and I want
  to break it into Arrow Looper Vekoma Looper maybe just a plain Looper based on
  manufacturer"*. One box per maker, prefilled `<Maker> <Model>` through a short-name table
  (`MAKER_SHORT`: Arrow Dynamics → Arrow, Bolliger & Mabillard → B&M — the abbreviations the
  database's own model names already use), and **a box left at the model's own name keeps
  that maker where it is**, which is how one group stays plain "Looper". Looper is 21 rides
  and six makers; it splits 13 Arrow / 4 Vekoma / 4 left alone.

`POST /api/admin/models/assign` is what moves them — `{ids, model, manu?, clear?}`, one
`UPDATE`, capped at 500 ids. It reports what actually CHANGED rather than what was asked for,
because ticking a ride that already carries the model is the normal way to use a list of them.

**Categories → Triage** gained **By model**: the queue grouped under a sticky header per
model carrying the fraction Carter asked for — *Suspended Looping Coaster 9/14 · 4 here · in
Suspended Looping Coaster · 1 set aside*. The fraction counts every ride carrying the model,
not the ones in this list, because what is left in the queue is exactly what the fraction is
about, and the models nearest to done sort first: nine of twelve already filed is most of the
answer for the other three. The coaster pane says the same sentence for the one ride you are
on.

**Models → Triage** is the same pane asking the other question, and `migrations/017-model-triage.sql`
(`model_skipped`) gives it the third state, exactly as 015 did for categories: has a model /
set aside / not looked at, and the last one is the queue. Before the migration the read
answers empty and the write 503s naming the file.

It groups **by park**, not by maker — the obvious mirror of the category queue, and it groups
nothing: **544 of the 545 rides with no model carry no maker either.** They are rows nobody
has filled in yet rather than rows missing one field, which is Carter's own description of
them: *"I just haven't assigned stats yet so prob will do manufacturer & model then maybe
second pass at a later date to do actual stats"*. So the pane takes **manufacturer and model
together, in one save** (the same assign endpoint, so a ride cannot end up half-written), and
leads with **the rest of the park** — one lookup answers fifteen rides at Carowinds — then
what the maker builds, as one-click buttons, then the same name elsewhere, which carries its
maker across too. Save, set aside and every suggestion button all move straight on to the
next, the way the category queue does.

### /changes is for what riders did, not for curation (2026-09-20)

Carter: *"remove all the category changes from /changes it's a lot of clutter"*, and *"and all
the model name changes"*. `FEED_HIDDEN` in `getActivity` drops `clone_set`, `clone_removed`,
`model_renamed`, `model_merged` and `model_assigned` **in the query, not in the page** —
filtering after the `LIMIT` would let one tidying session eat all 300 rows and leave the feed
looking empty. The rows are still written: they are the record of what changed and when.

### A merge dropped everything except rides and aliases (2026-09-20)

Carter: *"I just merged goliath at six flags fiesta texas into chupacabra but chupacabra
didn't inherit the batman clones category"*. `/api/merge` moved `rides` and `coaster_aliases`
and stopped, so every other table keyed by the dead id was left pointing at a row the same
merge had deleted — the category editor showed a member called **#137**, and, quieter and
worse, **rankings**: the row survives naming an id nothing resolves, so the ride simply stops
appearing in that rider's list.

It now carries `rankings`, `clone_members`, `rider_category_members`, `category_skipped` and
`model_skipped`, each as `UPDATE OR IGNORE` then `DELETE`, each in its own try so a merge
never fails over a table a database has not migrated yet. OR IGNORE is what decides a
collision: if the survivor is already in a category, or already ranked by that rider, **its own
row wins** and the dead one is dropped.

`migrations/018-merge-orphans.sql` repairs what earlier merges already broke, and the answer
is already written down — every merge records `{"from":<id>,"to":<id>}` in `activity`, so the
id a dead reference should have become is recoverable. Run over three times for A→B→C chains;
anything still dangling afterwards is deleted, because a membership or a ranking naming a
coaster that does not exist can never be rendered. Dry-run against `node:sqlite`: #137 becomes
#200 in both tables, and a second run changes nothing.

**One guard came out of this session's own mistake.** `/edit`'s split-by-maker posted the
model under the key `to` instead of `model`, and the endpoint read the missing field as "take
the model off these" — thirteen Arrow coasters lost their model while the toast reported a
successful split. An empty model now needs `clear:true`; without it, it is a 400. A field that
is absent is not an instruction to erase.

### The ranking page says when a category is one ride short (2026-09-20)

Carter lost a ranking to the merge bug — 221 down to 220 — and asked the question that
matters more than the row: *"because i've been on it shouldn't i get the 'categories change -
include missing rides' note"*, then *"I'd like a popup in this instance or if you newly add a
ride to your count thats in a category you already have ranked"*.

A ride **in your count, not in your list, in a category you have already ranked** is not a
suggestion about taste. The position is decided, the row exists, and the only reason it is
missing is that nobody said so. `/rankings` now says so twice:

- **A dialog on load**, the same overlay as the head-to-head because it leads straight into
  one: *"Batman clones is one ride short — you have been on Chupacabra at Six Flags Fiesta
  Texas, and it is the same ride as the 7 you have already ranked."* **Place it** opens the
  comparison (and turns editing on, because the answer to the dialog is a change to the list);
  **Not now** remembers, per rider, in `ch_join_<slug>`.
- **A section in the Add list** — *"one ride you have been on that finishes a category you
  already rank"* — above Everything else, so it is still there after the dialog is dismissed.

Shown once per load, never for a ride already waved away, never while the head-to-head is up,
and never to somebody looking at a list they cannot edit (which is why it waits for
`CoasterHub.me()` rather than firing on render). A rider who has ranked nothing has no
joiners by definition, so a first-timer is not greeted by it.

Where it is NOT shown: `/log`, at the moment a ride is added. That page holds neither the
ranking nor the categories, and the offer is only actionable on `/rankings` anyway — so the
next visit there is where it appears.

**A clone is never compared against its own family.** The first version sent OK into the
head-to-head, which duly asked *"Chupacabra or Batman clones — which is better?"*: a ride
against itself. Carter: *"I just want it to be a batman clone want it to fold into that
category. maybe a popup but you just click okay don't choose anything"*. So the dialog is a
statement with one **OK**, and OK folds the ride in beside its siblings (`foldInto` — push,
then `snug` against the family) and saves, because a fold left sitting unsaved is the same
silence that lost the ride to begin with.

The rule lives in `openHH`, not in the dialog, so every path obeys it: the Add list's **Rank**
button folds too, and so does **Add**, which used to drop a clone on the end of the list — a
second row for a ride that already had one. Placing a whole family at once is still a
comparison, because none of it is ranked yet.

Driven against the real worker: the wording, that there is nothing to choose, that OK lands
the ride beside its own category and saves, that it does not ask twice, that "Not now"
survives, that a visitor is never asked, and no sideways scroll at 390px.

### /log filters parks by location (2026-09-20)

Carter: *"on /log when you're adding new parks add a filter where you can check locations to
view park list from only those locations. will make it easier for first time users to find
parks and put their lists in"*.

A **Locations** button beside the name filter opens a panel of tick boxes — one per location
in `parks.json`, with how many parks are in each — and the picker narrows to what is ticked.
The name filter was only ever useful to somebody who could already name the park; the
locations you have been to, you know. 247 parks becomes 38 by ticking California and Ohio.

Decisions worth keeping:

- **Two sections, United States and Elsewhere.** The data says `"California, US"` for a state
  and `"Japan"` for a country, so the suffix splits it (a bare `"US"` exists too, on the one
  park nobody has put a state on, and it sorts with the states). 54 locations in one
  alphabetical run mixes Canada between California and Colorado.
- **Alphabetical, and it stays alphabetical.** Floating the ticked ones to the top would move
  the next box out from under the finger that just tapped one — the same lesson the category
  picker records.
- **A dropdown, not a panel in the page** (Carter, 2026-09-20). It lives at the end of
  `<body>` and is positioned under its button in script — the rider-menu shape, for the
  rider-menu reason: a panel inside the layout is clipped by whatever is above it, and this
  one is wider than the field it belongs to. Closes on Done, on Escape, on a click anywhere
  else; ticking inside it does not close it.
- **A grid, not columns.** Multi-column plus a height cap makes the columns run off the SIDE
  — which is how the first version grew a horizontal scrollbar and 66px row pitch. A grid
  fills left-to-right and wraps downward, so capping the height scrolls vertically like
  anything else, `auto-fill` picks the column count from the width without four media
  queries, and a section heading can span the row.
- **Remembered between visits** (`ch_log_regions`), because a first count is several sittings
  and re-ticking your states each time is where people stop. Everything that makes it visible
  is therefore load-bearing: the button reads `Locations · 2` and takes an accent border, and
  the picker's placeholder reads `— 38 of 247 parks —`. A location stored for a place that no
  longer exists is dropped on read rather than narrowing the list to nothing.
- **The chosen park always survives the filter**, the same rule the name filter already had —
  but if you tick a location the CHOSEN park is not in, it is deselected rather than left
  sitting over a coaster list the picker no longer offers.
- **Adding a park ticks its location** when a filter is on. You added it in order to log at
  it; hiding it behind the filter you set five minutes ago is the page arguing with you.

Driven in a browser at 1100px and at 390px: ticking, the counts, the name filter on top of it,
the reload, Clear, and `scrollWidth - clientWidth` on the phone.

### A merge was a spec-shredder, and the repair missed (2026-09-20, same evening)

Carter, after running 018: *"chupacabra lost all its stats and its not under batman"*. Two
separate faults on one ride, and the first one is much older than this session.

**The specs.** `/api/merge` moved the rides and the former names and took no interest in the
columns, so merging #137 (Goliath, Six Flags Fiesta Texas — a B&M Invert with every number
filled in) into #1199 (Chupacabra, the stub the new name had been typed into) kept the stub
and deleted the filled row. That is the case people actually merge — a retheme exists twice,
once complete and once as a name — and the right way round loses everything. The merge now
**fills the survivor's gaps** with `COALESCE` over every spec column, the way a park merge has
always filled its survivor's coordinates. `name` and `park` are deliberately not in the list:
the survivor's identity is why it was chosen.

**The category.** 018's `clone_members` block did not match, and its `DELETE` then removed the
row — too eager. An unresolved membership is a question, not rubbish, and nothing in
`activity` can reconstruct one (`clone_set` records a count, not ids). The likeliest reason it
missed: a merge recorded with **string** ids. `json_extract` hands back the type the JSON
held, and SQLite does not compare text `'137'` equal to integer `137` — while the merge itself
worked fine, because an INTEGER column coerces the text on the way in. `/api/merge` coerces
both ids with `Number()` before anything is recorded now: the activity row is the only trace a
merge leaves, so it gets one shape.

`migrations/019-chupacabra.sql` restores the specs from the repo's `coasters.json` export
(which still carries id 137, the static sync not having run), puts Chupacabra back into Batman
clones, and re-runs the resolution with `CAST` on **both** sides — and does not delete what it
cannot resolve. Everything in it matches on name + park and is guarded, so a second run is a
no-op. Dry-run against `node:sqlite` including the string-id case.

### The models queue opens the real editor (2026-09-20)

Carter: *"on models triage give me regular editor just show me rides without a model
assigned"*. `selectCoaster` is split into `coasterEditor(id, extra)` and both panes call it, so
the queue gets the whole field form — maker, the numbers, merge, delete — with **Set aside**
and **Next in the queue** above it and the park's other rides below. The bespoke two-field
form is gone; it was a worse version of the page next door, and these rides are missing their
numbers as often as their model. Saving redraws whichever list is open, so a ride that just
got a model visibly leaves the queue.

`POST /api/admin/models/assign` still takes an optional `manu` — nothing in the UI sends it
now, and it stays because the pane that moves rides in bulk is the obvious next caller.

**A layout bug fell out of it.** `.wrap` is `height:calc(100vh - 54px)`, but the editor's
header wraps to two rows at most widths, so the page is a header's-worth taller than that and
whatever the page is scrolled by hides the top of the pane behind the sticky bar — opening a
ride put its name under the header. `coasterEditor` scrolls the window as well as the pane.
The `54px` is still a guess; a flex column would end the class.

### "Had 6 details updated" is housekeeping too (2026-09-20)

`coaster_edited` joins `FEED_HIDDEN`. Carter: *"make it so details updated also dont show on
homepage changes"* — filling in the specs of rows nobody had got to yet is a thousand of those
lines, and it is not what anybody opens /changes for. A coaster being **added**, renamed or
merged still shows: those change what the list IS, not what it says about itself.

### The static sync has never run by itself (2026-09-20)

Every run of **Sync static JSON from D1** in this repo's history was started by hand
— three of them, two of them from this session. Nothing has ever arrived as a
`repository_dispatch`, although today alone put six coasters, a park rename and
twenty ride calls through the API.

`dispatchSync` in `worker.js` opens with `if (!env.GITHUB_TOKEN) return;`, and the
secret is not set on the Worker. No token, no ping, no error — the edit succeeds and
the snapshot quietly stays where it was. The `catch` around the fetch swallows an
expired token exactly the same way, so a dead one would look identical.

**Nothing is broken for a reader**: D1 is the truth and the site reads it. What goes
stale is the fallback the site uses when D1 is unreachable, and every local tool
here that matches against `coasters.json` — which is how Nick's list needed
`--db=` to see six coasters that were minutes old.

Carter's fix, when he gets to it: `npx wrangler secret put GITHUB_TOKEN` with a
fine-grained token for this repo, Contents: read and write. Worth doing alongside
it: log the response status instead of returning silently, so a dead token shows in
the Worker log rather than looking like success.

**Until then, pull it yourself.** Carter, 2026-09-20: *"make a note in your handoff
or wherever to pull it every now and then"*. Run the action (the GitHub connector
can), wait out its two-minute debounce, `git pull`. It commits only what changed, so
a run that commits nothing tells you the snapshot was already current. CLAUDE.md
carries the short version.

### Repairing one row: the API beats a migration (2026-09-20)

019 was pasted and Chupacabra was still bare. *"Didn't work the chupacabra sql. can't you make
these changes yourself?"* — no: nothing in the sandbox can reach Cloudflare, so a repair
written here is matched on names it cannot verify, and `WHERE name = 'Chupacabra' AND park =
'Six Flags Fiesta Texas'` is a guess about two strings.

**For one row, use the API.** It is the second path in CLAUDE.md and it is the better one
here: it finds the coaster by asking rather than by guessing, it goes through the Worker so
the edit is recorded and the static JSON re-syncs, and it can be DRIVEN AND PROVEN from here
before Carter runs it — stand the dev server up, rebuild the broken state (the merge, with the
ids as strings, which is how it broke), paste the snippet into the page with Playwright, and
read the row back. That is what was done; it restored the specs and the category and was
idempotent on a second run.

```js
(async () => {
  const j = async (m, p, b) => {
    const r = await fetch(p, { method: m, credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: b ? JSON.stringify(b) : undefined });
    const d = await r.json().catch(() => null);
    if (!r.ok) throw new Error(m + ' ' + p + ' → ' + r.status + ' ' + JSON.stringify(d));
    return d;
  };
  const { coasters } = await j('GET', '/api/coasters');
  const c = coasters.find(x => /chupacabra/i.test(x.name || ''));
  if (!c) throw new Error('No Chupacabra in the coaster list — what is it called?');
  console.log('found', c.id, c.name, '—', c.park, '| model:', c.model, '| height:', c.h);
  await j('PUT', '/api/coaster/' + c.id, {
    type: 'Steel', manu: 'Bolliger & Mabillard', model: 'B&M Invert',
    h: 105, s: 50, l: 2693, inv: 5, dur: 120, laps: 1, opened: '2008-04-18' });
  const { groups } = await j('GET', '/api/clones');
  const g = groups.find(x => /batman/i.test(x.name || ''));
  if (g && !g.ids.includes(c.id))
    await j('PUT', '/api/clones/' + g.id, { name: g.name, note: g.note, ids: g.ids.concat([c.id]) });
  console.log('done');
})();
```

The rule this leaves: **a migration is for a shape, or for a change across many rows that no
endpoint makes. One row that an endpoint already updates goes through the endpoint.** And when
a repair has to be written blind, it should print what it found rather than assume — the
snippet's first line logs the row's real name, park and model, which is also the diagnosis if
it turns out the names were never what the SQL expected.

### Pasting a migration into the D1 console strips the newlines (2026-09-20)

017 came back from the console as *"The request is malformed: Requests without any query are
supported."* — with the whole file visible in the box, on one line. That is the answer: the
query box is a single line, a paste loses every newline, and the file's first `--` comment
then runs to the end of the input and swallows the `CREATE TABLE` with it.

`node tools/paste-sql.mjs migrations/NNN-name.sql` prints the statements with the comments
stripped, one per line, and `--one-line` joins them for a console that takes several at once.
The migration files keep their comments: they are the explanation of why a change was made,
and they are worth more than the convenience of a paste. Both forms of 018 were dry-run
against `node:sqlite` exactly as they will be pasted.

### Two smaller things Carter asked for the same afternoon

- **The green "Coaster Hub" pill is off the homepage hero.** It said the site's name directly
  under a header that says it and directly above a headline and a paragraph that both say it
  again. `.hero .badge` stays — it is the rider switcher on the per-rider pages.
- **The footer says Edit where it said QC**, on all fourteen pages. `/qc` still exists.

### The count page: order, headline, and the new credits (2026-09-20)

Three passes over `count.html` in one afternoon, and the third undid part of the first, so
the order of them matters:

1. The switch went **Parks, Coasters, Rides** — widest thing first.
2. **Parks became the view the page opens in.** That one still stands.
3. The switch went back to **Rides, Parks, Coasters**. Only the order: `view` still starts
   on `'parks'` and the `on` class is still on the Parks button. The two questions — what
   order the buttons sit in, and which view opens — are separate, and only the first was
   asked about the second time. That is written into the comment above the buttons so the
   next pass does not helpfully "fix" the mismatch.

The headline on a rider's page was *"Every ride in Carter's count."* and is now
**"All 2,394 rides in Carter's count."** — `LOG.length.toLocaleString()`, which in the
non-combined branch is that one rider's log. A credit log (no re-rides anywhere) keeps
*"<Name>'s full credit list."*

**New credits are marked in the day cards.** A teal dot after the coaster's name, and a grey
`N new credits` line under the last row of the card. What counts as new is `FIRST`, built
next to `LOG`: rider|coaster to the date of the earliest ride, from the **whole** log rather
than the filtered rows — otherwise picking a year in the filter would promote that year's
first re-ride into a first. Two deliberate abstentions:

- **A coaster with an undated ride anywhere in the log is dropped from `FIRST` entirely.**
  The undated one may well have come first; a mark that might be wrong is worse than no mark.
  This is most of Sean's log and half of Nick's.
- **Nothing is marked on a credit log.** `isRides` (`list[0].rep`, true when that rider has a
  re-ride anywhere) gates both the dots and the grey line. On a credit log every row is a new
  credit and the card's summary already says *"7 new credits"* — a dot on every row is noise.

The dot is `.day .row .nw`, named for what it is rather than where it landed. The last row of
a card keeps its hairline when the grey line is there: it then reads as the rule between the
rides and a line that counts them.

### Names in the changes feed are links (2026-09-20)

Riders, parks and coasters in a feed sentence go to their pages, on `/changes` and the
homepage both — one component, `changes-feed.js`, so both got it at once. The hrefs come out
of `CoasterHub` (`userPageHref`, `parkHref`, `coasterHref`), never spelled in the feed.

What does not link is the interesting half:

- **A coaster with no park.** The park leads in the URL, so without one there is no address.
  Most events carry it (`detail.park`, or the coaster list by id); `ride_removed` records only
  the name, so those are looked up by name and linked **only when the name belongs to exactly
  one coaster**. 93 names are used at more than one park and the wrong Wacky Worm is worse
  than no link.
- **"3 parks"**, which is what `parkLabel` writes for a day across several. A subject only
  links when it is a name in the real park list, which rules that out for free.
- **A deleted coaster.** Nothing to open.
- **Anything, before the coaster list lands.** `PARKS` and `COASTER_PARK` are empty until
  then; the feed already redrew itself when it arrives, for the `(park)` suffix.

Categories and models are still plain text. They were not asked for, and neither has a page
that shows one.

The links take the colour of what they sit in — a subject is already teal, an actor already
bold — rather than turning the feed blue, the same rule as the day cards on `/count`. The
cost is that a linked name and an unlinked one look identical until you hover; the pointer
cursor is the only tell. That is the accepted trade, not an oversight.

### The share card's tagline, and the scanline under it (2026-09-20)

`og-image.png` said "A ROLLER COASTER COUNT, VISUALIZED". It now says **TRACK YOUR COASTER
COUNT.** with **RANK YOUR CREDITS. LOG YOUR RIDES.** under it in muted grey — Carter's copy,
his line break.

`tools/render-icons.mjs` draws the tagline now, so it has a source rather than existing only
as pixels. The **wordmark still doesn't**: it was set in a font this container hasn't got, so
the card is redrawn ON TOP OF ITSELF — the tile and the tagline painted over the existing
PNG, everything else left as the pixels it already is. Re-running the script is idempotent.

**The trap, if you ever patch that image again: the backdrop is not flat.** Every odd row is
`#01030c` against `#04091a` — a scanline across the whole card, *under* the type (the
wordmark's pixels are 255,255,255 on both parities). A flat rectangle over the old tagline
leaves a visible band where the stripes stop. The patch repeats the pattern
(`repeating-linear-gradient`, 1px/1px) and starts on an **even** row so it lands in phase;
verified row by row across the patch and out to both edges before it shipped.

Geometry, measured off the card as it was, in case the next line needs to match: the wordmark
is caps 320–379; the old tagline was caps 414–429, 1,022px across 34 characters — 30px per
character, which is why any grotesque can stand in for it at that size.

Note that `og:description` and `<title>` still say "A roller coaster count, visualized". A
link preview shows that text directly above the card, so the two now disagree; Carter asked
about the card only. And every page points at the same `/og-image.png`, so Slack, iMessage and
the rest will keep showing the OLD card from their caches until they refetch — nothing is
wrong when that happens. A `?v=2` on the twelve `og:image` tags is the lever if it matters.

### /api/coasters was costing 1,239 rows a page view (2026-09-21)

Cloudflare mailed to say the account was at **95% of D1's free 5,000,000 rows read a day**.
Against a database holding 1,129 coasters, 249 parks and 5,694 rides. That is not demand,
it is waste, and this is where it was going.

`LIST_CACHE` put `public, max-age=300` on `/api/coasters` and `/api/parks`. **A Worker's own
response is not stored by Cloudflare unless the Worker stores it.** That header was a promise
to the browser and nothing else: it saved a RETURNING visitor a fetch and saved the database
nothing. Every first-time visitor, and every crawler, still paid for `SELECT * FROM coasters`
plus both alias tables — 1,239 rows — and every page on the site fetches that list as it
renders. 1,129 coaster pages plus 249 park pages, and a crawler that runs JavaScript pays it
per page: one sweep is ~1.7M rows.

Now the three slow-moving lists (`/api/coasters`, `/api/parks`, `/api/clones`) go through
`caches.default`. Two rules are the whole of its safety, and both are tested:

- **A request with ANY cookie is served fresh and never stored.** Every signed-in reader and
  every admin, which is what `/edit` needs — it acts on what the list says, and a
  five-minute-old list is how a console script once tried to rename a park that had already
  been renamed. None of these three answers has ever depended on who was asking, so nothing
  per-user can end up in a shared entry.
- **The key is origin + path, never the query string**, so `/api/coasters?utm=anything` cannot
  fill the cache with copies of one answer or push the real entry out of it.

`afterWrite` purges all three — it takes `request` now, which is why 26 call sites changed in
one sed. **The Cache API deletes in ONE colo**, the one that served the write, so the person
editing sees their change at once and everybody else waits out the 300s TTL. That is the
trade; the TTL is the max-age these answers already declared, so nobody sees anything staler
than they did before.

`caches` is absent in the node:sqlite harness and inert on a workers.dev hostname, so every
call is guarded and a missing cache costs correctness nothing. Nine tests install it as a Map
and take it away again; the other 490 run with it absent, which is the other half of that
contract.

`robots.txt` is new and is the belt to those braces: the API, the avatars and the write-side
pages (`/log`, `/import`, `/add`, `/edit`, `/qc`, `/account`) are all things a crawler pays a
database read to render and nobody should reach from a search result. Coaster, park and rider
pages are deliberately left crawlable — they are the site.

**Still on the table:** the Workers Paid plan is $5/month for 25 billion rows read, against
150M/month on free. Not needed now, but it is what removes the cliff.

### The avatar crop was right; the frame it offered you was not (2026-09-21)

Carter: *"my photo is still cropped weird."* The suspicion was the EXIF trap above. It was not.

`tools/test-crop.mjs` now builds a real EXIF-rotated JPEG — stored 800x600, tagged
Orientation=6, displayed 600x800, every pixel encoding its own position in red and green —
drives the actual dialog on `/account`, and reads the saved 256x256 back out of its own
pixels. **The saved file is the previewed region, to within JPEG noise.** The maths was fine.

What was wrong was where the dialog STARTED. `CROP.base` is cover, so on a portrait photo the
square it frames is the photo's **entire width** — 600px of a 600x800 — and a person standing
in a phone photo is a small part of that. Zoom opens at 1.00, the widest end of a 1–3 range.
So every default avatar framed the scene rather than the person, and the only cure was
knowing to zoom before pressing OK. An earlier pass had already noticed the vertical half of
this (a tall photo opened 10% down from the top rather than centred) without noticing that
the window was still the full width.

A tall photo now opens at `FRAME` 0.70 of the short edge — zoom 1.43 — with the crop centred
`TALL_EYELINE` 0.32 down, which on a 600x800 is the window 5.8%–58.3% down and 15%–85% across:
head and shoulders. The slider still goes back to 100% for the whole frame, so nothing is out
of reach — the starting point is just the useful one.

**The first pass at that only did it for TALL photos** — the reasoning being that a wide one is
already tight at cover, since a 4:3 landscape's square is 75% of its width. That reasoning was
wrong: 75% is not tight, it is merely less loose. Carter re-cropped, the branch never fired,
and the avatar came out the same (*"no way it still didn't work it looks the same"*). The
`users.avatar` key had changed — `6288bf17…` to `3f174306…` — which is how we knew he really
had re-uploaded and the theory had to be wrong rather than the user.

So `FRAME` applies whichever way round the photo is; only the VERTICAL anchor is conditional,
because a face in a wide photo is already near its middle. A landscape 800x600 opens 15%–85%
down and 23.75%–76.25% across, where it used to open at the full height. `tools/test-crop.mjs`
asserts both orientations now, which is the check that would have caught the half-fix.

**This only affects the next upload.** A picture already in R2 is a finished 256x256 file;
`background-size:cover` on a square source in a square box crops nothing further. An avatar
that looks wrong has to be re-cropped to change.

### The nine-argument drawImage is gone from the crop (2026-09-21)

Carter, after the framing fix landed and he re-cropped again: **the dialog is right, the saved
avatar is not.** Which is the one answer that rules out everything the framing work addressed
and points at the save.

Ruled out along the way, so nobody re-walks it:

- **Not a stale key.** `users.avatar` changed on every attempt — `6288bf17…`, `3f174306…` — so
  the uploads were landing. And a stale key cannot explain a WRONG picture: the upload path
  deletes the previous R2 object, so an old key renders nothing at all.
- **Not the display.** Every element that paints an avatar (`.riderrow .av`, `.profedit .av`,
  `.followlist .fav`, the header link, the phone tab) is a square box with `background-size:
  cover` and a circular clip. A square source in a square box is cropped by exactly nothing,
  and the circle on the page is the same inscribed circle the dialog shows.
- **Not the framing.** `tools/test-crop.mjs` drives the real dialog with a real EXIF-rotated
  JPEG and reads the saved 256x256 back out of its own pixels: on Chromium the saved file IS
  the previewed region, in both orientations, to within JPEG noise.

So the save now avoids the nine-argument `drawImage(img, sx, sy, sw, sh, 0, 0, 256, 256)`
altogether — the source-rectangle form this file has warned about since September, which
WebKit has read in a space of its own more than once. Baking to a canvas first was supposed
to settle that (a canvas carries no orientation metadata) and on Chromium it does. On an
iPhone it evidently still didn't.

The same crop is a transform plus the plain three-argument draw now:

```js
var k = PIC_PX / (V / s);
g.setTransform(k, 0, 0, k, (CROP.x / s) * k, (CROP.y / s) * k);
g.drawImage(CROP.img, 0, 0);
```

A source pixel at `sx` lands at `k * (sx + CROP.x/s)`, which is 0 at the crop's left edge and
256 at its right — identical arithmetic, and the test reports byte-identical framing numbers
before and after, so this is a swap of construct rather than of behaviour.

That didn't fix it either. Carter sent the dialog and the result side by side: **the dialog
framed sky above his head and cut his hands; the avatar came back cutting his hair with room
at the bottom.** A shift at the same scale, with the margin moved from the top to the bottom —
*"see how the top and bottom flipped"*.

### So the preview and the save are one function now (2026-09-21)

The bug survived three attempts because of its shape, not its difficulty. **The preview was
CSS and the save was a canvas.** `background-size` plus `background-position` on one side,
`drawImage` on the other, the same arithmetic expressed twice in two engines. Chromium made
them agree, so nothing runnable here could reproduce a disagreement, and every fix was aimed
at whichever half seemed likelier that hour.

They are not two code paths any more:

```js
function drawCrop(g, dest) {
  var s = CROP.base * CROP.zoom, k = dest / CROP.vw;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, CROP.vw, CROP.vw);
  g.drawImage(CROP.img, CROP.x, CROP.y, CROP.img.width * s, CROP.img.height * s);
  g.setTransform(1, 0, 0, 1, 0, 0);
}
```

`dest` is the only difference between the two callers: the preview canvas in device pixels, or
`PIC_PX` for the file. Everything else stays in the CSS pixels the crop state is already
expressed in and is scaled once by the transform. **The preview cannot show a region the file
does not have, because it is the same call.** No engine gets a second opinion.

Three things fell out of that:

- `.cropimg` is a `<canvas>` rather than a div with a background image.
- `bake()` no longer makes a `toDataURL` copy of the photo for the preview to point at, which
  also spares an iPhone a second full-size bitmap.
- The draw is `drawImage`'s FOUR-argument form — whole image into a destination rect, which is
  exactly what the CSS was doing — and deliberately not the nine-argument source-rectangle
  form this file has always warned about.

`tools/test-crop.mjs` asserts it the way it should always have been asserted: it reads the
PREVIEW canvas's pixels and the SAVED file's pixels at the same insets and demands the same
numbers, rather than comparing a computed CSS window against a file. Three cases — portrait
with EXIF Orientation=6, the same photo dragged before saving, and landscape. The drag case is
the one that matters most: it is where two code paths would drift furthest apart.

**Still unconfirmed on the iPhone**, because Chromium was never wrong here. But there is no
longer a second implementation for it to be wrong about.

### It was the rim (2026-09-21, and the end of it)

Carter, after one more re-crop on Chrome as well as Safari, fetched the saved 256x256 out of
R2 himself and it was **exactly the dialog** — headroom, hands at the bottom. Then, looking at
his card next to Cole's: *"WAIT ITS JUST THE RIM."*

Every avatar circle wears `border:1px solid var(--line)` — a translucent white line — and
paints the picture with `background-size:cover`. `cover` fills the **padding box**, so the 1px
border ring sits *outside* the picture and shows the element's `background-color` (`--soft`,
dark) under that translucent line. Against the bright sky along the top of Carter's photo the
ring reads as a dark line; against his dark shirt along the bottom it disappears. The eye
reads a dark line at the top and none at the bottom as *the picture sitting low in the
circle* — "the top and bottom flipped". Cole's photo is dark all the way round, so his ring is
invisible everywhere and his looked fine.

**The crop was right every single time.** The six re-crops, the framing change, the transform
rewrite and the unified draw were all aimed at a bug that was never in the crop. Of those,
the framing default and the single `drawCrop()` were worth doing on their own merits and
stay; the rest is history. The fix for the thing Carter actually saw is one longhand,
`background-origin:border-box`, on the four bordered circles (`.riderrow .av`,
`.profedit .av`, `.acctlink`, `.tabbar .tabav`): the picture now fills to the outer edge and
the border is a faint hairline over it, uniform all the way round. `.followlist .fav` has no
border and needed nothing.

Lessons, since this cost an evening:

- **When a user says "the saved one differs", get the saved file** — not a screenshot of it
  inside the element that might be the problem. The first thing that broke the loop was the
  256x256 itself, looked at outside any circle.
- **A 1px asymmetry reads as a shift.** The eye does not see "a ring that is visible on one
  side"; it sees "the picture is low". Anything that draws an edge over an image has to be
  checked against a light edge and a dark edge.
- `.acctlink` used the `background` shorthand this file already forbids. It is `background-
  color` now. Ninth instance of that family.

### Latent: a `<rider>.json` avatar key is a broken image, not an old picture

Noticed while chasing the above, unfixed. The snapshot carries `avatar` — `crblanchard.json`
still says `233359ce…` — but the upload path **deletes the previous R2 object**, so every
avatar key in every snapshot older than the rider's last upload points at nothing. A page that
falls back to the snapshot therefore draws a broken image rather than a slightly old face, and
it cannot fall back to the initial-in-a-circle either, because as far as it knows there IS a
picture. Either leave `avatar` out of the static snapshot or keep the old object around; the
snapshot is a safety net and this is the one field in it that rots into a visible fault.

### Captain Coaster: DO NOT SCRAPE IT. Carter's IP got blocked (2026-09-21)

**The outcome first.** `tools/cc-stats.mjs` is deleted. Two runs against captaincoaster.com from
Carter's machine ended with his IP returning 403 on everything. Carter: *"lesson learned, stop
trying to use it."* Nothing here fetches from that site again unless they grant an API key,
and then only through the API.

What went wrong, so the shape is recognised next time: the search route was requested without
its `/en/` locale prefix, so every call was a 404 — and the one-second delay sat *after* a
successful response, so 237 failures went out as fast as `fetch` could send them. That burst
is what a bot filter looks for, and the 238th request onward was a 403. Two bugs, one
consequence. A polite fetcher sleeps in `finally`, not after success, and stops on the first
403 rather than sending 211 more.

The investigation below stands — it is accurate about what their API and pages carry — but it
is background now, not a plan.


Carter asked how to get Captain Coaster's API "for rides". Read from their source
(`github.com/captain-coaster/captain-coaster`, reachable from here even though the site is not):

- **The public API** exposes `Coaster` (`/api/coasters`, `/api/coasters/{id}`), `Park`, `Model`,
  `Launch`, `Restraint`, `Status`, `Image`. JSON-LD only, Hydra paging. A coaster carries
  `name materialType seatingType model manufacturer height speed length inversionsNumber
  restraint launchs park status openingDate closingDate` — metric.
- **Ride history is not on it.** `RiddenCoaster` has no `ApiResource`. Carter does not want it.
- **Every `/api/` route needs a key** (`Authorization: <key>`, `ApiKeyAuthenticator`, `ROLE_USER`),
  and **nothing in the code generates one** — the settings field only shows a key that an admin
  has already set. Carter asked months ago and never heard back. The `/api` docs page is
  `ROLE_ADMIN`, so it 403s ordinary users; that is not the key failing.
- **The coaster PAGES are public** and print the same stats: `coaster-stats__label/__value`
  spans for height/length/speed/inversions, `cc-field__label` + `.pull-right` items for
  Manufacturer, Type (Steel/Wood), Train, Model, Launch, Restraint, Opening date, Closing
  date. `?setUnits=metric` on any request pins the units regardless of cookie or locale
  guess. `/sitemap.xml` lists every coaster URL. `/search/api?q=` is open (no role) and returns
  `{id,name,slug,subtitle:<park>}` per coaster — unlike the autocomplete route their own pages
  use, which is `ROLE_USER`. Dates print as a bare year when stored as Jan 1 (their "year only"),
  else `M/d/yy` under `/en/`.

So **`tools/cc-stats.mjs`** — since deleted, see above — which ran on Carter's machine. For every row in `coasters.json` missing any of `type h s l inv yr manu model` (101 with
nothing, 529 partial, 543 with no maker as of the 2026-09-20 snapshot), grouped by park: find
the park through `/search/api`, fetch the **park page** once — it lists every coaster there with
id, slug and real name — and match by normalised name *within the park*; a miss is retried
through the coaster search filtered to the same park, which knows former names. Then one
coaster page a second with a User-Agent that names the project, cached in `tools/.cc-cache/`,
converted to ft/mph, written to `migrations/020-cc-stats.sql` — `COALESCE` on every column so
it fills blanks and never overwrites a typed number, matched on name + park, idempotent —
plus `tools/cc-stats-report.json` (matched / unmatched / ambiguous, and every distinct
manufacturer and model spelling, to reconcile with ours in /edit before the paste). The
parser has a `--selftest` against a page built from their templates; the migration shape
was proved on the snapshot in `node:sqlite` (fills the blank, keeps the typed height,
second run identical).

**The first version matched sitemap slugs and found 5 rows of 631.** Their slugs are
uniquified by Gedmo — `cyclone`, `cyclone-1`, `cyclone-2` — so a slug equals a name for exactly
one coaster of that name on the whole site. Carter ran it, pushed the report, and the report's
`candidates` (one Cyclone, at Expo '58) is what gave it away. Never match on a slug; the park
page is the thing that carries names.

The old `tools/import-captaincoaster.js` is from the static-file era: it REBUILDS
`coasters.json` on Captain Coaster's ids and rewrites every rider file. Do not run it against
today's D1-backed site. It also needs the key nobody has.

### Wikidata as a stats source: thin, but honest (2026-09-21)

After Captain Coaster, Carter pulled every roller coaster Wikidata knows through the public
query service (`query.wikidata.org`, no key, run in his browser; the export is
`tools/wikidata-coasters.csv`). 1,363 distinct coasters — but only 488 with a height and 398
with a speed; Tatsu is in there with nothing on it. Two query lessons: a property looked up
by label inside the main pattern is evaluated per row and 502s the service, and `psn:`
normalised values are the way to get one unit (metres, m/s) regardless of what was typed.

Matched by name + park against our rows (91 same-name coasters with no park on Wikidata were
skipped rather than guessed), it yields **`migrations/020-wikidata-stats.sql`** in two sections
that can be pasted independently: **A** — 92 rows of numbers (height 43, speed 32, length 41,
opening year 78, steel/wood 3), metres and m/s converted to ft and mph; **B** — 170
manufacturers, mapped from Wikidata's legal names to the spellings /edit already uses (Vekoma
Rides Manufacturing B.V. → Vekoma, and thirteen more), with Herschend, Hensel Phelps and one
unlabelled item dropped as not manufacturers. `COALESCE` on every column, matched on name +
park, dry-run on the snapshot: blanks 576→533 (h), 616→584 (s), 569→528 (l), 538→460 (yr),
543→373 (manu).

**Pending Carter's call — A, B, both or neither.** Committed so the file exists; nothing is
applied until he pastes it. The fairground and pizza-parlour spinners are not on Wikidata and
stay for /edit whatever he decides.

### /map — every park, with its operating coasters (2026-09-21)

Carter: *"make /map where I can zoom, click on parks and they show number of rides at each."*
Then: *"make it unlisted or just in the footer."* So it is in every footer and nowhere else.

**Second pass the same evening, Carter's spec:** *"fullscreen map, just the header/footer;
instead of bubble sizes, numbers with the number of operating coasters; click one and see the
list of operating coasters with the park name visible as a link."* So the hero is gone — the
page is a flex column, sticky header, `#map` taking every pixel to the footer (`100dvh` with a
`vh` fallback) — and every park is a disc with a NUMBER: its operating coasters, the same for
everybody, since that is a fact about the park. The popup is the park name as a link to its
page, the region, "21 operating coasters", then every operating coaster as a link to its own
page, and the closed ones named in a line underneath. A rider in the URL adds ticks on the
coasters they have ridden and "16 of 21 ridden"; the switcher lives in a Leaflet control
top-right, since there is no hero to hold it, and its menu is `fixed` at the end of `<body>`
so the map cannot clip it.

**Clustering was not optional** — until the third pass below took it out again. 231 numbered discs at world zoom are a pile — the first test
click on Cedar Point landed on Kentucky Kingdom. Leaflet.markercluster 1.5.3 (cdnjs, base CSS
only) groups them, and the cluster icon shows the **sum** of operating coasters under it, so
zoomed out the map still answers "how many here" (Ohio reads as one number) and splits as you
zoom. `maxClusterRadius:44`. The "not placed" list moved into a folded control bottom-left.

The harness serves the plugin from `node_modules/leaflet.markercluster/dist` the same way it
serves Leaflet, and the dev seed adds a test coaster to Cedar Point, so a test that counts
operating coasters must count them from `/api/coasters`, not from `coasters.json` — that
mismatch (21 vs 20) cost a round.

The first pass, for the record — `map.html` was the profile page's map grown into a page: the same Leaflet 1.9.4 from cdnjs,
the same Esri canvas basemap (dark or light with the theme, OpenStreetMap if Esri stops
answering — the fallback guard on the theme toggle is copied too), the same dark popup CSS.
`/map` is everyone: every park in `parks.json`, one circle each, area following everyone's
rides put together (radius `4 + √rides × 1.1`, because the eye reads area and a linear
radius let the big parks swallow the map), a small hollow ring for a park nobody has ridden at.
`/user/<slug>/map` is that rider's parks only, sized by theirs, with the rider switcher in the
hero badge. A click gives the park, its region, coasters, rides on how many of them, riders on
the everyone view, and links to the park page and the count's park view.

Plumbing: `map` joined `PER_RIDER` in app.js and `_redirects` gained `/user/:name/map /map
200`, which is all a per-rider page needs. **The 16 parks with no coordinates are listed under
the map as "not on the map yet"** with their ride counts — that is the to-do for /edit, said
where the gap is visible. Nothing else on the site says a park has no location.

Testing: cdnjs and the tile servers are unreachable from the sandbox, so the harness driver
intercepts the two Leaflet URLs and serves them from `node_modules/leaflet/dist` in the
scratchpad, and aborts tile requests — the ocean stays grey in a screenshot and that is not a
fault. Seven checks: 231 markers for 231 placed parks, the count line, the badge, a Cedar
Point popup, the rider view (112 parks, none hollow), no sideways scroll at 390px.

Two things this page taught, both cheap to re-learn the hard way: the header block must be
copied from a page that works (`header.nav` / `.nav-inner` / `nav.links` / `.brand-mark`) —
one written from memory put the nav on a second line; and `riderBadge()` REPLACES the host
with a wrapper div holding the button, so a test must look for `#hero_badge button`.

**Third pass, later the same day — three asks in two messages.** Carter: *"I want checkboxes
in the top left that show ridden and not ridden while you're logged in. then when you click
on parks you see the checkboxes when you have a credit like we've seen in other places."* And
then: *"Make it so the dots don't combine - but numbers are smaller so it's easier to see
overlap. want the colors of the red dots to be a gradient so you can see which locations
have more rides."* What that became:

- **Whose ticks.** The rider in the URL, or, with nobody in the URL, whoever is signed in —
  the same rule `/count` uses for its park list (`meSlug = slug || acct.slug`). `map.html`
  resolves `CoasterHub.me()` only when the URL names nobody, so the per-rider page costs no
  extra round trip. A rider whose log cannot be read gets the everyone map, not a map that
  ticks nothing and says "0 of 15" at every park (it used to fall back to `{rides:[]}`).
- **Two checkboxes top-left, under the zoom buttons** (a Leaflet control in `topleft`; Leaflet
  stacks a corner's controls in the order they were added, so the zoom stays first). "Ridden
  112 · Not visited 119" (Carter, on seeing it: *"call it visited and not visited"* — the popup boxes stay Ridden, they are about rides): a park is visited when the rider has ANY credit there, closed
  coasters included — it was still a visit. Both on to start; untick one and that half goes.
  The markers are built once and kept on the park object (`p.marker`); `refresh()` empties
  the layer group and re-adds the ones that pass, and the note's two numbers follow. The
  control only exists when there is somebody to ask about — signed out, nobody in the URL,
  the map has no checkboxes and the popup rows have no boxes.
- **The popup rows carry /count's park-view tick**: a teal ✓ (`\u2713`, `.82rem`, a fixed
  `1.05em` slot) on a coaster you have ridden, an empty slot of the same width on one you have
  not, with the name muted (`li.miss a`), `aria-label` Ridden / Not ridden. For about an hour
  it was the log page's bordered checkbox, filled teal when you had the credit — Carter, with
  a screenshot of /count's park view: *"the checks like these, something less clickable."* A
  box invites a click; the popup is a list, not a form. "16 of 21 ridden" stays under the name.
- **No clustering.** Leaflet.markercluster is out (link, script, the `.pkc` rule, the cluster
  icon). Every park is its own disc at every zoom, and the disc is small on purpose — 20px,
  `.68rem` digits — so where parks overlap at a wide zoom you can see that they do. Two
  things make the pile workable: the disc is now CENTRED on the park (`transform:
  translate(-50%,-50%)` on the span; with `iconSize:null` Leaflet anchors the icon's top-left
  corner at the point, which had every disc hanging 13px off to the south-east) and
  `zIndexOffset: n*10`, so where discs overlap the bigger park is on top — the one worth
  clicking is the one you can see. `popupAnchor:[0,-10]` lifts the popup clear of the disc.
- **The red ramp.** Pale `rgb(255,190,178)` at one coaster, the site's red at the middle,
  deep crimson `rgb(140,10,30)` at the busiest park (`MAX`, computed from the placed parks —
  21 on the dev seed, 20 live). **Square-root, not linear:** the median park has three
  operating coasters and a linear ramp left two-thirds of the map the same pale pink.
  `rampT(t)` is a two-segment lerp over three stops; `ramp(n)` maps the count to `t` and also
  picks the digit colour — dark `#3a0810` on the pale end (white on salmon is 2:1), white
  from `t≥.3`. JS sets `background-color`/`color` inline per marker, and the legend bar in the
  bottom-left note (`1 ▬▬▬ 21`) is a `linear-gradient` of the same three stops, so the two
  cannot drift apart. The ring is a thin white line now, not teal, so the fill is what you
  read; teal is kept for the "ridden every one of them" ring (`.pk.mine`).

Harness (`scratchpad/map3.mjs`, 16 checks): 231 discs and no `.pkc` at world zoom, disc
height 20, Cedar Point is `rgb(140, 10, 30)` and a one-coaster park is `rgb(255, 190, 178)`
with dark digits, the busier park's z-index is higher, the legend and the two checkboxes are
there with the right counts (ridden = parks where carter has any credit, computed from
`fetchRides` in the page), unticking Not ridden leaves exactly those parks and the note says
so, both off is an empty map, the popup has a box per operating coaster with 16 of 21 filled
and the filled one teal, `/user/sean/map` counts Sean's parks, and signed out (the driver
answers `/api/auth/me` with `{account:null}`) there are no checkboxes and no boxes. Phone:
the checkboxes and the switcher do not collide.

**Fourth pass: city names, and the county borders that cannot go (2026-09-21) — and the
names came straight off again, see the fifth pass.** Carter:
*"can we make cities pop up on the map. maybe hide county borders if you have control over
that."* Esri's Canvas basemaps come as a pair by design: the `_Base` tiles are the unlabelled
picture, and the matching `_Reference` tiles (`Canvas/World_Dark_Gray_Reference` /
`World_Light_Gray_Reference`, same host, same `{z}/{y}/{x}` order, no key) are "labels for
selected cities, towns, and neighborhoods" — big cities at world zoom, towns as you get closer.
`setBase()` now adds the reference layer over the base (`zIndex:2` in the tile pane, so it is
above the base and below every disc and popup), swaps it with the theme, and drops it when the
base falls back to OpenStreetMap, whose tiles label themselves. **County borders: no.** They are
drawn INTO the base tiles — a raster tile is a picture, there is no boundaries layer to switch
off — and every keyless basemap draws them (OSM's are the dashed ones). Carto's
`dark_nolabels` + `dark_only_labels` would have been the clean way to compose a borderless
base, but their raster basemaps now require an API key and are being retired. Not done, and
told him why. (Esri has also announced it is sunsetting its legacy raster basemaps; the OSM
fallback already covers the day `server.arcgisonline.com` stops answering.) Harness: the
page requests `World_Dark_Gray_Reference` tiles as a second tile layer, a theme change
requests the light ones with still exactly two layers, and `setBase(FALLBACK)` leaves one.

**Fifth pass, an hour later (2026-09-21).** Carter, with a screenshot of the West Coast: *"maybe
turn them off this isnt good. then write it as 11 coasters > 13 ridden or however many. then at
the bottom show all defunct coasters too with closing years and checkboxes as relevant."*

- **Labels off.** Every park is at a city, so every label was under a disc — "San Jose" was a
  disc with a word poking out of it, "Sacramento" had two on top of it. The Reference layer is
  gone from `setBase()` (the comment there says why, so the next session does not put it
  back); the harness now asserts ONE tile layer and no `_Reference` requests. The county-border
  answer above still stands.
- **The headline is "11 operating · 13 ridden"** (was "11 coasters" for an hour; Carter: *"x operating - x ridden"*). The first number is what is operating — the
  number on the disc — and the second is everything the rider has ridden at the park, defunct
  included, so it can be the larger of the two. His example was Knott's, and the data says
  exactly that: 10 operating + 3 defunct ridden = 13. Signed out it is just "11 coasters".
- **The defunct list, at the bottom**, under its own muted heading ("3 defunct"): each one a
  link, its years on the right the way /count writes them (`1990–2017`, or "closed 2017" when
  the opening year is unknown — `c.closed` is a date string, the year is its first four
  characters), and the same tick as the operating rows where the rider has the credit. The
  old "3 closed: Boomerang, GhostRider (Old), Timberline Twister" line is gone. One `row(c)`
  builds both lists. The popup's scrollbar is `scrollbar-width:thin`, since his Windows
  screenshot showed the fat one.

Harness: 21 checks — the Cedar Point ones count `ul:not(.dead) li`, and a Knott's popup reads
"11 coasters · 13 ridden", "3 defunct" as the last list, every defunct row with `^\d{4}–\d{4}$`
years and a `/park/…` link, and the three he rode ticked.


### Deleting a coaster riders hold: `?dropRides=1` (2026-09-21)

Carter: *"gonna delete rides from the list even though people have it as a credit tell me how
to do that. just ones that aren't technically rollercoasters (eg berserker & tiki twirl at
cga)."* Until now the answer was "you can't": `DELETE /api/coaster/:id` answers 409 for any
coaster somebody holds — deleting would take a credit off them, merge it instead — and /edit's
Delete button stayed disabled with that explanation. That rule is right for a duplicate and
wrong for a thing that is not a roller coaster, where the credit was never a credit.

**How he does it:** /edit → pick the ride → the Delete panel says who has it and how many rides
→ tick **"Not a roller coaster — delete it anyway and take the N rides off their counts"** →
the button arms → the confirm lists every rider and their ride count → Delete. That is
`DELETE /api/coaster/:id?dropRides=1`. Without the flag the 409 stands exactly as before,
so nothing that used to be safe got less safe. The plain `?dropRides=1` on a coaster nobody
holds is an ordinary delete (`dropped: null`).

**What goes:** its rides (every rider's, dated or not), its aliases, and every other row keyed
by the id — `rankings`, `clone_members`, `rider_category_members`, `category_skipped`,
`model_skipped`. That table list is `KEYED_BY_COASTER` at the top of `worker.js` now,
hoisted out of the merge route (which repoints them) so the delete (which sweeps them) uses the
same list; each table is its own try, since a database may not have run their migrations. The
sweep happens on EVERY delete now, held or not — a row pointing at an id with no coaster
behind it is the "#137" bug the merge fix was about. The `coaster_deleted` activity row
carries `riders: [{slug, name, rides}]` and `rides` when rides went with it, because that
row is the only trace they leave; the /changes sentence reads *"Berserker was deleted
(California's Great America) — the 5 rides on it by Carter, Sean, Cole went with it"*, each
name a link. The response is `{ok, deleted, name, park, dropped: {riders, rides} | null}`.
Counts follow on their own: a rider's total is computed from `rides`, the edge cache is
purged by `afterWrite`, and the static JSON is stale until the sync runs (as after every
write — see CLAUDE.md).

Tests: `tools/test-rides-api.mjs` has five more (401 without a token and nothing moved; 200
with `dropped {riders:3, rides:4}`; coaster, rides and its ranking row gone with the other
ride untouched; the activity row naming carter 2 / max 1; an unheld coaster → `dropped:
null`). `scratchpad/editdel.mjs` drives the real page: Blue Streak, the panel says held, the
tick arms the button, the confirm names the riders, the list and the usage route agree it is
gone, and /changes shows the sentence with a park link and one rider link per rider.

### Profile hero: "View your map"; the map's "not placed" list is gone (2026-09-21)

Carter, with the account hero: *"log a day - view your map - view your count - update your
rankings"* — so `profile.html`'s `.heroacts` has a `#hero_map` button between Log a day and
the count, `data-nav="map"` so `initNav` points it at the rider whose page it is, and worded
like the count button: "View your map" on your own page, "View Sean's map" on Sean's.

And on the map: *"hide the not placed button, these are all traveling coasters & companies."*
The bottom-left note's "8 not placed" button and its folded list are removed — Butler
Amusements, Ray Cammack Shows and the rest are fairs and companies, not parks missing a pin.
The note is the counts and the legend now. /edit still shows which parks are un-geocoded.

### /map popup on a phone: smaller, and it scrolls inside itself (2026-09-21)

Carter, from his phone with a Discovery Kingdom popup filling the screen: *"make a little
smaller on mobile? and so i can scroll within card."* Two changes. The height cap is now
Leaflet's own `maxHeight` popup option (`min(380, 42% of the viewport)`) instead of a CSS
`max-height` on the content: that is the path Leaflet built for a scrolling popup — it sets
the height and adds `.leaflet-popup-scrolled`, whose `overflow:auto` is what a finger can
scroll — plus `overscroll-behavior:contain` so the end of the list does not hand the drag to
the map. `maxWidth` is `min(320, viewport − 72)`. And a `@media (max-width:640px)` block
shrinks the type and padding. **That block is last in the sheet on purpose:** placed above the
`.pp` rules it lost every property to them (equal specificity, later wins) — the harness
caught it at 14.4px instead of 13. Checked at 390×844: the card is 300 wide, 354 tall, has
the scrolled class, and `scrollTop` moves. Popups also auto-pan clear of the zoom buttons, the Visited boxes and the switcher (`autoPanPaddingTopLeft:[160,16]`, `BottomRight:[110,16]`) — on the phone one opened under the boxes.

### /categories: a category's rows read alphabetically by park (2026-09-21)

Carter, with a screenshot of Vekoma SLCs open — Kong, Batman, Professor Screamore's, Queen
Cobra, T3 … in whatever order they were added: *"sort these alphabetically by park."* The
expanded card in `categories.html` (`catCard`) now sorts a copy of `g.ids` by park, then
name, for display; `g.ids` itself keeps the stored order and nothing about what is saved or
sent changes. Harness (`scratchpad/cats.mjs`): the dev seed has no site categories — they are
rows Carter writes through `POST /api/clones` — so the test makes one from six of carter's
ridden coasters at six parks stored in REVERSE park order (a ride row carries only `c`, the
park comes from the coaster list), reloads, expands it, and reads the rows back in A–Z park
order.

### /edit has a dark mode, and the footer is six links (2026-09-21)

Carter: *"dark mode for /edit please? let me choose."* `edit.html` is standalone on purpose —
no `style.css`, no `app.js` — and was light-only, with twenty hard-coded light colours in its
rules (`#fff` nine times, the warm tints, the badge tints). Every one is a role now: two
palettes on `:root` (dark, the default, as everywhere else) and `:root[data-theme="light"]`
(the warm palette the page always had, unchanged), plus `color-scheme` on each so native
selects and checkboxes follow. It reads the **same choice** the rest of the site stores —
`ch_theme` in localStorage, `data-theme="light"` on `<html>` — through the same pre-paint
line every page carries and a small re-statement of `applyTheme()` (same key, same attribute,
same `theme-color` meta), so the toggle here and the toggle on any other page are one
decision. The toggle sits in the header bar and on the gate card. Checked in the harness:
opens dark, inputs dark with light text (the classic failure), the click flips and stores
`light`, a reload keeps it, and `dark` set elsewhere applies here.

Carter, minutes later: *"make the footer only home - count - add new - edit - site map."*
Done on all fifteen pages. That removes Rankings, Categories, Profile, Log and **Map** from the
footer; the first four are in the nav and the tab bar, and `/map` was reachable only by its
URL for an hour — then, with the map's third pass done: *"and put it in the footer home map
count add new edit site map."* So the footer is SIX links, on all fifteen pages, in that
order: **Home · Map · Count · Add new · Edit · Site map**. Then, later that day: *"add map to the
header between count and log"* — so the header on all fifteen pages reads Home · Rankings ·
Profile · Count · **Map** · Log (`data-nav="map"`, which `applyRiderLinks` already knew, since
`map` was in `PER_RIDER`: on Sean's page it points at Sean's map). Checked on one line at
1200 and 900; the phone header hides the links and the tab bar is unchanged.

### The 2026-09-24 list: map, /edit, home, parks, manufacturers

One message from Carter with twenty-odd items; what each became, and the calls made along
the way.

**/map (all in `map.html`).**
- **Visited is blue.** Every park kind has its own ramp, all the same three-stop
  square-root shape, so the colour says which kind and the depth still says how big: red
  = not visited (and every park on the everyone view), blue = visited. `RAMPS` holds them;
  each ramp carries its own dark digit colour for the pale end.
- **Compare.** A "Compare with…" select in the top-left control (friends first — the
  signed-in rider's follows, plus you on somebody else's map — then everyone). Picking one
  swaps the two boxes for four: both of you (green, purple until later that day — too close to blue), only you (blue), only them (amber),
  neither (red). Each box carries a swatch of its ramp, so the boxes are the legend. The
  popup gains a second tick column in amber and "you 19 · Sean 18" in the headline. The
  popup is now built when it opens (`bindPopup(fn)`), and markers get `setIcon` on a
  change, so nothing is rebuilt from scratch.
- **City names are back, drawn by the page.** The Esri Reference tiles came off on
  2026-09-21 because a tile label is part of the picture and sat under the discs. Now
  `map-cities.json` (GeoNames via the `all-the-cities` npm package, ≥100k people, a place
  within 15 km of a bigger one dropped so Brooklyn does not sit beside New York — rebuilt by
  `tools/build-cities.mjs`) is placed greedily, biggest first: right of its dot, else left,
  above, below, else not at all, never over a disc or another name. The population needed
  falls with zoom (`minPop`). 2M+ cities ignore the discs (only names block them), because
  New York has parks on every side and otherwise never got a name. They are always on: a
  Cities box to turn them off lasted a day (Carter: *"remove cities checkbox from map"*).
  GeoNames is CC BY; the attribution names it.
- **Somebody else's map opens on Visited only** (`SHOW.not = !others`, where others = a
  rider in the URL who is not the one signed in). Your own opens complete.
- **On a phone (2026-09-24, from Carter's screenshots):** no footer under the map (the tab bar
  stays), the zoom buttons sit side by side top-RIGHT above the rider switcher (`PHONE` in
  `map.html`; the map is built with `zoomControl:false` and the zoom added before the switcher,
  since a corner stacks in add order), which gives the Visited / Compare box the top-left corner.
  The rider menu ran off the right edge from that corner; `place()` in app.js now slides any
  rider menu left until it fits, on every page.
  Then the popup (same day, *"centres unevenly … narrower, a tiny bit shorter, centred
  horizontally"*): on a phone it is a fixed `min(280, width−96)` wide and `min(330, 36% of the
  height)` tall, Leaflet's auto-pan is OFF, and `placePhone()` pans the map on `popupopen` so the
  card is centred horizontally and in the middle of the space between the top controls and the
  bottom note — measured from the controls' rects, so it follows them if they move.
- **Desktop popup** is 340–440 wide and up to 62% of the height; operating rows carry their
  opening year on the right like the defunct ones. The phone keeps the small card and
  hides the operating year (`.yrs.op`).

**/edit, second pass (same day):** *"button for new ride on /edit; change/view what category
rides are on on the ride page"*. **+ New coaster** (Coasters mode) asks name, park (a select of
parks that exist, so a typo cannot invent one) and type, refuses a name already at that park
with a link to it, posts `/api/coaster` and opens the new ride in the full editor. The editor's
**Category** block is a select of every site category (A–Z, with sizes) and a Move button. A
ride can be in one category only and the API refuses a ride that is already in another, so a
move takes it out of the old one first (`PUT /api/clones/:id` without it) and then adds it
(`PUT` with it). A category needs two rides: if leaving would strand one, it asks and then
`DELETE`s the old category rather than leaving an invalid one.

**/edit.** The coaster header carries **category: <name>** or **not in a category** (from
`/api/clones`, loaded once without `loadClones()`'s re-render). **Add a credit** posts
`/api/rides` with `d:null` or a date — /log's list mode for one coaster, so it records
activity and an undated credit a rider already holds is a no-op ("already has it").

**"Changes not applied to the website."** The lists carry `max-age=300`, so after a save the
rest of the site read the old list for five minutes. Every page that writes now stamps
`ch_wrote` in localStorage (`CoasterHub.noteWrite()`; /edit restates it since it does not
load app.js), and for ten minutes after that THIS browser fetches the lists `no-store`.
Only this browser: no-store for everybody would put the 1,239-row read back on every page
view. Read-only pages open in another tab (`RELOADS_ON_WRITE` in app.js) reload when the
stamp changes — never /log, /add, /import, /rankings, /account or a profile, where a reload
would eat what you were typing. Other visitors still see a change within the five minutes.

**Home.** Signed in: **You & your friends** (you, then the riders you follow) above **Top
users**, sorted by **coasters ranked** (the number on the right of each row), then credits,
then name — Carter's second pass the same day: *"sort top users by number of rides ranked"*.
The first pass sorted by credits. The database size moved out of the hero
the same day (Carter: *"spacing is weird"*): it is now "N operating and M defunct coasters on
the site →" (the /count Database subheader, linking there) under the feedback card. The first
list is headed just **Friends**, and the hero's bottom padding is 4px with a 26px gap above
the lists — before, a tall empty band sat inside the banner and the heading touched it.

**/count.** A location select on the Parks and Rides views (states under United States with
an "all of the United States" option, countries under Elsewhere — /log's split). The
everyone view's subheader: "N operating and M defunct coasters on the site."

**Park page.** Operating first, then defunct; only the Operating and Defunct tiles; no "oldest
opened" line.

**Manufacturers.** `/manufacturers` (index) and `/manufacturer/<maker>` (tiles, then a card per
model, biggest first, opened by `#<model>`), both `manufacturer.html`. `CoasterHub.makerHref(manu,
model)`. A coaster's Manufacturer and Model specs link there, as do the count list's cells.
**`/qc/models`** (`qc-models.html`) is the internal table: one row per maker+model, flagging
two spellings of one model and a model with no maker. Flagging "same model name under several
makers" was tried and dropped — Kiddie and Looper are generic and it buried the real ones.

**/changes.** `migrations/022-drop-july-30-activity.sql` deletes every activity row dated
2026-07-30 — 002's reconstruction of the alias table, not anything that happened that day.

**Keltan's Hurricane.** Keltan is **`bugmonster1`** now; `keltan.json` is a leftover the sync no
longer writes (see below). He rode three Fun Spot Kissimmee coasters on 2020-01-12 and does not
hold Hurricane (#1242, Fun Spot America - Kissimmee, which replaced a wrong #1048 at Orlando).
Handed to Carter as the /edit button or a console `fetch` of `POST /api/rides`.

**Latent: a renamed rider's old `<slug>.json` stays forever.** `sync-static.mjs` writes one file
per CURRENT slug and deletes nothing, so `keltan.json` (795 rides, 13 of them on coaster ids
that no longer exist) and `cole.json`/`colegarff.json`, `sean.json`/`seanpcoakley.json`,
`max.json`/`flyingdino.json` sit side by side, the old one frozen. Nothing reads them unless
somebody visits the old slug with the API down. Worth teaching the sync to remove files for
slugs `/api/users` no longer lists — not done here.

### The palette is Launch Yellow (2026-09-24)

Carter picked it from a preview artifact of six palettes (claude.ai/artifact/GsQsvhJm3aiHwgpgkbv7m7).
Graphite `#111315`/`#1b1e22`, yellow `#ffcc1f` (`--accent`), sky blue `#4cc3ff` (`--accent2`). It
replaced Midnight (navy, coral `#ff5a5f`, teal `#37d0c8`). Three new tokens in `style.css`:

- `--accentfill` / `--onaccent`: the `.btn` fill and its text. Bright yellow with **dark** text in
  both themes (white on this yellow is 1.4:1; Carter: *"I guess black is okay there"*).
- `--accent` on light is **marigold `#b7791f`**, his pick of four readable golds — yellow text
  on white cannot be read. It is 3.6:1, fine for the bold labels it mostly marks (Defunct).
- `--bad`: errors, failed saves, delete hovers, the QC "red bar". They used `--accent` when it
  was coral; a yellow error reads as a warning. Every page's `.msg.bad`/`.err`/`#err` points here.

The map's not-visited ramp is yellow now (visited stays blue), "only them" in compare is red
(amber sat too close to yellow), and the yellow ramp keeps dark digits until t≥.8. `/edit`'s dark
palette moved to graphite with yellow buttons. **The logo followed the same day** (Carter: *"change
the logo too"*): track `#37d0c8` → `#4cc3ff`, car `#ff5a5f` → `#ffcc1f`, favicon tiles `#0e1730` →
`#1b1e22`, in all four SVGs and `tools/render-icons.mjs`, which re-rendered the PNGs and the OG
card's tile and tagline (the card's navy backdrop and wordmark are pixels and stayed). Images are
cached a week (`_headers`), so every page's icon links carry `?v=20260924` and the OG image
`?v=3` — bump them again on the next logo change.

### Model and location pages — the start of a click-through reference (2026-09-24)

Carter: *"help me make manufacturers/models pages and location pages. For now don't need UI
navigating to them, only from parks & coaster pages. Long term want to create a system to click
into those and look like rcdb or something."*

- **Model:** `/manufacturer/<maker>/<model>` (manufacturer.html, `model()`): who built it,
  tiles (installations, operating, defunct, you), a **Statistics** sheet giving each spec's
  spread across installations (one number for a true clone, a range otherwise, "(n of m known)"),
  and an **Installations** table — name, park, location, opened, status, operating first.
  `CoasterHub.makerHref(manu, model)` returns this path now (it was `#model` on the maker page;
  that page still opens the card for an old link, and each card links to its model page).
- **Location:** `/location/<slug>` (location.html; "you" is ridden of OPERATING, Carter the same day): a US state (`ohio-us`), a country (`japan`),
  or `/location/us` for the whole US (states table + parks, no coaster table — it would be ~800
  rows). `/locations` is the index. The slug is `slugify(region)`; `CoasterHub.locationHref`.
- **Reached from:** the region under a park's name and on a coaster page links to its location;
  the coaster page's Manufacturer/Model specs link to maker and model. Nothing in the nav, the
  footer or the site map, on purpose.
- **Shared look:** `.dtable` (reference table) and `.specsheet` are in `style.css`, not a page,
  so the next reference page uses the same ones.

Where "like rcdb" goes next, when he wants it: a park page with a spec table per coaster rather
than a list; a type/element index (launched, inverted, wooden); a "tallest / fastest in this
location" block on location pages; and cross-links everywhere a name appears.

### A park page's coasters open in place (2026-09-25)

Carter: *"on parks make it so you can open and view stats, then below that list of riders. Guess
we don't need individual roller coaster pages."* Each row on `park.html` is a `<details>`
(`.citem`, summary `.crow`, the row the link used to be): opening it shows the coaster's former
names, a `.specsheet` of what is on file (maker and model linked, type, height, speed, length,
inversions, ride time, opened/closed), then **Riders** — everyone who has it, with their ride
count, most first. Built on first open; re-rendered when the rider logs land. The park page no
longer links to `/park/<park>/<coaster>`, but **coaster.html stays**: the count list, the map
popups, the model and location tables and old links all still point at it.

### Clutter pass (2026-09-25)

Carter asked for speed and clutter advice, then *"can you remove clutter"*:

- **Park page:** the "Riders who have been here" strip was taken out — and put back the same day
  (Carter: *"readd people on park pages, I like that"*). It is built from the same per-coaster
  rider data the opened rows use, so it costs no extra request.
- **Home:** Recent changes shows 5 lines (was 12), and asks the API for `max(40, limit×8)` rows
  instead of 300; `/changes` still reads 300.
- **Profile:** the calendar and the six charts sit behind **More stats** on a desktop too (they
  already did on a phone; On This Day and Records still fold there). Charts re-measure on open
  (`MORE_RESIZE`).
- **Stale rider files deleted:** `cole.json`, `max.json`, `sean.json`, `keltan.json` were frozen
  copies from before those riders claimed new usernames. The dev server, the staging seed, the
  Worker's `/api/admin/seed` and app.js's offline `USERS` seed now name `colegarff`,
  `flyingdino`, `seanpcoakley` and `bugmonster1` (the local dev slugs stay cole/max/sean/keltan).

**Speed, the same day** (Carter: *"1 and 2 to start plus leftover file removal"*):

- **Summary endpoints** (worker.js `getSummary` / `getAllRides` / `getParkRiders`):
  `GET /api/summary` (per rider: credits, rides — null unless a re-ride exists, the computeStats
  rule — and ranked), `GET /api/rides-all` (every log, `/api/rides` shape) and
  `GET /api/park-riders?park=` (`{riders:{coasterId:[{slug,name,n}]}}`). Home, the everyone view of
  /count and the park page each make ONE request now instead of one (home: two) per rider. Each
  page keeps the old per-rider path as its fallback when the endpoint cannot answer (API down →
  static files). `CoasterHub.fetchSummary()` / `fetchAllRides()` resolve to null on failure.
  Checked: summary numbers equal computeStats' for all five dev riders.
- **Edge cache for signed-in readers:** `edgeUsable()` no longer skips a request because it has a
  cookie; it skips one that sends `Cache-Control: no-cache` / `Pragma: no-cache`, which is what
  `fetch(…, {cache:"no-store"})` sends — /edit on every read, app.js for ten minutes after a write
  (`noteWrite`). `/api/summary` and `/api/rides-all` are edge-cached for 60s and purged by any write
  like the lists.
- **Slimmer list:** `coasterRow()` leaves empty fields out instead of sending null (readers all
  test `== null` or truthiness). The next static sync shrinks `coasters.json` the same way.
- **Leftover files deleted:** `logo.png`, `logo-original.png` (the old logo's rasters),
  `tools/import-captaincoaster.js` + `coaster-overrides.json` (a scraper for a site we must not
  scrape), `tools/build-aliases.mjs` (a July one-off), `tools/import-credits.js` (superseded by
  /import). `tools/sync-static.mjs` now deletes a rider file (recognised by its `{user, rides}`
  shape) whose slug the API no longer lists — only when the list came from the API.

Still open: #3 (load Chart.js and Leaflet on the profile only when their sections are opened) and
#4 (shorter comments — Carter wants them kept, trimmed to what a fresh session needs).

---

## Five places, the same on phone and desktop (2026-09-25)

Supersedes the header and tab-bar orders recorded above. Carter wanted Rankings first-class
("so people do their own and see global") and logging a ride one tap away. Agreed list:
**Home · Rankings · [+] Log · Credits · Profile**, and *"on desktop match the list at the top
for now"*.

- Tab bar: `TABS` in app.js, in that order. Log has `plus: true` — a raised 50px
  `--accentfill` disc (`.plusdisc`) with the label on the row's baseline. Home got a house
  icon (the key is still `riders`).
- Header, all 17 pages: the same five; Log is a yellow pill (`nav.links a.navlog`).
  **Map left the header** — it is in the footer, on Home (under the database line), and
  Profile's "View your map".
- "Count" is **Credits** everywhere it is a label (tabs, header, footer, /count's titles).
  The internal page key is still `count` (PER_RIDER, data-nav, TABS). **The URL moved
  the same day**: count.html is credits.html, `/credits` and `/user/<slug>/credits`;
  `userPageHref` is the one place that turns the `count` key into the `credits` segment.
  `/count`, `/user/:name/count` (and the older /rides, /coasters) 301 there, query kept.
  `credits` is a reserved slug in worker.js.
- Rankings and Credits open on YOUR list once signed in: `applyRiderLinks` targets
  `myOwn || forSlug` for them (Profile was already `myOwn`). Signed out they still follow
  the page you are reading. The hero rider badge is how you look at someone else's.
- /rankings hero has a **Mine | Global** switch (`.hero .segsw`, `#mineglobal`), signed in
  only. Global is `/rankings` (the combined view, `!slug`); neither half is lit on someone
  else's list.

## /edit on a phone (2026-09-25)

*"/edit doesn't work at all on mobile, nothing happens when I click a coaster."* It did
work: under 820px the grid is one column, so the editor sat below all ~1,100 list rows,
57,000px down. Now the list and the editor take turns there (`.wrap.open`, `phoneFlip()`):
a MutationObserver on `#editor` opens it whenever something other than the `.empty`
placeholder is written, so every opener is covered without touching each one; the sticky
"Back to the list" button restores the list's scroll position. That position is tracked by
a scroll listener while the list shows, because `coasterEditor()` itself scrolls the window
to 0 before the observer runs. The toolbar is not sticky on a phone (it wraps to ~470px).
Desktop is unchanged.

## /log: one park search box, no dropdown (2026-09-25)

Carter: *"clean this up so parks pop up when you search. Remove the dropdown altogether."*
The park `<select>` and the "Filter parks by name" box are now one `#parkq` search box with
a popup (`#parkpop`, `parkPop()`): focus lists every park (nearest three first after Near
me), typing narrows it (names that start with the text first), tap or Enter picks. The
`<select id="park">` is still in the page, hidden — it is where the chosen park lives and
everything reads `$('park').value`; the box writes to it only through `choosePark()`, and
`showParkName()` puts the chosen name back in the box whenever you are not typing. Emptying
the box un-picks the park. Near me / Locations / + Park sit on one row under it. The old
"one match left = pick it" auto-choose is gone; the popup made it a surprise.

## Head-to-head searches rows, not positions (2026-09-25)

Carter: *"had to go against SLCs and Boomerangs multiple times each, I thought we resolved
this."* The 2026-09-20 fix only renamed the right-hand card to the family; the binary search
still ran over ORDER positions, so an eight-long Boomerang run was eight targets and got hit
repeatedly. `openHH` now snapshots `blocks()` starts into `hh.B` and `lo/hi/cmp` index rows;
one answer settles a family, and a new ride lands before or after a family, never inside
it. Checked with two synthetic families in a 199-ride list: each asked at most once. A family
that is *scattered* (not gathered) is still several rows — the Gather bar fixes that.

## Racing pairs are categories automatically (2026-09-25)

Carter: rank one American Eagle and the other should come with it, *"just shows as American
Eagle like a category."* `addRacers()` in rankings.html builds a category for every set of
coasters at ONE park sharing a name before a bracketed suffix — "American Eagle (Red)" /
"(Blue)" — unless a member is already in a real category. 21 of them today (Gemini, The
Racer, Gwazi, Space Mountain, Stardust Racers, Matterhorn...). Numbered suffixes and ones with
commas are skipped (Butler Amusements' "Orient Express (1)/(2)" are two kiddie coasters).
Built on the page, never stored: key `d<lowest id>`, `racing:true`, note "Racing · Red &
Blue". The prefs PUT accepts `d` keys now and `/api/categories/:slug` returns the raw
`offKeys`/`numKeys` so off/numbers stick for them. They are left out of the Categories
count, and /categories does not list them. Everything else (Add list folding, Rank as one,
the "belongs in a category you rank" fold for a list that has one side already, Gather,
pull one side out) is the existing category machinery, unchanged.

**Revised the same day** (Carter: *"show them separately in the list and when I start to
rank 1 I get the prompt do you want to rank them together"*). The Add list shows each side
as its own row, in its sorted place. Rank on a side goes through `askRacing()`: if another
side is ridden-but-unranked or already ranked, the `#join` dialog asks **Rank together** (place
all unranked sides as one row, or fold beside the ranked one) or **Just this one** (the side
is pulled out of the pair, remembered in prefs, and ranked alone). Racing pairs are left out
of the load-time `joiners()` prompt — the question is asked at Rank instead.

In the ranked list a racing block is drawn as a plain coaster row (`renderRank`, early return
on `b.g.racing`): the ride's name, park, maker and the span it holds ("117–118") — no wash, ×2
or chevron. **Save is now also the way out of edit mode**: always pressable, it saves if
anything changed and then returns to read-only (`doneEditing`); with nothing to save it just
leaves. It used to sit disabled after a save, so there was no way out but a reload.

## Tap a ranked coaster for its stats (2026-09-25)

In read-only mode a plain or racing row on /rankings opens the park page's label/value
stats under it (`statsFor(id)`, `STATOPEN`, `.rstats`): type pill, maker and model links,
opened/closed, height, speed, length, inversions, ride time, and a "Coaster page →" link.
Only open rows render stats. Hidden in edit mode, where a tap on a row is the start of a
drag. Category rows keep their own expander.

## Model pages were a white screen live (2026-09-25)

Carter: every "The <model> page, with its specs →" link on a maker page gave a plain white
screen (0 of 5), while all 186 of them work on the dev server. A white screen with no site
chrome is the assets' empty 404 falling through the Worker: the `_redirects` rewrite
`/manufacturer/:m/:model /manufacturer 200` evidently never matched on Cloudflare (why is
still unknown — nothing here can reach coasterhub.org). Rather than guess at `_redirects`,
the Worker now answers any GET/HEAD that the assets 404 with the page `prettyPage(path)` names
— the same table as the 200 rules (park/coaster, manufacturer(s), location(s), rankings/all,
qc/models, /user/*). If another pretty URL ever goes white, add it there.

**Root cause, found the same hour:** still white after that deploy, so ran the real thing —
wrangler's local dev server (`wrangler dev --local`, wrangler installed from npm in the
scratchpad; local mode needs no Cloudflare access). It applies `_redirects` the way
production does and reproduced the empty 404 exactly. The rule was
`/manufacturer/:m/:model`: the placeholder `:m` is a prefix of `:model`, and Cloudflare's
substitution breaks on that. Renamed to `:maker` and the rule matches. The Worker fallback
stays as a second line.

For next time, running it: the local runtime rejects worker.js as-is ("Incorrect type for
map entry 'DEV_SKIN'" — a named export that is not a handler; production accepts it), so
run a copy with `export const DEV_SKIN` made a plain `const`, from a scratch wrangler.jsonc
whose `assets.directory` is the repo. Requests need `x-forwarded-proto: https`, or the
Worker's HTTPS redirect answers first. And stop it by pid — `pkill -f` on its name kills
the shell that typed it.

## Your ranking on maker and model pages (2026-09-25)

Signed in, /manufacturer/<m> and /manufacturer/<m>/<model> show **In your rankings**: how many
of that maker's (model's) coasters you rank, best / lowest position (Carter took "middle" out) "of N", then each
one best-first with its #position (and its model, on a maker page). `drawRanked()` in
manufacturer.html, fed by `/api/rankings/<you>` fetched beside your rides; it draws whichever
of page and ranking lands second. Nothing ranked, or signed out: no section.

## Home is the hub; search is in every header (2026-09-25)

Carter asked how to structure the site as it sprawled. Agreed (option 1): the four tabs other
than Home are YOU (Log, Rankings, Credits, Profile); **Home is everything else** — the
database's front door and the people. Explore did NOT get a tab (five is the ceiling).

- **Search** (`openSearch`, `buildSearchIndex`, `searchFor` in app.js): a button in every
  header's right corner (`accountCorner`, so /qc gets it too) and `/` on a keyboard. A sheet
  from the top (full screen on a phone). Indexes coasters, parks, manufacturers, models,
  locations and riders from the cached lists — no new endpoint. Ranking: exact, prefix,
  word-start, initials ("B&M", "RMC", "KD"; a maker's initials beat a park's), then contains;
  ties go park > maker > location > model > rider > coaster, operating first, shorter first.
- **Home**: hero, then a search field (opens the same sheet), then five cards — Parks and
  Coasters (the everyone view of /credits, `?view=parks|list`), Manufacturers, Locations, Map —
  then Friends, Top users, Recent changes, and the feedback card last. The "N operating and M
  defunct" line and the Map link are folded into the cards.
- **Done the same day — one template for the database pages.** Shared in app.js:
  `crumbs(el, [[label, href], ..., [current]])`, `you()` (your rides id->{n,first} and ranking
  id->position, fetched once per page), `youStrip(el, coasters)` ("You have ridden 16 of 20
  operating · 17 ranked, best #99 of 150"; for ONE coaster: times, first date, rank) and
  `coasterFacts(c, extra)` (the label/value rows — park page's opened row and a ranking's
  tapped row). Shared CSS in style.css under "The database pages": `.crumbs .tiles .tile
  .youline .sect .missing .facts`. **`.panel` is deliberately NOT shared** — profile and log
  use that name for a padded box. Each page: `#crumb`, `#tiles`, `#you` under the tiles.
  Trails: Locations › Ohio › Cedar Point › Maverick; Manufacturers › B&M › B&M Invert;
  Locations › United States › Ohio. The per-page "you have ridden" bits (park list heading,
  maker hero line, model/location tiles, the maker ranking panel's summary) went into the
  one line.
- **Footer**: Home · Map · Manufacturers · Locations · Site map for everyone; `footerContrib()`
  adds Add new when signed in and Edit · QC for admins (`[data-contrib]` span).
- Data noticed while testing: a "B&M Invert" sits under a manufacturer spelled "Boll" (one
  coaster) — fix in /edit.

## Cleanup pass: rows open in place, compact banners, "credits" wording (2026-09-25)

- **Every coaster list opens in place.** `CoasterHub.openableCoasters(root)`: any `[data-cid]`
  row (an `a.crow` or a table `<tr>`, whose name link carries `data-cname`) toggles a `.cx`
  panel after it — `coasterFacts` plus your first ride, rides and rank, and "Coaster page →".
  Other links in the row (park, maker) still navigate; a modified click still opens the page.
  In a table the panel is pinned (`.cxin`, sticky, JS-set width) to the visible width of the
  sideways-scrolling `.dtable-wrap`, or its values sat off-screen on a phone. Wired on the
  maker page (model lists, ranked list), model installations and location coasters. The
  park page keeps its own `<details>` rows (riders inside), and rankings its own tap.
- **Compact banners** on park, coaster, manufacturer/model and location: `.hero.compact`
  (smaller badge, h1 clamp(1.75rem…2.6rem)), inline `--hero-t:30px;--hero-b:20px`.
- **Site map is out of the footer** (the page stays; search replaced its job).
- **"count" → "credits" wording was tried and reverted the same hour** (Carter: "revert back
  for now"). The visible text still says "count" in places (Home line, /log headline "Add to
  your count.", "View your count" on Profile); only the nav label and URL are Credits.

## /coasters and /parks; /credits is only ever a rider's (2026-09-25)

Carter agreed the breakdown: the site's data gets its own pages and Credits stops doubling
as "Database".
- **coasters.html** (`/coasters`): every coaster, `.dtable`, filters (search, status, type,
  company, location, ridden/not when signed in) and sorts (A–Z, newest, oldest, tallest,
  fastest — the number column follows the sort). Draws the first 300 rows. Rows open in place
  (`openableCoasters`). A link can preset filters: `?status=open&manu=Intamin&sort=h`.
- **parks.html** (`/parks`): every park — location, operating, defunct, and "You: 16 of 20".
  Filters: search, location, visited/not; sorts A–Z, most coasters, nearest (asks for
  location only when chosen).
- **/credits with no rider** now forwards: signed in, to your own credits; otherwise to
  /coasters, or /parks for `?view=parks`. Its everyone code is still in the file but never
  runs. The rider badge on /credits no longer offers "Global" (`GLOBAL_PAGES` is rankings only).
- `_redirects`: the old `/coasters → /credits?view=list` 301 is gone (coasters.html serves it);
  `/user/:name/coasters` still 301s to that rider's list.
- Home's Coasters/Parks cards, the park/coaster "not found" links and crumbs, and the footer
  (Home · Coasters · Parks · Manufacturers · Locations · Map, plus Add new / Edit · QC by role)
  all point at the new pages.

## Ranking cards: tap opens, then the words are links (2026-09-25)

Carter, on a phone: links in the ranking cards worked in some places and not others. Rule
now, on /rankings (yours and Global) and /rankings/all: **a closed card opens on any tap**,
its name/park/location/model included; **an open card's** name, park, location and model
are links (underlined while open), and a tap elsewhere closes it. Yours: `headLinks()` builds
the head, the `[data-stat]` click handler does the rest (and in edit mode the name never
navigates). Shared: `srowToggles()`. **The same rule everywhere a card opens in place**
(same day, "do the same everywhere"): park page rows (`details.citem`: name and model are
links), `openableCoasters` rows (maker lists, model/location/`/coasters` tables — for an
`a.crow` row only its `.cn` name navigates once open), the /credits full list (phone cards
and desktop detail rows; a row with nothing to open just lets its links work) and /credits'
day and park cards (the park name in a park card's summary is a link once open). A tap on
an opened body that is not on a link closes it. Stats inside use `coasterFacts(c, extra, link)` — info
left, numbers right on wide screens, "Coaster page →" under the left column.

## Same ride, relocated (2026-09-26)

Carter: *"When rides are relocated from park to park they should still count as one credit
only. We need a tool to assign rides as 'the same'."* Built on the 2026-09-24 sketch.

**The data.** `migrations/023-same-ride.sql`: `same_ride(coaster PRIMARY KEY, ride)`. One row
per coaster in a set, the set's **home** included (`coaster = ride`). The home is the id the
ride counts as — usually where it is now. Both `coasters` rows stay: each park page, map pin
and day in a rider's log keeps showing it where it was ridden. It is NOT a merge and NOT a
clone group (a clone family is different rides of one design, each its own credit; a coaster
can be in both).

**How it reaches the pages.** `/api/coasters` puts `same: <home id>` on every member and on
nothing else, so `coasters.json` carries it after the next sync. **A coaster's credit key is
`CoasterHub.rideKey(c)` = `c.same || c.id`.** Anything that counts credits or asks "is this
the same ride" goes through it:

- Worker: `getSummary` and `userTotal` count `DISTINCT COALESCE(same_ride.ride, coaster_id)`
  (with a retry on the plain count before the migration). So home rows, /log's and /import's
  "now on N", and anything else reading those agree.
- `computeStats`: credits, steel/wood, makers, records, timeline and first-ridden are by key;
  **parks, regions, states/countries and the map read every row ridden** (riding it in Ohio
  and then Texas is two places visited, one credit). `byCoaster` is one entry per credit,
  keyed by the row that stands for it (the home if this rider rode it there, else the first
  they rode), with combined rides/first/last and `also: [other row ids]`.
- `/credits`: the Coasters list shows one row with "also ridden at <park>" under the park;
  the day cards' "new credit" mark is by key, so riding it at its new park is a re-ride.
- `/rankings`: a ride is ranked once. The pool offers one row per key (the ranked one, else
  the home if ridden, else the one ridden); "Search all coasters" hides the other row of a
  ride you already have. A list saved with both rows shows only the higher one
  (`oneEach`), and saving drops the lower. The shared list and `/rankings/all` tally by
  key and show the home.
- Coaster page: "Same ride as X at Y — it moved parks, so riding it at either is one credit."

**The tool.** `/edit` → a coaster → **Same ride, relocated**. Offers the same name at other
parks with nothing typed, or searches name/park/#id. **Same ride** links (a new pair's home
defaults to the one still operating, else the later opening); linking to a row already in a
set joins the whole set. **Make home** / **Unlink** per row. API: `POST /api/same-ride
{ids, home?}`, `DELETE /api/same-ride/:id`, admin; both 503 naming the file before the
migration, and neither shows on /changes (`FEED_HIDDEN`).

**Merge and delete keep it tidy** (`tidySameRide`): the table is in `KEYED_BY_COASTER`, a
merge repoints a home, a set whose home vanished takes its lowest id, and a set of one goes.

**Park page and search (same day, second pass).** An opened row on a park page carries the
same "Same ride as …" line. In search, the other row of a relocated ride is labelled
"moved to <home's park>".

**One page per ride (third pass, same day).** Carter: *"pandemonium at sfdk page disappears
and link redirects to joker ... '2 riders have ridden it at x park' ... you can appear on both
lists but still only counts once."* So `coaster.html` resolves an old row to its home
(`CoasterHub.rideHome`) and the canonical-URL `replaceState` rewrites the address, the same way
a renamed coaster's old link heals. The page then carries "Formerly **Pandemonium** at Six
Flags Discovery Kingdom, 2008–2012. One ride, one credit wherever it was ridden.", fills any
stat the home row lacks from an older row (same machine), splits riders into one list per
park ("2 riders have ridden it at Six Flags Discovery Kingdom (as Pandemonium)"), and the
"you" line sums both parks (`youStrip`'s third argument). On the old park's page the row stays
(it is part of that park's history) but links to the ride's page and opens to "Moved to Six
Flags Mexico — now Joker." Search sends the old row's entry to the home page too, labelled
"now Joker at Six Flags Mexico"; the dedupe-by-href keeps one entry when both rows match.
The old row is still a real `coasters` row — logs, the map and park counts use it.

**The "Formerly Pandemonium at …" line became a Relocations section** (Carter, same day:
"below you have not ridden it yet show a section that says 'Relocations:' ... 'Joker - Six
Flags Mexico (2013-)' then 'Pandemonium - Six Flags Discovery Kingdom (2008-2012)'"). One
row per park, the home first then newest to oldest, name – park link – years. It sits between
the "you" line and the per-park rider lists. Park pages keep their one-line note.

**Then "History", as text (same day).** The Relocations cards became a **History** section of
plain lines — "**Joker** – Six Flags Mexico (2013–)" — still between the "you" line and the
riders. **"More at <park>" is gone** from the coaster page (Carter: "for now remove"); the park
is one link away in the hero and the crumbs. The riders are one section on every coaster page, with an
"At <park> (as <old name>)" line above each park's list on a relocated ride. The riders
went through plain lines and settled on **chips**, the same ones a park page's opened coaster
shows — "Carter  20 rides · 2018", the full first date as the tooltip — under a plain
**"Riders"** heading (not "N riders"). Then (same day) **your chip comes first**, highlighted, and replaces
the "You have ridden it N times" bar — it carries your rides, first year and "#N in your
ranking"; if you have not ridden it, a dashed "You  none" chip (it said "not yet" until Carter
asked for "none" with a little more space). The rest are **ordered by
first ride** (undated after), and past `CAP` (12) they fold into a **"+N more"** chip that
opens in place. `youStrip` is no longer called on the coaster page.

**Wording (Carter, 2026-09-26): no "one ride, one credit" anywhere.** The feed reads
"Pandemonium at Six Flags Discovery Kingdom merged with Joker at Six Flags Mexico — ride
relocated" (unlinking: "… unmerged from Joker at Six Flags Mexico"); a park page row
USED to read "Merged with Joker at Six Flags Mexico — ride relocated." from either side; Carter
did not like "merged" there, so now only the OLD park's row says anything: "Relocated to Six
Flags Mexico in 2013 — now Joker." The new park's row says nothing. "Merged … ride relocated"
stays on /changes, which is a record of database changes.

**On /changes (2026-09-26).** `same_ride_set` is no longer in `FEED_HIDDEN` — linking two rows
changes riders' counts, which is what the feed is for. It reads "Pandemonium at Six Flags
Discovery Kingdom moved to Six Flags Mexico as Joker — one ride, one credit"; the event's
`detail.at` carries each row's id, park and (since this change) name, and older events fall
back to the coaster list by id. `same_ride_removed` shows too ("… is its own credit again").

**Search matches name + park, and forgives typos (2026-09-26).** Every index row has `w`, its
words plus what places it (a coaster's park, a model's maker, a park's region) and that
place's initials, so "joker six flags", "joker mexico" and "medusa sfdk" all land. When the
exact passes find fewer than 8 rows, a typo pass runs: each typed word of 4+ letters may be
one edit off a word of the row (two for 7+ letters), a swapped pair counting as one — "kignda
ka", "six flgas mexico", "steel vengance", "millenium force". Words under 4 letters must be
exact. ~3ms a keystroke over the whole index.

**Past names, and why not every alias is one.** Search indexes every `coaster_aliases` name,
so "Vortex" finds Patriot, labelled "formerly Vortex" (Carter: *"the new one comes up with a
'formerly called x' label"*). The ride page already said "Formerly …" — but the alias table is
half import spellings ("Space Mountain (2005-)", "Racer 75 [left]", "The Voyage", "Top Thrill"
under Top Thrill 2), so both now go through `isPastName()` in app.js: a name is dropped if it
is the current one once brackets, asterisks, a leading "The" and punctuation are gone, if it
contains or is contained by it, or if it is two letters off. That takes the visible set from
124 aliases to 39 coasters. Every alias still FINDS its coaster in search; only real past
names get the label. About ten import labels still pass because nothing in the name gives
them away — "Pinfari Galaxy", "SBF Spinner", "Weird Ass Pinfarri BS", "Kiddie Coaster" on
Sea Serpent. The alias `note` column does not separate them either (`rename` holds both
kinds). If they matter, the fix is a per-alias "not a past name" flag curated in /edit.

**Not done:** `/credits`' everyone view ("Database") and the maker/location pages' "N of M
ridden" still count rows, not rides; `youStrip` on a coaster page reports rides at that row
only; the `ranked` count in `/api/summary` is rows in `rankings` (only off if a list still
holds both rows and has not been re-saved).

## Home: search above Friends, and Friend activity (2026-09-26)

Carter: *"search bar back above friends on homepage"* and *"below friends do 'friend activity'
which is basically just /changes but the latest five things your friends have done."* The
search button is the first thing under the hero again, and the Coasters/Parks/Manufacturers/Locations/Map
cards sit right under it (Carter, same day: "move the ... buttons below search at the top") —
the whole `.hub` is above Friends now. **Friend activity** is a second mount of the shared feed with
the new `who` option (`CoasterHubFeed.mount({ feed, limit: 5, who: [slugs], empty })`), which
keeps only events whose `actor` is one of those riders — so rides, credits, rankings,
imports, day edits; database curation has no actor and never shows. It reads the full
300-row activity list, since a few riders' last five can be well down it. **Two limits, both
applied** (Carter: "last five things or last three days so they both govern"): at most five,
and nothing before local midnight two days ago — the feed's new `days: 3` option — so on a
Saturday it reaches back through Thursday. **Your own activity is in it too** (Carter: "also
show my own changes in there"), but the section only appears once you follow somebody — with nobody
followed it would be a "Friend activity" of just you; hidden signed out. Following nobody, Friends
shows you and the hint "You're not following anyone yet. Search for friends above or find users in
the list below." The link reads "All activity →" and goes to /changes.

## Filter labels are the noun (2026-09-26)

Carter: *"filter should say every manufacturer"*, then *"make them all status / type /
manufacturer / location / ridden / a-z"*. A filter's unset option is now just what it
filters — **Status, Type, Manufacturer, Location, Ridden** on /coasters; **Location,
Visited** on /parks; **Rider, Year, Park, Location** and **Status, Type, Manufacturer, Model,
Park, Location** on a rider's /credits. Where the noun is also an option ("Ridden",
"Visited"), the option reads "Ridden only" / "Visited only" so a picked filter never looks
unset. /coasters' column is "Model" (was "Company / model"). Follow this for new filters.

## Copy a day to a friend (2026-09-26)

Carter: *"Sean was with me at sfmm on sep 12 what's the easiest way to give him my rides"*.
On /log, picking a date you have already logged says "You logged 15 rides on 13 coasters
this day. Change that day · **Copy to a friend**". The link opens a rider picker inline;
**Copy** is one `POST /api/rides` as that rider with your laps, on the same date — so it is
their activity row and their sync, exactly as if they had logged it. Before posting it reads
their log and asks if they already have rides on that date (a second copy doubles every lap).
**Their undated rows are left alone** — Carter's call ("keep undated rides"), which differs
from the 2026-08-05 trip copies that replaced placeholders; their credits do not change for
coasters they already had, their ride total goes up by every lap copied.

**A copied day sits one minute after the original in the feed** (Carter, 2026-09-26: "mine
was 10:46pm so maybe make his 10:47pm - one minute later as standard practice"). /log sends
`copyOf: <your slug>`; `addRides` finds your `rides` activity row for that date and stamps
the copy's row at its time + 60s (and records `copiedFrom`). No such row: stamped now, as
usual. Sean's Sep 12 row was moved by hand to 2026-09-13T05:47:20.262Z to match.

**Admin only**, because writing to another rider's count is admin-only on the server
(`mayWriteRider`); the link is hidden for everyone else. Opening it to all riders would need
the friend to accept the day first — not built.

**A doubling bug this turned up in /log (fixed the same day).** `boot()` calls `loadOwned()`
twice — once at once, once when the rider list lands — and both filled the same `DAYS` map,
so every logged day counted each ride twice ("You logged 30 rides" on a 15-ride day). Worse,
"Change that day" loads the basket from `DAYS`, so saving an edited day would have written
the doubled laps back. Each call now builds fresh maps and only the latest one
(`OWNED_GEN`) is swapped in. Found because the new note put the number on screen; the
database was never wrong.

/changes: "Recorded as it happens." is gone (Carter); the note only shows when there are
backfilled entries to explain, which live has none of.

## The feed follows a corrected day (2026-09-26)

The Sep 12 copy to Sean went in doubled (the /log bug above), was fixed with a DELETE in the
D1 console, and the feed went on saying "Sean logged 30 rides" over a 15-ride day. Carter:
*"should say 15 because it was corrected"*. `getActivity` now runs `trimLoggedDays`: every
`rides` event carrying a date is checked against that rider's day as it stands — rides,
coasters and new credits are capped at what the day holds now, and a day that no longer
exists drops its line. **Capped, not replaced**: a day logged in two sittings is two lines,
each its own part, and neither should grow to the whole day. So a correction by SQL, by
"Change that day" or by deleting rides all show without touching `activity`.

## Profile: numbers beside the buttons, and Recent visits (2026-09-26)

Carter: *"on desktop lets make 562/2394/231 to the left of all the buttons to save space?
then below top ten do latest five 'recent visits' similar form to activity"*.

- **Desktop hero** (641px and up, profile.html only): `.herocount` is a row — the three
  numbers, then the button column — instead of numbers stacked over buttons. Phones keep
  the stack (style.css's 640px rule).
- **Recent visits** (`#sec_visits`) — first moved under the top ten, then to the TOP of the
  page, above it (Carter: "show recent visits at the top actually"): the newest five dated days as
  feed rows (`.feed`/`.ev`, the calendar icon) — "**Park** — 15 rides on 13 coasters" with
  the date where the feed puts its time; two parks in a day are joined with "&". Read off
  `computeStats`' `day_detail`, coasters per day off `byCoaster[].dates`, so no request of
  its own. The heading links to the rider's credits. Hidden for a rider with no dated
  days. Each row is a `<details>` (Carter: "make it openable") that opens to the day's
  coasters A–Z with laps (and the park, on a two-park day); dates read "Sep 12, 2026". The
  card rule: a tap on a closed row opens it, park link included; open, the links work. On a phone it takes `order:1` with the top ten, and source order puts it first.
- **Less dead space** (Carter: "cut down on all this dead space a lot"): on the profile
  `#content section.block` is 30px top and bottom (24px on a phone) instead of style.css's
  64px, h2s are tighter, and the sections carry no inline padding any more — an inline
  style would beat the rule (CLAUDE.md), which is also why the old "clear the tiles' inline
  padding when the top ten shows" line in `renderTop` is gone.

## A rider's /rankings died on load for an evening (2026-09-26)

The relocated-ride change (commit 12c7154) added a `pool()` to rankings.html for "the coasters
you could rank, one row per ride". The page already had a `pool()` further down — the Add
panel's filtered list, which calls `scoped()`. Two top-level function declarations of one
name parse fine and the LATER one wins, so `scoped()` → `pool()` → `scoped()` … until the
stack ran out, `renderAdd()` threw inside the load promise, and every rider's own ranking
page showed "Couldn't load your coasters." Carter noticed it as "rankings don't show like
half the time". Mine is `rankable()` now. **`tools/check-inline-js.mjs` fails a page that
declares the same column-0 function twice**, which is how this would have been caught before
the push; it could not before, because it only parsed.

## Direction, from an interview with Carter (2026-09-27)

Read this before designing anything new. Carter's answers, in his words where he gave them:

- **Audience: the wider coaster community**, not just the friend group. First impressions,
  sign-up and "where do I start" matter.
- **Priorities: logging and ranking — made easy for NEW users** (their own rides, their own
  first ranking). Logging for a group or comparing with friends were not picked.
- **Biggest UI problem: hard to find things.** Specifically "my stuff is split up" (profile
  vs credits vs map vs rankings) and "categories & ranking tools" (hidden behind Edit).
- **Look: more app-like.** Of the app-like things, **add to home screen** matters most
  (installable, own icon, no browser bars). Offline logging, sheets and speed were not picked.
- **Nav: Home · Explore · Log · Rankings · Me.** Explore = search + coasters/parks/
  manufacturers/locations/map. Me = profile, credits, map, settings in one place — "tabs or
  profile page, open to either".
- **First visit: sign up and add their credits.** Home leads with that for a signed-out visitor.
- **Onboarding credits: pick parks you have been to, then tick coasters** per park.
- **First ranking: head-to-head, but not everything at once** — "if they add like 200
  coasters not everything to start, that would be a lot". So a guided head-to-head over a
  starter set (their biggest/most-ridden/most-ranked-by-others, say 10-20), the rest offered
  later in batches.

Suggested order (proposed 2026-09-27): (1) add to home screen, (2) the new five-tab nav
with Me and Explore, (3) signed-out home + park-then-coasters onboarding, (4) guided
head-to-head first ranking. **Not agreed — and Carter's follow-up the same day sets the
tone:** *"Ask before you do major changes such as bottom bar on mobile. It's pretty good as
is so just looking for improvements."* Treat the list above as ideas to propose one at a
time, not a plan to execute; the current nav and layout stay unless he says otherwise.

## No page zoom on phones, except /map (2026-09-27)

Carter: *"every time I click search on mobile it zooms in"*, then *"disable zoom altogether on
mobile ... except for map purposes"*. Four parts, because iOS Safari ignores
`user-scalable=no` by itself:

- **Fields are 16px on iOS** (style.css, `@supports (-webkit-touch-callout:none)`): Safari
  zooms into any focused field under 16px, and nearly every field here was 13-15px. Desktop
  sizes are untouched. edit.html, which does not load style.css, repeats it.
- **Viewport** `maximum-scale=1.0, user-scalable=no` on every page but map.html.
- **`html.nozoom{touch-action:pan-x pan-y}`** (style.css; app.js adds the class everywhere but
  /map) — no pinch or double-tap zoom, scrolling unchanged.
- **`gesturestart` preventDefault** (app.js) — Safari's own pinch — skipped inside a
  `.leaflet-container`, so the profile's map still pinch-zooms (Leaflet zooms the map with
  touch events and sets its own touch-action). The rankings drag grip sets its own
  `touch-action:none`, so reordering is unaffected.

**A new page needs the same viewport meta** (copy it from index.html). A new zoomable thing
(an image viewer, say) needs to be skipped in the gesturestart handler the way Leaflet is.
None of this can be tested here — Chromium does not match the iOS `@supports` or fire
`gesturestart` — so check new work on a real iPhone.

## Four small improvements from the interview (2026-09-27)

Carter picked these over the bigger plan ("1 2 maybe 3 maybe 4 ... both sound alright"):

1. **Add to home screen** — `site.webmanifest` (standalone, dark, `icon-192/512.png` from
   tools/render-icons.mjs) plus the iOS web-app meta tags, linked from every page's head.
   No service worker: iOS does not need one to install, and offline logging was not asked
   for. A new page needs the same head tags (copy from index.html).
2. **An empty count says where to start.** Your own empty /credits and profile show a "Start
   your count" card (`.startcard`) → `/log?mode=list` or /import, instead of "No parks match
   those filters" and zero tiles; the profile hides its tiles and map at zero. /log opens on
   Add credits with a "New here?" hint when the rider has nothing yet (once, on first load,
   never over a mode picked or linked).
3. **"Start ranking"** on an owner's empty ranking: one button that turns on Edit and opens
   Add coasters, with a line saying start with ten or so favorites and let Rank place each
   by comparison. The starter-set idea (don't face 200 at once) is carried by that advice,
   not by code — the list is not cut down.
4. **"See all credits →"** under the profile's Recent visits.

**/install — the link to send people** (Carter: "is it easier to make others able to do
that? Maybe a link I can provide"). No link can install a web app by itself — iOS only does
it from the Share menu — so install.html shows the steps for the phone that opened it
(iPhone/iPad or Android, switchable), Chrome's real one-tap **Install** button when the
browser fires `beforeinstallprompt`, "You're all set" when it is already opened from the
home screen, and a Share-link button for coasterhub.org/install. Listed on /sitemap; not in
the nav (ask before adding it there).

## New-user setup: the prototype and Carter's changes to it (2026-09-27, built as /welcome)

Prototype (a private artifact, trial only, nothing saved):
https://claude.ai/artifact/YSYJChPKzms2KHswRnwvP2 — account → pick parks → tick coasters
park by park → your count → pick up to 10 favorites (tallest pre-ticked) → head-to-head
binary insertion → a profile-like summary. Round 2 with changes 1-3 below:
https://claude.ai/artifact/7gQ6SNyWiuP4uBnfDKiCH3 (Carter: fold each round of changes into a
NEW artifact rather than updating the old one). **Not built into the site; wait for Carter's go**
(it changes how sign-up works — see "ask before major changes" in CLAUDE.md). Carter keeps
using the prototype as it is and sends changes FOR THE REAL SITE; collect them here:

1. Example name is **Werner Stengel**, not a made-up person. Done on /account already
   (placeholder only).
2. **The name never fills in the username.** (The prototype did; the live form never has.)
3. **The park search gets the Locations checkbox filter** — the same state/country picker
   /log has (`REGSEL`, readRegions/wireRegions in log.html); reuse it rather than rebuild.
   The live path for a new user today (/log in Add credits mode) already has it.
4. **No "pick which to rank" step.** After the count, ranking starts straight away on the
   rider's **10 tallest** credits (all of them if fewer). Binary insertion over 10 takes
   19-25 choices, typically 22 (8 would be ~16, 15 ~41); the count screen says "about 22".
5. **A live credit counter in the corner** while ticking coasters, bumping as it changes.

Round 3 with 1-5: https://claude.ai/artifact/25ikHbLwC8SqmaSFQpe6fy

### Built: /welcome (2026-09-27)

Carter: *"Good enough for now. Make it say defunct/relocated instead of closed and 'check
all' instead of 'tick all'. Push it"*. `welcome.html` is round 3 of the prototype on live
data. What decides what:

- **Signed out:** the first step is the real signup (`POST /api/auth/signup`, same as
  /account), with a Sign in link to `/account?next=/welcome`. **/account's own signup
  now lands on /welcome** instead of /log.
- **Signed in, no credits:** straight to parks. Checks save as undated credits
  (`POST /api/rides`, `d:null`, no `bulk` so the feed says "added N credits") when they
  press *See my count* — before ranking, so skipping or closing the tab still leaves a
  count. The ranking saves as `PUT /api/rankings/:slug`, the new top ten AHEAD of any
  order already there (the PUT replaces the whole list).
- **Signed in with credits (Carter, everybody existing):** PREVIEW, nothing saved, a
  banner says so. `?preview=1` forces it.
- Coaster rows: operating on top with *Check all*; below, **Defunct/relocated** — a
  non-home row of a `same_ride` set is tagged *Relocated*, anything else closed
  *Defunct*. The corner counter and every count use `rideKey`, so a relocated pair is
  one credit.
- Popular parks = distinct riders with a ride there (`/api/rides-all`).
- The done screen links to the rider's profile, credits, rankings, /log and /install.
- The empty-count startcards on /credits and the profile now say *Start your count* and
  go to /welcome (the /import link is still beside it).
- `welcome`, `install`, `map`, `locations`, `manufacturers` joined `RESERVED_SLUGS`:
  profiles live at `/<slug>`, so a rider with one of those names would shadow the page.
- Round 4 from Carter's cartertest run (2026-09-27): a **Near me** button beside
  Locations (asks for the location only when pressed; the 20 nearest parks from
  `parks.json` lat/lon, with miles); the done screen drops "N choices to rank N
  coasters" and links to three things only — profile, *Add to your rankings*, *Add to
  Home Screen*. The test account was removed with a pasted DELETE per table.
- Phone: the site's tab bar covers the bottom 74px and its + disc stands 20px above
  it, so `.sticky` rides at `bottom:74px+safe-area` with 30px of padding.
- Local testing: the dev server is always signed in (DEV_AS), so the signup step only
  shows if you route `/api/auth/me` to `{account:null}`; after signing up, `/__be?slug=`
  the new rider or the rankings PUT 401s (claimed rider, different session) — live, the
  signup cookie makes that a non-issue.

## Nav: Home · Explore · Log · Rankings · Me, mockup first (2026-10-02)

Carter picked the interview's order after all: *"i like explore second a lot it feels like
social media"*, Rankings 4th, **Credits absorbed into Me** (5th). Home stays its own
"one spot to see everything important" (following activity, top riders, top global
coasters, site updates); Explore is search + browse, a separate job (*"home and exploring
are opposites"*). Mockup (5 linked phone screens):
https://claude.ai/artifact/E3eRSePjRHHHxvrGUju3Py

**Built the same day** (Carter: *"push it but keep using these cards"* — the live riderRow
cards, not the mockup's — and keep the feed's own formatting for activity and site updates):
- `TABS` in app.js and all 21 headers: Home · Explore · [+] Log · Rankings · Me. `navKey(page)`
  decides the lit tab: database pages (coasters, coaster, parks, park, manufacturer,
  location, users, the everyone /map) → Explore; count, account, /user/<slug>/map → Me;
  categories → Rankings. **Me lights only on your own** profile/count/map: initNav starts
  those unlit and `lightNav("profile")` once /api/auth/me matches the URL's rider;
  somebody else's lights no tab (Carter, same day).
- **`/explore`** (explore.html): the search button and the cards Home used to carry (now
  six: + Users), then Suggested for you with "All users →" (/users) beside it — the full
  user list that sat below was taken out the same day. `explore` is in RESERVED_SLUGS.
  **Suggested for you** (signed in): five claimed riders you don't follow — the ones your
  friends follow first ("Followed by Sean and 1 more"), then most ranked, then credits —
  each with a Follow/Following button that POSTs/DELETEs `/api/follow/<slug>` in place.
- **Me = profile + Credits**: `meTabs()` in app.js puts Overview · Credits · Map (`.metabs`,
  style.css) under the hero of a named rider's profile and count. Not on /map (full screen).
  The profile's "View … map/count" buttons went the same day; its hero keeps Log a day
  (yours) / Follow (theirs) and the rankings button.
- **Home**: hero → Friend activity → Friends → **Global top 10** (moved above Top users
  the same day) → Top users → Recent changes. The Global top 10 is `rankSection` over
  every coaster, Global | Mine, with new opts `title(view)` and `moreHref` = "Full
  rankings →". Home passes `lists: false` too, so its rows show avg (and "you #N") without
  the list count — two lines, never three. Site updates appeared there for a few hours (`site:true`); Carter:
  *"Don't show the site updates in recent changes only on /changes like before"*.
- **Friend activity** is always shown signed in, your own actions included, last five
  however old — the 2026-09-26 three-day cutoff emptied it (nobody had done anything in
  three days) and an empty one hid itself, so it looked gone. Note: /edit's database
  changes are recorded with no actor, so they never count as "yours" here.

## Rankings redesign: mockup, not built (2026-10-02)

Next after the nav. Mockup on real data (desktop Mine / Rank more / Global, phone Mine-Global /
Rank more): https://claude.ai/artifact/XszRsxDA6MD5uxeF9BMFTJ. Proposals in it: "N of M
credits ranked" progress in the hero; Rank 5 more + Add coasters as hero buttons; the tools
(find, Models, Categories, Reorder) always visible instead of behind Edit; top 3 as podium
cards; a Global #/avg chip on each of your rows; desktop sidebar "Up next" (the five tallest
unranked, what Rank more takes); Global gets All / Ones I've ranked / Ones I haven't
filters, a "you #N" chip, and "Everyone's lists" as a sidebar instead of cards. **Wait for
Carter's go before building.** Carter's revisions to the mockup: no podium, no "Up next", no
big yellow top 5 (plain rows), "Edit" not "Reorder", global rank as plain text.
**Built already** (same day, from his phone screenshot "I haven't been able to see global"):
each of your rows on /rankings shows "Global #N" (accent blue, like the position) over
"avg #X" (list count dropped later the same day); the Global tab's rows lost their "N lists" too (`globCell` in
rankings.html; "Only your list" when nobody else ranked it), hidden in edit mode;
`loadGlobal` now always redraws the list when it lands. On a phone the row's second line is park · model
(the region is `.lc` in headLinks, hidden ≤560px) so the model shows beside the Global column.
Then "push" (Carter, same day): your own list's hero has "N of M credits ranked" with a bar
(`#rprog`, from MINE and unranked() in moreButton) and **Rank 5 more** + **Edit** (`#racts`),
which press the bar's #rankmore/#edit; those two are hidden in the bar while read-only and the
hero pair hides in edit mode (`body:has(#mine:not(.readonly))`). Phone rows got bigger type.
Not built from the mockup: Add coasters in the hero (Carter said no), find-in-list search,
Global's All/ranked/unranked filters and the "Everyone's lists" sidebar.

## Possible future updates

Ideas Carter parked rather than dropped — pick from here when he asks "what next".

- **"X of Y" ridden counts on model headers** (2026-09-25). The maker page's model rows
  showed "**9** of 10" (how many of that model you have ridden). Taken out; the model row now
  shows only its size. `g` (ridden count per model) is still computed in `one()` in
  manufacturer.html if it comes back.
- **Every other "ridden X of Y"** went the same day ("yeah remove all that"): the "you" line
  (`youStrip`) lost "You have ridden 41 of 51 operating" and keeps only "You have ranked 35 ·
  best #4 of 229" (hidden when you rank none); /parks lost its "You" column; location pages
  lost "You, operating". `got` is still counted in /parks' draw() and location.html's
  counts(). The ✓ ticks, "you have ridden 562" on /coasters and "you have been to 113" on
  /parks stay — they are not X-of-Y.

## Open tasks

### 1. ~~Full editing of past days in `/log`~~ — **built 2026-09-21**

Pick a date on /log that already has rides and a line under the field offers to load it.
Loading puts that day's laps in the basket exactly as logged; from there the stepper, the
remove crosses and the park list work as they always have, the date field becomes "move it
to", and Save sends the whole day as it should be afterwards to **`PUT /api/day`**
`{user, d, to?, entries:[{c,n}]}`. An empty basket saves as "Remove this day" behind a
`confirm()`. Clear, the mode switch and a rider change all abandon an edit.

Server side, `editDay()` reconciles rows rather than replacing them, because a ride is one
row per lap: fewer wanted than held deletes the NEWEST extras, more inserts the difference,
a coaster left out loses its rows, and moving the day is an `UPDATE` of `d` on the rows that
remain — so ride ids never churn for anything holding one, which is what the note below asked
for. Moving onto a date that already has rides merges the two days. The feed gets a
`day_edited` row (`Carter changed Sep 12, 2026 at Six Flags Magic Mountain — removed 1 ride`),
counted as a rider event.

Things learned building it, so they are not re-learned:

- The response spreads `userTotal` last, and that carries `rides` (the rider's total). The
  day's count is `onDay`; naming it `rides` lost it to the spread, silently.
- The page's message builder used `r.total`, copied from add-a-day. `userTotal` has no
  `total`; it is `rides`. The TypeError fired AFTER the write, inside `.then`, so the save
  succeeded and the page showed an error — and because it fired before the page refreshed its
  idea of the day, the next attempt worked from stale laps and doubled them. A message that
  throws after a write is worse than no message.
- `tools/test-rides-api.mjs` covers the endpoint (17 checks); the UI was driven end to end
  in the harness: offer, load, laps down, coaster off, move, remove, mode switch, feed.

The original note, kept for the record:


`/log` currently supports **add a day** + **undo an individual ride** (`DELETE /api/ride`).
Carter asked for full editing as a follow-up: pick any past date, load that day, adjust or
remove lap counts, change the date, re-save. Notes for whoever picks it up:

- Needs a `GET` that returns one day for one rider (or filter client-side from `/api/rides/:slug`).
- Changing a **date** should `UPDATE` rows rather than delete+insert, or ride row ids churn.
- `credits`-mode riders have no per-ride rows, so "editing a day" can only adjust `n` and
  `first` — decide whether to expose that at all, or keep full editing to dated riders.

### 2. ~~Milestones~~ — **removed 2026-07-29, Carter's call**

Milestone credits needed an explicit credit number (`num`), which only Max had. He said drop
them, which is what made the storage migration a clean one-to-one. Gone: the Milestones panel
on Stats and the `Credit #` column on the rides table. Both were already guarded and
self-hid without the data, so removal was two deletions.

If they ever come back they should be **derived** from first-ridden dates sorted by
`[date, coaster id]` (stable secondary key, or "your 500th" flips between loads), and the
open question is unchanged: for a partially-dated rider, does the Nth milestone count only
dated credits, or do undated ones get appended? 441 of 1,767 rows are undated, so this is
not a corner case. Label derived ones differently ("your 500th dated credit").

### The headline number is the DATABASE, not what has been ridden (2026-09-15)

The home headline and `/rides` → Full list disagreed by one (1,114 vs 1,115): the headline was
the union of coasters someone had ridden, the full list was every row in the `coasters` table.
`/add` lets a coaster exist before anyone logs it ("Stats can come later"), so the gap is
however many are waiting for their first ride.

**Carter's call: both show the database count.** The headline is `coasters.length`, the full
list is unfiltered, and adding a coaster on `/add` moves the headline before anybody has ridden
it. That is the intended behaviour, not a bug to re-fix — a previous pass made both the ridden
union instead and it was reverted the same day.

The ridden union is no longer displayed anywhere. It is one line to bring back
(`Object.keys(st.byCoaster)` unioned across riders, which is what `index.html` used to do) if a
"N ridden" figure is ever wanted alongside it. A `GET /api/ridden` endpoint existed briefly for
the same purpose and was removed with it, rather than left as an endpoint nothing reads.

Independently of all that: `forEveryone()` in `rides.html` was fetching `/coasters.json`
directly instead of going through `fetchCoasters()`, so that one view read the static snapshot
and was stale between syncs while every other page tried the API first. That fix stayed.

### Ranking a coaster credits it (2026-09-14)

`putRankings()` gives the rider an undated ride row for every coaster they have ranked but
have no rides row for (`creditRanked()`). Nobody ranks a ride they have not been on, and
before this the two lists could disagree — a new account could rank twenty coasters and still
show a count of zero, which is exactly what the first open sign-up looked like.

**It only ever adds.** Un-ranking does not delete the credit, and clearing a whole ranking
removes nothing. Dropping a coaster off your favorites says something about the ranking, not
about whether you rode it, and no reorder should be able to destroy ride history. Removing a
credit stays an explicit act on `/log`.

Rows are undated because a ranking carries no date — the same shape as ticking a coaster off a
list. It is idempotent (`INSERT ... WHERE NOT EXISTS`), so re-saving credits nothing twice, and
chunked by `SQL_VARS` like every other id list here. The count rides along inside the existing
`ranking` activity entry (`detail.credited`) rather than as a second feed row: one action by the
rider should read as one line.

**A claimed rider's ranking has NO admin override** (2026-09-15) — the only write on the site
that does not. Carter's call, on finding he could reorder someone else's favorites. Everywhere
else an override earns its keep because the data can be wrong and need repairing: a mistyped
ride, a merged coaster, a park in the wrong place. A ranking cannot be wrong. It is one
person's opinion of what they enjoyed, and no support request ends in someone else reordering
it. Neither `ADMIN_PASSWORD` nor an `is_admin` account opens it; D1 remains the escape hatch if
a list ever genuinely has to be repaired.

`GET /api/rankings/<slug>` returns `claimed` so the page knows before it offers anything:
viewing someone else's list hides the drag handles, the row controls, Add coasters and Save,
and says whose list it is. An unclaimed rider stays editable by anyone, which is still how the
riders who predate accounts manage their own.

**Ranking while signed out.** Rankings are still unchallenged for an unclaimed rider, but once
a rider claims an account only that account may write their order — so a signed-out rider can
rank happily and then fail to save. `/rankings` turns that 401 into a sign-in link that returns
to the page (`?next=`), with their order still on screen, rather than printing "unauthorized".
The save also reports credits gained ("Saved · 40 ranked · +3 credits") so a count moving is
visible where it happened.

**Backfill.** The live path only credits when a ranking is next saved, so anything ranked
before the deploy stayed missing. `migrations/006-backfill-ranked-credits.sql` closes that once
for existing rankings — undated, idempotent, insert-only, and it writes no activity row (it is a
correction to data that was already there, not something a rider did). It applies to EVERY
rider, so the preview query at the top of the file is worth running first: a large number
against one of the original four would mean their public count is about to jump.

### 3. Accounts — **built 2026-09-14**

Riders sign in as themselves. `ADMIN_PASSWORD` still exists and still opens everything; what
accounts add is **identity**, so the ride and ranking routes can tell whose count is being
written to. Tables: `accounts`, `sessions`, `invites` (`migrations/003-accounts.sql`).

**The write split, which is the whole point:**

| Write | Who |
|---|---|
| Your own rides and credits | your account — or `ADMIN_PASSWORD`, still |
| Your own **rankings**, once claimed | **you alone.** No admin override at all — see below |
| Another rider's rides | `ADMIN_PASSWORD`, or an account with `is_admin` |
| **Adding** a coaster or a park (`/add`) | **any account** — see below |
| Editing, merging, deleting, adding riders (`/edit`, `/import`) | an `is_admin` account, or `ADMIN_PASSWORD` |

**Adding to the shared list is open to any account (2026-09-16, Carter's call).** A rider who
has just ridden something the site has never heard of is exactly who should be able to put it
on the list, and making them ask first is how a coaster list falls behind. `/add` lets any
signed-in account through its gate; signed out you get a sign-in link rather than a password
box (the password still works, tucked behind a `<summary>`).

Two routes are carved out of the blanket admin check in `worker.js` — `POST /api/coaster` and
`PUT /api/park` — and **only creating** is open. Editing what is already there stays admin,
because `/edit` rewrites rows every rider's count depends on and a bad merge is far harder to
spot than a duplicate row. `PUT /api/park` enforces that split inside the handler: for an
ordinary account the conflict clause is `DO NOTHING`, so adding a coaster to Cedar Point cannot
move Cedar Point; for an admin it stays the `COALESCE` update that `/edit` relies on.

**`ADMIN_PASSWORD` is no longer needed day to day (2026-09-15).** An admin account opens
everything it opened — `/add`, `/edit` and `/import` skip their password gate when an
`is_admin` account is signed in, and `adminOk()` accepts either. The account is the better
credential: it records who acted, it is revoked by changing one person's password, and there is
nothing to text anybody. The secret stays as break-glass and for scripts; **unsetting it
entirely is supported** — `tokenOk()` simply returns false and accounts become the only way in.
There is a test for that exact configuration.

- **Passwords** are PBKDF2-HMAC-SHA256 at **100000 iterations, which is the Workers ceiling**,
  with the salt and count stored in the hash string. Anything above 100000 is refused outright
  by the runtime (`iteration counts above 100000 are not supported`) — and Node's WebCrypto has
  no such limit, so `tools/test-rides-api.mjs` cannot catch it by running the code. It shipped
  at 210000 on 2026-09-14 and died on the first real sign-up; the suite now reads the constant
  out of the source and asserts the ceiling. **Do not "harden" this by raising the number** —
  stronger hashing needs a different KDF (scrypt/argon2 via wasm), not a bigger count.
- **Anything that can fail must fail before the first write.** `addUser()` creates a rider row
  and an activity entry, and D1 has no transaction across these statements, so sign-up hashes
  the password *first*: the 210000 bug left a stray unowned rider on the live site because the
  hash threw after the rider was created.
- **Sessions** are a 32-byte random token in an HttpOnly/Secure/SameSite=Lax cookie (`ch_sess`,
  90 days). The table stores its SHA-256, so a dump of `sessions` cannot be replayed as a login.
- **Sign-up is open to anyone** (Carter's call, 2026-09-14) and creates the rider it owns, so a
  stranger lands on an empty count of their own rather than anywhere near an existing one.
- **Rankings** stay open for a rider with no account — the friction that made them open in the
  first place is still real for an unclaimed rider — and close automatically the moment that
  rider is claimed. No rider is worse off than before; every claimed one is better off.

**Deploying it:** apply the migration before the Worker goes out, or every `/api/auth/*` call
500s on a missing table:

```bash
wrangler d1 execute coasterhub --remote --file=migrations/003-accounts.sql
```

**Claiming the five original riders.** Nothing about their rows moved. Each one needs a
one-time link:

```bash
curl -X POST https://coasterhub.org/api/admin/invite \
  -H "x-admin-token: $ADMIN_PASSWORD" -H 'content-type: application/json' \
  -d '{"slug":"cole"}'
# -> {"url":"https://coasterhub.org/account?claim=<code>"}
```

Send that link to the person. It is a bearer credential and single-use: whoever opens it sets
the email and password for that rider, once. An already-claimed rider cannot be re-invited.
Carter's own account wants `UPDATE accounts SET is_admin = 1 WHERE slug = 'carter';` afterwards —
there is no UI for that flag.

**Changing a username (2026-09-14).** `/account` → "Change your username". `users.slug` is a
public URL and an undeclared foreign key in five tables (`rides`, `rankings`, `accounts`,
`activity`, `invites`), so `renameRider()` moves all of them in one `batch()` — a half-applied
rename detaches a rider from their rides.

It is a **move, not a forward**. The old username is gone the moment it returns: `/user/<old>/`
404s, and the freed name can be taken by anyone, inheriting nothing but the name. Carter's call
after using the first cut, which kept a `user_aliases` row so old links survived (migration 004,
dropped again by 005 the same day). Coasters and parks still keep their aliases, and the
difference is worth holding on to: a coaster is renamed *by the world* and both names go on
meaning the same ride, whereas a person picking a new username is choosing to stop being
findable at the old one.

Because dead rider URLs are now an ordinary thing to land on, `fetchJSON()` in `app.js`
distinguishes "genuinely not there" (API 404 **and** no static snapshot → `err.missing`) from
"could not reach the data", and `/stats` prints "No rider called X" instead of the developer
advice about `python -m http.server` that every failure used to produce.

**Display name is editable** (added 2026-09-15, after a day without it). `POST
/api/account/profile` takes `name`, `username` and `bio` in any combination, each optional, so a
page can send only the field it changed. The three validate differently because they are
different things: free text, a public URL and a key in five tables, and a length-capped caption.
A display name is NOT unique — two riders called Dave are two riders called Dave, and the
username is what tells them apart.

**The editable card lives on your own profile page, not on /account** (2026-09-15). Carter's
call: one page for "you", rather than a profile page and an account page saying similar things.
`profile-edit.js` renders it, `stats.html` mounts it when the signed-in account owns the page,
and `/account` is signed-out only — sign in, sign up, claim an invite, reset a password. Signed
in, `/account` redirects to your profile, and the header avatar links there too.

**Every profile page gets the same identity block** — picture, name, username, bio — and
`mount()` takes `editable`. Yours renders them as buttons that open editors, with your email and
a Change password / Sign out row; a visitor gets the identical block as plain text, and the
editing machinery, the crop window and the email are never built at all rather than built and
hidden. An empty bio invites on your own page ("Add a short bio") and takes up no room on
someone else's.

**The `/stats` hero is two columns** (2026-09-15): the identity block on the left, the rider's
two numbers on the right — `561 coasters.` over `2,238 rides.`, with "Full credit list →" under
them. What went away: the `CARTER'S COUNT` badge and the "Every ride, park, and record from
Carter's coaster count — 2004 to 2026" blurb, both of which named the rider a second and third
time directly under a card that already says who they are. The badge and the blurb are still in
the markup because the hub (`/stats` with nobody in the URL) uses them; `render()` removes them
from the DOM and adds `.split` to `#herotop`, so a rider's page is the only one that gets the
right-hand column. The rides line is dropped entirely when `has.rideCounts` is false — `k.rides`
is null there, and "— rides." reads as a bug rather than as a rider whose re-rides aren't known.
Below 640px the two columns stack and the numbers go back to left-aligned, because right-aligned
numbers under a left-aligned name point in two directions.

Three CSS traps live here, all the same shape and all commented in place: `background`,
`font` and any other shorthand RESETS the longhands it covers, and `.profedit button.edit`
outranks `.profedit .av` / `.nm`. That combination silently ate the avatar circle once and the
display name's size once. Use `background-color` and `font-family`, not the shorthands.

Two things to know about the CSS: it is all scoped under `.profedit` in `style.css`, because a
bare `input{}` or `label{}` rule would reach into `/log`, `/add` and `/edit`, which style their
own forms. And `.profedit button.edit` is written `:not(.av)` — it is one element-selector more
specific than `.profedit .av`, so without that the reset strips the avatar circle of its
background and border and leaves a bare initial floating.

**Password reset — built 2026-09-15.** The Worker sends mail through **Resend** over plain
HTTPS (no SDK, which matters in a Worker). Two secrets:

| secret | what |
|---|---|
| `RESEND_API_KEY` | `re_...` from resend.com. **Without it reset is off and says so** — no silent pretending a link is coming. |
| `MAIL_FROM` | optional; defaults to `Coaster Hub <hello@coasterhub.org>`. Must be on a domain verified with Resend or every send is rejected. |

Setup, once: create the Resend account, add `coasterhub.org` as a domain, paste the DKIM/SPF
records it gives you into Cloudflare DNS, wait for it to verify, then
`wrangler secret put RESEND_API_KEY`. Apply `migrations/007-password-resets.sql` too — the
routes 503 with a clear message until it exists.

The flow: `POST /api/auth/forgot` → a link at `/account?reset=<token>`, good for **60 minutes
and one use**. Setting the password spends that link AND every other outstanding one for the
account (a stale email in an inbox must not stay a way in), deletes every session, and signs
the person in on the spot.

Two properties worth not breaking:

- **`/api/auth/forgot` answers identically whether or not the address has an account**, and the
  page prints the same sentence either way. Anything else tells a stranger which addresses are
  registered.
- **`resets.token` holds a SHA-256**, like `sessions`. A dump of the table cannot be turned
  back into a working link. Spent rows are kept, not deleted, so a second click gets "already
  been used" rather than the same answer as a forged token.

**Profiles — bio and picture (2026-09-15).** `migrations/008-profiles.sql` adds `users.bio`
(280 chars, a caption on a count rather than a second page of prose) and `users.avatar`.

`avatar` holds an **R2 object key**, not a URL and not bytes. The Worker serves it at
`/avatars/<key>` from the `AVATARS` binding, so pictures are on coasterhub.org and no third
party sees who is looking at whom. A fresh key is written on every upload and the old object is
deleted, which is what lets the response be cached `immutable` for a year — a cached picture
can never be the wrong picture.

**Cropping happens in the browser**, not the Worker: choosing a file opens a crop window (drag
to position, scroll/pinch/slider to zoom, with a circle drawn over the square viewport because
the avatar is round everywhere it appears). "Use this picture" renders the chosen region to a
256px canvas and sends ~30KB of JPEG; nothing is uploaded until then. The image is kept covering
the viewport, so a corner of empty background cannot be cropped. A Worker has no canvas, and
this also means a phone photo never travels at full size. The Worker still enforces type
(PNG/JPEG/WebP only — it is serving from our own origin) and a 512KB ceiling, because the
browser is not the only thing that can call the endpoint.

**Setup (done 2026-09-15):** bucket `coasterhub-avatars`, bound as `AVATARS`. It is NOT public
and has no custom domain — the Worker reads objects through the binding and serves them itself,
which is what keeps pictures on coasterhub.org and the bucket unenumerable. Note for any future
binding: do not commit one before the bucket exists, or the build fails, and main deploys on
push.

**Still to do, in rough order of how much it matters:**

1. **Nothing rate-limits `/api/auth/forgot`.** Someone can make the Worker send mail to any
   registered address repeatedly. The blast radius is small (the mail says "ignore this if it
   wasn't you" and nothing changes without the link) but it burns Resend quota and is rude to
   the recipient. A KV or Durable Object counter is the fix, and the same applies to `/login`.
2. **No rate limiting on `/api/auth/login`.** D1 write latency is the only brake. Worth a KV or
   Durable Object counter before the site is findable by anyone but friends.
3. **A signed-in rider cannot add a park or coaster** — those are shared-database writes and
   still need the password. `/log` hides its inline adders for non-admin accounts and says why,
   but the real answer is the request-then-approve flow already sketched for `/add`.
4. **No admin UI for accounts.** `is_admin` is a column you set by hand; invites are minted with
   the curl above. Fine for five riders, not for fifty.
5. **Expired sessions** are deleted when next presented, not swept. Harmless at this size.

### 4. Per-rider tokens — discussed 2026-07-29, not built, now **superseded**

Accounts (§3) did what this was for: attribution, least privilege, revocability. Kept here
because the reasoning still explains why the shared password survived as long as it did.

It was **not** about privacy — every rider's count, rides and rankings are public either way.
It was about **write authorization**, and it bought three things:

- **Attribution.** The rider was a *dropdown*, so whoever had the password picked who they were
  logging as. A mis-set dropdown quietly wrote rides into someone else's count. Accounts fix
  that by making the dropdown *be* you — on `/log` it is locked to your own name.
- **Least privilege.** One password unlocked `/log`, `/add` **and** `/edit`. An account opens
  only your own count.
- **Revocability.** Change one person's password instead of re-texting everyone a new one.

A link is a **bearer credential** — anyone holding the URL is that person. Still true of the
invite links in §3, which is why they are single-use.

### 5. ~~Sean's remaining 63 rows~~ — **resolved by 2026-09-21**

Checked against the 2026-09-20 snapshot: all 36 "coasters at parks we already have" exist
now (ids 1179–1199 were added this week) and Sean has a ride on every one, including the
four sheet typos — Millennium Force, Colorado Adventure, Surf Coaster Leviathan, Grand
Canyon Blaster — all matched. 721 rides over 670 coasters against 668 sheet rows. Carter:
*"Sean's is all set."* The notes below stay for the record; the naming-conflict, missing-park
and retrack questions are policy, not backlog.


604 of Sean's 668 sheet rows imported. The rest need decisions, not code.

**36 coasters at parks we already have.** Four are typos in his sheet, not missing
rides — `Millenium Force`, `Colorado Adveture`, `Surf Coaster Leviatham`,
`Wile E. Coyote's Grand Canyon Blaster`. The rest are real and should be added:
DarKoaster, Rapterra, Firebird, Chupacabra, Hurler, Shockwave, Colossus,
American Eagle, Big Bad Wolf: The Wolf's Revenge, both Snoopy coasters at
Carowinds, Dragon Khan, Tomahawk, Stampida (red), and the county-fair spinners.

**Two naming conflicts to settle:**
- Sean writes `Racer 75 [left]`/`[right]`; we store `(North)`/`(South)`. Same
  racers, and nobody has said which side is which.
- `Matterhorn Bobsleds [Fantasyland]`/`[Tomorrowland]` — we renamed those to
  `(Right)`/`(Left)`, and the old names ARE in `coaster_aliases`, but his square
  brackets omit the side word so an exact alias match misses. Either add his
  spelling as another alias or accept it by hand.

**11 parks we do not have** (25 rows): Adventure Ocean Oasis (Labadee), Alameda
County Fair, Beyond Wonderland, Casino Pier, Christmas in the Park, **Disneyland
Park (Paris)**, Lake Tahoe Amusement Park, **Luna Park (Melbourne)**, Mt. Olympus
Water & Theme Park, Victorian Gardens, **Walt Disney Studios Park**.

**Sean counts pre/post-rebuild separately** — `[old]`/`[new]` on Big Thunder
Mountain Railroad, GhostRider and Incredible Hulk. Only the Hulk is two rows for
us, so only that one kept both credits; the other pairs collapsed to one each. If
a retrack should count twice, those need splitting and it affects other riders too.

**His sheet also carries a 14-column rating rubric** (Pacing, Duration, Speed,
Positives, Negatives, Laterals, Tracking, Vehicles, Efficiency, Aesthetics,
Theming, Elements, Accessibility, Total) on 75 rides. Nothing on the site models
it and it was dropped on import. It is richer than our ordinal rankings.

#### Do not fuzzy-match park names

The import initially credited Sean's **Disneyland Paris** and **Tokyo** rides to
Anaheim, because "Disneyland" is a prefix of "Disneyland Park (Paris)". Park
matching is now exact-or-alias-or-an-explicit-hand-map only. Coaster names can be
matched loosely *within* a park; park names cannot be matched loosely at all.

### 6. Smaller items

- **110 coasters have no `type`** (Steel/Wood), which skews the steel/wood split. `/database`
  has an "Only incomplete" filter; `tools/import-captaincoaster.js` can backfill details.
  `/edit` now grades this in two colours instead of one **needs stats** badge: red **no stats**
  (nothing of `type, h, s, l, inv, yr` filled — 109 rows) and amber **some stats · n/6** with
  the missing fields in its tooltip (515 rows). 490 are complete. Manufacturer, model and
  duration are deliberately outside the count — they are genuinely unpublished for a lot of
  rides, and including them would mark most of the database unfinished.
- **(Done — out of date since at least 2026-11.)** The coaster table holds every coaster, ridden
  or not, and /coasters has a Ridden / Not ridden filter. The old note: *The coaster table only
  holds coasters somebody has ridden.* Carter wants "all coasters"
  eventually. That needs a `ridden` flag (or a derived check against `rides`) plus a "show
  all" toggle — otherwise the *Everyone → Full list* view silently changes meaning from
  "everything we have ridden" to "everything that exists".
- **`/add` is reachable at `/user/<slug>/add`** via a `_redirects` 200-rewrite, left over from
  when it was a per-rider page. It renders the same page — `add` was removed from `PER_RIDER`
  in `app.js` — but the route is now meaningless and could go.
- ~~**The `"?????"` park**~~ — **resolved.** Coaster #793 "Spinning Coaster (The Track 3 SBF)"
  was Max's credit (an earlier version of this file said Keltan's — wrong). It's the Spinning
  Coaster at **Track Family Fun Parks**, Branson, MO (`rcdb.com/19966.htm`); the coaster's own
  name gave it away. Renamed, given `Missouri, US` + coords, and the `?????` park deleted.
  Its `h`/`l`/`inv` were filled from the SBF Visa Spinner model spec the other eight spinners
  in the table already carry, **not** from RCDB — rcdb.com returns 403 to this environment, so
  those three numbers are model-inferred and unverified against the listing.
- **The Incredible Pizza spinners are a mess worth watching.** Two merges have already happened:
  #1140 → **#822** (duplicate rows for the same Tulsa ride, now "Spinning Coaster"), and
  #262 → **#679** (Carter's credit was filed under a Springfield park but the ride was actually
  St. Louis; the now-orphaned `Incredible Pizza Company` park was deleted). The specs #262
  carried turned out to describe the St. Louis ride correctly — only the park name had been
  wrong — so they were restored onto #679, which Carter then confirmed as **closed in 2024**
  (SBF Visa Spinner, opened 2016-11-04, defunct). #822 is the same model, opened 2015-07-25 and
  still operating. Both are complete now. Note the chain uses two naming styles, `<City>'s Incredible Pizza Company` and `John's Incredible Pizza Company <City>`; keep
  the city in the name so locations can't be confused again.
- **`Celebration City` is geocoded to the wrong city.** It sits at 39.219, -94.504 — Kansas
  City — but it was a Branson park, next door to Silver Dollar City (36.668, -93.339). Found by
  the "Near me" sort on `/log`, which listed it 9 miles from downtown KC. It also plots in the
  wrong place on the stats map. The geocoder took a bad Nominatim hit; fixing it means setting
  real coordinates in `/edit` (note `PUT /api/park` COALESCEs, so it will **not** overwrite
  existing coordinates — this one has to be changed in the editor or in D1 directly). A sweep for
  parks within ~1 mile of each other turned up no other bad geocodes: those clusters are all
  real (Disneyland/DCA, Universal's two parks, the Gatlinburg coaster strip).
- **Carter's total is 2,362, not 2,400.** Might be rounding, might be ~38 rides he knows are
  missing. `/log` is the tool for filling them in.
- **Traveling shows.** Butler Amusements, Ray Cammack Shows, Davis Amusement Cascadia, Helm &
  Sons, Pouzet Group are operators, not fixed parks — no coordinates, so they're skipped on the
  map. Considered an explicit `traveling` flag on the park so the UI can label them rather than
  them looking like missing data; deferred.
- **Flag fair rides (noted 2026-09-24, Carter: "specially flag fair rides — maybe sort them
  separately when tracking new roller coasters").** Traveling-show coasters (Butler, Ray
  Cammack, Davis Cascadia, Helm & Sons, Pouzet — see Traveling shows above) are counted with
  park coasters. Likely shape: a `fair` flag on the PARK (they are operator-parks already),
  which /count, /map and the stats can then sort into their own group or leave out. Not
  built.
- ~~**Relocated rides must not count twice**~~ — **built 2026-09-26**, see "Same ride,
  relocated" above.
- **The two Boomers parks are now `Boomers! (Fountain Valley)` and `Boomers! (El Cajon)`.**
  They really are separate parks and the old names — `Boomers` and `Boomers!` — differed only
  by punctuation, which read like a typo. The city is in the name because `parks` is keyed by
  name, so the *only* way to keep two same-brand parks apart is to make the names differ. Do
  not "tidy" them back to one.

---

## Gotchas that will bite you

0. **A green sync run does not mean every rider's file was written.** Until 2026-08-05 the
   commit step in `.github/workflows/sync-static.yml` staged a *hardcoded* list of files —
   `coasters.json parks.json carter.json cole.json keltan.json max.json`. Sean was added after
   that line was written, so `sean.json` was regenerated on every run and staged on none of
   them: the run went green, the diff simply never mentioned him, and his file sat stale for
   weeks. (That is what an earlier session was really fixing when it "refreshed sean.json by
   hand".) It now stages `'*.json'`. **If you add a step that writes a new file, do not name
   files in `git add`** — riders can be created from `/log` and `/import` now, so no fixed list
   can keep up. After any bulk data change, verify rows, credits **and** `SUM(DISTINCT
   coaster_id)` per rider against D1 rather than trusting the run's conclusion.

1. **Line endings are mixed — match the file you're editing.** `index.html` and `stats.html`
   are **CRLF**; `rides.html`, `rankings.html`, `add.html`, `log.html`, `edit.html`,
   `database.html`, `app.js`, `worker.js` and the JSON files are **LF**. Getting it wrong produces a whole-file
   whitespace diff.

2. **Watch for curly apostrophes in pasted names.** `'` (U+0027) and `’` (U+2019) look
   identical rendered but never match, so a pasted name silently creates a twin -- that is
   how Woodstock's Air Rail got into the table twice. The house style is the straight quote;
   `SELECT * FROM coasters WHERE name LIKE '%’%'` should always return nothing.

3. **Finding duplicate coasters.** They leave a fingerprint: same park, *disjoint* rider sets,
   and either identical h/s/yr or a name differing only by an article or punctuation. Genuine
   racing pairs (Gemini, Matterhorn, Racer 75, Colossus) fail that test because the same people
   ride both sides. Two queries in the 2026-07-29 session found nearly forty this way.

4. **JSON files are compact, one line, no trailing newline.** That's what
   `tools/sync-static.mjs` writes; match it or every sync produces a spurious diff.

5. **Worker entry file must stay `worker.js`.** Workers Builds runs `npx wrangler deploy` and
   wrangler rejects `_worker.js` as an asset. `worker.js`, `wrangler.jsonc` and `.assetsignore`
   are all listed in `.assetsignore`.

6. **`worker.js` uses `export default` but the repo has no `"type":"module"`.** The test harness
   copies it to a `.mjs` name to import it. Don't "fix" this by adding a `package.json` type
   field — wrangler is happy as-is and changing it risks the deploy.

7. **Caching: `_headers` cannot expire a copy the browser already has.** `style.css`, `app.js`
   and the JSON files have no hash in their filenames. `_headers` now sends
   `Cache-Control: no-cache` for `/*` (images get a week), so anything fetched from here on
   revalidates — but that only governs *future* fetches. A browser that cached a file before
   those rules existed keeps serving its old copy regardless. This cost real debugging time:
   iOS Safari held a `style.css` from before the bottom tab bar shipped, so `.tabbar` fell back
   to its default `display:none`-less flow position, rendering as a block of links after the
   footer with a page's worth of empty space below. It read as a scroll bug and several CSS
   "fixes" were pushed into a file the phone never re-downloaded. Incognito was always fine —
   **that's the diagnostic.** If a change appears not to take effect on one device but works in
   a private tab, it's cache, not code. The only way out is to change the URL: bump the `?v=`
   string on the `style.css` / `app.js` tags (currently `20260728a`) across all seven HTML
   pages. With `no-cache` in place this shouldn't be needed again.

8. **Merging coasters is safe, but verify.** The pattern used throughout this project:
   `UPDATE OR IGNORE credits SET coaster_id=<to> WHERE coaster_id=<from>`, same for `rides`,
   then delete the loser **guarded** by `AND id NOT IN (SELECT coaster_id FROM credits UNION
   SELECT coaster_id FROM rides)`. Afterwards confirm every rider's credit count is unchanged.


## Quick adds and the homepage join line (2026-09-27)

From the list of four Carter approved ("yes 1 2 3 4"; he kept /welcome as where
sign-up lands, and wants the homepage to send people to sign-up itself):

- **Park pages:** signed in, a coaster you have not ridden has a faint ring in the
  check column. Tap it: an undated credit (`POST /api/rides`, `d:null`). Tap the new
  check again in the same visit to take it back (`DELETE /api/credit` — safe only
  because there was no row before). Older checks are not tappable. The tap is caught
  before `<summary>` toggles the row.
- **Coaster pages:** the "You · none" chip has a small "+ add" inside it; after it
  saves, the chips redraw with you in them. Adds the ride's home row.
- Carter on both: *"keep them kinda subtle because if someone has their account
  fully set up they won't need to use those regularly"*. No buttons, no banners.
- **Homepage (signed out):** "Create account" is now "Start your count" (still
  `/account?tab=up`), with one line under it on what happens next.

## Rank more (2026-09-27)

Suggestion 1 of the four. On a rider's own /rankings, a **Rank more** button beside
Edit takes their five tallest unranked credits (one per ride, `KEY`) and runs each
through the existing head-to-head (`openHH`) back to back — the dialog says "Coaster
2 of 5" — then saves. Cancel stops the batch and saves what was placed. A ride whose
category is already ranked folds in with no question. The empty list's **Start
ranking** now does the same with ten, like /welcome. The button hides when nothing
is unranked or the list is empty (the empty state has its own button). On phones
the bar drops its spacer and empty status so Categories · Rank more · Edit fit one
line at 390px (it wraps at 360, acceptably).

## Add credits = the setup flow; first-ridden dates and ride counts (2026-09-27)

Suggestion 2: **`/welcome?add=1`** is "Add credits" for an existing count. Same parks
(Near me, Locations) and checks; coasters already in your count show checked,
dimmed and disabled; the corner counts your WHOLE count (owned ride keys + new);
the last park's button says *Add them*; it saves only the new checks and ends on
"Added N credits · Your count is M" with Credits / Add to your rankings / + Log a day
and *Add more*. No count screen, no ranking, no step bar.
- /log's **Add credits** tab (and `?mode=list`, and the empty-count first load) go
  there — but only when the rider selected on /log is YOU (`toAddCredits`). An admin
  with somebody else selected still gets the old list, which the new flow cannot do.
  The list code is still in log.html for that reason.
- /credits' "Add missing credits" links to it.

Carter, mid-build: *"add a small date box at the bottom that says first ridden -
leave blank if unknown ... a button to split up dates for each credit ... a smaller
'add ride count' so people can estimate how many rides"*. On every park's coaster
step (new sign-ups and ?add=1 alike), under the lists:
- **First ridden** — one date for the park; blank = undated, as before.
- *Different date for each* — a date per CHECKED coaster (seeded from the park date).
- *Add ride counts* — "about how many rides" per checked coaster, global toggle.
- Saving: one `POST /api/rides` per date (`n:1` each — the first ride), then ONE
  undated call carrying everything undated plus `extra: n-1` for every estimate.
  **`extra` is new in the Worker**: that many more undated rows, NOT guarded by the
  "only if new" rule (the rider typed the number), clamped 0-500. Tested in
  test-rides-api. Days go first so the undated call's guard skips what they added.
  A failed save retries from the call that failed (`S.pend`), never re-sending a day.
- Ride estimates stay undated on purpose: putting 30 rides on the first-ridden date
  would make a day card and the feed say you rode it 30 times that day.

## /log is one job; rank the new ones (2026-09-27)

- /log's hero is "Log a day." The Log rides / Add credits switch is hidden; in its
  place two links, *Add past credits →* (`toAddCredits`: your own count goes to
  /welcome?add=1, an admin with somebody else selected gets the old list, and the
  switch reappears only in that list) and *Import a list →*.
- The day hint says it: "Riding a coaster that isn't in your count yet adds it to your
  credits too." (Carter: "add language somewhere that says rides on new coasters
  automatically add that ride to your credit list".)
- After saving a day that included coasters not in the count, the message carries a
  **Rank your N new credits** button → `/user/<slug>/rankings?rank=<ids>`, which runs
  Rank more on just those (still-unranked, one per ride) and strips the query so a
  refresh does not ask again.
- /welcome?add=1: "Popular parks you haven't logged" / "Include parks I've logged"
  (Carter: people add parks they have *been* to but not logged). Park rows count
  OPERATING coasters only ("19 operating coasters").

## Getting started card; the home-screen nudge (2026-09-27)

- **Profile, your own page only:** a "Getting started" card — Add your credits · Rank
  your top ten · Follow a friend · Add to your home screen — each a link, done ones
  checked off, "N of 4 done · Hide". Only offered while the count or ranking is small
  (under 30 credits or under 10 ranked), so set-up riders never see it; gone when all
  four are done or on Hide (`ch_started_hide_<slug>`). "Home screen" is done when the
  page is opened standalone, remembered as `ch_home` (index.html sets it too). It
  replaced the owner's "Start your count" card; somebody else's empty page still says
  "Nothing on X's count yet."
- **Homepage:** one muted line above the feedback card, "Using Coaster Hub on your
  phone? Add it to your home screen →" with an ×. Phones only (coarse pointer, ≤820px),
  signed in, not standalone, never again once closed (`ch_nudge_x`) or once `ch_home`
  is set. Carter: *"i don't want it to be too pushy"*.

## Site updates on /changes (2026-09-27)

Carter: *"In /changes after every session write a short summary of changes made to
the site. say if i'm in here making changes within 2 hrs they're grouped together
otherwise they're separate entries"*. `site-updates.json` ({updates:[{at, items}]},
newest first) is read by changes-feed.js when mounted with `site:true` (only
/changes), merged into the feed by time as "Site update" rows with a bulleted list,
and has its own **Site** filter (Database excludes them). A failed read costs the
updates, never the feed. The rule for keeping it is in CLAUDE.md. Backfilled from
git history for 2026-09-26 18:16 onward (this run of work); earlier history was not.

## Profile tabs: parked (2026-09-27)

Mocked up (artifact Fv6fgnuhH4qFo81Fn92pjf: Overview · Credits · Rankings · Map under one
profile header). Carter liked tabs on everyone's profile and a header of name, numbers
and Log a day, but on the bottom bar: *"drop credits and rankings would make sense but idk
i feel like those need to be down there. thats why im hesitant ... it'll make it
confusing to have two ways to get to all your own pages"*. Not built. If it comes back,
the open question is exactly that: tabs only make sense if the bar stops duplicating them.

## The admin password is gone (2026-09-27)

Every rider has an account (checked live: no `users` row without one), so Carter
deleted the **ADMIN_PASSWORD** secret from the Worker, and the password boxes came off
/log, /import, /add and /edit. /edit's gate is now "Admin only. Sign in with an admin
account" with a sign-in link, and a signed-in non-admin is told their account isn't an
admin one. `tokenOk()` stays in the Worker: with the secret unset it returns false
for everything, and the local harness and test-rides-api still use a test password
through it. Anything in this file that says "curl with x-admin-token" no longer works
live — sign in as an admin in the browser and use a console `fetch` instead.

## Ranked lists without cards (2026-09-27)

Carter: the top ten "use[s] a lot of dead space"; shown three mockups (artifact
Rp9PAkoucspTC5r5rx79uY), he picked **B for the profile, A for /rankings**.
- Profile top ten: plain rows with a line between, name over "park · model" (region
  dropped here), and on screens over 640px two columns filled DOWN (1-5 left, 6-10
  right) via `grid-auto-flow:column` and a `--rows` of half the list.
- /rankings (your list, edit mode included, and the shared rows): no boxes, a line
  between rows. Over 560px one line — name, park · region, model pushed right; on a
  phone two lines, name over park · region · model with an ellipsis. Categories keep
  their tint so a family still reads as one. The overrides sit at the END of
  rankings.html's style block on purpose, one for one against the card rules.

## Global ranking in an opened row (2026-09-27)

Carter: *"when you click on your own rankings want to see something that says 'global
ranking: ' with the number. eventually want to create some algo that calculates you
have this x higher than the average but that can be a later thing"*. rankings.html's
`loadGlobal()` works out the Global tab's master list exactly as rankings-all.html
does (every rider's list one entry per ride key, rides on 2+ lists only, by average
placing then list count) once after the page draws, and an opened row shows
**Global ranking #N of M**, or "Not on 2+ lists yet". `GLOBAL.by[key]` keeps `n` and
`avg` too — the "you placed it X higher than average" idea can read them directly.
The profile's top ten opens through app.js's openableCoasters and does not show it.
Also that day: profile top ten uses the /rankings rows (option A) and opens in place;
opened facts start under the coaster's name on both pages.

## Pulled-out rides are marked in edit mode (2026-09-27)

Carter: *"highlight coasters that are in a category but pulled out when you're in
/edit. maybe use the same color with a green/red arrow pointing up or down and small
text that says 'x ranks above category'"* (he meant /rankings' edit mode). A ride in
`PULLED` whose category is folding somewhere in the list (`pulledFrom()`) gets the
category's tint and a line under its name, "↑ 5 ranks above Vekoma SLCs" in green or
"↓ 3 ranks below …" in red — measured to the nearest edge of the category's block, the
same sum the category's own "Ranked separately" list uses. Edit mode only.
Also fixed: `--up`/`--down` had a `prefers-color-scheme: light` override, but the site
is dark unless `data-theme="light"` is set (style.css has no OS-scheme rule), so a
phone in light mode got the dark-green/dark-red on a dark page. Only the
`[data-theme="light"]` override remains.

## Light is the default theme (2026-09-27)

Carter: *"make the site default to light mode when opening for the first time not dark
mode."* Every page's head snippet now sets `data-theme="light"` unless `ch_theme` is
"dark"; app.js `readTheme()` and /edit's copy read the same way; the manifest's
background/theme colour is the light ground. The CSS is untouched (dark under bare
`:root`, light under `[data-theme="light"]`), so a page is dark only when someone
chose dark — the toggle has always stored both answers. Riders who never touched the
toggle move from dark to light.

## "1 of 9" beside maker and model (2026-09-27)

Carter: *"small grey text next to manufacturer and model that says 1 of 10 ... to show
where it ranks in your S&S's and your 4D's specific to your list."* An opened row on
/rankings shows, before the Manufacturer and Model values, where the ride sits among
that list's rides by the same maker / of the same model (maker+model must both match),
counted one per ride key in list order. `coasterFacts(c, extra, link, among)` in app.js
takes it as an optional fourth argument ({manu, model} strings, class `among`); other
callers pass nothing and are unchanged.

## /credits: day rows like park rows; two-line coaster rows on phones (2026-09-27)

- Rides tab: `#dayview` is `.flat` too, and every `#parkview.flat` rule became
  `:is(#parkview,#dayview).flat`. A day is the date over the park(s) on the left, and
  "N coasters" over "N rides" (accent) on the right — the park list's shape.
- Coasters tab on a phone (≤680px grid): three columns now. Row 1: name, and the MODEL
  on the right in the accent (Carter: "model is more prominent"); row 2: park · location
  side by side on the left (location gets its " · " from CSS), status on the right where
  the location used to be. Two lines instead of three. The chevron still sits top right.

## Profile below the top ten, tightened (2026-09-27)

Carter: "make changes you like". The headline numbers are one strip with hairlines
between (no tile boxes; 2-up on a phone); "Total rides" is REMOVED rather than hidden
when it doesn't apply, because a hidden tile still took a slot in the phone grid.
Records are rows (label · name · value), two columns filled down on a computer; the
On-this-day lists reuse that row. When nothing opened or closed on the date, On this
day collapses to one line ("On this day: … 22 rides on September 27 …"), and when
nothing was ridden on it either the section is hidden. Map 520 → 420px tall.
/rankings' Global master list rows centre vertically against their two-line right side.

## /rankings/all is gone; headline number cards back (2026-09-27)

- Carter: *"delete /rankings/all right what's the point of that"*. rankings-all.html is
  deleted. The Global tab on /rankings now draws the WHOLE master list (it showed ten
  and linked out for the rest). `/rankings/all` 301s to `/rankings` from the Worker
  itself (before the asset fetch — _redirects rules are not trusted to fire, see the
  model-page 404s), from _redirects, and from dev-server.mjs. The "Most lists" sort
  that page had went with it.
- Carter liked the profile's number CARDS after all ("like to see the stats
  separated"): they are back, tighter (12px radius, 12/14 padding, 1.6rem number, 10px
  gap; 8px two-up on a phone). Records stay as rows.

## Month-only dates (2026-09-27)

Carter: *"make me be able to add opening month if day isnt known"*. A third precision,
**'month'**: /edit and /add accept `YYYY-MM` (month 01-12) for Opened and Closed and
store `openedPrec`/`closedPrec = 'month'`; the Worker stores the precision it is sent,
so no migration. Shown as "Jul 2019" — `CoasterHub.monthYear()` in app.js, used by
coasterFacts' `when()` and coaster.html's `fullDate()`. Everything that only wants a
year still reads the first four characters; On this day still needs 'day'.

## "Closing soon" (2026-09-27)

Carter: *"If a ride has a defunct date in the future make it group with operating and
show 'CLOSING SOON' for status in red instead of defunct"*. `markClosing()` in app.js
runs on the list `fetchCoasters()` returns: a `closed` date still ahead (compared at its
own precision — a closing month or year that is the current one has arrived) moves to
`closing`/`closingPrec` and `closed` is cleared, so every page's "operating" test counts
it as open with no change of its own. Status spots show `CoasterHub.CLOSING_SOON` (red)
when `c.closing` is set: coaster, park, credits (day rows and the table), log, coasters,
manufacturer, location, welcome; coasterFacts adds a red "Closing" line. /edit reads
the API itself and still sees the real date. Live on 2026-09-27: Timberhawk, The Wild
Thing, Loup-Garou, Thunderation, Euro Mir. Cost: one pass over ~1,200 rows in the
browser per page load.

## Park "Riders here" card; Global cards match the profile (2026-09-27)

- Park pages get a third card after the rider data lands: distinct riders with any
  ride at the park ("11 Riders here"), from the same WHO map the rows' "N riders" use.
  Three to a row on a phone too (`#tiles` override in park.html).
- Carter: park and coaster pages otherwise stay as they are ("not much data ... can
  leave a little bit of open space"); "you rank it higher than most" waits for more users.
- The Global tab's three figures use the profile's compact card style.

## Wood fix, add/remove popups, one open row (2026-09-27)

- **Migration 025** sets 48 Steel rows to Wood (Carter approved the "confident" list;
  /edit's type picker defaulted to Steel). Matched on name+park and `type='Steel'`, so
  reruns are no-ops; checked live: all 48 match. Snapshot dry run showed 41 because
  coasters.json is stale. After running it, run the Sync static JSON action.
- **Add asks first.** `CoasterHub.confirmAdd(c, slug)` — "Add X to your credits?" with an
  optional first-ridden date (not in the future) — is what the park page's ring and the
  coaster page's "+ add" call. A date makes it a dated ride (POST /api/rides d=date).
- **Remove from your chip.** On a coaster page your own "You" chip opens
  `CoasterHub.confirmRemove(row, slug, laps)`: it takes the coaster out of the rider's
  ranking FIRST (PUT without it — `creditRanked` would otherwise re-credit it on the next
  save), then DELETE /api/credit, which removes every ride of that row, dated ones too.
- **One open at a time** in every coaster list: /rankings (STATOPEN reset), /credits'
  table, park pages' details, and anything using `openableCoasters` (profile top ten,
  /coasters, manufacturer, location).
- Park pages' opened coaster: "Your ranking #78 of 236" instead of "Your rides", plus the
  grey maker/model counts (`CoasterHub.amongIn(order, byId, c)`, now shared; the grey
  style is inline in coasterFacts so it works on every page).

## One opened-coaster panel everywhere; model page tweaks (2026-09-27)

- Carter: "make this on every page you see coasters ... for consistency". app.js
  `openableCoasters` now shows **Your ranking** (not Your rides), **First ridden**, and
  the grey maker/model counts from the reader's ranking (`amongIn`). The profile still
  passes its own counts and `noRank`.
- /credits' Coasters table dropped its own detail row (`tr.det`, the desktop "dl" of
  hidden columns, and the phone's labelled reveal lines) and uses `openableCoasters`
  too: rows carry `data-cid`, the panel is a `tr.cx`; phone CSS styles `tr.cx`.
- Model page: the you-line reads "You've ridden N · best ranked #9 of 236"; no
  "(5 of 9 known)" after spec ranges; Years built is open-ended ("2011–") when the
  newest is from the last three years or still to come (also on manufacturer pages,
  same `years()`).
- Migration 025 confirmed live (all 48 now Wood); the Sync action was started from
  here via the GitHub connector (`sync-static.yml`, ref main).

## Rankings: Models filter; a shorter header (2026-09-27)

- **Models** pill left of Categories (read-only view): search box + checklist of the
  models in the list with counts (maker(), one per ride), multi-select. Checked models
  show only matching rows with their REAL positions ("Showing 12 of your RMC Hybrid ·
  show all"); a category row stays when any member matches. Edit clears it — dragging
  needs every row. `button.catpill` uses font-family only; `font:inherit` (shorthand)
  had reset the pill's size and weight.
- Header: `--hero-t 26px / --hero-b 18px`, `#hero_h1` one line where it fits
  (clamp 1.9–2.8rem, no max-width), `#hero_p` 6px/14px margins. 540px → 245px tall on
  a computer. Other pages keep the big hero until Carter says otherwise.

## Every text header is the compact one (2026-09-27)

Carter: "make them all the same wherever applicable". account, add, categories,
changes, credits, import, install, log, sitemap and rankings moved from the big hero to
`.hero.compact` (the database pages' header): `--hero-t:30px;--hero-b:20px`, the h1
`.wide` (no max-width, one line where it fits), 8px paragraph margins. style.css (CRLF,
edited in binary) gives `.hero.compact .segsw` and a second paragraph room under the
line. Rankings' page-local header rules were removed in favour of the shared style.
Profile (/user/<slug>) and the home page keep their own hero layouts.

## Moving rides while the Models filter is on (2026-09-27)

Carter's question: dragging Nemesis Inferno below Banshee inside the B&M Inverts view —
what about the rides hidden in between? Option 2, built: the filter now stays on in edit
mode (`#mine.mf`: grips and category arrows hidden). ↑/↓ on a single ride call
`moveFiltered()`: the ride shown next is one bound, the one shown after it the other;
the ride is taken out of ORDER and `hh` runs a head-to-head bounded to the block range
between them (the bounds preset in `hh.cmp` so they are never re-asked). Nothing hidden
in the gap = it just moves. "Just put it after/above …" (`hh_skip`) places it next to
the ride it moved past; Cancel re-inserts it where it was (`hh.restore`). Categories
do not move while filtered.
The filter line reads "Showing 12 of your credits · B&M Inverts, RMC Hybrids" — models
A–Z, always plural.

## Cancel in rankings edit mode (2026-09-27)

Carter: "even in normal edit we don't have cancel we should add that". A **Cancel**
button sits left of Save while editing (hidden read-only, like Save). `snapEdit()` copies
ORDER and CATS when Edit is pressed and again after every successful save (Rank more
saves when its run ends), so Cancel = discard unsaved changes: ORDER and categories go
back, `buildClone()`, dirty/prefsDirty cleared, edit mode left. It also closes an open
head-to-head and stops a Rank more batch.
- Follow-up, same day: dragging works while filtered too (Carter: "every time i start
  dragging something within a model it populates the entire list" — the build before
  8327e62 cleared the filter on Edit). `startFilteredDrag` does not reorder live: the
  shown row under the pointer gets `.over`, and the drop calls `moveFilteredTo(from,
  over)`, the same bounded head-to-head the arrows use (arrows now go through it too).
  Category rows and category members still do not move while filtered.
- And categories move while filtered too (Carter: "let categories move while filtered
  too"): `moveFilteredTo` lifts the whole block, and `hh` places it as a family
  (`mates`, `g` — the card reads "Batman clones · B&M Invert · 8 in your count").
  Skip and Cancel put back all of its rides. Only reordering INSIDE a category (the
  member grips) still waits for the filter to be cleared.

## Footer: the six links only (2026-09-27)

Carter: "change footer to home / coasters / parks / manufacturers / locations / map".
Every footer already had those; the Add new (signed in) and Edit · QC (admin) links that
`footerContrib()` appended are off (the call is commented out in initNav). The pages
still exist at /add, /edit and /qc.

Carter, 2026-09-27, the sitemap: three groups — **Site tools**, **Admin tools** (Edit),
**Other** (/changes, /install, /sitemap). One tag, "signed in", for Log/Import/Add new;
"admin" for Edit. The QC pages are left off the list (they still exist). No hero badge;
the heading is "Sitemap" (one word, everywhere), with the homepage's feedback card
under the hero. Every footer ends "… · Map · Sitemap".
Also: **American spelling in anything a rider reads** ("Favorites", not "Favourites").
A sweep found no other visible British spellings; the comments still have some, which
don't matter.

Carter, 2026-09-27, /manufacturers: **A–Z** (was biggest first), each row "N operating /
N defunct" with its model count under the name. A tap opens the maker's numbers in place
— revised the same evening (Carter: "a full list of models with a count for each one
... two columns ... grey 'x/x' ... don't need to specify between operating and defunct
here"): four stats on top (operating, defunct, years built, you've ridden), a rule, then every model A–Z in two columns (one on a phone), each with a grey ridden/total
(just the total signed out), then "Manufacturer page →", one open at a time; the name on an open row goes to the page.
The row handler is in `index()`; clicks inside the open panel are left to
`openableCoasters` on `#body`, which closes it. On one maker's page the models are **one
list** (`.panel.mlist`, hairlines between) instead of a card per model.

Carter, 2026-09-28: a ride pulled out of its category shows the same fact on the
read-only ranking too — a quiet (not bold) green "↑7" / red "↓3" after the location
(`.pmini`, tooltip is the edit-mode sentence; on a phone, ≤560px, it sits beside the name instead — `.pm` vs `.pd` copies). Edit mode keeps the bold sentence line.

Carter, 2026-09-28: maker/model pages' "In your rankings" rows are one line each
(name, park beside it in grey; the name keeps its width, the park truncates).
The section is now **Rankings** with a **Mine / Global** switch (same words as the
/rankings hero switch — Carter: keep language consistent wherever a UI element is
reused). Mine is your list; Global is every one of the maker's/model's coasters on 2+
riders' lists, by average position (the /rankings master-list arithmetic, rideKey-
deduped), "avg #11 · 2 lists" with "you #20" in grey, plus "N more on only one list."
Default is Mine if you've ranked any of them, else Global (signed-out included).
The tally fetches every rider's ranking, only when Global is first shown.
Same day: coaster tables stack on phones site-wide via `.dtable.stack` in style.css
(`.dsk` wide-only cells, `.ph` phone-only lines) — model pages, a location's coasters,
/coasters.

Carter, 2026-09-28: a model page's Installations table on a phone (≤640px) is two
stacked columns — name over park, status over years ("Closed" / "1997–2024") — because
the Opened and Status columns ran off the right edge. `.mtable`, with `.dsk` cells for
the wide layout and `.ph` lines for the phone. Desktop unchanged.
Then (Carter, 2026-09-28: "show how everyone has them ranked ... same style as
/rankings"): Global rows use the master list's look (revised same day: bare number, coaster over park, "avg #X" in blue over "N lists") on the
right, a chevron — and open in place (one at a time) to a chip per rider with their
position (links to that rider's rankings), then the coaster's facts and "Coaster page →".
Global rows carry `data-gid`, not `data-cid`, so openableCoasters leaves them alone;
`gClick` in manufacturer.html opens them.

Carter, 2026-09-28: dragging with the Models filter on used to light up the row under
your finger (read as "pick a coaster"). `startFilteredDrag` now slides the row between
the shown rows, gaps opening like the unfiltered drag (DOM only; midpoints fixed at
drag start so it doesn't jitter; edge-nudges the page). The drop still goes through
`moveFilteredTo(from, t)`, t = the shown row it passed.

Carter, 2026-09-28, /rankings read-only: a racing pair opens to BOTH sides' stats, each
under its own name (`racingStats`). Inside an open category the rides are full-size dark
names with the parks lined up in a column (`--tw`, the longest name in ch) and each opens
for its stats like a list row (`MSTAT`, one open at a time with `STATOPEN`); the card's
open/close ignores taps inside `.members`.

Carter, 2026-09-28 ("don't like how the model list looks", no specific fix): one maker's
model rows are now name over a grey line ("5 operating · 1 defunct · 1999–2016"), your
ridden/total in grey on the right (as the /manufacturers panel shows it — this brings
back the "x of y" that came out 09-25, now in the x/y form he asked for on 09-27), and a
chevron; hairlines are --line, open row tinted. The link inside reads "Model page →",
matching "Coaster page →" / "Manufacturer page →".

Carter, 2026-09-28, a location's page ("same with these park lists ... make parks /
coasters collapsible with a rankings thing added to the bottom for now like you can do
for models"): the Parks table is now the maker page's model list — park over "N
operating · N defunct" (· state on /location/us), your ridden/total in grey, a chevron —
and each opens to "Park page →" and its coasters (name over model, years, tick). The
separate flat Coasters table is gone (same rides). A Rankings section (Mine / Global) sits
at the bottom. To share it: the list/row/rankings CSS moved from manufacturer.html to
**lists.css** (linked by manufacturer.html and location.html), and the rankings logic to
**`CoasterHub.rankSection(el, coasters, {model})`** in app.js (global tally fetched once
per page, 10 rows then "Show all N", Global rows open to rider chips). A page using it
needs openableCoasters on an ancestor for the Mine rows.

Carter, 2026-09-28: /rankings Global tab's "Master list" is now **"Global list"**, with more room between the model and the lists/avg column.
Same day: "avg #N" goes on top of "N lists" everywhere (Carter: "always avg on top"), and the Global list opens one row at a time on every screen (srowToggles closes the others; scrolls the opened row back under the header if closing one above pulled it up).

Carter, 2026-09-28: "we have so many different types of tables please make all
manufacturer/model/location/park pages have basically the same formatting ... similar
to rankings". Done as ONE coaster row and ONE group row:
- **Coaster row** = the park page's row, which already read like /rankings: tick slot,
  bold name, grey context beside it (park · place on maker/model pages and in rankings
  sections; the model on park/location pages), status + years on the right (status word
  becomes a dot on a phone), context drops under the name on a phone. Shared as
  `CoasterHub.coasterRow(c,{mine,ctx,end})` + `lifeTag(c)` in app.js, `a.crow.std` in
  lists.css. park.html keeps its own <details> row (ticks you can tap, riders count,
  riders inside) but now wraps name+model in `.two` so a phone shows the model under the
  name instead of dropping it.
- **Group row** (a model on a maker's page, a park on a place's page): name, grey detail
  beside it, ridden/total, chevron; coasters inside indented.
- **Link rows** for /manufacturers, /locations and the US page's States: name, grey count,
  "N operating / N defunct" — the tables there are gone.
- The model page's Installations table is now those rows. Rankings (Mine/Global) sits at
  the bottom of every one of these pages. Everything opens one at a time (a capture
  'toggle' listener in app.js for details.mdl; park.html for its details.citem).
Deliberately still tables: /coasters and /parks — they are the sortable, filterable
"browse everything" pages with a changeable number column; rows would lose the sort.
Follow-up the same day (Carter: "some variation is okay but tell me why ... if no good
reason make them all consistent"): the reason given for keeping /coasters and /parks as
tables didn't hold — their sort was already a dropdown, not column headers — so they are
the same rows now (coasters: park · place in grey, status + years, or height/speed when
that's the sort; parks: the /locations link row with a been-there tick and place ·
distance). No page uses .dtable any more. Variation that stays is content, not format:
/rankings leads with the rank and shows the model on the right (the question there is
"where does it rank"), Global rows show avg / lists, and park rows add a riders count
and a tap-to-add tick. On a phone a long name wraps instead of being cut.

Carter, 2026-09-28: profile's Recent visits and /credits' Rides tab "should be the same".
Both are now `CoasterHub.visitRow(...)` rows in a `.mlist.vlist` box: the park(s) bold,
the date in grey beside (under on a phone), "N rides · N coasters" on the right, a
chevron; open, that day's coasters as the site's one coaster row (model in grey — park
instead on a two-park day), "×2" laps and a "NEW" tag for a first-ever ride on the
right, and "N new credits" under them. Each coaster opens its stats (openableCoasters).
The old feed-row (profile) and .day-card (credits) markup for days is gone; credits'
Parks tab still uses the .day cards (not yet converted — asked about).

Carter, 2026-09-28 (item 5): the Global rows in the Rankings section on maker/model/location pages now match /rankings' Global list — model shown, name and park · place side by side on a computer (stacked on a phone).

Carter, 2026-09-28 ("456 sure please make everything more consistent"; 11 "can we fix it?";
6 "no box for now"):
- /credits **Parks** tab → group rows (park; place · visits in grey; ridden/coasters,
  defunct included; chevron), opening lazily to "Park page →" and coaster rows (model
  grey, ×laps, status + years). This replaces the "N operating / N ridden" two-line pair
  from 09-20 with one x/y, the same as every other park list.
- /credits **Coasters** tab → the coaster row, no table. Sorting is the existing dropdown
  (+ "Most rides", "Newest/Oldest credits" when the log has them); the right side shows
  ×rides and status + years, or the sorted value (height/speed/length/first ridden).
  Everything else is in the opened stats.
- **Ranked rows** (the Rankings section on maker/model/location pages): no box, hairlines,
  bare number (no "#"), like /rankings and profile Top ten.
- **/manufacturers opened panel**: the maker's numbers in the coaster-stats label/value
  rows, then its models as link rows (model, operating · defunct · years in grey,
  ridden/total) — the two-column mini list is gone (it was used nowhere else).

**Standing rule, Carter 2026-09-28 ("very important to keep things consistent"):**
wherever a list of coasters appears, **defunct ones sort to the bottom** (then the list's
own order — A–Z, or the chosen sort on /coasters and the /credits Coasters tab), and a
coaster's name is **grey only when it's defunct** — an operating ride you haven't ridden
stays black (the empty tick slot says you haven't). Applied: /coasters, /credits Coasters
/ Parks / Rides tabs, profile Recent visits (maker, model, location and park pages
already did). Exceptions by nature: ranked lists keep rank order. Carter also said the
pickers (/log, /welcome, Rank more's Add coasters) are one-time flows and may keep their
own UI.

Carter, 2026-09-28, the consistency list:
1. "Closed" (a coaster's stats date label, profile's "Closed on this day") vs "Defunct"
   (the status): **left as is for now — come back to it.**
2. **One date format: "Sep 27, 2026"** everywhere. `CoasterHub.mdy()` now returns that
   (name kept so callers follow); it was 9/27/2026 in stats panels and first-ridden.
3. "Ridden" against operating only vs all: left as is. In practice nothing on screen
   uses operating-only any more — the 09-24 "x of x operating" line came out 09-25;
   every x/y includes defunct. (location.html counts().got is operating-only but unused.)
4. Counts written "6 operating · 4 defunct" everywhere (the link rows said "/").
5. Link rows (/manufacturers, /locations + US states, /parks) show **your ridden / all**
   on the right like group rows; the counts moved into the grey line.
6. **A–Z by default** everywhere: /locations, US states, a location's parks, a maker's
   models, /credits Coasters (was Park A–Z; Park A–Z stays an option). Lists with a
   sort menu keep their other options.
7. The ✓ means "ridden" on a coaster, "been there" on /parks — kept.
Same day: /rankings **Add coasters** list now reads like the ranked rows — name, park ·
place in grey beside it (under on a phone), the model on the right (or height / speed
when that's the sort), then Rank / Add; categories keep the tint. Default sort is Name
A–Z (was Tallest first); defunct last. Carter: /welcome and /log are one-time or
task flows and may stay a little different — "not a huge deal".

Carter, 2026-09-28: dragging with the Models filter on "froze — moved one spot" and no
comparison prompt. Cause (by elimination — Chromium can't reproduce it): the new
startFilteredDrag moved the DRAGGED row with insertBefore, and taking a captured
element out of the page makes WebKit drop the pointer, so no more moves and no
pointerup. Now the other rows move around it (the dragged row never leaves the page)
and the move/up listeners are on window, filtered by pointerId. Lesson: in a drag,
never re-parent or re-insert the element holding the pointer.

Carter, 2026-09-28 ("the boxes are funky"): the /rankings control bar — tabs, the Models/Categories pills, Rank more / Edit / Cancel / Save — is one 40px height now, the Models panel sits after Cancel/Save (it used to open between them and split them), and on a phone while editing it lays out as: tabs full width; Models · Categories; Rank more · Cancel · Save on the right.

Same day: the Models panel's checkboxes are drawn as plain squares (appearance:none — iPhone rendered native ones as circles), and opening the panel focuses the search only on a mouse/trackpad device ((hover:hover) and (pointer:fine)), so a phone no longer throws up the keyboard.

Carter, 2026-09-28: /parks rows open in place now (group rows, like a location's parks and the /credits Parks tab) — tick if you've been, place · operating · defunct in grey, ridden/all, chevron; open: "Park page →" and the park's coasters (filled on first open). /locations stays link rows: a place holds parks, not coasters, so it goes to its page.

Carter, 2026-09-28: **no ridden x/y on list rows** ("remove that across the board, we can
fill that space later") — gone from group rows (models, a location's parks, /parks,
/credits Parks) and link rows (/manufacturers, /locations, States, the /manufacturers
panel's models). The chevron holds the right edge. (The tick on a coaster/park row and
the "You've ridden N of M" line in the /manufacturers panel stay.)
Rankings sections: Mine and Global are one two-line shape on a phone — the ride, then
park · place under it — and **Global rows show the ride's site-wide Global-list position**
(globalTally computes `pos`), not 1..N within the section, as Mine shows your own rank.

**Amended, Carter 2026-09-28:** defunct-last applies to **site-wide / database lists only**
(/coasters, /parks, park, model, maker and location pages, and a park's full lineup opened
on /credits' Parks tab). **Your own lists keep their plain order** — /credits Coasters
tab and Rides tab, profile Recent visits, /rankings Add coasters. Grey-only-for-defunct
still applies everywhere.

Carter, 2026-09-28: /rankings Add coasters defaults to **Tallest first** again (his own coasters). Ticking **Search all coasters** switches to a **Most ridden** sort (riders who have ridden it, one per rider, via /api/rides-all, loaded on first use; shown as "N riders" on the right) and turns off the category rows; unticking goes back to Tallest first.

Carter, 2026-09-28, cleanup pass:
- **Cache question answered:** _headers already sends `Cache-Control: no-cache` for
  everything but images, so browsers revalidate app.js/style.css on every load — the
  `?v=` strings don't need bumping. (The "Tallest first" screenshot was his own sort.)
- **Dark mode** checked on every list changed that day — fine.
- **Home rider cards** → one boxed list of slim rows (small avatar, name, @username ·
  credits in grey, "N ranked" on the right). style.css .riderlist/.riderrow rewritten.
- **Dead code removed:** .dtable (+ .ph/.dsk/.stack) and tr.cx/.cxin in style.css;
  credits.html's .day card CSS, the old table CSS and phone table-as-cards CSS, its
  details.day click handler, life() and DESK_HIDE; openableCoasters' <tr> branch;
  duplicate .rk/.mtwo rules in lists.css. ~20KB less, no visual change.
- Visit rows on a phone stack "15 rides" over "13 coasters" so the park keeps its width.

Carter, 2026-09-28, "make it run faster": measured every page's requests (Playwright,
counting /api calls) and cut the repeats.
- **Two new worker endpoints**, each replacing a per-rider loop:
  `/api/rankings-all` (every rider's order; edge-cached 60s like /api/rides-all, dropped
  on writes) — /rankings went 13 ranking requests → 1, a rider's /rankings 14 → 2;
  `/api/coaster-riders?ids=` (who rode, how often, first date) — a coaster page went 14
  rides requests → 1. Both tested in test-rides-api.
- **app.js memoizes for the page's life**: shared() (/api/coasters, /api/parks) keeps the
  resolved answer, not just the in-flight one; fetchRides() per slug; fetchAllRankings().
  Failures aren't kept; **noteWrite() clears all of them** (and globalTally), so a page
  that writes then re-reads still gets fresh data. Parks/rides were loaded twice on maker,
  location and park pages.
- profile.html: /api/follows fetched once (followsOnce), was twice.
- Left: the home page's two activity requests (limit 40 for the site feed, 300 for Friend
  activity) — different questions; could share one later.

Carter, 2026-09-28: home rider rows — **Friends** on a computer are the old card size inside the one list (54px picture, name / @username / credits stacked, ranked count large over a RANKED label); **Top users** stay slim on a computer; on a phone every row is the big stacked shape (48px picture).

**Amended again, Carter 2026-09-28:** defunct-last is ONLY for the coaster lists inside a
maker, model, park or location page (and a park opened on /parks or /credits Parks).
/coasters keeps defunct mixed in, in whatever order the sort says.

Carter, 2026-09-28: the rule "a closed row opens on any tap; once open, its name, park and
place go to their pages" now holds on the shared coaster rows too. The grey line's park,
place or model are `<span class="lnk" data-href>` (a row is an `<a>`, nested anchors are
invalid) built by `ctxLinks(c, kind)` — coasterRow takes `ctx:'place'|'park'|'model'`
(or plain text) and `more:` for extra text; openableCoasters and the Global rows follow a
data-href only when the row is open. app.js remembers the parks answer (PARKS_SEEN) for
the region.

Carter, 2026-09-28 ("remove these arrows ... move operating/defunct to the right ... it
feels incomplete"): group rows (models, a place's parks, /parks, /credits Parks) and link
rows (/manufacturers, /locations, States, the /manufacturers panel's models) have **no
chevron**; the grey line keeps only what the thing is (place, years, N models/parks), and
**"N operating · N defunct" sits on the right** (`CoasterHub.countsTag`, stacked on a
phone). Visit rows keep "N rides · N coasters" on the right, also without a chevron.
/parks' hero: "N parks on the site. View them all on the map →".

Carter, 2026-09-28: **Duration on /add** (minutes:seconds like 1:55, or seconds; saved to
`dur` in seconds; anything else is refused with a message). **Laps hidden sitewide until
there's a standard**: no "Laps" in a coaster's stats panel or its page's spec sheet, no
Laps box on /edit (unsent fields aren't touched, so the stored values stay), and profile
distance/inversion totals no longer multiply by laps. The `laps` column and its data are
untouched. Snapshot: 116 coasters carry laps > 1 — 86 at 2 (mostly shuttles: Boomerangs,
Impulses, Accelerator-style launches counted there-and-back), 11 at 3, and a tail of
kiddie/family coasters at 4–16 (multiple circuits per ride). That split is the question
the standard has to answer.

Carter, 2026-09-28: in an opened visit (Recent visits, /credits Rides) a coaster's ×laps sits right after its model in the grey line (coasterRow opts.beside), not on the far right.

Carter, 2026-09-28, "less AI-feeling" pass:
1. **No echo badges.** The pill above a page title that repeats it ("COASTERS" over
   "Coasters") is gone from add, changes, coaster, coasters, import, install, location,
   log, manufacturer, park, parks. Kept where it does something: the rider switcher
   (profile, credits, rankings, map), categories ("Carter's rankings") and account
   (Password reset / Invitation).
2. **No small spaced capitals.** Every label rule that was uppercase + letter-spaced is
   plain case now (section heads, tile/spec labels, form labels, feed dates, the rider
   badge, "ranked"), min .8rem. `.sect` and `.eyebrow` are real headings (1.1rem/800,
   body colour). Eyebrows that sat on top of an h2 were removed. Kept in caps: status
   words (OPERATING/DEFUNCT/CLOSING SOON), the NEW tag, /edit and /qc.
4. (Reverted the same day — Carter: "put the arrows back". The list below is what was removed and is now back.) Arrows only on a section's main next step. Dropped from the repeated in-row links
   ("Coaster page", "Park page", "Model page", "Manufacturer page"), profile's header links,
   the map popup, rankings cards, "United States". Kept: See all credits, All activity,
   Contact us, View them all on the map, log/import prompts, pager.
8. Numbers bigger — tried, then **reverted** the same day (Carter: "not necessary").
Pending: 3 (taglines — asked which), 6/9 (mockups), 7 (fonts — suggested). 10 left as is.

Carter, 2026-09-28: Top users on a computer now match Friends (full-size rows) — the big rider-row rules are scoped to .riderlist, not #friends.

Carter, 2026-09-28, #6 settled after mockups: every page's hero is a **band with a coaster
track and a train of yellow lights along the rail** (inline SVG data-URI in style.css
`.hero`). **Dark mode = near-black blue** (#060b15 band; the whole dark theme moved from
graphite to navy: --bg #0a0f1a, --panel #131b29, --well/--veil/--hm0 to match). **Light mode
= a lighter teal band** (#3d9fc0). Both fade into the page over their last 30px
(`.hero::after`, hero bottom padding +30px), and the old hero colours wash the page
body very faintly (body background radial gradients from --hero1/--hero2, lowered).
The hero redefines --fg/--muted/--accent2/--line/--panel/... so every child reads on it.
Font unchanged (Carter: "the font's okay"). Rejected along the way: flat, plain teal band,
ride-sign yellow, ticket.
Revised the same day (Carter: "no lights in day mode and take away the fade ... a light
color where text is still black"): **day = pale teal band #dcf0f4, black text, the track
in thin teal lines, no lights; no fade in either mode.** Night keeps the lit track.
Same day: the track keeps to the right ~62% and the lower 55% of the band (phones: a low strip, 26% tall) so it stays clear of titles.

Carter, 2026-09-28 ("the overlap looks bad ... make it feel like a park skyline"): the
track is replaced by a **park skyline** — a wooden coaster with lattice, a B&M hyper, a
drop tower and a SkyScreamer — standing on the band's floor at the right, clear of the
title. Files: **skyline-day.svg** (teal line art) and **skyline-night.svg** (white lines,
yellow light strings on the tracks, red aircraft lights on the towers), drawn by
`tools/make-skyline.py`. Sized auto × min(150px,80%) on compact heroes, 190px on home
(whose subtitle wraps at 28em to stay clear); a 58px strip under the text on phones
(band gets +50px bottom padding there); none on the profile (its band has a right
column). Bump `?v=` in style.css when the SVGs change (svg is cached a week).
Revised the same day to Carter's references: the skyline is now an **RMC-style hybrid**
(straight lift, beyond-vertical drop, big stall hill, dense bent-and-ledger wood
structure — Zadra / Steel Vengeance), a **B&M hyper in side profile** (Diamondback:
straight lift, long steep drop, shrinking camelbacks on splayed legs), an **S&S triple
tower** (three lattice masts, rings, pointed cap and spire) and the **SkyScreamer**.
No other coasters, no single drop tower. Same 150px height everywhere now (home too).
Regenerate with `python3 tools/make-skyline.py .` and bump `?v=` (now 3).
Then (Carter: "a drop, one airtime hill, maybe a turnaround") the hyper lost its three
camelbacks: lift, drop, **one big airtime hill**, then a side-on turnaround that climbs,
banks round and heads back behind the hill.

**Redrawn again the same night (v4), from Carter's photos** — "the first two versions are
rough". Now, left to right: a wooden coaster with **Texas Giant's lift and drop** (straight
35-degree lift, tight rounded crest, ~75-degree curved drop, gridded bents/ledgers/braces);
a B&M hyper with **Shambhala's three hills** after the drop (40-degree lift); and Cedar
Point's **Power Tower** (masts under a rounded crown), **Wicked Twister** (two twisted
ribbon spikes on lattice supports, the U between) and **WindSeeker** (tallest, flared
canopy). Heights roughly to scale. A low treeline hides where the tracks run off.
How it is drawn, so it stays smooth: each coaster is a height FUNCTION of x — a lift line
laid tangent onto a cos^2 bump (whose far side is the drop), plus a bump per hill — then
blurred with a Gaussian whose width grows at the crests. Hand-placed bezier handles were
what made v2/v3 wobble and overshoot; don't go back to them.
Sizing (style.css): the image is ~4.2:1, pinned to the CONTENT column's right edge
(`right max(24px,calc(50vw - 516px))` — a percentage there is a share of the leftover
space, which is why the old rule hugged the viewport edge instead), and its height is
`min(138px,80%,max(58px,calc(30vw - 182px)))` so the wooden crest always lands right of the
home subtitle. Compact heroes cap the h1 at `calc(100% - 380px)` from 900px up so a long
park name wraps before the rides (`.hero.compact h1.wide` too — `.hero h1.wide{max-width:none}`
otherwise wins). `?v=4`.
Then Carter: "add Ferris wheel if there's space" — the Giant Wheel sits between the hyper's
last hill and Power Tower (16 spokes, hanging gondolas, A-frame legs; lit rim and spokes at
night). The picture got wider (868x200, ~4.34:1), so the height rule became
`min(132px,80%,max(58px,calc(28.6vw - 174px)))` to keep the wooden crest clear of the home
subtitle. If the picture's width changes again, redo that sum: the wooden crest sits ~19%
in from the left and must land right of the subtitle's end. `?v=5`.

**v6, 2026-09-29 — pared back to one photo, still a WIP.** Carter: the versions "still
just look okay"; "for now just do this from a side view (basically this photo exactly) with
the Ferris wheel then drop tower/swings to the right". The photo is Magnum XL-200 at sunset.
Now: that coaster alone — a 33-degree lift laid tangent onto a parabola (measured off the
photo: 0.00205/px curvature) whose far side is the drop, seven steel box towers at the
photo's column positions with open sky between (ledgers every 34 units, an X in every
panel), a railed platform and mast on top, a train just over the crest — then a Ferris
wheel, Power Tower and WindSeeker. The treeline rises into a wooded hill under the drop,
as in the photo; it is one group with group `opacity`, so overlapping crowns do not stack
darker. The wooden coaster, Shambhala hyper and Wicked Twister are gone from the picture
(commit 5554345 has them). Picture is 650x200 (3.25:1); height rule
`min(150px,80%,max(58px,calc(30.7vw - 167px)))`, compact h1 cap `calc(100% - 300px)`.
`?v=6`.
Then (v7) Carter on the drop: "make it straighten out to that steepness 1/4 of the way
down then go straight. The bottom 1/3 should be the pullout so it's almost flat but not
quite coming up to the Ferris wheel." The drop is now built from its SLOPE, span by span:
an ease from flat to 66 degrees (starting at the crest's own curvature, ending with none)
that loses a quarter of the coaster's height; a straight run; a smoothstep pullout over
the bottom third down to a slope of 0.07; a short run-out that tucks into a clump of trees
short of the wheel. The drop-side towers are placed from those span ends (X1..X3), and
cap beams follow the track column to column.
Then: the swing tower is thick and solid, and the drop tower's cars are opaque. Solid parts
use ONE opaque colour — the line colour at its opacity pre-blended over the band (`bg` is
passed into build()) — because a translucent fill lets the lines behind show through, which
is exactly what Carter did not want. They are painted in place (`F`), not with a weight group.
Then (v9) Carter: "make the top of the drop wider angle and the bottom of the drop also
wider. And don't flatten then go down again — just a gradual recovery to say -5 degrees,
not quite zero, where it disappears off the bottom of the page." So: the curve off the crest
now takes 36% of the height (radius about 18 units, was 12), a short straight, then a 72-unit
smoothstep pullout from 66 degrees to 5 degrees that ends exactly at the picture's bottom edge
(y=H), short of the wheel. No run-out and no tree clump. A second low tree rise sits under
the lift ("hill in the back is good, maybe a second under the lift").
Then (v10), from a close-up of Magnum's structure: "make the truss continuous but typically
only every other column has the cross beams. And at the top of the hill there's two together
that do. And the lateral braces go the entire way." So the seven separate towers are gone:
one truss of columns every 15 units along the whole ride, ledgers every 17 units running
the full length, X-braces in every other bay counted outward from the crest column, and
both bays either side of the crest braced. Pullout lengthened 72 -> 88 ("a little bigger").

**Day band is a sky now (2026-09-29, Carter picked option D of four).** A vertical
gradient #bfdcf6 -> #e4f1fc (fallback colour #d3e8f9), replacing the flat teal #dcf0f4 —
"the fade" he rejected before was a fade to WHITE below the band; this stays inside it.
It is a second background layer under the skyline, so the light rules give two values
for background-size/position (and the phone rule its own two, !important, to beat the
generic phone one). The profile band has no skyline, so it gets the gradient alone with
its own !important size/position — without that the phone rule's "auto 72px" sized the
gradient to a strip. The skyline's solid parts are pre-blended against #d8eafa (make-skyline.py
`bg=`); change that if the sky changes.

**Home page after the impeccable critique (2026-10-01, Carter: "All issues", "1 could be good").**
Score 24/40; snapshot in `.impeccable/critique/` (untracked). Done:
- Signed in, the hero is YOUR count (`#heroyou`): "562 credits." big, rides · ranked, "Last: <park> ·
  <date>" from your log, and Log a day / Rank more. The slogan stays for visitors.
- Rider rows (CoasterHub.riderRow, home and /users): a rider with 0 ranked shows CREDITS as the big
  number instead of "0 ranked". Top users is still sorted by ranked (Carter kept his Sep 24 call).
- One heading style on home ("Recent changes" is an eyebrow like the rest); links read "All activity →",
  "All users →", "All changes →". Top users has its heading signed out too.
- Empty Friend activity hides itself (changes-feed.js `onEmpty`). Feed day headings use "Sep 28, 2026".
- Rider-facing error copy; shorter search placeholder; tab-bar labels .7rem (were 10.9px).
Left alone on purpose: pinch-zoom is disabled deliberately (app.js nozoom); Top users still repeats
friends (it is a leaderboard); the header search and the hub search both stay.

**Coaster page reworked (2026-10-01, Carter: "these are so plain", picked ideas 1-4).**
- Type · maker · model as one line under the status (`#kind`), linked.
- Numbers as one strip (`.stats`/`.stat1`): height, speed, length, inversions, ride time. A yellow flag
  ("#4 tallest") ONLY when the coaster is top 10 among operating coasters on the site for that number;
  Carter said no "taller than x%". Defunct coasters get no flags.
- Rankings section: on how many lists, average place, yours, and a chip per rider (#pos of N).
- Riders chips carry the rider's picture (or initial), most rides first.
- "More <model>" (5) and "More at <park>" (6), operating first, with links to the model and park pages.
  ("More at <park>" had been removed 2026-09-26; Carter asked for it back.)
- Same look elsewhere: the shared `.tiles` (park, maker, model, location, /users) are now one joined
  strip too, numbers still in the accent blue. welcome.html keeps its separate cards.

**Coaster page, second pass from its critique (25/40; Carter: "All issues", Global rank first, chip behind ⋯).**
- `#youline` under the type line: "Your #2 · 5 rides since 2023", or "Not ridden yet" + a real
  "+ Add to your credits" button (the dashed "You · none" chip is gone).
- Rankings leads with "Global #N of M" (same tally as /rankings: by ride, 2+ lists, best average),
  then list count and average; your own chip left out (it is in your line). Hidden when you are the
  only list and it has no Global place.
- Your rider chip opens your count like anyone's; "⋯" on it opens "+1 ride" and "Remove from my
  credits". Tap-to-remove (Carter, 2026-09-27) is gone at his call.
- More lists: operating first, then the ones you have not ridden, then A–Z; headers show the total.
- Defunct coasters: stat numbers grey, no top-10 flags. Model shown without the maker repeated
  ("Intamin · Giga"). List-row status word .7rem (was 10.9px). Old .spec CSS and helpers removed.

**Coaster-page touches carried to park, maker, model and location pages (2026-10-01, Carter: "yes on all").**
Shared in app.js: `riderFace(slug,name)` (picture or initial, `.rface` in lists.css), `needFirst(mine)`
(operating, then ones you have not ridden, then A–Z), `foldList(el,n)` ("Show all N" / "Show fewer").
- youStrip (the grey "you" bar): "You've ridden 19 of 23 · best ranked #2 of 236", or "Not been yet".
- rankSection: Global tab first and the default; "you #N" in the accent, also on phones (under the
  average); opened Global rows' chips have pictures and put You first.
- Park: riders chips (opened coaster and "Riders who have been here") with pictures and You first;
  the coaster list re-sorts need-first once your ticks load, then folds at 12. park.html now loads
  lists.css.
- Location parks/states, maker models, model installations: need-first inside, fold at 10 (12 for
  states). A maker page opened at a model (#hash) does not fold.
- Your chip: accent outline on a computer, plain white like everyone's on a phone.

**Park page after its critique (25/40; Carter: do 2 and 3, NOT the "of 20 operating" totals; keep
defunct at the bottom; "all issues" otherwise).**
- Each ride's Global place ("#12 Global") beside its model (CoasterHub.globalTally, now exported).
  Signed out, the list sorts by Global place (operating first) so the headline rides lead; signed in
  it stays operating → ones you need → A–Z. Signed out also gets "Keep your own count of this park —
  Start your count →".
- Phone: names wrap instead of "Cedar Creek Mi…"; rider counts grey (orange is defunct only); add
  ring's tap area wider; a failed add shows a red "!" instead of only a tooltip.
- "Show N more" is a full-width button now, everywhere foldList is used (and the coaster page's More lists).
- No "0 Defunct" box; the Riders-here box is drawn from the start (no reflow). Status word .7rem.
  Duplicate toggle listener removed. Opened-row facts capped at 760px wide.
- Left as is: "OPERATING" on every desktop row and region in both hero and crumbs (site-wide conventions).

**Park list: Global column and sortable headers (2026-10-02, Carter: "1 and 2 where you can click column
headers"; keep OPERATING/DEFUNCT words).** On a computer, Global (#N, "–" when none), Status, Opened and
Riders sit in fixed-width slots under small header buttons (`#colhead`); a phone keeps the stacked row
with "#N Global" under the model and gets one "Sort" row. Sorts: Coaster A–Z, Global best first, Status
operating first, Opened newest first, Riders most first; a second click reverses. Defunct stays at the
bottom for every sort but Status. The choice is remembered (localStorage `ch_parksort`); with none,
signed in keeps operating → need → A–Z and signed out starts on Global. After a sort the first 12 show
(`refold`).
Same day, later: **no "ones you need first" anywhere** (Carter: "dont show not ridden at the top sort
all operating by name by default"). Park list defaults to Coaster A–Z for everyone (a saved column
sort still wins); needFirst() now just means operating → A–Z; the coaster page's More lists too.
Then taken back: **no Global column or sort headers on the park page** (Carter, 2026-10-02: "makes it
too complicated"). The list is operating A–Z, defunct last; each ride's Global place sits beside its
model as "#12" in the accent with "Global" in grey.


## The database pages share one template (2026-10-02)

From the /impeccable critique of park / manufacturer / model / location / coaster (Carter: "make them
consistent. I guess coasters will be a little different"). The order on the four list pages is:
hero (name, then `CoasterHub.kindLine`: "Park · Ohio, US", "Model · B&M", "State · United States",
"Manufacturer", "Country"; coaster: "Coaster · Cedar Point") → crumbs (`placeTrail` for places, so
a park reads Locations › United States › Ohio like Ohio's own page; hidden on a phone, where the
kind line carries the parent) → the you line → three tiles (`.tiles.row3`: Operating · Defunct only
when > 0 · one of Riders here / Models / Years built / Parks) → the main list → Rankings
(`rankSection`, `fold:5`) → Riders (park and coaster only).
- **One coaster row:** park.html's own `details.citem` row is gone; every list is `coasterRow`,
  opening in place (`openableCoasters`, whose `opts.more(c)` adds the park's former names and
  riders under the facts). The park keeps its "#12 Global" and "5 riders" as `beside`/`end`.
- **The add ring is on every page** (`coasterRow` `add:true`, handled once in app.js, capture
  phase): park, location, manufacturer, model, the coaster page's More lists.
- **"You've ridden 16 of 20 · 4 to go"** is out of what still runs (all of it when none does);
  group rows say "16/20 ridden" the same way (`riddenOf`).
- Folds: main lists 10, secondary lists (rankings, the coaster page's More) 5.
- Left out on purpose: Riders on manufacturer/model/location (clutter, and it needs everyone's
  rides), chevrons on group rows (Carter, 2026-09-28: no chevrons).

## Layout changes Carter approved from the critiques (2026-10-02)
- **Home:** the Global card is a top 5 on a phone (`fold`), top 10 wider. Top users still lists people
  you follow (Carter: "keep people you follow though").
- **Explore:** Parks and Coasters as two big cards, then Makers · Locations · Map small, then Riders
  (suggestions under it). The Users card is gone; "All N riders →" sits on the Riders heading.
- **/log:** one search box. Coasters come up in the park box's popup under the parks; picking one
  opens its park with the ride brought into view (`pickCoaster`). The old `#search` input is hidden,
  not removed — `currentList()` still reads it. A day that already has rides shows one line
  (`#dayline`, phones) instead of opening the basket panel.
- **Profile:** Change password / Sign out are in an Account menu under the bio (profile-edit.js),
  no longer moved beside the count on a phone. **Trial** of one header: Credits and Map open with
  `CoasterHub.riderHead` (picture, name, @username, "562 coasters. 45 ranked."); the map gets it in
  a band with the Overview · Credits · Map tabs, so they no longer vanish there. Overview keeps its
  fuller hero. Carter: "try it, not sure how it would look" — ask how it lands before going further.
- Not taken: credits as the main number on rider rows (his Sep 24 ranked-first sort stays).
- 2026-10-03: the "You've both ridden N · M of theirs you haven't" line on other riders' profiles
  is gone (Carter: "remove the thing about credit overlap"). Don't bring it back unasked.

## Global score replaces the average position (2026-10-05)

Carter: "How to change rankings so they're weighted based on number of riders?"
then, on seeing Voltron fall out of the top 25, "don't think voltron should be
penalized so much ... they all LOVED it", and chose the "very light" pull.
`globalScores()` in app.js is now the only Global arithmetic (rankings.html's
Global tab and its "Global #" cells, rankSection on home/park/maker/location,
and the coaster page all read `CoasterHub.globalTally()`):
- each ranked ride scores 100*(1-(pos-1)/credits) — against the rider's
  CREDITS, so 100 ranked out of 800 credits scores as their top 100 (Carter's idea);
- a rider weighs sqrt(credits), capped at 20;
- a ride's score is the weighted mean pulled toward the site-wide mean as if
  0.25 of an average rider also ranked it (the "very light" pull: Voltron on 3
  lists ~#4 on 2026-10-05 data; strong pull 3.0 dropped it out of the top 25);
- each ride's lowest scores are dropped first — 1 from 5+ lists, then
  floor(n/10): 2 from 20+, 3 from 30+ (Carter, same day:
  Steel Vengeance on 13 lists sat #8 over two #17/#30 placings; now #3);
- 2+ lists still required for a Global place. Shown as "97.5" (one decimal).

## Trip planner, Compare, Among friends (2026-10-17)

Carter picked three of the "fun features" ideas: 4 (trip planner), 6 (head to
head) and "maybe 7" (records among friends). None touches the Worker or D1;
all three are client pages over endpoints that already existed.

- **/trip** (`trip.html`). Stops are park names; the trip lives in the URL
  (`?p=<park-slug>,...&with=<slug>`) and in localStorage `ch_trip`, so a link is
  the whole plan. "New" = operating and not ridden **by rideKey**, so a
  relocated ride you got at its old park is not new. "Worth adding nearby" is
  any park within 200 miles (straight line) of a stop — or of you, after "Parks
  near me" — with something new, most new first. "Shortest order" is
  nearest-neighbour from the first stop, not a real route solver. The map's park
  popup links in with `/trip?add=<slug>`, which appends to the saved trip.
- **/compare** (`compare.html`), `?a=&b=` (a defaults to you; `?with=` is b).
  Reads `/api/rides-all` and `/api/rankings-all`. Agreement % is the same
  pairwise measure as the "You agree on" line on /rankings. Records show raw
  values on purpose — Carter, 2026-10-17: "want to spot errors that way too"
  (Raton Loco's 1,377 inversions is how one was found). No sanity caps. Linked from
  Explore, the sitemap, a Compare button on someone else's profile, and the
  agreement line on another rider's rankings.
- **Among friends** on a profile (`mountAmong` in profile.html). "Friends" =
  who that rider follows. "Rode first" only counts when every friend who has the
  ride has a dated log entry later than this rider's; an undated one makes it
  unknowable, so it is left out rather than guessed.

**/trip second pass (same day).** Carter: more than one friend, easier
reordering with distances "on the side", a map to see and edit the trip, and
something new instead of the parks / credits / miles tiles. Now: riders are
chips (you + any number of friends, `?with=a,b`); stops are a timeline with the
number and the leg distance on a left rail and a drag handle (pointer events,
window listeners, `behavior:'instant'` edge scroll); a Leaflet map (same Esri
tiles and OSM fallback as /map) shows every park — yellow if new to anyone
riding, grey if not — with numbered stops joined by a dashed line, and its
popups add, remove and move stops. Leaflet stops clicks inside popups from
reaching the page, so popup buttons are wired on `popupopen`. The tiles became
"After this trip": each rider's count now -> after, "+N", a "Hits 600" pill
when a hundred (a 25 under 100) is crossed, and the tallest new rides.

## Backups (2026-10-17)

Carter: "we need backups". `.github/workflows/backup.yml` runs nightly (08:17
UTC) and on demand: `wrangler d1 export coasterhub --remote` (the WHOLE database,
accounts and all) plus every profile picture (fetched from /avatars/<key> using
/api/users' keys) into the PRIVATE repo crblanchard/coasterhub-backups. Never
into this repo — it is public and the export has emails and password hashes.
The backups repo's git history is the archive; its README says how to restore.
It refuses to overwrite a good backup with an export that has no tables, no
rows, or under 100 KB. Needs secrets CLOUDFLARE_API_TOKEN (D1 Edit),
CLOUDFLARE_ACCOUNT_ID and BACKUP_TOKEN (fine-grained, that repo only, Contents
read/write). First line of defence is still D1 Time Travel (30 days).
`main` here is meant to be protected against force-pushes and deletion
(Carter, in GitHub settings), so no session can rewrite history.

## Relocations: found by rule, answered in /edit (2026-10-17)

Carter: "how to do relocated rides? ... trying to think about how to best
identify them". A relocated ride keeps its hardware, so the rule (in the
Worker's GET /api/admin/relocations) is: same manu AND model, one row closed
and the other opened at a different park within 4 years of that closing,
height within 3% and length within 3% when both have one. Run on the live
data it found Pandemonium/Joker (already linked) plus eight real moves, all
linked by 045 — nobody had ridden both halves of any, so no count moved.
/edit's **Relocations** tab lists what the rule proposes: "Same ride — link
them" is the existing POST /api/same-ride (home = the later row), "Not the
same" writes relocation_skipped (046) so the pair never comes back. It cannot
see rides with no height, moves to parks not in D1, or rebuilt rides — for
those, link from RCDB's "Relocations" line when Carter sends the page.

**The rule is wrong for mass-produced models (same day).** 045 linked
Zoomerang (Alabama Adventure) to Six Flags St. Louis's Boomerang; RCDB says
Zoomerang became Recoil at Wonderla Hyderabad. Every Vekoma Boomerang is
116.5 ft / 935 ft, so identical numbers prove nothing there. 048 unlinked it.
The triage now returns `twins` (rows sharing manu, model and height) and /edit
warns "check RCDB" when there are more than two. Of 045's other links,
Jet Star (Beech Bend) -> Tig'rr (Indiana Beach) is the one not yet confirmed
against RCDB.

## iPhone and Android apps: the plan, waiting on Carter's Apple account (2026-10-29)

Carter wants Coaster Hub in the App Store and Google Play, looking the same as
the site. Agreed plan — **do not start until Carter says his Apple Developer
login is ready** ("wait until I get the apple login"). The facts the plan
rests on (checked that day) are here.

**The tracker: https://claude.ai/artifact/VQapU5bbnLfA5DK964mun4** — Carter's
step-by-step page (costs, odds, timeline, every step with a tick box). Read it
FIRST when the app work resumes: progress lives in its database, collection
`steps`, one document per step id, `{done, at}` (ArtifactData `list steps`).
Tick Claude's steps the same way (`set`, with `if_version` on an existing
doc). The page source is in that session's scratchpad; to change the page from
a new session, `Artifact read` it and republish to the same URL.

**Shape.** A Capacitor 8 shell loading the live coasterhub.org, so the app IS
the site (WebKit on iPhone, Chromium WebView on Android) and every push to
`main` reaches it with no resubmission. Capacitor 8 targets SDK 36, which
Google requires of new apps since 2026-08-31; it dropped
adjustMarginsForEdgeToEdge for env()/CSS insets, so the phone bar and status
bar need safe-area CSS (the site's viewport meta has no viewport-fit=cover
today). App touches: launch screen, status bar driven natively on the theme
flip (sidesteps the iOS 26 Safari quirk in CLAUDE.md), swipe-back, off-site
links in an in-app browser, Android back button, a real offline screen (an
airplane-mode browser error is the classic 4.2 tell), camera/photo usage
strings for the avatar picker. (/install, which named Android — guideline
2.3.10 — was retired 2026-10-30; it 301s to Home.) Universal Links/App Links + webcredentials so reset emails open the
app and Keychain/Google autofill work (needs /.well-known files on the site).

**No Mac, ever.** The repo is PUBLIC, so GitHub-hosted macOS runners are free
and unlimited. Signing/upload: an App Store Connect **Team** API key (Admin),
which only the Account Holder can request (Users and Access > Integrations >
Request Access; Apple approves case by case, and individual accounts have
mixed reports). An *Individual* key cannot use the provisioning endpoints, so
it cannot do cloud signing. Fallback that still needs no Mac: generate the
key + CSR here with openssl, Carter uploads the CSR on developer.apple.com
(Apple Distribution certificate + App Store profile), p12/profile go in repo
secrets, upload with an app-specific password. Codemagic is a second
fallback. Never suggest a macOS VM. Secrets go straight into GitHub/Cloudflare
settings, never through the chat.

**Required before either store will accept it** (the site has none of these
today): in-app account deletion (Apple 5.1.1(v); Google also wants a web URL
for deletion requests); for profiles/bios/avatars (UGC, Apple 1.2): terms
agreed at sign-up with zero tolerance for abuse, a filter for objectionable
names/bios, report a profile, block a user, reports emailed to Carter, who
must act within 24 hours; /privacy and /terms pages; a reviewer demo login.
Signup is open to anyone (POST /api/auth/signup), so no invite-only issue. No
third-party login, so no Sign in with Apple; no payments or tips, so no IAP.
These touch sign-up and profile pages: show Carter before shipping.

**Push** (the main 4.2 mitigation; not a guarantee on its own): via Firebase
Cloud Messaging for BOTH platforms, sent from the Worker with a service-account
JWT. Not APNs directly: APNs requires HTTP/2, which Worker fetch does not
speak. Carter creates the Firebase project, the APNs .p8 (uploaded to
Firebase), and the service-account JSON as a Worker secret.

**Google Play.** $25 once, personal account, government-ID verification. New
personal accounts must verify a physical Android 10+ phone in the Play Console
app (Carter has an iPhone: borrow one, under a minute), and run a closed test
with 12+ testers opted in for 14 straight days before applying for
production (Google may answer "test more"). The first .aab must be uploaded
by hand in Play Console. Upload key: generated here, kept by Carter as a
secret plus a backup (Play App Signing makes it resettable).

**Other stores: skip.** Samsung Galaxy Store wants a D-U-N-S number for
commercial seller status even for free apps; Amazon's Appstore left non-Amazon
Android devices on 2025-08-20 (Fire tablets only).

**Costs to Carter:** $99/yr Apple (Individual; listing shows his legal name as
seller) + $25 once Google. Everything else is free. Ongoing: renew Apple
yearly, a store update about once a year (Google's target-SDK deadline each
August, Apple's new-Xcode requirement), and the 24-hour report duty.

The app project is a new top-level folder; add it to `.assetsignore`.

## The app-like phone layout (2026-10-30)

Carter approved eight of nine proposals for phones (≤680px; desktop unchanged).
All of it lives in `app.js` `phoneShell()` (called first thing in `initNav`) and
one block at the end of `style.css`:
- `<html>` gets `pg-<page>` and, on pages you went INTO, `detail`. TAB_ROOTS
  are riders/explore/log/rankings/account; your own profile/count drop `detail`
  once /api/auth/me says they are yours.
- Phone header: the brand shows on Home only; `detail` pages get `.navback` (the
  logo's pin turned to point left, `.backmark`, a 44px target; the pin is
  always top-left — the brand on tab pages, minus its wordmark once scrolled; a long `.navtitle` steps down to .86rem before
  its ellipsis)
  (history.back() when the referrer is ours, else the tab's root), and
  `.navtitle` shows the hero h1's text once it scrolls under the bar
  (IntersectionObserver on the `.hero` band — pages redraw their h1 —
  `html.navscrolled`). Whose-page pages say "Your Profile" / "Cole's
  Credits" / "Global Rankings" instead (barTitle: their h1s are stat lines).
- The skyline strip is Home's only on a phone; no footer on a phone.
- confirmAdd/confirmRemove are `.chdlg`/`.chdlg-box` classes now (were inline
  styles) so a phone shows them as bottom sheets; `actionSheet()` is the
  generic one (coaster page ⋯ uses it on phones); the rider menu becomes
  `.rbmenu.sheet` with a `.rbback` shade.
- Tab bar: a tab ALWAYS opens its main page (Carter, 2026-10-30, after per-tab
  memory sent Explore back to a coaster: "it should go back for default").
  Tapping the open tab scrolls to top, then goes to its main page.
- Pull-to-refresh on Home and /changes; `#loading` gets grey `.skel` shapes on
  phones (the words stay for screen readers, and show on desktop; a
  `data-loading` joke line stays visible above the shapes).
- `CoasterHub.haptic()` — Capacitor Haptics in the app, navigator.vibrate on
  Android browsers — fires on every ride added (/log tapped(), confirmAdd).
- **Not done: #3**, moving search into Explore and the theme switch into Me.
  Carter is undecided; a mockup was shown.

## No signal: sw.js and /offline (2026-10-30)

`sw.js` (registered by app.js `offlineSupport()`) is NETWORK-FIRST for every
same-origin GET, keeping a copy of each answer, and uses a copy only when the
network fails or hangs 6s with a copy on hand — so online it can never serve a
stale file (the site's old stale-CSS trap). Not kept: non-GET, admin API, auth
calls except /api/auth/me. `/offline` (offline.html, self-contained, no
style.css/app.js) is what an unvisited page shows with no signal, linking your
saved profile/credits/rankings. `.offpill` says "No signal · showing what this
phone saved". To discard every saved copy, bump `CACHE` in sw.js. In the
Capacitor app, WKWebView only runs service workers for App-Bound Domains
(WKAppBoundDomains = coasterhub.org) — set that, or offline falls back to the
native error.

Also 2026-10-30: swipe a coaster row right (phones) = one ride logged today,
no popup, then a `.chtoast` card with "View your day" (/log?edit=<today>).
`CoasterHub.toast(html)` is the generic card.

Also 2026-10-30, phones: cross-document view transitions (`@view-transition`
in style.css, Safari 18.2+/Chrome 126+, off for reduced motion). Push slides
in from the right; `back` (the pin, or a history traverse) slides away; `tab`
(a tab-bar tap) crossfades — the kind is set in sessionStorage `ch_vt` by
markTransition() and added to the transition's types in a top-level
`pagereveal` listener. header.nav and .tabbar are named so they hold still,
and go solid during a transition (backdrop-filter does not survive the
snapshot). Long-press a coaster row: `rowMenu()` (style A, lifted row +
menu); swipe: `swipeLog()`. Back restores scroll by retrying as the page
grows (`ch_y_<path>`, history.scrollRestoration = manual).

Rides logged with no signal (2026-10-30): /log's Save and swipe-to-log put
the POST /api/rides body in localStorage `ch_outbox` when `isNetErr` (offline
or a fetch TypeError); `flushOutbox()` sends it on load and on `online`
(drops on 4xx, keeps on 5xx) and toasts "Sent N rides…". `.offpill` shows
"N rides waiting to send". Only adds queue; editing/deleting a day needs a
connection.

Theme (2026-10-30): light/dark ALWAYS follows the phone (prefers-color-scheme,
live via a matchMedia listener). The top-bar toggle is gone and app.js clears
any old `ch_theme`. Every page's inline head script sets data-theme="light"
from matchMedia alone. /edit still has its own toggle (admin, desktop) — it
does not persist across site pages any more, since app.js clears the key.

### Delete my account (2026-10-30, App Store Part 1)

Both stores reject an app that lets you sign up but not delete the account.
`POST /api/account/delete` takes the password again, refuses admin accounts
(403 — Carter's own account can't vanish by a mis-tap), and deletes the
account, its sessions and resets, then every row keyed to the rider's slug
(rides, rankings, categories, prefs, follows both ways, invites, aliases,
activity, users) and the R2 avatar. Statements run one at a time and skip only
"no such table", so an older database without follows/categories still works.
UI: "Delete account" (red) in the profile's Account menu opens a panel with
plain words and the password box; success lands on `/?deleted=1`, which
toasts and cleans the URL. Tested in test-rides-api.mjs. Still to do for
Part 1: report/block, name+bio filter, terms at sign-up, /terms and /privacy,
a deletion-request web page for Google Play.

### Report, block, name filter, terms (2026-10-30, App Store Part 1)

- **Migration 084** (`reports`, `blocks`). Until it runs, `/api/auth/me` says
  `blocked: null`, profile.html then shows no ⋯ button, and both endpoints 503
  naming the file.
- **⋯ on somebody else's profile** (top right, where your own page has
  Account): Report → pick a reason (name/picture, bio, spam, harassment, other)
  → `POST /api/report/:slug`, emailed to every `is_admin` account via Resend
  after the answer. Block → `POST /api/block/:slug` removes follows both ways;
  follows between the two are then refused (403). Unblock from the line under
  the bio, or the ⋯.
- **What a block hides, for the blocker:** their rows in the activity feed
  (changes-feed.js, Home and /changes) and their entry on /users. Client-side,
  from `/api/auth/me`'s `blocked` list.
- **Name/bio filter** `rude()` in worker.js: whole-word list plus a few
  run-together ones. Checked against every coaster, park, maker and model
  name, and every live rider: no false hits. Applies to signup names and
  usernames, renames and bios. Don't add mild words ("hell", "ass"): coaster
  names have them.
- **/terms and /privacy**: plain pages in the how-rankings-work layout,
  linked from every footer, the sitemap, and a line under Create account and
  Claim it ("By creating an account you agree…"). The terms promise reports
  are looked at within 24 hours, which Apple requires. Privacy has the
  deletion steps (Google Play wants a public URL for that: /privacy).
  Contact on both is coasterhubofficial@gmail.com (Carter, 2026-10-30: the
  coasterhub.org address isn't set up to receive mail).

### Light/dark toggle back on desktop only (2026-10-30)

Carter: "can you readd dark mode toggle to desktop only not mobile". Above
680px the top bar has the sun/moon again and its choice is stored in
`ch_theme` (picking the device's own setting forgets it). At phone width the
toggle is hidden (style.css) and `ch_theme` is never read — not by app.js's
readTheme nor by the head script on every page — so a phone always follows
the device, and so will the app.

### The app project exists (2026-10-30)

Carter paid for both developer accounts (Apple pending approval; Google needs
the Android-phone check and ID). He said "let's start on as much app store
stuff as we can do now. android will be later because finding 12 people with
them will be hard" — so iPhone first, Android not added yet.

- `app/` — Capacitor 8.6 shell, `server.url` https://coasterhub.org,
  `errorPath` offline.html, UA suffix `CoasterHubApp`. Read `app/README.md`.
  iOS: iPhone only (TARGETED_DEVICE_FAMILY 1), portrait only,
  `WKAppBoundDomains` coasterhub.org (+ limitsNavigationsToAppBoundDomains)
  because WKWebView runs service workers only for app-bound domains — without
  it the offline logging would not work in the app. Permission strings for
  camera, photos (avatar) and location; ITSAppUsesNonExemptEncryption false.
- Icon/splash: `node tools/render-app-icons.mjs` (needs `npm i --no-save
  playwright-core` at the root; flattens to RGB because Apple rejects alpha).
- Site side: every page has `viewport-fit=cover`; `header.nav` pads by the
  safe-area insets (zero in a browser tab). app.js `appShell()`/`inApp()`/
  `nativePlugin()`: `html.inapp`, StatusBar style set on every applyTheme,
  off-site links open in the Browser plugin sheet.
- `.github/workflows/ios.yml` — `build` (simulator, unsigned, every app/ push)
  and `testflight` (by hand, needs APPLE_TEAM_ID, ASC_KEY_ID, ASC_ISSUER_ID,
  ASC_KEY_P8; cloud signing with a Team key; build number = run number).
  concurrency cancels an in-progress run on a new push to app/.
- `app/STORE-LISTING.md` — name, subtitle, description, keywords, review
  notes, privacy-label answers. Screenshots: take them in the real app on
  TestFlight (the dev copy has no rankings and no map tiles here).
- Not done yet: Android platform, push notifications (needs Firebase),
  Universal Links (needs the Team ID for apple-app-site-association), a
  reviewer demo account (Carter makes it), swipe-back gesture.

### Push notifications (2026-10-30)

Firebase project `coaster-7c2cc` (Carter's). Config files: iOS
`app/ios/App/App/GoogleService-Info.plist` (in the Xcode target's
resources), Android `app/android-config/google-services.json` (for when the
Android platform is added). Not secrets: they identify the app.

- App: `@capacitor-firebase/messaging` 8.5 (SPM symlink option in
  capacitor.config.json, per its README), AppDelegate forwards the APNs
  callbacks, `App.entitlements` aps-environment=production,
  UIBackgroundModes remote-notification. Firebase configures itself from the
  plist (the plugin calls FirebaseApp.configure()).
- Server: migration 085 `push_tokens`; `POST/DELETE /api/push/token`;
  `sendPush()` signs a service-account JWT with WebCrypto (RS256), swaps it
  for an OAuth token (cached per isolate) and calls FCM HTTP v1. Dead tokens
  (404/400) are deleted. Needs the Worker secret `FCM_SERVICE_ACCOUNT` (the
  whole service-account JSON); without it nothing is sent.
- What sends: a new follow (to the one followed) and a day logged with a date
  within the last 3 days (to the rider's followers). Fire-and-forget in
  ctx.waitUntil.
- app.js: `pushWire()` on every app page (registers if already allowed,
  opens `data.url` on tap); `askPush()` after a follow and after saving a
  day — never on launch; `pushForget()` in Sign out.
- Still needs: the APNs .p8 uploaded to Firebase (after Apple approves).

### Share, haptics, swipe-back (2026-10-30)

- **Share on profiles only** (Carter: "share button on profiles only not
  coasters"): an icon at the right end of the rider-switcher row
  (`badgeEnd()` in profile.html now owns that row's right side — Share,
  then Account or ⋯). App → Share plugin sheet; browser → navigator.share;
  else copy link + toast.
- **Haptics**: `@capacitor/haptics` installed; app.js `haptic()` already
  preferred it, so taps buzz for real in the app (iOS Safari ignores
  navigator.vibrate).
- **Swipe from the left edge = Back** in the iOS app: `ViewController.swift`
  (CAPBridgeViewController subclass, allowsBackForwardNavigationGestures),
  used by SceneDelegate.

### No slide between views on one level (2026-10-30)

Carter: "don't do the screen slide for my rankings to global rankings and
other things that are visually on the same 'level'". A capture-phase click
listener in app.js marks `ch_vt = "same"` for links inside `.segsw`,
`.navseg` (Mine | Global, in the band or the top bar), `.metabs` (Overview ·
Credits · Map), for your own list ⇄ /rankings, and for the rider switcher;
the arriving page's `pagereveal` then calls `skipTransition()`. Everything
else keeps the push slide; Back keeps the pop.

### Delete account: one more confirm; the sheet Cancel bug (2026-10-30)

Carter asked for "a couple clicks so you don't accidentally do it". Delete
is now Account → Delete account → password → Delete my account → a sheet,
"Delete forever". Found while testing it: `actionSheet()`'s Cancel button
has no data-i, `+null` is 0, so **Cancel ran the first item** in every sheet
(since 688b258, the day sheets arrived: coaster ⋯ on phones, report, block).
Fixed in app.js — Cancel only closes.

**Moved, same day** (Carter: "yes" to the subtler spot): "Delete account" is a
small grey link at the bottom of the Change password form, not an item in
the Account menu. /privacy, /terms and STORE-LISTING.md say so.

### Apple approved; links and passwords (2026-10-30)

Carter's Apple Team ID: **CA3NDC8BLZ** (public; it is in every app). Set as
DEVELOPMENT_TEAM in the Xcode project. APNs key: Sandbox & Production, team
scoped, uploaded to Firebase project coaster-7c2cc (the real one; an empty
`coaster-hub` project also exists by accident and can be deleted).

- worker.js serves `/.well-known/apple-app-site-association` (and the root
  copy): applinks for every path except /api/* and /avatars/*, plus
  webcredentials. Worker-served, not a static file, so it is JSON with no
  redirect.
- App.entitlements: `applinks:coasterhub.org`, `webcredentials:coasterhub.org`.
  The App ID needs **Associated Domains** and **Push Notifications** ticked
  (cloud signing usually adds them; Carter was asked to tick both).
- app.js listens for the App plugin's `appUrlOpen` and goes to that path.

### TestFlight signing: why it is manual (2026-10-30)

Three runs taught this. (1) Automatic signing archives with a DEVELOPMENT
profile, which Apple only makes for a team with a registered device — Carter
has none ("Your team has no devices"). (2) CODE_SIGN_IDENTITY="Apple
Distribution" on the xcodebuild command line also hits Firebase's SPM
targets, which refuse it. (3) The same identity in the App target's Release
config still fails under Automatic ("automatically signed for development").
So `app/ci/signing.py` uses the Team API key to revoke the team's old
Distribution certificates, make a fresh key + certificate, ensure the app ID
has Push + Associated Domains, and make an IOS_APP_STORE profile named
"Coaster Hub App Store CI"; the App target's Release config is Manual with
that profile. Also: every run's xcodebuild pipes into tail, so the workflow
runs bash with pipefail — the first run "passed" without uploading.

### First TestFlight build on Carter's phone (2026-10-30)

- **Black flash between pages**: the web view's own background was the
  fixed dark `backgroundColor`; ViewController.swift now sets a dynamic
  light/dark colour (the site's --bg) on the view, web view and scroll view.
- **Tabs slid**: in the app's WebKit, view-transition *types* did nothing, so
  every navigation got the default push slide. Tab and same-tier changes now
  `skipTransition()`; Back's direction is `html[data-vt="back"]`, set in
  pagereveal, instead of `:active-view-transition-type(back)`.
- **Tab bar sat high**: with a real bottom inset (app / home-screen app) the
  padding is `max(8px, inset - 12px)`.
- **Back flashed on your own pages while they loaded**: `detail` waited for
  /api/auth/me. me() now remembers the slug in localStorage `ch_me`, and
  phoneShell decides the first frame from it (corrected when me() answers).
  Same on the website and in the app (Carter: "make both the same that's
  okay if it's less complex").
- **Slides still misfired, and "No signal" popped up mid-browse** (same
  evening). In the app, every page now adds `@view-transition{navigation:none}`
  (appShell): a navigation animates only if the page being left opts in, so
  this covers taps, redirects and the pin alike; the website keeps its slides.
  "No signal" was Capacitor's `server.errorPath`, which loads for ANY failed
  provisional navigation — a load cancelled by the next tap included —
  removed (needs an app build). The cost: a very first launch with no signal
  shows a blank screen instead of a message.
- **Still slid going to Home/Explore**: the opt-out injected by appShell came
  too late on some pages. Now the head script of every page checks the user
  agent (`CoasterHubApp`, appended by capacitor.config.json) and writes
  `@view-transition{navigation:none}` plus `html.inapp` before anything
  renders; pagereveal also skips in the app. The website is unchanged.
- **Revised the same night** (Carter: "I like the slide when you go back a
  page ... but not when you use the bottom menu bar to go between pages in
  any situation"). The blanket in-app opt-out is gone (the head script only
  marks `html.inapp` now). Instead `markTransition("tab"|"same")` appends
  `@view-transition{navigation:none}` to the page being LEFT at the tap —
  reliable where skipTransition() on the arriving page was not — and
  removes it on a bfcache pageshow. Back and links into pages slide again.
- **"No signal" on Back**: sw.js retries a failed page fetch once before
  falling back to /offline (build 10 still had Capacitor's errorPath too;
  build 11 removed it).

### Speed: tabs should not open on a blank page (2026-10-31)

Carter: "it doesn't feel like a native app when every time you navigate
through the menu bar it pulls up a basically blank page". 1–4 of five ideas
shipped; 5 (tabs that never reload: one document, client-side switching) was
proposed, not started.
1. `_headers`: /app.js, /style.css, /lists.css, /changes-feed.js,
   /profile-edit.js are `public, max-age=31536000, immutable` ("! Cache-Control"
   detaches the /* no-cache). Safe ONLY because every reference carries ?v= —
   keep bumping it (CLAUDE.md), and never link one of these without ?v=.
2. sw.js: any same-origin URL with ?v= is cache-first (older versions of the
   same path are deleted when a new one is saved); /api/coasters, /api/parks,
   /api/summary, /api/rankings-all are stale-while-revalidate unless the
   request is cache:"no-store" (app.js's wroteLately), so your own edits are
   never hidden. Pages and per-rider data stay network-first.
3. app.js `warmTabs()`: once a visit (sessionStorage ch_warm), when idle,
   fetches those four lists so the worker has them before the first tab tap.
4. Home draws your remembered count (localStorage ch_hero, keyed to ch_me)
   instead of flashing the signed-out slogan; cleared on sign-out.
5. **"Last time" snapshots** (Carter: "your profile is still a plain loading
   screen ... maybe populate it with something we think will be right").
   app.js `snapshots(page)` on profile, count (credits) and rankings: on
   pagehide, if `#loading` is hidden, the region between header.nav and
   footer.site is cloned (lists cut to 40 children, canvases and map tiles
   dropped, ≤180 KB) into localStorage `ch_snap2:<path>` (12 kept, index
   `ch_snaps`). Next visit, while `#loading` shows, the copy is laid OVER the
   page (`.snapcopy`, absolute, under the bars) so charts lay out at real
   width underneath, and removed when `#loading` hides (or after 10 s).
   The copy has NO ids (→ data-sid) so "does my button exist yet" checks
   never find it; #id rules are re-emitted as `:is(#snap-x,[data-sid="x"])`
   to keep id specificity. A class-based existence check must skip
   `.snapcopy` (meTabs does) — watch for that in new code.
- **Swipe-to-log only on park pages and Log** (Carter, 2026-10-31): the '+ Log a ride' strip showed through beside Home's top 5. CSS and the touch handler are scoped to html.pg-park / html.pg-log, and the strip is opacity 0 until a row is being dragged. Long-press 'Log a ride today' still works everywhere.
- **Coaster page Rankings grouped by place** (Carter, 2026-10-31: fourteen rider pills 'needs to be consolidated'): coaster.html now uses CoasterHub.whoByPlace, the same '#1 · names' rows as Global's expanded rows (lists.css .wplaces).
- **Rider rows always '<n> ranked'** (Carter, 2026-10-31: 'say zero ranked with credits below like normal'). Reverses the 2026-10-01 rule that put credits in the big number when nothing was ranked; riderRow (Home friends, /users) now always shows ranked big and 'credits / rides' underneath.
- **Suggested for you mixes** (Carter, 2026-10-31, "sure mix that's good"):
  mutual-friend picks take at most 3 of 5, "Joined recently" at least 2 when
  there are that many; either fills the other's gap. Blocked riders excluded.
  Later, with many users: move it to one server endpoint (today the phone
  fetches every followee's follow list).
- **Back lands where you were, consistently** (Carter: "just want it to be
  consistent"): the scroll position is saved under the address at pagehide
  (pages like /manufacturer replaceState their own address after loading,
  and the old key was never found again), and the restore keeps watching for
  1.5 s after landing (up to 6 s) to undo a redraw that knocks it back; any
  touch or wheel stops it.
- **Skyline on Explore and Rankings too, on phones** (Carter, 2026-10-31: 'the pages are basic without it'): 52px tall, bottom-right of the band beside the title or Mine | Global, no extra strip. Home keeps its 72px strip.
- **Explore's small tiles are Map and Near me** (Carter, 2026-10-31: 'parks > coasters / map > near me'). Near me opens /parks?sort=near, which asks for location and sorts by distance. Manufacturers and Locations left Explore; still in search, the sitemap, the footer and every coaster's links.
6. **Per-rider data from the worker too, deduped, started early** (Carter:
   "every time you open a page it shows something freezes for a sec then
   shows actually what you need"). Measured on a simulated phone (150 ms per
   request, CPU ×4): content appeared at 0.5–1.6 s per tab before, 0.4–0.7 s
   after. app.js `onceJSON(path)` asks each of /api/summary, /api/rides-all,
   /api/follows/<slug>, /api/rankings/<slug> once per page (Home asked for
   the summary 4×), without no-store unless wroteLately; exported as
   CoasterHub.follows / rankingsOf and used by index, profile, compare, map,
   trip. initNav starts your own rides, ranking and follows immediately from
   the remembered ch_me instead of after /api/auth/me. sw.js SHARED adds
   rides-all, activity, coaster-riders, park-riders and rides|rankings|
   follows|categories/<slug> (stale-while-revalidate). Reads that precede a
   write (coaster.html's "remove from ranking", welcome) stay no-store.
   Follow, unfollow and block call noteWrite() so the next pages read fresh.
   NOT done: pages (HTML) are still network-first — making them
   stale-while-revalidate would save one more round trip per tap, but every
   deploy would then show one page view late, which would confuse testing.
- **Map stops at the tab bar on phones** (Carter, 2026-10-31: summary card hidden behind the bar). map.html's body is border-box with padding = the bar's height (60px of tabs + its bottom padding); the general body padding now follows the lowered bar (66px + the same max()).
- **Global rankings: no Personal lists section** (Carter, 2026-10-31). #cards is kept, hidden, so its filler code is untouched.

### Notifications, as decided 2026-10-31

1. **Someone follows you** — at once (unchanged).
2. **Morning recap** instead of a push per logged day (Carter: people "open
   it multiple times in a day and add rides"; "I like the next day thing";
   "always 8-9am pacific so 11-12pm eastern" — no per-rider time zones, "so
   we're not unnecessarily collecting information"). worker.js
   `dailyRecap`, run by `scheduled()` from the cron `*/15 * * * *`
   (wrangler.jsonc): between 8 and 10 am Pacific, each follower gets one
   "Yesterday on Coaster Hub" listing friends' rides in the previous 24 h
   (days dated >2 days back excluded) at a minute 8:00–8:59 hashed from
   slug+date; `recaps` (migration 087) records the Pacific date sent.
   Without 087 it sends once at the 8:00 run.
3. **Milestones** — `pushMilestone` after a logged day: crossing 100, 250,
   500, 750, 1,000 and every 250 after, to the rider's followers.
4. **Everything, to the admins only** ("every time anyone does anything
   please notify me only") — `recordActivity` → `pushAdmins` via the
   request's ctx (AsyncLocalStorage `REQ`, nodejs_compat): every new feed row
   plus every report; a ranking burst is one row, so one push; an admin's own
   actions are skipped.
7. Weekly digest — "maaaaybe but wait for now". Not built.
- **/api/push/test** (admins, GET): sends a test to your own phones and returns each step — secret present, project, Google sign-in, FCM's answer per phone — after a reviewer follow sent nothing. sendPush/fcmAuth now console.error FCM's refusals (Workers observability).
- **FCM_SERVICE_ACCOUNT paste damage**: the first paste did not parse. worker.js readServiceAccount forgives a BOM, spaces, curly quotes, surrounding quotes and real line breaks inside private_key; a truncated paste still fails. /api/push/test reports the pasted value's length, first 12 and last 6 characters, and whether private_key/client_email are present.
- **/api/follows out of the service worker's saved copies** (Carter, 2026-10-31: Follow button missing on a profile's first open until reload). Its answer carries the viewer (me, you); still deduped per page and prefetched, but network-first.
- **Search on phones opens without the slide-up** (Carter, 2026-10-31: blank white screen, search bar gone, app and Safari). The box is focused at once; focusing an input mid-animation made iOS scroll to follow it, leaving the bar above the screen. .srchbar also pads by safe-area-inset-top for the app.
- **Where a page opens** (Carter, 2026-10-31: 'some stuff should be saved where you're at ... some shouldn't'): Back restores your spot everywhere; a same-level switch (Mine | Global, Overview · Credits · Map, the rider switcher — markTransition('same')) restores that view's last spot (sessionStorage ch_vt_last); tab-bar taps and links into pages start at the top.
- **Back on the iPhone landed at the top (rankings → coaster → Back)**, not reproducible in Chromium. Back is now recognised three ways (Navigation Timing type, performance.navigation.type === 2, and a sessionStorage ch_back note the pin leaves for the page it returns to), and a page restored from the back/forward cache (pageshow persisted) is put back at its saved spot if it comes back elsewhere.
- **Swipe-back strip**: WKWebView.underPageBackgroundColor set to the same light/dark --bg (it painted light grey behind a swipe when it had no snapshot of the previous page). App build needed.
- **Profile map never zooms closer than zoom 8** (Carter, 2026-10-31: one park filled the map with a car park), and its line reads '1 park across 1 U.S. state and 1 country'.
- **Profile map: city names, no tile grid** (Carter, 2026-10-31). The /map city labeller (map-cities.json, biggest first, never over a disc or another name) is copied into profile.html's map. style.css: `.leaflet-container img.leaflet-tile{mix-blend-mode:normal}` — Leaflet 1.9's plus-lighter double-adds overlapping tile edges at fractional display scales (Windows 125%), drawing a bright grid — and a tile-grey .leaflet-container background (#3a3a3a / light #e4e4e2), on /map too.

## Sign-up spam guards (2026-11-02)

A rider signed up as `/user/shaheershaikh86-gmail-com`: iOS autofilled his email
into the username box (it was `autocomplete="username"`). Carter: strip the
`-gmail-com` (done by hand in D1, no alias, no activity row) and "make it so
people can't do email there". Then "yes 12" to the spam ideas:

- **Usernames can't be emails.** `slugProblem(env, slug, self, raw)` refuses an
  `@` in the raw text and, after slugify, a trailing `-gmail-com`-style provider
  (`EMAILISH`). All three username paths pass the raw text. The username inputs
  on /account and /welcome are `autocomplete="off"` now.
- **3 sign-ups an hour per address** (`SIGNUPS_PER_HOUR`), migration 120
  (`signups`, a hash of CF-Connecting-IP, never the address; pruned after a
  day). No table or no address (local) means no limit.
- **Cloudflare Turnstile**, built and OFF. It turns on only when BOTH
  `TURNSTILE_SITEKEY` and `TURNSTILE_SECRET` are set on the Worker (Cloudflare
  dashboard → Turnstile → add site coasterhub.org, managed mode; then
  `npx wrangler secret put TURNSTILE_SITEKEY` and `... TURNSTILE_SECRET`).
  `/api/auth/config` hands the page the site key; `CoasterHub.humanCheck(box)`
  draws the widget. If Cloudflare's verifier is unreachable the sign-up is let
  through (the rate limit still stands). Tests: "Sign-up spam guards".

## /log cleanup (2026-11-02)

Carter: "log a day is still messy on mobile ... concept is good it's just a
little complicated to look at". Agreed list (1, 2, 4, 5, 6 yes; 3 my call):
- **One + per row**: `.stepper.zero` hides − and the count until the first ride.
- **Compact top**: the date is a chip beside the title (`#daychip`, a
  transparent `<input type=date>` over it; `showDay()` writes its label;
  `showPicker()` on desktop). Once a park is picked the search and its buttons
  collapse to `.parkline` ("📍 Cedar Point · change"; `.setup.chosen`,
  `.picking` while re-searching). The panel heading says "23 coasters".
- **Save bar is the summary** (3): on a phone the basket panel is `.quiet`
  while only rides are staged; tapping the bar's left half opens it as a sheet
  (`openSheet`). After a save, while editing a day, or with a day notice it
  shows inline as before.
- **Closed rides** fold under `details.closedfold`; "Operating" flags are gone
  and "Defunct" shows only when searching across parks.
- **Add a coaster / Add a park** are links under the list; their forms open
  there and scroll into view.
- **Logging for** shows only when an admin picks someone else, from
  "Log for someone else →" at the bottom (`showRiderLine`).
- Then (same day): **/log only writes to your own count, admins included**
  (Carter: "make it so I can't log for other people. don't accidentally want
  to"). `fillRiders` locks the rider to ME for every signed-in account; the
  rider line never shows with an account. The API still lets an admin write
  for others (import, /edit) — only this page stopped offering it.

## /admin dashboard (2026-11-03)

Carter: "maybe a full private dashboard with site info but start with that" (who
was last on). `admin.html` → coasterhub.org/admin, fed by `GET /api/admin/overview`
(admin accounts only — the `/api/admin/` gate covers GETs). It lists every rider
with last active, credits, ranked, last ride and join date, plus site totals and
active today / week / month. No emails in the payload on purpose.

`accounts.seen` now means LAST ACTIVE, not last password sign-in: `currentAccount`
bumps it at most once an hour on any signed-in request. Before this, a weeks-long
session left it frozen at the sign-in (Patrick "last on" Oct 14 while using the app
daily). New dashboard panels go on the same page and the same endpoint.

**Sign-in notifications (2026-11-03).** Carter: "give me people logged in
notifications too. Just like the activity ones to me only." Two kinds, both
through `pushAdmins` (admins only, never their own): "<name> signed in" on every
password sign-in, and "<name> is on Coaster Hub" when a signed-in rider comes
back after more than 3 hours away (`COMEBACK_MS`, checked inside the hourly
`seen` bump in `currentAccount`). A brand-new account (seen NULL) sends nothing
extra — "joined" already covered it.

## Global score guards scale with the site (2026-11-04)

Carter asked whether the "pull toward the middle" auto-scales from 20 to 200
rankers; it did not (m was a fixed quarter of a typical list, and the cut-off a
fixed 2 lists). Now, in `globalScores`:
- `MIN` lists for a Global place = max(2, ceil(lists / 20)) — 2 until 40 lists.
  Now (2026-12-04, Carter): `2 + floor(lists / 50)` — 3 at 50-99 lists, 4 at 100.
- `m` = max(0.25, median lists-per-placed-ride / 16) × mean list weight. On
  2026-11-04 the median was 4, so m is exactly what it was; checked old vs new
  on real lists: zero rows changed.
The "2+" wording on /rankings and Home reads `globalTally().min`.

## parks.travel (2026-11-05, migration 130)

"No coordinates" used to BE the travelling-fair flag. It is a column now:
`parks.travel` = 1 for the 32 fairs/operators, 0 for real parks. `getParks`
sends it, `CoasterHub.traveling()` reads it (falling back to the old rule only
when the field is absent). A new travelling show added through /edit gets
travel NULL → not a fair until someone sets it to 1 in D1; /edit has no toggle
for it yet. Parks on GUESSED coordinates are listed in missing-parks.md —
Carter will send real ones.

**Stat fill-ins don't go on /changes (2026-11-05).** Carter, on filling in
Cosmic Rewind and Steel Curtain: "they don't need /changes additions." Filling
blank stats/maker on an existing coaster writes no coaster_edited row. New
coasters (coaster_added), renames and relocation links still do.

**Under construction (2026-11-06).** Carter: future openings should read
"Under construction" in yellow, like "Closing soon", and "by default change all
of them on june 1 from opening soon to operating" when only the year is known.
`markClosing` in app.js sets `c.building` when the opening day is still ahead
(`openingDay`: full date as given, month → the 1st, year → June 1);
`CoasterHub.UNDER_CONSTRUCTION` is the yellow tag, used by lifeTag, coaster.html
and log.html, and the facts say "Opening". Counts (e.g. "N operating") still
include them.

## Lost credits, parks ranked, find-in-list, Global filter (2026-11-17)

- **Lost credits** (profile.html `#sec_lost`, folds under More stats): every ride the rider has
  done whose row has `closed` <= today, one per ride key, newest loss first. "Moved, now at X"
  when the ride's home row still runs at another park; a ride also ridden somewhere it still
  runs is not lost. Twelve rows, then "and N more".
- **Parks ranked** (`CoasterHub.parkRanks(rank, byId)` in app.js): a ride at #r of N is worth
  1-(r-1)/N; a park scores best ride x1 + second x0.5 + third x0.25. Carter wanted it NOT
  prominent: a small "See parks ranked" link under a list (5+ ranked, read-only) opens
  `#parks` in place of the list (rankings.html `parksWire`); park pages add "your #3 park of
  41" to the you line. rankings.html has `<base href="/">`, so a bare `href="#parks"` went to
  the HOME page — the link's href is set to the full path in JS. Any new in-page hash link
  there needs the same.
- **Find in this list** (`#fq`, lists of 15+): rides on the model filter (`mfOn`/`mfMatch`
  now include `FQ`), so a found ride still drags in edit mode via moveFiltered.
- **Global: All / Ridden / Not ridden** (`#gfilt`, signed in only): hides rows by the reader's
  own ride keys; Global numbers are not renumbered.
- **Not built: "you rank it X higher than average" (item 7).** Agreed method: renumber the
  Global list over only the rides on YOUR list, then compare your place with that one (raw
  Global # vs your # is meaningless when Global has 1,000 and you rank 200). Carter liked it
  but not the wording. **Dropped for now (2026-11-17):** "those are all confusing ... people
  can work it out on their own because they see global rankings". Rejected wordings: "Others
  put it 38 spots higher", "You #100 · Others #62", "38 below the crowd". Don't re-pitch
  unless he asks.
- **Everyone's lists** sidebar: Carter said not needed.


## Open dataset beside the RCDB one (2026-11-18, migration 187)

Carter wants to move off RCDB-derived data eventually, without swapping yet:
"keep all rcdb stats for now ... generate a parallel dataset using wikidata and
all other open source sources." Wikidata copying from RCDB is fine with him;
**storing RCDB IDs is not** (Wikidata P2751 is never read into our tables).
Fair/travelling coasters (parks.travel=1) never came from RCDB and count as open.

- `open_links (coaster_id, source, ref, method)`: one row per coaster per open
  source (ref = Wikidata Q-id). `open_facts (coaster_id, field, value, prec,
  source, ref, cites_rcdb)`: values in our units (ft, mph, s), never written
  into `coasters`. `cites_rcdb=1` when the Wikidata statement's reference is RCDB.
- Built by `tools/open-data/`: `wikidata-pull.sh` (SPARQL, CSVs in
  `wikidata/`), `match-wikidata.py` (name + park label, or coords within 3 km;
  ambiguous ones dropped), `build-sql.py` (writes migration 187). Re-run all
  three to refresh; 187 deletes the wikidata rows and re-inserts.
- First pull: 882 of 2,068 coasters linked, 2,357 facts. Wikidata has no
  inversions or models.
- `/api/open-coverage` + unlisted `/sources` page is the tracker Carter asked
  for: coasters open vs RCDB-only, and per field current vs open, agree/differ/new.
- Next sources to try: OSM (Overpass, flaky here), Coasterpedia (has a licence
  page), Wikipedia infoboxes. Ultimate Rollercoaster has no published terms:
  treat as not openly licensed.
- **Raw layer (migration 188), same day.** Carter: "want to build a database that
  has EVERYTHING wiki includes even if it might not be right. Want to filter
  through instead of drop data". `wd_items`, `wd_props`, `wd_claims` (every
  statement on every roller coaster item, 13,668 of them; P2751 RCDB ID excluded)
  and `wd_matches` (status `linked` or `ambiguous`; ambiguous candidates are kept,
  not dropped). Park owners Wikidata lists as makers (Six Flags, Cedar Fair,
  Disney...) are kept too; a real maker still wins in open_facts.
  `build-raw-sql.py` writes 188. Load big open-data files with the
  **Load open dataset into D1** Action (`open-data.yml`, dispatch with the file
  path); it only accepts `migrations/NNN-open-data-*.sql` that touch open_*/wd_*.
- **Side by side + weekly refresh, same day.** Carter wants this parallel and
  quiet for now ("push in a week or so when it's better"), so the /changes site
  update for /sources was taken back off. `/open-compare` (unlisted, linked from
  /sources, data from `/api/open-compare`) shows each coaster's site value over
  the Wikidata one per field, filters for differs / new / RCDB-only / unsure,
  and lists the Wikidata coasters not on the site. `open-data.yml` now also runs
  Mondays (or by hand with the file box empty): re-pulls Wikidata, re-matches,
  regenerates 187/188, commits only if more than the retrieved date changed,
  and loads both into D1. It matches against the repo's coasters.json, so a
  stale snapshot means new coasters match a week late.
- **Coasterpedia + OSM + picks (migrations 189/190), same day.** Carter asked for
  Coasterpedia, OSM and Ultimate Rollercoaster, with every stat saying where it
  came from and mismatches surfaced for him to choose. Coasterpedia
  (CC BY-SA 4.0): `coasterpedia-pull.py` reads every `Infobox roller coaster`
  through the MediaWiki API (4,340 pages; units default metric, per its
  Module:Infobox/coaster). OSM (ODbL): `osm-pull.sh`, attraction=roller_coaster
  via Overpass, mirrors tried in turn; the sandbox could not get an answer, so
  its first pull happens in the GitHub job. `match-sources.py` matches both
  (same rules as Wikidata) and `build-sources-sql.py` writes 189: open_items /
  open_raw / open_matches (every record and field, unfiltered) plus
  open_links / open_facts per source. First pass: Coasterpedia linked 1,564
  coasters, agreeing ~95% with the site. `open_choices` (190) holds picks
  made on /open-compare (POST /api/open-choice, admins); a pick whose
  source later changes value comes back as a mismatch. Model names are shown
  but never queued as mismatches (each source names models differently).
  **Ultimate Rollercoaster was NOT added**: no published terms or licence, so
  copying it is the same problem as RCDB. Ask them for permission first.
- **Cleanup table (/open-cleanup, /api/open-cleanup), same day.** Per coaster:
  open source or not (fair rides count as open), stats on the site vs from open
  sources (h/s/l/inv/dur), and riders, counting every location of a relocated
  ride. A removal candidate is any coaster with no open source that nobody has
  ridden, operating OR closed: Carter does not want RCDB to be how a coaster got
  on the site at all. About 252 live (100 operating, 152 closed). Read only;
  deleting them is a separate step he has to OK.
- **The review dashboard (/open-review, migrations 191/192), same day.**
  Carter: "just want a dashboard where I can look at coasters and approve/push
  new things to the new database ... don't remove them just flag them", and
  "don't want pushes to go instantly just want to create a list of
  changes/secondary database until it's in good shape. then at once flip to the
  new database and store rcdb as a backup-only". So: nothing on /open-review
  touches `coasters` or anything the live site reads. Tabs:
  - Suggested matches (`open_suggestions`, from `suggest-matches.py`): near
    names at the park or within 5 km, former names, OSM tagged with an already
    linked Wikidata item, the strict matcher's ambiguous ones. Approving
    copies the record's stats from `open_record_facts` into open_links /
    open_facts at once.
  - To add (`open_adds`): open-source coasters at our parks (exact park name
    within 30 km and same country, or within 2 km) matching none of ours,
    grouped across sources. OSM-only ones are often mislabelled flumes.
  - Flagged for removal: the /open-cleanup candidates; Keep / Leave out.
  - Decided: every `open_reviews` row, with Undo.
  The weekly job exports open_reviews to `tools/open-data/reviews.json` before
  matching (and refuses to run without it), so decisions survive refreshes.
  **The switch itself is not built yet**: when Carter says the new dataset is
  ready, it becomes the data the site reads and the RCDB-derived values are
  kept as a backup only. Ask him how before building it.
- **Cutover dashboard (/open-cutover, /api/open-readiness), 2026-11-19.**
  Every coaster in one bucket, as the switch would treat it: ready (open
  source, every current stat covered by an open value or a pick, nothing
  pending), verify (would lose stats / mismatch / suggestion pending),
  ridden (no open source but someone has ridden it, any location of a
  relocation; lists who, with Copy list, because Carter sources these by hand
  so nobody's list changes), unridden (flagged). A per-field "would be lost"
  table, and "keep current" on a row writes `open_choices` source 'site' for
  each field no source has. First live-ish numbers (dev snapshot): 916 ready,
  774 verify, 70 ridden-no-match (152 credits), 308 unridden.
- **Models always carry over** (Carter, 2026-11-19: "let's keep models in all
  instances because a lot of those were manual from me anyways"). `OPEN_KEEP`
  in worker.js: a kept field never counts as lost and never blocks "ready";
  the switch must copy it from the current data. ~92 coasters moved to ready.
- **/cutover is the one page now (2026-11-19).** It replaced /sources,
  /open-compare, /open-cleanup, /open-review and /open-cutover (all 301 to it,
  in _redirects and tools/dev-server.mjs); their GET endpoints became one,
  `/api/cutover` (`getCutover`). The POSTs stay: /api/open-review (one decision,
  or `{many: [...]}` for "Approve all near-certain") and /api/open-choice.
  A tracker of four categories, each done/total, built to only go up:
  1. Going in: coasters with an open source, a fair ride, or kept by hand;
     done = no manual mismatch and no pending suggestion.
  2. Changes to check: suggested links; total = pending + already decided, so
     decided ones never drop out after a refresh regenerates open_suggestions.
  3. Mismatches: `openMismatchState` settles by rule (2+ open sources agree ->
     theirs; one source within 15% / same year -> keep the site's) or by pick;
     the rest are manual. Maker aliases (`OPEN_MAKER_SAME`: Maurer
     Söhne/Rides/AG, S&S/Sansei, RMC, PTC, Miler, Arrow Development/Huss/
     Dynamics per Carter...) and 2-letter typos agree.
  4. No open source: the fixed starting list `open_launch_baseline` (193; 124
     ridden coasters on 2026-11-19); done = gained a source or kept by hand.
  Carter's policies: stats no open source has carry over unverified (not
  blank); models always carry over; unridden no-source coasters are left out
  at the switch unless kept. Totals can grow when an approval brings in new
  values that disagree; that is new information, not lost progress.
  "To add" (open_adds, 562) is not on the page: growth for after launch.
  **After the switch (Carter, 2026-11-19):** the weekly job should hand him a
  list of what is new since the last run (new suggested links, new coasters
  the sources have at our parks, new mismatches, values that changed) to
  approve or not. Not built yet: build it with the switch.
- **"manual" is the source for current values, never RCDB (2026-11-19).**
  Carter: "for the 'site now' values when i choose them please still link to
  wikidata/coasterpedia as necessary. for those specifically 'manual' can be a
  fine entry. just don't want to link to rcdb". A "Site now" pick or "keep
  current" stores open_choices.source = 'manual' (the 6 older 'site' rows were
  updated); stats no open source has also go in as manual. Links to Wikidata /
  Coasterpedia are untouched by picks. /cutover's Going in tab filters "Has
  manual values" for his clean-up after launch.
  **Names are settled in step 5 of /cutover** (Carter, 2026-11-19: "before i
  push make a final step where i look at old name and new name if something
  was linked and i can choose"). Listed: linked coasters whose source name
  differs from ours. Not listed: same name once squashed, a leading "The",
  or a source name ours already contains (racing sides like "YoY - Chill",
  "(Old)", years). Picks are open_choices field 'name': source 'manual' for
  ours kept or typed, else the source whose name was taken. Unpicked names
  keep ours at the switch.
- **Bringing in Coasterpedia in bulk (2026-11-19).** Carter wants everything
  Coasterpedia has eventually, closed coasters included (this overrides the
  "skip closed last century" rule for these imports), traditional parks
  before travelling fairs ("fairs will be so much tougher to quantify and
  track"). Pass 1 = New coasters on /sources/review: tick boxes (on by default
  unless the name isn't in Latin script, which needs an English name typed
  first, or only OSM has it), "Add all ticked" posts in batches of 20.
  Filters: parks operating/under construction (default, no fairs), fairs, closed,
  status unknown (German Wikipedia gives no status; never counted as
  operating). addOpenCoaster now sets a model only when the source's matches one
  of Carter's existing model names for that manufacturer, else none. Watch for
  codenames: "Project Purple" and Bakunawa are one ride. Pass 2 = New parks in
  bulk: a tick per park card (on by default when it has a pin, a region and
  a Latin-script name not already a park here; filter "Ready", 492 of 886 on
  day one), card edits and coaster ticks remembered while the page is open,
  "Add all ticked parks" posts one park at a time. Pass 3 = closed coasters.
- **New parks on /sources/review (2026-11-19)**: suggest-matches.py groups
  open-source coasters (not Wikidata alone) at parks not on the site into
  `open_new_parks` (191): park name, average coordinates, region (Coasterpedia
  country/state as "State, US" or the country), coasters with their refs.
  Same-name parks split by distance (30 km). Only parks with a coaster
  operating or being built; "standing but not operating" counts as closed
  (Carter's rule: operating or closed, nothing between). Carter: "let me check
  before they go up" - every card is editable (name, region, lat/lon, which
  coasters) and nothing is created until he presses Add (POST
  /api/cutover/apply kind 'addpark', which inserts the park then each ticked
  coaster via addOpenCoaster with a coaster_added row; 'noaddpark' leaves it
  out for good, open_reviews kind 'park', ref = k). First run: 886 parks,
  1,486 coasters. No park_added activity kind exists; the coaster rows carry it.
- **Wikipedia joined as a source (2026-11-19)**: `tools/open-data/wikipedia-pull.py`
  reads every `Infobox roller coaster` (en) and `Infobox Achterbahn` (de)
  through the API as sources `enwiki` / `dewiki` (ref = article title), between
  Coasterpedia and Wikidata in OPEN_SOURCE_ORDER. Wikimedia throttles
  anonymous clients, so the User-Agent is "CoasterHubBot/1.0
  (https://coasterhub.org)" (Carter approved naming the site; no email), and
  the sandbox's shared IP still got throttled: the pull runs fine in the
  Monday GitHub job. First pass: en 888 articles / 684 coasters linked, de 807
  / 558; about 400 blank stats they can fill (mostly ride times) and 86 new
  coasters they report (36 operating or under construction, e.g. Bakunawa).
  English infoboxes carry `rcdb_number`; it is dropped like every RCDB key.
  ThemeParks.wiki was added and removed the same day ("it doesn't have that
  much"); api.themeparks.wiki is still on the environment's host list.
- **/sources is public again (2026-11-19)**: what each source is, its licence
  (Coasterpedia CC BY-SA and OSM ODbL need visible credit; this page gives
  it), and live counts from `/api/sources` (coaster_sources by source and
  field). In the sitemap only, not the footer (Carter: "don't want to really
  promote it anywhere else yet"). Carter wants the 'manual'
  values linked to official park pages later: that needs a ref per value
  (coaster_sources.ref is there for it). The weekly review moved from /cutover
  to **/sources/review** (sources-review.html; /cutover and the older
  addresses 301 there).
- **/cutover after the switch = "Coaster data", the weekly review page
  (2026-11-19).** `/api/cutover/review` (`getPostLaunch`) lists: gaps (a live
  stat blank that an open source has), changed (the best open source
  disagrees with a live value it did not supply), new matches (pending
  suggestions; approving uses /api/open-review as before), new coasters
  (open_adds at our parks; "Add to the site" creates the row from
  open_record_facts, Coasterpedia first, with open_links, coaster_sources and a
  coaster_added activity row), and needs a source (live coasters with stats
  blank and no open value, most-ridden first). Approvals go to POST
  /api/cutover/apply and WRITE TO THE LIVE coasters; "skip"/"keep site" is
  remembered in open_reviews kind 'value' (ref = field|value), so a value only
  returns if the source changes it. The Monday open-data refresh fills these
  lists: that is the "new things to review each week" Carter asked for. The
  Switch panel and the pre-switch steps are gone from the page (the switch
  endpoints still exist and refuse to run twice). /changes: 193 rows about
  retired coasters removed (197), backed up in activity_retired_backup.
- **THE SWITCH RAN 2026-11-19 ~02:40 UTC**, from the `cutover.yml` Action
  (export live D1 -> tools/cutover-run.mjs runs the real Worker's switch on a
  copy and records its writes -> wrangler applies them; backup tables first).
  A full backup went to the private backups repo just before. Result: 2,067 ->
  1,861 coasters (206 retired), 483 -> 450 parks (33 hidden), 39 renamed
  (Tonnerre de Zeus and Psyke Underground skipped: the new name was taken at
  the park), 13,041 coaster_sources rows, 0 orphaned rides or rankings.
- **THE SWITCH (built 2026-11-19).** /cutover's "Switch the site to the new
  dataset" panel: Preview (POST /api/cutover/switch {dry:true}) then Switch
  now (typed SWITCH). `runCutover` refuses a second run once
  `coasters_rcdb_backup` exists; `migrations/194-cutover-restore.sql` undoes it.
  Carter's rules, in his words where he gave them: removed = no open source,
  nobody has ridden it, not kept (22 alpine/mountain coasters kept: "Keep all
  the alpine/mountain coasters"); RCDB-only stats go BLANK ("start using rcdb
  as a backup to see what rides have no stats") for height, speed, length,
  inversions, duration, maker, exact opening date; model, steel/wood, closing
  date and yr stay (blanking closing dates would make closed rides look open);
  a value already agreeing with an open source within 5% stays as written;
  parks left empty are hidden (deleted, in parks_rcdb_backup). Renames add a
  coaster_aliases row with note 'cutover'. Provenance of every live value is
  in `coaster_sources (coaster_id, field, source, ref)`. No per-coaster
  activity rows (hundreds would bury /changes); one site update instead.
  After it runs: start Sync static JSON, and the weekly open-data job keeps
  going. The "new things to review each week" list is still to build.
- **RCDB IDs hide in URLs and tags.** Wikidata's "described at URL" (P973) held
  45 rcdb.com/NNNN.htm links, and some OSM coasters carry `rcdb_id` /
  `ref:rcdb` tags; all were removed (D1 rows deleted 2026-11-18) and every
  pull/builder now drops any key or value mentioning RCDB. Grep the generated
  files for `rcdb` after changing a puller: only the `cites_rcdb` column name
  should match.

### New parks, same-name parks, pins, closed coasters (2026-11-19)

- **477 new parks / 832 coasters** went in through `add-new-parks.yml`
  (confirm ADD): the real Worker against a live export on the runner, its
  writes applied with wrangler. `spec` input sends hand-made apply bodies
  instead (`tools/open-data/split-198.json`); `closed: yes` adds closed
  coasters (only with a closing date) and closed-only parks.
- **Same-name parks are "Name (Town)"** (Carter: "Oriental Heritage (city
  name)"). 198 split Oriental Heritage x5 and Fantawild Adventure x3.
  suggest-matches now names any new park whose name is taken, or shared by
  two new ones, that way (`source_park` keeps the source's name).
- **Bug, fixed in 199:** one coaster card could hold two pages from ONE
  source (two parks of one name, or Butterfly 1993 + 2022 at one park), and
  addOpenCoaster read the first page's stats. suggest-matches never merges
  same-source pages now, and splits same-name parks by Coasterpedia's
  location (towns compared loosely; coordinates on both sides decide alone).
- **Parks we have** match only when nothing says they're elsewhere (country,
  30 km): the old loose match dropped ~160 live coasters at other parks
  called "Central Park"/"Luna Park". Coasterpedia location "Travelling" is a
  showman: fairs pass, not a park.
- **Pins:** `tools/open-data/park-pins.py` (in open-data.yml, 45-minute
  budget, cached in `park-pins.json`): the town from Nominatim as an anchor,
  then the park's Wikidata P625 within 50 km, then OSM's park, else the town
  as an ESTIMATE (`how: town`; add-new-parks prints them for
  missing-parks.md). UA "CoasterHubBot/1.0 (https://coasterhub.org)", 1 req/s.
- add-new-parks skips a new park within 2 km of one we have (likely an old
  name, e.g. Marriott's Great America) and lists it.
- **Closed pass done (2026-11-19 evening):** add-new-parks closed=yes added
  562 parks / 808 coasters (1,504 parks, 3,615 coasters after). 203 cleaned
  up: one park under two source names (Sea World / Sea World (Australia)
  etc.), old names of our parks (Marriott's Great America), a showman.
  Checks worth re-running after any big add: new parks within 1.2 km of
  another; coasters whose source coordinates are 15+ km from the pin; a
  park whose coasters' Coasterpedia locations disagree (202's comments).
  add-new-parks now also skips a same-name park within 30 km and holds a
  chain park with no town in its name. open-data.yml's commit uses
  `-X theirs` after a run lost its pins to a rebase conflict.

## Home redesign, round one (2026-11-20)

Carter: "the entire site lacks personality ... more color" (critique in
`.impeccable/critique/2026-11-20T17-54-12Z__index-html.md`). Chosen direction
"Track Paint + Lights", then narrowed: **two paints only, steel and wood**
("not that many colors it will get complicated"). Home only so far:
- `--steel` / `--wood` (+ `-tint`) tokens, defined in index.html for now;
  move to style.css when another page uses them.
- **Archivo** (SIL OFL, `fonts/`, width + weight axes) for headlines and big
  numbers only, via `--display`; body stays system-ui.
- Painted skylines `skyline-paint-day/night.svg` from `tools/make-skyline.py`
  (now takes per-ride `paint` / `bulbs`; the plain day/night files come out
  byte-identical). Day sky is a late-afternoon gradient.
- The collection bar is ONE solid line (Carter rejected the crosstie version).
- Feed rows carry `data-k` (event kind) so pages can color icons.
- Carter wants every design change shown as screenshots before it goes to
  main ("please suggest things before you push"); previews go to the session
  branch only. The day/night toggle stays.
- **Round two, live 2026-11-20:** the font, `--steel`/`--wood`/`--display` and
  the painted sky moved into style.css (every page's band; a band with
  `.herotop` or `.rh-count` keeps the sky without the skyline, which would sit
  under the count). Home: friend tiles (last activity from
  `/api/activity?riders=1`), Last park day ticket, On this day, next-milestone
  line (25s under 100, 50s under 1,000, then 100s), rank card while fewer than
  10 are ranked; Global top N always shown. Coaster page: steel/wood edge,
  You card with **Log this ride** (`/log?c=<id>` opens Log on that park with the
  row flashed), stat cards with bars/gauge against the site's record holder
  (inversion icons cut by Carter). `fetchRides` swaps `.user` for the display
  name. Profile Collection section was built and CUT (milestone order within a
  day is not stored). Saved hero key is `ch_hero2`.
- Carter, 2026-11-21, on the coaster page's steel-teal numbers and You card:
  "I love this green good design language". The steel/wood paint is the
  direction to extend; the coaster You card's rank label is "of N".
- **No alpine slides** (Carter, 2026-11-21): trough sleds, not coasters. 213
  removed the twelve named "Alpine Slide" (and eleven parks left empty);
  suggest-matches skips any record named alpine slide. Alpine/mountain
  COASTERS on rails stay. Note for deletions: a coaster has riders if it is in
  `rides` OR `rankings`; check both.

## One design language (2026-11-21)
- **Titles keep their full stops** ("610 credits.", "Log a day.", "Your rankings."). Carter had them removed for feeling like AI, then asked for them back the next day (2026-11-22). Don't touch them without asking.
- **Rankings header:** Mine | Global sits top-right on the badge's row and Edit goes under the bar, so the header is one row shorter (Carter, 2026-11-22: "too tall").
- **One switch:** every segmented control (`div.seg`, `div.modesw`, `.rsw`, `.hero .segsw`) is the same oval pill, defined once at the end of `style.css`. Don't give a page its own `.seg` look again. Underline tabs are only for the profile's Overview / Credits / Map.
- **One section heading:** `.sect`, `h2.sec` and the other section heads share Home's display-face size (end of `style.css`).
- **Skyline on every band**, phones included (52px). A band with a subtitle grows a 40px strip. Excluded: Log (the day chip stands there) and a rider's own header (`.herotop`, where the buttons are).

## Data rules settled 2026-11-24
- **No coaster without enough information to show.** A source that says defunct/removed/SBNO
  but gives no closing date: the coaster is not added (worker `openClosedNoDate` guards every
  add path in the weekly review; 222 removed 40 that got in). Source records stay in
  open_items/open_raw; reviews are marked "reject: no closing date".
- **Removed as not coasters:** alpine slides (213), Alpine Slide Corp./LLC (218), Wiegand
  "Summer Toboggan Run" (227). Mountain/alpine coasters on rails STAY (Carter: "leave them").
- **Pre-2000 closures stay if anything is known about them** (only Baby Wildcat, with nothing,
  went). Unbuilt projects (Aero Test Lab, Epic Universe "Unknown") stay. "Achterbahn"/"Roller
  Coaster" generic names stay.
- **Models:** "Kiddie" is one model whoever built it; Zamperla Twister = Zamperla Spinner;
  Brucomela/Bruco Mela/Pinfari Big Apple = Wacky Worm. Fill blanks only from open sources
  (224) or exact stat clones (226); no guessing beyond that (Carter: leave the rest alone).
- **Relocations share track stats** (223); a closed row whose same_ride home is elsewhere
  shows "Relocated" instead of "Defunct" (lifeTag in app.js).
- **Weekly review:** New parks counts only pinned parks; unpinned sit below a break. Merging
  into a park shows what it already has and unticks likely duplicates. Viewing is public,
  every write is admin-only.
- Cedar Point has two Wild Mice: the 2023 Zamperla (id 386, the riders' one) and
  "Wild Mouse (Old)" (1959 Schiff, closed 1963).

## 2026-11-26: photo headers on park and coaster pages (on trial)

Carter: "push it for parks and coasters? i'll spend some time with it and decide
if we keep or revert." `CoasterHub.photoHero` (app.js) turns the page's hero into
the first photo, with no dark wash; the text turns dark when the photo behind
the name measures light. To revert: delete the two `CoasterHub.photoHero(...)`
calls (coaster.html showPhoto, park.html showParkPhotos). The CSS (`.photohero`
at the end of style.css) is inert without them.

Reverted the same day (Carter: "undo the photo headers"): the two calls are gone; photoHero and the .photohero CSS stay unused.

## 2026-11-26: home hero personality

- Count as a split-flap board (`.fd` tiles, quiet, theme-coloured); changed digits flip after new credits.
- `trainRun()` sends the skyline train round once after a new credit (or `?train=1`).
- The sky follows the real sunrise and sunset (sunTimes: longitude from the time zone, latitude by region) in the current theme, plus seasons (Oct bats/pumpkin and a fright-night sky in dark mode, Dec lift-hill lights, Jan–Mar snow and a frosted day). Preview with `?sky=sunrise|day|golden|twilight|frost|predawn|deep|dusk|night|fright` and `?season=oct|dec|winter|none`.
- Featured card: rank number and a bottom bar take the track's colour (`photoTone`; keep the bar: Carter, 2026-12-28, "I like the line"): wood coasters always the wood colour; steel skips sky, greys and foliage and needs a plentiful strong colour, else steel colour.

## 2026-12-01: the skyline is Cedar Point, to scale

Carter: "a skyline ... that has steel vengeance top thrill dragster and millennium
force at actual dimensions and angles. And a 300 ft S&S shot tower with three
triangular posts ... they should overlap a bit because they're so large." Then,
after the first draft: "Correct millennium force supports, remove over bank, move
steel vengeance closer, widen TTD and put the train on top."

- `tools/make-skyline.py` is rewritten: everything is laid out in FEET at one
  scale (0.445 picture units a foot; Dragster's 420 ft fills the height), same
  662 x 200 picture, so no CSS size changed. Nothing is stretched to fit; the
  rides overlap. The Magnum / Ferris wheel / Power Tower / WindSeeker version is
  in git history.
- Steel Vengeance: 205 ft, 90 degree drop, speed hill, 116 ft outward-banked hill,
  timber in the wood colour. Its lift angle (45) is an estimate; no source gives it.
- Millennium Force: 45 degree lift, broad crest, drop steepening to 80 degrees, on
  LATTICE TOWERS (four under the lift, one past the crest, a pylon and strut on the
  drop, a truss tying them a third of the way up), measured off a side-on photo.
  No overbanked turn (Carter); the track pulls out into the trees.
- Top Thrill Dragster: seen along the launch, so the top hat is an arch. Its sides
  are straight up, 80 ft apart (Carter, same day: "TTD track should be completely
  vertical"; a tapered draft was rejected), six platforms, a train on top. The
  rides were also pulled closer together ("they can be closer together"). The rails cross where the track twists (90 up, 270 down).
- S&S tower: three lattice masts on a triangle, pointed crown, 300 ft.
- Reference photos: this sandbox blocks most image hosts, but Coasterpedia's
  `https://coasterpedia.net/w/thumb.php?f=<File name>&width=900` is reachable
  (its images.* host is not). Carter: "Feel free to find reference photos of all
  cedar point roller coasters online." Never rcdb.
- index.html reads the picture by name now: `data-k="rail"` (Millennium Force's
  track, what `trainRun` drives the train along) and `data-k="train"` (its parked
  train). The December lights and the star use the two lines the generator
  prints (`lift`, `spire`); paste them in again if the layout moves.
- Later the same day (Carter): Steel Vengeance's second (116 ft) hill is removed; Dragster's top is a perfect half circle with no train on it.
- And the S&S tower stands between Steel Vengeance and Millennium Force (Carter: "put power tower between sv and Millie? Then that's good"), so left to right: Steel Vengeance, tower, Millennium Force, Dragster.
- Final (Carter): the S&S tower is removed, "just have the three coasters". Left to right: Steel Vengeance, Millennium Force, Top Thrill Dragster. The December star went with it.
- Phones (Carter, same day: "sizing is weird make it bigger and make the fade less prominent"): Home's skyline is 112px tall (was 80), the mist under the hero is 28px (was 72), and the parks/states box is solid at night so the lift passes behind it.
- Closer still (Carter: "the SV drop can overlap with MF lift hill a little bit. Better than overlapping with other stuff"): Steel Vengeance's drop crosses the foot of Millennium Force's lift, its speed hill under the lift; the left of the picture is empty, which keeps the rides clear of the hero's text and boxes.
- Then (Carter: "tiny bit further apart but MF tiny bit closer to TTD and MF goes into second hill before it disappears"): 210 ft between the lifts' feet, Dragster 590 ft past MF's lift, and MF's track climbs into a 169 ft second hill behind Dragster and runs off the right edge.
- The solid night fill on the parks/states box was taken back out (Carter: "remove solid box for card on left"); with the rides moved right it is clear of them.

## 2026-12-02: more photo sources, checked every Monday

Carter: "Coasterpedia galleries ... then Openverse" and "check every week ...
on mondays. Like we check coasterpedia for new coasters and new stats". Both are
steps in `.github/workflows/images.yml`, after the existing pulls:

- **Coasterpedia galleries** (`tools/open-data/coasterpedia-gallery-pull.py` ->
  `build-cp-gallery-sql.py` -> `migrations/233b-open-data-cp-gallery.sql`): every
  photo on each Coasterpedia page, not only the infobox one, into `open_images`
  (source coasterpedia) right after 233 empties it. Each page is re-listed after
  6 days; known files are not asked again. Time-boxed to 40 minutes a run.
  Coasterpedia 504s on imageinfo with the full extmetadata: ask only the five
  fields (`iiextmetadatafilter`), 25 files a request.
- **Openverse, coasters only since 2026-12-02 night**: park searches matched any
  photo sharing a word with the park (Go Bananas -> bananas, 5,601 park photos,
  all deleted; parks came back the same night with the park's WHOLE name
  required in the title, Carter: "exact park name only"; then also a ride word
  in the title/tags unless the park's name says attraction, at least one
  non-everyday word in the name, and a park whose name is shared or sits inside
  another park's must have its qualifier in the photo); a coaster find now needs the ride's name in the photo's TITLE
  and the park in title or tags (in the title too for a name under 8 letters).
- **Openverse** (`openverse-pull.py` -> `build-openverse-sql.py` ->
  `migrations/240b-open-data-openverse.sql`): for operating coasters and fixed
  parks with no photo from anything else (the job asks D1 and writes
  `openverse-wanted.json`), one search each, re-searched after 28 days. Kept only
  when the title/tags name BOTH the ride and the park, licence CC0/PD/BY/BY-SA
  (never NC or ND). A coaster's go into `open_images` with source `openverse`
  and ref = the coaster id (worker `coasterPhotos` reads them by id, last); a
  park's into `open_park_gallery` with q `openverse`, score 0. Anonymous
  Openverse is 1,000 searches a day: capped at 800 a run, stops on a 429.
- NC licences are marked nonfree (not shown); ND ones are shown (Carter, 2026-12-02).
- The credit line names where a photo is from by its page (`photoFrom` in
  app.js): Coasterpedia, Flickr, Wikimedia, or the host.
- **Coasterpedia park pages** (same script with `--parks`, pages matched to our
  parks in `coasterpedia-park-map.json` by most of their coasters, else the same
  name -> `240c-open-data-cp-park-gallery.sql` into `open_park_gallery`, q
  `coasterpedia`; the park infobox picture scores 6, the rest 2). First pull
  2026-12-02: 4,964 photos, 3,416 showable, 700 parks. Former park names from the
  same pages went in as migration 309 (210 park_aliases, note 'coasterpedia').
- **Wikipedia lead images** (2026-12-11, Carter picked this from a list of
  sources): `wikipedia-lead-pull.py` -> `build-wikipedia-lead-sql.py` ->
  `240e-open-data-wikipedia-lead.sql`, a step of images.yml after the Commons
  search, on the same `commons-wanted.json`. English, else German, article whose
  title minus a bracket IS the ride's name, intro names the park and says
  coaster/Achterbahn, and a FREE lead image (pageprops page_image_free). Source
  'wikipedia', ref = coaster id; worker coasterPhotos shows it before the
  Commons-search and Openverse finds. Untested from the sandbox (Wikipedia 429s
  here); first real run was the images dispatch that day.
- **Next, waiting on keys:** Geograph (UK/Ireland, all CC BY-SA, search near the
  park pin) and then Flickr's own API. Carter makes the free API keys and adds
  them as GitHub secrets GEOGRAPH_KEY / FLICKR_KEY. geograph.org.uk is outside
  this sandbox's network, so its docs could not be read here either.
- Still to try: linking more coasters to Wikidata (no link, no Commons photos);
  POV videos (Coasterpedia `video` = a YouTube id only; channel via oEmbed).

## Saved for later (Carter's ideas, not built yet)

- ~~"Ranked by" shows only you and friends~~ — built 2026-12-01 (Carter changed his mind the same day): whoByPlace + loadFriends in app.js.
- **Search a fair and a year to see its coasters** (2026-12-01, "huuuuuge
  task"): fair_events has a years column; what's missing is which rides were at
  which fair in which year. Start with fairs riders actually go to. Carter asked again
  2026-12-27. Counted then: 93 operator-fair rows over 79 fairs, 5 with years, none naming a coaster; 8 fairs
  have two or more operators; only 52 dated rides on travelling coasters.
  **Built the same day (688)** for Hyde Park Winter Wonderland and Oktoberfest: `fair_lineups` (one row per coaster
  at a fair, its name there, operator, years) goes out as `lineups` in /api/coasters, and the fair's park page swaps its
  list for a year strip. Carter: "for others just keep as is", so a fair gets it once it has rows here AND a park row.
  Years are written out, so add each new season by hand; `partial` = 1 shows the "missing coasters" note.
  Carter then: "I want to do it with every fair. We just need more data" (690: Hull, Nottingham Goose Fair, The Hoppings, Kirkcaldy
  Links Market, Leeds Valentine's Fair). A fair no longer needs a park row: park.html, /fairs and search read the lineup. US state fairs
  have no year lists on Coasterpedia; next leads there are its South Florida Fair and Florida State Fair tables (opened/closed years).
  Alameda County Fair (691) is the US sample: the fair's own ride list and ride-height PDF, plus local news, one year at a time.
  US fairs (692): `research/fair-lineups-us.tsv` holds every row with its source; mostly the CarnivalWarehouse news archive (2006 on), then Coasterpedia,
  the fairs' own ride lists and rec.roller-coaster. Add to that file first, then a migration. A trade article names one or two coasters, so nearly every year is partial.
  Europe and elsewhere (693): `research/fair-lineups-world.tsv`. **klassik.onride.de** is the source to go back to: `editorial.php?mode=funfairs&where=germany`
  (or `europe`, `world`) lists 2,300+ fairs, each fair's page (`?f=N`) links one forum thread per year ("Beschickung"), and the thread holds the full ride list.
  38 big ones are read; the rest are open. `node tools/fair-status.mjs` prints the list of fairs that are complete, semi, started or empty.
  2026-12-28 (722): 41 more read (Annakirmes, Kleinmesse, Heinerfest, Neuss, Karlsruhe, Urfahr, Hilaria ...), 144 fairs in all, 890 rows. The list page's orange links are NOT the
  big fairs (they are the ones with a coming date): pick by town and name. The reader takes a fair's page, its yearly threads, the newest list of 12+ lines; "full" needs 16+.
  Read with nothing usable: Luzerner Herbstmesse, Dortmund, Koblenz, Saarbrücken, Dijon. Rouen and Braunschweig have rows in the .tsv but no operator of ours, so no page yet.
  Who owned a ride when (Star World = Höllenblitz, Feuer + Eis, Kuddel der Hai, Berg & Tal ...) is in 722's comments. Still untied, no row on the site: Wilde Maus (Kinzler),
  Racing Coaster (Hartmann), X-Racer and Katz & Maus (Klünder), Crazy Mouse (Janßen), Katz & Maus (FTE Ahrend), Happy Coaster (Krug), Spinning Mouse (Boos).
  2026-12-28 (724): 81 smaller German/Dutch/French fairs (every one where 3+ coaster-years could be read) and 90 US rows from trip reports (thedod3.com, themeparkreview.com),
  CarnivalWarehouse and the fairs' own lists: 237 fairs, 1,282 rows. Janßen's Crazy Mouse is Crazy Mine 6252 (renamed 2024). The fair page's "may be missing" note now shows only
  for years not in `fair-full-years.json`. US leftovers: fairs with no operator of ours (Tennessee, Delta, Sarasota, Hillsborough, Fryeburg, North Georgia) are not in; web.archive.org
  can't be allowed from here, and coasterbuzz.com's robots.txt says no. Klünder, Lange, Weber, Hartmann, Boos, Kinzler's Wilde Maus have no coaster row (no source for the rides themselves).
  An operator's page links each of its fairs: the by-year page, else /fairs?q= (Carter: "Links to each fair here").
  The **Fair tracker** (fairs by season, full/some/missing) is at the bottom of /admin only (Carter, 2026-12-27: "make it only in /admin, we will look later").
  `fair-full-years.json` holds the fair-years whose whole ride list was read; add to it when another full list goes in.
  **Which fair a visit was at** (Carter, 2026-12-27: "it will say fair not fair operator"): `visit_fairs` (695), one row per rider + date + operator, beside the
  rides, never on them. /log asks on save (app.js `pickFair`), "Add fair" on a visit does old days, and the feed line's subject is the fair. Coaster pages keep the operator.
  Picking the fair INSTEAD of the operator on /log waits "until the database is in better shape" (Carter). Pull to refresh now skips the saved copies (`ch_pull`).
  The test account counts in every public total (Carter: "Count test account on everything"); it is still not listed on Latest park days.
  **Wrapped and profile pictures: save or share anywhere** (Carter, 2026-12-27: "so people can download photos instead of insta only"): story.js offers Story (9:16) or Post
  (4:5, the story's middle), Save picture, and Share (phones) or Copy (computers). The iPhone app before 1.0.3 has no NSPhotoLibraryAddUsageDescription, and iOS closes an app that
  saves a picture without it, so Save there opens a Safari tab. The key is in Info.plist now: **the next app release must be 1.0.3 or higher** (story.js `appSaves` checks).
  **All-Time Wrapped** (Carter, same day: "an all-time list similar to how the 2026 wrapped looks. Call it all-time wrapped"): profile-head.js `STORY.alltime`, drawn by the same drawPassport,
  for anyone with a credit (416 of 542 riders have no dates). One dialog switches 2026 / All-Time / Profile. The profile card is headed All-Time Wrapped when there is no 2026.
  Carter, same day: "try to populate every year if we can. Eventually I want to do a tracker where we show fair rides by year/what's
  missing and showing". Not started; `fair_lineups` is its data, and a year with no rows is a gap, not a fair without coasters.
- **Android app** (2026-12-01): plan at claude.ai/artifact/FJEvLkbbKFPHNUnKPb91oA;
  build it once there is more usage. **Started 2026-12-07** (Carter: "Android app
  time lets go"): app/android, android.yml (debug APK + .aab, signed once the
  ANDROID_KEYSTORE_B64/_PASSWORD/ANDROID_KEY_ALIAS secrets exist), icons via
  tools/render-android-icons.py, back button in app.js appShell. Android's UA
  has no CHSwipe (system back gesture instead). Next: Carter's Play account,
  the upload key, first internal-test upload by hand.

## Launch screen, two-word wordmark, next App Store build (2026-12-08)

- **1.0.2: remind Carter to upload the new App Store header** (he asked,
  2026-12-08). On a phone the store shows a ~1.55:1 centre crop, which put the
  wordmark on the left edge; header.html now lays out inside that crop for the
  Apple sizes (make-banners.mjs, `#safe`). Files: app/store-screenshots/
  header-3840x1646.png, header-5244x2950.png. The Play feature graphic is unchanged.

- **Next App Store update ships the new icon** (Carter: "next time we push App
  Store update we will do new icon"). The CH AppIcon has been in
  app/ios/.../AppIcon.appiconset since 2026-12-04, unbuilt; the last TestFlight
  run (ios.yml, workflow_dispatch with testflight) was 2026-11-26. The same
  build also carries the new launch image, the underPageBackgroundColor and
  errorPath changes noted above, and the splash colour.
- **Launch screen**: native splash = the wordmark big on the page colour
  (iOS Splash.imageset has a dark-appearance variant, tools/render-ios-splash.py;
  Android 12+ = the icon on its dark circle over values/values-night
  splash_background). Then app.js launchIntro draws the same wordmark over the
  page, hides the native splash, and folds it into CH like the phone header
  (once per cold start, sessionStorage ch_launched; `?launch=1` previews it in a
  browser). Light/dark follow the site theme (ch-launch-letters-light.png).
- **"Coaster" and "Hub" sit further apart everywhere** (Carter: "more space
  between coaster and hub ... in all cases"): tools/wordmark-gap.py opened 18
  units (of 502) before the H in logo-word*.png, ch-letters*.png,
  ch-launch-letters*.png and app/store-screenshots/wordmark*.png. Widths that
  follow: the pages' brand-word img 147x34, .chlogo 131px / sprite 130px, H
  folds by -67.6px, chLetters() LET ends at 520. The store screenshots,
  banners, Play feature graphic and og-image.png were re-rendered with it.
  Later that day Carter found it "a little too big. Just want it to clearly be a
  space": `tools/wordmark-gap.py --narrow` took 9 of the 18 units back out (wordmark
  511 units: brand-word img 145x34, .chlogo 129px / sprite 127.75px, H folds by
  -65.35px, launch .w translateX 43.4px). Store images were not re-rendered.
  2026-12-10, Carter: "a tiiiiny bit closer": `narrow(p, units=3, at=348, width=511)` on the same
  nine rasters (wordmark 508 units: brand-word img 144x34, .chlogo 128px / sprite 127px, H folds by
  -64.6px, launch .w translateX 43px, chLetters H 351-410, u 410-458, b 458-508).

- **1.0.1 sent to TestFlight 2026-12-08** (ios.yml run 47994705847): CH icon, launch
  screen, swipe-back colour, errorPath. MARKETING_VERSION bumped to 1.0.1 because 1.0
  is live on the App Store. Carter wants no fanfare: "What's New" one line only.
- **Apple ITMS-90725 on build 50 (1.0.1):** built with the iOS 26.2 SDK; from April 2027 uploads
  need the iOS 27 SDK (Xcode 27). ios.yml already picks the newest Xcode on the runner, but
  runs-on is macos-15; move both jobs to a macOS 26 image that carries Xcode 27 before the
  next build after that date. A warning only; 1.0.1 went through.

## Möbius coasters: "Log as two credits" (2026-12-08)

Carter: a Möbius coaster (one track, two stations; each ride covers half) is
ONE coaster and one credit by default, with a "Log as two credits" checkbox
on its page. Ticked, it counts twice in that rider's own stats only: credit
total (Home, profile, /count, leaderboards via /api/summary), the collection
breakdowns in computeStats, the "N ranked" counts, and the numbering of their
own ranked list ("#4–5 Racer ×2", every place after it one lower). Global
rankings, a coaster's rider count and site totals stay single.

- Data: `coasters.mobius` (1 on Racer 96, Grand National 997, Master Thai
  1629, Nitro 2454) and `double_credits (user_slug, coaster_id)`. Migration
  380 also merged Grand National (Right) 1622 into 997; its three riders got
  the tick, so no count moved. Twisted Colossus and West Coast Racers are
  left out on purpose (one station, both halves in one ride).
- Carter suggested hidden "Racer (2)" rows. The tick was chosen instead
  because hidden rows would have needed filtering out of every park page,
  search, map and global list.
- Stored rankings stay one row per coaster. Only the displayed numbers shift:
  `CoasterHub.rankPlaces`, rankings.html PF/PT, profile renderTop.
- Worker: doublesOf/doubleCounts count a tick only while the rider still has
  a ride on the coaster. PUT /api/double {user, coaster_id, on}. Adding
  another Möbius coaster is `UPDATE coasters SET mobius = 1 WHERE id = ...`.
- 2026-12-08, later: ticking one is now the rider's default for every
  Möbius coaster they have, now or later (users.mobius2). Unticking one after
  that is a per-coaster no (double_credits.two = 0), and unticking the last
  one clears the default (migration 381). The page copy is one quiet line:
  "This is a Möbius coaster. Count it as two credits?", with the full
  explanation in its tooltip. The three riders ticked automatically by 380
  have no default set.

- 2026-12-28 (701): `mobius = 2` is a stand-up turned floorless (Patriot at CGA, Rougarou, Firebird at SFA): the same box, "only if you really
  really want" (Carter). Ticked one at a time: it neither sets nor follows the Möbius default. The box
  shows only with an undated ride or dated rides on both sides of the conversion (`FLOORLESS` in coaster.html). Those three are every one so far.

## Rider profile link previews (2026-12-10)

Carter picked "profile link previews" from the growth ideas. worker.js riderPreview():
/user/<slug> gets the title "Carter: 610 coaster credits", a description like "610 credits
at 129 parks in 12 countries. #1: Steel Vengeance (Cedar Point). ...", the avatar as
og:image (twitter:card summary, not large: the avatar is a 256px square) and ProfilePage
JSON-LD. Credits count a relocated ride once (same_ride, as app.js rideKey does).
withPreview now REMOVES the page's own og:description / og:type / og:url / og:site_name /
twitter:card / canonical before appending its own, because profile.html carried a generic
og:description.
Import ("easy switching", same day): import.html already reads any CSV/xlsx/pasted list
and picks the park and coaster columns by header or content. The coaster-count and Captain
Coaster export layouts are unverified (coaster-count.com is unreachable from the sandbox),
and ride dates in an imported file are not read yet.

## rides.added: when each ride was logged (2026-12-10, migration 409)

Carter: "just want to log it in the backend", no public view and no /updates entry for
now. rides.added (UTC ISO) is filled by the D1 trigger `rides_added` on every INSERT,
whichever path writes it (worker.js, imports, SQL), so worker.js was not changed. Rows
from before 2026-12-10 23:15 UTC are NULL. UPDATEs keep the original time. No API
returns it; keep it that way until Carter asks for a view. If a test schema or
staging-seed ever needs it, add the column and trigger there too.

## 2026-12-14: weekly jobs on Sunday evening; near-copy former names hidden

- GitHub starts this repo's scheduled runs 12-14 hours late (open-data's Monday 09:43
  ran at 23:16). Carter: "schedule github run for 6pm sunday or something then so it
  runs 6am monday". open-data Sun 17:43 UTC, images 20:23, pov 21:41, sync-static
  22:47, geograph 23:41 (all were Monday).
- `parkPastName` (app.js) now also hides an alias that is the current name give or
  take filler words (park, family, resort, travelling, the town in a qualifier) or a
  two-letter typo. The rows stay in park_aliases: search and list imports match on
  them. Paramount's Kings Island-style names (real words added) still show.

## 2026-12-15: UI tooling

Carter asked how to make sessions better at UI work. Built: `tools/shot.mjs`
(screenshots via dev-server, phone/desktop x light/dark, `--compare <ref>` diffs
a git worktree of the ref against the working tree), dev-server flags `--as`,
`--db`, `--no-skin`, `coasterhubofficial.json` seeded as a local test rider
(Carter offered the real password; not needed and not to be taken), the
`live-shots.yml` action (shoots coasterhub.org after each deploy, artifact
`live-shots`), and the `coasterhub-ui` skill holding the UI rules + pre-push list.

## 2026-12-17: Suggest a fix

"Incorrect info? Suggest a fix" at the foot of coaster and park pages,
signed-in riders only (app.js suggestFix/fixLine). POST /api/fix stores it in
`fix_suggestions` (migration 494; 20 a day per rider) and pushes Carter; the
Fixes tab of /sources/review (GET /api/fixes, admin) shows them with Done /
Dismiss (POST /api/fixes/<id>). Done pushes "Your fix went in" to the rider.
The link stays hidden until the table exists (GET /api/fix -> {ready}).

## 2026-12-20: Share photos to Coaster Hub (app 1.0.2)

Carter: "add a button to upload to coaster hub here [the Photos share sheet]?
Then when you open the app you select the roller coaster/park" ... "build it
with the nearest park suggestion". Version 1.0.2 in both apps; App Store ships
it as 1.0.2, Play gets it with the production release after the closed test.

- **Android:** SEND / SEND_MULTIPLE image/* intent filters on MainActivity;
  `ShareInPlugin.java` keeps the URIs (max 10) and, per photo on request, reads
  EXIF date + GPS, then returns an upright JPEG <= 2048px as base64.
- **iOS:** a Share Extension target (`ios/App/ShareExtension`, bundle
  `org.coasterhub.app.share`, added with the `xcodeproj` Ruby gem) writes the
  same JPEGs plus a .json (taken, lat, lon) into the App Group
  `group.org.coasterhub.app` folder `ShareIn`, then opens `coasterhub://share`
  (responder chain to UIApplication, openURL:options:completionHandler: called through the ObjC runtime, since Xcode requires APPLICATION_EXTENSION_API_ONLY=YES for extensions).
  `App/ShareInPlugin.swift` (registered in ViewController) reads them; it fires
  "shared" on didBecomeActive, and the page also checks on every load, so if
  iOS refuses to open the app the photos wait for the next launch.
- **Signing:** `ci/signing.py` makes a second profile, "Coaster Hub Share CI".
  The ASC API cannot create an App Group or assign it to an ID, so before the
  first 1.0.2 TestFlight run Carter registers `group.org.coasterhub.app` on
  developer.apple.com and ticks it on both IDs; the script stops with those
  steps if a profile comes back without the group.
- **Page:** app.js `shareWire` (check / read / clear), `sharePick` ("Where are
  these from?": park within 5 km of the first photo with GPS, its operating
  coasters + the park itself, plus search), then `uploadPhoto({files})`. Photos
  carry `_taken` from native, since the JPEG made natively has no EXIF.

### /admin Page views (2026-12-21)
Carter: "can you build cloudflare stats into /admin?". Nothing on the site tracks visitors (privacy.html promises no analytics), so /api/admin/traffic (worker adminTraffic) asks Cloudflare's GraphQL Analytics API for the zone's HTML 200 responses to browsers (requestSource eyeball), one aliased query per day, grouped by path. Counts only, never who. Needs CF_ZONE_ID (var) and CF_ANALYTICS_TOKEN (secret, Zone > Analytics > Read) on the Worker; without them it is a 503 that names them. Untested against the live API from here (Cloudflare is unreachable from the sandbox): if a field name is wrong, /admin shows Cloudflare's error text.

### /log date card (2026-12-21)
Riders were saving old rides as today. Carter: "move the today button down to 'this day' or above it as a separate card. and make the 'No date' button more clear". The hero chip is now `#daycard`: Today / Another day / No date. `placeDay()` puts it above "This day" on desktop and above the park box on phones (that panel is hidden there until something is staged). No date saves `d:null` in day mode; rerides are kept too (Carter: "i still wanna do multiple undated rides"): the server's undated row is one a coaster, so /log sends the rest as `extra`. A "did you ride all of these today?" prompt was tried first and dropped. The "Riding today, or adding coasters you've ridden before?" card (2026-12-01) went the same day: this card replaces it.

## 2026-12-22: search by city

Carter: "do the thing where you can search for cities too". `parks.city` is now searchable in the
header search, /search, /parks, /coasters, Log's park box and Welcome's park list (`CoasterHub.cityHit`,
from three letters, at the start of a word). In the site search only the PARK matches by city, never its
coasters, and a name match still comes first. No city pages, and region still drives every filter.
Also: "West View Park (Pennsylvania)" was merged into "West View Park" (517).

## 2026-12-22: duplicate coasters, a third pass

Eleven same-park pairs merged (521) after Carter saw Zmey Gorynych beside Serpent Dragon (520). Found
by pairing coasters in one park with the same length plus height or speed. Left alone on purpose:
rethemes and moved rides kept as two rows (Chimelong's Dive Coaster, Hulk, Big Thunder, Alpenexpress).
Not merged, unsure: Fantasiana's Unknown (2) beside Fridolin's, Harbour Park's Nicky's Circus beside
Circus Clown, Dreamworld's Sky Coaster beside Kenny's Forest Flyer.

## 2026-12-22: Store pictures are one word each

Eight panels, flat teal (#0f6a7b), one big word and a line under it, and a phone
of the same size in every picture: TRACK, RANK, COMPARE, LOG, EXPLORE,
FOLLOW, PLAN, RELIVE (Carter's order). Carter sent Snapchat's and Strava's as references ("something like
Snapchat where we can say LOG RANK COMPARE FOLLOW PLAN", phones "always the same
size") and picked teal over yellow, orange and mixed. The nine captioned
sky-blue panels before it read as "so AI"; screens tilted as coaster cars on one
track were made the same day and he liked them less. `words.html` +
`make-words.mjs` in `app/store-screenshots` make the App Store sizes and Play's;
to refresh one, replace its file in `screens/` (1206x2438, status bar cut off).

The App Store header and Play feature graphic (`header.html`, `make-banners.mjs`)
keep the first banner's day sky, full-color skyline and Archivo 650 line, in black:
"Track, rank, and log every coaster." Everything CENTRED. Carter tried teal and five
other fonts the same day and came back to "this original font". A phone's App Store
shows a ~1.55:1 centre crop (measured from Carter's phone; Apple publishes no number,
and takes only 3840x1646 / 5244x2950) with the clock over its top 17% and the back and
share buttons at 24-41%, so the wordmark starts at 20%. The live left-set one was jammed
on the edge: "make the spacing not
messed up like it is on app store currently, remember that". The script refuses
to write a banner that is off centre or tight in that crop.

## 2026-12-22: Light and dark iPhone icons (1.0.2)

Carter: "is it possible to make light mode/dark mode app icons", then "Add light
icon". The iPhone app has both (iOS 18+ switches with the phone; the light one is
the default, so older iPhones show it). Android has no such switch and keeps the dark
CH icon, plus a one-color themed version for Android 13+ riders who turn themed icons
on (Carter: "sure"; `ic_launcher_monochrome`, from `tools/render-android-icons.py`): a known exception to "the apps stay identical". Files and how they are made:
`tools/render-light-icon.py`. `tools/render-app-icons.mjs` still draws the OLD pin
icon over `AppIcon-512@2x.png`: do not run it.

## 2026-12-22: Category pages

Carter asked to see "Batman clones" from a coaster's page, ranked, in the model page's
style; previewed, then "Add category pages". `/category/<slug>` is served by
manufacturer.html (`category()`, sharing `listing()` with the model page): one page for
every category, nothing to generate, members from /api/clones, so a new category or
member shows by itself. The list page moved from /categories to `/category` (category.html;
old address 301s) so they sit under it, and an opened category there links to its page. The slug comes from the category's name, so renaming one moves
its page. The coaster page's Category line links there. Maker and model show only when
every ride shares them (Wacky Worms do not). The address is routed in three places:
`_redirects`, `prettyPage` in the Worker, `tools/dev-server.mjs`.

Same day: inside a /rankings category, every ride showed the FIRST ride's photo and POV
(the lookup used the row's id; `data-cid` on `.rstats.mst` now), and the photo + POV
stack only went beside the stats in `.cx` rows, so /rankings was a single column.

## 2026-12-22: Global score, unfinished lists

Carter: kiddie coasters sat too high (Frankie's Mine Train #500, over Luna Park's
Thunderbolt #586). Not mainly people skipping kiddies (42% left off against 37% of the
rest): an unfinished list scored its last places as if everything unranked were worse,
so #263 of 286 by a rider with 1,044 credits was worth 75. Carter's fix: some of the
unranked are mixed in, fewer the more credits, less than half. `likelySpot()` in app.js,
fitted on the 49 finished lists of 40+ rides cut to their tallest (only 7 have 200+, so
that end is rougher; refit when more big lists are finished). Error at the bottom
quarter of a list went from 20% to 6% of its length. Tried and dropped: a flat half,
a quarter or a third; credits only (Frankie's stayed ahead of Thunderbolt); a low vote for every
ridden-but-unranked ride (Maverick 17 to 46). Last week's places are worked out with
the same formula, so the change itself moves no arrows.

## 2026-12-22: Sources review saves behind the click

Carter: "i get so many errors on sources review can i make rides disappear faster".
Each click re-downloaded the whole review (six figures of rows) before its card went;
D1 answered "overloaded", and a failed download was reported as "Could not save" on a
decision that had saved. Now `act()` drops the card at once and queues the save, one at
a time, retrying busy answers; a real failure puts the card back and shows in #savebar.
The list is fetched again only after a bulk run, or on a tab change after a match.
addOpenCoaster takes its id inside the INSERT, so two adds at once cannot collide.

## 2026-12-22: photo uploads in the feed

"Carter added 3 photos of Voyage at Holiday World" in /updates (Users) and You & friends.
A line with links only, no thumbnails (Carter: "it'll just be a line/link right").
`photoEvents()` in the worker reads approved `photo_uploads` at request time; nothing is
written to `activity`, so a photo taken down leaves the feed and no push goes out. One
line per rider per sitting (2 h chain); several rides open to a list. Past
uploads are in it too (Carter, same day: "add past ones too").

/updates' tabs are You & friends / Database / Everything (Carter, 2026-12-22, after a few
hours of a You tab beside Users and Site). You & friends is first and what it opens on
signed in; signed out it is hidden and Everything opens. It is the riders' own rows of you
and everyone you follow (`/api/activity?riders=1&actor=a,b,c`), no week cutoff, no coasters
added to the site. `/updates#everything` opens Everything (Home's All updates link).

## 2026-12-22: an opened ride is two columns on a computer whatever it has

Carter: "still getting a lot of one column instances when i open rides". A POV with no
photo sat under the facts with the right side blank; `cxSide` (app.js) now puts it on the
right by itself, and a photo arriving later joins it. No numbers on file and nothing to
show beside them: the facts run in two columns (`.facts.nonum`). Phones unchanged.

## 2026-12-22: Latest park days on Home

Carter liked /admin's visit tickets and wanted them public. Home now ends Latest park
days (five, everyone's: about 11 a week site-wide, too few for friends only) / You & friends / Updates ("maybe we should keep all three"). `parkDays()` in the worker
(`GET /api/park-days`, five-minute edge cache) gives each rider's latest day, titled by its park like
/admin's. Headlines ("30 laps on Mystic Timbers", "Reached 600 credits") were tried for an hour and
dropped: "lets just [do] regular parks here". A day shows only once it is over everywhere (36 h), so a ticket never says where
somebody is now. The test account is left out.

## 2026-12-22: the squeezed sky on Credits and Map

"Get this wonky coloring sometimes": on a phone the skyline's own background-size (72px
light, 52px dark, 12px in from the right) outranked `.hero:has(.rh-count)`, so the sky
gradient was drawn as a small strip. The size is now set by `:root:root .hero:has(.rh-count)`.
Profile buttons are solid too, so the skyline does not run through them, and the three
numbers read credits, ranked, rides.

### 2026-12-22: park days together, the /park-days archive, initial colours

- **/park-days** (Carter: "an updates-like page where we see a longer archive of
  these"): every rider's every dated day, by month, about 40 at a time
  (`/api/park-days/archive?from=&who=`), Everyone or You & friends. Linked under
  Home's Latest park days and on /sitemap. Same 36-hour wait as Home.
- **Together** (worker `together`): same date, a park in common, and one follows the
  other. Pages break between dates so a group is never split.
- **What a grouped ticket shows** (Carter picked "only what differed", with pictures
  not names): nothing extra when everyone rode it equally; otherwise pictures with
  counts. A bare picture means who rode it, so new-to-some is "New to" + pictures.
- **No picture: a colour per rider** (`CoasterHub.tint(slug)`), the same everywhere.

### 2026-12-22: small fixes from a site look-over

- **/coasters counted rides under construction as operating**, so it said 98 more
  than /explore. Both count them as neither now.
- **Riders to follow at the end of sign-up** (/welcome's last screen, `suggestFriends`).
  That page heard "nobody signed in" before the account existed: `refreshMe()` asks again.
  Home already suggests three to anyone who follows nobody.
- **/parks and /coasters draw 100 rows at a time** as you scroll; how many are out is in `history.state` so Back works.
- **/trip works without Leaflet** (its CDN down or blocked): `NOMAP` hides the map.
- `CoasterHub.yearSpan(a, b)`: "2018–2018" for a one-year ride (Carter, 2026-12-24, "to make it more clear"; it was a bare "2018" for a day).
- **Home's bottom is two sections, not three** (Carter: "it's just not that great", then
  "I think that's good ... park ticket still 5"): Park days (five tickets) and
  Updates (four lines), both opening on Friends (Carter, 2026-12-22), each with a Friends | Everyone
  switch (`lower()` in index.html). You & friends was the same feed as Updates, filtered.
  Rides rows are left out of Home's Updates: the tickets are above. Following nobody or
  signed out: everyone's, no switch.
- **No redirects from our own old addresses** (Carter, 2026-12-22: "Purge all redirects
  from old urls ... I want ones for former coaster/park names to work but nothing based on
  our changes"). `_redirects` is rewrites only now; /changes, /riders, /categories, /stats,
  /user/x/count and the rest 404. When a page or category is renamed, do not add one.
- **Notifications with the app open are the page's own popup** (Carter, 2026-12-22):
  `CoasterHub.popup`, fed by `notificationReceived` in pushWire. Android draws nothing in the
  foreground, so any build gets it. The iPhone drew its own banner; builds whose user agent
  says CHPop/1 have that turned off (presentationOptions) and get ours, older ones keep
  the banner, so nobody gets both. /admin has Preview, Send now and Send in 8 seconds.
- **404.html is served by the Worker**, not by wrangler's `not_found_handling`: that setting
  answers page visits without running the Worker, so /trip/<name> would show it too.
- **Instagram story pictures** (Carter, 2026-12-22): `story.js`, loaded on demand by
  profile.html (`story('profile')` / `story('passport')`), drawn on a canvas on the phone.
  Own page only. It opens the share sheet with the picture; opening Instagram's story
  editor directly needs a Meta app ID plus native code in both apps, not done.
  Android's app web view cannot share files, so it opens `?story=` in a browser tab.
- **Your own park day shows to you at once** (Carter, 2026-12-23), on Friends only; everyone
  else's still waits until it is over. That answer is no-store, since it is yours alone.
- **Nightly backup is saved in pieces** (2026-12-23): the export passed GitHub's 100 MB file
  limit and Dec 21-23 failed. backup.yml splits it into `d1/coasterhub.sql.000`, `.001` ...
  (45 MB each) and checks they join back exactly; restoring is `cat` first (backups README).
- **The Passport story is an open passport** (Carter picked it of four, 2026-12-23): up to six
  stamps, laid out by count (`SPOTS` in story.js), so one park still fills the page. The
  "year as a coaster" idea (a hill a month) was built as a second style and taken out the same day:
  "I just want a single graphic people can post not a full thing". One graphic, no style switch.
- **Google Play production access granted 2026-12-23.** The production release is 1.0.2, Android
  build 39 (the .aab on `android-test`); the App Store's is 1.0.2 build 81. Same commit, 9781e57.
  Carter uploads and submits both by hand. What's New stays one line.
- **Play's tablet and desktop pictures** (Carter, 2026-12-23): `make-wide.mjs` + `wide.html` in
  app/store-screenshots, six each (tablet-N 1440x2560, desktop-N 1920x1080 in play-assets). Tablets
  get the site's wide layout; "Which is better?" is now the big version from 700px, not 900.
- **iPad version** (Carter, 2026-12-23, into 1.0.2 before it was submitted): TARGETED_DEVICE_FAMILY
  "1,2", all four orientations, UIRequiresFullScreen so iPadOS windows don't put their buttons over
  the logo. It is the site's own wide layout. Apple does not let an app drop iPad again. App Store
  pictures: app/store-screenshots/ipad-1..6.png (2064x2752, make-wide.mjs). A by-hand run of ios.yml
  also saves a picture of the real app on an iPad and an iPhone simulator (artifact "sim").
- **"Ridden, not ranked · 11 riders"** (Carter, 2026-12-23): one line under an opened coaster's
  Rankings, the riders open on a tap (app.js notRankedLine/notRankedTap, park.html whoRode). A
  coaster nobody ranked still shows its Riders chips.
- **HangTime shows Theme Park POV's video** (Carter, 2026-12-23): CoasterForce has only an off-ride
  one and a rider-facing one. One-off picks like it go in the Worker's `POV_PICKS`, by coaster id.
- **Global score drops each ride's lowest 10%** (Carter, 2026-12-23, "Drop lowest 10%"; 5% since
  12-09). Voyage went #23 -> #12, Toutatis #26 -> #8. 15% was looked at (Voyage #4): it starts
  throwing out real opinions.
- **Home's Park days switch keeps the old list up, dimmed, until the other loads** (Carter,
  2026-12-23): the "Loading" line sat in an empty rounded panel, clipped by its corner.
- Head-to-head rankings were tried on real lists the same day (top 5 nearly the same; unsteady with
  so few shared riders) and Carter left it: "nah leave it".

### Social posts are Carter's story, not the store pictures (2026-12-23)
Carter on the store-style launch pictures: "i think theyre good for app store/google play but we
want more character/more actual personalization on social media". So app/social/story.html is their
own log drawn as the spreadsheet the site came from, with marker notes (131 Joker rides, 39 in one
day, #610 of 610). `node app/social/make-post.mjs story`. Every number is real: re-check from their
log before reusing. The store-style set (post.html) is kept.

### A rename takes everything with it (2026-12-23)
The admin push for a rename read "renamed to <the OLD name>" (the activity row's subject is the old
username). It and /updates now say "Name changed username to new" (Carter's wording); the row's detail keeps
`to`, because the actor is rewritten by the next rename. Looking into it showed a rename left behind phone
tokens, blocks, custom categories, double credits, photo uploads, trips, fixes and reports. They all
move now: `RIDER_SLUGS` in the Worker. A new table holding a rider's slug goes in that list and in
/api/account/delete. Also the "@name" credit on
photos, the reviewer columns, and riders named inside coaster_deleted rows. Leftovers from the five
earlier renames were moved by migration 534 (Carter: "move everything in every instance").

### Two Midwest trips copied to Cole, Sean and Max (2026-12-23)
July 24-30, 2020 and July 21-24, 2021, from Carter's log (migration 535). Their one ride per coaster
became the trip's first lap, so credits did not change; only rerides were added. Cole and Max:
Renegade once, Excalibur five times (Carter). Max has no The Racer (Blue) credit, so it was not copied.

### Park days: one look for the feed and Home's card (2026-12-23)
Carter: "these should look a little more consistent - they're both kinda plain". Every coaster in a
park-day ticket (visitRow) and in Home's Last park day / On this day chips has a steel or wood dot,
and the laps are gold in both. The opening year was tried and taken out the same day ("remove year"). A chip's tint still means a new credit. In a
day together, people with the same laps share one mark ("group us into x4 and x5").
The dots were missing on Carter's screen at first: most likely the page loaded mid-deploy, got the new HTML with
the old lists.css, and `immutable` kept that copy under the new `?v=`. Bumping `?v=` again fixes it.
The Last park day chips carry the model on a second line (Carter: "some display where we should put models").
Right edge of a park-day row (Home and /park-days): the rider's own rank, "Ranked #61", desktop only ("Don't do
rankings on mobile"), blank when unranked and on a day together (Carter: "Add rankings"). The Worker's ranksFor sends it with each ride.
Park-day tickets list the most-ridden first, like Home's card; a day with several people is A-Z
("it will be cleaner"), and a day at two parks keeps its parks together. Profile and
Credits visits stay A-Z (his 2026-09-26 call).

### /credits was down for half a day (2026-12-23)
The old-redirects cleanup (8bdbdbfe) deleted `var want` on /credits, which its opening view still reads, so every
rider's Credits page showed "Couldn't load the data". Carter found it. Restored; tools/check-pages.mjs now opens every page.

### One coaster's rides: /user/<slug>/credits?ride=<id>[,<id>] (2026-12-23)
The rider chips and the You card's ride count on a coaster page open just that coaster's days, with "All credits" back.
Only linked when a ride has a date; with none, the link stays the plain credits page. No Delete day there (it deletes the whole day).

### Water rides are not coasters (2026-12-23)
Catapult Falls (SeaWorld San Antonio, launched log flume) went the same day, with four credits (541; they are listed there).
Perilous Plunge (Intamin Mega Splash) removed at Carter's ask, with the two credits on it (migration 536). Do not add the other two of
the model, Hydro/Drenched (Oakwood) and Pilgrims Plunge (Holiday World), from a source's water coaster list.

### Signed in, pages looked signed out while loading (2026-12-23)
Carter: "still consistently getting screens like this while I'm logged in just for a sec". The sign-in boxes on /log, /import, /add
and /edit are `hidden` in the markup now and shown only once /api/auth/me says nobody is signed in; start any new gate hidden too.
The header circle and the Me tab draw the last answer from `ch_face` at once (app.js `withFace`), then correct it. It is for
drawing only. A failed /api/auth/me (5xx, offline) no longer clears `ch_me`; signing out clears both.

### Merge on "Added by riders" (2026-12-23)
Carter asked for a merge button beside Approve / Reject. It lists the park's coasters best guess first, former names counted, plus
"Another park…". It posts `alias:false` to /api/merge, so the rider's typo does not become a former name. Two things found on the way:
a page still holding a merged-away id used to fail to save ("unknown coaster id"); `mergedInto` now follows the merge for rides, day edits
and rankings. And a site add used `MAX(id)+1`, so merging the newest coaster handed its id to the next one; use `NEXT_COASTER_ID`.

### Three or more parks in one sitting is one Updates line (2026-12-23)
Carter: "say someone rode x rides at x parks when it's more than say 2 separate parks". `foldDays` in changes-feed.js, display only: the
activity rows are untouched. The park count opens to the list. Prompted by crpillon logging 36 parks of past credits on today's
date; Carter said not to change that rider's rides yet.

### Closed parks on Log (2026-12-23, reverses 2026-11-21)
Carter: "Make it so people can add rides to closed parks on log a ride. But don't show them in the geographic thing". Typing a closed
park's name on /log finds it (marked "Closed", after open ones). It is never in Nearest you or in the untyped list (`parkShut`). Picking one starts the date on
No date (`closedDate`), unless rides are staged or a day was chosen; the next open park goes back to today.

### Import reads Word docs (2026-12-24)
`readDocx` in import.html, no library: `openZip` is shared with `readXlsx`. Word keeps a numbered list's numbers out of the text, so they are
counted and put back, which makes a numbered doc a ranking. Tables become tab-separated rows. .doc, .pages, .numbers, .odt, .rtf and .pdf get
a message instead of gibberish. The list's own title line is dropped (`title` in parseText), for pasted lists too.

### The Passport story is tickets (2026-12-24)
Carter: "clean up the passport. use the same ticket kinda thing we have on the site and make the logo a lot bigger." Replaces the
open passport with stamps (2026-12-23): one big ticket for the rider and their figures, then three park tickets, most days first, and one with the three
coasters ridden most and "7/10 my top 10 ridden" on the stub ("Top 3" when they rode none of it or have no ranking) (five parks if there are no coasters to list)
(`ticket` / `drawPassport` in story.js). The logo is 150px tall there and still 78 on the profile picture.

### Park days show today's (2026-12-24)
Carter: "let's show today's visits in park days." Home and /park-days, for everyone, as soon as they are logged. The 36-hour wait (so a
ticket never said where somebody is right now) is gone; Updates and profiles already showed the same rides at once.

## 2026-12-24: every merge was wiping undated ride counts

/api/merge deleted duplicate undated rides for EVERY rider and coaster, a cleanup from when an undated ride
was only ever a credit. Since /welcome and /log take counts with no date, each merge wiped them all. It now
touches only the two coasters. A rider reported it ("they appeared for a minute"). Lost counts: the repo's
<rider>.json history has the older ones; those saved on Dec 23 were never in a backup, only D1 Time Travel.

## 2026-12-24: riders are archived before a merge or delete

`rider_archive` in D1 (never in this public repo) holds a full copy of each affected rider's rides and rankings,
saved before a merge or a drop-rides delete; if the copy fails, the merge does not run. Kept 90 days; renamed and
deleted with the account. A merge now keeps the larger undated count when a rider has both coasters. D1's history
cannot be read or cloned, only rewound in place, so counts lost on Dec 23 were not recovered (Cameron is re-entering
theirs). `SAVES_PAUSED=1` on the Worker pauses writes if a rewind is ever needed.

"Nobody has it saved" on the Added by riders tab meant the rider was mid-import: the coaster joins the list when they
press Add, their credit when they finish. Approving changes neither.

### Import reads "Ride - Park" (2026-12-24)
Carter's pasted ranking ("Lost Gravity - Walibi Holland") came back all Not found: only "Ride @ Park" was split. `ridePark`
in import.html also takes a dash, bar, comma, "at", brackets, or the park first. A side counts as the park only when the site
has it (or a near typo that has the ride); once half a list is written that way, unknown parks are split too (`listSep`).

### Recovering the evening of 2026-12-23's ride counts: plan (not run)
The old Merge bug trimmed every rider's undated rides to one per coaster. Counts typed 22:16-23:51 UTC that night exist only in
D1's Time Travel, which can only rewind a database in place. Safest order: copy the live database into a new one, check the copy
table by table, point the site at the COPY, and rewind the old one, which by then serves nobody. Two moments are needed: just
before the 23:19:51 merge (samueltibbs, coastinwithaj, burgerboy341) and just before the 00:43:30 one (cosplaycoasters,
moonflwer-gutz, pgp-gamer). Saves pause (SAVES_PAUSED) only while copying. Ask Carter before each step.

Practice copy, 2026-12-24 01:37 UTC (`copy-database.yml` into `coasterhub-practice`): export 10 s, load 18 s, 564,055 rows in 73
tables all identical, `rides.added` and triggers included. The practice database holds real accounts: delete it once done with.

### RUNBOOK: the database move, 2026-12-23 11 pm Pacific (07:00 UTC Dec 24)
Carter OK'd a 5-6 minute pause ("Yes", 2026-12-23 evening), 15 at the very most.
Carter: "lets do it tonight. maybe 11pm pacific ONLY IF there's no activity for 10 minutes before ... please don't mess anything up
... if you're at all not sure something will work just dont do anything", then "Run it tonight if you're feeling really good about it".
OLD = d4742d82-f606-498a-8520-bcbfec7dcf91 (live now). NEW = 07f434f1-8f92-471e-8f7b-5f760d03c735 (`coasterhub-live2`, empty).
Practice = a32e95cc-0b5b-405e-bac5-20880225d17a. Workflow `copy-database.yml` (steps copy/compare/rewind/status, `expect` = db/paused|open).
Rehearsed on the practice copy: copy + compare identical, rewind and forward both exact. STOP at anything unexpected; never retry a denied step.
0. Quiet? On OLD: no `activity.at`, `rides.added` or `sessions.created` in the last 10 minutes (Carter, that evening: "10 is good"). SECOND TRY, Carter 2026-12-24 ("Yes try it tonight"): Dec 25, 1 am to 7 am Pacific (09:00-15:00 UTC; he OK'd 7 when asked). Else look again every 10 minutes until
   7 am Pacific (15:00 UTC; the nightly backup is set for 08:17 but GitHub starts it around 14:00-18:00: check none is running first), then give up for the night. status expect=original/open. NEW empty.
1. wrangler.jsonc SAVES_PAUSED = now + 15 min (UTC ISO; lifts itself; Carter: "bring it back in maybe 15 if there's an issue"). Never extend it. Push main, wait for the deploy, then
   `step=copy target=NEW expect=original/paused`. Must say ALL THE SAME. If not: SAVES_PAUSED "0", push, stop.
2. On NEW: CREATE TABLE db_marker (name TEXT); INSERT 'live2'. At least 8 minutes of pause left, or stop ("0", push; the site is still on OLD). wrangler.jsonc database_id = NEW
   (still paused), push, deploy, then `step=compare a=OLD target=NEW expect=live2/paused`: ALL THE SAME (nothing was saved in between).
   If not: put OLD back and "0" in one push, stop.
3. SAVES_PAUSED "0", push, deploy, `step=status expect=live2/open`. The site is now on NEW. OLD must take no more writes: check later that its
   MAX(rides.id) and MAX(activity.id) stand still. From here never point the site back at OLD without carrying new rows over.
4. OLD only: `step=rewind target=OLD to=2026-12-23T23:19:40Z`, keep the "Before"/previous bookmark; SELECT coaster_id, COUNT(*) of undated rides
   for samueltibbs, coastinwithaj, burgerboy341. Then `to=2026-12-24T00:43:00Z` for cosplaycoasters, moonflwer-gutz, pgp-gamer. Then forward to
   the kept bookmark. While it is rewound, also just read crpillon's `rankings` (pos, coaster_id): Gather dropped about 8 categories from them. OLD ends as a full copy of the moment of the move.
5. On NEW: archive those six first (554's statement), then per rider and coaster insert only the shortfall (old count minus undated rows now),
   never delete, skip a rider who has re-entered counts since 01:03 UTC, map merged coasters (from -> to in coaster_merged), keep `added` as it was.
   Expected about: coastinwithaj 291, burgerboy341 106, cosplaycoasters 69, moonflwer-gutz 54, samueltibbs 4-6, pgp-gamer 5. Far off: stop.
   Then check nobody else's counts moved.
6. Afterwards: the database id in CLAUDE.md, a handoff entry, the sync action, a manual run of the backup, tell Carter. Ask before deleting OLD or Practice.

### 2026-12-24: the Global bar is one per 100 lists
Carter: "How about 3 until 200 4 until 300 etc". MIN in `globalScores` (app.js) is 2 + floor(lists / 100); it had been 1 + floor(lists / 50),
which went to 4 when the 150th list arrived on Dec 23. A coaster page short of the bar says "needs N+ for a Global ranking", and
/how-rankings-work reads the number live. Home's Friends shows 20, then "+20 more".

### 2026-12-24: the skyline is a cutout of a real Cedar Point photo
Carter sent Peninsula of Thrills' sunset photo, turned down a hand trace ("coaster alignments are kinda crazy. Maybe instead of drawing try to
just take skyline out and make everything the same color"), then: "Let's send it with light mode/dark mode. Sunset maybe later".
`skyline-park-day.webp` (#1b5f73) and `skyline-park-night.webp` (#8a93c9), 852x440, are the same alpha in two flat colours: for another colour
(the sunset idea was #24141f on `#2b2140 0%,#6a3550 40%,#c8604a 72%,#f4a24f 100%`), take the alpha from either. Raptor's lift at the left and
GateKeeper's drop at the right run past the photo's edges and are drawn on. /about credits the photo. Gone with the drawn skyline: the train that
ran round it after a new credit (it needed the drawing's track) and the December lights. The old drawings (skyline-paint-*.svg,
tools/make-skyline.py) are still here to go back to. Every page's phone band draws it at 56px in both themes (light was 72 and touched the words).

### 2026-12-24: head-to-head, one early pick could wall a coaster off
Cameron: Wildcat's Revenge beat five coasters around their 40-60 and was put at 37. The search does reach #1; it stops there only if the
first pick (#36) was lost, and a fast second tap could answer that first card unseen. Now taps in the first 350 ms of a card are ignored, and when
4+ picks in a row press against one earlier answer, that one is asked again; a changed answer reopens that side (about 1 placing in 6 costs one more
pick). Moving a ride while the list is filtered was broken since Undo came in (its `hh` had no `hist`): fixed.
Also: a ride folded into its category was remembered as skipped in the browser, so after being taken out of the count and logged again it never
rejoined. Only rides taken out of the list by hand are remembered now.
Later that night (Carter: thinner lines, the spike "just a tiny bit bigger than the tower on the right", the whole thing bigger): Top Thrill 2's
spike is shortened on purpose, lines are thinned, and the picture is 1146x500. Made by `tools/skyline-park.py` from `tools/skyline-park.png`.

### 2026-12-24: Edit undated ride count; categories told apart by key, never id
- **Change ride count** (Carter; called "Edit undated ride count" until 2026-12-25): in the ⋯ menu on a coaster's page and in an opened row of your Coaster list. `CoasterHub.editUndated()` →
  `PUT /api/undated {user, coaster_id, was, n}`. Dated rides are never touched; `was` must match the live count (409 otherwise); the last ride can't go
  this way (Remove does that).
- **Site and rider categories share id numbers** (two tables). rankings.html compared `g.id`, so Cameron's own category #N was mixed with the site's #N:
  a false "are split up" notice, and **Gather dropped the second category's rides from the ranking** (credits untouched). Everything uses `catKey(g)`
  now ("c5" / "r5").

### 2026-12-24: bugmonster1's list
Carter, on a rider's long message:
- **"Delete the first matchup again"**: last night's recheck in the head-to-head (asking an early pick a second time) is gone; riders read it as a
  repeat. The 350 ms guard against double taps stays. Don't bring the recheck back.
- **Global bar**: "Make it 3 now then when we're 300+ go to 4". 2 under 100 lists, 3 until 300, then one more per 100 (`globalScores`).
- **Your own map opens on visited parks** (it was only other people's). A log with nothing in it opens on everything.
- **Explore tiles** centred with bigger names. **Worth adding nearby**: Shortest detour / Most new, and 1+ 2+ 3+ 5+ 10+ (the most any one rider on
  the trip gets). Opens on shortest, 2+: at 1+ it was a column of Miner Mikes. Remembered in `ch_trip_near`.
- Coast2coaster import: "skip". The rest is in the next entry.

### 2026-12-24: bulk re-rank, private trips, top 200 boost
Carter: "8 yes let's try it. 9 definitely. 10 yes. 11 yes. 12 let's skip it".
- **Re-rank** (Edit on your rankings): tick rows or give a range, then Re-rank (all come out, each placed again two at a time) or Unrank. Until a
  ride is placed, every save and Cancel still has it at its old spot (`fullOrder`), so stopping half way loses nothing. A category moves as its row.
- **Private trips** (`trip_links.private`, 563, run live): only the owner and the riders on it can open it or see it on /trips; others land on
  the planner with "That trip is private". Its lines leave /updates (`forgetTripActivity`) and don't come back if it goes public. Named trips only.
  The reads must never fall back to a query without the column on just any error, or a private trip opens to everyone.
- **Trip planner**: Worth adding sits above the Credit list, which folds (`ch_trip_credits`). A park with an unridden Global top 200 coaster counts as
  half its detour (or one extra new credit per such ride), shows whatever the minimum, and says which coaster.

### 2026-12-24: the data sync failed every second run
Queueing the sync runs (Dec 23) had a side effect: a queued run checked out main as it was when it was queued, then replayed its data files over the
ones the run before had pushed, and conflicted. It now takes main fresh after the wait, and starts over if main moves again.

### 2026-12-24: Remove credit on the coaster page
Riders kept asking how to remove a credit. The You card on a coaster's page now has **Remove credit** where "+ Add to credits" was (Carter: "1 yes").
Add past credits (/welcome?add=1): the checks already in your count were locked; unchecking one now asks, then removes it (Carter: "yes let people
uncheck them"). Same for a check saved earlier in the run. Proposed, not decided: Remove in every opened row, a
"Remove credits" button beside Add missing credits, and Undo.

### 2026-12-24: Global pull toward the average halved
`m` in app.js globalScores is half what it was. Falcons Flight (3 lists, all #1) went #38 -> #21. Carter picked half over 30% less (#32, top 3
unchanged) knowing it puts Eejanaika (13 lists) over VelociCoaster (100) and Dinoconda (5) at #9. A quarter would let three lists reach #6: too far.

### 2026-12-24: desktop profile header, tried and put back
Buttons in one row on top with the numbers left of the skyline was live for a few minutes. Carter: "go back to how it was ... this is less
clean i think". Three stacked buttons over the skyline's top is fine.
Shipping it to look at was fine ("no shipping it was fine most of the time those are good"): keep doing that for small changes, and undo if asked.

### 2026-12-24: /stats, public
`stats.html` (Carter: "should we make a public-facing stats page kinda like admin?" -> "Build stats page"). Counted in the browser from
/api/rides-all and /api/rankings-all, so no Worker route. Never a rider's name, page views or sign-ups; the test account is left out;
relocated rides are one; fairs are not parks; a list needs 5+ rides for its #1 to count. The year tab shows last year through January.
Linked from Explore (a small link beside "All riders"; a tile was too loud, Carter same day) and the sitemap. If rides-all gets too heavy, move the tally into a cached Worker route.

### Optional credits (2026-12-24, migration 590)
Riders see a small "+" after the name (Carter, 2026-12-28: "a little + ... instead of the word bonus", "further away from the coaster
name tho"; it was the word "Bonus" from 2026-12-25), everywhere it is listed
(`CoasterHub.bonusTag(c)`), and counted normally: "say I had it I'd say 611 not 610+1".
Carter on Dudley Do-Right's Ripsaw Falls: "make it a special category where when you say you've ridden everything it doesn't select it ... most
people don't count it as a credit but if people want to they can", then "track it as a normal credit but put a flag on it so it shows at the
bottom". `coasters.optional = 1`: its own Optional list under Operating on Add past credits, skipped by Check all, last among a park's open
rides (`lifeRank`), a line on its page, and never what an "x of y ridden", a finished park on the map or a trip's "new" waits for
(`countable`, `isNew`). Everything else is an ordinary credit. Restored with its own id and its 4 riders' 7 rides from `rider_archive`.

### Import reads ride counts and dates (2026-12-24)
Carter: "say someone has a list of the same coaster 20 times or a column of realistic numbers next to coaster names use those. or even
better if they have dates import it as dated". In import.html each parsed line can carry `n` and `d` (`takeCount`, `takeDate`, `pickCols`):
- Counts: "x20", "(20)", "20 rides", a Rides/Times column, or an untitled column of small whole numbers that repeat (a rank never does).
  One that could be a score out of ten starts unticked. A numbered list is still a ranking and its repeats are not rides.
- Dates: a column (Excel's date cells included), on the line, beside a park, or a line of their own. Month or day first is read off the
  list itself, else the device; a button swaps it. A day outside the years the ride ran goes in with no date.
- A number beside a "first ridden" date, or beside a coaster's only date, is a total: one ride dated, the rest not.
- `planOf` tops up and never doubles: the live count is read again just before saving, so importing the same list twice adds nothing.
  Coasters already in the count with rides missing are the "More rides" group. An old undated credit is left as it is.
- The Worker takes each entry's own `d` in a bulk call (about 800 rides a call). `node tools/test-import.mjs` drives the page.

### Import matching, measured (2026-12-25)
Carter: "/import still has some trouble ... not finding matches that it should". Tested against 5,949 real (ride, park) spellings from the
linked open records: 614 not found before, about 275 after, wrong picks no higher (~42, mostly errors in those records). In import.html:
- `norm`: "&" and "n" are "and"; ", The" at the end is dropped. `alike` compares telling words, a rare word counting for more.
- `findCoaster` answers with `sure` when the name itself matched. Only a sure match may move a line to another park.
- `placesLike`: parks sharing a name ("Adventureland"), extra words ("Dorney Park & Wildwater Kingdom"), a town ("Kaatsheuvel"). One such
  park with the ride: partial match. Several: ask. A line whose own park has something close is never moved (Tokyo's Big Thunder Mountain).
- Two sides ("Gemini", "Monstre") are always asked, never guessed. "Bat"/"The Bat": the running one, or the year in brackets.

### "Did you ride these today?" (2026-12-25)
Riders filling in old visits saved them as today, nearly all within minutes of joining. In the first 24 hours of an account (`newHere`, off
`created` in /api/users) /log asks once per page when Today is only the default; not at the park, not once a day was chosen. Carter: only
"a day-you-register kinda thing". The three answers look equal on purpose.

### Places lists (2026-12-25)
Home's "129 parks, 26 states, 12 countries" opens your parks, or a sheet of states or countries (`placesSheet`), each row going to
/credits?view=parks&loc=<region> (`*US` for all states). An /admin tile opens everyone's (Carter: not linked on /stats) (`countryTally`,
`countriesSheet`): credits and riders per country, each linking to its location page. The profile's own Oldest record counts years run.

### /import, cleaned up (2026-12-25; Carter: "yes please update import")
Five things they said yes to: (1) a ride whose name matches to the letter at the ONE park that fits goes to Ready even when the park is spelled
differently (`matchLine().easy`); still asked about when the line names two parks ("A; B") or a park we have that lacks the ride. On the 5,949-line
benchmark partials went 892 -> 232. (2) Order is Not found, Partial match, Ready. (3) The paste box folds to one line with "Edit list" once read
(`fold()`). (4) One short row per match: our name, our park, "You wrote ..." only when it differed; the inner scroll boxes and the per-row ride
drop-down are gone ("Change" does that job). (5) `.addbar` is sticky, above the tab bar on phones. Also: `norm()` gave every Korean/Chinese/Cyrillic
name the same empty key, so any such park matched one random park; those now keep their own letters.

**Racing Unit E.R.S. (7408, "Babylon Park", Israel) is NOT merged.** Carter thought it was London's Energy Recovery System (3311). Babylon Park is an
Israeli chain, and a web search shows "Racing Unit E.R.S." (SBF Visa, 2021) listed for the Tel Aviv branch; jacob holds both. 608 had merged his first
entry (7399) and it was added again. Carter, 2026-12-25: "Yes", keep it (612): now at "Babylon Park (Tel Aviv)". Do not merge.

### 2026-12-25, 12:14 am Pacific: the database move was tried and put back
Carter: "Do the thing rn", "Just run it now don't need 10 min gap", then "Revert if you're having any issues please". Saving was paused about 6
minutes (08:14:28-08:20:40 UTC). Copy: ALL THE SAME, 73 tables, 603,594 rows. After the switch, `compare` stopped twice (08:18:3x, 08:19:0x): one
/api/status answer said live2, the next original. A minute later six of six said live2, but it was reverted as asked: OLD is live, saving open,
checked. No row differs between the two. Cause: most likely old copies of the Worker still answering for up to ~90 s after a deploy ("original" is
also what /api/status says if reading db_marker fails, so that is not certain). Before another try: make /api/status tell those two apart, and
wait until many answers in a row agree for about 2 minutes before comparing. NEW (07f434f1) is no longer empty: `copy` needs a fresh empty database.
The scheduled retry is off; do not try again unless Carter asks.

### 2026-12-25: the database move is DONE. Live = `coasterhub-live3`, f9fa05d4-c39f-434b-bccd-b5c5c0fd2ec2
Carter: "Try again now?", "keep going". Saving was paused 08:25:56-08:34:40 UTC (under 9 minutes). Copy and compare: ALL THE SAME, 73 tables, 603,593
rows. What made it work: after each deploy, wait until /api/status answers agree for ~2 minutes (the pause itself read 5 of 6 at first), so the
earlier failure was deploy lag. /api/status now says "unknown" when it cannot read db_marker.
OLD (d4742d82) was rewound twice, read, and brought forward again: it is a full copy of the site at the moment of the move and takes no writes.
**Never point the site back at it**: everything saved since is only in the new one. 611 put back 477 undated rides for five riders (archive 'before
611 ride counts put back'); moonflwer-gutz had re-entered theirs. crpillon had no ranking yet at either time, so nothing to read there.
OLD, the practice copy (a32e95cc) and `coasterhub-live2` (07f434f1) were deleted later that day (Carter: "Yes delete old copies"), after checking live had every table and more of everything.

### 2026-12-25: the Passport picture, redone
Carter: "It's okayyyyy but idk", then "Yes" to a mockup. One big ticket: "Top new coaster" with its photo, picked by the rider's own ranking and never by laps (highest ranked new one; else highest ranked
ridden this year; nothing ranked: the new one highest on Global, no number), then new credits, total credits, rides, parks (visits only in the profile's section); top parks by rides and most ridden below. Park visits =
one park on one day, so two parks in a day are two ("so multiple in one day are separate"); the profile's Passport section says the same. Gone: "1/10 my top
10 ridden", the park tickets. Photos are drawn on a canvas, so the ones whose site does not allow that come through `/api/photo-file`
(only photos already listed for that coaster). No-derivatives (ND) photos are skipped. The credit is on the photo, tiny and faint ("keep it very small very subtle"); Coaster Hub uploads too, your own included (Carter: "do them for coaster hub users too"). Both story
pictures use the site's new skyline.

### 2026-12-25: a fair can be picked like a park (614)
dex added 14 coasters at Hyde Park Winter Wonderland because Log's park box did not know fairs. Eleven were the operators' own rides and were merged.
Now `fair_events` drives it, in the pages only: a fair that is ALSO a park row (Hyde Park, Oktoberfest, CNE, Washington State, South Florida) lists its
operators' coasters on Log and Add credits, and its park page links the operators; typing any other fair on Log finds who runs it. The ride is still the
operator's row. It lists all of an operator's coasters, not only the ones that have been there. The Hyde Park row stays (Santa's Spinning Coaster went to Buwalda's Spinning Christmas Coaster, Carter's call, 615): Runaway
Train and Scenic Railway Roller Coaster have no known owner yet. Spinning Racer (2026) is Lightwater Valley's, so it is not in the fair's list.

### 2026-12-25: what imports could not match (618), more fair operators (619), and a source for Asia
**Imports.** Carter: "6 yes please". Import sends the lines it could not match, and the ones a rider matched by hand, to `import_misses` (once the list has
sat 8 s, and on save). Admin > "Not found in imports" lists them; Done clears a line for everyone and touches nobody's list. A line drops off by itself once a
coaster by that name is at that park. Account deletion and username changes cover the table; the privacy page says so.
**Asia.** Carter: "we're missing a LOT in China/Asia". Nino's comparison was coaster-count.com: its terms forbid scraping, bulk copying and republishing, and part of it is
RCDB's. Do not copy it. Wikidata and Coasterpedia are spent. OpenStreetMap (ODbL, needs a credit) is the usable one: about 120 mapped coasters in China and 31 in
Japan sit over 2 km from any park here, many with no name. Overpass refused requests that day, so park names are still to look up. Nothing imported; ask Carter first.

### 2026-12-25: the check list goes worldwide
Carter: "keep searching addl entries ... also include non-china parks, whatever else is pending from previous chats or already active parks that you think may be incomplete".
`research/world-to-check.md` (W numbers) joins `research/china-to-check.md`; both are on the private page "Parks to check" (was "China parks to check"), with a China / Rest of the world
switch. Never renumber either; the page's own JSON (`#d`) holds every entry, so rebuild from that. Nothing on it is in the database. Carter answers with RCDB screenshots park by park.
Where the W entries came from: Coasterpedia parks we lack; en/de Wikipedia pages of 1,452 Wikidata parks not near ours; mapped coasters over 1.5 km from any park (Overpass); web search;
okiraku-goraku.com's 2017 Japanese list through search summaries (Carter opened both hosts 2026-12-26.
The Japanese list reads fine and all 111 parks on it are compared; its policy allows personal use but no redistribution, so its ride names stay on the private page, not in this public repo. namu.wiki shows
automated readers a browser check (403): do not work around it, use web search). Carter then pasted its South Korea coaster page (last edited 2026-11-15); every ride on it is compared. Left out: Busan Lotte World Sky Plaza's coaster, which never opened.
"Parks I would expect to see" is from general knowledge only, not looked up. Pins that look wrong compare our pin with the same-named mapped coaster.

### 2026-12-25: China list for Carter to check
Carter: "do all of China through osm to find parks/rough ride list ... I can verify against rcdb/other sources". `research/china-to-check.md` (and `.html`, the copy sent) is numbered: Carter answers by
number; nothing on it is in the database. Do not renumber it. Sources: OSM through Overture Maps' public files on Amazon (Overpass was down; read the parquet by range request),
Heartline Coaster's 89 China posts (its WordPress API; host allowed by Carter that day), Chinese guide pages by web search. Adding OSM-derived pins to the site needs an "OpenStreetMap contributors" credit. Japan is next.
Second pass the same day ("Add whatever else you can to China"): 200-221 are new, dozens of others got ride names and a source link; next free number is 222. What worked: one web search per park in Chinese
(park name + "过山车 名称 项目"). Did not help: coaster.cloud (barely any China), Theme Park Review (parks we have). Yinji Animal Kingdom = our Enjoy Animal Kingdom; Liuzhou's Visionland is not our Visionland (Changde).
Carter marks it on a private artifact, "China parks to check" (slug 1752dbd6-6b3a-4c95-a9b7-34452d09a5c7): read their answers with `db_list`, collection `marks`,
doc id `i` + the list number (`i79`, `iR3`, `iQ2`), fields `v` ('add', 'skip' or '') and `note`. Nothing goes into D1 until Carter says they are done.
**Added from the list (620, 2026-12-25):** 1, 4, 12, 15, 17, 21, 25, 27, 28, 29, 30, 31, 221. Carter would rather go park by park in chat than use the artifact, and "really want[s] to reduce
reliance on rcdb as much as possible": so add from trip reports, park and news pages first, and ask for a screenshot only where those run out. Carter's screenshot of the Fantawild name list also showed these, not
added yet: Oriental Heritage (Zhengzhou; likely 方特东方欲晓, being built), Fantawild Adventure (Jingzhou; nothing found), Fantawild Sci-Fi (Chongqing, 28 April 2006 to 31 August 2020, coaster unnamed), Heze Boonie Bears (no sign it
opened), and Shangqiu, Kunming, Shiyan, Luoyang and Xinjiang (probably planned). Qingdao also has a new Boonie Bears park (due June 2026, a coaster in the news). R1-R6 and R8 are missing rides at Fantawild parks we have.
**Third pass, same day.** Carter: "I can confirm all of them against rcdb so make a list of parks you want to double check/dont have any info on ... okay if this list is hundreds of parks long we can update it over next couple
weeks ... as much of an open source baseline as available". The list (313 entries, .md only now, plus the artifact, whose buttons are now Confirm / Skip) adds 222-231 (Fantawild), N1-N8 (questions on what 620 added) and
G1-G63 (blanks in Chinese parks we have). Next free number 232. Looked again for a China-specific database: only top-ten listicles; coasteratlas.app cites RCDB for its specs, so don't use it; no public register of rides found.

### 2026-12-26: Big Airs, SEVEN, and the last of Coasterpedia (623-625)
- **SBF Visa Big Airs** is its own category, split from SBF Visa Spinners by Carter's RCDB list; 216 knows the model. New model string `S&S Axis`. SEVEN's five Saudi parks came from Carter's screenshots.
- **624** added the 106 real leftovers. "alpine slides belong out too right" (Carter): yes, out like summer toboggans; alpine coasters on rails count. The loose name matcher had hidden rebuilds at one park
  (Tivoli 1843/1887/1902, Kennywood's 1910 Racer), so check rebuilds by opening year, not name.
- **Wonderland Eurasia**: "call the wonderland eurasia coasters as closed 2019 ... 2019-2019 for a bunch is okay" (625).
- Casino Pier has three: Wild Mouse (1960), Wild Mouse (1965), and Wild Mouse (1999-2012, relocated to Scandia). Carter had the two riders on the 1965 one moved to the last (626).
- Global rankings with a 3-list minimum instead of 4: 1,095 ranked would be 1,275, highest newcomer Manta (SeaWorld Abu Dhabi) near 42. Carter: "Lower it to 3" — so 3 until 400 lists, 4 at 400-499, 5 at 500.

## 2026-12-26: imports save whole, added coasters go on the count

`addRides` used to write batches of 90 inserts; Mason's import stopped at exactly 90 when the second failed,
with no feed line. It now writes at most three `json_each` statements in one D1 batch (a transaction), and
/import sends parts of 5,000. A coaster added from /import with no days or numbers goes on the count at once
(`/api/credit`); Log's list mode does the same, a day still needs Save day. Migration 648 put Mason's 59 back.

## 2026-12-26: an imported list is kept until it is on the count (650)

/import posts the list to `/api/import-list` the moment it is read (`keepList`), with the hand-picked rides, and
again as it changes. Add marks it saving, then done or failed with the error; a connection or 5xx failure retries
twice, rereading the count first. Next visit, a list never added is offered with Open it / Discard. Admin has
Unfinished imports. Kept 30 days once added, 90 if not, 20 a rider; deleting an account deletes them; on /privacy.

(2026-12-26, later: Carter had the totals and rides-by-year card taken off the top of Credits > Visits: "pull the bar off the top of visits". The year headings stay.)

## 2026-12-26: /import "Sent to Coaster Hub", shorter partial matches; /sources without models

Not found is now "Sent to Coaster Hub" (Carter: "just say 'added to the database' rather than skipped than i can sort through them with
you"; it says sent, because nothing is added until someone sorts it). Lines with no park go to Admin too, up to 900 a list. A miss is keyed by
the park AS WRITTEN (`t`), so a match made on a second read clears the first; before, "Racer, King's Island" stayed in Not found after Mika had it.
Matching: a side named in brackets ("(Pulsar)" for "(Pulsar/Green)"), a typo at the one park that fits, "indoor" ignored in park names.
Partial matches are three short lines on a phone (ride, park, "what was written"), one on a wide screen.
Migration 655 credited jens (20) and ethank25 (5) from the old lines. /sources leaves model and steel/wood out of every total and the table.

## 2026-12-26: nobody can log a coaster that hasn't opened

A rider had Magic Kingdom's unbuilt "Unknown" (3119, deleted in 656). /welcome's Check all had
skipped unopened rides since 2026-12-09 and tapping one by hand since the 24th, hours after they
did it, but /log, /import, rankings and the API still took one. Now the Worker's `unopenedIds`
drops or refuses them on every ride write, and `CoasterHub.notOpen(c)` hides the controls. The rule
is "no year announced, or a later year", not `building`: a ride due THIS year may have opened early
or soft-opened, so it can still be logged by hand (Check all skips it).

**Suggest a fix takes several kinds** (Carter, 2026-12-26): stored comma-joined in `fix_suggestions.kind` ("name,dates").

**Asia photos, options found 2026-12-26, none built** (China 130 of 597 coasters have one, Japan 133 of 339, South Korea 26 of 57): our
Commons/Openverse searches use the English name only, so searching Chinese/Japanese/Korean names is the first thing to try.
Photo Korea (data.go.kr 15101914, about 100,000 photos, KOGL Type 1, needs a free key) and Taiwan's media.taiwan.net.tw
(CC BY 4.0 compatible) are official; Photock and PAKUTASO (Japan) are free without credit, hand-picking only.

**Map zoomed out** (2026-12-26): at zoom 6 and under, `cull()` leaves off a disc within 7px of a bigger park's (it was hidden under it).
Europe went from 789 discs to 289 and about twice the frame rate on a slowed phone. Next step if it is still slow: draw the discs on one canvas.

**Credits, top of Visits** (Carter, 2026-12-26: "shoudlnt we have ride count here too? and something else on top it's sooo plain"): the rider's head says
rides beside credits and ranked when there are more of them (`riderHead`, so Map too), and three photo tiles sit over the days (`drawTops`: most ridden,
most visited, biggest day). Not the totals and rides-by-year bar Carter had removed the same day. Hidden while filtering or with fewer than two tiles to show.

**Waiting bubbles** (Carter, 2026-12-26: "yellow for photos and red for new coasters. you know like iphone notification bubbles"): admins only, on the header
picture, from `/api/admin/waiting`; the coaster count is the Added by riders list (`riderAddRows`). 99+ past 99. Two corners, so two 99+ never overlap. Tapping one opens its queue.

**"10 photos approved"** (Carter, 2026-12-26: "make it send after ~30 sec of no photo activity"): one push per rider, sent 25 seconds after the last approve or reject by anyone (Workers ends
leftover work at 30), opening the coaster, or their page when it covers several. `photo_uploads.told` (664) marks what has been told; the 15-minute cron sends anything missed. Nothing for a rejection or your own photo.

**Data review and the pushes that need doing** (Carter, 2026-12-26): "Sources review" is now "Data review" in everything read (the address is still /sources/review). In the Account menu admins get Admin, Data review,
Photo review (with the waiting numbers), Change password, Sign out. Carter's phone: photo, coaster_added, fix and report pushes open with "Photo review:" / "Data review:" / "Report:", go to that page and
stack apart from everyday activity (iOS thread-id `review` / `activity`; `ADMIN_TODO`). Still only to ADMIN_PUSH_TO, not Keltan. No app build needed.
Everyday activity pushes are silent (Carter, 2026-12-26: "Silence activity"): they still show, only the review ones make a sound. Riders' own notifications keep theirs.

**/users: "Friends" is anyone you follow** (Carter, 2026-12-26, about a rider who doesn't follow back: "just so it feels like friends to someone on my side"), as on Home. It used to need both ways. Only the follower sees it; nothing is written to `follows`.

**Ranked by lists: you and your friends, then one count** (Carter, 2026-12-26: "do we even still need these ... really busy with a lot of people"): `whoByPlace` names you and riders you follow, then "+80 more riders" opens the whole list with every name (Show fewer closes it). Signed out it is just the count. Five or fewer in all are shown outright.

### Map discs on one canvas (2026-12-26)

Carter: "coloring is weird? it's still so slow". Each park was a page element with a shadow; at a
Europe zoom the browser was moving about 600 layers a frame, now 80. `Disc` in map.html is an
L.CircleMarker that stamps a pre-drawn picture (`lookOf` + `stamp`) on a canvas in the `discs` pane;
taps and cards are Leaflet's own. Colours: not-visited runs yellow to orange (the brown end is gone),
closed parks are small grey dots matching their box, and the bar shows both ramps while both boxes are on.

### Dating a ride replaces its undated credit (2026-12-26, migration 667)

Carter: "remove the single undated ride every time someone uploads an actual ride to the database for that same credit",
relocated stops kept apart. `swapTicks()` runs after every write that adds a dated ride (day, import, day edit). It takes only
the tick: the ONE undated row on that coaster, saved before any dated one, when the ride is from before the day it was ticked.
Typed counts, estimates saved beside a dated ride, and rides since the tick stay (68 of the first 596 candidates were such
estimates). An import sends `swap` per entry, because it knows when the list has another undated ride. Every tick taken out
is in `swapped_rides`; `untick()` puts it back when the dated ride is removed and nothing else is left. Archive:
'before 667 undated swap'.
A tick saved before 2026-12-01 has no `added`, and until 669 (same night, Keltan's ArieForce One) the rule skipped it: it now counts as
ticked 2026-09-01, so only a ride from before then replaces it. 669 cleaned up 53 of those (archive 'before 669 old ticks swap'). A credit
with an undated ride left is never "new" on the Passport, which is how this showed: the top new coaster is the rider's own ranking, always.

**Order of a rider's numbers, everywhere: credits, ranked, rides.** Carter, 2026-12-26: ranking every credit is "a 'goal' kind
of", so credits and ranked sit side by side and match once somebody's list is complete. Undated rides stay in the ride
total for now ("keep it for now please"); taking them out was only wondered about.

**Credits tab (Carter, 2026-12-26).** The rider's three numbers are one per line on phones too, under the name. Most ridden,
most visited and biggest day sit above the search and filters at every size: slim strips, stacked on a phone, no sideways
scroll. They stay put in all three views and while filtering, because hiding them would move the search box mid-typing. No
photo credit on them, Carter's call knowing the licences ask for one ("for now it's fine"); the coaster and park pages carry it.

### One profile header (2026-12-26)

Carter: "just keep the same as this -- no reason to have it changing within subpages on the profile ... the fewer display
options the better". Overview and Credits wear Overview's header from one file: `profile-head.js` (markup, follows, share,
report/block, numbers), CSS at the end of `style.css`. The one difference: your own second button is Rankings on Overview
and Add credits on Credits (his ask). The Map tab has no header at all, only the tabs, then the full-screen map ("map opens
fullscreen like normal so no header"). The small `riderHead` is gone.

**Updates: a sitting of logged days is one line (Carter, 2026-12-26).** "Harris logged 512 rides at 24 parks over 36 days", when
one rider logs 3+ parks or 3+ dates, each save within two hours of the next (`foldDays`). It opens to the days. The worker sends
`detail.at` for a day across parks so "2 parks" is never counted as a park. Home leaves out logged days (tickets show them)
except these 3+ day sittings, which are old days being filled in and have no ticket.

**The profile's Passport looks like /stats (Carter, 2026-12-26: "I like the style of the stats a lot").** One night-sky card in both
themes: rides in yellow (new credits when no ride counts are kept), the other figures under a line, then the lines and the share
button. A photo of the year's top coaster sat below it for an hour
and went (Carter: "take out the new this year photo on the website we don't need it. Don't change the IG card"). It replaces the season-pass look with the dashed tear-off. The Instagram picture itself is unchanged.
On desktop (Carter, same day: "restructure so it's not as tall ... parks on the right numbers on the left") the card is two columns,
numbers then park lines and the share button; phones keep the stack.
**A rider with nothing dated this year gets the same card for all time (Carter, same day: "yes add the all-time card").** `allTime` in
profile.html: credits in yellow; parks, countries, ranked; biggest day (when dated), park with most credits, top manufacturer. No
share button. It was hidden before, for about four riders in five (402 of 485 that day).

**A changed day goes into the logging sitting around it (Carter, 2026-12-26: "it doesn't need its own row if within the hour").**
`foldDays`, with the feed's usual two-hour chain: rides the change added count in the logged line, a correction that added nothing
drops out. A change with no logging around it, and a day moved to another date, keep their own rows. The worker sends `detail.now`
(rides the day holds) so the total never runs past the day.

**No section links under More stats (Carter, 2026-12-26: "Don't need the header links below the more stats button").** The chips added
after the 2026-12-21 critique are gone; the second Fewer stats button at the end stays.

**The Passport (or all-time card) leads Overview on every profile (Carter, 2026-12-26: "Move the passport to the top of everyone's
profile"),** above the top ten and Records, phone and desktop. Only your own Getting started card and notes sit above it.

### A ride with only a year or a month (2026-12-26, migration 670)

Keltan logged 2026 rides on coasters first ridden years ago, and the Passport called them new (63 for 16). So Log's "Another day"
opens a second row: the day picked, its month, or its year. `rides.about` holds '2019' or '2019-06' and **`d` stays NULL**, so whatever
wants a real day (visits, park days, streaks, calendars) skips it. The API sends it as `a`. Rules:
- It counts as a ride and a credit in that year, and the first ride is the smallest of `d` and `about` as text, so "2019" is before
  every day in 2019. A 2026 ride on that coaster is then never "new for 2026".
- Visits: a line per park at the END of its year or month, so newest first it sits right under the year's heading (Carter: "make
  years/months show in visits list"). Year on the stub, Delete but no Edit. The profile's Recent visits shows them under the five days.
- Updates: saved as a `rides` row with `about` in place of `date` ("logged 4 rides at Disneyland in 2009"), so foldDays merges it
  into the rider's sitting. The day count leaves it out.
- It replaces a lone undated tick like a dated ride does; a later day never replaces it; "Change ride count" and Merge leave it alone.
- **Data review renames** (Carter, 2026-12-28: "let me rename the suggested coasters"): Added by riders has a Name box saved by Approve; the coasters-to-add tab has one on every card.
  The rider's spelling becomes a 'search' alias, never a shown former name, and the add's own /updates row is corrected instead of adding a "renamed" one.
- **Keltan's 22 that should be 24** (2026-12-27): two 2026 firsts still had an undated tick. A coaster that only opened this year now counts as new anyway (profile.html `isNew`).
  Stunt Pilot's tick stayed because the day was logged as 2027-07-21, too late for the swap; /api/rides and moving a day now refuse a day still to come (`notYet`, not for imports).
- **667's swap is why the 63 was so high:** 46 of Keltan's new-for-2026 had an undated tick, taken out when they logged 2026 days.
  The tick was the only sign of an earlier ride. The rows are in `swapped_rides`.

2026-12-27: on Visits, a year-only line sits at the bottom of its year and a month-only line at the bottom of its month (Carter: "Put the 2026 all the way at the bottom so the start of the year"). It was on top for one evening.

2026-12-27: the yearly Passport is called "Coaster Hub Wrapped" on the profile and the story picture (Carter: "rename it Coaster Hub Wrapped ... everywhere"). The code and ?story=passport keep the old word. The card title carries no name, so it stays on one line on a phone. Same evening it became two lines: "Coaster Hub Wrapped" over "2026 year in review" ("Carter’s 2026 year in review" on the picture).

2026-12-27: Import's unmatched lines are headed "Pending", not "Sent to Coaster Hub" (a rider asked what that meant; Carter: "'Sent' is just bad"). Each has Remove: FIXES keeps 0 for that line, so it stays gone on a re-read or a saved list, and its `import_misses` row is deleted.

2026-12-27: up to 200 rides of one coaster on one day (Carter: "make the max rides in one day 200 not 50"). The clamp is in the Worker twice (add, edit a day), log.html and import.html; keep the four the same.

2026-12-27: Credits keeps its tab and the list's sort in history.state, so Back finds both (a friend of Carter's came back to "Park A-Z" over an A-Z list: the browser restores a select's label, not our sortKey). Any select whose value is copied into a variable has this problem; read the select when drawing instead.

2026-12-27: Carter took about 80 "Use source" values unread; migration 679 checked each and put 28 back (reasons in its header). The clicks leave no log: find them by coaster_sources rowid (REPLACE gives new ones) and the old values in git history of coasters.json. What went wrong, for next time: a page about a park's OLDER ride of the same name linked to the newer one, a two-sided ride's stats taken from the wrong side, and "1975-1979" read as its first year. "Use source" on an opening date now sets yr too.

2026-12-27: the live site no longer carries our comments. wrangler runs tools/build-site.mjs, which writes .site/ (587 KB of notes lighter) and compares each script's parsed tree with the original; one that differs goes up untouched. To undo: put assets.directory back to "." and drop "build" in wrangler.jsonc. The GitHub repo is public, so the comments can still be read there.

2026-12-27: the undated swap (667) makes an old credit look new to Wrapped when its first dated ride is this year: Sean filled in his 2026 days and 45 credits he had since July turned "new". Migration 680 gave those, and 37 more with a tick beside a 2026 ride, a year-only 2025 ride (`about`). Any rider who ticked a count and then logs only this year has the same problem; not changed for others.

## Split by park (2026-12-27)

Carter, on a rider who had logged ten parks in four countries as one day: "is there an easy way for the user to separate this into multiple days". Your own day at two or more parks has **Split by park** beside Edit day (app.js `.vsplit`, `PUT /api/day` with `split`, worker `splitDay`): each park to a day, a month, a year or no date. It UPDATEs the same ride rows, never deletes and re-adds, and moves that park's feed line to the new date. Also asked: a "Did you ride these today?" check when a far-away park is logged as today. Carter: "nah".

### /import results are full-screen steps (2026-12-28)

Carter: "Keep them all checked by default even on the last category. And maybe make dropdowns
fullscreen ... Like a 'next' kinda thing like in /welcome". The pills still open the lists, but
one at a time as a screen with Back/Next (`openStep`/`paintStep`), each a history entry. "Not on
the site" rows start checked: a checked row with a park is a NEW coaster, made by `createNew` when
the list is added (site list re-read first so nothing is made twice; `more:true` on /api/coaster
means one admin push per import). Rows with no park, and any list with over 30 unknown rides, start
unchecked. The row's dropdown says "Select other ride" (Carter's words) and has no "+ Add" line.
The "in order?" question is only the popup now (Carter: "just one pls"); Check the list asks it again.
Dates in an import (same day): one date per coaster is one ride, shown "First ridden Jul 4, 2019".
If most of the dates match when the rides opened, whatever the column is called, `openingDays`
turns "Use the dates" off and says why; the rider can tick it back on. A "First ridden" column is
always believed.

### Which park a line is at (2026-12-28, Carter: "yes fix all four")

Found by replaying the saved import lists (`import_lists`): one heading we missed filed every ride
under it at the park above. In import.html: `findPark1` (resort in front, Mount/Saint), `RESORTS`
(a whole resort or Winter Wonderland: the ride picks its park), `townPark` ("Cedar Point - Sandusky"),
`heads` in parseText (a loose heading counts only if the next ride settles it; a park that is also a
coaster's name only if the next ride is there), and `placeLoose` before matching (three misses in a
row leave the heading; a line with no park takes its neighbors' park as a partial match, never in a
ranking; Left and Right both listed take our two sides). One side alone of a color-named racer is
still asked. `tooFar` and `ANY` keep long lists quick. Other park names go in `park_aliases` with
note 'search' (707). After changing any of this, replay the saved lists and compare; the lists are
riders' own, so never commit them.

## All rides, packed; rider photos in the backup (2026-12-28)

Carter: "What else can we purge to optimize performance. Please back up all coaster-related data".
- **/api/rides-packed** replaces /api/rides-all in `fetchAllRides` (Home, /stats, profiles, compare):
  each rider's rides grouped by day, unpacked in app.js. 110,398 rides: 510 KB zipped -> 122 KB
  (3.3 MB of JSON -> 0.5). /api/rides-all stays as the fallback and for old open pages. No ride ids in it.
- **backup.yml now saves rider-uploaded photos** (`photos/<key>`); before, only profile pictures were.
- **/api/coasters-packed**, same day: the coaster list by column (packCoasters on the server, unpackCoasters in app.js),
  263 KB zipped -> 185. /edit, /import and the static sync still read /api/coasters. Purging rows would not speed
  pages up (they read by index); nothing was deleted from the database.

## Rank more: a category 1 pick in 8 (2026-12-28)

Carter: "1 in 8 actually in the ranking system". It was one slot in three, which came out as 1 in 5
because a run is five long and restarts the count, and past 100 ranked every new category came first.
`unranked()` now counts what is already placed (a category as one), so the 1 in 8 holds across runs and at
any list length. Members of unplaced categories stay out of the ordinary picks; racing pairs are ordinary rides.

## Home opens from last time's copy (2026-12-28)

Carter: "I want it to be zippy quick zoom zoom ... Homepage specifically. Preload data maybe?"
Measured live: `/api/summary` took 1.6-1.9 s and Home's numbers, park day, On this day and
friends all waited on it; older saved lists waited 1.5 s each, one after another.
- **`ch_home`** (index.html, above app.js): the sections' markup from last time, painted while the
  page parses, for the same rider, up to 7 days. On this day only if the copy is from today. The
  fresh ones replace them through `CoasterHub.samePut`, which writes only when different.
  **Bump `HOME_V` when a Home section's markup changes** (as HERO_V for the hero).
- **`ch_feat`**: the featured coaster is picked and its photo loaded at the END of a visit, for the
  next one. Still a new one each time.
- Your hero numbers come from your own rides and ranking, not `/api/summary`.
- **`ch_acct`** (no email in it): `CoasterHub.me()` answers from it while the site is asked behind it;
  if the site says otherwise the page reloads once. Not on STRICT pages (account, admin, review,
  import). `ch_fol` / `ch_users_at` do the same for your follows and the rider list. Any non-GET to
  /api/ drops them (the fetch wrapper by `noteWrite`), so a new write needs nothing.
- sw.js: a saved list from the last day waits 0.5 s for the live one (was 1.5), coaster and park
  lists not at all. `/api/park-days/archive` stays out of SHARED: /park-days must show a day just logged.
- worker.js: queries asked together, table checks remembered, edge copy looked for before the
  account, and coasters-packed/parks carry an ETag (304 when unchanged).
- `tools/test-import.mjs` fails one check ("asks: Python Pit @ Jeepers!") from before this: the park was added since.
- **The database has a budget: "D1 DB is overloaded. Too many resources consumed within a 10 second
  window."** Seen live that day by asking for the big lists back to back. Signed-in readers used to
  read the four per-rider lists live on every page (since 2026-09-29); they now share the minute-old
  edge copy, except for ten minutes after their own change. If the database refuses, a shared list goes
  out as it last was (`?last`, kept a day), and `busy(e)` stops the "that table is not there yet"
  fallbacks from answering with a partial list. Put `busy(e)` in any new catch of that kind.
- Check it with the **Speed check** action (it prints an error's own words).
- **What was eating that budget:** `DOUBLE_SQL` (who counts a Möbius coaster twice) read 4.5 million
  rows, 0.8 s, on every summary and park-days read, to find five riders. `coasters CROSS JOIN users`
  makes it start from the few Möbius coasters: 12,000 rows, 4 ms, same answer. When something is slow,
  run its SQL in D1 and look at `rows_read` first.

## 2026-12-28: "Which location did you ride it at?"

Carter, on a rider's adds with no branch (Twist-N-Shout at "Malibu Jack's"): *"so next time they log in they get that as a one-time thing and their count updates automatically so it doesnt have go to through you again"*. `place_asks` (718) is one row per rider and coaster. `/api/auth/me` carries `asks` when one is open, app.js `askPlaces` shows the question on any page but the forms, and worker `placeAnswer` archives, then moves that rider's rides and ranking as a merge would; the branchless row goes once nobody holds it. The choices are the same ride name at parks called "<park> (...)". "I'm not sure" is an answer: nothing moves, never asked again unless an admin presses Ask the rider again. Tapping away asks again next visit. An asked add leaves Data review and the admins' number until it is answered; a "not sure" brings it back.

**725-726 (2026-12-28).** Bradley Edholm's import left names like "Duel GP (left) GP (left)" and "Vietnamese / English" pairs: 43 coasters and 13 parks renamed,
the old names kept as search aliases. Carter: "Minor renames are fine but don't merge/delete anything on his without asking first." So these wait for a yes:
Tusenfyrd = Tusenfryd, Parc Saint Pual = Parc Saint Paul, Chaunlord = Chuanlord, Palenteology = Paleontology, Suôí Tiên Park = Suối Tiên Theme Park,
Bodet/Bufkens = Jeffrey Bodet/Rene Bufkens, Thunder Road (L)/(R) = 1240/1241, the ": 1 Credit" list headings (7949, 8133, 8147, 8139), the empty 7873, and Berg & Tal 6772 into 6213.
Duel GP and GP Racers are two different rides (suzukacircuit.jp). 726 is the Butler and Ray Cammack pass; butleramusements.com was not reachable for it.
727: countries (from the rider's own list) for the 146 import-made parks that had none; most still have no pin. Neo Geo's two Montanha Russas (6724 Barueri, 8248 Guarulhos)
stay separate: Bradley holds both and lists them apart, so merging would cost a credit. The red number on an admin's picture now counts new coasters + open fixes (`/api/admin/waiting`).
729: Carter approved those merges from a full list, all but eight counted twice at Tusenfryd (5) and Parc Saint Paul (3), which wait for Carter (ids in the file). Bradley 2,190 -> 2,187.
Esquilandia - La Aurora Zoo is NOT a typo: the rider lists it as a second location.
730: Carter then said yes to those eight too. Bradley 2,187 -> 2,179. Archive: "before 730 bedholm doubles".
732: Minifigure Speedway (Legoland Windsor) split into Team Allstars (1355) and Team Legends: two separate
tracks, so not the Mobius box. Holders stayed on Allstars. Archive: "before 732 minifigure split".
Bradley's own printed count from another tracker (2,207) was compared with the account by reading it from
images: 7 credits looked wrong, 23 were missing that we had, 15 were not on the site. 733 (Carter: yes) put that
right: 2,211 credits, 2,213 with both sides of Racer and Grand National; all 509 rankings kept (one moved to
the same ride's right entry). Archive: "before 733 bedholm to 2213". The extras over the printed count are all
word for word on their own pasted list (import_lists), not made by the matcher. 734 merged one of them, Fils du
Dragon (7939), into Fort des Pirates (855), its later name: 2,212.
735: 18 more of that import's coasters merged into the rows we already had (Carter: yes). Archive: "before 735
bedholm duplicates". Greenland's two stay Milky Way (Fujin) and (Raijin) (737; Carter: "should be good names"); Betty's Beehive Coaster is
Busy Bee Coaster; Suoi Tien follows Carter's screenshot, with the closed Mini Roller Coaster (Old) and Skyrush (soon).

2026-12-28: Bradley Edholm's first-ride dates went on from their printout (740): 1,177 whole days in `d`, 1,031 months/years in `about`, one undated ride per coaster. Not on the printout, so still undated: Tramore's Wild Mouse, Edelwies' Train, Blackpool's Ghost Train, the two Mexican street fair rides, and Primetime Carnival's Dragon Coaster (probably Belle City's Dragons Nest). Gusano moved to Center Park, Peru (739; city and pin unknown). The dates show five credits on the newer version of a rebuilt ride: Fire In The Hole, GhostRider, Lightning Rod, Big Thunder (Magic Kingdom), Butterfly (Schloss Thurn).

2026-12-28: twelve of Bradley's credits moved to the right coaster (741): six parks from their own list, five older versions the printout's dates pointed to, and Alpen Blizzard merged into Fogo do Dragão (same ride, relaunched 2025-04-12). Total still 2,212. Primetime Carnival's Dragon Coaster stays undated (Carter: "Keep the date off dragon coaster").

**A coaster's own state** (2026-12-29): Carowinds sits on the NC/SC line, so `OWN_PLACE` in app.js gives nine of its coasters South Carolina by station (Carter's list; Flying Super Saturator and White Lightnin' unsure, left NC). Use `CoasterHub.regionOf(c, parks)` for where a COASTER is, never `parks[c.park].region`. A bare `US` region no longer counts as its own country. Showmen left as US: Butch Van Hull, Jeepers, Track Family Fun Park (746).

## 2026-12-31: old and new versions of a rebuilt coaster

One page with an Old/New switch (`#sidepick`), and racing pairs the same with Left/Right ("They won't have separate pages at all is
the goal", "racing coasters should start to show this way too"). Under it each side/version is still its own row and credit, but they share ONE address ("With one url for both"):
the new version's, or a set's plain name (`tabsOf`/`pairAt` in coaster.html, `pagePreview` in the Worker). The switch redraws in place (`show(c)`), with
a slide, and remembers the side in history.state. An old link to a side opens on that side. Versions also get "a Möbius-type checkbox that says count as two credits". Migration 785:
- `coasters.ver` = the new version's id, on both rows. All count as two credits and two rankings unless the rider unticks the box
  ("Maybe make them all two separate rankings by default"). On Global they follow the
  racing-pair rule: one row on two places ("15–16"), or rows of their own when 10+ apart ("just show New/old as a racing pair. And same
  rule group them together unless they're far far apart"), through `racingFamilies`. That ended `ver_one`/`ver1` (one Global entry for
  Tremors and the Big Thunders, same night); the column is unused. Fire In The Hole is "totally separate": none of this.
- On /rankings a pair is a `racing:true` category (`addRacers`), so placing the first asks "together?"; one already ranked apart is left out.
- `version_credits` (user_slug, ver, two): what a rider ticked. Everyone holding both on the day was written in as two.
- Server `oneRows` gives [folded, kept] rows; clients fold them with `CoasterHub.foldKey(log)`. Any new count of a rider's credits must
  use it, not `rideKey` alone. Global counts each version on its own (`rideKey`).
- /category has an "Ungrouped" list of what the × on /rankings waved away (`prefs.kept`), each with "Bring back" (Carter, 2026-12-31: not
  an undo button, "some way you can go into the categories page and make it show up again").
- Search lists each side and version on its own row, opening the page on that side. One row per page was tried and undone the same night: "keep them separate in the search bar because they're separate on park lists".
- The switch sticks under the top bar on scroll, and flipping keeps your height on the page (Carter, 2026-12-31).
- Counted as one, both versions' rides show as the new one everywhere (`asCounted`); only the coaster page says "1 on the old version · 16 on the new". "Ridden: Old / New" boxes were tried and dropped the same day.
- The two-credit box shows with rides on both versions, or on one with dates on both sides of the rebuild; ticking then puts each dated ride on
  its own version. The box never touches rankings ("Keep all rankings as they are"): counted as one, /rankings asks for one place only (`ONES`), and Add coasters still offers the other version.
- Site search lists a ver1 coaster once. To add another: set ver (and ver_one) on both rows, and write its holders of both in as two.

2026-12-31: **/how-credits-work** ("a whole page describing 'bonus' coasters and how coasters are counted"). Carter pointed at coaster-count's tutorial as a
baseline; it can't be reached from here and its terms forbid copying, so the text is our own, from the rules above. Linked from a bonus ride's page, the sitemap and
nowhere else. Butterflies became Bonus the same day (792).

2026-12-31: **log flumes and shoot-the-chutes will come off, but not yet** (Carter: "dont remove any yet i want to eventually though"). Wait for a clear go. The 14, about 120
credits: Dudley Do-Right's 7323, Chiapas 7958, Tiana's Bayou Adventure 7736, Splash Mountain 8008 (Disneyland) and 7875 (Tokyo), Catapult Falls 7765, Coal Cracker 8010,
Aquaman Splashdown 8031, Tukkijoki 4535, Rio Bravo 7744, Bugs' White Water Rapids 8030, Timber Falls 7984, Aquagaudi 7929, Splash Chute Ride 3233 (by name only).
Staying, as they run on coaster track: SuperSplashes, PowerSplashes, Jurassic River 3079, E-DA's Flume Ride 2370, Wonder Splash, Water Jumper. Unsure, no riders: Aqua Shoot, Aqua Dive (2),
Water Shoot, Dream Splash. When it happens: recount, archive everyone holding one first, then update /how-credits-work and the Bonus line in CLAUDE.md.
The page's "What counts" table has a Count that opens a searchable list per kind; `kind(c)` in how-credits-work.html sorts them by model, with a few ids for rides that have none.
It says log flumes are not counted while the 14 are still on the site: Carter's order, the removal comes later. Flumes on coaster track count as water coasters.

2026-12-31, Disk'Os by hill (793; Carter: "two disko categories - with and without the hill"): model `Zamperla Disk'O Coaster` = hill in the middle (Disk'O Coaster, Skater Coaster), `Zamperla Disk'O` =
plain halfpipe (Disk'O, Mega Disk'O). Monkie Kid's Cloud Surfer is in the plain one until known. All 14 flumes and chutes carry the + until they come off (794).
Not on the site yet, from Wikipedia's lists (asked Carter which to add). Hill: Le Disque du Soleil (Le Pal), Girabugia (Miragica), The Invader (Rainbow's End), Disk'O (Wonderland Eurasia), The Riddler
Revolution (WB World Abu Dhabi), Spinosaurus (Djurs), Spin Blast (Beto Carrero), Lunar Express (Orion VDNH), Cyclone (Dream World), and Air Walker (Carowinds; Coasterpedia says no hill). No hill: about 70.
Bayern Kurves: Kiener, Charly Schweig, Lauwers (showmen), Concorde (Playcenter), Flower Jet (Adventureland NY), Grand Prix (Blackpool), Luv Machine (Funtown), Pony Express (Bobbejaanland 1976-1996),
Wild Bull (Carowinds 1979-1998), Knoebels' (under construction), Chance's Olympic Bobs (Coney Island Cincinnati 1968-1969).
Later the same day the flume row became "Special*" with its own list (Carter: "only a select few are added on the site for specific reasons. e.g. dudley's because it includes the hill"). So the removal is
probably most of the 14, not all: ask which stay. `FLUME` in how-credits-work.html holds the ids.

2026-12-31, credits page: no-hill Disk'Os, other log flumes and alpine slides are Not counted (outside example links); the select flumes just say Bonus. 795 added the hill Disk'Os and Bayern Kurves. Air Walker left out (reviews describe a plain halfpipe). Three no-hill Disk'Os are still on the site with riders (8189, 8190, 7814): Carter to say. Carter may write a short why for each select flume later.

2026-12-31, log flume picker (798, table `flume_calls`, `/api/flume-calls`): the bottom of /how-credits-work has an admins-only list of 66 flumes (Include / Don't include / why). Included ones with a reason show to riders in "Log flumes that count", above "Something look wrong?" (Carter's wording). An answer is only a record: once Carter has decided, add the included missing ones (check another source first) and take off the rest (archive riders, ask first).

2027-01-01, flume decisions applied (799): 17 flumes off (64 rides, 33 riders, archived as 'before 799 flumes'; Bradley 2,210 to 2,198), 6 added as Bonus. Battersea's Water Chute moved to Dreamland and Belle Vue's became Blackpool's Vikingar, but those two are marked No: asked Carter. MACK/Intamin/ABC water coasters marked Yes stay ordinary credits unless Carter says otherwise. A new included flume needs its id in FLUME in how-credits-work.html.

2027-01-01, later: the flume picker moved to the bottom of /admin; /how-credits-work lists every Yes that is on the site, with Credit or Bonus (reasons optional). Dreamland's Water Chute and Vikingar are Yes and added (800). MACK ones are full credits (Carter); Atlantis, Biberburg, Fuga da Atlantide, Water Jumper and Zum Rittersturz are "debatable", left as full credits until Carter says.

2027-01-01, Carter's standing OK: if jsala (or anyone) adds "Rebal" at Royal Melbourne Show again, merge it into Rebel Coaster (Chants Amusements, 6369) without asking; move any rides with it, archive first (802 is the pattern).

2027-01-01: Wrapped holds on last year through Jan 7 for everyone, then moves on once the rider has a dated ride this year (else last year stays to the end of February, as before). Global cutoff: 5% re-tested at 493 lists, Carter kept 10% (Falcons Flight 8 to 35, Medusa 50 to 121).

2027-01-01: coaster pages list a travelling ride's fairs and years (coaster.html #fairs_wrap, from fair_lineups by coaster_id, the same data the fair pages use). Fairs known only from an operator's schedule (fair_events) are not listed: that does not say this ride was there.

2027-01-01, **linked accounts** (807, account_links): accounts sharing a grp switch into each other from the Account menu with no password (worker /api/auth/switch, app.js switchTo). Group 1 Carter + coasterhubofficial, group 2 Kid Coaster Reviews, Thing 1, Thing 2. An admin account is only entered from a session that began as it (sessions.via), so the test account's login never reaches Carter's. Link others by SQL, only when the owner asks for it: every login in a group opens the whole group. Switching is refused while offline rides wait to send (the other account could not send them). Offered next: log one day for several linked accounts at once.

2027-01-01, **one day for several linked accounts**: /log's date card has "Also log these rides for" with a tick per linked account (log.html alsoFor/saveAlso); POST /api/rides accepts a linked account's slug, every other write is still only your own. Ticks start off on purpose (a day the kids were not on must not land on their counts) and last for the page and its 12-hour basket. It warns before doubling a day one of them already has; a failed one offers Try again; no signal queues them all.

2027-01-01: linked accounts also switch from the name menu (app.js riderBadge, "Your other accounts") on Rankings, Credits, Map and the profile, landing on the same page of the other account. CoasterHub.unsaved (rankings.html) blocks a switch while the ranking has unsaved changes.

2027-01-01: Carter and the test account are no longer linked ("disable the switch for me and test account. Keep it for kid coaster reviews"). Only group 2 is left.

2027-01-01, just past 500 ranking lists: the minimum lists for a Global place is now 2 + one per 200 lists (Carter: "2 for 0-200. 3 for 200-400. 4 for 400-600. Etc"); it was one per 100. Replaced the same day by floor(sqrt(lists) / 5), never under 2 (Carter: "switch it to square root"): 4 until 624, 5 at 625, 6 at 900, 10 at 2,500.

2027-01-02: Home's featured coaster keeps up to 8 cards ready (ch_feat is a list; ch_feat_last the last four shown), so every refresh shows another. With one saved and the next picked 2.5 s after load, quick refreshes or weak signal drew the same one for good (Carter: always Karnan).

## 2027-01-02: unfinished imports filled in (809)

Carter asked for half-complete imports to be finished. Four lists that were pasted but never added
went in as undated rides (one import row each in activity), plus three leftovers on a fifth rider's
list. Left out: a side of a racing pair the list didn't name, and a few lines with no sure match.
Undo by `rides.added = '2027-01-02T10:00:00.000Z'`; before-copies are in `rider_archive`.
Ethan Chiu's, Stein's and Folkert's lists were checked and had nothing certain missing.
Azteka's two rows are now old and current versions.
