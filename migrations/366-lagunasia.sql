-- Lagunasia (Gamagori, Aichi): two coasters the site lacked, from Carter's
-- screenshots, 2026-12-08 ("avoid stats as much as possible"): dates only.
-- Pirates' Blast: Senyo Kogyo, 2007 (Captain Coaster); opened 2007-03-17.
-- Gummy Coaster: opened 2002-04-25 as Stellar Coaster (Wikipedia's Lagunasia
-- article still uses that name); no maker from an open source, so none.
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Gummy Coaster','Lagunasia','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2002,'2002-04-25','day',NULL,NULL,1),
  ('Pirates'' Blast','Lagunasia','Steel','Senyo Kogyo',NULL,NULL,NULL,NULL,NULL,NULL,2007,'2007-03-17','day',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Stellar Coaster', 'rcdb', date('now') FROM coasters WHERE name = 'Gummy Coaster' AND park = 'Lagunasia' AND NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = coasters.id AND a.former_name = 'Stellar Coaster');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'Lagunasia' AND c.name IN ('Gummy Coaster', 'Pirates'' Blast') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
