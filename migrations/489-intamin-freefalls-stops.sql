-- 489, Carter 2026-12-14, from Coasterpedia's Intamin Freefall product page (screenshot):
-- "wait on copying height/speed because they vary but add these to other parks. i'll
-- check what's been relocated". Every stop as its own row under the name it had there,
-- Intamin / Intamin FreeFall, inv 0, no stats; NOT linked as relocations yet (Carter
-- checking). Rough dates: "1980s" -> 1980; a closing with no date -> '?'/unknown.
-- Sea Train Land (Yokohama Dreamland's Free Fall's first stop, 1995-07 to 1998) is not
-- on the site: noted in missing-parks.md.
UPDATE coasters SET yr = 2010, opened = '2010', openedPrec = 'year' WHERE name = 'Demon Drop' AND park = 'Dorney Park' AND opened IS NULL;
UPDATE coasters SET yr = 1995, opened = '1995', openedPrec = 'year' WHERE name = 'Free Fall' AND park = 'Nagashima Spaland' AND opened IS NULL;
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Demon Drop','Cedar Point','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1983,'1983','year','2009','year',1),
  ('Elevador','Beto Carrero World','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1997,'1997','year','2017','year',1),
  ('The Edge','California''s Great America','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1983,'1983','year','1995','year',1),
  ('Free Fall','Six Flags Over Georgia','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1983,'1983','year','2006','year',1),
  ('Free Fall','Space World','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1992,'1992','year','?','unknown',1),
  ('Freefall','Rusutsu Resort','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1987,'1987','year',NULL,NULL,1),
  ('Freefall','Six Flags Magic Mountain','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1982,'1982','year','2007','year',1),
  ('The Daring Drop of Doom','Galaxyland','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1980,'1980','year','2001','year',1),
  ('Mr. Hyde''s Nasty Fall','Geauga Lake','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1997,'1997','year','2005','year',1),
  ('Freefall','Rocky Point Park','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1988,'1988','year','1995','year',1),
  ('The Edge','Six Flags Great America','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1983,'1983','year','1986','year',1),
  ('SkyScreamer','Six Flags AstroWorld','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1983,'1983','year','1997','year',1),
  ('Stuntman''s Freefall','Six Flags Great Adventure','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1983,'1983','year','2006','year',1),
  ('Wildcatter','Six Flags Over Texas','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1982,'1982','year','2007','year',1),
  ('Free Fall','Tokyo Summerland','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1986,'1986','year','2019','year',1),
  ('Free Fall','Yokohama Dreamland','Steel','Intamin','Intamin FreeFall',NULL,NULL,NULL,0,NULL,1999,'1999-04','month','2002-02','month',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.model = 'Intamin FreeFall' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) AND c.park <> 'Dorney Park' AND c.park <> 'Nagashima Spaland' AND c.park <> 'Movieland Park';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', 'Intamin FreeFalls', (SELECT COUNT(*) FROM coasters c WHERE c.model = 'Intamin FreeFall' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id)), json_object('made', 0, 'via', '489') WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'clone_set' AND detail LIKE '%"via":"489"%');
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE g.name = 'Intamin FreeFalls' AND c.model = 'Intamin FreeFall' AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);

-- Carter: "these are more coasterpedia make sure they're pulled properly???" They were
-- never pulled: Coasterpedia files them under "Infobox ride", and coasterpedia-pull.py
-- only took "Infobox roller coaster" pages. The pull now also takes ride pages whose
-- product is Free Fall (Intamin product) (RIDE_PRODUCTS). Each page's match to our row
-- is approved here so the next refresh links it rather than offering it as new.
INSERT INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at)
SELECT 'match', 'coasterpedia', v.column1, c.id, 'approve', 'Intamin Freefall stops (489)', NULL, strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM (VALUES ('Demon Drop','Demon Drop','Dorney Park'),('Elevador','Elevador','Beto Carrero World'),('Freefall (Six Flags Magic Mountain)','Freefall','Six Flags Magic Mountain'),('Free Fall (Six Flags Over Georgia)','Free Fall','Six Flags Over Georgia'),('Hollywood Tower','Hollywood Tower','Movieland Park'),('Mr. Hyde''s Nasty Fall','Mr. Hyde''s Nasty Fall','Geauga Lake'),('SkyScreamer (Six Flags AstroWorld)','SkyScreamer','Six Flags AstroWorld'),('Wildcatter','Wildcatter','Six Flags Over Texas'),('Stuntman''s Freefall','Stuntman''s Freefall','Six Flags Great Adventure'),('Free Fall (Nagashima Spa Land)','Free Fall','Nagashima Spaland'),('Freefall (Rusutsu Resort)','Freefall','Rusutsu Resort'),('Free Fall (Space World)','Free Fall','Space World')) v
JOIN coasters c ON c.name = v.column2 AND c.park = v.column3
WHERE NOT EXISTS (SELECT 1 FROM open_reviews o WHERE o.kind = 'match' AND o.source = 'coasterpedia' AND o.ref = v.column1 AND o.coaster_id = c.id);
