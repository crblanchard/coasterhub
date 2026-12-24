-- 567: four rider fixes (Carter, 2026-12-24, Fixes list + RCDB screenshots of Duinrell; "add the wacky worm").
-- 1. Dreamland Amusements' Wacky Worm (Island Coasters; Coasterpedia lists it too). Maker and year unknown.
-- 2. Kikker8baan (7231) carried the old Kikkerachtbaan's stats and dates: now Carter's screenshot (3 Apr 2026, Zierer Force).
--    Kikkerachtbaan (1647) last ran 9 Nov 2025; speed and time per the same screenshots. Their Coasterpedia links were swapped.
-- 3. Frank' N Coaster was Thriller Coaster at Sports Plus, Lake Grove NY, 15 Jun 2004 to 30 Jun 2007 (Coasterpedia, citing the
--    NYT and Messenger Papers). It was also in twice: 6088 sat at Maple Leaf Village (gone since the 1990s) with no rides or
--    rankings, so it is folded into 5777 at Clifton Hill. Sports Plus' pin is ESTIMATED (Lake Grove).
-- 4. Outpost Express and 23 more 207 m Roller Skaters join the category (Cameron). Vekoma renamed the product Junior, then
--    Family Coaster; the test is the 207 m variant (Coasterpedia / Dutch Wikipedia / 679 ft at 27.9 ft). 335 m ones not included.
-- No ride or ranking row is touched.
INSERT INTO parks (name, lat, lon, region, travel, city) SELECT 'Sports Plus Entertainment Center', 40.8555, -73.1130, 'New York, US', 0, 'Lake Grove' WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Sports Plus Entertainment Center');
INSERT INTO coasters (id, name, park, type, manu, model, h, l, inv, yr, opened, openedPrec, closed, closedPrec, laps) SELECT MAX((SELECT MAX(id) FROM coasters), (SELECT COALESCE(MAX(json_extract(detail, '$.id')), 0) FROM activity WHERE kind = 'coaster_added')) + ROW_NUMBER() OVER (), v.* FROM (VALUES ('Wacky Worm','Dreamland Amusements','Steel',NULL,'Wacky Worm',NULL,NULL,0,NULL,NULL,NULL,NULL,NULL,1),('Thriller Coaster','Sports Plus Entertainment Center','Steel','Wisdom Rides',NULL,24.9,700.1,0,2004,'2004-06-15','day','2007-06-30','day',1)) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'coaster_added', name, json_object('id', id, 'park', park, 'via', 'sql') FROM coasters c WHERE ((name = 'Wacky Worm' AND park = 'Dreamland Amusements') OR (name = 'Thriller Coaster' AND park = 'Sports Plus Entertainment Center')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
UPDATE coasters SET model = 'Zierer Force', h = 39.4, s = 29.2, l = 1187.7, inv = 0, dur = NULL, yr = 2026, opened = '2026-04-03', openedPrec = 'day', closed = NULL, closedPrec = NULL WHERE id = 7231 AND name = 'Kikker8baan' AND park = 'Duinrell' AND opened = '1985';
UPDATE coasters SET h = 26.3, s = 22.4, dur = 135, closed = '2025-11-09' WHERE id = 1647 AND name = 'Kikkerachtbaan' AND park = 'Duinrell' AND closed = '2025-11-10';
UPDATE open_links SET ref = CASE coaster_id WHEN 7231 THEN 'Kikker8baan' ELSE 'Kikkerachtbaan' END WHERE source = 'coasterpedia' AND coaster_id IN (1647, 7231);
INSERT INTO activity (at, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'coaster_merged', t.name, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM coasters f JOIN coasters t ON t.id = 5777 AND t.park = 'Clifton Hill' WHERE f.id = 6088 AND f.park = 'Maple Leaf Village Amusement Park';
UPDATE OR IGNORE open_links SET coaster_id = 5777 WHERE coaster_id = 6088;
DELETE FROM coasters WHERE id = 6088 AND name = 'Frank'' N Coaster' AND park = 'Maple Leaf Village Amusement Park' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT id, 5777 FROM coasters WHERE id = 5777 OR (name = 'Thriller Coaster' AND park = 'Sports Plus Entertainment Center');
INSERT INTO activity (at, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'same_ride_set', h.name, 2, json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '567') FROM coasters h WHERE h.id = 5777 AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"567"%');
UPDATE coasters SET model = 'Vekoma Roller Skater' WHERE manu = 'Vekoma' AND id IN (6236,2329,1636,3686,3030,1474,6775,3992,2881,5445,5685,2994,4627,3221,1767,2969,2317,2474,323,2678,954,3354,2146,684);
-- then migrations/216-categories-catch-up.sql, both statements
