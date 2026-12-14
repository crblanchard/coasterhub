-- 486, Carter 2026-12-14: "titan v at space world is the same as titan max right. remove titan v".
-- Titan V (3882, from English Wikipedia's "Titan (Space World)") duplicated Titan MAX (3881):
-- same Arrow Hyper, 166 ft / 71.5 mph / 5,020 ft, 1994-03-05 to 2017-12-31. No riders.
-- Its Wikipedia link and facts move to Titan MAX; the match is recorded so a refresh
-- keeps it there; its coaster_added row goes, so /updates never shows it.
UPDATE open_links SET coaster_id = 3881 WHERE coaster_id = 3882;
UPDATE open_facts SET coaster_id = 3881 WHERE coaster_id = 3882;
INSERT INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) SELECT 'match', 'enwiki', 'Titan (Space World)', 3881, 'approve', 'Titan V merged into Titan MAX', NULL, strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NOT EXISTS (SELECT 1 FROM open_reviews WHERE kind = 'match' AND ref = 'Titan (Space World)' AND coaster_id = 3881);
INSERT INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) SELECT 'match', 'enwiki', 'Titan (Space World)', 3882, 'reject', 'Titan V merged into Titan MAX', NULL, strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NOT EXISTS (SELECT 1 FROM open_reviews WHERE kind = 'match' AND ref = 'Titan (Space World)' AND coaster_id = 3882);
DELETE FROM coaster_sources WHERE coaster_id = 3882;
DELETE FROM activity WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 3882;
DELETE FROM coasters WHERE id = 3882 AND name = 'Titan V' AND park = 'Space World' AND NOT EXISTS (SELECT 1 FROM rides WHERE coaster_id = 3882);
