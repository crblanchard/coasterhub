-- 2027-01-02, Carter's RCDB screenshots: Jungle Mouse and Mine Coaster at Sun Park both operated to 2023.
UPDATE coasters SET inv = COALESCE(inv, 0), closed = '2023', closedPrec = 'year' WHERE id = 6741 AND park = 'Sun Park' AND closed = '?';
UPDATE coasters SET h = COALESCE(h, 32.3), l = COALESCE(l, 1200.8), inv = COALESCE(inv, 0), dur = COALESCE(dur, 120), closed = '2023', closedPrec = 'year' WHERE id = 6743 AND park = 'Sun Park' AND closed = '?';
