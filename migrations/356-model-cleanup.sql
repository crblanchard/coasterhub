-- Model clean-up (Carter, 2026-12-08: "Want to clean up models today too").
-- Only the clear-cut ones; the judgement calls are listed for Carter, not made.
-- Every statement is matched on name + park and only touches a blank or
-- off-pattern value, so a second run changes nothing. No activity rows: filling
-- in a maker or model on an existing ride gets none (Carter, 2026-11-05).

-- 1. Rides whose model names the maker but whose maker is blank.
UPDATE coasters SET manu = 'Aquatic Development Group' WHERE model = 'ADG Alpine' AND manu IS NULL;
UPDATE coasters SET manu = 'Gravity Group' WHERE name = 'Midnight Showdown' AND park = 'Kentucky Kingdom' AND manu IS NULL;
-- Coastersaurus (Legoland Florida) was 'M&V Wood', a one-off spelling of Martin & Vleminckx Wood.
UPDATE coasters SET manu = 'Martin & Vleminckx', model = 'Martin & Vleminckx Wood' WHERE name = 'Coastersaurus' AND park = 'Legoland Florida' AND model = 'M&V Wood';

-- 2. Off-pattern strings: every maker's model carries the maker's name.
UPDATE coasters SET model = 'S&S Wood' WHERE name = 'Falken' AND park = 'Fårup Sommerland' AND manu = 'S&S Sansei' AND model = 'Wood';
UPDATE coasters SET model = 'Intamin Bobsled' WHERE manu = 'Intamin' AND model = 'Bobsled';
UPDATE coasters SET model = 'Edsun Alpine' WHERE manu = 'Edsun' AND model = 'Alpine';
-- One maker spelled two ways.
UPDATE coasters SET manu = 'Güven Amusement Rides Factory' WHERE manu = 'Guven Amusment Factory';

-- 3. Blank models whose open source names a product the site already has a model for.
WITH v(name, park, model) AS (VALUES
  ('Titan MAX','Space World','Arrow Hyper'),
  ('The Bat','Kings Island','Arrow Suspended'),
  ('Wacky Soap Box Racers','Knott''s Berry Farm','Arrow Steeplechase'),
  ('Ziggy''s Blast Quest','Milky Way Adventure Park','Caripro Batflyer'),
  ('Hot Wheels Twin Mill Racer','Mattel City','Chance Rides Hyper GT-X'),
  ('Python','Kissel Entertainment','Pinfari Zyklon'),
  ('Panorama Rush','Huis Ten Bosch','Gerstlauer Airtime'),
  ('Unknown','Belantis','Gerstlauer Airtime'),
  ('Movie Park Studio Tour','Movie Park Germany','Intamin Multi Dimension Coaster'),
  ('Mission Bermudes','Futuroscope','MACK Rocking Boat'),
  ('Delia''s Adventure','BON Luxury Theme Park','MACK Inverted Powered Coaster'),
  ('Munich Autobahn','Kobe Portopialand','MACK Bobsled'),
  ('Double Loop','Fuji-Q Highland','Meisho Double Loop'),
  ('Mad Mouse','Clarence Pier','SBF Visa Cyclon Coaster'),
  ('Hurricane (Windstorm)','Race City PCB','SDC Hurricane'),
  ('Comet','Walygator Grand Est','Vekoma Hurricane'),
  ('Big Thunder Mountain','Disneyland Park (Paris)','Vekoma Mine Train'),
  ('Na Fianna Force','Emerald Park','Vekoma Suspended Thrill Coaster'),
  ('Olandese Volante','MagicLand (Valmontone)','Vekoma Mine Train'),
  ('Dragon in the Jungle','Huachang Dragon Valley','Vekoma Shockwave'),
  ('Lost World','Tier- und Freizeitpark Thüle','Wiegand CoasterKart'),
  ('Rodelbana','Isaberg Mountain Resort','Wiegand Alpine'),
  ('Mountain Coaster','Lindvallen','Wiegand Alpine'),
  ('Màgic Gliss','Mon(t) Magic Family Park','Wiegand Alpine'),
  ('Gold Rush Express','Imagicaa','Zamperla Family Thrill')
)
UPDATE coasters SET model = (SELECT v.model FROM v WHERE v.name = coasters.name AND v.park = coasters.park)
WHERE model IS NULL AND EXISTS (SELECT 1 FROM v WHERE v.name = coasters.name AND v.park = coasters.park);

-- Then re-run 216-categories-catch-up.sql (both statements) so the newly
-- modelled rides join their model's category.
