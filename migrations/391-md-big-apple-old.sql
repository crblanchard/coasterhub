-- "Crazy Worm" at M&D's Scotland's Theme Park (6561), added by a rider on
-- 2026-12-09, is the park's first Big Apple: Pinfari Big Apple MB28, operated
-- 2010 to 2021 (moved around the park; Carter: "just do first and last date"),
-- then at Web Adventure Park as Big Apple (3941, 2021-07-24 to 2023). The
-- 2021 SBF Visa Big Apple (2910) replaced it, so this one is "Big Apple (Old)"
-- (Carter, 2026-12-09: "yes rename it"). "Crazy Worm" stays as a former name
-- (note 'rcdb', which shows no date) so the rider's word still finds it.
-- Relocation home: 3941, the latest row (both closed).
UPDATE coasters SET name = 'Big Apple (Old)', type = COALESCE(type, 'Steel'), manu = 'Pinfari', model = 'Wacky Worm', inv = 0, dur = 114, yr = 2010, opened = '2010', openedPrec = 'year', closed = '2021', closedPrec = 'year' WHERE id = 6561 AND name = 'Crazy Worm' AND park = 'M&D''s Scotland''s Theme Park';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 6561, 'Crazy Worm', 'rcdb', date('now') WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases WHERE coaster_id = 6561 AND former_name = 'Crazy Worm');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Big Apple (Old)', NULL, json_object('id', 6561, 'from', 'Crazy Worm', 'park', 'M&D''s Scotland''s Theme Park') WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'coaster_renamed' AND json_extract(detail, '$.id') = 6561);
INSERT OR IGNORE INTO same_ride (coaster, ride) VALUES (3941, 3941), (6561, 3941);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '391') FROM coasters h WHERE h.id = 3941 AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND json_extract(a.detail, '$.ride') = h.id);
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT 6561, id FROM clone_groups WHERE name = 'Wacky Worms';
-- Also (Carter, 2026-12-09: "fill in all stats from screenshots i provided
-- yesterday"): Star Mountain at Beto Carrero World had been added without its
-- stats; these are from the screenshot sent today. Jacaré Dum-Dum: 0 inversions.
UPDATE coasters SET h = COALESCE(h, 75.0), s = COALESCE(s, 40.0), l = COALESCE(l, 2398.3), inv = COALESCE(inv, 2) WHERE id = 6551 AND name = 'Star Mountain' AND park = 'Beto Carrero World';
UPDATE coasters SET inv = COALESCE(inv, 0) WHERE id = 6552 AND name = 'Jacaré Dum-Dum' AND park = 'Beto Carrero World';
-- Ran 2026-12-09, one statement at a time.
