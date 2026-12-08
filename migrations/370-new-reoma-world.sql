-- New Reoma World (Marugame, Kagawa; opened 1991 as Reoma World, reopened
-- 2004) and four coasters, from Carter's screenshots, 2026-12-08. Dates only,
-- no stats or makers; Kids Coaster is a kiddie coaster, so model 'Kiddie'.
-- Spaceship 2056's 2000-2004 closure is not recorded (no SBNO spells).
-- Pin: Wikimedia Commons category "New Reoma World".
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'New Reoma World', 34.2120, 133.8784, 'Japan', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'New Reoma World');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Kids Coaster','New Reoma World','Steel',NULL,'Kiddie',NULL,NULL,NULL,NULL,NULL,2004,'2004-04','month',NULL,NULL,1),
  ('Lady Bird Coaster','New Reoma World','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1991,'1991-04-20','day',NULL,NULL,1),
  ('Spaceship 2056','New Reoma World','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1991,'1991-04-20','day',NULL,NULL,1),
  ('Vivace','New Reoma World','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1996,'1996-07','month',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'New Reoma World' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
