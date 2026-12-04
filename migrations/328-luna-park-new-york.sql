-- 328: Luna Park (Coney Island) -> "Luna Park (New York)" (Carter, 2026-12-04:
-- "Rename Luna park Luna park (New York)"), beside Luna Park (Melbourne) and
-- (Sydney). The same steps as the Worker's /api/admin/parks/rename: the parks
-- row, its coasters, its former names, the old name as a former name, and a
-- park_renamed activity row. Each is a no-op on a second run.
UPDATE parks SET name = 'Luna Park (New York)' WHERE name = 'Luna Park' AND region = 'New York, US';
UPDATE coasters SET park = 'Luna Park (New York)' WHERE park = 'Luna Park';
UPDATE park_aliases SET park = 'Luna Park (New York)' WHERE park = 'Luna Park';
INSERT INTO park_aliases (park, former_name) SELECT 'Luna Park (New York)', 'Luna Park' WHERE NOT EXISTS (SELECT 1 FROM park_aliases WHERE park = 'Luna Park (New York)' AND former_name = 'Luna Park');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_renamed', 'Luna Park (New York)', (SELECT COUNT(*) FROM coasters WHERE park = 'Luna Park (New York)'), json_object('from', 'Luna Park') WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'park_renamed' AND subject = 'Luna Park (New York)');
