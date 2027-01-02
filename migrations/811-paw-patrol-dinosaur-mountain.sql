-- 2027-01-02, Carter with RCDB screenshots: "Power surge yes. And yes paw patrol is the same and Dino
-- mountain is motocoaster". Leprotto Express (2005-2024) is PAW Patrol To The Rescue; the second Dinosaur
-- Mountain is the Moto Coaster; Power Surge is the name on the ride itself, so it leads. Every ride moves,
-- so riders who had both PAW Patrol rows now show two rides and one credit.
-- The Brontosaurus moves to the real China Dinosaurs Park and the near-duplicate park goes.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 811 mirabilandia dinosaurs', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), COALESCE((SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s), '[]') FROM (SELECT user_slug s FROM rides WHERE coaster_id IN (3123,8143) UNION SELECT user_slug FROM rankings WHERE coaster_id IN (3123,8143)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 811 mirabilandia dinosaurs');
UPDATE rides SET coaster_id = 1630 WHERE coaster_id = 3123;
UPDATE OR IGNORE rankings SET coaster_id = 1630 WHERE coaster_id = 3123;
UPDATE OR IGNORE import_misses SET coaster_id = 1630 WHERE coaster_id = 3123;
UPDATE OR IGNORE double_credits SET coaster_id = 1630 WHERE coaster_id = 3123;
UPDATE OR IGNORE swapped_rides SET coaster_id = 1630 WHERE coaster_id = 3123;
UPDATE OR IGNORE rider_category_members SET coaster = 1630 WHERE coaster = 3123;
UPDATE OR IGNORE open_links SET coaster_id = 1630 WHERE coaster_id = 3123;
UPDATE OR IGNORE open_matches SET coaster_id = 1630 WHERE coaster_id = 3123;
UPDATE OR IGNORE coaster_photo_pick SET coaster_id = 1630 WHERE coaster_id = 3123;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', 1630, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 1630 WHERE c.id = 3123;
DELETE FROM coasters WHERE id = 3123 AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE rides SET coaster_id = 826 WHERE coaster_id = 8143;
UPDATE OR IGNORE rankings SET coaster_id = 826 WHERE coaster_id = 8143;
UPDATE OR IGNORE import_misses SET coaster_id = 826 WHERE coaster_id = 8143;
UPDATE OR IGNORE double_credits SET coaster_id = 826 WHERE coaster_id = 8143;
UPDATE OR IGNORE swapped_rides SET coaster_id = 826 WHERE coaster_id = 8143;
UPDATE OR IGNORE rider_category_members SET coaster = 826 WHERE coaster = 8143;
UPDATE OR IGNORE open_links SET coaster_id = 826 WHERE coaster_id = 8143;
UPDATE OR IGNORE open_matches SET coaster_id = 826 WHERE coaster_id = 8143;
UPDATE OR IGNORE coaster_photo_pick SET coaster_id = 826 WHERE coaster_id = 8143;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', 826, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 826 WHERE c.id = 8143;
DELETE FROM coasters WHERE id = 8143 AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE coasters SET h = COALESCE(h, 19.7), s = COALESCE(s, 21.3), l = COALESCE(l, 442.9), inv = COALESCE(inv, 0), dur = COALESCE(dur, 108), opened = COALESCE(opened, '2005'), openedPrec = COALESCE(openedPrec, 'year') WHERE id = 1630;
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (1630, 'Leprotto Express', 'rcdb', '2027-01-02'), (826, 'Smart Shuttle', 'rcdb', '2027-01-02'), (2775, 'Spinning Coaster', 'search', '2027-01-02');
DELETE FROM coaster_aliases WHERE coaster_id = 2775 AND former_name = 'Power Surge';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Power Surge', NULL, json_object('id', id, 'from', name, 'park', park, 'via', 'sql') FROM coasters WHERE id = 2775 AND name = 'Spinning Coaster';
UPDATE coasters SET name = 'Power Surge' WHERE id = 2775 AND name = 'Spinning Coaster';
UPDATE coasters SET park = 'China Dinosaurs Park' WHERE id = 7780 AND park = 'China Dinosaur Park';
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('China Dinosaurs Park', 'China Dinosaur Park', 'search', '2027-01-02');
DELETE FROM parks WHERE name = 'China Dinosaur Park' AND name NOT IN (SELECT park FROM coasters);
