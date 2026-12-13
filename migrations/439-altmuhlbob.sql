-- AltmühlBOB, Riedenburg (Bavaria): its two rides were names only. Carter,
-- 2026-12-13, from a trip report: the AltmühlBOB alpine coaster by Wiegand
-- since 1999, and the Speedbob, a Wiegand "Sport Coaster", since 2017.
-- The alpine one takes "Wiegand Alpine" like the site's 107 others; the site
-- has no Sport Coaster model and none is invented, so Speed Bob gets the
-- maker only. The park's pin is already in Riedenburg. Blanks only.

UPDATE coasters SET manu = 'Wiegand', model = 'Wiegand Alpine', yr = 1999, opened = '1999', openedPrec = 'year'
WHERE name = 'AltmühlBOB' AND park = 'AltmühlBOB' AND manu IS NULL AND opened IS NULL;

UPDATE coasters SET manu = 'Wiegand', yr = 2017, opened = '2017', openedPrec = 'year'
WHERE name = 'Speed Bob' AND park = 'AltmühlBOB' AND manu IS NULL AND opened IS NULL;

UPDATE parks SET travel = 0 WHERE name = 'AltmühlBOB' AND travel IS NULL;
