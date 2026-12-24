-- 575: Ray Cammack's Raptor is the SDC Hurricane that was Windstorm (Carter's RCDB screenshot, 2026-12-24): Fun Forest, Seattle
-- 1993-2009, then America's Fun Park, Branson, owned by S.J. Entertainment until Ray Cammack Shows bought it in 2022. The three rows
-- are one ride now. S.J. Entertainment was Steve Vander Vorste of New Braunfels, Texas, who retired in 2022 (086 guessed New Jersey).
-- No ride moves; nobody has two rows of it.
UPDATE coasters SET manu = 'SDC', model = 'SDC Hurricane', l = 1445, inv = 0 WHERE id IN (4827, 751, 1172) AND name IN ('Windstorm', 'Raptor');
UPDATE coasters SET closed = '2009', closedPrec = 'year' WHERE id = 4827 AND closed = '?';
UPDATE coasters SET yr = 2022, opened = '2022', openedPrec = 'year' WHERE id = 1172 AND opened IS NULL;
-- America's Fun Park only ever ran June-July 2018.
UPDATE coasters SET yr = 2018, opened = '2018', openedPrec = 'year' WHERE id = 751 AND opened IS NULL;
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 1172, 'Windstorm', 'rcdb', NULL WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases WHERE coaster_id = 1172 AND former_name = 'Windstorm');
UPDATE parks SET region = 'Texas, US', travel = 1, lat = NULL, lon = NULL WHERE name = 'S.J. Entertainment' AND region = 'New Jersey, US';
INSERT OR IGNORE INTO same_ride (coaster, ride) VALUES (1172, 1172), (4827, 1172), (751, 1172);
INSERT INTO activity (at, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride WHERE ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '575') FROM coasters h WHERE h.id = 1172 AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"575"%');
