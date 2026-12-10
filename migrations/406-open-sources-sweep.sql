-- 406: rides found by the Commons category crawl and Wikipedia's ride-model
-- tables (2026-12-10), each checked by hand against the database and against
-- a second source before going in (Carter: "do the pairing/add new rides kinda
-- thing we've always done"). Most of what those sweeps offered was already
-- here under another name (Darkmare = Inferno, Mad Rats = Magic Carpet,
-- Project X = Great Lego Race, Steampunk Hunters = Western Expressen's VR,
-- Marvelous Adventure = Dolphin Roller Coaster, Dragon's Tail at Adventure
-- Ocean Oasis, Kharkiv's Central Park, Dam Sen); those are left alone.
-- Every new park's pin is estimated: listed in missing-parks.md.
-- Idempotent: rows matched by name + park.

-- New parks.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Fun World (Alam Sutera)', -6.2236, 106.6524, 'Indonesia', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Fun World (Alam Sutera)');
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'JungleLand (Sentul)', -6.5631, 106.8778, 'Indonesia', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'JungleLand (Sentul)');
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Bao Son Paradise Park', 21.0006, 105.7262, 'Vietnam', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Bao Son Paradise Park');
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Alpsee Bergwelt', 47.5640, 10.1830, 'Germany', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Alpsee Bergwelt');
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'ErlebnisBocksBerg', 51.8518, 10.3186, 'Germany', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'ErlebnisBocksBerg');
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Erlebnis-Arena Ruhla', 50.8920, 10.3720, 'Germany', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Erlebnis-Arena Ruhla');
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Zemplén Kalandpark', 48.4100, 21.6440, 'Hungary', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Zemplén Kalandpark');
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Bobrovy Log', 55.9600, 92.7930, 'Russia', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Bobrovy Log');

-- Coasters. Sources: Wikipedia's Vekoma list and Junior/SFC/Boomerang tables,
-- de.wikipedia's Force table, French Wikipedia (Bombo), Coasterpedia (African
-- Thunder's date), Indonesian press (Snake Coaster), Wiegand's reference list
-- and local sites (the alpine coasters), French park press (Noctavie, 2028,
-- announced; its builder was not settled when last reported, so none here).
-- Metric converted to feet and mph.
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Boomerang','Yerevan Park','Steel','Vekoma','Vekoma Family Boomerang',NULL,NULL,NULL,0,NULL,2021,'2021-05-15','day',NULL,NULL,1),
 ('Yan''s Coaster','Yerevan Park','Steel','Vekoma','Vekoma Junior Coaster',NULL,NULL,679.1,0,NULL,2021,'2021','year',NULL,NULL,1),
 ('Galaxy Express','Fantawild Dreamland (Zhengzhou)','Steel','Vekoma','Vekoma Suspended Family Coaster',NULL,NULL,1486.2,0,NULL,2015,'2015-07-09','day',NULL,NULL,1),
 ('Bombo','MagicLand (Valmontone)','Steel','Vekoma','Vekoma Junior Coaster',42.7,28.6,1099.1,0,NULL,2011,'2011','year',NULL,NULL,1),
 ('Noctavie','Dennlys Parc','Steel',NULL,NULL,55.8,NULL,1414.0,0,NULL,2028,'2028','year',NULL,NULL,2),
 ('African Thunder Coaster','Fun World (Alam Sutera)','Steel','Vekoma','Vekoma Junior Coaster',NULL,NULL,NULL,0,NULL,2013,'2013-03-25','day',NULL,NULL,1),
 ('Snake Coaster','JungleLand (Sentul)','Steel',NULL,NULL,65.6,NULL,1404.2,0,120,2017,'2017-12-20','day',NULL,NULL,1),
 ('Harvest Time','JungleLand (Sentul)','Steel','Zierer','Zierer Force',NULL,NULL,NULL,0,NULL,2013,'2013','year',NULL,NULL,1),
 ('High Speed Round Trip','Bao Son Paradise Park','Steel','Vekoma','Vekoma Family Boomerang',NULL,NULL,NULL,0,NULL,2019,'2019','year',NULL,NULL,1),
 ('Alpsee Coaster','Alpsee Bergwelt','Steel','Wiegand','Wiegand Alpine',NULL,24.9,8858.3,0,NULL,2006,'2006','year',NULL,NULL,1),
 ('BocksBergBob','ErlebnisBocksBerg','Steel',NULL,'Alpine',NULL,24.9,4101.0,0,NULL,2012,'2012-07-06','day',NULL,NULL,1),
 ('Alexanderturmbahn','Erlebnis-Arena Ruhla','Steel',NULL,'Alpine',NULL,26.1,2952.8,0,NULL,2009,'2009-04','month',NULL,NULL,1),
 ('Bobpálya','Zemplén Kalandpark','Steel',NULL,'Alpine',NULL,NULL,7463.9,0,NULL,2009,'2009-07-20','day',NULL,NULL,1),
 ('Alpine Coaster','Bobrovy Log','Steel','Wiegand','Wiegand Alpine',NULL,NULL,7906.8,0,NULL,2006,'2006','year',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE ((c.park = 'Yerevan Park' AND c.name IN ('Boomerang', 'Yan''s Coaster')) OR (c.park = 'Fantawild Dreamland (Zhengzhou)' AND c.name = 'Galaxy Express') OR (c.park = 'MagicLand (Valmontone)' AND c.name = 'Bombo') OR (c.park = 'Dennlys Parc' AND c.name = 'Noctavie') OR c.park IN ('Fun World (Alam Sutera)', 'JungleLand (Sentul)', 'Bao Son Paradise Park', 'Alpsee Bergwelt', 'ErlebnisBocksBerg', 'Erlebnis-Arena Ruhla', 'Zemplén Kalandpark', 'Bobrovy Log')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;

-- Former names.
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Bomborun', 'rcdb', date('now') FROM coasters WHERE park = 'MagicLand (Valmontone)' AND name = 'Bombo';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Halilintar', 'rcdb', date('now') FROM coasters WHERE park = 'Fun World (Alam Sutera)' AND name = 'African Thunder Coaster';

-- Renames of rides already here. Parc du Bocasse's Train de Mine (Soquet,
-- 2004) was rethemed as Fort d'Odin (French press: 2016, decor redone 2019).
-- Happy Valley Nanjing's Vekoma SFC was stored under its model's name; it is
-- Ocean Adventure (de.wikipedia's SFC table, opened 11 November 2020).
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Train de Mine', 'rcdb', date('now') FROM coasters WHERE park = 'Parc du Bocasse' AND name = 'Train de Mine';
INSERT INTO activity (at, actor, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Fort d''Odin', json_object('id', id, 'from', 'Train de Mine', 'park', 'Parc du Bocasse') FROM coasters WHERE park = 'Parc du Bocasse' AND name = 'Train de Mine';
UPDATE coasters SET name = 'Fort d''Odin' WHERE park = 'Parc du Bocasse' AND name = 'Train de Mine';
INSERT INTO activity (at, actor, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Ocean Adventure', json_object('id', id, 'from', 'Suspended Family Coaster', 'park', 'Happy Valley (Nanjing)') FROM coasters WHERE park = 'Happy Valley (Nanjing)' AND name = 'Suspended Family Coaster';
UPDATE coasters SET name = 'Ocean Adventure' WHERE park = 'Happy Valley (Nanjing)' AND name = 'Suspended Family Coaster';

-- Kharkiv Central Park's Zierer was destroyed in the March 2022 missile
-- strikes (Coasterpedia): its last running year, not "date unknown".
UPDATE coasters SET closed = '2022', closedPrec = 'year' WHERE park = 'Central Park' AND name = 'Roller Coaster' AND manu = 'Zierer' AND closed = '?';
