-- 747: Heavenly's one coaster, Ridge Rider, is on the Nevada side (Carter, 2026-12-29). The pin (38.9379, -119.9098)
-- is east of the state line, which is at about -119.919 there. The whole park row moves: it has no other coaster.
UPDATE parks SET region = 'Nevada, US', city = 'Stateline' WHERE name = 'Heavenly Mountain Resort' AND region = 'California, US';
