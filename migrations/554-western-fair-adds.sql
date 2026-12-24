-- Carter, 2026-12-24: "please look at the new eight. AND PLEASE MAKE SURE NO DATA IS
-- LOST WHEN/IF WE MERGE". More of msull1's import. Merges MOVE every ride row; none is
-- deleted, and a coaster goes only once nothing points at it.
--   Super Cyclone @ "Dreamland Amusments" = Super Cyclone Roller Coaster @ Dreamland
--     Amusements (they already had that credit; the new row held no rides).
--   PLUR = P.L.U.R. The Spinning Roller Coaster, Helm & Sons Amusements.
--   Wacky Cowboy @ Utah State Fair = Mighty Thomas Carnival's, by Fajume (a rider's 2021
--     blog post names both; Thomas's own midway list has it).
--   Wacky Worm and Cobra @ Oregon State Fair: Rainier Amusements ran that midway through
--     2026 (Helm & Sons from 2027; Funtastic before Rainier). No source lists the rides.
--   Tiger Express and Wacky Mouse @ Washington State Fair: Funtastic Shows runs that
--     midway; the fair's own ride list has Tiger Express.
--   Mountain Coaster @ Snowbird, Utah: 3,120 ft, 2013 (KSL, Snowbird). Two riders have it.
-- Everyone affected by 553 and 554 is archived first (Carter's standing ask, same day).
CREATE TABLE IF NOT EXISTS rider_archive (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, why TEXT NOT NULL, user_slug TEXT NOT NULL, rides TEXT NOT NULL, rankings TEXT NOT NULL);
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 553/554 cleanup', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id IN (2805,5741,6419,7213,7214,7216,7217,7218,7219,7220,7221,7222,7223,7224,7225,7226,7227)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 553/554 cleanup');
INSERT INTO parks (name, lat, lon, region, travel, city) SELECT 'Funtastic Shows', NULL, NULL, 'Oregon, US', 1, NULL WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Funtastic Shows');
UPDATE parks SET lat = 40.5810, lon = -111.6570, region = 'Utah, US', travel = 0, city = 'Snowbird' WHERE name = 'Snowbird' AND region IS NULL;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM (VALUES (7220,'PLUR: The Spinning Coaster',5741),(7227,'Super Cyclone',6419)) v JOIN coasters f ON f.id = v.column1 AND f.name = v.column2 JOIN coasters t ON t.id = v.column3;
UPDATE rides SET coaster_id = CASE coaster_id WHEN 7220 THEN 5741 ELSE 6419 END WHERE coaster_id IN (7220, 7227);
UPDATE OR IGNORE rankings SET coaster_id = CASE coaster_id WHEN 7220 THEN 5741 ELSE 6419 END WHERE coaster_id IN (7220, 7227);
DELETE FROM coasters WHERE id IN (7220, 7227) AND name IN ('PLUR: The Spinning Coaster', 'Super Cyclone') AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', v.column3, NULL, json_object('id', c.id, 'from', c.name, 'park', v.column4) FROM (VALUES (7221,'Wacky Worm (OR State Fair)','Wacky Worm','Rainier Amusements'),(7222,'Cobra (OR State Fair)','Cobra','Rainier Amusements'),(7226,'Mountain Coaster (Snowbird)','Mountain Coaster','Snowbird')) v JOIN coasters c ON c.id = v.column1 AND c.name = v.column2;
UPDATE coasters SET name = 'Wacky Worm', park = 'Rainier Amusements', model = 'Wacky Worm' WHERE id = 7221 AND park = 'Oregon State Fair';
UPDATE coasters SET name = 'Cobra', park = 'Rainier Amusements' WHERE id = 7222 AND park = 'Oregon State Fair';
UPDATE coasters SET park = 'Funtastic Shows' WHERE id IN (7223, 7224) AND name IN ('Wacky Mouse', 'Tiger Express') AND park = 'Washington State Fair';
UPDATE coasters SET park = 'Mighty Thomas Carnival', manu = 'Fajume', model = 'Wacky Worm' WHERE id = 7225 AND park = 'Utah State Fair';
UPDATE coasters SET name = 'Mountain Coaster', manu = 'Wiegand', model = 'Wiegand Alpine', inv = 0, l = 3120, yr = 2013, opened = '2013', openedPrec = 'year' WHERE id = 7226 AND name = 'Mountain Coaster (Snowbird)';
INSERT OR IGNORE INTO fair_events (operator, fair, place, years, note, added) VALUES ('Rainier Amusements', 'Oregon State Fair', 'Salem, Oregon', NULL, NULL, date('now')), ('Helm & Sons Amusements', 'Oregon State Fair', 'Salem, Oregon', NULL, NULL, date('now')), ('Funtastic Shows', 'Washington State Fair', 'Puyallup, Washington', NULL, NULL, date('now')), ('Mighty Thomas Carnival', 'Utah State Fair', 'Salt Lake City, Utah', NULL, NULL, date('now'));
INSERT OR REPLACE INTO rider_add_reviews (coaster_id, decision, by, at) SELECT id, 'approve', 'crblanchard', strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM coasters WHERE id BETWEEN 7221 AND 7226 AND id NOT IN (SELECT coaster_id FROM rider_add_reviews);
DELETE FROM parks WHERE name IN ('Oregon State Fair', 'Utah State Fair', 'Dreamland Amusments') AND region IS NULL AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
-- then migrations/216-categories-catch-up.sql, both statements
