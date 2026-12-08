-- 337: stats, source links and relocations for the two Oakwood rides added in
-- 336 (Carter, 2026-12-08, with screenshots: "do these stats as manual for now
-- but please try to link to coasterpedia or other sites").
-- Creepy Crawler: Pinfari, 36.1 ft, 28 mph, 1,066.3 ft, 0 inversions, 0:55;
-- model left NULL (the screenshot says "Other / RC40", no string we use). Former
-- name Flight of the Giant Peach (2017). Same ride as The Sorcerer (Camelot),
-- Space Coaster (M&D's) and Angry Octopus (Boudewijn Seapark, running: the home).
-- Its other stops, Cobra and Express at M&D's, are not on the site.
-- Circus Clown: Pinfari kiddie, 0 inversions; now Clown Coaster at Camel Creek
-- (running: the home). Coasterpedia's Oakwood table agrees on both moves (its
-- rows point at the Angry Octopus and Clown Coaster pages), so both get a
-- coasterpedia link to their Oakwood row. Stats are recorded as manual.
UPDATE coasters SET manu = 'Pinfari', h = 36.1, s = 28.0, l = 1066.3, inv = 0, dur = 55 WHERE park = 'Oakwood' AND name = 'Creepy Crawler';
UPDATE coasters SET manu = 'Pinfari', model = 'Kiddie', inv = 0 WHERE park = 'Oakwood' AND name = 'Circus Clown';
INSERT OR IGNORE INTO coaster_sources (coaster_id, field, source, ref) SELECT c.id, f.value, 'manual', NULL FROM coasters c, json_each('["manu","h","s","l","inv","dur"]') f WHERE c.park = 'Oakwood' AND c.name = 'Creepy Crawler';
INSERT OR IGNORE INTO coaster_sources (coaster_id, field, source, ref) SELECT c.id, f.value, 'manual', NULL FROM coasters c, json_each('["manu","model","inv"]') f WHERE c.park = 'Oakwood' AND c.name = 'Circus Clown';
INSERT OR IGNORE INTO open_links (coaster_id, source, ref, method, added) SELECT id, 'coasterpedia', 'Oakwood Theme Park#' || name, 'approved', date('now') FROM coasters WHERE park = 'Oakwood' AND name IN ('Creepy Crawler', 'Circus Clown');
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Flight of the Giant Peach', 'rcdb', date('now') FROM coasters WHERE park = 'Oakwood' AND name = 'Creepy Crawler';
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE
 (h.name = 'Angry Octopus' AND h.park = 'Boudewijn Seapark' AND (c.id = h.id OR (c.name = 'Creepy Crawler' AND c.park = 'Oakwood') OR (c.name = 'The Sorcerer' AND c.park = 'Camelot Theme Park') OR (c.name = 'Space Coaster' AND c.park = 'M&D''s Scotland''s Theme Park'))) OR
 (h.name = 'Clown Coaster' AND h.park = 'Camel Creek Adventure Park' AND (c.id = h.id OR (c.name = 'Circus Clown' AND c.park = 'Oakwood')));
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '337') FROM coasters h WHERE ((h.name = 'Angry Octopus' AND h.park = 'Boudewijn Seapark') OR (h.name = 'Clown Coaster' AND h.park = 'Camel Creek Adventure Park')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"337"%' AND json_extract(a.detail, '$.ride') = h.id);
-- then re-run 223-relocation-stats.sql and 216-categories-catch-up.sql
