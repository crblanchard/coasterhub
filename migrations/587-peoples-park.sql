-- 587: People's Park (Huangpu, Shanghai) from Carter's RCDB screenshots, 2026-12-24. Family Roller Coaster: since 9/2015, 649.6 ft,
-- 23 ft, 20.5 mph, Qin Long. Missing: Gliding Dragon, a Chang Long powered coaster, opened 2006-2009 (first year used), gone 2015.
-- The park was typed with a curly apostrophe; every other park uses a straight one.
UPDATE parks SET name = 'People''s Park' WHERE name = 'People’s Park' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'People''s Park');
UPDATE coasters SET park = 'People''s Park' WHERE park = 'People’s Park';
UPDATE activity SET detail = replace(detail, 'People’s Park', 'People''s Park') WHERE kind = 'coaster_added' AND subject = 'Family Roller Coaster' AND detail LIKE '%People’s Park%';
UPDATE coasters SET h = 23, s = 20.5, l = 649.6, inv = 0, yr = 2015, opened = '2015-09', openedPrec = 'month' WHERE name = 'Family Roller Coaster' AND park = 'People''s Park' AND opened IS NULL;
INSERT INTO coasters (id, name, park, type, manu, inv, yr, opened, openedPrec, closed, closedPrec, laps) SELECT MAX((SELECT MAX(id) FROM coasters), (SELECT COALESCE(MAX(json_extract(detail, '$.id')), 0) FROM activity WHERE kind = 'coaster_added')) + 1, 'Gliding Dragon', 'People''s Park', 'Steel', 'Chang Long', 0, 2006, '2006', 'year', '2015', 'year', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Gliding Dragon' AND park = 'People''s Park');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park = 'People''s Park' AND c.name = 'Gliding Dragon' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
