-- 284: a Zyklons category (Carter, 2026-11-30: "how about zyklons"). Pinfari's
-- Zyklon (Z40/Z47/Z64, the site's "Pinfari Zyklon", 78 rides) and Interpark's
-- copy of the layout ("Interpark Zyklon", 9) are one category, the way the
-- Galaxi copies are. First the models that were plainly missing:
--   Pinfari rides named Zyklon / Zyclone / Cyclon / Cyclone with no model -> Pinfari
--     Zyklon (9). Not Lunapark's "Cyclon": its source says Supersonic.
--   Interpark "Super Cyclon" (the source's product) and Lake City's "Cyclone
--     Coaster" -> Interpark Zyklon (3).
-- Then the group, a clone_set row for /changes, and every ride on either model.
-- 216 now lists Zyklons too, so later rides join on their own. Safe to run twice.
UPDATE coasters SET model = 'Pinfari Zyklon' WHERE model IS NULL AND manu = 'Pinfari' AND (name LIKE '%Zyklon%' OR name LIKE '%Zyclone%' OR name IN ('Cyclon', 'Cyclone')) AND NOT (name = 'Cyclon' AND park = 'Lunapark');
UPDATE coasters SET model = 'Interpark Zyklon' WHERE model IS NULL AND manu = 'Interpark' AND (name LIKE '%Cyclon%' OR name LIKE '%Zyklon%');
INSERT INTO clone_groups (name, note, created) SELECT 'Zyklons', 'Pinfari Zyklon and Interpark Zyklon (2026-11-30)', date('now') WHERE NOT EXISTS (SELECT 1 FROM clone_groups WHERE name = 'Zyklons');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', 'Zyklons', (SELECT COUNT(*) FROM coasters c WHERE c.model IN ('Pinfari Zyklon', 'Interpark Zyklon') AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id) AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id)), json_object('made', 1, 'via', '284') WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'clone_set' AND detail LIKE '%"via":"284"%');
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE g.name = 'Zyklons' AND c.model IN ('Pinfari Zyklon', 'Interpark Zyklon') AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
