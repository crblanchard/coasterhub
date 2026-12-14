-- 478: World Expo Park (Expo '88, Brisbane), from Carter's RCDB screenshots
-- (2026-12-14). All three ran 4/30/1988 to 10/30/1988, all Vekoma, Peter Clerx.
--   Centrifuge: suspended, "Swinging Turns", 1,968.5 ft. Moved to Dream World
--     (Thailand) as Sky Coaster (5766, home). No model string exists; NULL.
--   Supernova: enclosed, custom MK-900, 2,034.1 ft. Moved to Dream World as
--     Black Hole Coaster (5765, home). NULL model.
--   Titan: Vekoma Boomerang. Then Wonderland Sydney Demon (1992-2004), Alabama
--     Adventure Zoomerang (2005-2011), Wonderla Hyderabad Recoil (home, 2428,
--     already linked to Zoomerang). Titan and Demon join that group; 223's
--     model fill gives Demon its Boomerang model.
-- Pin: the Expo '88 site, South Bank Parklands.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'World Expo Park', -27.4790, 153.0210, 'Australia', 0
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'World Expo Park');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Centrifuge','World Expo Park','Steel','Vekoma',NULL,NULL,NULL,1968.5,0,NULL,1988,'1988-04-30','day','1988-10-30','day',1),
 ('Supernova','World Expo Park','Steel','Vekoma',NULL,NULL,NULL,2034.1,0,NULL,1988,'1988-04-30','day','1988-10-30','day',1),
 ('Titan','World Expo Park','Steel','Vekoma','Vekoma Boomerang',116.5,47,935,3,108,1988,'1988-04-30','day','1988-10-30','day',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park = 'World Expo Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE ((c.park = 'World Expo Park' AND c.name = 'Centrifuge') OR c.id = h.id) AND h.park = 'Dream World' AND h.name = 'Sky Coaster';
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE ((c.park = 'World Expo Park' AND c.name = 'Supernova') OR c.id = h.id) AND h.park = 'Dream World' AND h.name = 'Black Hole Coaster';
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE ((c.park = 'World Expo Park' AND c.name = 'Titan') OR (c.park = 'Wonderland Sydney' AND c.name = 'Demon') OR (c.park = 'Alabama Adventure' AND c.name = 'Zoomerang') OR c.id = h.id) AND h.park = 'Wonderla Amusement Park Hyderabad' AND h.name = 'Recoil';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '478') FROM coasters h WHERE ((h.park = 'Dream World' AND h.name IN ('Sky Coaster', 'Black Hole Coaster')) OR (h.park = 'Wonderla Amusement Park Hyderabad' AND h.name = 'Recoil')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND json_extract(a.detail, '$.ride') = h.id AND a.detail LIKE '%"via":"478"%');
UPDATE coasters SET manu = 'Vekoma', model = 'Vekoma Boomerang', h = COALESCE(h, 116.5), s = COALESCE(s, 47), l = COALESCE(l, 935), inv = COALESCE(inv, 3), dur = COALESCE(dur, 108) WHERE park = 'Wonderland Sydney' AND name = 'Demon' AND model IS NULL;
UPDATE coasters SET manu = 'Vekoma' WHERE park = 'Dream World' AND name IN ('Sky Coaster', 'Black Hole Coaster') AND manu IS NULL;
