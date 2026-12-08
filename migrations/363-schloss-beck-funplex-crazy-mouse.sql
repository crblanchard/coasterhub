-- Carter, 2026-12-08, three asks.
--
-- 1. Schloß Beck Freizeitpark (Bottrop-Kirchhellen) and its Familienachterbahn,
--    a Zierer Tivoli Medium from 1987 (Coasterpedia, Captain Coaster). The
--    ride was already here, filed under Movie Park Germany (also in Bottrop;
--    Movie Park opened 1996): same name, maker, model, year and stats to the
--    decimal. So the park is added and the row moves to it, keeping its
--    rides and ranking. Pin: Schloss Beck on de.wikipedia / Wikidata Q880597.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Schloß Beck Freizeitpark', 51.6133, 6.9781, 'Germany', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Schloß Beck Freizeitpark');
UPDATE coasters SET park = 'Schloß Beck Freizeitpark' WHERE name = 'Familienachterbahn' AND park = 'Movie Park Germany' AND model = 'Zierer Tivoli' AND yr = 1987;
--
-- 2. The Funplex Myrtle Beach (1405 N Ocean Blvd, opened May 2021). Its Fun
--    in the Sun was filed under Myrtle Beach Pavilion, which closed in 2006;
--    it moves here and takes the 2021-05-21 opening from Carter's screenshot
--    (closing 2024-09-15 kept). It went on to Cotaland as Tumbleweed
--    Stampede, already here: the two are linked with Cotaland's row as home.
--    Pin estimated from the street address (14th-15th Ave N).
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'The Funplex Myrtle Beach', 33.6961, -78.8768, 'South Carolina, US', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'The Funplex Myrtle Beach');
UPDATE coasters SET park = 'The Funplex Myrtle Beach', opened = '2021-05-21', openedPrec = 'day', yr = 2021 WHERE name = 'Fun in the Sun' AND park = 'Myrtle Beach Pavilion';
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Tumbleweed Stampede' AND h.park = 'Cotaland' AND ((c.name = 'Fun in the Sun' AND c.park = 'The Funplex Myrtle Beach') OR c.id = h.id);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '363') FROM coasters h WHERE h.name = 'Tumbleweed Stampede' AND h.park = 'Cotaland' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"363"%' AND json_extract(a.detail, '$.ride') = h.id);
--
-- 3. North American Midway Entertainment has two Crazy Mice (coaster-count
--    lists two, 316 m and 420 m). Ours becomes Crazy Mouse (1); a (2) goes
--    in with no year and no maker (Carter: "add a (2) with no year").
UPDATE coasters SET name = 'Crazy Mouse (1)' WHERE name = 'Crazy Mouse' AND park = 'North American Midway Entertainment';
INSERT INTO activity (at, actor, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Crazy Mouse (1)', json_object('id', id, 'from', 'Crazy Mouse', 'park', park) FROM coasters WHERE name = 'Crazy Mouse (1)' AND park = 'North American Midway Entertainment' AND NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'coaster_renamed' AND subject = 'Crazy Mouse (1)' AND json_extract(detail, '$.park') = 'North American Midway Entertainment');
INSERT INTO coasters (id, name, park, type, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Crazy Mouse (2)', 'North American Midway Entertainment', 'Steel', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Crazy Mouse (2)' AND park = 'North American Midway Entertainment');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.name = 'Crazy Mouse (2)' AND c.park = 'North American Midway Entertainment' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
-- 223's only gap for this pair was inversions (Cotaland's row has 0):
UPDATE coasters SET inv = 0 WHERE name = 'Fun in the Sun' AND park = 'The Funplex Myrtle Beach' AND inv IS NULL;
