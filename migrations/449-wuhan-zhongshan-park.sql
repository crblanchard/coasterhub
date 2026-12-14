-- 449: Wuhan Zhongshan Park details (Carter's screenshots, 2026-12-14).
-- All eight coasters were already on the site; this fills what was blank.
-- "<= YEAR" openings go in as that year.
UPDATE coasters SET model = 'Kiddie', inv = 0, yr = 2026, opened = '2026', openedPrec = 'year' WHERE park = 'Wuhan Zhongshan Park' AND name = 'Little Yellow Duck Coaster' AND opened IS NULL;
UPDATE coasters SET h = 108.3, s = 51.4, l = 1902.9, inv = 4 WHERE park = 'Wuhan Zhongshan Park' AND name = 'Rapid Roller Coaster' AND h IS NULL;
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Boomerang Roller Coaster', 'rcdb', date('now') FROM coasters WHERE park = 'Wuhan Zhongshan Park' AND name = 'Rapid Roller Coaster';
UPDATE coasters SET manu = 'Jinma Rides', model = 'Jinma Family Coaster', h = 12.8, s = 14.3, inv = 0 WHERE park = 'Wuhan Zhongshan Park' AND name = 'Toucan Roller Coaster' AND manu IS NULL;
UPDATE coasters SET yr = 2004, opened = '2004', openedPrec = 'year' WHERE park = 'Wuhan Zhongshan Park' AND name = 'Flying Saucer' AND opened IS NULL;
UPDATE coasters SET yr = 2007, opened = '2007', openedPrec = 'year' WHERE park = 'Wuhan Zhongshan Park' AND name = 'In the Woods Flying Mouse' AND opened IS NULL;
UPDATE coasters SET model = 'Kiddie' WHERE park = 'Wuhan Zhongshan Park' AND name = 'Fruit Worm Coaster' AND model IS NULL;
-- Rapid Roller Coaster already had its stats except speed (49.7 -> 51.4 mph, the source's figure):
UPDATE coasters SET s = 51.4 WHERE park = 'Wuhan Zhongshan Park' AND name = 'Rapid Roller Coaster' AND s = 49.7;
-- Second batch of screenshots: makers and stats for the closed rides.
-- Models the site has no string for (Jinma Crazy Mouse, Moto Coaster; Zhongye
-- Three Ring Coaster) stay NULL. Roller Coaster's 82 ft is a drop, not height.
UPDATE coasters SET inv = COALESCE(inv, 0) WHERE park = 'Wuhan Zhongshan Park' AND name = 'Flying Saucer';
UPDATE coasters SET manu = 'Jinma Rides', inv = COALESCE(inv, 0) WHERE park = 'Wuhan Zhongshan Park' AND name IN ('Fruit Worm Coaster', 'In the Woods Flying Mouse', 'Motorbike Roller Coaster') AND manu IS NULL;
UPDATE coasters SET l = COALESCE(l, 1699.5), s = COALESCE(s, 46.6), inv = COALESCE(inv, 3) WHERE park = 'Wuhan Zhongshan Park' AND name = 'Roller Coaster';
