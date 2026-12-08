-- Méga Parc, the indoor park in Galeries de la Capitale (Quebec City), from
-- Carter's screenshots, 2026-12-08. Pin estimated at the mall.
-- Électro: the 1988 MACK family coaster, Capitale Express until the 2019
-- renovation (Coaster101, 2019-01-18: "roughly 31 mph"). The 2017-2019
-- closure for the renovation is not recorded (no SBNO spells).
-- Télégraphe: Extreme Engineering Cloud Coaster, opened with the renovated
-- park on 2019-01-18 (Coaster101, InterPark).
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Méga Parc', 46.8317, -71.2967, 'Canada', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Méga Parc');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Électro','Méga Parc','Steel','MACK Rides',NULL,NULL,31,NULL,0,NULL,1988,'1988','year',NULL,NULL,1),
  ('Télégraphe','Méga Parc','Steel','Extreme Engineering','Extreme Engineering Cloud Coaster',NULL,NULL,NULL,0,NULL,2019,'2019-01-18','day',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Capitale Express', 'rcdb', date('now') FROM coasters WHERE name = 'Électro' AND park = 'Méga Parc' AND NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = coasters.id AND a.former_name = 'Capitale Express');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'Méga Parc' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
