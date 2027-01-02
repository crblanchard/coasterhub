-- 2027-01-02, Carter's RCDB screenshots of Oriental Heritage (Jinan). Space Vehicle: removed, last ran 2025-2026, so 2026
-- (a range takes its last year). RCDB's model line "Space Car" is not a model the site uses, so none is set.
-- Worm Around: powered kiddie oval, no manufacturer given.
UPDATE coasters SET manu = COALESCE(manu, 'Jinma Rides'), inv = COALESCE(inv, 0), yr = COALESCE(yr, 2018), opened = COALESCE(opened, '2018'), openedPrec = COALESCE(openedPrec, 'year'), closed = COALESCE(closed, '2026'), closedPrec = COALESCE(closedPrec, 'year') WHERE id = 7707 AND park = 'Oriental Heritage (Jinan)';
UPDATE coasters SET model = COALESCE(model, 'Kiddie'), inv = COALESCE(inv, 0), yr = COALESCE(yr, 2018), opened = COALESCE(opened, '2018'), openedPrec = COALESCE(openedPrec, 'year') WHERE id = 7708 AND park = 'Oriental Heritage (Jinan)';
