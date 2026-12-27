-- 676: Achterbahn (7697, "Ferienzentrum Schloss Dankern", added by jerrykoala) is 2987 at Schloss Dankern
-- (Carter, 2026-12-27: "Merge Achterbahn"). 7697 held one undated ride, jerrykoala's, and they had none on 2987,
-- so it moves over. No rankings, aliases, category or relocation on 7697. Everyone on either row archived first.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 676 merge 7697 into 2987', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id IN (7697, 2987)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 676 merge 7697 into 2987');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', k.id, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 2987 AND k.name = 'Achterbahn' WHERE c.id = 7697 AND c.name = 'Achterbahn';
UPDATE rides SET coaster_id = 2987 WHERE coaster_id = 7697;
DELETE FROM rider_add_reviews WHERE coaster_id = 7697;
DELETE FROM coasters WHERE id = 7697 AND name = 'Achterbahn' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
DELETE FROM parks WHERE name = 'Ferienzentrum Schloss Dankern' AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
