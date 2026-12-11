-- Spin-o-Saurus / Spinning Coaster, an SBF Visa MX608 spinner (Carter's
-- screenshots, 2026-12-11). Three stops:
--   Wild Willy's Adventure Zone (Fort Walton Beach, FL), as Spin-o-Saurus,
--     2015-05-29 to 2017
--   Wonderland (Amarillo), as Spin-o-Saurus: already on the site as row 5303 at
--     'Wonderland Park (Amarillo)', no opening date, closed '?' (left as is)
--   Zao Island (Valparaiso, IN), as Spinning Coaster, operating since 2023: the home.
-- Stats from the screenshots: 14 ft high, 190 ft long, 0 inversions.
-- Pins from the street addresses, estimated: Wild Willy's at 1306 Miracle Strip
-- Pkwy SE (Carter gave the address), Zao Island at 1050 Horse Prairie Ave.
-- Safe to run twice.

INSERT INTO parks (name, lat, lon, region, travel) SELECT v.* FROM (VALUES
  ('Wild Willy''s Adventure Zone', 30.3963, -86.5925, 'Florida, US', 0),
  ('Zao Island', 41.4610, -87.0480, 'Indiana, US', 0)
) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Spin-o-Saurus','Wild Willy''s Adventure Zone','Steel','SBF Visa','SBF Visa Spinner',14.0,NULL,190.0,0,NULL,2015,'2015-05-29','day','2017','year',1),
  ('Spinning Coaster','Zao Island','Steel','SBF Visa','SBF Visa Spinner',14.0,NULL,190.0,0,NULL,2023,'2023','year',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park IN ('Wild Willy''s Adventure Zone','Zao Island') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;

INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Spinning Coaster' AND h.park = 'Zao Island' AND (c.id = h.id OR (c.name = 'Spin-o-Saurus' AND c.park IN ('Wild Willy''s Adventure Zone','Wonderland Park (Amarillo)')));

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '419') FROM coasters h WHERE h.name = 'Spinning Coaster' AND h.park = 'Zao Island' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"419"%' AND json_extract(a.detail, '$.ride') = h.id);

-- Fill the Amarillo row's blank stats from the ride (as 223 would).
UPDATE coasters SET h = COALESCE(h, 14.0), l = COALESCE(l, 190.0), inv = COALESCE(inv, 0), manu = COALESCE(manu, 'SBF Visa'), model = COALESCE(model, 'SBF Visa Spinner') WHERE name = 'Spin-o-Saurus' AND park = 'Wonderland Park (Amarillo)';

-- "Wonderland Park (Amarillo)" was the same park as "Wonderland Amusement Park"
-- (same pin, Amarillo TX), holding only this Spin-o-Saurus. Merged in, alias kept.
UPDATE coasters SET park = 'Wonderland Amusement Park' WHERE park = 'Wonderland Park (Amarillo)' AND NOT EXISTS (SELECT 1 FROM coasters c2 WHERE c2.park = 'Wonderland Amusement Park' AND c2.name = coasters.name);
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT 'Wonderland Amusement Park', 'Wonderland Park (Amarillo)', 'merged', date('now') WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Wonderland Park (Amarillo)');
DELETE FROM parks WHERE name = 'Wonderland Park (Amarillo)' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Wonderland Park (Amarillo)');
-- Then 216 (categories): the new SBF Visa spinners join "SBF Visa Spinners".
