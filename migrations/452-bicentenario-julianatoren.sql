-- 452: Parque Bicentenario details + Julianatoren duplicate (2026-12-14).
-- Parque Bicentenario (Querétaro): all three Beijing Shibaolai, opened 2009-03-21.
UPDATE coasters SET manu = 'Beijing Shibaolai Amusement Equipment', model = 'Wacky Worm', inv = 0, yr = 2009, opened = '2009-03-21', openedPrec = 'day' WHERE park = 'Parque Bicentenario' AND name = 'Gusano' AND manu IS NULL;
UPDATE coasters SET manu = 'Beijing Shibaolai Amusement Equipment', inv = 3, yr = 2009, opened = '2009-03-21', openedPrec = 'day' WHERE park = 'Parque Bicentenario' AND name = 'Montaña Rusa' AND manu IS NULL;
UPDATE coasters SET manu = 'Beijing Shibaolai Amusement Equipment', yr = 2009, opened = '2009-03-21', openedPrec = 'day' WHERE park = 'Parque Bicentenario' AND name = 'Selva del Raton' AND manu IS NULL;
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE g.name = 'Wacky Worms' AND c.park = 'Parque Bicentenario' AND c.name = 'Gusano' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id) AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
-- Julianatoren "Unknown" (6476) came from Wikidata Q124288848, label (nl)
-- "Jul's Vlinder": a duplicate of Vlinder (4870), no logs. Removal waits for
-- Carter's go-ahead (see 453 when it runs).
