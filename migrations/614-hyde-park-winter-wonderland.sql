-- 614: Carter, 2026-12-25: "Just approved all 16 added by riders -- please sort properly."
-- STATUS: run on D1 2026-12-25. dex 365 rides and coastersloth236 35 before and after.
-- 14 of the 16 were dex adding Hyde Park Winter Wonderland's coasters. A fair's rides live with
-- the showman who owns them, and eleven were already there. Who was at Hyde Park: Coasterpedia's
-- pages for the fair and its 2021 list, and Richard Bannister's trip reports (2009-2019).
--   Olympia Looping = Barth Family's ("Munich Looping" at the fair). Wilde Maus XXL = Max Eberhard & Sohn's.
--   Euro Coaster (the "Christmas Coaster"), Santa's Flying Sleigh and Time Machine = Buwalda Family's.
--   Racing Coaster and Family Coaster = Manning Family's (Bannister 2016 and 2019).
--   Heidi The Ride = Schneider Family's Heidi The Coaster (2021 list).
--   Two Ice Mountains: Crow Family's (there now) and Mellors Group's (from Christmas 2014).
--   Spinning Racer = Lightwater Valley's, on the 2026 line-up.
-- Not matched, so left where they are: Santa's Spinning Coaster (Manning's 2017 Santa's Coaster or
-- Buwalda's Spinning Christmas Coaster), Runaway Train and Scenic Railway Roller Coaster (new 2026, owner not found).
-- Wilderness Run Alpine Coaster is new: Banner Elk NC, Wiegand, 2020, 3,160 ft, 27 mph (High Country Press, Romantic Asheville).
-- 7408 (E.R.S., Tel Aviv) was settled in 612. Merges MOVE every ride; dex and coastersloth236 archived first.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 614 Hyde Park merges', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT user_slug s FROM rides WHERE coaster_id BETWEEN 7413 AND 7427 UNION SELECT user_slug FROM rankings WHERE coaster_id BETWEEN 7413 AND 7427) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 614 Hyde Park merges');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM (VALUES (7413,1569),(7414,1570),(7415,1581),(7416,1578),(7418,1583),(7419,1580),(7420,1572),(7421,1584),(7423,4196),(7425,6562),(7426,3117)) m JOIN coasters f ON f.id = m.column1 AND f.park = 'Hyde Park Winter Wonderland' JOIN coasters t ON t.id = m.column2;
UPDATE rides SET coaster_id = CASE coaster_id WHEN 7413 THEN 1569 WHEN 7414 THEN 1570 WHEN 7415 THEN 1581 WHEN 7416 THEN 1578 WHEN 7418 THEN 1583 WHEN 7419 THEN 1580 WHEN 7420 THEN 1572 WHEN 7421 THEN 1584 WHEN 7423 THEN 4196 WHEN 7425 THEN 6562 WHEN 7426 THEN 3117 END WHERE coaster_id IN (7413,7414,7415,7416,7418,7419,7420,7421,7423,7425,7426);
UPDATE OR IGNORE rankings SET coaster_id = CASE coaster_id WHEN 7413 THEN 1569 WHEN 7414 THEN 1570 WHEN 7415 THEN 1581 WHEN 7416 THEN 1578 WHEN 7418 THEN 1583 WHEN 7419 THEN 1580 WHEN 7420 THEN 1572 WHEN 7421 THEN 1584 WHEN 7423 THEN 4196 WHEN 7425 THEN 6562 WHEN 7426 THEN 3117 END WHERE coaster_id IN (7413,7414,7415,7416,7418,7419,7420,7421,7423,7425,7426);
DELETE FROM coasters WHERE id IN (7413,7414,7415,7416,7418,7419,7420,7421,7423,7425,7426) AND park = 'Hyde Park Winter Wonderland' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE parks SET region = 'United Kingdom', city = 'London', lat = 51.5068, lon = -0.1570, travel = 0 WHERE name = 'Hyde Park Winter Wonderland' AND lat IS NULL;
UPDATE parks SET city = 'Banner Elk', lat = 36.1322, lon = -81.8445, travel = 0 WHERE name = 'Wilderness Run Alpine Coaster' AND lat IS NULL;
UPDATE coasters SET manu = 'Wiegand', model = 'Wiegand Alpine', l = 3160, s = 27, inv = 0, yr = 2020, opened = '2020', openedPrec = 'year' WHERE id = 7427 AND name = 'Wilderness Run Alpine Coaster' AND manu IS NULL;
INSERT OR IGNORE INTO fair_events (operator, fair, place, years, note, added) VALUES ('Manning Family', 'Hyde Park Winter Wonderland', 'London', NULL, NULL, date('now')), ('Schneider Family', 'Hyde Park Winter Wonderland', 'London', NULL, NULL, date('now')), ('Mellors Group', 'Hyde Park Winter Wonderland', 'London', NULL, NULL, date('now'));
-- Names a rider types that the owner's page does not use ('search' finds, never shown as a former name).
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (1569, 'Munich Looping', 'search', date('now')), (1578, 'Christmas Coaster', 'search', date('now')), (1578, '€uro Coaster', 'search', date('now')), (4196, 'The Time Machine', 'search', date('now')), (1572, 'Heidi The Ride', 'search', date('now'));
