-- 2027-01-02, Carter: "if I haven't been on either don't count it on my list and make it blue at the fair". Undoes 816's
-- ride on Butler's red Dragon Wagon (and the ranking it picked up), archived first; Alameda's row points at the blue one.
-- The ride row was id 144982 and the rank 600, so a second run finds nothing.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 828 dragon wagon red', 'crblanchard', (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = 'crblanchard'), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = 'crblanchard') WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 828 dragon wagon red');
DELETE FROM rides WHERE id = 144982 AND user_slug = 'crblanchard' AND coaster_id = 581;
UPDATE rankings SET pos = pos - 1 WHERE user_slug = 'crblanchard' AND pos > (SELECT pos FROM rankings WHERE user_slug = 'crblanchard' AND coaster_id = 581);
DELETE FROM rankings WHERE user_slug = 'crblanchard' AND coaster_id = 581;
UPDATE fair_lineups SET coaster_id = 580 WHERE fair = 'Alameda County Fair' AND name = 'Dragon Wagon' AND operator = 'Butler Amusements' AND coaster_id = 581;
