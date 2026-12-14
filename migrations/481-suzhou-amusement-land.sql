-- 481: Suzhou Amusement Land (Huqiu, Suzhou), from Carter's RCDB screenshots
-- (2026-12-14). Its own RCDB park, the predecessor of Suzhou Amusement Land
-- Forest World (same district); pin copied from Forest World. Everything closed
-- by 10/31/2017. English names only.
--   Jungle Flying: Zamperla Galaxy (Small), "<= 7/30/2003" to 2015 (SBNO after,
--     not recorded). Former name Space Adventure (to 2011). No Zamperla Galaxy
--     model string exists; NULL.
--   Max Speed: Beijing Shibaolai shuttle loop, 2010 to 10/31/2017, 876 ft,
--     147.7 ft, 49.7 mph, 1 inversion, 1:40.
--   Small Whirlwind Coaster, two of them: Jinma TKC-12B "<= 2007" to "<= 1/1/2014"
--     (former name Junior Coaster) becomes "(Old)"; an unknown-maker one ran
--     during 2014. "<=" dates go in as the year named.
--   Suspended Looping Coaster: Vekoma SLC 787m extended, 2003 to 10/31/2017.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Suzhou Amusement Land', 31.326152946532474, 120.48347980639494, 'China', 0
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Suzhou Amusement Land');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Jungle Flying','Suzhou Amusement Land','Steel','Zamperla',NULL,NULL,NULL,NULL,0,NULL,2003,'2003','year','2015','year',1),
 ('Max Speed','Suzhou Amusement Land','Steel','Beijing Shibaolai Amusement Equipment',NULL,147.7,49.7,876,1,100,2010,'2010','year','2017-10-31','day',1),
 ('Small Whirlwind Coaster (Old)','Suzhou Amusement Land','Steel','Jinma Rides',NULL,NULL,NULL,NULL,0,NULL,2007,'2007','year','2014','year',1),
 ('Small Whirlwind Coaster','Suzhou Amusement Land','Steel',NULL,NULL,NULL,NULL,NULL,0,NULL,2014,'2014','year','2014','year',1),
 ('Suspended Looping Coaster','Suzhou Amusement Land','Steel','Vekoma','Vekoma Suspended Looping Coaster',101.7,44.7,2582,5,110,2003,'2003','year','2017-10-31','day',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park = 'Suzhou Amusement Land' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT c.id, v.column2, 'rcdb', date('now') FROM (VALUES ('Jungle Flying','Space Adventure'),('Small Whirlwind Coaster (Old)','Junior Coaster')) v JOIN coasters c ON c.name = v.column1 AND c.park = 'Suzhou Amusement Land' WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = c.id AND a.former_name = v.column2);
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE c.park = 'Suzhou Amusement Land' AND c.model = 'Vekoma Suspended Looping Coaster' AND g.name = 'Vekoma SLCs';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', 'Vekoma SLCs', 1, json_object('made', 0, 'via', '481') WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'clone_set' AND detail LIKE '%"via":"481"%');
