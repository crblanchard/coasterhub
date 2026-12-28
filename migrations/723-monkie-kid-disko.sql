-- Carter, 2026-12-28: "Add monkie kid at Lego Shanghai as a disko". It was already there (7814, a rider's
-- add) as an ordinary coaster with no details. Opened with the park. Its one ride is untouched.
-- (Coasterpedia files it as a Rockin' Tug; Carter says Disk'O. Bonus either way.)
UPDATE coasters SET optional = 1, manu = 'Zamperla', model = 'Zamperla Disk''O', yr = 2025, opened = '2025-07-05', openedPrec = 'day'
 WHERE park = 'Legoland Shanghai' AND name LIKE 'Monkie Kid%Cloud Surfer' AND optional IS NOT 1;
