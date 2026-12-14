-- 458: Brucomela, Big Center Park (Aparecida, Brazil), Carter's screenshots 2026-12-14
-- (found through Rick Bannister's list: Sul Park, 2004).
-- The source splits Big Center Park into three park pages: one with Looping Star, and
-- two Brucomela rows, "operated from 2004 - 2007 to 2014" and "operating since 2014",
-- each listing the other as a relocation within Big Center Park. Coaster Hub has one
-- Big Center Park, so it is one ride here: opened 2004 (Rick's year, the first named),
-- still operating. Sul Park big apple / wacky worm, so model 'Wacky Worm' (the
-- category re-run, 216, puts it in Wacky Worms).
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Brucomela','Big Center Park','Steel','Sul Park','Wacky Worm',NULL,NULL,NULL,0,NULL,2004,'2004','year',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park = 'Big Center Park' AND c.name = 'Brucomela' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);

-- Bosque Mágico (Guadalupe, Mexico), Carter's screenshots 2026-12-14: two rides it
-- lost on 2022-08-28, both since moved to Salitre Mágico.
--  Zombie Ride: Premier Sky Rocket II, 2015-07-31 to 2022-08-28, now Drakko: The Flying
--    Beast (home, running).
--  Tornado: Vekoma MK-1200 (Arrow-built), 2001-04-07 to 2022-08-28; first Wervelwind at
--    Bobbejaanland, next Rallus at Salitre Mágico (home: latest, opens 2026-10-16).
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Zombie Ride','Bosque Magico','Steel','Premier Rides','Premier Sky Rocket II',150,62,863,1,NULL,2015,'2015-07-31','day','2022-08-28','day',1),
 ('Tornado','Bosque Magico','Steel','Vekoma','Vekoma MK-1200',64,37.3,1148.3,2,NULL,2001,'2001-04-07','day','2022-08-28','day',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park = 'Bosque Magico' AND c.name IN ('Zombie Ride','Tornado') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE (h.name = 'Drakko: The Flying Beast' AND h.park = 'Salitre Magico' AND ((c.name = 'Zombie Ride' AND c.park = 'Bosque Magico') OR c.id = h.id)) OR (h.name = 'Rallus' AND h.park = 'Salitre Magico' AND ((c.name = 'Tornado' AND c.park = 'Bosque Magico') OR (c.name = 'Wervelwind' AND c.park = 'Bobbejaanland') OR c.id = h.id));
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '458') FROM coasters h WHERE h.park = 'Salitre Magico' AND h.name IN ('Drakko: The Flying Beast', 'Rallus') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"458"%' AND json_extract(a.detail, '$.ride') = h.id);
-- Wervelwind's blank stats/model from the ride's other rows (what 223 does), and Zombie
-- Ride into Sky Rocket IIs (216).
UPDATE coasters SET model = COALESCE(model, 'Vekoma MK-1200'), h = COALESCE(h, 64), s = COALESCE(s, 37.3), l = COALESCE(l, 1148.3), inv = COALESCE(inv, 2) WHERE name = 'Wervelwind' AND park = 'Bobbejaanland';
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c JOIN clone_groups g ON g.name = 'Sky Rocket IIs' WHERE c.name = 'Zombie Ride' AND c.park = 'Bosque Magico' AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
