-- 445: Jet Star at Drievliet (Carter's screenshot, 2026-12-13). Schwarzkopf
-- City Jet, operated "1970s" to 1995 -> opened 1970 (a decade as its first
-- year), closed 1995. Model left NULL, like its later Frozen rows (a City Jet
-- is not the Jet Star model). Stats copied from those rows, as 223 would.
-- It later ran as Frozen at Sokolniki Park and Attrapark (same_ride home 3501,
-- the Attrapark row); the Orion stop is not in the DB (missing-parks.md).
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + 1, 'Jet Star', 'Drievliet', 'Steel', 'Schwarzkopf', NULL, 36.1, 31.1, 1361.5, 0, NULL, 1970, '1970', 'year', '1995', 'year', 1
WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Jet Star' AND park = 'Drievliet');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.name = 'Jet Star' AND c.park = 'Drievliet' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, 3501 FROM coasters c WHERE c.name = 'Jet Star' AND c.park = 'Drievliet';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '445') FROM coasters h WHERE h.id = 3501 AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"445"%');
