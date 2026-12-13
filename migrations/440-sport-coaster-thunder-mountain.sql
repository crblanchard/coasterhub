-- 440: Wiegand Sport Coaster model + Thunder Mountain (Antic's Land).
-- Carter's screenshots, 2026-12-13: the source lists a Wiegand "Sport Coaster"
-- model with two rides, Dawson Duel (Bellewaerde, a twin: our Blue/Green rows,
-- previously Wiegand Alpine) and Speed Bob (AltmuhlBOB, model left NULL in 439).
-- Riders don't control the brakes on these, unlike an alpine coaster.
-- Stats fills / model changes on existing rides: no activity rows.
UPDATE coasters SET model = 'Wiegand Sport Coaster'
 WHERE manu = 'Wiegand'
   AND ((park = 'Bellewaerde' AND name IN ('Dawson Duel (Blue)', 'Dawson Duel (Green)'))
     OR (park = 'AltmühlBOB' AND name = 'Speed Bob'))
   AND (model IS NULL OR model <> 'Wiegand Sport Coaster');

-- Thunder Mountain: operating since 2002, 0 inversions. The maker is only
-- "believed to be Westech" (now SBF Visa), so manu stays NULL: no guesses.
UPDATE coasters SET yr = 2002, opened = '2002', openedPrec = 'year', inv = 0
 WHERE name = 'Thunder Mountain' AND park = 'Antic''s Land' AND opened IS NULL;
