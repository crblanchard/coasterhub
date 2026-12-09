-- Max Eberhard & Sohn (Carter, 2026-12-09: "call Wilde Maus (lifthill right)
-- Wilde Maus only and add a new Wilde Maus XXL both at Max Eberhard & Sohn. so
-- coasters_ab6 lifthill right credit is transferred to plain Wilde Maus").
-- Both rides were already on the site under the showman park "Eberhard Family"
-- (Germany, travelling): Wilde Maus 1571 (MACK, 1995) and Wilde Maus XXL 1570
-- (MACK, 2020, already linked to its earlier stops). coasters-ab6 added a
-- second park, "Max Eberhard" (no region or pin), with "Wilde Maus (lifthill
-- right)" 6560. So rather than duplicating them:
--   - Eberhard Family is renamed Max Eberhard & Sohn (old name kept as alias).
--   - 6560's ride moves to Wilde Maus 1571, and 6560 and the empty
--     "Max Eberhard" park go.
UPDATE parks SET name = 'Max Eberhard & Sohn' WHERE name = 'Eberhard Family' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Max Eberhard & Sohn');
UPDATE coasters SET park = 'Max Eberhard & Sohn' WHERE park = 'Eberhard Family';
UPDATE park_aliases SET park = 'Max Eberhard & Sohn' WHERE park = 'Eberhard Family';
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT 'Max Eberhard & Sohn', 'Eberhard Family', 'renamed', date('now') WHERE EXISTS (SELECT 1 FROM parks WHERE name = 'Max Eberhard & Sohn');
UPDATE fair_events SET operator = 'Max Eberhard & Sohn' WHERE operator = 'Eberhard Family';
UPDATE park_photo_pick SET park = 'Max Eberhard & Sohn' WHERE park = 'Eberhard Family';
UPDATE activity SET detail = json_set(detail, '$.park', 'Max Eberhard & Sohn') WHERE json_extract(detail, '$.park') = 'Eberhard Family';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_renamed', 'Max Eberhard & Sohn', (SELECT COUNT(*) FROM coasters WHERE park = 'Max Eberhard & Sohn'), json_object('from', 'Eberhard Family') WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'park_renamed' AND subject = 'Max Eberhard & Sohn');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park) FROM coasters a JOIN coasters b ON b.id = 1571 WHERE a.id = 6560;
UPDATE rides SET coaster_id = 1571 WHERE coaster_id = 6560;
UPDATE OR IGNORE rankings SET coaster_id = 1571 WHERE coaster_id = 6560;
DELETE FROM rankings WHERE coaster_id = 6560;
DELETE FROM clone_members WHERE coaster = 6560;
DELETE FROM same_ride WHERE coaster = 6560;
DELETE FROM coasters WHERE id = 6560 AND id NOT IN (SELECT coaster_id FROM rides);
UPDATE activity SET detail = json_set(detail, '$.park', 'Max Eberhard & Sohn') WHERE json_extract(detail, '$.park') = 'Max Eberhard';
DELETE FROM parks WHERE name = 'Max Eberhard' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Max Eberhard');
-- Ran 2026-12-09, one statement at a time (the two activity park fixes as one
-- statement). 6560 had no rankings; park_photo_pick had no Eberhard row.
