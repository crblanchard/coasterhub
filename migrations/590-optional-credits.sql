-- 590: optional credits. Carter, 2026-12-24: "add dudley's back but make it a special category where when you say you've ridden
-- everything it doesn't select it? because most people don't count it as a credit but if people want to they can".
-- coasters.optional = 1: "Check all" on Add past credits skips it, and it is never what keeps a park from looking complete.
-- Otherwise an ordinary coaster: add it, log it, rank it. ALTER runs once (a second run errors, harmless).
ALTER TABLE coasters ADD COLUMN optional INTEGER;
-- The same coaster coming back, so its own id. Name, maker and opening day: Wikipedia.
INSERT INTO coasters (id, name, park, type, manu, inv, yr, opened, openedPrec, laps, optional) SELECT 7323, 'Dudley Do-Right''s Ripsaw Falls', 'Islands of Adventure', 'Steel', 'MACK Rides', 0, 1999, '1999-05-28', 'day', 1, 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE id = 7323);
-- The 7 rides of its 4 riders, exactly as archived when it was deleted (none had it ranked).
INSERT INTO rides (id, user_slug, coaster_id, d, added) SELECT json_extract(j.value, '$[0]'), a.user_slug, 7323, json_extract(j.value, '$[2]'), json_extract(j.value, '$[3]') FROM rider_archive a, json_each(a.rides) j WHERE a.why LIKE 'delete 7323 %' AND json_extract(j.value, '$[1]') = 7323 AND NOT EXISTS (SELECT 1 FROM rides r WHERE r.id = json_extract(j.value, '$[0]'));
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.id = 7323 AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = 7323 AND json_extract(a.detail, '$.via') = 'sql');
