-- 279: two missing Chimelong Paradise coasters (Carter, 2026-11-30: "half
-- pipe and motorbike launch coaster are both missing from the same park").
-- Both Coasterpedia:
--   Motorbike Launch Coaster: its own page. Vekoma Motorbike Coaster (600m),
--     Feb 2006 to 2023, 590 m (1935.7 ft), 80 km/h (49.7 mph), 0 inversions.
--   Half Pipe: the park page's coaster table. Intamin, Feb 2006 to "2023 or
--     earlier" (a year: 2023), "Relocated to Baghdad Island" — the site's
--     "Unknown" Intamin at Baghdad Island (its Coasterpedia page is
--     "Unknown (Baghdad Island)", product Half Pipe). Linked as one ride, the
--     Baghdad Island row the home (it is the later one); 223 then fills the
--     Chimelong row's blank stats and model from it.
-- Safe to run twice.
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Motorbike Launch Coaster','Chimelong Paradise','Steel','Vekoma','Vekoma Motorbike',NULL,49.7,1935.7,0,NULL,2006,'2006-02','month','2023','year',1),
 ('Half Pipe','Chimelong Paradise','Steel','Intamin',NULL,NULL,NULL,NULL,NULL,NULL,2006,'2006-02','month','2023','year',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'Chimelong Paradise' AND c.name IN ('Motorbike Launch Coaster', 'Half Pipe') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Unknown' AND h.park = 'Baghdad Island' AND h.manu = 'Intamin' AND (c.id = h.id OR (c.name = 'Half Pipe' AND c.park = 'Chimelong Paradise'));
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '279') FROM coasters h WHERE h.name = 'Unknown' AND h.park = 'Baghdad Island' AND h.manu = 'Intamin' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"279"%' AND json_extract(a.detail, '$.ride') = h.id);
-- Then migrations/223-relocation-stats.sql.
