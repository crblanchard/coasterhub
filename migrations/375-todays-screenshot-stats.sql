-- Stats, makers and models from the screenshots Carter sent on 2026-12-08,
-- filled in at his ask ("please include stats from these screenshots and all
-- past ones today"). Python Panique's Captain Coaster numbers give way to the
-- screenshot's decimals. Models reuse strings the site already has
-- (Hoei 'Powered Coaster', 'SBF Visa Spinner', 'Zamperla Air Force'); a NULL
-- below leaves a column as it is. Filling stats gets no activity row.
WITH v(n, p, manu, model, h, s, l, inv, dur) AS (VALUES
  ('Fun in the Sun','The Funplex Myrtle Beach',NULL,NULL,NULL,17.9,469.2,0,NULL),
  ('Python Panique','Granby Zoo',NULL,NULL,36.1,30.0,820.3,0,NULL),
  ('Électro','Méga Parc',NULL,NULL,NULL,31.1,NULL,0,NULL),
  ('Gummy Coaster','Lagunasia','Senyo Kogyo',NULL,39.4,21.1,951.4,0,NULL),
  ('Pirates'' Blast','Lagunasia',NULL,NULL,39.3,26.7,1568.3,0,NULL),
  ('Jet Coaster','Nagoya Higashiyama Zoo','Meisho',NULL,NULL,NULL,NULL,0,105),
  ('Bear Coaster','Nagoya Higashiyama Zoo','Hoei Sangyo','Powered Coaster',15.9,15.5,479.0,0,80),
  ('Spinning Coaster','Japan Monkey Park','SBF Visa','SBF Visa Spinner',NULL,NULL,NULL,0,NULL),
  ('Kids Coaster','New Reoma World',NULL,NULL,NULL,NULL,NULL,0,60),
  ('Lady Bird Coaster','New Reoma World','Sansei Technologies',NULL,28.8,21.8,912.1,0,150),
  ('Spaceship 2056','New Reoma World','Sansei Technologies',NULL,NULL,24.9,2165.3,0,70),
  ('Vivace','New Reoma World','Sansei Technologies',NULL,NULL,46.6,2952.8,0,95),
  ('Aero 5','Benyland','Zamperla','Zamperla Air Force',NULL,9.2,357.6,0,NULL),
  ('Mini Cyclone','Benyland','Midgety Engineering',NULL,NULL,NULL,NULL,0,NULL),
  ('Jet Coaster','Benyland',NULL,NULL,NULL,NULL,NULL,0,85)
)
UPDATE coasters SET
  manu = COALESCE((SELECT manu FROM v WHERE v.n = coasters.name AND v.p = coasters.park), manu),
  model = COALESCE((SELECT model FROM v WHERE v.n = coasters.name AND v.p = coasters.park), model),
  h = COALESCE((SELECT h FROM v WHERE v.n = coasters.name AND v.p = coasters.park), h),
  s = COALESCE((SELECT s FROM v WHERE v.n = coasters.name AND v.p = coasters.park), s),
  l = COALESCE((SELECT l FROM v WHERE v.n = coasters.name AND v.p = coasters.park), l),
  inv = COALESCE((SELECT inv FROM v WHERE v.n = coasters.name AND v.p = coasters.park), inv),
  dur = COALESCE((SELECT dur FROM v WHERE v.n = coasters.name AND v.p = coasters.park), dur)
WHERE EXISTS (SELECT 1 FROM v WHERE v.n = coasters.name AND v.p = coasters.park);
-- Then migrations/216-categories-catch-up.sql (Spinning Coaster joins SBF Visa Spinners).
