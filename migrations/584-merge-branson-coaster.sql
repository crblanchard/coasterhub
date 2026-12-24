-- 584: Carter, 2026-12-24: "Merge Branson Coaster". One Wiegand alpine at 2115 W 76 Country Blvd was on the site three times:
-- 274 (Branson Coaster, 14 riders, kept), 6424 (park "The Branson Coaster", 3) and 7329 ("Branson", a rider's add, 1).
-- Every ride MOVES, none is deleted. The two extra rows had no rankings, photos, categories or notes. Everyone holding any is archived first.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 584 branson merge', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id IN (274, 6424, 7329)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 584 branson merge');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM coasters f JOIN coasters t ON t.id = 274 AND t.name = 'The Branson Coaster' WHERE (f.id = 6424 AND f.name = 'The Branson Coaster') OR (f.id = 7329 AND f.name = 'Branson');
UPDATE coasters SET l = COALESCE(l, 2700), inv = COALESCE(inv, 0), opened = COALESCE(opened, '2017'), openedPrec = COALESCE(openedPrec, 'year') WHERE id = 274 AND name = 'The Branson Coaster';
UPDATE rides SET coaster_id = 274 WHERE coaster_id IN (6424, 7329);
UPDATE OR IGNORE rankings SET coaster_id = 274 WHERE coaster_id IN (6424, 7329);
DELETE FROM coasters WHERE id IN (6424, 7329) AND name IN ('The Branson Coaster', 'Branson') AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
DELETE FROM parks WHERE name = 'The Branson Coaster' AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
