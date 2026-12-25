-- 607: Carter, 2026-12-25: "I just approved four please merge them".
-- Electro at "Mega parc" (7400, added by tomi) is Électro at Méga Parc (6510): Québec City, MACK, formerly Capitale Express.
-- tomi's one undated ride and ranking spot (55) move over; nobody held 6510. Archived first. Then the doubled, empty park row goes.
-- 7400 is now a deleted id: the next new coaster must not reuse it (597's id expression).
-- Alpine Coaster at Kolbensattel (7401) is genuinely new: details from Wiegand's own reference list (2013, 2460 m), top speed
-- 40 km/h from coaster.cloud, pin at the lift car park (Outdooractive).
-- Left alone, for Carter: Racing Unit E.R.S at Babylon Park (7399; looks like London's Energy Recovery System 3311, which the
-- rider already has) and Wacky Shack at Waldameer (7402; a dark ride).
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 607 Electro merge', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT user_slug s FROM rides WHERE coaster_id IN (6510, 7400) UNION SELECT user_slug FROM rankings WHERE coaster_id IN (6510, 7400)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 607 Electro merge');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM coasters f JOIN coasters t ON t.id = 6510 AND t.name = 'Électro' WHERE f.id = 7400 AND f.name = 'Electro';
UPDATE rides SET coaster_id = 6510 WHERE coaster_id = 7400;
UPDATE rankings SET coaster_id = 6510 WHERE coaster_id = 7400 AND user_slug NOT IN (SELECT user_slug FROM rankings WHERE coaster_id = 6510);
DELETE FROM coasters WHERE id = 7400 AND name = 'Electro' AND park = 'Mega parc' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
DELETE FROM parks WHERE name = 'Mega parc' AND region = 'Quebec, Quebec' AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
UPDATE coasters SET manu = 'Wiegand', model = 'Wiegand Alpine', yr = 2013, opened = '2013', openedPrec = 'year', l = 8071, s = 24.9, inv = 0 WHERE id = 7401 AND name = 'Alpine Coaster' AND park = 'Kolbensattel' AND manu IS NULL;
UPDATE parks SET lat = 47.5977, lon = 11.0483, city = 'Oberammergau', travel = 0 WHERE name = 'Kolbensattel' AND lat IS NULL;
