-- 569: "Crystal palace amusement park" / "Dieppe, NB" (rider-added) becomes Crystal Palace Amusement Park, Canada, city Dieppe
-- (Carter's RCDB screenshots, 2026-12-24). A label fix, not a real rename, so no park_renamed row. Pin: Wikipedia.
-- Bullet is a Zierer Tivoli (size from Dutch Wikipedia: 7.5 m, 247 m, 39 km/h) and moved to Shining Waters as Buccaneer Bay
-- Bullet (7137, one rider). 3145 was the same ride at neighbouring Sandspit, with no rides or rankings: folded into 7137.
-- Sould Park had the same region mistake ("Leganés, Madrid"): Spain, Leganés. Its pin is ESTIMATED (Av. Gran Bretaña).
INSERT INTO parks (name, lat, lon, region, travel, city) SELECT 'Crystal Palace Amusement Park', 46.098814, -64.763095, 'Canada', 0, 'Dieppe' WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Crystal Palace Amusement Park');
UPDATE coasters SET park = 'Crystal Palace Amusement Park', model = 'Zierer Tivoli', inv = 0, h = 24.6, s = 24.2, l = 810.4 WHERE id = 7245 AND park = 'Crystal palace amusement park';
UPDATE activity SET detail = json_set(detail, '$.park', 'Crystal Palace Amusement Park') WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 7245;
DELETE FROM parks WHERE name = 'Crystal palace amusement park' AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
UPDATE coasters SET type = 'Steel', inv = 0, h = COALESCE(h, 24.6), s = COALESCE(s, 24.2), l = COALESCE(l, 810.4) WHERE id = 7137 AND name = 'Buccaneer Bay Bullet';
INSERT INTO activity (at, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'coaster_merged', t.name, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM coasters f JOIN coasters t ON t.id = 7137 AND t.name = f.name WHERE f.id = 3145 AND f.park = 'Sandspit Cavendish Beach';
UPDATE OR IGNORE open_links SET coaster_id = 7137 WHERE coaster_id = 3145;
DELETE FROM coasters WHERE id = 3145 AND name = 'Buccaneer Bay Bullet' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT id, 7137 FROM coasters WHERE id IN (7137, 7245);
INSERT INTO activity (at, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'same_ride_set', h.name, 2, json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '569') FROM coasters h WHERE h.id = 7137 AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"569"%');
UPDATE parks SET region = 'Spain', city = 'Leganés', travel = 0, lat = 40.3282, lon = -3.7653 WHERE name = 'Sould Park' AND region = 'Leganés, Madrid';
-- then 216's two statements for Zierer Tivolis
-- Swing's Safari Express (Shining Waters), Carter's next screenshot: Little Dipper, gone between 2016 and 2017 (the last named).
-- Its first home, Burlington Amusement Park PEI ("Roller Coaster"), is in missing-parks.md: not on the site, no dates.
UPDATE coasters SET model = 'Allan Herschell Little Dipper', inv = 0, closed = '2017', closedPrec = 'year' WHERE id = 6821 AND name = 'Swing''s Safari Express' AND closed IS NULL;
