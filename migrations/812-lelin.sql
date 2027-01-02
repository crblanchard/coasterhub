-- 2027-01-02, Carter with RCDB screenshots ("Lelin probably"): the unnamed coaster at Lelin is Children's Roller Coaster
-- (<= 2025, kiddie, maker unknown), and Jungle Flying Squirrel gets its manufacturer and year (2008-2012, so 2012).
-- Looked up the same day: Drew's Wildcat and North Georgia State Fair's are one coaster (Drew owns it and keeps it at the
-- Marietta fairgrounds: parkscope.net 2016, brightsidecobb.com). Flying Squirrels in the Forest is Jungle Squirrels at Chuanlord.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Children''s Roller Coaster', NULL, json_object('id', id, 'from', name, 'park', park, 'via', 'sql') FROM coasters WHERE id = 7816 AND name = 'Unknown';
UPDATE coasters SET name = 'Children''s Roller Coaster' WHERE id = 7816 AND name = 'Unknown';
UPDATE coasters SET inv = COALESCE(inv, 0), model = COALESCE(model, 'Kiddie'), yr = COALESCE(yr, 2025), opened = COALESCE(opened, '2025'), openedPrec = COALESCE(openedPrec, 'year') WHERE id = 7816;
UPDATE coasters SET inv = COALESCE(inv, 0), manu = COALESCE(manu, 'Zhongshan Playground Equipment Engineering'), yr = COALESCE(yr, 2012), opened = COALESCE(opened, '2012'), openedPrec = COALESCE(openedPrec, 'year') WHERE id = 7815;
UPDATE parks SET city = COALESCE(city, 'Changsha') WHERE name = 'Lelin Amusement Park';
