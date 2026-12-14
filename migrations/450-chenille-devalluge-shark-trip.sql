-- 450: three name-only rides (Carter's screenshots, 2026-12-14).
-- Chenille (LennyPark): Kılıç Lunapark Big Apple / Wacky Worm, opened
-- 2026-04-18, 0 inversions; it also goes by "Family Roller Coaster".
UPDATE coasters SET manu = 'Kılıç Lunapark', model = 'Wacky Worm', inv = 0, yr = 2026, opened = '2026-04-18', openedPrec = 'day' WHERE id = 5761 AND name = 'Chenille' AND park = 'LennyPark' AND manu IS NULL;
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 5761, 'Family Roller Coaster', 'rcdb', date('now') WHERE EXISTS (SELECT 1 FROM coasters WHERE id = 5761);
-- Shark Trip (Royaume des Enfants, Jablines): Kılıç Lunapark, opened 2018, 0 inversions.
UPDATE coasters SET manu = 'Kılıç Lunapark', inv = 0, yr = 2018, opened = '2018', openedPrec = 'year' WHERE id = 5762 AND name = 'Shark Trip' AND manu IS NULL;
-- Devaluge (Lioran) -> "Deval'luge", the resort's own spelling. An alpine
-- coaster, 400 m of descent (1,312.3 ft); maker unknown.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Deval''luge', NULL, json_object('id', id, 'from', name, 'park', park) FROM coasters WHERE id = 6623 AND name = 'Devaluge';
UPDATE coasters SET name = 'Deval''luge', l = COALESCE(l, 1312.3), inv = COALESCE(inv, 0) WHERE id = 6623 AND name = 'Devaluge';
-- Chenille joins the Wacky Worms category.
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT 5761, g.id FROM clone_groups g WHERE g.name = 'Wacky Worms' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = 5761) AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = 5761);
