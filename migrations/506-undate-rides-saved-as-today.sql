-- Seven riders saved years of old rides as one "today" (Carter, 2026-12-21:
-- "remove the clear mistakes. leave the rest alone"). Parks hundreds of miles
-- apart, mostly closed for the season, all saved within minutes on that date.
-- The rides and credits stay; only the date goes. 586 rides. To undo: every
-- row is in these id ranges, and each range holds nothing else of the rider's.
--   kylewisniewski2008 8929-9262 (295) 2026-11-30, mymanjim2 22206-22432 (227)
--   2026-12-08, coasterboy2002 15716-17572 (26) 2026-12-01, cmor3 7719-7730 (12)
--   2026-10-04, fizz 27843-27853 (11) 2026-12-21, jhw3 12501-12508 (8)
--   2026-11-30, hannah-mason 27831-27837 (7) 2026-12-21.
UPDATE rides SET d = NULL WHERE (user_slug, d) IN (VALUES
  ('kylewisniewski2008','2026-11-30'), ('mymanjim2','2026-12-08'), ('coasterboy2002','2026-12-01'),
  ('cmor3','2026-10-04'), ('fizz','2026-12-21'), ('jhw3','2026-11-30'), ('hannah-mason','2026-12-21'));

-- Their /updates rows said they rode that day; now they read as undated adds.
UPDATE activity SET kind = 'credits', detail = json_set(detail, '$.date', NULL, '$.saves', 1)
WHERE kind = 'rides' AND (actor, json_extract(detail, '$.date')) IN (VALUES
  ('kylewisniewski2008','2026-11-30'), ('mymanjim2','2026-12-08'), ('coasterboy2002','2026-12-01'),
  ('cmor3','2026-10-04'), ('fizz','2026-12-21'), ('jhw3','2026-11-30'), ('hannah-mason','2026-12-21'));

-- The rides_added trigger (409) made D1 report two changes a ride, so every
-- save from 2026-12-11 09:34 until the worker fix counted double. Halve those
-- rows once (`halved` marks them). An import's n is its credits, already right.
UPDATE activity SET n = CASE kind WHEN 'import' THEN n ELSE n / 2 END,
  detail = json_set(detail, '$.rides', json_extract(detail, '$.rides') / 2, '$.halved', 1)
WHERE kind IN ('rides','credits','import') AND at >= '2026-12-11T09:34' AND id <= 8809
  AND json_extract(detail, '$.halved') IS NULL;
