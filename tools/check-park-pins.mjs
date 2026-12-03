// Finds park pins that are not inside their own region: every park in
// parks.json tested against the real outline of its US state or country
// (point in polygon). Built 2026-12-03 after two passes found 20 parks
// geocoded to a same-named town in another state (migrations 314, 317:
// Paragon Park in Hull, Iowa; Crescent Park in Riverside, California).
// Re-run after any import that pins parks at a town.
//
// The map outlines come from npm, kept out of the repo:
//   npm i --prefix /tmp/geo us-atlas@3.0.1 world-atlas@2.0.2 topojson-client@3.1.0 d3-geo@3.1.1
//   GEO=/tmp/geo node tools/check-park-pins.mjs [min-km]
//
// Prints km-outside | park | region -> where the pin is. Coastal parks a few km
// past the coarse coastline show as "(sea)" and are fine; the default min-km
// (3) hides most of them. A pin in another state or country is the real catch.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const GEO = process.env.GEO || '/tmp/geo';
const req = createRequire(path.join(GEO, 'x.js'));
const topo = req('topojson-client'), d3 = req('d3-geo');
const minKm = Number(process.argv[2] || 3);

const parks = JSON.parse(fs.readFileSync('parks.json', 'utf8'));
const us = JSON.parse(fs.readFileSync(req.resolve('us-atlas/states-10m.json'), 'utf8'));
const w = JSON.parse(fs.readFileSync(req.resolve('world-atlas/countries-50m.json'), 'utf8'));
const states = topo.feature(us, us.objects.states).features;
const countries = topo.feature(w, w.objects.countries).features;
// our region names -> world-atlas names, where they differ
const alias = { 'United States': 'United States of America', 'Czech Republic': 'Czechia', 'Bosnia and Herzegovina': 'Bosnia and Herz.',
  'Dominican Republic': 'Dominican Rep.', 'Ivory Coast': "Côte d'Ivoire", 'North Macedonia': 'Macedonia', 'Macau': 'China',
  'Eswatini': 'eSwatini', 'Central African Republic': 'Central African Rep.', 'Equatorial Guinea': 'Eq. Guinea' };
const cBy = Object.fromEntries(countries.map((f) => [f.properties.name, f]));
const sBy = Object.fromEntries(states.map((f) => [f.properties.name, f]));

function where(pt) {
  const s = states.find((f) => d3.geoContains(f, pt));
  if (s) return s.properties.name + ', US';
  const c = countries.find((f) => d3.geoContains(f, pt));
  return c ? c.properties.name : '(sea)';
}

const out = [], none = new Set();
for (const [name, p] of Object.entries(parks)) {
  if (p.travel || p.lat == null || p.lon == null) continue;
  const m = /^(.*), US$/.exec(p.region || '');
  const target = m ? sBy[m[1]] : cBy[alias[p.region] || p.region];
  if (!target) { none.add(p.region); continue; }
  const pt = [p.lon, p.lat];
  if (d3.geoContains(target, pt)) continue;
  let km = Infinity;
  const polys = target.geometry.type === 'Polygon' ? [target.geometry.coordinates] : target.geometry.coordinates;
  for (const poly of polys) for (const ring of poly) for (const q of ring) km = Math.min(km, d3.geoDistance(pt, q) * 6371);
  if (km >= minKm) out.push([Math.round(km), name, p.region, '->', where(pt), p.lat, p.lon]);
}
out.sort((a, b) => b[0] - a[0]);
for (const o of out) console.log(o.join(' | '));
console.error(out.length + ' pins at least ' + minKm + ' km outside their region' + (none.size ? '; no outline for: ' + [...none].join(', ') : ''));
