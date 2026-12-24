-- Carter, 2026-12-24: "can you find operators for the six screenshotted here?", then
-- "Fix six and Hyde Park". msull1's rider adds from an import (one undated ride each):
--   Lady Bug @ Carousel Gardens = Ladybug Roller Coaster at Carousel Gardens Amusement
--     Park, New Orleans: the one running now (the 1988-2010 Live Oak Ladybug is the
--     other possibility; the rider gave no date).
--   Orient Express = Dreamland Amusements (the park name was misspelled). Coasterpedia
--     lists it there: Wisdom Rides, 2024.
--   Dragon Wagon = Rainbow Amusement Company, Sandy Hook, Connecticut (ctcarnival.com).
--     The rider is from that area's fairs; no source lists the ride. Maker and model
--     follow the name: Dragon Wagon is Wisdom's product.
--   Cobra = Stewart Amusement Company, Trumbull, Connecticut (NEAAPA member list). No
--     source for the ride, so no maker.
--   Aerie's Alpine Coaster: Wiegand, Grafton, Illinois, opened 2022-09-29, 25 mph
--     (riversandroutes.com). Its length is given as 3,010 and nearly 4,000 ft: left out.
--   Timber Ripper: Wiegand, Okemo, Ludlow, Vermont, 3,100 ft, 25 mph (Patch). It slipped
--     from Thanksgiving 2010 to "maybe after the holidays", so the year is left out.
-- Nobody had both sides of a merge, so every ride row moves and none is deleted.
-- Pins for the last two are the town's and the mountain's (missing-parks.md).
INSERT INTO parks (name, lat, lon, region, travel, city) SELECT v.* FROM (VALUES ('Stewart Amusement Company', NULL, NULL, 'Connecticut, US', 1, NULL), ('Rainbow Amusement Company', NULL, NULL, 'Connecticut, US', 1, NULL)) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);
UPDATE parks SET lat = 38.9764, lon = -90.4258, region = 'Illinois, US', travel = 0, city = 'Grafton' WHERE name = 'Aerie''s Resort and Winery' AND region IS NULL;
UPDATE parks SET lat = 43.4014, lon = -72.7167, region = 'Vermont, US', travel = 0, city = 'Ludlow' WHERE name = 'Okemo Mountain Resort' AND region IS NULL;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM coasters f JOIN coasters t ON t.id = 2805 AND t.name = 'Ladybug Roller Coaster' WHERE f.id = 7216 AND f.name = 'Lady Bug';
UPDATE rides SET coaster_id = 2805 WHERE coaster_id = 7216;
UPDATE OR IGNORE rankings SET coaster_id = 2805 WHERE coaster_id = 7216;
DELETE FROM coasters WHERE id = 7216 AND name = 'Lady Bug' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', v.column3, NULL, json_object('id', c.id, 'from', c.name, 'park', v.column4) FROM (VALUES (7219, 'Cobra (Stewart Amusement)', 'Cobra', 'Stewart Amusement Company'), (7214, 'Aeries''s Alpine Coaster', 'Aerie''s Alpine Coaster', 'Aerie''s Resort and Winery')) v JOIN coasters c ON c.id = v.column1 AND c.name = v.column2;
UPDATE coasters SET name = 'Cobra', park = 'Stewart Amusement Company' WHERE id = 7219 AND park = 'Stewart Amusement';
UPDATE coasters SET park = 'Rainbow Amusement Company', manu = 'Wisdom Rides', model = 'Wisdom Dragon Wagon' WHERE id = 7218 AND park = 'Rainbow Amusements';
UPDATE coasters SET park = 'Dreamland Amusements', manu = 'Wisdom Rides', model = 'Wisdom Orient Express', yr = 2024, opened = '2024', openedPrec = 'year' WHERE id = 7217 AND park = 'Dreamland Amusments';
UPDATE coasters SET name = 'Aerie''s Alpine Coaster', manu = 'Wiegand', model = 'Wiegand Alpine', inv = 0, s = 25, yr = 2022, opened = '2022-09-29', openedPrec = 'day' WHERE id = 7214 AND name = 'Aeries''s Alpine Coaster';
UPDATE coasters SET manu = 'Wiegand', model = 'Wiegand Alpine', inv = 0, s = 25, l = 3100 WHERE id = 7213 AND park = 'Okemo Mountain Resort' AND manu IS NULL;
INSERT OR REPLACE INTO rider_add_reviews (coaster_id, decision, by, at) SELECT id, 'approve', 'crblanchard', strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM coasters WHERE id IN (7213,7214,7217,7218,7219) AND id NOT IN (SELECT coaster_id FROM rider_add_reviews);
DELETE FROM parks WHERE name IN ('Carousel Gardens', 'Dreamland Amusments', 'Rainbow Amusements', 'Stewart Amusement', 'Hyde Park Winter Wonderland') AND region IS NULL AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
-- then migrations/216-categories-catch-up.sql, both statements
