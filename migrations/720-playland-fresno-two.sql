-- Carter, 2026-12-28: "No there's two different ones", with the park's RCDB page. 719 merged them wrongly.
--   Roller Coaster (3433): 1955 to 2002 or before, manufacturer not listed (Molina and 2002 were the other ride's).
--   Dragon Coaster (8239, its own id again): Molina & Son's, 2002 to 3/23/2025, once also called Roller Coaster.
-- chasingairtime's 2023 ride goes back to Dragon Coaster. coasterhour's undated one stays on Roller Coaster, where they put it.
-- The mistaken renamed and merged lines leave /updates.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 720 playland fresno', u.slug, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.slug), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.slug) FROM users u WHERE u.slug IN (SELECT user_slug FROM rides WHERE coaster_id IN (3433, 8239)) AND NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 720 playland fresno');
UPDATE coasters SET name = 'Roller Coaster', manu = NULL, yr = 1955, opened = '1955', openedPrec = 'year', closed = '2002', closedPrec = 'year' WHERE id = 3433 AND name = 'Dragon Coaster' AND park = 'Playland Fresno';
INSERT INTO coasters (id, name, park, type, manu, model, inv, yr, opened, openedPrec, closed, closedPrec, laps) SELECT 8239, 'Dragon Coaster', 'Playland Fresno', 'Steel', 'Molina & Son''s', 'Kiddie', 0, 2002, '2002', 'year', '2025-03-23', 'day', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE id = 8239);
UPDATE rides SET coaster_id = 8239 WHERE id = 124523 AND user_slug = 'chasingairtime' AND coaster_id = 3433;
UPDATE import_misses SET coaster_id = 8239 WHERE user_slug = 'chasingairtime' AND name = 'Dragon Coaster' AND park = 'Playland Fresno' AND coaster_id = 3433;
UPDATE coaster_aliases SET coaster_id = 8239 WHERE coaster_id = 3433 AND former_name = 'Roller Coaster';
DELETE FROM activity WHERE id IN (13757, 13759) AND kind IN ('coaster_renamed', 'coaster_merged') AND (json_extract(detail, '$.id') = 3433 OR json_extract(detail, '$.to') = 3433);
INSERT OR IGNORE INTO rider_add_reviews (coaster_id, decision, by, at) SELECT id, 'approve', 'crblanchard', strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM coasters WHERE id = 8239;
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT name, 'Rotary Storyland and Playland', 'rcdb', '2026-12-28' FROM parks WHERE name = 'Playland Fresno';
