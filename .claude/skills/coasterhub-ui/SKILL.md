---
name: coasterhub-ui
description: Use for any change riders can see on Coaster Hub — HTML, CSS, app.js, page layout, copy, a new page or section. Holds the house UI rules, the traps that have each cost a deploy, and the screenshot workflow and pre-push checklist. Not for data-only work (migrations, adding parks/coasters).
user-invocable: true
---

# Coaster Hub UI work

CLAUDE.md and COASTERHUB_HANDOFF.md still apply in full; this is the UI slice of
them, as a checklist. When a new trap costs a deploy, add it to CLAUDE.md's
"Traps" AND a line here.

## Before you start

- **Ask first for major changes** (Carter, 2026-09-27): navigation, page
  structure, a redesign of a whole page, moving where things live. Propose and
  wait. Fixes and small improvements ship straight to `main`.
- Take a "before" look: `node tools/shot.mjs --phone /the/page` (add `--dark`,
  `--desktop`, `--full` as needed) and Read the PNG. Look before you reason.
- Grep for every rule that ALREADY matches the element you are about to style
  (`grep -n "\.hero" style.css`). Most CSS bugs here were an existing rule winning.

## House rules

- The name is **Coaster Hub**, two words, in all copy.
- Heights, lengths, speeds go through the units helpers: `CoasterHub.fmtLen(ft)`,
  `fmtSpd(mph)`, or `lenVal`/`spdVal` + `lenUnit()`/`spdUnit()`. Never
  `Math.round(c.h)+' ft'`. Data stays in feet/mph.
- Light/dark follows the device on phones; desktop has a toggle (`ch_theme`).
  Check both themes, both sizes.
- Phone is the main audience. The bottom tab bar covers the last ~70px; check
  nothing important hides under it.
- Keep copy short and plain; Carter trims anything wordy.

## CSS traps (each has shipped a bug)

- Never use shorthands that reset longhands: `background` (kills
  `background-image/size`), `font` (kills `font-size`). Use longhands.
- A later, more specific selector silently wins (`.hero p + p` beat `.followline`).
  Scope rules to what a thing IS (`.rrow .tiny`), not where it first appeared
  (`.rrow .mhead .tiny`), and not to an element name (`h1 span`).
- `.hero` is `overflow:hidden`: dropdowns/popovers live at the end of `<body>`,
  `position:fixed`.
- Hero padding comes from `--hero-t`/`--hero-b`; never an inline `padding`.
- Avatar circles: `background-origin:border-box`.
- `html{scroll-behavior:smooth}`: pass `behavior:'instant'` to scrolls the code drives.
- Never set `.hero .badge`'s `textContent` on /count, /rankings or a profile.
- `style.css` and `README.md` are CRLF: edit without flattening line endings
  (check `git diff --stat` shows a small diff).

## Cache busting

- Changed `style.css`, `lists.css` or `app.js`? Bump `?v=` in every `.html`
  (one `sed` over `*.html`).
- Changed `#heroyou`'s markup in index.html? Bump `HERO_V`.
- A changed API response the page caches? Bump the request's `v=` param.

## Pre-push checklist

1. `node tools/check-inline-js.mjs` — every inline `<script>` parses.
2. `node tools/test-rides-api.mjs` if worker.js changed.
3. `node tools/shot.mjs --compare` (HEAD vs your edits) on the pages you touched,
   or with no paths for all key pages. Read the `.shots/now/` PNGs for the pages
   you changed and the `.shots/diff/` PNGs for any page that changed when it
   should not have. Phone + desktop, light + dark.
4. `?v=` / `HERO_V` bumped if needed.
5. `site-updates.json`: fold into the newest entry if within 2h, else a new one;
   two sentences max, ~200 chars, rider-visible changes only.
6. Push to `main` (it deploys). After deploy, the **Live screenshots** action
   shoots coasterhub.org (~5 min) and force-pushes the PNGs to the `live-shots`
   branch; read them to confirm what shipped:
   `git fetch -q origin live-shots && git worktree add -f /tmp/live FETCH_HEAD`.
7. Reply to Carter in a few lines: what changed, no test narration.

## The screenshot tool

`tools/shot.mjs` runs the real worker.js over a throwaway node:sqlite copy of
the data, signed in as a local copy of the test account `coasterhubofficial`
(no password; the real account is never touched). `--as carter` to be Carter.
Map tiles and cdnjs libraries don't load in the sandbox, so maps are blank
locally; the live-shots action has them.
