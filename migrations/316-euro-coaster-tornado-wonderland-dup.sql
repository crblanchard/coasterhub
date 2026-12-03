-- 316: the three calls held back from 315 (Carter, 2026-12-03: "Sure link link
-- delete. Guess on the manufacturers lol").
--
-- 1. Funland Theme Park's Euro Coaster (2021) = South Sabahiya Park's Euro
--    Coaster (2022-2025). Our rows said Interpark vs SBF Visa; the guess is SBF
--    Visa (the later, home row's maker), set on both. Home: South Sabahiya.
-- 2. Jenkinson's Boardwalk's Tornado (1995-2021) = Big Play Entertainment
--    Center's Biloxi Beach Hurricane (2022-2024). Our rows said Zamperla vs SBF
--    Visa; the guess is Zamperla (a 1995 ride; SBF Visa built few coasters
--    then), set on both. Home: Big Play (the latest row).
-- 3. "Wonderland Park" (United Kingdom, pinned in Manchester) held one row, a
--    copy of Wonderland Amusement Park's Hornet (Texas; same maker, same
--    2009-06-03 opening), from the 2026-12-01 enwiki import. No riders, no
--    categories, no relocation links. Its enwiki link moves to the real
--    Hornet so a re-import sees it as known; then the row, its source notes and
--    the empty park go. A coaster_deleted activity row as the Worker writes.
--
-- Rows matched by name + park; a second run finds nothing to change.

UPDATE coasters SET manu = 'SBF Visa' WHERE name = 'Euro Coaster' AND park IN ('Funland Theme Park', 'South Sabahiya Park');
UPDATE coasters SET manu = 'Zamperla' WHERE (name = 'Tornado' AND park = 'Jenkinson''s Boardwalk') OR (name = 'Biloxi Beach Hurricane' AND park = 'Big Play Entertainment Center');
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Euro Coaster' AND h.park = 'South Sabahiya Park' AND ((c.name = 'Euro Coaster' AND c.park = 'Funland Theme Park') OR c.id = h.id);
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Biloxi Beach Hurricane' AND h.park = 'Big Play Entertainment Center' AND ((c.name = 'Tornado' AND c.park = 'Jenkinson''s Boardwalk') OR c.id = h.id);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '316') FROM coasters h WHERE ((h.name = 'Euro Coaster' AND h.park = 'South Sabahiya Park') OR (h.name = 'Biloxi Beach Hurricane' AND h.park = 'Big Play Entertainment Center')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"316"%' AND json_extract(a.detail, '$.ride') = h.id);

UPDATE OR IGNORE open_links SET coaster_id = (SELECT id FROM coasters WHERE name = 'Hornet' AND park = 'Wonderland Amusement Park') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Hornet' AND park = 'Wonderland Park');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', '316') FROM coasters c WHERE c.name = 'Hornet' AND c.park = 'Wonderland Park' AND NOT EXISTS (SELECT 1 FROM rides r WHERE r.coaster_id = c.id);
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Hornet' AND park = 'Wonderland Park');
DELETE FROM coasters WHERE name = 'Hornet' AND park = 'Wonderland Park' AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM parks WHERE name = 'Wonderland Park' AND region = 'United Kingdom' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Wonderland Park');
