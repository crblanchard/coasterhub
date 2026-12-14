-- 492, Carter 2026-12-14: "yes please link" the Intamin Freefall moves in Coasterpedia's
-- product table (489's rows). Home = the row running now, else the latest:
--   Demon Drop: Cedar Point -> Dorney Park (home)
--   The Edge (California's Great America) -> Elevador, Beto Carrero World (home)
--   The Daring Drop of Doom (Galaxyland) -> Hollywood Tower, Movieland Park (home)
--   The Edge (Six Flags Great America) -> Freefall (Rocky Point Park) -> Mr. Hyde's Nasty Fall, Geauga Lake (home)
-- Sea Train Land -> Yokohama Dreamland was linked in 490.
INSERT OR IGNORE INTO same_ride (coaster, ride)
SELECT c.id, h.id FROM (VALUES
  ('Demon Drop','Cedar Point','Demon Drop','Dorney Park'),
  ('Demon Drop','Dorney Park','Demon Drop','Dorney Park'),
  ('The Edge','California''s Great America','Elevador','Beto Carrero World'),
  ('Elevador','Beto Carrero World','Elevador','Beto Carrero World'),
  ('The Daring Drop of Doom','Galaxyland','Hollywood Tower','Movieland Park'),
  ('Hollywood Tower','Movieland Park','Hollywood Tower','Movieland Park'),
  ('The Edge','Six Flags Great America','Mr. Hyde''s Nasty Fall','Geauga Lake'),
  ('Freefall','Rocky Point Park','Mr. Hyde''s Nasty Fall','Geauga Lake'),
  ('Mr. Hyde''s Nasty Fall','Geauga Lake','Mr. Hyde''s Nasty Fall','Geauga Lake')
) v JOIN coasters c ON c.name = v.column1 AND c.park = v.column2 JOIN coasters h ON h.name = v.column3 AND h.park = v.column4;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '492') FROM coasters h WHERE ((h.name = 'Demon Drop' AND h.park = 'Dorney Park') OR (h.name = 'Elevador' AND h.park = 'Beto Carrero World') OR (h.name = 'Hollywood Tower' AND h.park = 'Movieland Park') OR (h.name = 'Mr. Hyde''s Nasty Fall' AND h.park = 'Geauga Lake')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND json_extract(a.detail, '$.ride') = h.id AND a.detail LIKE '%"via":"492"%');
