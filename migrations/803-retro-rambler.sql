-- Carter, 2027-01-01, with an RCDB screenshot of Retro Rambler (Cotaland, Schwarzkopf Wildcat 45m, operating since 2021-12-24): "I don't have this?" then
-- "Merge the last pending one". It is our Texas Wildcat (2253, same model, same opening day), so duffytraveler's addition (8340) goes into it and the row
-- takes the new name, the old one kept as a former name. One undated ride moves.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 803 retro rambler', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT user_slug s FROM rides WHERE coaster_id = 8340 UNION SELECT user_slug FROM rankings WHERE coaster_id = 8340) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 803 retro rambler');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Retro Rambler', NULL, json_object('id', id, 'from', name, 'park', park, 'via', 'sql') FROM coasters WHERE id = 2253 AND name = 'Texas Wildcat';
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 2253, 'Texas Wildcat', 'rcdb', '2027-01-01' WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases WHERE coaster_id = 2253 AND former_name = 'Texas Wildcat');
UPDATE rides SET coaster_id = 2253 WHERE coaster_id = 8340;
UPDATE OR IGNORE rankings SET coaster_id = 2253 WHERE coaster_id = 8340;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', 'Retro Rambler', NULL, json_object('from', id, 'to', 2253, 'fromName', name, 'park', park, 'via', 'sql') FROM coasters WHERE id = 8340;
DELETE FROM coasters WHERE id = 8340 AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE coasters SET name = 'Retro Rambler' WHERE id = 2253 AND name = 'Texas Wildcat';
