-- 462: the travelling-fair rides held back from 461, now placed with the showman Rick
-- Bannister's fair pages actually name (Carter, 2026-12-14: "yes please"), and Spartan Race's
-- dates from Carter's screenshot.
--   Jurassic Rollercoaster -> Joylands (SBF Rides 2018)
--   Mine Train             -> John Woodward (maker unknown, 2019)
--   Drifting Coaster       -> FTE Ahrend (Reverchon 2016, defunct)
--   La Pomme               -> Guevar (Pinfari 2006); Rick lists 1001 Pattes there too, which we have
--   La Pomme               -> Vancraeyenest Family (Rick: "Vancraeyenest, Tony", 2024)
-- Not added: Edmund Kaiser's Wilder Clown (Pinfari 2023) is already on the site as Hermann
-- Kaiser's Der Wilde Clown (Pinfari 2023). August Schneider's Berg & Tal (Pinfari 2009) needs a
-- park we don't have; asked Carter.
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Jurassic Rollercoaster','Joylands','Steel','SBF Visa',NULL,NULL,NULL,NULL,NULL,NULL,2018,'2018','year',NULL,NULL,1),
 ('Mine Train','John Woodward','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2019,'2019','year',NULL,NULL,1),
 ('Drifting Coaster','FTE Ahrend','Steel','Reverchon',NULL,NULL,NULL,NULL,NULL,NULL,2016,'2016','year','?','unknown',1),
 ('La Pomme','Guevar','Steel','Pinfari','Wacky Worm',NULL,NULL,NULL,NULL,NULL,2006,'2006','year',NULL,NULL,1),
 ('La Pomme','Vancraeyenest Family','Steel',NULL,'Wacky Worm',NULL,NULL,NULL,NULL,NULL,2024,'2024','year',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE (c.park, c.name) IN (VALUES ('Joylands','Jurassic Rollercoaster'),('John Woodward','Mine Train'),('FTE Ahrend','Drifting Coaster'),('Guevar','La Pomme'),('Vancraeyenest Family','La Pomme')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
-- Then re-run 216 (both statements) for the two La Pommes.
-- Spartan Race: Carter's screenshot, "Operated from 6/1/2020 to 2023 - 2024"; Carter: "lets say 2023".
UPDATE coasters SET opened = '2020-06-01', openedPrec = 'day', yr = 2020, closed = '2023', closedPrec = 'year' WHERE name = 'Spartan Race' AND park = 'VinWonders (Phú Quốc)';
