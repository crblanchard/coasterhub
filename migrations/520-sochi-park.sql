-- 520, Carter 2026-12-22: "Merge Zmey Gorynych", then a screenshot of Sochi Park's RCDB
-- page. Zmey Gorynych (Wikidata only, no stats, never logged) is Serpent Dragon under its
-- Russian name: RCDB lists one MACK launch coaster there. Same steps as 349.
-- From the same page: Forest Mail was missing (opened somewhere in 2024-2026, so no
-- date; no maker shown), and Drifter is defunct, closed 2024-2026 = 2026, the last year named.
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT b.id, a.name, 'merged', date('now') FROM coasters a JOIN coasters b ON b.park = a.park AND b.name = 'Serpent Dragon' WHERE a.name = 'Zmey Gorynych' AND a.park = 'Sochi Park';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park) FROM coasters a JOIN coasters b ON b.park = a.park AND b.name = 'Serpent Dragon' WHERE a.name = 'Zmey Gorynych' AND a.park = 'Sochi Park';
UPDATE OR IGNORE open_links SET coaster_id = 2550 WHERE coaster_id = 4580;
UPDATE OR IGNORE open_facts SET coaster_id = 2550 WHERE coaster_id = 4580;
UPDATE OR IGNORE wd_matches SET coaster_id = 2550 WHERE coaster_id = 4580;
DELETE FROM coaster_sources WHERE coaster_id = 4580;
DELETE FROM coasters WHERE id = 4580 AND name = 'Zmey Gorynych' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE coasters SET closed = '2026', closedPrec = 'year' WHERE name = 'Drifter' AND park = 'Sochi Park' AND closed IS NULL;
INSERT INTO coasters (id, name, park, type, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Forest Mail', 'Sochi Park', 'Steel', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Forest Mail' AND park = 'Sochi Park');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', name, NULL, json_object('id', id, 'park', park, 'via', 'sql') FROM coasters c WHERE name = 'Forest Mail' AND park = 'Sochi Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
