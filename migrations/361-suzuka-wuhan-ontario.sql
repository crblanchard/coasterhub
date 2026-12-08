-- Carter, 2026-12-08, three asks. Nothing here is taken from RCDB: names and
-- dates are from Carter's screenshots (his to send), with no stats, makers or
-- models unless an open source gives them.
--
-- 1. "gp racers at suzuka circuit should have (Left) and (Right) with the same
--    stats." A racing coaster is two rows. The existing row (and its one log)
--    becomes the Left side; the Right side copies every field.
UPDATE coasters SET name = 'GP Racers (Left)' WHERE name = 'GP Racers' AND park = 'Suzuka Circuit';
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, laps, yr, opened, openedPrec, closed, closedPrec)
SELECT (SELECT MAX(id) FROM coasters) + 1, 'GP Racers (Right)', park, type, manu, model, h, s, l, inv, dur, laps, yr, opened, openedPrec, closed, closedPrec
FROM coasters WHERE name = 'GP Racers (Left)' AND park = 'Suzuka Circuit' AND NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'GP Racers (Right)' AND park = 'Suzuka Circuit');
INSERT INTO activity (at, actor, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'GP Racers (Left)', json_object('id', id, 'from', 'GP Racers', 'park', 'Suzuka Circuit') FROM coasters WHERE name = 'GP Racers (Left)' AND park = 'Suzuka Circuit' AND NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'coaster_renamed' AND subject = 'GP Racers (Left)');
--
-- 2. Wuhan Zhongshan Park: six rides the site lacked. Its Boomerang (2017) and
--    Roller Coaster (1998-2015) are already here from Coasterpedia. The
--    Toucan coaster also appears in the park's own Chinese ride lists
--    ("大嘴鸟过山车"); the rest are dates only. A "≤ year" opening is left
--    blank (only "by then" is known); "2017 - 2021" closing is its last year.
-- 3. Ontario Place (Toronto), operating since 1971, and its Wacky Worm, 2011
--    only. Pin from the park's own location (East Island, Ontario Place).
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Ontario Place', 43.6284, -79.4152, 'Canada', 0
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Ontario Place');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Little Yellow Duck Coaster','Wuhan Zhongshan Park','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,1),
  ('Toucan Roller Coaster','Wuhan Zhongshan Park','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2023,'2023','year',NULL,NULL,1),
  ('Flying Saucer','Wuhan Zhongshan Park','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'2013','year',1),
  ('Fruit Worm Coaster','Wuhan Zhongshan Park','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2014,'2014','year','2021','year',1),
  ('In the Woods Flying Mouse','Wuhan Zhongshan Park','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'2021','year',1),
  ('Motorbike Roller Coaster','Wuhan Zhongshan Park','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2014,'2014-05-01','day','2014','year',1),
  ('Wacky Worm','Ontario Place','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2011,'2011','year','2011','year',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE ((c.park = 'Suzuka Circuit' AND c.name = 'GP Racers (Right)') OR c.park IN ('Wuhan Zhongshan Park', 'Ontario Place')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
