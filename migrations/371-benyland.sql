-- Benyland (Sendai): two coasters the site lacked, from Carter's screenshots,
-- 2026-12-08. Dates only, no stats or makers. Mini Cyclone reuses the cars of
-- Toshimaen's Mini Cyclone but is a new track, so the two are not linked.
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Aero 5','Benyland','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2015,'2015','year',NULL,NULL,1),
  ('Mini Cyclone','Benyland','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2023,'2023-03-18','day',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'Benyland' AND c.name IN ('Aero 5', 'Mini Cyclone') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
