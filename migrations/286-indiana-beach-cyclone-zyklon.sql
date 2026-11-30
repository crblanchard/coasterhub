-- 286: Indiana Beach's Cyclone is a Pinfari Zyklon (Carter, 2026-11-30:
-- "group the indiana beach one"). It carried the bare model "Zyklon" and no
-- maker; it takes the site's string and maker, and joins Zyklons (284).
-- A model/maker fill gets no activity row; joining the category does.
-- Safe to run twice.
UPDATE coasters SET manu = COALESCE(manu, 'Pinfari'), model = 'Pinfari Zyklon' WHERE name = 'Cyclone' AND park = 'Indiana Beach' AND (model IS NULL OR model = 'Zyklon');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', 'Zyklons', 1, json_object('made', 0, 'via', '286') FROM coasters c WHERE c.name = 'Cyclone' AND c.park = 'Indiana Beach' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id);
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE g.name = 'Zyklons' AND c.name = 'Cyclone' AND c.park = 'Indiana Beach';
