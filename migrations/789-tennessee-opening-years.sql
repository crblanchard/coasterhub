-- 789: more Tennessee coasters with no opening year, so no status (Carter, 2026-12-31: "Yeah"). Rocky Top: Thanksgiving Day 2018 (WBIR).
-- Tennessee Flyer: 2015 as Ski Mountain Coaster (Wikipedia). Flying Ox: about September 2019 (Coaster101, Sep 7), year only.
-- Mountain Glider (1824, 1825) left blank: late 2017 or 2018, and it may no longer run; asked Carter.
UPDATE coasters SET opened = '2018-11-22', openedPrec = 'day', yr = 2018 WHERE id = 1101 AND name = 'Rocky Top Mountain Coaster' AND opened IS NULL AND yr IS NULL;
UPDATE coasters SET opened = '2015', openedPrec = 'year', yr = 2015 WHERE id = 1085 AND name = 'Tennessee Flyer Mountain Coaster' AND opened IS NULL AND yr IS NULL;
UPDATE coasters SET opened = '2019', openedPrec = 'year', yr = 2019 WHERE id = 8020 AND name = 'Flying Ox' AND opened IS NULL AND yr IS NULL;
