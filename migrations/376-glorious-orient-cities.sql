-- Fantawild's Glorious Orient parks get their cities in their names (Carter,
-- 2026-12-08: "there's a second glorious orient. add cities."), the way the
-- Oriental Heritage and Fantawild Adventure parks have them.
--   Glorious Orient (35.34, 116.69)            -> Glorious Orient (Jining)
--   Fanta Park Glorious Orient (25.91, 114.93) -> Glorious Orient (Ganzhou)
--   new: Glorious Orient (Hongze), Huai'an, opened 2022-07-01 (Xinhua,
--   2022-06-30), No. 1 Fantawild Avenue by Hongze Lake; pin estimated.
-- Old names stay as park former names.
UPDATE parks SET name = 'Glorious Orient (Jining)' WHERE name = 'Glorious Orient';
UPDATE coasters SET park = 'Glorious Orient (Jining)' WHERE park = 'Glorious Orient';
UPDATE park_aliases SET park = 'Glorious Orient (Jining)' WHERE park = 'Glorious Orient';
INSERT INTO park_aliases (park, former_name) SELECT 'Glorious Orient (Jining)', 'Glorious Orient' WHERE NOT EXISTS (SELECT 1 FROM park_aliases WHERE former_name = 'Glorious Orient');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_renamed', 'Glorious Orient (Jining)', (SELECT COUNT(*) FROM coasters WHERE park = 'Glorious Orient (Jining)'), json_object('from', 'Glorious Orient') WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'park_renamed' AND subject = 'Glorious Orient (Jining)');
UPDATE parks SET name = 'Glorious Orient (Ganzhou)' WHERE name = 'Fanta Park Glorious Orient';
UPDATE coasters SET park = 'Glorious Orient (Ganzhou)' WHERE park = 'Fanta Park Glorious Orient';
UPDATE park_aliases SET park = 'Glorious Orient (Ganzhou)' WHERE park = 'Fanta Park Glorious Orient';
INSERT INTO park_aliases (park, former_name) SELECT 'Glorious Orient (Ganzhou)', 'Fanta Park Glorious Orient' WHERE NOT EXISTS (SELECT 1 FROM park_aliases WHERE former_name = 'Fanta Park Glorious Orient');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_renamed', 'Glorious Orient (Ganzhou)', (SELECT COUNT(*) FROM coasters WHERE park = 'Glorious Orient (Ganzhou)'), json_object('from', 'Fanta Park Glorious Orient') WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'park_renamed' AND subject = 'Glorious Orient (Ganzhou)');
-- Hongze and its three coasters, stats from Carter's screenshots.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Glorious Orient (Hongze)', 33.2700, 118.8600, 'China', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Glorious Orient (Hongze)');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Fighter Jet','Glorious Orient (Hongze)','Steel','Vekoma',NULL,NULL,NULL,2992.1,4,NULL,2022,'2022-07-01','day',NULL,NULL,1),
  ('Frontline Charge','Glorious Orient (Hongze)','Steel','Vekoma','Vekoma Junior Coaster',NULL,NULL,1099.1,0,NULL,2022,'2022-07-01','day',NULL,NULL,1),
  ('Sky Track','Glorious Orient (Hongze)','Steel','Jinma Rides','Jinma Family Coaster',21.3,19.3,NULL,0,NULL,2022,'2022-07-01','day',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'Glorious Orient (Hongze)' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
