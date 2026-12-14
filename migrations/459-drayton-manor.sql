-- 459: Drayton Manor, Carter's screenshots 2026-12-14.
-- (1) Four closed coasters from the park's defunct list (the pre-2000 skip rule is gone):
--   Jumbo Jet Star: Schwarzkopf Jet Star / City Jet, 1981-1983 (a book gives 1982-1984; the
--     park's own dates are used), 80 s, no inversions. One of the City Jet / Bobsleigh
--     ride's stops: Walibi Holland, here, Nigloland, Parc de la Vallée, so it joins that
--     same_ride group (home 1715, Bobsleigh at Parc de la Vallée) and takes the group's
--     stats. Model left NULL like the rest of the group.
--   Python Looping Coaster: Pinfari Zyklon ZL42, 1985-1994, 36.1 ft, 1197.5 ft, 1 loop.
--     Looping Zyklons are stored as 'Pinfari Zyklon' (joins Zyklons).
--   Klondike Gold Mine: Pinfari, 1995-2004 (Rick Bannister lists it as built 1988).
--   Super Dragon: Pinfari, 1984-2007.
--   The ~1970 unknown kiddie coaster is left out (Carter: "dont do the kidie coaster").
-- (2) Wave (1342) is Shockwave (1597) twice (Carter: "yes wave = shockwave"): identical
--   Intamin 1994 rows. Shockwave keeps the name. Wave's logs and rankings move over,
--   except nassim, who logged and ranked both: their Wave log and ranking are dropped.
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Jumbo Jet Star','Drayton Manor','Steel','Schwarzkopf',NULL,36.1,31.1,1361.5,0,80,1981,'1981','year','1983','year',1),
 ('Python Looping Coaster','Drayton Manor','Steel','Pinfari','Pinfari Zyklon',36.1,NULL,1197.5,1,NULL,1985,'1985','year','1994','year',1),
 ('Klondike Gold Mine','Drayton Manor','Steel','Pinfari',NULL,NULL,NULL,NULL,NULL,NULL,1995,'1995','year','2004','year',1),
 ('Super Dragon','Drayton Manor','Steel','Pinfari',NULL,NULL,NULL,NULL,NULL,NULL,1984,'1984','year','2007','year',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park = 'Drayton Manor' AND c.name IN ('Jumbo Jet Star','Python Looping Coaster','Klondike Gold Mine','Super Dragon') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT id, 1715 FROM coasters WHERE name = 'Jumbo Jet Star' AND park = 'Drayton Manor' AND EXISTS (SELECT 1 FROM coasters WHERE id = 1715 AND name = 'Bobsleigh');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '459') FROM coasters h WHERE h.id = 1715 AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"459"%');
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c JOIN clone_groups g ON g.name = 'Zyklons' WHERE c.name = 'Python Looping Coaster' AND c.park = 'Drayton Manor';
-- (2) the merge, same pattern as 411
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 1597, 'Wave', 'merged', date('now') WHERE EXISTS (SELECT 1 FROM coasters WHERE id = 1342 AND name = 'Wave' AND park = 'Drayton Manor');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park) FROM coasters a JOIN coasters b ON b.id = 1597 WHERE a.id = 1342 AND a.name = 'Wave';
DELETE FROM rides WHERE coaster_id = 1342 AND user_slug IN (SELECT user_slug FROM rides WHERE coaster_id = 1597);
DELETE FROM rankings WHERE coaster_id = 1342 AND user_slug IN (SELECT user_slug FROM rankings WHERE coaster_id = 1597);
UPDATE rides SET coaster_id = 1597 WHERE coaster_id = 1342;
UPDATE rankings SET coaster_id = 1597 WHERE coaster_id = 1342;
UPDATE OR IGNORE open_links SET coaster_id = 1597 WHERE coaster_id = 1342;
UPDATE OR IGNORE coaster_sources SET coaster_id = 1597 WHERE coaster_id = 1342;
DELETE FROM open_links WHERE coaster_id = 1342;
DELETE FROM coaster_sources WHERE coaster_id = 1342;
DELETE FROM open_matches WHERE coaster_id = 1342;
DELETE FROM coasters WHERE id = 1342 AND name = 'Wave' AND id NOT IN (SELECT coaster_id FROM rides);
