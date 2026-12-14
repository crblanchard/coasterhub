-- 480: Brandauer models and makers, Carter 2026-12-14.
-- 1. Rail Runner (Anakeesta), Sommer-Rodelbahn (Erbeskopf) and Xtreme Luge (Espace
--    San Bernardo) are the single-rail kind: new model 'Brandauer Mountain Coaster'.
--    Keltenblitz and the rest stay 'Brandauer Alpine' (twin-rail, like Wiegand Alpine).
-- 2. "brandauer was bought by sunkid in 2019 so everything pre-2019 of that style is
--    brandauer and everything post-2019 is sunkid." Grünbergflitzer (Grünbergalm) was
--    Sunkid; RCDB opens it 6/19/2014, so Brandauer, with the date filled. The two
--    2022 Sunkid Alpines stay Sunkid. Sunkid's Butterflies and kiddie rides are not
--    that style and are untouched.
-- 3. Alexanderturmbahn (Erlebnis-Arena Ruhla) is RCDB's Erlebnis-Rodelbahn Ruhla:
--    Brandauer, 'Brandauer Alpine'.
-- Maker/model fills on existing coasters get no activity rows.
UPDATE coasters SET model = 'Brandauer Mountain Coaster' WHERE manu = 'Brandauer' AND ((park = 'Anakeesta' AND name = 'Rail Runner') OR (park = 'Sommerrodelbahn Erbeskopf' AND name = 'Sommer-Rodelbahn') OR (park = 'Espace San Bernardo' AND name = 'Xtreme Luge'));
UPDATE coasters SET manu = 'Brandauer', model = 'Brandauer Alpine', yr = COALESCE(yr, 2014), opened = COALESCE(opened, '2014-06-19'), openedPrec = COALESCE(openedPrec, 'day') WHERE park = 'Grünbergalm' AND name = 'Grünbergflitzer' AND manu = 'Sunkid';
UPDATE coasters SET manu = 'Brandauer', model = 'Brandauer Alpine' WHERE park = 'Erlebnis-Arena Ruhla' AND name = 'Alexanderturmbahn' AND manu IS NULL;
