-- Second sweep (Carter, 2026-12-08: "find more stuff to update").
--
-- * 4940 "Ride Name Here" at Pavilion Park: an empty template row in a source
--   table (maker "Ride Manufacturer Name Here", opened "Opening Date Here").
--   Not a ride; removed (no riders) and its source row marked so a re-import
--   does not bring it back.
-- * 5902 "unknwon" (Episodia Gliwice, 2027 Zierer) -> "Unknown".
-- * 5744 "Puppy Express (Wacky Worm)" -> "Puppy Express" (the model is already
--   Wacky Worm; the name does not need to say it).
-- * Five closing dates earlier than the opening date. Each source gave only a
--   rough closing time ("1970s", "1960 or later", "1984 or later"), read as a
--   year that lands before the ride opened. The real date is unknown, so they
--   become closed '?' / 'unknown', as Carter's rule has it for a closed ride
--   with no usable date:
--     4225 Wild Mouse (Chippewa Lake Park), opened 1971, closed "1970s"
--     4344 Dragon (Jolly Roger Amusement Park), opened 1985, closed "1984 or later"
--     5481 Dragon (Niagara Amusement Park), opened 1986, closed "1980s"
--     5666 Wild Mouse (Hocus Pocus Park), opened 1966, closed "1960 or later"
--     6036 Wild Mouse (Lakeside Park (Dayton)), opened 1963, closed "1960s"
-- Guarded; a second run does nothing.

UPDATE open_reviews SET decision = 'reject', note = COALESCE(note, '') || ' — a blank template row, not a ride; removed 2026-12-08', at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE kind = 'add' AND ref = 'Myrtle Waves Water Park#Ride Name Here' AND decision = 'approve';
DELETE FROM coaster_sources WHERE coaster_id = 4940 AND EXISTS (SELECT 1 FROM coasters WHERE id = 4940 AND name = 'Ride Name Here');
DELETE FROM activity WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 4940 AND EXISTS (SELECT 1 FROM coasters WHERE id = 4940 AND name = 'Ride Name Here');
DELETE FROM coasters WHERE id = 4940 AND name = 'Ride Name Here' AND id NOT IN (SELECT coaster_id FROM rides);

WITH m(id, nm) AS (VALUES (5902, 'Unknown'), (5744, 'Puppy Express')) INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', m.nm, NULL, json_object('id', c.id, 'from', c.name, 'park', c.park) FROM m JOIN coasters c ON c.id = m.id WHERE c.name IN ('unknwon', 'Puppy Express (Wacky Worm)');
UPDATE coasters SET name = 'Unknown' WHERE id = 5902 AND name = 'unknwon';
UPDATE coasters SET name = 'Puppy Express' WHERE id = 5744 AND name = 'Puppy Express (Wacky Worm)';

UPDATE coasters SET closed = '?', closedPrec = 'unknown' WHERE id IN (4225, 4344, 5481, 5666, 6036) AND closed GLOB '[12][0-9][0-9][0-9]*' AND opened GLOB '[12][0-9][0-9][0-9]*' AND substr(closed, 1, 4) < substr(opened, 1, 4);
