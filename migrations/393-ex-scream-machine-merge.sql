-- Ex-scream Machine (6285) is a second copy of Butler Amusements' Ex-Scream
-- Machine Coaster (176), the travelling Pinfari Zyklon (Carter, 2026-12-09:
-- "merge ex-scream machine into ex-scream machine coaster at butler
-- amusements"). 6285 has no rides or rankings; 176 has six riders. 176 keeps
-- its stats and takes 6285's duration (80 s) and source links.
UPDATE coasters SET dur = COALESCE(dur, (SELECT dur FROM coasters WHERE id = 6285)) WHERE id = 176 AND EXISTS (SELECT 1 FROM coasters WHERE id = 6285 AND park = 'Butler Amusements');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park) FROM coasters a JOIN coasters b ON b.id = 176 WHERE a.id = 6285;
UPDATE OR IGNORE open_links SET coaster_id = 176 WHERE coaster_id = 6285;
UPDATE OR IGNORE coaster_sources SET coaster_id = 176 WHERE coaster_id = 6285;
UPDATE rides SET coaster_id = 176 WHERE coaster_id = 6285;
DELETE FROM open_links WHERE coaster_id = 6285;
DELETE FROM coaster_sources WHERE coaster_id = 6285;
DELETE FROM open_matches WHERE coaster_id = 6285;
DELETE FROM clone_members WHERE coaster = 6285;
DELETE FROM rankings WHERE coaster_id = 6285;
DELETE FROM coasters WHERE id = 6285 AND id NOT IN (SELECT coaster_id FROM rides);
-- Ran 2026-12-09, one statement at a time (the empty rankings delete skipped).
