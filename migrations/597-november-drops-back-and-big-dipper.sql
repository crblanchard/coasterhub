-- 597: two asks from Carter, 2026-12-24.
-- (A) "Yes add them back": coasters the November 2026 switch dropped (no open source, no riders), from coasters_rcdb_backup. 27 go in.
--     NOT re-added, because the ride is on the site under another name or park: Celebration City's Flying Dragon Wagon and Zyklon (at Branson USA),
--     Hansa-Park Seeschlange (Legoland Sierksdorf), Wild Adventures Fiesta Express (Swampwater Snake), Fun Way Serpent (Kokomo's), Brean Crazy Loop
--     (Bulldog Coaster), Drayton Buffalo Coaster (Jormungandr), Lightwater Little Dipper (Caterpillar), Harbour Park Caterpillar (Ocean Coaster), and
--     probably Adventureland (New York) Roller Coaster (Little Dipper, same maker). Crealy Shark Trip has no dates and no source: left out.
-- (B) Michigan's Adventure Big Dipper (1851) is Woodstock Express (794): moved within the park and renamed in 2020-21 (Coasterpedia). Carter: "we should
--     still show as one ride". Nobody's ride is deleted: every one moves over. Archived first.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 597 Big Dipper into Woodstock Express', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id IN (794, 1851)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 597 Big Dipper into Woodstock Express');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM coasters f JOIN coasters t ON t.id = 794 AND t.name = 'Woodstock Express' WHERE f.id = 1851 AND f.name = 'Big Dipper' AND f.park = t.park;
UPDATE rides SET coaster_id = 794 WHERE coaster_id = 1851;
UPDATE OR IGNORE rankings SET coaster_id = 794 WHERE coaster_id = 1851;
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (794, 'Big Dipper', 'merge', date('now'));
UPDATE OR IGNORE open_links SET coaster_id = 794 WHERE coaster_id = 1851;
UPDATE OR IGNORE open_matches SET coaster_id = 794 WHERE coaster_id = 1851;
DELETE FROM coaster_sources WHERE coaster_id = 1851;
DELETE FROM same_ride WHERE coaster IN (794, 1851) AND ride = 794;
DELETE FROM coasters WHERE id = 1851 AND name = 'Big Dipper' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
INSERT INTO parks (name, lat, lon, region, travel, city) SELECT v.* FROM (VALUES ('Habtoorland', 33.85, 35.54, 'Lebanon', 0, NULL), ('Noble Park Funland', 37.0865679, -88.6384804, 'Kentucky, US', 0, 'Paducah'), ('Qingdao International Beer City', 36.087, 120.47, 'China', 0, 'Qingdao'), ('Kiwanis Kiddieland', 37.3123, -120.4855, 'California, US', 0, 'Merced'), ('Fun City (Estes Park)', 40.371469, -105.524975, 'Colorado, US', 0, 'Estes Park'), ('Rocky Mountain Pumpkin Ranch', 40.203804, -105.141123, 'Colorado, US', 0, 'Longmont'), ('Sommerland Syd', 54.963, 9.18083, 'Denmark', 0, 'Tinglev'), ('City Park (Pueblo)', 38.26546, -104.658246, 'Colorado, US', 0, 'Pueblo')) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);
UPDATE coasters SET name = 'Vikingo (Left)' WHERE name = 'Vikingo' AND park = 'Parque de Atracciones de Montjuic';
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT MAX((SELECT MAX(id) FROM coasters), (SELECT COALESCE(MAX(json_extract(detail, '$.id')), 0) FROM activity WHERE kind = 'coaster_added')) + ROW_NUMBER() OVER (), v.*, 1 FROM (VALUES
 ('Wildcat (Old)','Cedar Point','Steel','Schwarzkopf','Schwarzkopf Wildcat',NULL,NULL,NULL,0,NULL,1970,'1970-05-23','day','1978','year'),
 ('Der Flitzer','Adventureland (Iowa)','Steel','Zierer','Zierer Flitzer',NULL,NULL,NULL,0,NULL,1974,'1974','year','1990','year'),
 ('Dragon Wagon','Adventureland (New York)','Steel','Wisdom Rides','Wisdom Dragon Wagon',NULL,NULL,NULL,0,NULL,1996,'1996','year','2000','year'),
 ('Wild Mouse (Old)','Beech Bend','Steel','B. A. Schiff & Associates','Schiff Wild Mouse',45,NULL,1382,0,NULL,1958,'1958-04','month','1971','year'),
 ('Londonderry Express','Lotte World Adventure','Steel','Vekoma','Vekoma MK-900',NULL,NULL,1000.7,0,NULL,1989,'1989','year','2002','year'),
 ('Pony Express','Jerudong Park Playground','Steel','Zamperla','Zamperla Powered',NULL,NULL,1797.9,0,NULL,1995,'1995','year','2006','year'),
 ('Magic Dragon','ZooTampa at Lowry Park','Steel','Allan Herschell','Allan Herschell Little Dipper',NULL,NULL,NULL,0,NULL,1960,'1960-08','month','1987','year'),
 ('Dragon Wagon','ZooTampa at Lowry Park','Steel','Wisdom Rides','Wisdom Dragon Wagon',NULL,NULL,NULL,0,NULL,1996,'1996','year','1996','year'),
 ('Gusano Loco','Salitre Magico','Steel',NULL,'Wacky Worm',NULL,NULL,NULL,0,NULL,2001,'2001','year',NULL,NULL),
 ('Montaña Rusa','Salitre Magico','Steel','Meisho',NULL,NULL,NULL,NULL,0,NULL,1975,'1975','year','2000','year'),
 ('Wilde Maus (2012)','Freizeit-Land Geiselwind','Steel','Maurer Rides','Maurer Wild Mouse',49.2,31.1,1197.5,0,NULL,2012,'2012-04-06','day','2013-09-11','day'),
 ('Dragon Ride (Old)','Live Oak Canyon Farm','Steel','Wisdom Rides','Wisdom Dragon Wagon',NULL,NULL,NULL,0,NULL,2021,'2021','year','2022','year'),
 ('Mini Montaña Rusa','Parque de Atracciones de Montjuic','Steel',NULL,'Kiddie',NULL,NULL,NULL,0,NULL,1966,'1966','year','1998','year'),
 ('Montaña Rusa','Parque de Atracciones de Montjuic','Wood',NULL,NULL,NULL,NULL,NULL,0,NULL,1966,'1966','year','1972','year'),
 ('Vikingo (Right)','Parque de Atracciones de Montjuic','Steel','Robles Bouso Atracciones',NULL,NULL,NULL,NULL,0,NULL,1987,'1987','year','1998','year'),
 ('Colossus','Habtoorland','Steel','Vekoma','Vekoma Boomerang',116.5,47,935,3,108,2004,'2004-12-23','day','2011','year'),
 ('Mighty Worm','Habtoorland','Steel','Pinfari','Wacky Worm',NULL,NULL,NULL,0,NULL,2004,'2004-12-23','day','2011','year'),
 ('Twister','Habtoorland','Steel','Maurer Rides','Maurer Spinner',52.5,NULL,1525.6,0,NULL,2004,'2004-12-23','day','2011','year'),
 ('Jet Star','Noble Park Funland','Steel','Schwarzkopf','Schwarzkopf Jet Star',44.3,31.1,1765.1,0,NULL,1985,'1985','year','1986','year'),
 ('Galaxi','Noble Park Funland','Steel','SDC','SDC Galaxi',45,NULL,1919,0,110,1987,'1987','year','1988','year'),
 ('Boomerang','Qingdao International Beer City','Steel','Vekoma','Vekoma Boomerang',116.5,47,935,3,108,1998,'1998-07','month','2010','year'),
 ('Unknown','Qingdao International Beer City','Steel','Vekoma','Vekoma Junior Coaster',42.7,28.5,1099.1,0,66,1998,'1998-07','month','2010','year'),
 ('Go-Gator','Kiwanis Kiddieland','Steel','Wisdom Rides','Wisdom Go Gator',NULL,NULL,NULL,0,NULL,2008,'2008','year',NULL,NULL),
 ('Gold Rush','Fun City (Estes Park)','Steel','SBF Visa','SBF Visa Spinner',NULL,NULL,NULL,0,NULL,2025,'2025-06-27','day',NULL,NULL),
 ('Dragon Coaster','Rocky Mountain Pumpkin Ranch','Steel','Wisdom Rides','Wisdom Dragon Wagon',NULL,NULL,NULL,0,NULL,2014,'2014','year',NULL,NULL),
 ('Wilde Maus','Sommerland Syd','Steel','MACK Rides','MACK Wild Mouse',45.9,28,1213.9,0,110,2010,'2010-06-25','day','2010-09-12','day'),
 ('Roller Coaster','City Park (Pueblo)','Steel','Molina & Son''s','Kiddie',NULL,NULL,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.id > 7368 AND c.id <= 7395 AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Roller Coaster', 'rcdb', date('now') FROM coasters WHERE name = 'Magic Dragon' AND park = 'ZooTampa at Lowry Park';
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, v.column3 FROM (VALUES ('Wildcat (Old)','Cedar Point',2001), ('Grand Canyon Express','Siam Park City',4543), ('Pony Express','Jerudong Park Playground',4543), ('Jet Star','Noble Park Funland',1807), ('Galaxi','Noble Park Funland',1808), ('Wilde Maus','Sommerland Syd',1570), ('Wilde Maus','Freizeit-Land Geiselwind',1570)) v JOIN coasters c ON c.name = v.column1 AND c.park = v.column2;
INSERT INTO activity (at, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride WHERE ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '597') FROM coasters h WHERE h.id IN (2001, 4543, 1807, 1808, 1570) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.id > 10610 AND a.detail LIKE '%"via":"597"%');
UPDATE coasters SET h = COALESCE(h, (SELECT h FROM coasters o WHERE o.id = 2001)), s = COALESCE(s, (SELECT s FROM coasters o WHERE o.id = 2001)), l = COALESCE(l, (SELECT l FROM coasters o WHERE o.id = 2001)), dur = COALESCE(dur, (SELECT dur FROM coasters o WHERE o.id = 2001)) WHERE name = 'Wildcat (Old)' AND park = 'Cedar Point';
