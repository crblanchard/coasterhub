-- 699: CosplayCoasters' Smokey's credit is the Jung-Max Dragon Flyer, not the old Dragon Wagon (Carter, 2026-12-27:
-- "Their credit should be moved to the jung maxx I think lol"). They ticked Dragon Wagon a minute after reporting the new ride, when it was
-- the only one listed. One undated ride moved, not re-added. Undo: set ride 108675 back to 6277.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 699 cosplay dragon flyer', 'cosplaycoasters', (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = 'cosplaycoasters'), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = 'cosplaycoasters') WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 699 cosplay dragon flyer');
UPDATE rides SET coaster_id = 7771 WHERE id = 108675 AND user_slug = 'cosplaycoasters' AND coaster_id = 6277;
