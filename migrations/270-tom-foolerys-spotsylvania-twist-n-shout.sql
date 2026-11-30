-- 270: two of Carter's asks, 2026-11-30.
--
-- (1) "add cities or states to all Tom Foolerys parks". Wisconsin Dells and
-- Round Rock already carry theirs (200). The third, still plain "Tom Foolerys
-- Adventure Park", is the new one at Kalahari Spotsylvania, Virginia (5500
-- Destination Drive, Woodford; opened 2026-11-12, its Screamin' Centipede's
-- date). Its pin sat at Ashland, 40 km south; moved to the resort's address
-- (38.12148, -77.52178, MapQuest/Google for that address). It becomes
-- "Tom Foolerys Adventure Park (Spotsylvania)" — the county name, as the park
-- itself and ThrillWiki call it. No former-name alias: the bare name is a
-- chain, as 200 said.
--
-- (2) Twist n' Shout (Carter's screenshot of Wikipedia "Twist n' Shout"), a
-- Schwarzkopf Silverarrow looper:
--   Camelot Theme Park   1989-2000  Tower of Terror   (new row)
--   Dreamland (Margate)  2001-2002  Looping Star      (new row)
--   Loudoun Castle       2003-2010  Twist n' Shout    (was two rows: "Big Blue"
--     3710 with the stats, and a bare "Twist n' Shout" 4408 from the weekly
--     review holding the Wikipedia/Wikidata links. Big Blue is its Croatian
--     name, so 3710 is renamed Twist n' Shout and 4408 merged into it.)
--   Dalmaland Fun Park   2017-      Big Blue 2358 (running now: the home)
-- Stats for the new rows copied from 3710; 223 then fills blanks across all.
-- 4408 has no rides, rankings or categories. Safe to run twice.

-- (1)
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_renamed', 'Tom Foolerys Adventure Park (Spotsylvania)', (SELECT COUNT(*) FROM coasters WHERE park = 'Tom Foolerys Adventure Park'), json_object('from', 'Tom Foolerys Adventure Park') WHERE EXISTS (SELECT 1 FROM parks WHERE name = 'Tom Foolerys Adventure Park') AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Tom Foolerys Adventure Park (Spotsylvania)');
UPDATE parks SET name = 'Tom Foolerys Adventure Park (Spotsylvania)', lat = 38.12148, lon = -77.52178 WHERE name = 'Tom Foolerys Adventure Park';
UPDATE coasters SET park = 'Tom Foolerys Adventure Park (Spotsylvania)' WHERE park = 'Tom Foolerys Adventure Park';
UPDATE park_aliases SET park = 'Tom Foolerys Adventure Park (Spotsylvania)' WHERE park = 'Tom Foolerys Adventure Park';
UPDATE park_photo_pick SET park = 'Tom Foolerys Adventure Park (Spotsylvania)' WHERE park = 'Tom Foolerys Adventure Park';
UPDATE activity SET detail = json_set(detail, '$.park', 'Tom Foolerys Adventure Park (Spotsylvania)') WHERE kind = 'coaster_added' AND json_extract(detail, '$.park') = 'Tom Foolerys Adventure Park';

-- (2) merge 4408 into 3710, then rename 3710
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', 'Big Blue', NULL, json_object('from', d.id, 'to', c.id, 'fromName', 'Twist n'' Shout', 'park', 'Loudoun Castle') FROM coasters d, coasters c WHERE d.name = 'Twist n'' Shout' AND d.park = 'Loudoun Castle' AND c.name = 'Big Blue' AND c.park = 'Loudoun Castle' AND d.id NOT IN (SELECT coaster_id FROM rides);
UPDATE OR IGNORE open_links SET coaster_id = (SELECT id FROM coasters WHERE name = 'Big Blue' AND park = 'Loudoun Castle') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Twist n'' Shout' AND park = 'Loudoun Castle') AND EXISTS (SELECT 1 FROM coasters WHERE name = 'Big Blue' AND park = 'Loudoun Castle');
DELETE FROM open_links WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Twist n'' Shout' AND park = 'Loudoun Castle') AND EXISTS (SELECT 1 FROM coasters WHERE name = 'Big Blue' AND park = 'Loudoun Castle');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Twist n'' Shout' AND park = 'Loudoun Castle') AND EXISTS (SELECT 1 FROM coasters WHERE name = 'Big Blue' AND park = 'Loudoun Castle');
DELETE FROM coasters WHERE name = 'Twist n'' Shout' AND park = 'Loudoun Castle' AND id NOT IN (SELECT coaster_id FROM rides) AND EXISTS (SELECT 1 FROM coasters WHERE name = 'Big Blue' AND park = 'Loudoun Castle');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Twist n'' Shout', NULL, json_object('id', id, 'from', 'Big Blue', 'park', 'Loudoun Castle') FROM coasters WHERE name = 'Big Blue' AND park = 'Loudoun Castle';
UPDATE coasters SET name = 'Twist n'' Shout' WHERE name = 'Big Blue' AND park = 'Loudoun Castle';

-- (2) the two earlier stops
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Tower of Terror','Camelot Theme Park','Steel','Schwarzkopf','Schwarzkopf Looper',60.7,41.0,1817.6,1,108,1989,'1989','year','2000','year',1),
 ('Looping Star','Dreamland','Steel','Schwarzkopf','Schwarzkopf Looper',60.7,41.0,1817.6,1,108,2001,'2001','year','2002','year',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE ((c.name = 'Tower of Terror' AND c.park = 'Camelot Theme Park') OR (c.name = 'Looping Star' AND c.park = 'Dreamland')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;

-- (2) the relocation set, Dalmaland's Big Blue the home
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Big Blue' AND h.park = 'Dalmaland Fun Park' AND (c.id = h.id OR (c.name = 'Twist n'' Shout' AND c.park = 'Loudoun Castle') OR (c.name = 'Tower of Terror' AND c.park = 'Camelot Theme Park') OR (c.name = 'Looping Star' AND c.park = 'Dreamland'));
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '270') FROM coasters h WHERE h.name = 'Big Blue' AND h.park = 'Dalmaland Fun Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"270"%' AND json_extract(a.detail, '$.ride') = h.id);
-- Then migrations/223-relocation-stats.sql.
