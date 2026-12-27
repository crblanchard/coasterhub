#!/usr/bin/env node
// Every fair on the site and how much of its last 15 seasons (2010-2026, not 2020-21) we have by year.
//   node tools/fair-status.mjs            totals, then one line per fair
// Reads coasters.json (run Sync static JSON first). "Full" years are the ones whose whole ride list was read: fair-full-years.json.
// /admin's Fair tracker draws the same thing with the same rules: change both.
// complete: 12+ seasons, most of them full. semi: 3+ seasons. started: 1-2. none: only its operator is known.
import { readFileSync } from "node:fs";
const R = new URL("..", import.meta.url), J = f => JSON.parse(readFileSync(new URL(f, R)));
const d = J("coasters.json"), full = J("fair-full-years.json");
const SE = []; for (let y = 2010; y <= 2026; y++) if (y !== 2020 && y !== 2021) SE.push(y);
const F = {};
for (const e of d.fairs) (F[e.f] ||= { w: e.w || "", y: new Set() }).w ||= e.w || "";
for (const l of d.lineups) { const f = F[l.f] ||= { w: "", y: new Set() };
  for (const p of l.y.split(", ")) { const [a, b] = p.split("-").map(Number); for (let y = a; y <= (b || a); y++) f.y.add(y); } }
const G = { complete: [], semi: [], started: [], none: [] };
for (const n of Object.keys(F).sort((a, b) => a.localeCompare(b))) { const f = F[n], all = new Set([...f.y, ...(full[n] || [])]);
  const s = SE.filter(y => all.has(y)).length, u = SE.filter(y => (full[n] || []).includes(y)).length;
  G[s >= 12 && u >= 9 ? "complete" : s >= 3 ? "semi" : all.size ? "started" : "none"].push(`${n} | ${f.w} | ${s}/15 seasons, ${u} full, ${f.y.size} years in all`); }
console.log(`${Object.keys(F).length} fairs: ` + Object.entries(G).map(([k, v]) => `${v.length} ${k}`).join(", "));
for (const k in G) console.log(`\n## ${k} (${G[k].length})\n` + G[k].join("\n"));
