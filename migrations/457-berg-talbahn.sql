-- 457: Berg- & Talbahn (Spielplatz Längmuur, Bern), Carter's screenshot 2026-12-14.
-- Built in-house, human-powered kiddie shuttle, operating since "<= 2018".
-- The name already matches the source.
UPDATE coasters SET manu = 'In-House', model = 'Kiddie', inv = 0, yr = 2018, opened = '2018', openedPrec = 'year' WHERE park = 'Spielplatz Längmuur' AND name = 'Berg- & Talbahn' AND manu IS NULL;
