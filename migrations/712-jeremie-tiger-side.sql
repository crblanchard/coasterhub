-- Carter, 2026-12-28 ("Yes that's good"): Jeremie's own list has Battle of Jungle King once on each
-- side, and both undated rides sat on Dragon (4859). The second one is Tiger (8185).
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 712 tiger side', 'jerrykoala', (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = 'jerrykoala'), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = 'jerrykoala') WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 712 tiger side');
UPDATE rides SET coaster_id = 8185 WHERE id = 93354 AND user_slug = 'jerrykoala' AND coaster_id = 4859 AND d IS NULL;
