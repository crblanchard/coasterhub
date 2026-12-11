-- Parks with no pin, sorted out from Carter's answers (2026-12-11).
--
-- Babylon Park Camden: duplicate of "Babylon Park (Greater London)", which is in
--   Camden. Its one ride "E.R.S." (6539, no riders) is that park's "Energy
--   Recovery System" (3311). Merge it in (alias kept) and drop the duplicate park.
-- Coney Beach Porthcawl: duplicate of "Coney Beach Pleasure Park" (Porthcawl,
--   Wales; pinned, 9 coasters). It has no coasters, so it is deleted.
-- Fantasy Island: no coasters. Carter: "delete if it has no coasters, I think
--   it's a duplicate" (Ingoldmells and Canvey Island both exist).
-- Travelling: no coasters. A placeholder, deleted.
-- Wood Entertainment Company: a fair from Texas.
-- Adventure Wonderland (Hurn, near Bournemouth): UK, pin from Wikipedia.
-- Beechfield Park (Fremington, Devon): UK, pin ESTIMATED at the village
--   (noted in missing-parks.md).
-- Safe to run twice.

INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 3311, 'E.R.S.', 'merged', date('now') WHERE EXISTS (SELECT 1 FROM coasters WHERE id = 6539 AND park = 'Babylon Park Camden');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park) FROM coasters a JOIN coasters b ON b.id = 3311 WHERE a.id = 6539 AND a.park = 'Babylon Park Camden';
UPDATE rides SET coaster_id = 3311 WHERE coaster_id = 6539;
DELETE FROM open_links WHERE coaster_id = 6539;
DELETE FROM coaster_sources WHERE coaster_id = 6539;
DELETE FROM open_matches WHERE coaster_id = 6539;
DELETE FROM clone_members WHERE coaster = 6539;
DELETE FROM rankings WHERE coaster_id = 6539;
DELETE FROM coasters WHERE id = 6539 AND park = 'Babylon Park Camden' AND id NOT IN (SELECT coaster_id FROM rides);

DELETE FROM parks WHERE name IN ('Babylon Park Camden', 'Coney Beach Porthcawl', 'Fantasy Island', 'Travelling') AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);

UPDATE parks SET region = 'Texas, US', travel = 1 WHERE name = 'Wood Entertainment Company';
UPDATE parks SET region = 'United Kingdom', lat = 50.776, lon = -1.845, travel = 0 WHERE name = 'Adventure Wonderland';
UPDATE parks SET region = 'United Kingdom', lat = 51.074, lon = -4.122, travel = 0 WHERE name = 'Beechfield Park (Fremington)';
