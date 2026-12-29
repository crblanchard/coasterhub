-- 772: everyone's Ravine Flyer (1922-1938) credits go to Ravine Flyer III, now named Ravine Flyer 3 (Carter, 2026-12-29: "Move everyone's
-- ravine flyer credits to ravine flyer 3. Call it 3 instead of III to hopefully avoid more mismatches"). All three lists say "Ravine Flyer 3";
-- nobody had III as well and nobody had either ranked. Every ride moves, reride counts included. III stays findable.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 772 ravine flyer', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT user_slug s FROM rides WHERE coaster_id = 7568 UNION SELECT user_slug FROM rankings WHERE coaster_id = 7568) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 772 ravine flyer');
UPDATE rides SET coaster_id = 419 WHERE coaster_id = 7568 AND user_slug IN (SELECT user_slug FROM rider_archive WHERE why = 'before 772 ravine flyer');
UPDATE OR IGNORE rankings SET coaster_id = 419 WHERE coaster_id = 7568 AND user_slug IN (SELECT user_slug FROM rider_archive WHERE why = 'before 772 ravine flyer');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Ravine Flyer 3', NULL, json_object('id', id, 'from', name, 'park', park) FROM coasters WHERE id = 419 AND name = 'Ravine Flyer III';
UPDATE coasters SET name = 'Ravine Flyer 3' WHERE id = 419 AND name = 'Ravine Flyer III';
DELETE FROM coaster_aliases WHERE coaster_id = 419 AND former_name = 'Ravine Flyer 3';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (419, 'Ravine Flyer III', 'search', '2026-12-29');
