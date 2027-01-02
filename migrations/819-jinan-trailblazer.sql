-- 2027-01-02, Carter's RCDB screenshot: Jungle Trailblazer (Jinan) SBNO since 2025-09-01, so it last ran in August 2025.
-- Stats only where blank.
UPDATE coasters SET h = COALESCE(h, 106), s = COALESCE(s, 55.2), l = COALESCE(l, 3264.4), inv = COALESCE(inv, 1), dur = COALESCE(dur, 150), closed = '2025-08', closedPrec = 'month' WHERE id = 3061 AND park = 'Oriental Heritage (Jinan)' AND closed IS NULL;
