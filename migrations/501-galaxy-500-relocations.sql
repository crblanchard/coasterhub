-- One SDC Galaxi, five parks (Carter's RCDB screenshot, 2026-12-21: "want to
-- get all five of these parks in"; Coasterpedia "Galaxy 500 Coaster" agrees):
--   Super Screamer, Adventureland (Iowa), 1976-1999 (replaced by Inverter)
--   Screaming Mummy, Splash Kingdom Waterpark (Redlands, CA), 2000-2006
--   1970 Galaxy Rip Tide Coaster, Swampy Jack's Wongo Adventure, 2014-06-27 to 2015
--   Galaxy 500, Hydro Adventures, 2016-07-07 to 2018            (already here)
--   Galaxy 500 Coaster, Cedar Valley's Wild Frontier, 2021-07-10 to 2024 (home)
-- The Rip Tide row sat at Miracle Strip Amusement Park, the old 1963-2004
-- park; it ran at Miracle Strip at Pier Park, which is Swampy Jack's now
-- (RCDB lists Swampy Jack's; Coasterpedia's pin is Pier Park), so it moves.
-- Splash Kingdom Waterpark is new (Coasterpedia's coordinates).

INSERT INTO parks (name, lat, lon, region, travel)
SELECT 'Splash Kingdom Waterpark', 34.069076, -117.227549, 'California, US', 0
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Splash Kingdom Waterpark');

UPDATE coasters SET park = 'Swampy Jack''s Wongo Adventure'
WHERE name = '1970 Galaxy Rip Tide Coaster' AND park = 'Miracle Strip Amusement Park';

INSERT INTO activity (at, actor, kind, subject, n, detail)
SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_edited', name, NULL,
  json_object('id', id, 'fields', json_array('park'), 'from', 'Miracle Strip Amusement Park', 'park', 'Swampy Jack''s Wongo Adventure', 'via', 'sql')
FROM coasters WHERE name = '1970 Galaxy Rip Tide Coaster' AND park = 'Swampy Jack''s Wongo Adventure'
  AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_edited' AND json_extract(a.detail, '$.id') = coasters.id AND a.detail LIKE '%Swampy Jack%');

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Super Screamer','Adventureland (Iowa)','Steel','SDC','SDC Galaxi',55.0,NULL,1700.0,0,NULL,1976,'1976','year','1999','year',1),
 ('Screaming Mummy','Splash Kingdom Waterpark','Steel','SDC','SDC Galaxi',55.0,NULL,1700.0,0,NULL,2000,'2000','year','2006','year',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE ((c.name = 'Super Screamer' AND c.park = 'Adventureland (Iowa)') OR (c.name = 'Screaming Mummy' AND c.park = 'Splash Kingdom Waterpark')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;

INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h
WHERE h.name = 'Galaxy 500 Coaster' AND h.park = 'Cedar Valley''s Wild Frontier Fun Park'
  AND ((c.name = 'Super Screamer' AND c.park = 'Adventureland (Iowa)') OR (c.name = 'Screaming Mummy' AND c.park = 'Splash Kingdom Waterpark'));

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '501') FROM coasters h WHERE h.name = 'Galaxy 500 Coaster' AND h.park = 'Cedar Valley''s Wild Frontier Fun Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"501"%' AND json_extract(a.detail, '$.ride') = h.id);

-- SDC Galaxi is a category: the two new rows join it (216 does this for every ride whose model is a category).
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, m.group_id FROM coasters c, clone_members m, coasters h
WHERE h.name = 'Galaxy 500 Coaster' AND h.park = 'Cedar Valley''s Wild Frontier Fun Park' AND m.coaster = h.id
  AND ((c.name = 'Super Screamer' AND c.park = 'Adventureland (Iowa)') OR (c.name = 'Screaming Mummy' AND c.park = 'Splash Kingdom Waterpark'));

-- At Hydro Adventures it was "Galaxy 500" (RCDB and Coasterpedia), not "Galaxy
-- 500 Coaster" (Carter, 2026-12-21, after a brief revert: "you're right it
-- should not have coaster at hydro").
UPDATE coasters SET name = 'Galaxy 500' WHERE name = 'Galaxy 500 Coaster' AND park = 'Hydro Adventures';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Galaxy 500', NULL, json_object('id', id, 'from', 'Galaxy 500 Coaster', 'park', 'Hydro Adventures', 'via', 'sql') FROM coasters WHERE name = 'Galaxy 500' AND park = 'Hydro Adventures' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_renamed' AND json_extract(a.detail, '$.id') = coasters.id AND json_extract(a.detail, '$.from') = 'Galaxy 500 Coaster');
