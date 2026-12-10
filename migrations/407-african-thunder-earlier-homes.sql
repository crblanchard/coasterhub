-- 407: African Thunder Coaster's two earlier homes (Carter, 2026-12-10: "add the
-- two malaysian parks too"). Only one of them is in Malaysia: the Vekoma lists on
-- en/de/nl Wikipedia give the ride as
--   Kerry Leisureland (Kuala Lumpur, Malaysia)  1995-1997, name unknown
--   Kota Fantasi (Indonesia)                    2004-2011, "Halilintar"
--   Fun World (Alam Sutera, Indonesia)          2013-now, African Thunder Coaster
-- Kota Fantasi was the indoor amusement centre inside Bandung Supermall, Bandung
-- (a TripAdvisor forum, the only placement found). Kerry Leisureland's address was
-- not found; a Lowyat forum puts a "Kerry's" across from Cheras Leisure Mall, KL.
-- Both pins are ESTIMATED from that and listed in missing-parks.md.
-- No other coaster at either park turned up in any source (Wikipedia lists,
-- Coasterpedia, Commons, Wikidata), so each gets just this ride.
-- No stats exist for any of the three rows, so 223 has nothing to copy.

INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Kota Fantasi', -6.9265, 107.6362, 'Indonesia', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Kota Fantasi');
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Kerry Leisureland', 3.0903, 101.7425, 'Malaysia', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Kerry Leisureland');

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Halilintar', 'Kota Fantasi', 'Steel', 'Vekoma', 'Vekoma Junior Coaster', NULL, NULL, NULL, 0, NULL, 2004, '2004', 'year', '2011', 'year', 1),
  ('Unknown', 'Kerry Leisureland', 'Steel', 'Vekoma', 'Vekoma Junior Coaster', NULL, NULL, NULL, 0, NULL, 1995, '1995', 'year', '1997', 'year', 1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE ((c.park = 'Kota Fantasi' AND c.name = 'Halilintar') OR (c.park = 'Kerry Leisureland' AND c.name = 'Unknown')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);

-- Home is the row running now: African Thunder Coaster at Fun World.
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'African Thunder Coaster' AND h.park = 'Fun World (Alam Sutera)' AND ((c.name = 'African Thunder Coaster' AND c.park = 'Fun World (Alam Sutera)') OR (c.name = 'Halilintar' AND c.park = 'Kota Fantasi') OR (c.name = 'Unknown' AND c.park = 'Kerry Leisureland'));

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '407') FROM coasters h WHERE h.name = 'African Thunder Coaster' AND h.park = 'Fun World (Alam Sutera)' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"407"%');
