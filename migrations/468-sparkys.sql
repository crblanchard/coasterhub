-- 468: all 27 Sparky's coasters, from Carter's screenshots (2026-12-14):
-- "make sure there's 27 sparky's in total including the first 'funtura' bc
-- previously called sparky's". Two were already here (Riyadh's inverted
-- Roller Coaster and a bare Spinning Coaster), so 25 new rows.
-- Parks follow Carter's "Sparky's (City)": one park per city, so Riyadh's
-- seven rides share one park (the source does not say which mall each was in).
-- Where a city has two rides of the same name the closed one gets " (Old)".
-- The two Riyadh parks (curly apostrophes) fold into "Sparky's (Riyadh)".
-- Dates: "<= 2017" is stored as 2017; an opening range "2008-2017" as its
-- first year; a closing range "2021-2024" as its last (Carter's rule).
-- Models: EOS Crazy Twister = 'EOS Spinning Coaster' (as Maranello Twist),
-- SBF MX608 = 'SBF Visa Spinner', SBF Mine Train MX601 / L&T Mini Coaster /
-- Gosetto Dragon / I.E. Mini OTTO = 'Kiddie', Zamperla Twin Helix = 'Zamperla Powered'.
-- Pins are city-level estimates except Riyadh (kept), Ta'if and Al Mubarraz (OSM).
UPDATE parks SET name = 'Sparky''s (Riyadh)' WHERE name = 'Sparky’s (Riyadh)' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Sparky''s (Riyadh)');
UPDATE coasters SET park = 'Sparky''s (Riyadh)' WHERE park IN ('Sparky’s (Riyadh)', 'Sparky’s');
DELETE FROM parks WHERE name = 'Sparky’s' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Sparky’s');
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Sparky''s (Riyadh)', 'Sparky’s', 'search', date('now')), ('Sparky''s (Riyadh)', 'Sparky’s (Riyadh)', 'search', date('now')), ('Funtura', 'Sparky''s (Kochi)', 'rcdb', date('now'));
UPDATE coasters SET name = 'Roller Coaster (Old)' WHERE park = 'Sparky''s (Riyadh)' AND name = 'Roller Coaster' AND manu = 'SBF Visa' AND opened = '2006';
UPDATE coasters SET type = 'Steel', manu = 'SBF Visa', model = 'SBF Visa Spinner', inv = 0, yr = 2014, opened = '2014', openedPrec = 'year' WHERE park = 'Sparky''s (Riyadh)' AND name = 'Spinning Coaster' AND manu IS NULL;
INSERT INTO parks (name, lat, lon, region, travel) SELECT v.* FROM (VALUES
 ('Funtura', 10.0271, 76.3081, 'India', 0),
 ('Sparky''s (Abu Dhabi)', 24.4539, 54.3773, 'United Arab Emirates', 0),
 ('Sparky''s (Jeddah)', 21.5433, 39.1728, 'Saudi Arabia', 0),
 ('Sparky''s (Dammam)', 26.4207, 50.0888, 'Saudi Arabia', 0),
 ('Sparky''s (Fujairah)', 25.1288, 56.3265, 'United Arab Emirates', 0),
 ('Sparky''s (Howtat Bani Tamim)', 23.5167, 46.8333, 'Saudi Arabia', 0),
 ('Sparky''s (Medina)', 24.5247, 39.5692, 'Saudi Arabia', 0),
 ('Sparky''s (Jizan)', 16.8892, 42.5511, 'Saudi Arabia', 0),
 ('Sparky''s (Al Mubarraz)', 25.3302, 49.5503, 'Saudi Arabia', 0),
 ('Sparky''s (Ta''if)', 21.2764, 40.4457, 'Saudi Arabia', 0),
 ('Sparky''s (Dawadmi)', 24.5070, 44.3920, 'Saudi Arabia', 0),
 ('Sparky''s (Ras al-Khaimah)', 25.7895, 55.9432, 'United Arab Emirates', 0),
 ('Sparky''s (Dubai)', 25.2048, 55.2708, 'United Arab Emirates', 0),
 ('Sparky''s (Abha)', 18.2164, 42.5053, 'Saudi Arabia', 0)
) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Roller Coaster','Funtura','Steel','I.E. Park',NULL,NULL,NULL,NULL,NULL,NULL,2017,'2017','year',NULL,NULL,1),
 ('Roller Coaster','Sparky''s (Riyadh)','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2008,'2008','year','2024','year',1),
 ('Dragon Coaster','Sparky''s (Riyadh)','Steel','I.E. Park',NULL,NULL,19.0,754.6,0,NULL,2017,'2017','year',NULL,NULL,1),
 ('Formula Fun','Sparky''s (Riyadh)','Steel','SBF Visa',NULL,NULL,NULL,NULL,NULL,NULL,2010,'2010','year','2026','year',1),
 ('Spinning Coaster (Old)','Sparky''s (Riyadh)','Steel','SBF Visa','SBF Visa Spinner',NULL,NULL,NULL,0,NULL,2020,'2020','year','2022','year',1),
 ('Unknown','Sparky''s (Riyadh)','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2019,'2019','year','2022','year',1),
 ('Roller Coaster','Sparky''s (Abu Dhabi)','Steel','SBF Visa',NULL,NULL,NULL,NULL,NULL,NULL,2010,'2010','year',NULL,NULL,1),
 ('Speedy Coaster','Sparky''s (Abu Dhabi)','Steel','SBF Visa','Kiddie',NULL,NULL,NULL,0,NULL,2009,'2009','year','2016','year',1),
 ('Crazy Twister','Sparky''s (Abu Dhabi)','Steel','EOS Rides','EOS Spinning Coaster',NULL,NULL,360.9,0,NULL,2011,'2011','year','2017','year',1),
 ('Roller Coaster','Sparky''s (Jeddah)','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2012,'2012','year',NULL,NULL,1),
 ('Roller Coaster (Old)','Sparky''s (Jeddah)','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2018,'2018','year','2024','year',1),
 ('Dragon Coaster','Sparky''s (Jeddah)','Steel','Gosetto','Kiddie',NULL,NULL,NULL,0,NULL,2017,'2017','year',NULL,NULL,1),
 ('Roller Coaster','Sparky''s (Dammam)','Steel','I.E. Park',NULL,59.4,40.3,1295.9,1,NULL,2014,'2014','year',NULL,NULL,1),
 ('Roller Coaster (Old)','Sparky''s (Dammam)','Steel','EOS Rides','EOS Spinning Coaster',NULL,NULL,360.9,0,NULL,2017,'2017','year','2019','year',1),
 ('Speedy Coaster','Sparky''s (Fujairah)','Steel','SBF Visa','Kiddie',NULL,NULL,NULL,0,NULL,2016,'2016','year',NULL,NULL,1),
 ('Unknown','Sparky''s (Howtat Bani Tamim)','Steel','I.E. Park','Kiddie',NULL,NULL,NULL,0,NULL,2013,'2013','year','2021','year',1),
 ('Mini R. Coaster','Sparky''s (Medina)','Steel','EOS Rides','EOS Spinning Coaster',NULL,NULL,360.9,0,NULL,2009,'2009','year',NULL,NULL,1),
 ('Unknown','Sparky''s (Jizan)','Steel','EOS Rides','EOS Spinning Coaster',NULL,NULL,360.9,0,NULL,2010,'2010','year',NULL,NULL,1),
 ('Roller Coaster','Sparky''s (Al Mubarraz)','Steel',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2014,'2014','year','2016','year',1),
 ('Roller Coaster','Sparky''s (Ta''if)','Steel','Zamperla','Zamperla Powered',NULL,NULL,NULL,0,NULL,2020,'2020','year',NULL,NULL,1),
 ('Spinning Coaster','Sparky''s (Ta''if)','Steel','Gosetto','Gosetto Spinning Coaster',NULL,NULL,NULL,0,NULL,2017,'2017-12','month',NULL,NULL,1),
 ('Gold Mine Coaster','Sparky''s (Dawadmi)','Steel','SBF Visa','Kiddie',NULL,NULL,NULL,0,NULL,2014,'2014','year',NULL,NULL,1),
 ('Speedy Coaster','Sparky''s (Ras al-Khaimah)','Steel','L&T Systems','Kiddie',NULL,NULL,NULL,0,NULL,2012,'2012-04-26','day',NULL,NULL,1),
 ('Roller Coaster','Sparky''s (Dubai)','Steel','I.E. Park',NULL,NULL,22.4,1010.5,0,100,2013,'2013-10-01','day','2019','year',1),
 ('Roller','Sparky''s (Abha)','Steel','I.E. Park',NULL,NULL,NULL,NULL,NULL,NULL,2018,'2018','year','2024','year',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE (c.park LIKE 'Sparky''s (%' OR c.park = 'Funtura') AND c.id NOT IN (3884, 5755) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Coaster', 'rcdb', date('now') FROM coasters WHERE park = 'Sparky''s (Ras al-Khaimah)' AND name = 'Speedy Coaster';
-- Relocations (home = the row running now, else the latest):
--   Riyadh Roller Coaster (2008-2024) -> Jeddah Promenade Roller Coaster (2024-)
--   Abu Dhabi Speedy Coaster (2009-2016) -> Fujairah Speedy Coaster (2016-)
--   Abu Dhabi Crazy Twister (2011-2017) -> Kingoland Maranello Twist (2023-)
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE ((c.park = 'Sparky''s (Riyadh)' AND c.name = 'Roller Coaster') OR c.id = h.id) AND h.park = 'Jeddah Promenade' AND h.name = 'Roller Coaster';
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE ((c.park = 'Sparky''s (Abu Dhabi)' AND c.name = 'Speedy Coaster') OR c.id = h.id) AND h.park = 'Sparky''s (Fujairah)' AND h.name = 'Speedy Coaster';
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE ((c.park = 'Sparky''s (Abu Dhabi)' AND c.name = 'Crazy Twister') OR c.id = h.id) AND h.park = 'Kingoland' AND h.name = 'Maranello Twist';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '468') FROM coasters h WHERE ((h.park = 'Jeddah Promenade' AND h.name = 'Roller Coaster') OR (h.park = 'Sparky''s (Fujairah)' AND h.name = 'Speedy Coaster') OR (h.park = 'Kingoland' AND h.name = 'Maranello Twist')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND json_extract(a.detail, '$.ride') = h.id AND a.detail LIKE '%"via":"468"%');
