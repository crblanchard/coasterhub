-- Olympia Looping was on the site twice (Carter, 2026-12-09: "Olympia looping
-- Barth and Oktoberfest are the same I THINK"). It is one ride: the Barth
-- family's travelling five-loop coaster, which has played the Munich
-- Oktoberfest every year since 1989 (fair_events already lists Barth Family at
-- Oktoberfest). Both rows give the same 4,101 ft track and 5 inversions.
--   1569  Barth Family   3 rides, no date, Schwarzkopf, 106.7 ft
--   2946  Oktoberfest    no riders, opened 1989-09-17, 111.5 ft, 8 sources
-- Kept: 1569, the operator's row, as for every other showman's ride. It takes
-- 2946's opening date and its source links (open_links, coaster_sources), so
-- its photos and facts carry over. Oktoberfest keeps Alpen-Flug (1975), so the
-- park stays.
-- Idempotent: everything is keyed on 2946, which is gone after the last line.
UPDATE coasters SET yr = COALESCE(yr, 1989), opened = COALESCE(opened, '1989-09-17'), openedPrec = COALESCE(openedPrec, 'day') WHERE id = 1569 AND EXISTS (SELECT 1 FROM coasters WHERE id = 2946 AND name = 'Olympia Looping' AND park = 'Oktoberfest');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park) FROM coasters a JOIN coasters b ON b.id = 1569 WHERE a.id = 2946;
UPDATE OR IGNORE open_links SET coaster_id = 1569 WHERE coaster_id = 2946;
UPDATE OR IGNORE coaster_sources SET coaster_id = 1569 WHERE coaster_id = 2946;
UPDATE rides SET coaster_id = 1569 WHERE coaster_id = 2946;
UPDATE OR IGNORE rankings SET coaster_id = 1569 WHERE coaster_id = 2946;
DELETE FROM rankings WHERE coaster_id = 2946;
DELETE FROM open_links WHERE coaster_id = 2946;
DELETE FROM coaster_sources WHERE coaster_id = 2946;
DELETE FROM open_matches WHERE coaster_id = 2946;
DELETE FROM same_ride WHERE coaster = 2946;
DELETE FROM clone_members WHERE coaster = 2946;
DELETE FROM coasters WHERE id = 2946 AND id NOT IN (SELECT coaster_id FROM rides);
-- Ran 2026-12-09, one statement at a time. 2946 had no rides or rankings, so those
-- two updates were no-ops; 6 of its 8 coaster_sources duplicated 1569's.
