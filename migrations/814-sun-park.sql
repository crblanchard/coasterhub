-- 2027-01-02, Carter's RCDB screenshots of Sun Park (Beijing). Both have stood still since summer 2026, so they close when
-- they last ran (Motorbike: SBNO since 2026-08-01, so July; Happy Journey Cars: operated 2017 to 2026-06).
-- Still missing, waiting on years: Jungle Block, and a second Crazy Skateboard, Fruit Worm Coaster and Space Scooter.
UPDATE coasters SET manu = COALESCE(manu, 'Beijing Jiuhua'), h = COALESCE(h, 60.7), s = COALESCE(s, 44.7), l = COALESCE(l, 1968.5), inv = COALESCE(inv, 0), closed = COALESCE(closed, '2026-07'), closedPrec = COALESCE(closedPrec, 'month') WHERE id = 7718 AND park = 'Sun Park';
UPDATE coasters SET model = COALESCE(model, 'Kiddie'), inv = COALESCE(inv, 0), yr = COALESCE(yr, 2017), opened = COALESCE(opened, '2017'), openedPrec = COALESCE(openedPrec, 'year'), closed = COALESCE(closed, '2026-06'), closedPrec = COALESCE(closedPrec, 'month') WHERE id = 7719 AND park = 'Sun Park';
