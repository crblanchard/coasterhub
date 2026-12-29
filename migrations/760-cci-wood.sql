-- 760: the three Custom Coasters International rides with no model (Silver Comet, Cannonball Run, Hurricane: Category 5) join the other 33
-- as 'CCI Wood' (Carter, 2026-12-29: "make all CCIs model 'Wood' so they have a category"). Stat fill, no activity row.
UPDATE coasters SET model = 'CCI Wood' WHERE manu = 'Custom Coasters International' AND type = 'Wood' AND model IS NULL;
