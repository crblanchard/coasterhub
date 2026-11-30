-- 269: Flying Lili (Wiener Prater) opens April 2027 (Carter, 2026-11-30:
-- "flying lili to open april 2027"). It had no dates; a 2027 opening shows it
-- as Under construction. Filling a date on an existing row: no activity row.
-- Safe to run twice.
UPDATE coasters SET yr = 2027, opened = '2027-04', openedPrec = 'month' WHERE name = 'Flying Lili' AND park = 'Wiener Prater';
