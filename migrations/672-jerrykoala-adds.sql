-- 672: the coasters jerrykoala added tonight (7684-7687), given their proper
-- places and details (Carter, 2026-12-27: "Added blue flash the backyard
-- coaster. Please properly sort them"). No rides touched; stat fills get no
-- activity row.
-- Blue Flash: John Ivers' home-made looper in Bruceville, Indiana. Coasterpedia:
-- 2001-2019, 20 ft, 25 mph, 188 ft, one inversion, 34 s, site 38.781022,
-- -87.466878. It stands at the Haunted Hoochie now but never opened there, so
-- there is no second stop. Manufacturer In-House, as other home-built rides.
-- Beijing: Carter's RCDB screenshots of the same day. Fruit Worm "2017 - 2021 to
-- 2026" opens 2021 (last year of a range). Super Wings is new to the site. The two
-- manufacturer names run off the screenshot, so they stop at the last whole
-- part. Pin: Wikimapia's, which matches Carter's Google Maps screenshot (just
-- west of Yuquan Road); Wikidata's sits about 500 m further west.
-- Tornado (Biloxi): a family powered coaster, 2022, by visitor reviews and fan
-- listings. Manufacturer not found, left blank.
UPDATE parks SET region = 'Indiana, US', city = 'Bruceville', lat = 38.78102, lon = -87.46688, travel = 0 WHERE name = 'Backyard Roller Coasters of John Ivers' AND lat IS NULL;
UPDATE parks SET region = 'China', city = 'Beijing', lat = 39.90417, lon = 116.24389, travel = 0 WHERE name = 'Beijing International Sculpture Park' AND lat IS NULL;
UPDATE coasters SET manu = 'In-House', h = 20, s = 25, l = 188, inv = 1, dur = 34, yr = 2001, opened = '2001', openedPrec = 'year', closed = '2019', closedPrec = 'year' WHERE name = 'Blue Flash' AND park = 'Backyard Roller Coasters of John Ivers' AND opened IS NULL;
UPDATE coasters SET model = 'Wacky Worm', inv = 0, yr = 2021, opened = '2021', openedPrec = 'year', closed = '2026', closedPrec = 'year' WHERE name = 'Fruit Worm Coaster' AND park = 'Beijing International Sculpture Park' AND opened IS NULL;
UPDATE coasters SET manu = 'Baoding Kaishuo Amusement Facilities', model = 'Powered Coaster', inv = 0, yr = 2019, opened = '2019', openedPrec = 'year' WHERE name = 'Little Roller Coaster' AND park = 'Beijing International Sculpture Park' AND opened IS NULL;
UPDATE coasters SET model = 'Powered Coaster', inv = 0, yr = 2022, opened = '2022', openedPrec = 'year' WHERE name = 'Tornado' AND park = 'Big Play Entertainment Center' AND opened IS NULL;
INSERT INTO coasters (id, name, park, type, manu, model, inv, yr, opened, openedPrec, laps) SELECT MAX((SELECT MAX(id) FROM coasters), (SELECT COALESCE(MAX(json_extract(detail, '$.id')), 0) FROM activity WHERE kind = 'coaster_added')) + 1, 'Super Wings', 'Beijing International Sculpture Park', 'Steel', 'Hebei Leruiqi Amusement Equipment', 'Kiddie', 0, 2026, '2026-08-30', 'day', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Super Wings' AND park = 'Beijing International Sculpture Park');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.name = 'Super Wings' AND c.park = 'Beijing International Sculpture Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
-- Then migration 216 (both statements): Fruit Worm Coaster joins Wacky Worms.
