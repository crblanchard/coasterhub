-- 574: three credits on rides that haven't opened yet, taken off (Carter, 2026-12-24: "Remove those three"). Archived first.
-- jadex2: Unknown (2028) and Thrill Glider (2027) at Six Flags Magic Mountain, both undated. nemesis-reborn: Fast & Furious:
-- Hollywood Drift, Florida (2027), dated 2026-12-18, and its place in their ranking (#51 of 54): a ranked ride with no credit
-- becomes a credit again at their next save.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 574 unopened credits', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT 'jadex2' s UNION ALL SELECT 'nemesis-reborn') u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 574 unopened credits');
DELETE FROM rides WHERE (id = 65120 AND user_slug = 'jadex2' AND coaster_id = 1859) OR (id = 65118 AND user_slug = 'jadex2' AND coaster_id = 3154) OR (id = 27742 AND user_slug = 'nemesis-reborn' AND coaster_id = 1274);
UPDATE rankings SET pos = pos - 1 WHERE user_slug = 'nemesis-reborn' AND pos > (SELECT pos FROM rankings WHERE user_slug = 'nemesis-reborn' AND coaster_id = 1274);
DELETE FROM rankings WHERE user_slug = 'nemesis-reborn' AND coaster_id = 1274;
