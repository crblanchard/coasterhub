-- Rick Bannister's credit list (research/bannister/) matched against the site, 2026-12-14.
-- His park pages give each ride's maker and year. Where a ride of his was 'missing' only
-- because the name differs, and exactly one unmatched coaster at the same park has the
-- same maker and opening year (and the same open/closed status), it is the same ride.
-- Carter asked for the near-certain links to be made. His name goes in as a 'search' alias
-- (findable, never shown as a former name: his names are often his own translations).
-- Generic names (Roller Coaster, Grand Huit, RC, Pomme...) and names already contained in
-- ours are left out. Matched by name + park.
INSERT INTO coaster_aliases (coaster_id, former_name, note, added)
SELECT c.id, v.column1, 'search', date('now')
FROM (VALUES
  ('MP-Xpress', 'Iron Claw', 'Movie Park Germany'),
  ('Scratch', 'Mine de Thor', 'Walygator Sud-Ouest'),
  ('Azteca', 'Azteka (2003-2020)', 'Le Pal'),
  ('Den Aller Minste', 'Dvergbanen', 'Tusenfryd'),
  ('Space Tour', 'Jungle Mouse', 'Gyeongju World'),
  ('Speedway Draft', 'Speedway Coaster', 'NASCAR SpeedPark'),
  ('Mayan Adventure', 'Mayan Roller Coaster', 'Formosan Aboriginal Culture Village'),
  ('Caterpillar Express', 'Raupen Express', 'Schwaben Park'),
  ('Die Eiserne Schlange', 'Achterbahn', 'Magic Park Verden'),
  ('Blue Moon Speed', 'Mega-Lite', 'Happy Valley (Shanghai)'),
  ('Thirteen', 'Th13teen', 'Alton Towers'),
  ('Kwansong Tancha', 'Loop Coaster', 'Mangyongdae Funfair'),
  ('Alpen Blizzard', 'Fogo do Dragão', 'Alpen Park'),
  ('Pir Döndü', 'Çilgin Mekik', 'MOİ Park'),
  ('Typhoon', 'Tajfun', 'Revolution Park'),
  ('Twisted Timbers', 'Tumblin'' Timbers', 'Land Of Make Believe')) v
JOIN coasters c ON c.name = v.column2 AND c.park = v.column3
WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases x WHERE x.coaster_id = c.id AND lower(x.former_name) = lower(v.column1));

-- Found on review: Rick's "Indiana's Lost World" (closed, 2008) is our Indy's Lost World.
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Indiana''s Lost World', 'search', date('now') FROM coasters WHERE name = 'Indy''s Lost World' AND park = 'Adventure Coast Southport' AND NOT EXISTS (SELECT 1 FROM coaster_aliases x WHERE x.coaster_id = coasters.id AND lower(x.former_name) = lower('Indiana''s Lost World'));
