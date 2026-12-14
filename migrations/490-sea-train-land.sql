-- 490, Carter 2026-12-14 (RCDB screenshot): Sea Train Land (Minato-ku, Nagoya), with
-- "one more coaster": Family Coaster, Zamperla Family Gravity Coaster (Gravity 80STD),
-- operating since 2009-09-19, 262.5 ft long, 13 ft, 0 inv, 0:42; relocated from
-- Expoland's Family Coaster (4808, 2003-2007), linked here with Sea Train Land's
-- running row as the home. Also the Intamin Free Fall that stood here 1995-07 to
-- 1998 before Yokohama Dreamland (489's row; Coasterpedia's Freefall list), linked
-- the same way (Yokohama Dreamland's is the later stop, the home).
-- Pin ESTIMATED at Nagoya Port's Garden Pier (missing-parks.md).
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Sea Train Land', 35.0897, 136.8800, 'Japan', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Sea Train Land');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Family Coaster','Sea Train Land','Steel','Zamperla','Zamperla Family Gravity Coaster',13,NULL,262.5,0,42,2009,'2009-09-19','day',NULL,NULL,1),
  ('Free Fall','Sea Train Land','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1995,'1995-07','month','1998','year',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park = 'Sea Train Land' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE ((c.park = 'Expoland' AND c.name = 'Family Coaster') OR c.id = h.id) AND h.park = 'Sea Train Land' AND h.name = 'Family Coaster';
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE ((c.park = 'Sea Train Land' AND c.name = 'Free Fall') OR c.id = h.id) AND h.park = 'Yokohama Dreamland' AND h.name = 'Free Fall';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '490') FROM coasters h WHERE ((h.park = 'Sea Train Land' AND h.name = 'Family Coaster') OR (h.park = 'Yokohama Dreamland' AND h.name = 'Free Fall')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND json_extract(a.detail, '$.ride') = h.id AND a.detail LIKE '%"via":"490"%');
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c JOIN clone_groups g ON (g.name = 'Intamin FreeFalls' AND c.model = 'Intamin FreeFall') OR (g.name = 'Zamperla Family Gravity Coasters' AND c.model = 'Zamperla Family Gravity Coaster') WHERE c.park = 'Sea Train Land';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', g.name, 1, json_object('made', 0, 'via', '490') FROM clone_groups g WHERE g.name IN ('Intamin FreeFalls', 'Zamperla Family Gravity Coasters') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'clone_set' AND a.subject = g.name AND a.detail LIKE '%"via":"490"%');
-- Expoland's Family Coaster takes the ride's maker, model and stats (as 223 would).
UPDATE coasters SET manu = COALESCE(manu, 'Zamperla'), model = COALESCE(model, 'Zamperla Family Gravity Coaster'), h = COALESCE(h, 13), l = COALESCE(l, 262.5), inv = COALESCE(inv, 0), dur = COALESCE(dur, 42) WHERE id = 4808 AND park = 'Expoland' AND name = 'Family Coaster';
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT 4808, id FROM clone_groups WHERE name = 'Zamperla Family Gravity Coasters';

-- Carter, same day: "orochi is monster at walygator". Expoland's Orochi (4810, B&M,
-- 1996-2007) moved to Walygator Grand Est as Monster (882, 2010-), the home. Orochi
-- takes Monster's model and stats (inv, h, s, l), dates its own.
INSERT OR IGNORE INTO same_ride (coaster, ride) VALUES (4810, 882), (882, 882);
UPDATE coasters SET model = COALESCE(model, 'B&M Invert'), h = COALESCE(h, 131.2), s = COALESCE(s, 55.9), l = COALESCE(l, 3937), inv = COALESCE(inv, 6) WHERE id = 4810 AND name = 'Orochi' AND park = 'Expoland';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '490b') FROM coasters h WHERE h.id = 882 AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND json_extract(a.detail, '$.ride') = 882 AND a.detail LIKE '%"via":"490b"%');
