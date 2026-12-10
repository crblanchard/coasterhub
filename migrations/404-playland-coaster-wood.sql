-- 404: Playland's "Coaster" (Vancouver, 1958) has no known maker, but it is a
-- wooden coaster, so its model is the plain 'Wood' the site already uses for
-- wooden rides without a maker-specific model (Carter, 2026-12-10). Stats
-- only, so no activity row. Idempotent.
UPDATE coasters SET model = 'Wood'
WHERE name = 'Coaster' AND park = 'Playland' AND type = 'Wood'
  AND (model IS NULL OR model = '');
