-- 2027-01-02, Carter: "If you're confident about them merge or I can take a closer look", on six of
-- Bradley's import-made coasters that are ones we already had. He held none of the kept rows, so his
-- count does not move. Cactus Coaster was the Allan Herschell kiddie's name at Elitch Gardens (it became
-- Wild Kitty only on moving to Frontier City; Wikipedia, Coasterpedia), so that row takes the name.
-- Power Surge: Airway has one coaster, and two riders' lists call it that.
-- Discovery World and Window on World are Lihpao Land and Window on China under other names.
-- Not merged, less sure: Leprotto Express / PAW Patrol, Dinosaur Mountain, the two Wildcats, Lelin, Chuanlord.
-- The same day, on D1 only: lines the 809 imports left out for not naming a side took the left/first one.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 810 bradley duplicates', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT user_slug s FROM rides WHERE coaster_id IN (8009,7996,8119,7877,8122,7883) UNION SELECT user_slug FROM rankings WHERE coaster_id IN (8009,7996,8119,7877,8122,7883)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 810 bradley duplicates');
UPDATE rides SET coaster_id = 4262 WHERE coaster_id = 8009;
UPDATE OR IGNORE rankings SET coaster_id = 4262 WHERE coaster_id = 8009;
UPDATE import_misses SET coaster_id = 4262 WHERE coaster_id = 8009;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', 4262, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 4262 WHERE c.id = 8009;
DELETE FROM coasters WHERE id = 8009 AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE rides SET coaster_id = 2775 WHERE coaster_id = 7996;
UPDATE OR IGNORE rankings SET coaster_id = 2775 WHERE coaster_id = 7996;
UPDATE import_misses SET coaster_id = 2775 WHERE coaster_id = 7996;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', 2775, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 2775 WHERE c.id = 7996;
DELETE FROM coasters WHERE id = 7996 AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE rides SET coaster_id = 2689 WHERE coaster_id = 8119;
UPDATE OR IGNORE rankings SET coaster_id = 2689 WHERE coaster_id = 8119;
UPDATE import_misses SET coaster_id = 2689 WHERE coaster_id = 8119;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', 2689, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 2689 WHERE c.id = 8119;
DELETE FROM coasters WHERE id = 8119 AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE rides SET coaster_id = 2690 WHERE coaster_id = 7877;
UPDATE OR IGNORE rankings SET coaster_id = 2690 WHERE coaster_id = 7877;
UPDATE import_misses SET coaster_id = 2690 WHERE coaster_id = 7877;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', 2690, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 2690 WHERE c.id = 7877;
DELETE FROM coasters WHERE id = 7877 AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE rides SET coaster_id = 2761 WHERE coaster_id = 8122;
UPDATE OR IGNORE rankings SET coaster_id = 2761 WHERE coaster_id = 8122;
UPDATE import_misses SET coaster_id = 2761 WHERE coaster_id = 8122;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', 2761, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 2761 WHERE c.id = 8122;
DELETE FROM coasters WHERE id = 8122 AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE rides SET coaster_id = 2762 WHERE coaster_id = 7883;
UPDATE OR IGNORE rankings SET coaster_id = 2762 WHERE coaster_id = 7883;
UPDATE import_misses SET coaster_id = 2762 WHERE coaster_id = 7883;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', 2762, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 2762 WHERE c.id = 7883;
DELETE FROM coasters WHERE id = 7883 AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Cactus Coaster', NULL, json_object('id', id, 'from', name, 'park', park, 'via', 'sql') FROM coasters WHERE id = 4262 AND name = 'Wild Kitty';
UPDATE coasters SET name = 'Cactus Coaster' WHERE id = 4262 AND name = 'Wild Kitty';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (4262, 'Wild Kitty', 'search', '2027-01-02'), (4262, 'Wild Kitten', 'coasterpedia', '2027-01-02'), (4262, 'Great Chase', 'coasterpedia', '2027-01-02'), (4262, 'Tombstone Tumbler', 'coasterpedia', '2027-01-02'), (2775, 'Power Surge', 'search', '2027-01-02');
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Lihpao Land', 'Discovery World', 'search', '2027-01-02'), ('Window on China Theme Park', 'Window on World Theme Park', 'search', '2027-01-02');
DELETE FROM parks WHERE name IN ('Discovery World', 'Window on World Theme Park') AND name NOT IN (SELECT park FROM coasters);
