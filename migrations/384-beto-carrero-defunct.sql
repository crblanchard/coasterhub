-- 384: Beto Carrero World's two named defunct coasters (Carter's screenshot, 2026-12-09:
-- "do the two defunct coasters with names only"; the three unknowns are left out).
--
-- Jacaré Dum-Dum (4/2007 - "2025 - 2026"): already on the site as "Dum-Dum" (2348,
--   Wacky Worm, opened 2007-04), listed as operating. Renamed to the source's name and
--   closed in 2026 (a rough closing range is stored as its last year). The same train was
--   moved within the park and reopened 2025-2026 (Carter's screenshot lists both
--   stops); that row was not asked for. If added, this one becomes "(Old)", linked.
-- Star Mountain (7/1994 - 9/13/2026): new. Vekoma MK-1200 (Carter's second screenshot;
--   the string the site already uses). Former name Star World Mountain (? to 2007).
--   Stats left out, per the dates-only default.

UPDATE coasters SET name = 'Jacaré Dum-Dum', closed = '2026', closedPrec = 'year' WHERE id = 2348 AND name = 'Dum-Dum' AND park = 'Beto Carrero World';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 2348, 'Dum-Dum', 'rcdb', date('now') WHERE EXISTS (SELECT 1 FROM coasters WHERE id = 2348 AND name = 'Jacaré Dum-Dum');
INSERT INTO activity (at, actor, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Jacaré Dum-Dum', json_object('id', 2348, 'from', 'Dum-Dum', 'park', 'Beto Carrero World') WHERE EXISTS (SELECT 1 FROM coasters WHERE id = 2348 AND name = 'Jacaré Dum-Dum') AND NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'coaster_renamed' AND json_extract(detail, '$.id') = 2348);
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Star Mountain', 'Beto Carrero World', 'Steel', 'Vekoma', 'Vekoma MK-1200', NULL, NULL, NULL, NULL, NULL, 1994, '1994-07', 'month', '2026-09-13', 'day', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Star Mountain' AND park = 'Beto Carrero World');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.name = 'Star Mountain' AND c.park = 'Beto Carrero World' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Star World Mountain', 'rcdb', date('now') FROM coasters WHERE name = 'Star Mountain' AND park = 'Beto Carrero World';
