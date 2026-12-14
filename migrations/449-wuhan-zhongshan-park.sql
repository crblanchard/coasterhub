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
