-- Seven parks made on the fly by thetalbothound's adds (2026-12-09): naming a new park
-- on /add creates the row with no region, no pin and no travel flag, so they were off
-- the map and out of every country list. Region and a town-level pin for each
-- (estimated; listed in missing-parks.md). Names are untouched, so an import still
-- matching on name + park is unaffected (Carter: "make sure it won't mess up his process").
UPDATE parks SET
  region = CASE name WHEN 'Heimwehfluh' THEN 'Switzerland' WHEN 'Kaisereggbahnen Schwarzsee' THEN 'Switzerland'
                     WHEN 'Jakobsbad' THEN 'Switzerland' ELSE 'France' END,
  lat = CASE name
    WHEN 'Montgenèvre' THEN 44.9313 WHEN 'La Colmiane' THEN 44.0870 WHEN 'Val d’Allos' THEN 44.2900
    WHEN 'Risoul' THEN 44.6250 WHEN 'Heimwehfluh' THEN 46.6830 WHEN 'Kaisereggbahnen Schwarzsee' THEN 46.6680
    WHEN 'Jakobsbad' THEN 47.3200 END,
  lon = CASE name
    WHEN 'Montgenèvre' THEN 6.7255 WHEN 'La Colmiane' THEN 7.2370 WHEN 'Val d’Allos' THEN 6.5750
    WHEN 'Risoul' THEN 6.6400 WHEN 'Heimwehfluh' THEN 7.8560 WHEN 'Kaisereggbahnen Schwarzsee' THEN 7.2840
    WHEN 'Jakobsbad' THEN 9.3240 END,
  travel = 0
WHERE name IN ('Montgenèvre','La Colmiane','Val d’Allos','Risoul','Heimwehfluh','Kaisereggbahnen Schwarzsee','Jakobsbad')
  AND lat IS NULL;
-- And the new rides themselves get the site's maker-less alpine model (Carter's
-- standing ask: keep models consistent as rides come in). Stats only, no activity row.
UPDATE coasters SET model = 'Alpine', type = COALESCE(type, 'Steel')
WHERE id IN (6563,6564,6565,6567,6568,6569,6570,6571) AND model IS NULL;
