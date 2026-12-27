-- 678: jstern down to one ride per coaster (Carter, 2026-12-27: "remove josh stern's rerides so he has one per
-- ride please. dont remove any credits"). 257 rides on 229 coasters, all undated; the first of each stays, 28 go.
-- Archived first (rider_archive, 'before 678 jstern one ride each'), rankings untouched. Restore from there if asked.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 678 jstern one ride each', 'jstern', (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = 'jstern'), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = 'jstern') WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 678 jstern one ride each');
DELETE FROM rides WHERE user_slug = 'jstern' AND d IS NULL AND id NOT IN (SELECT MIN(id) FROM rides WHERE user_slug = 'jstern' GROUP BY coaster_id);
