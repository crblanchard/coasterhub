-- Little Dipper (2445) and Kiddie Coaster (4118) at Cedar Valley's Wild
-- Frontier Fun Park are one ride (Carter, 2026-12-10: "kiddie coaster and
-- little dipper at cedar valley are the same ride. call it kiddie coaster").
-- Both are the Allan Herschell Little Dipper, opened 2017, no stats. Neither
-- has rides, rankings, aliases, relocation links or clone groups; 4118 keeps
-- its open-data link and takes 2445's source links. Little Dipper stays
-- findable as an alias. Same pattern as 393.
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 4118, 'Little Dipper', 'merged', date('now') WHERE EXISTS (SELECT 1 FROM coasters WHERE id = 2445 AND park = 'Cedar Valley''s Wild Frontier Fun Park');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park) FROM coasters a JOIN coasters b ON b.id = 4118 WHERE a.id = 2445;
UPDATE OR IGNORE open_links SET coaster_id = 4118 WHERE coaster_id = 2445;
UPDATE OR IGNORE coaster_sources SET coaster_id = 4118 WHERE coaster_id = 2445;
UPDATE rides SET coaster_id = 4118 WHERE coaster_id = 2445;
DELETE FROM open_links WHERE coaster_id = 2445;
DELETE FROM coaster_sources WHERE coaster_id = 2445;
DELETE FROM open_matches WHERE coaster_id = 2445;
DELETE FROM clone_members WHERE coaster = 2445;
DELETE FROM rankings WHERE coaster_id = 2445;
DELETE FROM coasters WHERE id = 2445 AND id NOT IN (SELECT coaster_id FROM rides);
-- Ran 2026-12-10, one statement at a time (the empty open_links, rides, clone and rankings statements skipped).
