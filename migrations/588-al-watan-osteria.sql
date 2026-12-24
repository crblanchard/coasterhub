-- 588: Carter's RCDB screenshots, 2026-12-24: Al Watan Park's Roller Coaster (since 2005-2007, first year used) and Osteria Ai Pioppi
-- part 1. "yes bob is red/yellow": twin tracks are two rows, so Bob (yellow) becomes Bob (Yellow) and Bob (Red) goes in (nobody is given it).
-- Catapulta and Pendolo (standing, not operating) wait for part 2's dates.
UPDATE coasters SET inv = 0, yr = 2005, opened = '2005', openedPrec = 'year' WHERE name = 'Roller Coaster' AND park = 'Al Watan Park' AND opened IS NULL;
UPDATE coasters SET inv = 0, yr = 2010, opened = '2010', openedPrec = 'year' WHERE name = 'Carrello della Gobba' AND park = 'Osteria Ai Pioppi' AND opened IS NULL;
UPDATE coasters SET inv = 0, yr = 2022, opened = '2022', openedPrec = 'year' WHERE name = 'Gioco Delle Onde' AND park = 'Osteria Ai Pioppi' AND opened IS NULL;
UPDATE coasters SET name = 'Bob (Yellow)', inv = 0, yr = 1995, opened = '1995', openedPrec = 'year' WHERE name = 'Bob (yellow)' AND park = 'Osteria Ai Pioppi' AND opened IS NULL;
INSERT INTO coasters (id, name, park, type, inv, yr, opened, openedPrec, laps) SELECT MAX((SELECT MAX(id) FROM coasters), (SELECT COALESCE(MAX(json_extract(detail, '$.id')), 0) FROM activity WHERE kind = 'coaster_added')) + 1, 'Bob (Red)', 'Osteria Ai Pioppi', 'Steel', 0, 1995, '1995', 'year', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Bob (Red)' AND park = 'Osteria Ai Pioppi');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park = 'Osteria Ai Pioppi' AND c.name = 'Bob (Red)' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
-- All built in-house (the site's own string for it).
UPDATE coasters SET manu = 'In-House' WHERE park = 'Osteria Ai Pioppi' AND manu IS NULL;
