-- 783: Super Train Tokaido at Tivoli World (Carter's RCDB screenshot, 2026-12-30). SBNO since 9/2020, so closed 2020-09 (it had "date unknown").
-- RCDB says opened "1980s": 1980, as we have. MACK Powered Coaster / Version 1; it lost its motors in 2013 and ran as a gravity coaster.
-- NOT RUN YET when written: the D1 connection needed a new sign-in.
UPDATE coasters SET model = COALESCE(model, 'MACK Powered Coaster'), l = COALESCE(l, 639.8), h = COALESCE(h, 23), s = COALESCE(s, 24.9), inv = COALESCE(inv, 0), closed = '2020-09', closedPrec = 'month' WHERE name = 'Super Train Tokaido' AND park = 'Tivoli World' AND (closed = '?' OR model IS NULL);
