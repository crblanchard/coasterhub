-- 612: Carter, 2026-12-25: "Yes" to keeping Racing Unit E.R.S. (7408) as its own coaster, not London's Energy Recovery System (3311).
-- Babylon Park is an Israeli chain; its Tel Aviv Port branch is listed with this ride, SBF Visa, 2021 (Captain Coaster, by web search). 608 had
-- merged jacob's first entry for it. Park named like the other three branches (no former name: plain "Babylon Park" could be any of the four). Pin estimated.
UPDATE parks SET name = 'Babylon Park (Tel Aviv)', city = 'Tel Aviv', lat = 32.0975, lon = 34.774, travel = 0 WHERE name = 'Babylon Park' AND region = 'Israel';
UPDATE coasters SET park = 'Babylon Park (Tel Aviv)', manu = 'SBF Visa', inv = 0, yr = 2021, opened = '2021', openedPrec = 'year' WHERE id = 7408 AND name = 'Racing Unit E.R.S.' AND park = 'Babylon Park';
