-- 591: Geming Park (Xi'an) from Carter's RCDB screenshots, 2026-12-24.
-- Chicken Coop: Risheng Amusement Rides, model Chicken Coop. RCDB only knows it was there by 2025 ("since <= 2025"), so no opening year.
UPDATE coasters SET manu = 'Risheng Amusement Rides', model = 'Risheng Chicken Coop', inv = 0 WHERE name = 'Chicken Coop' AND park = 'Geming Park' AND manu IS NULL;
UPDATE coasters SET inv = 0, yr = 2010, opened = '2010', openedPrec = 'year' WHERE name = 'Crazy Flying Mouse' AND park = 'Geming Park' AND opened IS NULL;
-- Opened 2011-2013: first year used.
UPDATE coasters SET inv = 0, yr = 2011, opened = '2011', openedPrec = 'year' WHERE name = 'Gliding Dragon' AND park = 'Geming Park' AND opened IS NULL;
