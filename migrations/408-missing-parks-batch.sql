-- 408: working through missing-parks.md (Carter, 2026-12-10: "add all of that please").
-- Sources: Coasterpedia park tables and ride infoboxes (tools/open-data/coasterpedia),
-- the Vekoma / Intamin / Zierer model tables on en/de Wikipedia, Carter's RCDB
-- screenshots of 2026-11-05 (which named the relocation stops), and Brazilian press
-- for Ita Park (fixed site in Belo Horizonte from 2016, Looping Star 2016-2018) and
-- Playland Osasco (Shopping União de Osasco; Dragon still listed there).
--
-- New parks (pins marked * are estimates, listed in missing-parks.md):
--   Legoland Dubai                 Dragon (Zierer Force, Nov 2016), Dragon's Apprentice
--                                  (Zamperla 92m family coaster, 31 Oct 2016)
--   Wet'n'Wild Gold Coast          Surfrider (Intamin half pipe, 2007-2020), now
--                                  Movie World's Flash: Speed Force
--   Luna Park Glenelg              Big Dipper (wooden, 1930-1935), moved to Luna Park
--                                  Sydney, where it ran 1935-1979; that row was missing
--                                  too and goes in as "Big Dipper (Old)"
--   Playland Osasco *              Dragon (Zamperla powered), from Playcenter (2009);
--                                  reopened 2010 per a Playcenter fan site
--   Ita Park *                     Looping Star 2016-2018, between Playcenter and Tivoli Park
--   Tivoli Karolinelund *          (Aalborg, closed after 2010) Boomerang, Loopen and
--                                  Kålormen, all now at Family Fun (Duhok). Opening years
--                                  conflict (Vekoma list 1985, Boomerang article 2005), so NULL.
--   Saginaw County Fairgrounds *   Zyklon after Branson USA (2001), dates unknown
--   Keller's Flea Market *         Sea Serpent (Savannah GA), Jolly Roger's, dates unknown
-- Rows added at parks already here: Walibi Belgium's Grand 8 (Pinfari Z47, 1975-1983,
-- then Walibi Rhône-Alpes' Le Grand Huit), Drievliet's Xtreme (Maurer spinner,
-- 2004-2006, then Dixie Landin' and Trans Studio Cibubur's Alien Taxi).
-- The Zyklon group: Hamel's Park Thunderail (1978-99) -> Branson USA Zyklon (2000-01)
-- -> Saginaw -> Fun-Plex Big Ohhhh! (2007-17) -> Lakeside's Coaster (2023-), home Lakeside.
-- Fun-Plex (Omaha) had no pin; given one at 7003 Q St (estimate).
-- Kernie's Familienpark (= Wunderland Kalkar, already here): its Achterbahn gets model
-- Zamperla Powered (Coasterpedia: class powered).
-- Left for Carter: Mundo Aventura (sources disagree on its coasters), International
-- Dream Exchange Fair (no location), Jester FEC, Wild Willy's, Zao Island, the Sydney
-- Showground, Movie Park's Black Hole / Marienkäferbahn, Adventure Island's Tidal Wave,
-- M&D's Cobra / Express.

INSERT INTO parks (name, lat, lon, region, travel) SELECT v.* FROM (VALUES
  ('Legoland Dubai', 24.9186, 55.0120, 'United Arab Emirates', 0),
  ('Wet''n''Wild Gold Coast', -27.91457, 153.31828, 'Australia', 0),
  ('Luna Park Glenelg', -34.9792, 138.5110, 'Australia', 0),
  ('Playland Osasco', -23.5371, -46.7726, 'Brazil', 0),
  ('Ita Park', -19.9370, -44.0280, 'Brazil', 0),
  ('Tivoli Karolinelund', 57.0436, 9.9277, 'Denmark', 0),
  ('Saginaw County Fairgrounds', 43.4090, -83.9070, 'Michigan, US', 0),
  ('Keller''s Flea Market', 32.0213, -81.1830, 'Georgia, US', 0)
) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);

UPDATE parks SET lat = 41.2052, lon = -96.0150 WHERE name = 'Fun-Plex' AND lat IS NULL;

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Dragon', 'Legoland Dubai', 'Steel', 'Zierer', 'Zierer Force', 52.5, 37.3, NULL, 0, NULL, 2016, '2016-11', 'month', NULL, NULL, 1),
  ('Dragon''s Apprentice', 'Legoland Dubai', 'Steel', 'Zamperla', 'Zamperla Family Gravity Coaster', NULL, NULL, NULL, 0, NULL, 2016, '2016-10-31', 'day', NULL, NULL, 1),
  ('Surfrider', 'Wet''n''Wild Gold Coast', 'Steel', 'Intamin', 'Intamin Half Pipe', NULL, NULL, NULL, 0, NULL, 2007, '2007', 'year', '2020', 'year', 1),
  ('Big Dipper', 'Luna Park Glenelg', 'Wood', NULL, 'Wood', NULL, NULL, NULL, 0, NULL, 1930, '1930', 'year', '1935', 'year', 1),
  ('Big Dipper (Old)', 'Luna Park (Sydney)', 'Wood', NULL, 'Wood', NULL, NULL, NULL, 0, NULL, 1935, '1935', 'year', '1979', 'year', 1),
  ('Dragon', 'Playland Osasco', 'Steel', 'Zamperla', 'Zamperla Powered', NULL, NULL, NULL, 0, NULL, 2010, '2010', 'year', NULL, NULL, 1),
  ('Looping Star', 'Ita Park', 'Steel', 'Schwarzkopf', 'Schwarzkopf Looping Star', NULL, NULL, NULL, 1, NULL, 2016, '2016', 'year', '2018', 'year', 1),
  ('Boomerang', 'Tivoli Karolinelund', 'Steel', 'Vekoma', 'Vekoma Boomerang', NULL, NULL, NULL, 3, NULL, NULL, NULL, NULL, '2010', 'year', 1),
  ('Loopen', 'Tivoli Karolinelund', 'Steel', 'Pinfari', 'Pinfari Zyklon', NULL, NULL, NULL, 1, NULL, NULL, NULL, NULL, '2010', 'year', 1),
  ('Kålormen', 'Tivoli Karolinelund', 'Steel', 'Pinfari', 'Wacky Worm', NULL, NULL, NULL, 0, NULL, NULL, NULL, NULL, '2010', 'year', 1),
  ('Zyklon', 'Saginaw County Fairgrounds', 'Steel', 'Pinfari', 'Pinfari Zyklon', NULL, NULL, NULL, 0, NULL, NULL, NULL, NULL, '?', 'unknown', 1),
  ('Sea Serpent', 'Keller''s Flea Market', 'Steel', 'E&F Miler Industries', 'Kiddie', NULL, NULL, NULL, 0, NULL, NULL, NULL, NULL, '?', 'unknown', 1),
  ('Grand 8', 'Walibi Belgium', 'Steel', 'Pinfari', 'Pinfari Zyklon', NULL, NULL, NULL, 0, NULL, 1975, '1975', 'year', '1983', 'year', 1),
  ('Xtreme', 'Drievliet', 'Steel', 'Maurer Rides', 'Maurer Spinner', NULL, NULL, NULL, 0, NULL, 2004, '2004', 'year', '2006', 'year', 1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE (c.park IN ('Legoland Dubai', 'Wet''n''Wild Gold Coast', 'Luna Park Glenelg', 'Playland Osasco', 'Ita Park', 'Tivoli Karolinelund', 'Saginaw County Fairgrounds', 'Keller''s Flea Market') OR (c.park = 'Luna Park (Sydney)' AND c.name = 'Big Dipper (Old)') OR (c.park = 'Walibi Belgium' AND c.name = 'Grand 8') OR (c.park = 'Drievliet' AND c.name = 'Xtreme')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);

INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Big Ohhhh!', 'rcdb', date('now') FROM coasters WHERE park = 'Lakeside Amusement Park' AND name = 'Coaster' AND manu = 'Pinfari';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Surfrider', 'rcdb', date('now') FROM coasters WHERE park = 'Warner Bros. Movie World' AND name = 'Flash: Speed Force';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Xtreme', 'rcdb', date('now') FROM coasters WHERE park = 'Trans Studio Cibubur' AND name = 'Alien Taxi';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Grand 8', 'rcdb', date('now') FROM coasters WHERE park = 'Walibi Rhône-Alpes' AND name = 'Le Grand Huit';

UPDATE coasters SET model = 'Zamperla Powered' WHERE park = 'Kernie''s Familienpark' AND name = 'Achterbahn' AND model IS NULL;
UPDATE coasters SET model = 'Pinfari Zyklon' WHERE ((park = 'Fun-Plex' AND name = 'Big Ohhhh!') OR (park = 'Hamel''s Park' AND name = 'Thunderail')) AND manu = 'Pinfari' AND model IS NULL;

-- Playcenter's Dragon group moves its home to the Osasco row (running now).
UPDATE same_ride SET ride = (SELECT id FROM coasters WHERE park = 'Playland Osasco' AND name = 'Dragon') WHERE ride = (SELECT id FROM coasters WHERE park = 'Playcenter São Paulo' AND name = 'Dragon');

-- Links: (member park, member name, home park, home name).
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM (VALUES
  ('Wet''n''Wild Gold Coast', 'Surfrider', 'Warner Bros. Movie World', 'Flash: Speed Force'),
  ('Warner Bros. Movie World', 'Flash: Speed Force', 'Warner Bros. Movie World', 'Flash: Speed Force'),
  ('Luna Park Glenelg', 'Big Dipper', 'Luna Park (Sydney)', 'Big Dipper (Old)'),
  ('Luna Park (Sydney)', 'Big Dipper (Old)', 'Luna Park (Sydney)', 'Big Dipper (Old)'),
  ('Playland Osasco', 'Dragon', 'Playland Osasco', 'Dragon'),
  ('Playcenter São Paulo', 'Dragon', 'Playland Osasco', 'Dragon'),
  ('Ita Park', 'Looping Star', 'Tivoli Park', 'Looping Star'),
  ('Tivoli Karolinelund', 'Boomerang', 'Family Fun', 'Boomerang'),
  ('Family Fun', 'Boomerang', 'Family Fun', 'Boomerang'),
  ('Tivoli Karolinelund', 'Loopen', 'Family Fun', 'Looping'),
  ('Family Fun', 'Looping', 'Family Fun', 'Looping'),
  ('Tivoli Karolinelund', 'Kålormen', 'Family Fun', 'Unknown'),
  ('Family Fun', 'Unknown', 'Family Fun', 'Unknown'),
  ('Hamel''s Park', 'Thunderail', 'Lakeside Amusement Park', 'Coaster'),
  ('Branson USA', 'Zyklon', 'Lakeside Amusement Park', 'Coaster'),
  ('Saginaw County Fairgrounds', 'Zyklon', 'Lakeside Amusement Park', 'Coaster'),
  ('Fun-Plex', 'Big Ohhhh!', 'Lakeside Amusement Park', 'Coaster'),
  ('Lakeside Amusement Park', 'Coaster', 'Lakeside Amusement Park', 'Coaster'),
  ('Keller''s Flea Market', 'Sea Serpent', 'Adventure Park USA', 'Tumbleweed'),
  ('Walibi Belgium', 'Grand 8', 'Walibi Rhône-Alpes', 'Le Grand Huit'),
  ('Walibi Rhône-Alpes', 'Le Grand Huit', 'Walibi Rhône-Alpes', 'Le Grand Huit'),
  ('Drievliet', 'Xtreme', 'Trans Studio Cibubur', 'Alien Taxi')
) v JOIN coasters c ON c.park = v.column1 AND c.name = v.column2 JOIN coasters h ON h.park = v.column3 AND h.name = v.column4;

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '408') FROM coasters h WHERE ((h.park = 'Warner Bros. Movie World' AND h.name = 'Flash: Speed Force') OR (h.park = 'Luna Park (Sydney)' AND h.name = 'Big Dipper (Old)') OR (h.park = 'Playland Osasco' AND h.name = 'Dragon') OR (h.park = 'Tivoli Park' AND h.name = 'Looping Star') OR (h.park = 'Family Fun' AND h.name IN ('Boomerang', 'Looping', 'Unknown')) OR (h.park = 'Lakeside Amusement Park' AND h.name = 'Coaster') OR (h.park = 'Adventure Park USA' AND h.name = 'Tumbleweed') OR (h.park = 'Walibi Rhône-Alpes' AND h.name = 'Le Grand Huit') OR (h.park = 'Trans Studio Cibubur' AND h.name = 'Alien Taxi')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"408"%' AND json_extract(a.detail, '$.ride') = h.id);
