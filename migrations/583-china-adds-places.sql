-- 583: the four Chinese parks dex added (Carter approved them 2026-12-24). Outside the US a park's region is the country alone,
-- so "Shaanxi, China" and the like split them off from China's own list. Cities added; pins estimated (missing-parks.md).
-- Family Roller Coaster @ People's Park: Qin Long (coasterfriends.de's park checkpoint), kiddie-sized, replaced a Gliding Dragon.
UPDATE parks SET region = 'China', city = 'Xi''an', lat = 34.272, lon = 108.955 WHERE name = 'Geming Park' AND region = 'Shaanxi, China';
UPDATE parks SET region = 'China', city = 'Guangzhou' WHERE name = 'Qicai Amusement Park' AND region = 'Guangdong, China';
UPDATE parks SET region = 'China', city = 'Huayin', lat = 34.53, lon = 110.08 WHERE name = 'Huashan Scenic Spot' AND region = 'Shaanxi, China';
UPDATE parks SET region = 'China', city = 'Shanghai', lat = 31.2323, lon = 121.4698 WHERE name = 'People’s Park' AND region = 'Shanghai, China';
UPDATE coasters SET manu = 'Qin Long', inv = 0 WHERE name = 'Family Roller Coaster' AND park = 'People’s Park' AND manu IS NULL;
