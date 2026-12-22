-- West View Park (Pittsburgh) was in twice: "West View Park" (Dips, Racing
-- Whippet, Kiddie Dips) and "West View Park (Pennsylvania)" (Brownie Coaster,
-- Figure 8, Greyhound, Wild Mouse). Same park; Coasterpedia lists all seven on
-- one page (Carter, 2026-12-22: "Merge West View Park"). The plain name stays,
-- the other becomes a former name so its links keep working. Same steps as 349.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_merged', 'West View Park', (SELECT COUNT(*) FROM coasters WHERE park = 'West View Park (Pennsylvania)'), json_object('from', 'West View Park (Pennsylvania)') WHERE EXISTS (SELECT 1 FROM parks WHERE name = 'West View Park (Pennsylvania)');
UPDATE activity SET detail = json_set(detail, '$.park', 'West View Park') WHERE kind IN ('coaster_added', 'coaster_renamed', 'coaster_merged') AND json_extract(detail, '$.park') = 'West View Park (Pennsylvania)';
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT 'West View Park', 'West View Park (Pennsylvania)', 'merged', date('now') WHERE EXISTS (SELECT 1 FROM parks WHERE name = 'West View Park (Pennsylvania)');
UPDATE coasters SET park = 'West View Park' WHERE park = 'West View Park (Pennsylvania)';
UPDATE OR IGNORE open_park_gallery SET park = 'West View Park' WHERE park = 'West View Park (Pennsylvania)';
DELETE FROM open_park_gallery WHERE park = 'West View Park (Pennsylvania)';
UPDATE OR IGNORE park_photo_pick SET park = 'West View Park' WHERE park = 'West View Park (Pennsylvania)';
DELETE FROM parks WHERE name = 'West View Park (Pennsylvania)' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'West View Park (Pennsylvania)');
