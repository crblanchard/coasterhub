-- 667: dating a ride replaces the undated credit it stood for (Carter, 2026-12-26: "remove the single undated ride every
-- time someone uploads an actual ride to the database for that same credit"). Riders tick a whole list, then fill in the
-- days: 1 undated + 1 dated read as two rides.
-- What counts as the tick: the rider's ONLY undated row on that coaster row (each stop of a moved ride on its own), saved
-- before any dated one, with a dated ride from before the day it was ticked (10 hours' slack: `added` is UTC). A typed count
-- (2+ undated), an estimate saved with or after the dated ride, and a ride taken after the tick all stay.
-- swapped_rides keeps every tick taken out, so removing the dated ride later puts it back (swapTicks / untick in worker.js).
CREATE TABLE IF NOT EXISTS swapped_rides (ride_id INTEGER PRIMARY KEY, user_slug TEXT NOT NULL, coaster_id INTEGER NOT NULL, added TEXT, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS swapped_rides_rider ON swapped_rides (user_slug, coaster_id);
-- The clean-up of what was there, archive first.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 667 undated swap', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT r.user_slug s FROM rides r WHERE r.d IS NULL AND EXISTS (SELECT 1 FROM rides x WHERE x.user_slug = r.user_slug AND x.coaster_id = r.coaster_id AND x.d IS NOT NULL)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 667 undated swap');
INSERT OR IGNORE INTO swapped_rides (ride_id, user_slug, coaster_id, added, at) SELECT MAX(CASE WHEN d IS NULL THEN id END), user_slug, coaster_id, MAX(CASE WHEN d IS NULL THEN added END), strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM rides GROUP BY user_slug, coaster_id HAVING SUM(d IS NULL) = 1 AND MIN(CASE WHEN d IS NOT NULL THEN id END) > MAX(CASE WHEN d IS NULL THEN id END) AND MIN(d) < date(MAX(CASE WHEN d IS NULL THEN added END), '-10 hours');
DELETE FROM rides WHERE d IS NULL AND id IN (SELECT ride_id FROM swapped_rides);
