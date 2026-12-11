-- Relocations from Carter's screenshots (2026-12-11), parks checked against D1.
--
-- Black Hole (Zierer Hell Diver, 1986): ran in 1989 at the Bottrop park (the site
--   keeps the pre-Movie Park years as "Neue Traumland", row 5251), then at
--   Freizeit-Land Geiselwind as Black Hole (dates unknown; the showmen
--   Schierenbeck owned it from about 1995), then at Geiselwind as Drachen Höhle
--   (2019, row 2059, the home). Adds the Geiselwind "Black Hole" row (closed '?')
--   and fills the stats: 22.7 ft, 1,259.8 ft, 25.5 mph, 0 inversions, 1:15.
-- Marienkäferbahn: already linked (Neue Traumland 1979-85 -> Geiselwind). Nothing to do.
-- Tidal Wave Spinning Coaster: Adventure Island in ORANGE BEACH, ALABAMA (the site's
--   "Adventure Island" is Southend, UK), operating since 2026, ex Jenkinson's
--   Boardwalk Tidal Wave (2019-2025, row 1993). New park + row, linked, the new
--   row the home. SBF Visa MX612: 20 ft, 393.7 ft, 11.2 mph. Pin estimated from
--   the park's Perdido Beach Blvd address.
-- M&D's: the Pinfari RC40 group (Camelot Sorcerer -> M&D's -> Oakwood Creepy
--   Crawler -> Boudewijn Angry Octopus, home 2438) only had "Space Coaster
--   1998-2015" at M&D's. The screenshots split it: Cobra 1998-2001, then it
--   travelled, Express 2003-2004, gone 2005, back 2006 (Space Coaster, so it
--   now opens 2006). Adds Cobra and Express, links them. 36.1 ft, 1,066.3 ft,
--   28 mph, 0:55. Model left NULL like its other rows (no RC40 string on the site).
-- Safe to run twice.

INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Adventure Island (Orange Beach)', 30.2836, -87.5563, 'Alabama, US', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Adventure Island (Orange Beach)');

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Black Hole','Freizeit-Land Geiselwind','Steel','Zierer','Zierer Hell Diver',22.7,25.5,1259.8,0,75,NULL,NULL,NULL,'?','unknown',1),
  ('Tidal Wave Spinning Coaster','Adventure Island (Orange Beach)','Steel','SBF Visa','SBF Visa Spinner',20.0,11.2,393.7,0,NULL,2026,'2026','year',NULL,NULL,1),
  ('Cobra','M&D''s Scotland''s Theme Park','Steel','Pinfari',NULL,36.1,28.0,1066.3,0,55,1998,'1998','year','2001','year',1),
  ('Express','M&D''s Scotland''s Theme Park','Steel','Pinfari',NULL,36.1,28.0,1066.3,0,55,2003,'2003','year','2004','year',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE ((c.name = 'Black Hole' AND c.park = 'Freizeit-Land Geiselwind') OR c.park = 'Adventure Island (Orange Beach)' OR (c.name IN ('Cobra','Express') AND c.park = 'M&D''s Scotland''s Theme Park')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;

UPDATE coasters SET model = COALESCE(model, 'Zierer Hell Diver'), h = COALESCE(h, 22.7), s = COALESCE(s, 25.5), l = COALESCE(l, 1259.8), inv = COALESCE(inv, 0), dur = COALESCE(dur, 75) WHERE (name = 'Black Hole' AND park = 'Neue Traumland') OR (name = 'Drachen Höhle' AND park = 'Freizeit-Land Geiselwind');
UPDATE coasters SET yr = 2006, opened = '2006', openedPrec = 'year', dur = COALESCE(dur, 55), inv = COALESCE(inv, 0) WHERE name = 'Space Coaster' AND park = 'M&D''s Scotland''s Theme Park' AND opened = '1998';

INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE
 (h.name = 'Drachen Höhle' AND h.park = 'Freizeit-Land Geiselwind' AND (c.id = h.id OR (c.name = 'Black Hole' AND c.park IN ('Neue Traumland','Freizeit-Land Geiselwind')))) OR
 (h.name = 'Tidal Wave Spinning Coaster' AND h.park = 'Adventure Island (Orange Beach)' AND (c.id = h.id OR (c.name = 'Tidal Wave' AND c.park = 'Jenkinson''s Boardwalk'))) OR
 (h.name = 'Angry Octopus' AND h.park = 'Boudewijn Seapark' AND c.name IN ('Cobra','Express') AND c.park = 'M&D''s Scotland''s Theme Park');

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '420') FROM coasters h WHERE ((h.name = 'Drachen Höhle' AND h.park = 'Freizeit-Land Geiselwind') OR (h.name = 'Tidal Wave Spinning Coaster' AND h.park = 'Adventure Island (Orange Beach)') OR (h.name = 'Angry Octopus' AND h.park = 'Boudewijn Seapark')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"420"%' AND json_extract(a.detail, '$.ride') = h.id);
-- Then 216 (categories) for the new SBF Visa spinner.
