-- 476: Nut Tree Park and Florida Parc, from Carter's RCDB screenshots (2026-12-14).
--
-- Nut Tree Park (Vacaville, California): Harvest Express Coaster, E&F Miler 24ft
-- Harvest Express, 10/20/2006 to 2008, 24 ft. It moved to Dixie Landin' as
-- Loco Loco (6/2010 to 6/1/2025), which stays the home row (latest stop).
-- RCDB files both as Family Coaster, so Loco Loco moves from 'Kiddie' to the
-- existing 'Miler Family Coaster' string.
--
-- Florida Parc (Brochon, France): Grand 8 TGV, Soquet powered coaster, "<= 2/2004"
-- to 2016, 656.2 ft. A "<= year" opening goes in as the year (see 382). No model.
--
-- Both pins are estimates (Wikipedia rate-limited the lookup); listed in
-- missing-parks.md.
--
-- Also from the Dixie Landin' pages: Gilbeau's Galaxi was called Galaxi there
-- 2001 to <= 2013 (alias), and Ragin' Cajun's height is 116.5 ft, not 116.4.
-- Its Hafan y Mor stop is already linked (Butlin's Pwllheli Boomerang), and
-- Xtreme is already linked to Drievliet and Alien Taxi. Gilbeau's Galaxi's
-- Fun Fair Park stop is not in the DB (missing-parks.md).
INSERT INTO parks (name, lat, lon, region, travel) SELECT v.* FROM (VALUES
 ('Nut Tree Park', 38.3633, -121.9650, 'California, US', 0),
 ('Florida Parc', 47.2380, 4.9650, 'France', 0)
) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Harvest Express Coaster','Nut Tree Park','Steel','E&F Miler Industries','Miler Family Coaster',24,NULL,NULL,0,NULL,2006,'2006-10-20','day','2008','year',1),
 ('Grand 8 TGV','Florida Parc','Steel','Soquet',NULL,NULL,NULL,656.2,0,NULL,2004,'2004','year','2016','year',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE ((c.park = 'Nut Tree Park' AND c.name = 'Harvest Express Coaster') OR (c.park = 'Florida Parc' AND c.name = 'Grand 8 TGV')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
UPDATE coasters SET model = 'Miler Family Coaster' WHERE park = 'Blue Bayou Dixie Landin''' AND name = 'Loco Loco' AND model = 'Kiddie';
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE ((c.park = 'Nut Tree Park' AND c.name = 'Harvest Express Coaster') OR c.id = h.id) AND h.park = 'Blue Bayou Dixie Landin''' AND h.name = 'Loco Loco';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '476') FROM coasters h WHERE h.park = 'Blue Bayou Dixie Landin''' AND h.name = 'Loco Loco' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND json_extract(a.detail, '$.ride') = h.id AND a.detail LIKE '%"via":"476"%');
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Galaxi', 'rcdb', strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM coasters WHERE park = 'Blue Bayou Dixie Landin''' AND name = 'Gilbeau''s Galaxi' AND NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = coasters.id AND a.former_name = 'Galaxi');
UPDATE coasters SET h = 116.5 WHERE park = 'Blue Bayou Dixie Landin''' AND name = 'Ragin'' Cajun' AND h = 116.4;
