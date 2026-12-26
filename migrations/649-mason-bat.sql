-- 649: minnesotacoasters' "Bat" at Kings Island is the current one (297), not the 1981-83
-- The Bat (4361) picked in the import (Carter, 2026-12-26: "update him to the current bat").
-- Archived first, why 'before 649 Bat swap'. Run on D1 2026-12-26.
UPDATE rides SET coaster_id = 297 WHERE id = 80829 AND user_slug = 'minnesotacoasters' AND coaster_id = 4361 AND EXISTS (SELECT 1 FROM coasters WHERE id = 297 AND name = 'Bat' AND park = 'Kings Island');
UPDATE import_misses SET coaster_id = 297 WHERE user_slug = 'minnesotacoasters' AND k = 'bat|kings island' AND coaster_id = 4361;
