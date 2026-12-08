-- Himeji Central Park's Camelback Jetcoaster has been Go! Go! Jet since 2024
-- (Carter, 2026-12-08: "old name 1984-2024"). Old name kept as a former name.
UPDATE coasters SET name = 'Go! Go! Jet' WHERE name = 'Camelback Jetcoaster' AND park = 'Himeji Central Park';
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Camelback Jetcoaster', 'rcdb', date('now') FROM coasters WHERE name = 'Go! Go! Jet' AND park = 'Himeji Central Park' AND NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = coasters.id AND a.former_name = 'Camelback Jetcoaster');
INSERT INTO activity (at, actor, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Go! Go! Jet', json_object('id', id, 'from', 'Camelback Jetcoaster', 'park', park) FROM coasters WHERE name = 'Go! Go! Jet' AND park = 'Himeji Central Park' AND NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'coaster_renamed' AND subject = 'Go! Go! Jet');
