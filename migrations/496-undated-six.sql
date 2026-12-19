-- 496: undated "operating" coasters at parks where everything else is closed (Carter, 2026-12-19:
-- "Yes check the six undated please"). None has any rides logged.
-- Tornado (Blackgang Chine): built for 2003, failed UK safety rules and was dismantled; it never
--   opened, so it is removed (never-opened rule).
-- Toboggan (Old Chicago) and Toboggan (Sportland Pier): closed, closing date unknown.
-- Cyklon (Výstaviště Praha): an OSM-only row for the same SDC Galaxi as Cyclone Roller Coaster
--   (3468). Merged into it. English Wikipedia has the Cyclone reopened in 2025 after closing in
--   2018, so 3468 goes back to operating.
-- Galaxi (Ankara Luna Park) is listed as operating and stays. CITA-PARC (Bal Parc) is listed as
--   operating at Fééryland (Bal Parc) and stays.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', name, NULL, json_object('id', id, 'park', park, 'via', 'sql') FROM coasters WHERE id = 4182 AND name = 'Tornado' AND park = 'Blackgang Chine';
DELETE FROM open_links WHERE coaster_id = 4182;
DELETE FROM coaster_sources WHERE coaster_id = 4182;
DELETE FROM open_matches WHERE coaster_id = 4182;
DELETE FROM coasters WHERE id = 4182 AND name = 'Tornado' AND park = 'Blackgang Chine' AND id NOT IN (SELECT coaster_id FROM rides);
UPDATE coasters SET closed = '?', closedPrec = 'unknown' WHERE name = 'Toboggan' AND park IN ('Old Chicago','Sportland Pier') AND closed IS NULL;
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 3468, 'Cyklon', 'merged', date('now') WHERE EXISTS (SELECT 1 FROM coasters WHERE id = 4629 AND name = 'Cyklon');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park, 'via', 'sql') FROM coasters a JOIN coasters b ON b.id = 3468 WHERE a.id = 4629 AND a.name = 'Cyklon';
UPDATE OR IGNORE open_links SET coaster_id = 3468 WHERE coaster_id = 4629;
UPDATE OR IGNORE coaster_sources SET coaster_id = 3468 WHERE coaster_id = 4629;
DELETE FROM open_links WHERE coaster_id = 4629;
DELETE FROM coaster_sources WHERE coaster_id = 4629;
DELETE FROM open_matches WHERE coaster_id = 4629;
DELETE FROM coasters WHERE id = 4629 AND name = 'Cyklon' AND id NOT IN (SELECT coaster_id FROM rides);
UPDATE coasters SET closed = NULL, closedPrec = NULL WHERE id = 3468 AND name = 'Cyclone Roller Coaster' AND closed = '2018';
