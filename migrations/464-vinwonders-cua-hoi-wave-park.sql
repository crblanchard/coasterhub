-- 464: the two VinWonders parks Coaster Hub was missing, from Carter's screenshots (2026-12-14).
-- Pins are estimates (Cửa Hội from the beach at Cửa Lò; Wave Park from its Plus Code), listed in
-- missing-parks.md.
--   Ironclad Rush, VinWonders Cửa Hội: L&T Systems Compact Coaster (no model string for it yet),
--     2025, 42.7 ft / 31.3 mph / 944.9 ft. Its earlier stop, "VinWonders as Roller Coaster", is not
--     on the site and the screenshot doesn't say which VinWonders; asked Carter. The Vietnamese name
--     Thần Long Tốc Chiến is left out (English names only).
--   Trò Chơi Trượt Núi, VinWonders Cửa Hội: Wiegand alpine coaster, 2025. RCDB gives no other name.
--   Family Coaster, VinWonders Wave Park: Vekoma Junior Coaster (207m), 2024, 27.9/21.7/679.1.
--     The same train as Ocean Train Coaster (VinWonders Phú Quốc, 2015-2020): linked, home = this one.
--     Ocean Train's model corrected to Vekoma Junior Coaster to match.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'VinWonders Cửa Hội', 18.775, 105.745, 'Vietnam', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'VinWonders Cửa Hội');
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'VinWonders Wave Park', 20.951, 105.984, 'Vietnam', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'VinWonders Wave Park');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES ('Ironclad Rush','VinWonders Cửa Hội','Steel','L&T Systems',NULL,42.7,31.3,944.9,0,NULL,2025,'2025','year',NULL,NULL,1), ('Trò Chơi Trượt Núi','VinWonders Cửa Hội','Steel','Wiegand','Wiegand Alpine',NULL,NULL,NULL,0,NULL,2025,'2025','year',NULL,NULL,1), ('Family Coaster','VinWonders Wave Park','Steel','Vekoma','Vekoma Junior Coaster',27.9,21.7,679.1,0,NULL,2024,'2024','year',NULL,NULL,1)) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park IN ('VinWonders Cửa Hội','VinWonders Wave Park') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
UPDATE coasters SET model = 'Vekoma Junior Coaster' WHERE name = 'Ocean Train Coaster' AND park = 'VinWonders (Phú Quốc)';
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Family Coaster' AND h.park = 'VinWonders Wave Park' AND (c.id = h.id OR (c.name = 'Ocean Train Coaster' AND c.park = 'VinWonders (Phú Quốc)'));
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '464') FROM coasters h WHERE h.name = 'Family Coaster' AND h.park = 'VinWonders Wave Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"464"%');
