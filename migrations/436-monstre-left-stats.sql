-- Monstre (Left) at La Ronde had no stats. Carter's screenshot, 2026-12-13:
-- the two tracks are 3,996.1 ft and 4,025.6 ft, both 130.9 ft tall, 59.7 mph,
-- 0 inversions. Right already holds the 3,996.1 ft track, so Left takes the
-- other. Stats only on an existing ride: no activity row. Fills blanks only.

UPDATE coasters SET h = 130.9, s = 59.7, l = 4025.6, inv = 0
WHERE name = 'Monstre (Left)' AND park = 'La Ronde' AND h IS NULL AND l IS NULL;
