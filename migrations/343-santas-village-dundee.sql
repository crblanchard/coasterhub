-- Santa's Village Amusement and Water Park (East Dundee, IL), from Carter's
-- screenshot of its coaster list, 2026-12-08: "please correct these manually
-- as necessary if you can associate them".
--
-- The Coasterpedia import read this park's table one column off: each row's
-- "name" was the maker, the real name sat in "class", the opening date in
-- "type" and the closing date in "opened". open_raw shows it plainly. So:
--   4977 Allan Herschell Company -> Snowball Express (Allan Herschell, closed 1985;
--        "Relocated to Dorney Park" -> Steel First 4245, an Allan Herschell
--        Little Dipper opened 1986: linked as one ride)
--   4978 Chance Rides  -> Swiss Toboggan (Chance Toboggan, opened 1971, closing unknown)
--   4979 Pinfari       -> duplicate of WildCat 3847: deleted (no riders)
--   4980 SDC           -> duplicate of Galaxi 3846: deleted (no riders)
--   4981 Top Fun       -> Typhoon (Top Fun, 1998-07-27 to 2005)
--   4982 Wisdom Rides  -> Dragon Coaster (Wisdom Dragon Wagon, 2011 to 2016-10-30;
--        "Relocated to Joyland" -> Dragon Wagon 5424 at Joyland Amusement Park,
--        2017-2022, already one ride with Kiddie Park's Dragon Coaster 2673, the
--        home: joins that group). Keeps its 1 rider.
--   4983 Zamperla      -> Dracor (Zamperla Powered, 1986-1994)
-- Plus the kiddie Dragon Coaster (1995-2005), missing: added as
-- "Dragon Coaster (Old)" (two rides of one name at a park: the older gets
-- (Old)). Candy Cane Coaster (1964-66) is left out, closed last century.
--
-- "Santa's Village AZoosment Park" is the same site (its name 2011-2023), so
-- it merges in: Galaxi and WildCat move over, the park becomes a former name.
-- Guarded; a second run does nothing.

-- duplicates
DELETE FROM open_links WHERE coaster_id IN (4979, 4980);
DELETE FROM open_matches WHERE coaster_id IN (4979, 4980);
DELETE FROM coaster_sources WHERE coaster_id IN (4979, 4980);
DELETE FROM activity WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') IN (4979, 4980);
DELETE FROM coasters WHERE id IN (4979, 4980) AND park = 'Santa''s Village Amusement and Water Park' AND id NOT IN (SELECT coaster_id FROM rides);

-- renames (activity first, while the old names are still there)
WITH m(id, nm) AS (VALUES (4977, 'Snowball Express'), (4978, 'Swiss Toboggan'), (4981, 'Typhoon'), (4982, 'Dragon Coaster'), (4983, 'Dracor')) INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', m.nm, NULL, json_object('id', c.id, 'from', c.name, 'park', c.park) FROM m JOIN coasters c ON c.id = m.id WHERE c.name <> m.nm AND c.park = 'Santa''s Village Amusement and Water Park';
UPDATE coasters SET name = 'Snowball Express', manu = 'Allan Herschell', model = NULL, opened = NULL, openedPrec = NULL, yr = NULL, closed = '1985', closedPrec = 'year', inv = 0 WHERE id = 4977 AND name = 'Allan Herschell Company';
UPDATE coasters SET name = 'Swiss Toboggan', manu = 'Chance Rides', model = 'Chance Rides Toboggan', opened = '1971', openedPrec = 'year', yr = 1971, closed = '?', closedPrec = 'unknown', inv = 0 WHERE id = 4978 AND name = 'Chance Rides';
UPDATE coasters SET name = 'Typhoon', manu = 'Top Fun', model = NULL, opened = '1998-07-27', openedPrec = 'day', yr = 1998, closed = '2005', closedPrec = 'year' WHERE id = 4981 AND name = 'Top Fun';
UPDATE coasters SET name = 'Dragon Coaster', manu = 'Wisdom Rides', model = 'Wisdom Dragon Wagon', opened = '2011', openedPrec = 'year', yr = 2011, closed = '2016-10-30', closedPrec = 'day', inv = 0 WHERE id = 4982 AND name = 'Wisdom Rides';
UPDATE coasters SET name = 'Dracor', manu = 'Zamperla', model = 'Zamperla Powered', opened = '1986', openedPrec = 'year', yr = 1986, closed = '1994', closedPrec = 'year', inv = 0 WHERE id = 4983 AND name = 'Zamperla';

-- the missing kiddie Dragon Coaster
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Dragon Coaster (Old)', 'Santa''s Village Amusement and Water Park', 'Steel', NULL, 'Kiddie', NULL, NULL, NULL, 0, NULL, 1995, '1995', 'year', '2005', 'year', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Dragon Coaster (Old)' AND park = 'Santa''s Village Amusement and Water Park');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.name = 'Dragon Coaster (Old)' AND c.park = 'Santa''s Village Amusement and Water Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);

-- relocations
INSERT OR IGNORE INTO same_ride (coaster, ride) VALUES (4245, 4245), (4977, 4245), (4982, 2673);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '343') FROM coasters h WHERE h.id IN (4245, 2673) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"343"%' AND json_extract(a.detail, '$.ride') = h.id);

-- the park merge
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_merged', 'Santa''s Village Amusement and Water Park', (SELECT COUNT(*) FROM coasters c WHERE c.park = 'Santa''s Village AZoosment Park'), json_object('from', 'Santa''s Village AZoosment Park') WHERE EXISTS (SELECT 1 FROM parks WHERE name = 'Santa''s Village AZoosment Park');
UPDATE activity SET detail = json_set(detail, '$.park', 'Santa''s Village Amusement and Water Park') WHERE kind IN ('coaster_added', 'coaster_renamed', 'same_ride_set') AND json_extract(detail, '$.park') = 'Santa''s Village AZoosment Park';
UPDATE coasters SET park = 'Santa''s Village Amusement and Water Park' WHERE park = 'Santa''s Village AZoosment Park';
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT 'Santa''s Village Amusement and Water Park', 'Santa''s Village AZoosment Park', 'merged', date('now') WHERE EXISTS (SELECT 1 FROM parks WHERE name = 'Santa''s Village AZoosment Park');
DELETE FROM parks WHERE name = 'Santa''s Village AZoosment Park' AND NOT EXISTS (SELECT 1 FROM coasters c WHERE c.park = parks.name);

-- then re-run 216 (categories) and 223 (relocation stats)
