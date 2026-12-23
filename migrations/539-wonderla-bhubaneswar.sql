-- 539: the rest of Wonderla Bhubaneswar, from Carter's RCDB screenshots
-- (2026-12-23). All three opened with the park, 2024-05-24. Jack-O-Coaster is a
-- Big Apple / Wacky Worm, no maker given. Spinning Coaster is a Maurer SC 3000
-- (stored as Maurer Spinner), moved from Habtoorland (Beirut) where it was
-- Twister; that park is not on the site, so it stays a note in missing-parks.md.
UPDATE coasters SET opened = '2024-05-24', openedPrec = 'day', yr = 2024, inv = COALESCE(inv, 0) WHERE name = 'Wonder Splash' AND park = 'Wonderla Amusement Park Bhubaneswar';
INSERT INTO coasters (id, name, park, type, manu, model, h, l, inv, yr, opened, openedPrec, laps) SELECT MAX((SELECT MAX(id) FROM coasters), (SELECT COALESCE(MAX(json_extract(detail, '$.id')), 0) FROM activity WHERE kind = 'coaster_added')) + ROW_NUMBER() OVER (), v.column1, 'Wonderla Amusement Park Bhubaneswar', 'Steel', v.column2, v.column3, v.column4, v.column5, 0, 2024, '2024-05-24', 'day', 1 FROM (VALUES ('Jack-O-Coaster', NULL, 'Wacky Worm', NULL, NULL), ('Spinning Coaster', 'Maurer Rides', 'Maurer Spinner', 52.5, 1525.6)) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = 'Wonderla Amusement Park Bhubaneswar');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park = 'Wonderla Amusement Park Bhubaneswar' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
-- then 216 (Jack-O-Coaster joins Wacky Worms).
