-- 268: Opa (Mt. Olympus) gets its stats, and its second life as Wade Shows'
-- Mighty Mouse. Carter, 2026-11-30: "yes add/add the connection".
-- Sources (no RCDB): Coasterpedia "Mighty Mouse (Wade Shows, Inc.)" (its
-- infobox image is Opa.jpg; it says the ride was bought from Mt. Olympus and
-- debuted June 2014), Ultimate Rollercoaster's Opa page and EverybodyWiki's
-- "Opa (roller coaster)". They agree on 43 ft, 29 mph, 1:30.
--   Opa: Zamperla Twister Coaster (stored as 'Zamperla Spinner', the site's
--     string for Twisters), 42.7 ft, 29.1 mph, 1377.9 ft, 0 inv, 90 s.
--     Opened 2006-03-18. Closed indefinitely 2014-03-06 after a rider fell, and
--     for good on 2014-04-01; the closing date is when it last ran, 03-06.
--     Stats on an existing row get no activity row (Carter, 2026-11-05).
--   Wade Shows: a travelling carnival, home in Michigan; no pin, like the
--     other travelling shows (travel = 1).
--   Mighty Mouse (Wade Shows): same ride, June 2014, operating. Home of the
--     same_ride group (the row running now), Opa linked to it.
-- Safe to run twice.
UPDATE coasters SET manu = 'Zamperla', model = 'Zamperla Spinner', type = 'Steel', h = 42.7, s = 29.1, l = 1377.9, inv = 0, dur = 90, yr = 2006, opened = '2006-03-18', openedPrec = 'day', closed = '2014-03-06', closedPrec = 'day' WHERE name = 'Opa' AND park = 'Mt. Olympus';
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Wade Shows', NULL, NULL, 'Michigan, US', 1 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Wade Shows');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Mighty Mouse','Wade Shows','Steel','Zamperla','Zamperla Spinner',42.7,29.1,1377.9,0,90,2014,'2014-06','month',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.name = 'Mighty Mouse' AND c.park = 'Wade Shows' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Mighty Mouse' AND h.park = 'Wade Shows' AND (c.id = h.id OR (c.name = 'Opa' AND c.park = 'Mt. Olympus'));
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '268') FROM coasters h WHERE h.name = 'Mighty Mouse' AND h.park = 'Wade Shows' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"268"%' AND json_extract(a.detail, '$.ride') = h.id);
