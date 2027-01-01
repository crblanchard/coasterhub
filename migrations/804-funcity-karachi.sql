-- Carter, 2027-01-01: "Check out the one I just approved": mohsinr's Mine Coaster at "Funcity - Karachi" (8341). The park's own site lists a Mine Coaster at
-- FunCity, Hill Park, Karachi. Wikipedia's Zamperla table has one coaster at Funcity Karachi: unnamed, Powered Coaster / Twin Helix, opened 2000, operating;
-- taken as the same ride. Region was "Karachi, Pakistan". Pin is Hill Park, ESTIMATED.
UPDATE parks SET region = 'Pakistan', city = 'Karachi', travel = 0, lat = COALESCE(lat, 24.8697), lon = COALESCE(lon, 67.0720) WHERE name = 'Funcity - Karachi' AND region = 'Karachi, Pakistan';
UPDATE coasters SET manu = COALESCE(manu, 'Zamperla'), model = COALESCE(model, 'Zamperla Powered'), yr = COALESCE(yr, 2000), openedPrec = CASE WHEN opened IS NULL THEN 'year' ELSE openedPrec END, opened = COALESCE(opened, '2000') WHERE id = 8341 AND name = 'Mine Coaster' AND park = 'Funcity - Karachi' AND (manu IS NULL OR yr IS NULL);
