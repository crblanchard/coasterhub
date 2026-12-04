-- 330: the new coasters from the 2026-12-04 refresh (Carter: "Add the new
-- coasters"), done as the review page's Add does it (worker addOpenCoaster):
-- each coaster from its source record, its open_links / open_facts /
-- coaster_sources rows, a coaster_added activity row, and, for a Coasterpedia
-- park-table row whose ride page is another park's (open_raw k='page'), the
-- relocation link to that ride (linkMovedRide) plus a same_ride_set row.
-- Left out: the two unnamed Julianatoren rides (no name or stats to tell them
-- from the four already there) stay on the review; "Aero Flight Test Lab" (is
-- Aero Test Lab) and the enwiki Thunderbolt matched to Lunapark (is Luna Park
-- (New York)'s) are marked "leave out". Big Apple is a Pinfari Wacky Worm.
-- Re-run 223 afterwards (fills relocated rows' stats from their other stops).
CREATE TABLE IF NOT EXISTS _m330 (name TEXT, park TEXT, type TEXT, manu TEXT, model TEXT, h REAL, s REAL, l REAL, inv INTEGER, opened TEXT, closed TEXT, src TEXT, ref TEXT, home INTEGER);
INSERT INTO _m330 VALUES
 ('Big Apple','Adventure Coast Southport',NULL,'Pinfari','Wacky Worm',NULL,NULL,NULL,NULL,'1987','2009','coasterpedia','Adventure Coast Southport#Big Apple#',6229),
 ('Circus Clown','Adventure Coast Southport',NULL,'Pinfari',NULL,NULL,NULL,NULL,NULL,'2009','2010','coasterpedia','Adventure Coast Southport#Circus Clown#',2579),
 ('Crash Test','Adventure Coast Southport',NULL,'Cedeal Rides',NULL,NULL,NULL,NULL,NULL,'2019','2019','coasterpedia','Adventure Coast Southport#Crash Test',3138),
 ('Crazy Chase','Adventure Coast Southport',NULL,'B. A. Schiff & Associates',NULL,NULL,NULL,NULL,NULL,'2007','2008','coasterpedia','Adventure Coast Southport#Crazy Chase',6242),
 ('Family Ride','Adventure Coast Southport',NULL,'DAL Amusement Rides',NULL,NULL,NULL,NULL,NULL,'2011','2015','coasterpedia','Adventure Coast Southport#Family Ride',NULL),
 ('Grand Canyon','Adventure Coast Southport',NULL,'CAM Baby Kart',NULL,NULL,NULL,NULL,NULL,'2012','2023','coasterpedia','Adventure Coast Southport#Grand Canyon',6325),
 ('Happy Caterpiller','Adventure Coast Southport',NULL,'Pinfari',NULL,NULL,NULL,NULL,NULL,'2010','2010','coasterpedia','Adventure Coast Southport#Happy Caterpiller#',6328),
 ('Looping Star','Adventure Coast Southport',NULL,'Schwarzkopf',NULL,NULL,NULL,NULL,NULL,'1985','1987','coasterpedia','Adventure Coast Southport#Looping Star',3476),
 ('Mad Mouse','Adventure Coast Southport','Steel','Maxwell',NULL,NULL,NULL,NULL,0,'1983','1985','coasterpedia','Mad Mouse (Pleasureland Southport)',NULL),
 ('Storm','Adventure Coast Southport',NULL,'Pinfari',NULL,NULL,NULL,NULL,NULL,'2008','2008','coasterpedia','Adventure Coast Southport#Storm',3160),
 ('Traumatizer','Adventure Coast Southport',NULL,'Vekoma',NULL,NULL,NULL,NULL,NULL,'1999','2006','coasterpedia','Adventure Coast Southport#Traumatizer',999),
 ('Big Ohhhh!','Fun-Plex',NULL,'Pinfari',NULL,NULL,NULL,NULL,NULL,'2007','2017','coasterpedia','Fun-Plex#Big Ohhhh!',NULL),
 ('Kersplash','Washington State Fair',NULL,'E&F Miler Industries',NULL,NULL,NULL,NULL,NULL,'1995','2012','coasterpedia','Washington State Fair#Kersplash',4254),
 ('Rainier Rush','Washington State Fair','Steel','Top Fun',NULL,63,45,1775,1,'2013','2019','coasterpedia','Rainier Rush',NULL);
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, laps, yr, opened, openedPrec, closed, closedPrec) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), m.name, m.park, m.type, m.manu, m.model, m.h, m.s, m.l, m.inv, NULL, 1, CAST(m.opened AS INTEGER), m.opened, 'year', m.closed, 'year' FROM _m330 m WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.park = m.park AND lower(c.name) = lower(m.name));
INSERT OR REPLACE INTO open_links (coaster_id, source, ref, method, added) SELECT c.id, m.src, m.ref, 'added', date('now') FROM _m330 m JOIN coasters c ON c.name = m.name AND c.park = m.park;
INSERT OR REPLACE INTO open_facts (coaster_id, field, value, prec, source, ref, cites_rcdb, retrieved) SELECT c.id, f.field, f.value, f.prec, f.source, f.ref, f.cites_rcdb, date('now') FROM _m330 m JOIN coasters c ON c.name = m.name AND c.park = m.park JOIN open_record_facts f ON f.source = m.src AND f.ref = m.ref;
INSERT OR REPLACE INTO coaster_sources (coaster_id, field, source, ref) SELECT c.id, f.field, f.source, f.ref FROM _m330 m JOIN coasters c ON c.name = m.name AND c.park = m.park JOIN open_record_facts f ON f.source = m.src AND f.ref = m.ref WHERE f.field IN ('type','manu','h','s','l','inv','opened','closed');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM _m330 m JOIN coasters c ON c.name = m.name AND c.park = m.park WHERE NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT COALESCE((SELECT s.ride FROM same_ride s WHERE s.coaster = m.home), m.home), COALESCE((SELECT s.ride FROM same_ride s WHERE s.coaster = m.home), m.home) FROM _m330 m WHERE m.home IS NOT NULL;
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, COALESCE((SELECT s.ride FROM same_ride s WHERE s.coaster = m.home), m.home) FROM _m330 m JOIN coasters c ON c.name = m.name AND c.park = m.park WHERE m.home IS NOT NULL;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride x WHERE x.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', o.id, 'park', o.park, 'name', o.name)) FROM same_ride x JOIN coasters o ON o.id = x.coaster WHERE x.ride = h.id), 'via', '330') FROM coasters h WHERE h.id IN (SELECT s.ride FROM same_ride s JOIN coasters c ON c.id = s.coaster JOIN _m330 m ON c.name = m.name AND c.park = m.park);
INSERT OR REPLACE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) SELECT 'add', m.src, m.ref, 0, 'approve', m.name || ' @ ' || m.park, 'claude', strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM _m330 m;
INSERT OR REPLACE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) VALUES ('add', 'coasterpedia', 'Aero Flight Test Lab', 0, 'reject', 'Aero Flight Test Lab @ Kennedy Space Center (is Aero Test Lab)', 'claude', strftime('%Y-%m-%dT%H:%M:%fZ','now')), ('add', 'enwiki', 'Thunderbolt (2014 roller coaster)', 0, 'reject', 'Thunderbolt @ Lunapark (is Luna Park (New York)''s)', 'claude', strftime('%Y-%m-%dT%H:%M:%fZ','now'));
DROP TABLE _m330;
