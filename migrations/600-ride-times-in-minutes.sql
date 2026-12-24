-- 600: ride times that were minutes stored as seconds ("Ride time 1s" on Battlestar Galactica, in Carter's 2026-12-24 screenshot).
-- Real times from Coasterpedia (Dragon Challenge: Wikipedia). No source gives one for the rest, so those go blank rather than 1, 5 or 10 seconds.
UPDATE coasters SET dur = CASE WHEN id IN (2020, 2021) THEN 90 WHEN id IN (199, 207) THEN 135 WHEN id IN (729, 730) THEN 145 WHEN id IN (953, 1192) THEN 100 WHEN id = 4259 THEN 120 ELSE NULL END WHERE id IN (199, 207, 476, 645, 729, 730, 886, 953, 1192, 2020, 2021, 4259, 4495, 4497) AND dur <= 10;
-- Human is the side with no inversions (0, and 982 m to Cylon's 971): Coasterpedia. It carried Cylon's 5.
UPDATE coasters SET inv = 0, l = 3221.8 WHERE id = 2021 AND name = 'Battlestar Galactica (Human)';
