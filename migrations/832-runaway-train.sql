-- 2027-01-02, Carter: "Okay" to merging North Georgia State Fair's Runaway Train (7705) into Drew Exposition's (8048).
-- One ride: Drew lists it (drewexpo.com/rides/byid/30), Drew supplies that fair, and bannister.org's 2025 visit identified it
-- as a Güven. It travels with Drew, so Drew's row stays. Moves Jeremie's one undated ride; Bradley's is already on 8048.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 832 runaway train', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), COALESCE((SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s), '[]') FROM (SELECT user_slug s FROM rides WHERE coaster_id IN (7705,8048) UNION SELECT user_slug FROM rankings WHERE coaster_id IN (7705,8048)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 832 runaway train');
UPDATE rides SET coaster_id = 8048 WHERE coaster_id = 7705;
UPDATE OR IGNORE rankings SET coaster_id = 8048 WHERE coaster_id = 7705;
UPDATE OR IGNORE import_misses SET coaster_id = 8048 WHERE coaster_id = 7705;
UPDATE OR IGNORE double_credits SET coaster_id = 8048 WHERE coaster_id = 7705;
UPDATE OR IGNORE swapped_rides SET coaster_id = 8048 WHERE coaster_id = 7705;
UPDATE OR IGNORE rider_category_members SET coaster = 8048 WHERE coaster = 7705;
UPDATE OR IGNORE open_links SET coaster_id = 8048 WHERE coaster_id = 7705;
UPDATE OR IGNORE open_matches SET coaster_id = 8048 WHERE coaster_id = 7705;
UPDATE OR IGNORE coaster_photo_pick SET coaster_id = 8048 WHERE coaster_id = 7705;
UPDATE coasters SET manu = COALESCE(manu, 'Güven Amusement Rides Factory'), model = COALESCE(model, 'Kiddie'), inv = COALESCE(inv, 0) WHERE id = 8048 AND park = 'Drew Exposition';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', 8048, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 8048 WHERE c.id = 7705;
DELETE FROM coasters WHERE id = 7705 AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
