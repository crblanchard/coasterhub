-- Five Malibu Jack's indoor parks and their coasters (Carter, 2026-12-11: "yes add
-- all five and link bettendorf and the Kowabunga spelling"). Sources: Captain
-- Coaster, Coasterpedia, the Thornton opening press release, malibujacks.net
-- (no RCDB). All SBF Visa spinners, stored as the site's existing 'SBF Visa
-- Spinner' model like the three Malibu Jack's already on the site.
--
-- Thornton, CO: Kowabunga, opened 2025-11-03 (spelled Kowabunga, not Cowabunga).
--   This is the "Jester FEC ... Kowabunga" in missing-parks.md: Jester FEC builds
--   and runs Malibu Jack's parks, it is not a park of its own.
-- North Richland Hills, TX: Twist-N-Shout, 2025.
-- Ashland, KY: Twist-N-Shout, Jan 2022.
-- Lexington, KY: Twist-N-Shout, opening date not found.
-- Bettendorf, IA: Twist-N-Shout, 2024-02-24 to 2026-01-18, then moved to Maui's
--   Indoor Theme Park (Owensboro, KY), already on the site: linked, Maui's the home.
-- Pins are estimated from the street addresses (in missing-parks.md).
-- Safe to run twice.

INSERT INTO parks (name, lat, lon, region, travel) SELECT v.* FROM (VALUES
  ('Malibu Jack''s (Thornton)', 39.8830, -104.9845, 'Colorado, US', 0),
  ('Malibu Jack''s (North Richland Hills)', 32.8355, -97.1990, 'Texas, US', 0),
  ('Malibu Jack''s (Ashland)', 38.4040, -82.7110, 'Kentucky, US', 0),
  ('Malibu Jack''s (Lexington)', 38.0030, -84.5220, 'Kentucky, US', 0),
  ('Malibu Jack''s (Bettendorf)', 41.5410, -90.4870, 'Iowa, US', 0)
) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Kowabunga','Malibu Jack''s (Thornton)','Steel','SBF Visa','SBF Visa Spinner',NULL,NULL,NULL,0,NULL,2025,'2025-11-03','day',NULL,NULL,1),
  ('Twist-N-Shout','Malibu Jack''s (North Richland Hills)','Steel','SBF Visa','SBF Visa Spinner',NULL,NULL,NULL,0,NULL,2025,'2025','year',NULL,NULL,1),
  ('Twist-N-Shout','Malibu Jack''s (Ashland)','Steel','SBF Visa','SBF Visa Spinner',NULL,NULL,NULL,0,NULL,2022,'2022-01','month',NULL,NULL,1),
  ('Twist-N-Shout','Malibu Jack''s (Lexington)','Steel','SBF Visa','SBF Visa Spinner',NULL,NULL,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,1),
  ('Twist-N-Shout','Malibu Jack''s (Bettendorf)','Steel','SBF Visa','SBF Visa Spinner',NULL,NULL,NULL,0,NULL,2024,'2024-02-24','day','2026-01-18','day',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park IN ('Malibu Jack''s (Thornton)','Malibu Jack''s (North Richland Hills)','Malibu Jack''s (Ashland)','Malibu Jack''s (Lexington)','Malibu Jack''s (Bettendorf)') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;

INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Twist-N-Shout' AND h.park = 'Maui''s Indoor Theme Park' AND (c.id = h.id OR (c.name = 'Twist-N-Shout' AND c.park = 'Malibu Jack''s (Bettendorf)'));

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '418') FROM coasters h WHERE h.name = 'Twist-N-Shout' AND h.park = 'Maui''s Indoor Theme Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"418"%' AND json_extract(a.detail, '$.ride') = h.id);
