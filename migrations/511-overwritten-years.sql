-- 511: four more opening years overwritten in the same Sources approval batch as 510
-- (Carter, 2026-12-22: "Yes correct them all"). `yr` still held the earlier year.
--   Zephyr, Galaxyland's Unknown, Shootout: 2027 (Wikipedia tables still say 2026).
--   Thunderbolt (#3553): 1925, not 2014: the source row is New York's Zamperla one.
--     The same match set its maker to Schwarzkopf; blank again, as before.
UPDATE coasters SET opened = CAST(yr AS TEXT), openedPrec = 'year' WHERE (id = 3553 AND yr = 1925 AND opened = '2014') OR (id IN (1920, 3098, 3283) AND yr = 2027 AND opened = '2026');
UPDATE coaster_sources SET source = 'manual', ref = NULL WHERE field = 'opened' AND coaster_id IN (1920, 3098, 3283, 3553);
-- So the review and the weekly refresh leave them alone.
INSERT OR REPLACE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) VALUES ('match','dewiki','Lightning Lift#Thunderbolt#Lunapark',3553,'reject','the 2014 Thunderbolt in New York, not Cincinnati''s','sql',strftime('%Y-%m-%dT%H:%M:%fZ','now')), ('value','dewiki','opened|2026',1920,'skip',NULL,'sql',strftime('%Y-%m-%dT%H:%M:%fZ','now')), ('value','enwiki','opened|2026',3098,'skip',NULL,'sql',strftime('%Y-%m-%dT%H:%M:%fZ','now')), ('value','dewiki','opened|2026',3283,'skip',NULL,'sql',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
UPDATE coasters SET manu = NULL WHERE id = 3553 AND manu = 'Schwarzkopf';
DELETE FROM coaster_sources WHERE coaster_id = 3553 AND ref = 'Lightning Lift#Thunderbolt#Lunapark';
DELETE FROM open_facts WHERE coaster_id = 3553 AND source = 'dewiki' AND ref = 'Lightning Lift#Thunderbolt#Lunapark';
DELETE FROM open_links WHERE coaster_id = 3553 AND source = 'dewiki' AND ref = 'Lightning Lift#Thunderbolt#Lunapark';
DELETE FROM open_matches WHERE coaster_id = 3553 AND source = 'dewiki' AND ref = 'Lightning Lift#Thunderbolt#Lunapark';
