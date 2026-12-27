-- 696: Carter's July 14, 2019 Butler day was the California State Fair (Carter, 2026-12-27: "Yes cal state fair sac").
-- Their visit is marked in visit_fairs; this puts the Pole Position they rode on the fair's 2019 list.
UPDATE fair_lineups SET years = '2009-2010, 2019, 2025' WHERE fair = 'California State Fair' AND name = 'Pole Position' AND operator = 'Butler Amusements' AND years = '2009-2010, 2025';
