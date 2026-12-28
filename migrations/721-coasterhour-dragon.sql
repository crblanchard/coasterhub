-- Carter, 2026-12-28: "Move it pls": coasterhour's one undated Playland Fresno ride, from Roller Coaster (3433, 1955-2002) to
-- Dragon Coaster (8239, 2002-2025), with its place in their ranking if it has one. 3433 was the only one listed when they logged it.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 721 coasterhour dragon', u.slug, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.slug), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.slug) FROM users u WHERE u.slug = 'coasterhour' AND NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 721 coasterhour dragon');
UPDATE rides SET coaster_id = 8239 WHERE id = 26236 AND user_slug = 'coasterhour' AND coaster_id = 3433;
UPDATE OR IGNORE rankings SET coaster_id = 8239 WHERE user_slug = 'coasterhour' AND coaster_id = 3433;
