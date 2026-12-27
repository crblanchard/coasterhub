-- 689: Carter, 2026-12-27: "Cosplay did a correction? Please merge as needed all the new studf".
-- Newton Shows (Long Island): CosplayCoasters added "Orient express" (7734), then a second coaster named "CORRECTION ORIENT EXPRESS NAMED
-- DRAGON WAGON" (7735, no rides). So 7734 becomes Dragon Wagon and 7735 folds into it. Newton's own ride sign lists a Dragon Wagon and
-- rec.roller-coaster's 2010 travelling list has Newton's as a Wisdom. The junk title on 7735's own coaster_added row is tidied to the ride's
-- name; the row stays, because it is what stops id 7735 being handed out again.
-- Greek Peak: 4,300 ft, 2011 (CoasterBuzz, OnTheSnow, Wikipedia for 2011). Its manufacturer is not in any source found, so NULL. Attitash's
-- Nor'Easter (1327) is a different ride: Attitash took its own down, and Greek Peak's has run since 2011. Gunstock: Wiegand, 2016, nearly 4,100 ft (gunstock.com).
-- dex's five UK fair rides stay as they are: nothing says whose rides they were. Only their parks are placed and the obvious models filled.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 689 merge 7735 into 7734', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id IN (7734, 7735)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 689 merge 7735 into 7734');
INSERT INTO parks (name, lat, lon, region, travel, city) SELECT 'Newton Shows', NULL, NULL, 'New York, US', 1, NULL WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Newton Shows');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Dragon Wagon', NULL, json_object('id', id, 'from', 'Orient Express', 'park', 'Newton Shows') FROM coasters WHERE id = 7734 AND name = 'Orient express';
UPDATE coasters SET name = 'Dragon Wagon', park = 'Newton Shows', manu = 'Wisdom Rides', model = 'Wisdom Dragon Wagon', inv = 0 WHERE id = 7734 AND name = 'Orient express';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', 'Dragon Wagon', NULL, json_object('from', 7735, 'to', 7734, 'fromName', 'Dragon Wagon', 'park', 'Newton Shows', 'via', 'sql') FROM coasters WHERE id = 7735 AND name LIKE 'CORRECTION%';
UPDATE rides SET coaster_id = 7734 WHERE coaster_id = 7735 AND EXISTS (SELECT 1 FROM coasters WHERE id = 7735 AND name LIKE 'CORRECTION%');
DELETE FROM coasters WHERE id = 7735 AND name LIKE 'CORRECTION%' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
DELETE FROM rider_add_reviews WHERE coaster_id = 7735 AND NOT EXISTS (SELECT 1 FROM coasters WHERE id = 7735);
UPDATE activity SET subject = 'Dragon Wagon', detail = json_object('id', 7735, 'park', 'Newton Shows') WHERE id = 12659 AND kind = 'coaster_added' AND subject LIKE 'CORRECTION%';
UPDATE activity SET detail = json_object('id', 7734, 'park', 'Newton Shows') WHERE id = 12658 AND kind = 'coaster_added' AND detail LIKE '%Newton shows%';
DELETE FROM parks WHERE name = 'Newton shows' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Newton shows');
UPDATE coasters SET name = 'Nor''Easter Mountain Coaster', l = 4300, inv = 0, yr = 2011, opened = '2011', openedPrec = 'year' WHERE id = 7732 AND park = 'Greek Peak Mountain Resort' AND opened IS NULL;
UPDATE coasters SET manu = 'Wiegand', model = 'Wiegand Alpine', l = 4100, inv = 0, yr = 2016, opened = '2016', openedPrec = 'year' WHERE id = 7733 AND park = 'Gunstock Mountain Resort' AND opened IS NULL;
UPDATE coasters SET model = CASE id WHEN 7729 THEN 'Wacky Worm' ELSE 'Kiddie' END WHERE id IN (7727, 7728, 7729) AND model IS NULL AND name IN ('Runaway Train', 'Go Gator', 'Wacky Worm');
UPDATE parks SET lat = 42.5017, lon = -76.1486, region = 'New York, US', travel = 0, city = 'Cortland' WHERE name = 'Greek Peak Mountain Resort' AND lat IS NULL;
UPDATE parks SET lat = 43.5397, lon = -71.3700, region = 'New Hampshire, US', travel = 0, city = 'Gilford' WHERE name = 'Gunstock Mountain Resort' AND lat IS NULL;
UPDATE parks SET lat = 51.4467, lon = -0.1697, region = 'United Kingdom', travel = 0, city = 'London' WHERE name = 'Wandsworth Common funfair' AND lat IS NULL;
UPDATE parks SET lat = 51.4580, lon = -0.1490, region = 'United Kingdom', travel = 0, city = 'London' WHERE name = 'Clapham Common funfair' AND lat IS NULL;
UPDATE parks SET lat = 50.7259, lon = -3.5312, region = 'United Kingdom', travel = 0, city = 'Exeter' WHERE name = 'Exeter Winter Wonderland' AND lat IS NULL;
UPDATE parks SET lat = 50.7373, lon = -3.4945, region = 'United Kingdom', travel = 0, city = 'Exeter' WHERE name = 'Exeter Arena Funfair' AND lat IS NULL;
UPDATE parks SET lat = 51.3905, lon = -3.2745, region = 'United Kingdom', travel = 0, city = 'Barry Island' WHERE name = 'Barry Island Promenade Fun Park' AND lat IS NULL;
-- then migrations/216-categories-catch-up.sql, both statements
