-- Two name fixes (Carter, 2026-12-11).
--
-- 1. BonBon-Land's Hundeprutterutchebane -> Hundeprutte ("take rutchebane out":
--    rutchebane is just Danish for roller coaster). The old name stays as an
--    alias so links and searches still find it, and "Dog Fart", the English
--    translation, goes in as a note 'search' alias: it finds the ride in search
--    but is never shown as a former name (worker/app treat 'search' that way).
UPDATE coasters SET name = 'Hundeprutte' WHERE name = 'Hundeprutterutchebane' AND park = 'BonBon-Land';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Hundeprutterutchebane', 'rcdb', date('now') FROM coasters WHERE name = 'Hundeprutte' AND park = 'BonBon-Land';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Dog Fart', 'search', date('now') FROM coasters WHERE name = 'Hundeprutte' AND park = 'BonBon-Land';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Hundeprutte', NULL, json_object('id', id, 'from', 'Hundeprutterutchebane', 'park', 'BonBon-Land') FROM coasters WHERE name = 'Hundeprutte' AND park = 'BonBon-Land' AND NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'coaster_renamed' AND subject = 'Hundeprutte');
--
-- 2. Parque Bicentenário -> Parque Bicentenario: it is in Mexico City, so the
--    Spanish spelling. A spelling fix, kept as a park alias.
UPDATE parks SET name = 'Parque Bicentenario' WHERE name = 'Parque Bicentenário' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Parque Bicentenario');
UPDATE coasters SET park = 'Parque Bicentenario' WHERE park = 'Parque Bicentenário';
UPDATE park_aliases SET park = 'Parque Bicentenario' WHERE park = 'Parque Bicentenário';
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT 'Parque Bicentenario', 'Parque Bicentenário', 'spelling', date('now') WHERE EXISTS (SELECT 1 FROM parks WHERE name = 'Parque Bicentenario');
UPDATE fair_events SET operator = 'Parque Bicentenario' WHERE operator = 'Parque Bicentenário';
UPDATE park_photo_pick SET park = 'Parque Bicentenario' WHERE park = 'Parque Bicentenário';
UPDATE activity SET detail = json_set(detail, '$.park', 'Parque Bicentenario') WHERE json_extract(detail, '$.park') = 'Parque Bicentenário';
