-- Dinosaur Dream Factory (恐龙梦工厂), in Huangshi OCT's resort on Daye Lake,
-- opened 2024-06-21 (Huangshi government news, 2024-06-14). Four coasters,
-- from Carter's screenshots, 2026-12-08, stats included at his ask. Pin
-- estimated on the Daye Lake shore.
-- Models: Tyrannosaurus is a Jinma Super Spinning Coaster, stored here as
-- 'Jinma Spinner'; Shibaolai's SLC and Zamperla's Lightning have no string on
-- the site yet, so those are NULL.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Dinosaur Dream Factory', 30.1300, 114.9900, 'China', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Dinosaur Dream Factory');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Alien Crisis','Dinosaur Dream Factory','Steel',NULL,NULL,NULL,NULL,NULL,0,NULL,2024,'2024-06-21','day',NULL,NULL,1),
  ('Flying Dinosaur','Dinosaur Dream Factory','Steel','Beijing Shibaolai Amusement Equipment',NULL,106,47.8,NULL,4,NULL,2024,'2024-06-21','day',NULL,NULL,1),
  ('Gliding Dinosaur','Dinosaur Dream Factory','Steel','Zamperla',NULL,NULL,NULL,2260.5,4,NULL,2024,'2024-06-21','day',NULL,NULL,1),
  ('Tyrannosaurus Roller Coaster','Dinosaur Dream Factory','Steel','Jinma Rides','Jinma Spinner',58.7,NULL,1286.1,1,NULL,2024,'2024-06-21','day',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
WITH a(n, f) AS (VALUES ('Flying Dinosaur','Hanging Roller Coaster'),('Gliding Dinosaur','Lightning Coaster'),('Tyrannosaurus Roller Coaster','Super Spinning Coaster')) INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT c.id, a.f, 'rcdb', date('now') FROM a JOIN coasters c ON c.name = a.n AND c.park = 'Dinosaur Dream Factory' WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases x WHERE x.coaster_id = c.id AND x.former_name = a.f);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'Dinosaur Dream Factory' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
