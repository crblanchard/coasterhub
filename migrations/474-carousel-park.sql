-- 474: Bridlington Fun Park is RCDB's Carousel Park Adventure Island
-- (Bridlington; former name Harem Leisure). Carter, 2026-12-14: "sure" to the
-- proposal from his screenshots of the park and its rides:
--   * rename the park, keeping "Bridlington Fun Park" and "Harem Leisure" as
--     former names;
--   * Crazy Mouse ran 2004-2009 (we had 2008) and went on to Hinzen's Mini
--     Racer, our Pirat' Parc row 6113 (the later stop is the home);
--   * a second Runaway Train ran <= 2001 to 2005-2006 (stored 2001 / 2006) and
--     moved to Bayside Fun Park (our 5732, 2007-2008, the home). Two rides of
--     one name at one park: the 1989 one becomes "Runaway Train (Old)".
UPDATE parks SET name = 'Carousel Park Adventure Island' WHERE name = 'Bridlington Fun Park' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Carousel Park Adventure Island');
UPDATE coasters SET park = 'Carousel Park Adventure Island' WHERE park = 'Bridlington Fun Park';
UPDATE park_aliases SET park = 'Carousel Park Adventure Island' WHERE park = 'Bridlington Fun Park';
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Carousel Park Adventure Island', 'Bridlington Fun Park', 'search', date('now')), ('Carousel Park Adventure Island', 'Harem Leisure', 'rcdb', date('now'));
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_renamed', 'Carousel Park Adventure Island', (SELECT COUNT(*) FROM coasters WHERE park = 'Carousel Park Adventure Island'), json_object('from', 'Bridlington Fun Park') WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'park_renamed' AND subject = 'Carousel Park Adventure Island');
UPDATE coasters SET closed = '2009', closedPrec = 'year' WHERE park = 'Carousel Park Adventure Island' AND name = 'Crazy Mouse' AND closed = '2008';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Runaway Train (Old)', NULL, json_object('id', id, 'from', 'Runaway Train', 'park', park) FROM coasters WHERE park = 'Carousel Park Adventure Island' AND name = 'Runaway Train' AND opened = '1989';
UPDATE coasters SET name = 'Runaway Train (Old)' WHERE park = 'Carousel Park Adventure Island' AND name = 'Runaway Train' AND opened = '1989';
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + 1, 'Runaway Train', 'Carousel Park Adventure Island', 'Steel', NULL, NULL, NULL, NULL, NULL, 0, NULL, 2001, '2001', 'year', '2006', 'year', 1
WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Carousel Park Adventure Island' AND name = 'Runaway Train');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park = 'Carousel Park Adventure Island' AND c.name = 'Runaway Train' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE ((c.park = 'Carousel Park Adventure Island' AND c.name = 'Crazy Mouse') OR c.id = h.id) AND h.park = 'Pirat'' Parc' AND h.name = 'Mini Racer';
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE ((c.park = 'Carousel Park Adventure Island' AND c.name = 'Runaway Train') OR c.id = h.id) AND h.park = 'Bayside Fun Park' AND h.name = 'Runaway Train';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '474') FROM coasters h WHERE ((h.park = 'Pirat'' Parc' AND h.name = 'Mini Racer') OR (h.park = 'Bayside Fun Park' AND h.name = 'Runaway Train')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND json_extract(a.detail, '$.ride') = h.id AND a.detail LIKE '%"via":"474"%');
