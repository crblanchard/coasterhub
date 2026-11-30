-- 290: Greenland (Arao, Kumamoto), Carter 2026-11-30.
--   "former name should be Mitsui Greenland as well": a park former name.
--   "blackhole coaster at greenland isn't in the database": Black Hole Coaster,
--     Coasterpedia's Greenland (Japan) park table (Zamperla, enclosed, 2007,
--     operating; powered per its listing, so Zamperla Powered), 400 m (1312.3 ft)
--     and 30 km/h (18.6 mph) from a trip report. The park-table reader had
--     skipped this page's layout (fixed the same day).
--   "milky way at greenland has two sides (Fujin and Raijin). both were
--     relocated and both have the same stats": the one row becomes two racing
--     sides, Milky Way (Fujin) / (Raijin), and so does its first home, Expo
--     '90's Fujin Raijin. Each side is its own relocation: Fujin's keeps the
--     existing link (home Milky Way (Fujin)), Raijin's is new. Stats, maker and
--     model copied to the new rows. Nobody had logged or ranked either row.
-- Safe to run twice.
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Greenland', 'Mitsui Greenland', 'earlier name', date('now'));

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Black Hole Coaster', 'Greenland', 'Steel', 'Zamperla', 'Zamperla Powered', NULL, 18.6, 1312.3, 0, NULL, 2007, '2007', 'year', NULL, NULL, 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Black Hole Coaster' AND park = 'Greenland');

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Milky Way (Fujin)', NULL, json_object('id', id, 'from', 'Milky Way', 'park', 'Greenland') FROM coasters WHERE name = 'Milky Way' AND park = 'Greenland';
UPDATE coasters SET name = 'Milky Way (Fujin)' WHERE name = 'Milky Way' AND park = 'Greenland';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Fujin Raijin (Fujin)', NULL, json_object('id', id, 'from', 'Fujin Raijin', 'park', 'Expo ''90') FROM coasters WHERE name = 'Fujin Raijin' AND park = 'Expo ''90';
UPDATE coasters SET name = 'Fujin Raijin (Fujin)', type = COALESCE(type, 'Steel') WHERE name = 'Fujin Raijin' AND park = 'Expo ''90';

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Milky Way (Raijin)', park, COALESCE(type, 'Steel'), manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps FROM coasters WHERE name = 'Milky Way (Fujin)' AND park = 'Greenland' AND NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Milky Way (Raijin)' AND park = 'Greenland');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Fujin Raijin (Raijin)', park, COALESCE(type, 'Steel'), manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps FROM coasters WHERE name = 'Fujin Raijin (Fujin)' AND park = 'Expo ''90' AND NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Fujin Raijin (Raijin)' AND park = 'Expo ''90');

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE ((c.name = 'Black Hole Coaster' AND c.park = 'Greenland') OR (c.name = 'Milky Way (Raijin)' AND c.park = 'Greenland') OR (c.name = 'Fujin Raijin (Raijin)' AND c.park = 'Expo ''90')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;

INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Milky Way (Raijin)' AND h.park = 'Greenland' AND (c.id = h.id OR (c.name = 'Fujin Raijin (Raijin)' AND c.park = 'Expo ''90'));
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '290') FROM coasters h WHERE h.name = 'Milky Way (Raijin)' AND h.park = 'Greenland' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"290"%');
