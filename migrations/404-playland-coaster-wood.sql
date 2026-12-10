-- 404: Playland's "Coaster" (Vancouver, 1958) has no known maker, but it is a
-- wooden coaster, so its model is the plain 'Wood' the site already uses for
-- wooden rides without a maker-specific model (Carter, 2026-12-10). Stats
-- only, so no activity row. Idempotent.
UPDATE coasters SET model = 'Wood'
WHERE name = 'Coaster' AND park = 'Playland' AND type = 'Wood'
  AND (model IS NULL OR model = '');

-- Then every other wooden coaster with no maker and no model (271 rows, 8 still
-- operating), at Carter's yes the same day: 'Wood' says what is known and
-- nothing more. Rides with a model already (Kiddie, PTC Wood ...) are untouched.
UPDATE coasters SET model = 'Wood'
WHERE type = 'Wood' AND (manu IS NULL OR manu = '') AND (model IS NULL OR model = '');
