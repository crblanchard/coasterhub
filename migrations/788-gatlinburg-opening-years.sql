-- 788: Moonshine and Ripley's mountain coasters in Gatlinburg had no opening year, so nothing said they are operating (Carter, 2026-12-31:
-- "Show moonshine and ripley as open"). Moonshine: 2014 as Gatlinburg Mountain Coaster (its own FAQ). Ripley's: 2017 as Rowdy Bear's
-- (Amusement Source and a trip report; Rollglider says 2018, Wiegand installed 2016 / opened 2020). Blanks filled only.
UPDATE coasters SET opened = '2014', openedPrec = 'year', yr = 2014 WHERE name = 'Moonshine Mountain Coaster' AND park = 'Moonshine Mountain Coaster' AND opened IS NULL AND yr IS NULL;
UPDATE coasters SET opened = '2017', openedPrec = 'year', yr = 2017 WHERE name = 'Ripley''s Mountain Coaster' AND park = 'Ripley''s Mountain Coaster' AND opened IS NULL AND yr IS NULL;
