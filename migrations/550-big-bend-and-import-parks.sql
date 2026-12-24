-- Carter, 2026-12-24: "big bend never operated at six flags st louis it was just in
-- storage. so update to sfot only with these dates" (1971 to 1979-11-25, already on
-- the Six Flags Over Texas row, with every stat on the RCDB screenshot). Undoes 547.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', name, NULL, json_object('id', id, 'park', park, 'riders', json_array(), 'rides', 0) FROM coasters WHERE id = 7109 AND name = 'Big Bend' AND park = 'Mid America Adventure';
DELETE FROM coasters WHERE id = 7109 AND name = 'Big Bend' AND park = 'Mid America Adventure' AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM coaster_sources WHERE coaster_id = 7109 AND NOT EXISTS (SELECT 1 FROM coasters WHERE id = 7109);
UPDATE open_reviews SET decision = 'storage' WHERE kind = 'add' AND source = 'svwiki' AND ref = 'Anton Schwarzkopf#Big Bend#Six Flags St. Louis';
-- "Fix import parks": the empty parks an import made from headings with counts.
DELETE FROM parks WHERE name IN ('Six Flags Great America - (16)', 'Universal Orlando Resort - (14)', 'Nickelodeon Universe - Mall of America - (3)', 'Santa Monica Pier - (1)') AND region IS NULL AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
