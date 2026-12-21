-- 508: Mundo Aventura (Bogota, Colombia), from Carter's RCDB screenshots, 2026-12-21.
-- Pin from es.wikipedia "Parque Mundo Aventura" (4.622054, -74.134912), not an estimate.
--   Montanita Rusa: Interpark Tropical Track, "Big Apple / Wacky Worm" class,
--     so model Wacky Worm and the Wacky Worms group. Operating since 1/1998.
--   Quantum: operating since 1/1998, 1,082.7 ft, 49.3 ft. No maker listed and the
--     class is only "Zyklon / Galaxi", so model and maker stay NULL. Was Montana
--     Rusa, then Dark Ride once it was enclosed (before 2012).
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Mundo Aventura', 4.622054, -74.134912, 'Colombia', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Mundo Aventura');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Montañita Rusa','Mundo Aventura','Steel','Interpark','Wacky Worm',NULL,NULL,NULL,0,NULL,1998,'1998-01','month',NULL,NULL,1),
 ('Quantum','Mundo Aventura','Steel',NULL,NULL,49.3,NULL,1082.7,0,NULL,1998,'1998-01','month',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT c.id, v.column1, 'rcdb', date('now') FROM coasters c, (VALUES ('Dark Ride'), ('Montaña Rusa')) v WHERE c.name = 'Quantum' AND c.park = 'Mundo Aventura' AND NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = c.id AND a.former_name = v.column1);
INSERT INTO activity (at, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'coaster_added', c.name, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park = 'Mundo Aventura' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE c.name = 'Montañita Rusa' AND c.park = 'Mundo Aventura' AND g.name = 'Wacky Worms' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', 'Wacky Worms', 1, json_object('made', 0, 'via', '508') WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'clone_set' AND json_extract(detail, '$.via') = '508');
