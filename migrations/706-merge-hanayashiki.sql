-- 706: steve's "Roller Coaster" at a second "Asakusa Hanayashiki" (7775, added 2026-12-28) is Hanayashiki's 1953 Roller Coaster (526).
-- Carter: "yes merge it and remove the duplicate park". steve has one ride on it (2025-11-23) and none on 526, so it simply moves.
-- The longer name finds Hanayashiki in searches and imports (note 'search', so it is not shown as a former name).
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 706 merge hanayashiki', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id = 7775) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 706 merge hanayashiki');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM coasters f JOIN coasters t ON t.id = 526 WHERE f.id = 7775 AND f.park = 'Asakusa Hanayashiki';
UPDATE rides SET coaster_id = 526 WHERE coaster_id = 7775;
DELETE FROM coasters WHERE id = 7775 AND park = 'Asakusa Hanayashiki' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
DELETE FROM parks WHERE name = 'Asakusa Hanayashiki' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Asakusa Hanayashiki');
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT name, 'Asakusa Hanayashiki', 'search', '2026-12-28' FROM parks WHERE name = 'Hanayashiki';
UPDATE activity SET subject = 'Hanayashiki' WHERE kind = 'rides' AND actor = 'steve' AND subject = 'Asakusa Hanayashiki';
UPDATE activity SET detail = json_set(detail, '$.park', 'Hanayashiki') WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 7775 AND json_extract(detail, '$.park') = 'Asakusa Hanayashiki';
