-- 447: Carter's screenshots, 2026-12-14.
-- Yolo Works (Fun Works, Abu Dhabi): I.E. Park Drifter, 13.4 ft, 17.9 mph,
-- 183.8 ft, 0 inversions, opened 2014-12-01.
UPDATE coasters SET manu = 'I.E. Park', model = 'I.E. Park Drifter', h = 13.4, s = 17.9, l = 183.8, inv = 0, yr = 2014, opened = '2014-12-01', openedPrec = 'day' WHERE name = 'Yolo Works' AND park = 'Fun Works' AND manu IS NULL;
-- Tyrolean Tub Twist (Joyland Children's Fun Park): opened 1950, not 1949.
-- Spook Express already matched the source (WGH, 1998).
UPDATE coasters SET yr = 1950, opened = '1950', openedPrec = 'year' WHERE name = 'Tyrolean Tub Twist' AND park = 'Joyland Children''s Fun Park' AND opened = '1949';
