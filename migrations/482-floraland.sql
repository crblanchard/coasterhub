-- 482: Floraland Continent Park (Wenjiang, Chengdu), from Carter's RCDB park page
-- and ride pages (2026-12-14). The park opened 4/26/2013.
-- Existing rows, RCDB's names and details:
--   Boomerang -> Whirly Roller Coaster (Vekoma Boomerang, ex Qingdao International
--     Beer City). Ran 10/1/2015 to 9/2026, SBNO since: closed 2026-09 (SBNO is
--     not recorded). Qingdao Beer City is not in the DB, so no link yet.
--   Extreme Motorbike Coaster -> Extreme Motorbike Roller Coaster (Jinma Moto
--     Coaster MTC-12A, 43.6 ft, 40.4 mph).
--   Cobra Roller Coaster: Hebei Zhongye 4 Ring Coaster, 109.9 ft, 50.3 mph, 4 inv.
--   Garden Roller Coaster: Jinma KSC-16A family coaster -> 'Jinma Family Coaster'.
--   Cyclone, Overwater: 0 inversions. All five 2013 rows open 2013-04-26.
-- New rows:
--   Travels Through Time: Sun Shiyoule Space Shuttle kiddie powered, 2018 ('Kiddie').
--   Magic Ring Roller Coaster: Beijing Shibaolai, 2015 to 9/2026, 590.6 ft,
--     151.6 ft, 2 inv.
--   Baby Roller Coaster: Zamperla Gravity 80STD, 4/26/2013 to 2014, 262.5 ft, 13.1 ft.
--   Meteor Roller Coaster: 4/26/2013 to "2013 - 2014" (the last year named).
--   Veteor Roller Coaster: from the park list only, opened "2014 - 2015" (first
--     year), closed 2021.
-- Floraland is its own RCDB park in Wenjiang, next door (pin estimated beside
-- Floraland Continent Park). Revolving Pulley and Dragon Rider were filed under
-- Floraland Continent Park; they move there (their coaster_added rows follow):
--   Revolving Pulley: Jinma ZXC-24A spinning wild mouse ('Jinma Spinner'),
--     "2005 - 2007" (first year) to 2014.
--   Dragon Rider: Jiuhua suspended coaster, 2/1/2010 to 2025 (SBNO since),
--     2,585.3 ft, 105 ft, 46.6 mph, 4 inv, 2:40.
--   New: Children Coaster (Jiuhua, 2014), Dream Ocean Roller Coaster (Modern
--     Amusement Group spinner, 2016), Skate Madness (Jiuhua Crazy Skateboard,
--     5/30/2015 to "2025 - 2026", the last year named).
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Floraland', 30.7215, 103.8170, 'China', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Floraland');
UPDATE coasters SET park = 'Floraland', model = 'Jinma Spinner', closed = '2014', closedPrec = 'year', inv = 0 WHERE park = 'Floraland Continent Park' AND name = 'Revolving Pulley';
UPDATE coasters SET park = 'Floraland', opened = '2010-02-01', openedPrec = 'day', closed = '2025', closedPrec = 'year', l = 2585.3, h = 105, s = 46.6, inv = 4, dur = 160 WHERE park = 'Floraland Continent Park' AND name = 'Dragon Rider';
UPDATE activity SET detail = json_set(detail, '$.park', 'Floraland') WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') IN (SELECT id FROM coasters WHERE park = 'Floraland') AND json_extract(detail, '$.park') = 'Floraland Continent Park';
UPDATE coasters SET name = 'Whirly Roller Coaster', closed = '2026-09', closedPrec = 'month' WHERE park = 'Floraland Continent Park' AND name = 'Boomerang';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Whirly Roller Coaster', NULL, json_object('id', id, 'from', 'Boomerang', 'park', park) FROM coasters WHERE park = 'Floraland Continent Park' AND name = 'Whirly Roller Coaster' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_renamed' AND json_extract(a.detail, '$.id') = coasters.id);
UPDATE coasters SET name = 'Extreme Motorbike Roller Coaster', h = 43.6, s = 40.4, inv = 0 WHERE park = 'Floraland Continent Park' AND name = 'Extreme Motorbike Coaster';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Extreme Motorbike Roller Coaster', NULL, json_object('id', id, 'from', 'Extreme Motorbike Coaster', 'park', park) FROM coasters WHERE park = 'Floraland Continent Park' AND name = 'Extreme Motorbike Roller Coaster' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_renamed' AND json_extract(a.detail, '$.id') = coasters.id);
UPDATE coasters SET h = 109.9, s = 50.3, inv = 4 WHERE park = 'Floraland Continent Park' AND name = 'Cobra Roller Coaster' AND h IS NULL;
UPDATE coasters SET model = 'Jinma Family Coaster' WHERE park = 'Floraland Continent Park' AND name = 'Garden Roller Coaster' AND model IS NULL;
UPDATE coasters SET inv = 0 WHERE park = 'Floraland Continent Park' AND name IN ('Cyclone Roller Coaster', 'Overwater Roller Coaster', 'Garden Roller Coaster') AND inv IS NULL;
UPDATE coasters SET opened = '2013-04-26', openedPrec = 'day' WHERE park = 'Floraland Continent Park' AND opened = '2013';
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Travels Through Time','Floraland Continent Park','Steel','Sun Shiyoule','Kiddie',NULL,NULL,NULL,0,NULL,2018,'2018','year',NULL,NULL,1),
 ('Magic Ring Roller Coaster','Floraland Continent Park','Steel','Beijing Shibaolai Amusement Equipment',NULL,151.6,NULL,590.6,2,NULL,2015,'2015','year','2026-09','month',1),
 ('Baby Roller Coaster','Floraland Continent Park','Steel','Zamperla','Zamperla Family Gravity Coaster',13.1,NULL,262.5,0,NULL,2013,'2013-04-26','day','2014','year',1),
 ('Meteor Roller Coaster','Floraland Continent Park','Steel',NULL,NULL,NULL,NULL,NULL,0,NULL,2013,'2013-04-26','day','2014','year',1),
 ('Veteor Roller Coaster','Floraland Continent Park','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2014,'2014','year','2021','year',1),
 ('Children Coaster','Floraland','Steel','Beijing Jiuhua',NULL,NULL,NULL,NULL,0,NULL,2014,'2014','year',NULL,NULL,1),
 ('Dream Ocean Roller Coaster','Floraland','Steel','Modern Amusement Group',NULL,NULL,NULL,NULL,0,NULL,2016,'2016','year',NULL,NULL,1),
 ('Skate Madness','Floraland','Steel','Beijing Jiuhua',NULL,NULL,NULL,NULL,0,NULL,2015,'2015-05-30','day','2026','year',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park IN ('Floraland Continent Park', 'Floraland') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
-- Then re-run 216 (Baby Roller Coaster joins Zamperla Family Gravity Coasters).
-- Veteor Roller Coaster's page (sent after): Wuhan Fute Small Vertical Ring Roller
-- Coaster, 1,082.7 ft, 39.4 ft, 31.1 mph, 1 inversion, 2:00. RCDB keeps the park
-- map's spelling "Veteor" (the Chinese says Meteor), so the name stays.
UPDATE coasters SET manu = 'Wuhan Fute Amusement Rides', l = 1082.7, h = 39.4, s = 31.1, inv = 1, dur = 120 WHERE park = 'Floraland Continent Park' AND name = 'Veteor Roller Coaster' AND manu IS NULL;
