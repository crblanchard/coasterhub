-- 442: B.Duck City Funs naming + Brocken Coaster details (Carter, 2026-12-13).
-- Carter: rename the B.Duck park a rider added ("... Xinda Jinmao Plaza") to
-- match the nine district-named ones from 441. It is a Tianhe location, and
-- 441 already used "B. Duck City Funs Tianhe" for the second Tianhe one, so
-- that freshly added park becomes "Tianhe 2" (no alias: it existed for minutes)
-- and the rider's park takes "Tianhe", keeping its old name as a former name.
UPDATE parks SET name = 'B. Duck City Funs Tianhe 2' WHERE name = 'B. Duck City Funs Tianhe' AND EXISTS (SELECT 1 FROM parks WHERE name = 'B. Duck City Funs Xinda Jinmao Plaza');
UPDATE coasters SET park = 'B. Duck City Funs Tianhe 2' WHERE park = 'B. Duck City Funs Tianhe' AND EXISTS (SELECT 1 FROM parks WHERE name = 'B. Duck City Funs Xinda Jinmao Plaza');
UPDATE activity SET detail = json_set(detail, '$.park', 'B. Duck City Funs Tianhe 2') WHERE kind = 'coaster_added' AND json_extract(detail, '$.park') = 'B. Duck City Funs Tianhe' AND EXISTS (SELECT 1 FROM parks WHERE name = 'B. Duck City Funs Xinda Jinmao Plaza');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_renamed', 'B. Duck City Funs Tianhe', (SELECT COUNT(*) FROM coasters WHERE park = 'B. Duck City Funs Xinda Jinmao Plaza'), json_object('from', 'B. Duck City Funs Xinda Jinmao Plaza') WHERE EXISTS (SELECT 1 FROM parks WHERE name = 'B. Duck City Funs Xinda Jinmao Plaza');
UPDATE parks SET name = 'B. Duck City Funs Tianhe' WHERE name = 'B. Duck City Funs Xinda Jinmao Plaza';
UPDATE coasters SET park = 'B. Duck City Funs Tianhe' WHERE park = 'B. Duck City Funs Xinda Jinmao Plaza';
UPDATE park_aliases SET park = 'B. Duck City Funs Tianhe' WHERE park = 'B. Duck City Funs Xinda Jinmao Plaza';
INSERT INTO park_aliases (park, former_name) SELECT 'B. Duck City Funs Tianhe', 'B. Duck City Funs Xinda Jinmao Plaza' WHERE NOT EXISTS (SELECT 1 FROM park_aliases WHERE park = 'B. Duck City Funs Tianhe' AND former_name = 'B. Duck City Funs Xinda Jinmao Plaza');

-- Brocken Coaster (park "Brocken", Schierke): Wiegand Alpine, 2003, 1,118.8 ft,
-- 0 inversions. Name capitalised to match the source ("Brocken coaster").
UPDATE coasters SET manu = 'Wiegand', model = 'Wiegand Alpine', l = 1118.8, inv = 0, yr = 2003, opened = '2003', openedPrec = 'year' WHERE park = 'Brocken' AND name IN ('Brocken coaster', 'Brocken Coaster') AND manu IS NULL;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Brocken Coaster', NULL, json_object('id', id, 'from', 'Brocken coaster', 'park', park) FROM coasters WHERE park = 'Brocken' AND name = 'Brocken coaster';
UPDATE coasters SET name = 'Brocken Coaster' WHERE park = 'Brocken' AND name = 'Brocken coaster';
