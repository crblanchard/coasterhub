-- 784: Cotaland's "Checker’s Sky Flyer" (8006, rider-added) and "Skyflyer" (2252) are one coaster (Carter, 2026-12-30:
-- "should be merged into Checkers' Sky Flyer. Correct apostrophe and have only Skyflyer as former name"). 2252 has the stats and the
-- rankings, so it stays and takes the new name. 8006 had two dated rides (bedholm, chasingairtime), no rankings, no aliases;
-- nobody held both. Everyone on either row is archived first. No other Skyflyer (Deno's 371, IAAPA 7673) is touched.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 784 checkers sky flyer', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT user_slug s FROM rides WHERE coaster_id IN (8006, 2252) UNION SELECT user_slug FROM rankings WHERE coaster_id IN (8006, 2252)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 784 checkers sky flyer');
UPDATE rides SET coaster_id = 2252 WHERE coaster_id = 8006 AND user_slug IN (SELECT user_slug FROM rider_archive WHERE why = 'before 784 checkers sky flyer');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Checkers'' Sky Flyer', NULL, json_object('id', id, 'from', name, 'park', park) FROM coasters WHERE id = 2252 AND name = 'Skyflyer' AND park = 'Cotaland';
UPDATE coasters SET name = 'Checkers'' Sky Flyer' WHERE id = 2252 AND name = 'Skyflyer' AND park = 'Cotaland';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (2252, 'Skyflyer', 'renamed', '2026-12-30');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', 'Checkers'' Sky Flyer', NULL, json_object('from', 8006, 'to', 2252, 'fromName', name, 'park', park) FROM coasters WHERE id = 8006 AND park = 'Cotaland';
UPDATE import_misses SET coaster_id = 2252 WHERE coaster_id = 8006;
DELETE FROM rider_add_reviews WHERE coaster_id = 8006;
DELETE FROM coasters WHERE id = 8006 AND park = 'Cotaland' AND NOT EXISTS (SELECT 1 FROM rides WHERE coaster_id = 8006) AND NOT EXISTS (SELECT 1 FROM rankings WHERE coaster_id = 8006);
