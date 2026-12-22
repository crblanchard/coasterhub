-- 523: Splash City Adventures' "Unknown" (Zamperla, closed 2025) is the Wisdom
-- Miner Mike that ran there September 2000 to 2025 (Carter, 2026-12-22, RCDB
-- screenshot: "this is unknown"). "Unknown" is no former name, so no alias.
-- Joins the Miner Mikes category, with its clone_set row, as 216 does.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Miner Mike', NULL, json_object('id', id, 'from', name, 'park', park) FROM coasters WHERE name = 'Unknown' AND park = 'Splash City Adventures' AND closed = '2025';
UPDATE coasters SET name = 'Miner Mike', manu = 'Wisdom Rides', model = 'Wisdom Miner Mike', inv = 0, yr = 2000, opened = '2000-09', openedPrec = 'month' WHERE name = 'Unknown' AND park = 'Splash City Adventures' AND closed = '2025';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', 'Miner Mikes', 1, json_object('made', 0, 'via', '216') FROM coasters c WHERE c.name = 'Miner Mike' AND c.park = 'Splash City Adventures' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id);
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE c.name = 'Miner Mike' AND c.park = 'Splash City Adventures' AND g.name = 'Miner Mikes';
