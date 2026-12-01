-- STATUS: run on D1 2026-12-01 at Carter's ask: "Help find more US fair
-- operators and locations please!!!" then "Yes please add stuff and guess.
-- Put in as many coaster names as you can find even if there's no operating
-- years yet".
--
-- Seven operators, each a travelling show (travel = 1, no pin). Home states
-- are from their bases where a source gave one (North American Midway
-- Entertainment: Farmland, Indiana; Powers: Burgaw, NC; Thomas: Austin, TX)
-- and Carter-approved guesses otherwise (Reithoffer, Strates and Deggeller
-- winter in Florida; Amusements of America put in New Jersey).
--
-- Coasters: the operators' rides in the Coasterpedia data already imported
-- (open_items/open_raw), plus Wade Shows' two that were missing (Comet II,
-- RC-48). Models are strings the site already uses; NULL where the source
-- names no maker or a product the site has no string for. Stats only where
-- the source's numbers are plainly feet/mph (Crazy Mouse's 13/420 are metres,
-- so left blank). Fairs come from the fairs' and operators' own pages,
-- Wikipedia and Carnival Warehouse (see the session notes); Mississippi State
-- Fair is left out (two sources disagree), and independent midways (Texas,
-- Minnesota, Iowa) have no operator to tie them to.
-- Matched by name (+ park); a second run adds nothing. Re-run 216 afterwards.

INSERT INTO parks (name, lat, lon, region, travel) SELECT v.column1, NULL, NULL, v.column2, 1 FROM (VALUES
  ('North American Midway Entertainment', 'Indiana, US'),
  ('Reithoffer Shows', 'Florida, US'),
  ('Strates Shows', 'Florida, US'),
  ('Deggeller Attractions', 'Florida, US'),
  ('Powers Great American Midways', 'North Carolina, US'),
  ('Amusements of America', 'New Jersey, US'),
  ('Mighty Thomas Carnival', 'Texas, US')
) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Avalanche', 'Amusements of America', 'Steel', 'Pinfari', 'Pinfari Zyklon', NULL, NULL, NULL, 0, NULL, 1999, '1999', 'year', '2009', 'year', 1),
  ('Crazy Mouse', 'Amusements of America', 'Steel', 'Reverchon', 'Reverchon Spinner', NULL, NULL, NULL, 0, NULL, 2002, '2002', 'year', NULL, NULL, 1),
  ('Go Gator', 'Amusements of America', 'Steel', 'Wisdom Rides', 'Wisdom Go Gator', NULL, NULL, NULL, 0, NULL, NULL, NULL, NULL, NULL, NULL, 1),
  ('Flitzer', 'Deggeller Attractions', 'Steel', 'Zierer', 'Zierer Flitzer', NULL, NULL, NULL, 0, NULL, 2016, '2016', 'year', NULL, NULL, 1),
  ('Klondike', 'Deggeller Attractions', 'Steel', 'Pinfari', 'Pinfari Zyklon', 36, NULL, 1198, 1, NULL, 2019, '2019-03', 'month', NULL, NULL, 1),
  ('RipTide', 'Deggeller Attractions', 'Steel', 'SDC', 'SDC Galaxi', NULL, NULL, NULL, 0, NULL, 2009, '2009-11', 'month', NULL, NULL, 1),
  ('Galaxy', 'Reithoffer Shows', 'Steel', 'Interpark', 'Interpark Zyklon', NULL, NULL, NULL, 0, NULL, 2015, '2015-09-10', 'day', NULL, NULL, 1),
  ('Racing', 'Reithoffer Shows', 'Steel', 'Zierer', 'Zierer Flitzer', NULL, NULL, NULL, 0, NULL, 1975, '1975', 'year', NULL, NULL, 1),
  ('Wild Mouse', 'Reithoffer Shows', 'Steel', 'Zamperla', NULL, 36, NULL, 1037, 0, NULL, 2004, '2004', 'year', NULL, NULL, 1),
  ('Zyklon', 'Strates Shows', 'Steel', 'Pinfari', 'Pinfari Zyklon', NULL, NULL, NULL, 0, NULL, NULL, NULL, NULL, NULL, NULL, 1),
  ('Blitzer', 'North American Midway Entertainment', 'Steel', NULL, NULL, NULL, NULL, NULL, 0, NULL, NULL, NULL, NULL, NULL, NULL, 1),
  ('Outlaw', 'North American Midway Entertainment', 'Steel', NULL, NULL, NULL, NULL, NULL, 0, NULL, 2023, '2023', 'year', NULL, NULL, 1),
  ('Wacky Worm', 'North American Midway Entertainment', 'Steel', 'Fajume', 'Wacky Worm', NULL, NULL, NULL, 0, NULL, 2008, '2008', 'year', NULL, NULL, 1),
  ('Comet II', 'Wade Shows', 'Steel', 'Schwarzkopf', 'Schwarzkopf Wildcat', NULL, NULL, NULL, 0, NULL, 2013, '2013-10', 'month', '2025', 'year', 1),
  ('RC-48', 'Wade Shows', 'Steel', 'Pinfari', NULL, 70, 35, NULL, 0, NULL, 2008, '2008', 'year', '2025', 'year', 1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park IN ('North American Midway Entertainment','Reithoffer Shows','Strates Shows','Deggeller Attractions','Powers Great American Midways','Amusements of America','Mighty Thomas Carnival','Wade Shows') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;

INSERT OR IGNORE INTO fair_events (operator, fair, place, years, added) VALUES
('North American Midway Entertainment', 'Illinois State Fair', 'Springfield, Illinois', NULL, date('now')),
('North American Midway Entertainment', 'Indiana State Fair', 'Indianapolis, Indiana', NULL, date('now')),
('North American Midway Entertainment', 'Kentucky State Fair', 'Louisville, Kentucky', NULL, date('now')),
('North American Midway Entertainment', 'South Carolina State Fair', 'Columbia, South Carolina', NULL, date('now')),
('North American Midway Entertainment', 'Tulsa State Fair', 'Tulsa, Oklahoma', NULL, date('now')),
('North American Midway Entertainment', 'Arkansas State Fair', 'Little Rock, Arkansas', NULL, date('now')),
('North American Midway Entertainment', 'Miami-Dade County Fair', 'Miami, Florida', NULL, date('now')),
('North American Midway Entertainment', 'Howard County Fair', 'West Friendship, Maryland', NULL, date('now')),
('North American Midway Entertainment', 'Jackson County Fair', NULL, NULL, date('now')),
('North American Midway Entertainment', 'St. Joseph County Fair', NULL, NULL, date('now')),
('North American Midway Entertainment', 'Calgary Stampede', 'Calgary, Alberta', NULL, date('now')),
('North American Midway Entertainment', 'Canadian National Exhibition', 'Toronto, Ontario', NULL, date('now')),
('North American Midway Entertainment', 'K-Days', 'Edmonton, Alberta', NULL, date('now')),
('North American Midway Entertainment', 'Saskatoon EX', 'Saskatoon, Saskatchewan', NULL, date('now')),
('North American Midway Entertainment', 'Queen City Ex', 'Regina, Saskatchewan', NULL, date('now')),
('North American Midway Entertainment', 'Red River Exhibition', 'Winnipeg, Manitoba', NULL, date('now')),
('Reithoffer Shows', 'New Mexico State Fair', 'Albuquerque, New Mexico', NULL, date('now')),
('Reithoffer Shows', 'Georgia National Fair', 'Perry, Georgia', NULL, date('now')),
('Reithoffer Shows', 'Wilson County Fair / Tennessee State Fair', 'Lebanon, Tennessee', NULL, date('now')),
('Reithoffer Shows', 'Pensacola Interstate Fair', 'Pensacola, Florida', NULL, date('now')),
('Reithoffer Shows', 'West Virginia State Fair', 'Lewisburg, West Virginia', NULL, date('now')),
('Reithoffer Shows', 'Jefferson County Fair', NULL, NULL, date('now')),
('Reithoffer Shows', 'National Peanut Festival', 'Dothan, Alabama', NULL, date('now')),
('Reithoffer Shows', 'Champlain Valley Fair', 'Essex Junction, Vermont', NULL, date('now')),
('Reithoffer Shows', 'Fonda Fair', 'Fonda, New York', NULL, date('now')),
('Reithoffer Shows', 'Canfield Fair', 'Canfield, Ohio', NULL, date('now')),
('Strates Shows', 'Erie County Fair', 'Hamburg, New York', '1924–', date('now')),
('Strates Shows', 'New York State Fair', 'Syracuse, New York', '–2013', date('now')),
('Strates Shows', 'Seminole County Fair', 'Florida', NULL, date('now')),
('Strates Shows', 'Lake County Fair', 'Eustis, Florida', NULL, date('now')),
('Deggeller Attractions', 'Pensacola Interstate Fair', 'Pensacola, Florida', NULL, date('now')),
('Deggeller Attractions', 'Jacksonville Fair', 'Jacksonville, Florida', NULL, date('now')),
('Deggeller Attractions', 'Florida Strawberry Festival', 'Plant City, Florida', NULL, date('now')),
('Deggeller Attractions', 'Sarasota County Fair', 'Sarasota, Florida', NULL, date('now')),
('Deggeller Attractions', 'Charlotte County Fair', 'Port Charlotte, Florida', NULL, date('now')),
('Deggeller Attractions', 'Maryland State Fair', 'Timonium, Maryland', NULL, date('now')),
('Powers Great American Midways', 'North Carolina State Fair', 'Raleigh, North Carolina', NULL, date('now')),
('Amusements of America', 'Bloomsburg Fair', 'Bloomsburg, Pennsylvania', NULL, date('now')),
('Mighty Thomas Carnival', 'MontanaFair', 'Billings, Montana', NULL, date('now')),
('Wade Shows', 'Florida State Fair', 'Tampa, Florida', NULL, date('now'));
