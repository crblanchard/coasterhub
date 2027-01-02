-- 2027-01-02, Carter with RCDB screenshots ("Lelin probably"): the unnamed coaster at Lelin is Children's Roller Coaster
-- (<= 2025, kiddie, maker unknown), and Jungle Flying Squirrel gets its manufacturer and year (2008-2012, so 2012).
-- Looked up the same day: Drew's Wildcat and North Georgia State Fair's are one coaster (Drew owns it and keeps it at the
-- Marietta fairgrounds: parkscope.net 2016, brightsidecobb.com). Flying Squirrels in the Forest is Jungle Squirrels at Chuanlord.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Children''s Roller Coaster', NULL, json_object('id', id, 'from', name, 'park', park, 'via', 'sql') FROM coasters WHERE id = 7816 AND name = 'Unknown';
UPDATE coasters SET name = 'Children''s Roller Coaster' WHERE id = 7816 AND name = 'Unknown';
UPDATE coasters SET inv = COALESCE(inv, 0), model = COALESCE(model, 'Kiddie'), yr = COALESCE(yr, 2025), opened = COALESCE(opened, '2025'), openedPrec = COALESCE(openedPrec, 'year') WHERE id = 7816;
UPDATE coasters SET inv = COALESCE(inv, 0), manu = COALESCE(manu, 'Zhongshan Playground Equipment Engineering'), yr = COALESCE(yr, 2012), opened = COALESCE(opened, '2012'), openedPrec = COALESCE(openedPrec, 'year') WHERE id = 7815;
UPDATE parks SET city = COALESCE(city, 'Changsha') WHERE name = 'Lelin Amusement Park';
-- The two merges named above, run with Carter's approval.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 812 wildcat squirrels', 'bedholm', (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = 'bedholm'), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = 'bedholm') WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 812 wildcat squirrels');
UPDATE rides SET coaster_id = 7706 WHERE coaster_id = 7256;
UPDATE OR IGNORE rankings SET coaster_id = 7706 WHERE coaster_id = 7256;
UPDATE OR IGNORE import_misses SET coaster_id = 7706 WHERE coaster_id = 7256;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', 7706, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 7706 WHERE c.id = 7256;
DELETE FROM coasters WHERE id = 7256 AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE rides SET coaster_id = 2447 WHERE coaster_id = 7782;
UPDATE OR IGNORE rankings SET coaster_id = 2447 WHERE coaster_id = 7782;
UPDATE OR IGNORE import_misses SET coaster_id = 2447 WHERE coaster_id = 7782;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', 2447, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 2447 WHERE c.id = 7782;
DELETE FROM coasters WHERE id = 7782 AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Flying Squirrels in the Forest', NULL, json_object('id', id, 'from', name, 'park', park, 'via', 'sql') FROM coasters WHERE id = 2447 AND name = 'Jungle Squirrels';
UPDATE coasters SET name = 'Flying Squirrels in the Forest' WHERE id = 2447 AND name = 'Jungle Squirrels';
UPDATE coasters SET h = COALESCE(h, 19.7), inv = COALESCE(inv, 0) WHERE id = 2447;
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (2447, 'Jungle Squirrels', 'rcdb', '2027-01-02');
