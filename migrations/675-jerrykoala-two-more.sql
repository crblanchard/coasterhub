-- 675: two more jerrykoala adds (Carter, 2026-12-27: "5 more jeremie entries please look").
-- Of the five, F1 Coaster and Badaling were placed in 674; Achterbahn at "Ferienzentrum Schloss
-- Dankern" is 2987 at Schloss Dankern again and waits for Carter's yes to a merge.
-- Chicken Coop: Risheng's chicken-shaped mall coaster, as the two already here (7324, 7337). Mall pin
--   estimated between Sunac Land and the Pullman 500 m from it.
-- Gusanito: Esquilandia's wacky worm at the Hipódromo del Norte (Mapcarta's pin). It being its own
--   entry makes La Aurora the likely home of "Gusanito de Esquilandia" (674).
UPDATE parks SET region = 'China', city = 'Hefei', lat = 31.7030, lon = 117.3070, travel = 0 WHERE name = 'Hefei Sunac Mall' AND lat IS NULL;
UPDATE parks SET region = 'Guatemala', city = 'Guatemala City', lat = 14.66172, lon = -90.50814, travel = 0 WHERE name = 'Hipodromo Del Norte' AND lat IS NULL;
UPDATE coasters SET manu = 'Risheng Amusement Rides', model = 'Risheng Chicken Coop' WHERE name = 'Chicken Coop' AND park = 'Hefei Sunac Mall' AND model IS NULL;
UPDATE coasters SET model = 'Wacky Worm', inv = 0 WHERE name = 'Gusanito' AND park = 'Hipodromo Del Norte' AND model IS NULL;
-- then 674's last two statements (Wacky Worms category).
