-- Two of Carter's fixes, 2026-12-08.
--
-- 1. "eurofighter at Zoosafari should be Eurofigther like it was previously.
--    park should be Zoosafari Fasanolandia remove former names for both."
--    349 renamed the ride to the spelling of the duplicate it absorbed; the
--    park's own sign really does say "Eurofigther". The park is already
--    Zoosafari Fasanolandia; its "Zoosafari Fasalondia" former name goes.
UPDATE coasters SET name = 'Eurofigther' WHERE name = 'Eurofighter' AND park = 'Zoosafari Fasanolandia';
DELETE FROM coaster_aliases WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Zoosafari Fasanolandia' AND name = 'Eurofigther');
DELETE FROM park_aliases WHERE park = 'Zoosafari Fasanolandia';
--
-- 2. Big Thunder Mountain Railroad at Magic Kingdom closed 2025-01-06 and
--    reopened 2026-05-03 with its whole track replaced, so it gets an (Old)
--    row like Disneyland's after its 2013 re-track. Carter: "move everyone to
--    old it's close enough": every logged ride (52 of 57 undated) and every
--    ranking move to the Old row; nobody has a log since the reopening.
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, laps, yr, opened, openedPrec, closed, closedPrec)
SELECT (SELECT MAX(id) FROM coasters) + 1, 'Big Thunder Mountain Railroad (Old)', park, type, manu, model, h, s, l, inv, dur, laps, 1980, '1980-11-15', 'day', '2025-01-06', 'day'
FROM coasters WHERE id = 13 AND NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Big Thunder Mountain Railroad (Old)' AND park = 'Magic Kingdom');
UPDATE rides SET coaster_id = (SELECT id FROM coasters WHERE name = 'Big Thunder Mountain Railroad (Old)' AND park = 'Magic Kingdom') WHERE coaster_id = 13;
UPDATE rankings SET coaster_id = (SELECT id FROM coasters WHERE name = 'Big Thunder Mountain Railroad (Old)' AND park = 'Magic Kingdom') WHERE coaster_id = 13;
UPDATE coasters SET yr = 2026, opened = '2026-05-03', openedPrec = 'day' WHERE id = 13 AND name = 'Big Thunder Mountain Railroad' AND park = 'Magic Kingdom';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.name = 'Big Thunder Mountain Railroad (Old)' AND c.park = 'Magic Kingdom' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
