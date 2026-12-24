-- Carter, 2026-12-24: "Fix Miner Mike". garretnjdevil's add at Celebration Station,
-- Florida: the Clearwater one (celebrationstation.com spells its coaster Miner Mike).
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 555 Miner Mike', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id = 7228) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 555 Miner Mike');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Miner Mike', NULL, json_object('id', id, 'from', name, 'park', park) FROM coasters WHERE id = 7228 AND name = 'Minor Mike';
UPDATE coasters SET name = 'Miner Mike', manu = 'Wisdom Rides', model = 'Wisdom Miner Mike' WHERE id = 7228 AND name = 'Minor Mike';
UPDATE parks SET region = 'Florida, US', travel = 0, city = 'Clearwater', lat = 27.9950, lon = -82.7300 WHERE name = 'Celebration Station' AND region = 'Florida, USA';
INSERT OR REPLACE INTO rider_add_reviews (coaster_id, decision, by, at) SELECT id, 'approve', 'crblanchard', strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM coasters WHERE id = 7228 AND NOT EXISTS (SELECT 1 FROM rider_add_reviews WHERE coaster_id = 7228);
-- then migrations/216-categories-catch-up.sql, both statements
