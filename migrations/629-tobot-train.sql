-- 629: Seoul Land's Rudolph 2 Loop Coaster (2419) is Tobot Train (6738) under its first name (Coasterpedia). Carter, 2026-12-25: "Yes please"
-- to merging. Nobody had ridden or ranked either, so there was no rider to archive. 2419 is now a deleted id: never reuse.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM coasters f JOIN coasters t ON t.id = 6738 AND t.name = 'Tobot Train' AND t.park = f.park WHERE f.id = 2419 AND f.name = 'Rudolph 2 Loop Coaster';
UPDATE coasters SET opened = '1990-09-21', openedPrec = 'day' WHERE id = 6738 AND name = 'Tobot Train' AND opened = '1990';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Rudolph 2 Loop Coaster', 'merged', date('now') FROM coasters WHERE id = 6738 AND name = 'Tobot Train';
DELETE FROM coasters WHERE id = 2419 AND name = 'Rudolph 2 Loop Coaster' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
DELETE FROM coaster_sources WHERE coaster_id = 2419 AND NOT EXISTS (SELECT 1 FROM coasters WHERE id = 2419);
