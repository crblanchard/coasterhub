-- Carter's answers to the model clean-up questions (2026-12-08):
-- "1 yes. 2 look them up? 3 fine for now as models. 4 those are all regular
-- sky rockets not sky rocket ii. same model as sky rocket at kennywood please."
-- No activity rows (makers/models on existing rides). Re-runnable.

-- 1. Güven Lunapark is Güven Amusement Rides Factory.
UPDATE coasters SET manu = 'Güven Amusement Rides Factory' WHERE manu = 'Güven Lunapark';

-- 4. Premier Sky Rockets (the first kind) carry Kennywood Sky Rocket's model, Premier Launch.
UPDATE coasters SET model = 'Premier Launch' WHERE manu = 'Premier Rides' AND model IS NULL
  AND ((name = 'Deep Space' AND park = 'Imagicaa') OR (name = 'Racing Coaster' AND park = 'Trans Studio Bandung') OR (name = 'EpiQ Coaster' AND park = 'Doha Quest'));

-- 2. Alpine coasters with no maker, looked up (Wikipedia, the parks' and makers'
-- own pages, Captain Coaster; never RCDB). Ripley's Mountain Coaster is the old
-- Rowdy Bear Mountain Coaster (Wiegand). Grünberg-Flitzer was built by Braso,
-- part of the Sunkid group. Tennessee Flyer is ADG. Long Tom Toboggan was built
-- by the lodge's owners, so it keeps the plain 'Alpine'.
UPDATE coasters SET manu = 'Wiegand', model = 'Wiegand Alpine' WHERE model = 'Alpine' AND manu IS NULL AND (
  (name = 'Copperhead Mountain Coaster' AND park = 'Shepherd''s Adventure Park') OR
  (name = 'Moonshine Mountain Coaster' AND park = 'Moonshine Mountain Coaster') OR
  (name = 'Ripley''s Mountain Coaster' AND park = 'Ripley''s Mountain Coaster') OR
  (name = 'Rocky Top Mountain Coaster' AND park = 'Rocky Top Mountain Coaster') OR
  (name = 'Alpine Coaster' AND park = 'Smoky Mountain Alpine Coaster') OR
  (name = 'Alpine Coaster' AND park = 'SnowWorld Landgraaf') OR
  (name = 'Rittisberg Coaster' AND park = 'Rittisberg'));
UPDATE coasters SET manu = 'Aquatic Development Group', model = 'ADG Alpine' WHERE name = 'Tennessee Flyer Mountain Coaster' AND park = 'Ober Mountain' AND manu IS NULL;
UPDATE coasters SET manu = 'Sunkid', model = 'Sunkid Alpine' WHERE name = 'Grünbergflitzer' AND park = 'Grünbergalm' AND manu IS NULL;
