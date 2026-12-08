-- Nagoya Higashiyama Zoo: two coasters the site lacked, from Carter's
-- screenshots, 2026-12-08. Dates only, no stats or makers (his ask).
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Jet Coaster','Nagoya Higashiyama Zoo','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1980,'1980','year',NULL,NULL,1),
  ('Bear Coaster','Nagoya Higashiyama Zoo','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2003,'2003-03-12','day',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'Nagoya Higashiyama Zoo' AND c.name IN ('Jet Coaster', 'Bear Coaster') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
