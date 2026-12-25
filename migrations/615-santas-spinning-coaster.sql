-- 615: Carter, 2026-12-25: "Let's do buwalda". Hyde Park's Santa's Spinning Coaster (7417) = Buwalda
-- STATUS: run on D1 2026-12-25. dex 365 rides before and after.
-- Family's Spinning Christmas Coaster (1577). His call; Manning's 2017 Santa's Coaster (1582) was the other candidate.
-- Every rider holding it is archived first; the ride moves.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 615 Santas Spinning Coaster', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT user_slug s FROM rides WHERE coaster_id = 7417 UNION SELECT user_slug FROM rankings WHERE coaster_id = 7417) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 615 Santas Spinning Coaster');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM coasters f JOIN coasters t ON t.id = 1577 WHERE f.id = 7417 AND f.park = 'Hyde Park Winter Wonderland';
UPDATE rides SET coaster_id = 1577 WHERE coaster_id = 7417;
UPDATE OR IGNORE rankings SET coaster_id = 1577 WHERE coaster_id = 7417;
DELETE FROM coasters WHERE id = 7417 AND park = 'Hyde Park Winter Wonderland' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (1577, 'Santa''s Spinning Coaster', 'search', date('now'));
