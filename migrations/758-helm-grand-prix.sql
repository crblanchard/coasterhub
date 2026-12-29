-- 758: Helm & Sons' own ride page (helmandsons.com/rides, 2026-12-29) calls Grand Prix a Zierer "Flitzer-style" coaster. Stat fill, no activity row.
UPDATE coasters SET manu = 'Zierer', model = 'Zierer Flitzer' WHERE name = 'Grand Prix' AND park = 'Helm & Sons Amusements' AND manu IS NULL AND model IS NULL;
