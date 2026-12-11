-- Aero Test Lab (Kennedy Space Center) is under construction, opening year
-- unknown (Carter, 2026-12-11). openedPrec 'soon' with no date is how the
-- other 36 such rides are stored; markClosing (app.js) shows them as Under
-- construction with the year "Unknown".
UPDATE coasters SET openedPrec = 'soon' WHERE name = 'Aero Test Lab' AND park = 'Kennedy Space Center' AND opened IS NULL AND closed IS NULL;
