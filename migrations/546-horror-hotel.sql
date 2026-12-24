-- Carter, 2026-12-24: "Delete Horror Hotel" (Brighton Palace Pier), a tracked dark
-- ride by EOS Rides (2007), not a coaster. Added by coaster-review the day before.
-- The credit goes with it; the activity row names whoever had it.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', c.name, NULL, json_object('id', c.id, 'park', c.park, 'riders', (SELECT json_group_array(json_object('slug', r.user_slug, 'name', u.name, 'rides', 1)) FROM rides r LEFT JOIN users u ON u.slug = r.user_slug WHERE r.coaster_id = c.id), 'rides', (SELECT COUNT(*) FROM rides r WHERE r.coaster_id = c.id)) FROM coasters c WHERE c.id = 7192 AND c.name = 'Horror Hotel';
UPDATE rankings SET pos = pos - 1 WHERE pos > (SELECT k.pos FROM rankings k JOIN coasters c ON c.id = k.coaster_id WHERE k.user_slug = rankings.user_slug AND c.id = 7192 AND c.name = 'Horror Hotel');
DELETE FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE id = 7192 AND name = 'Horror Hotel');
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE id = 7192 AND name = 'Horror Hotel');
DELETE FROM coasters WHERE id = 7192 AND name = 'Horror Hotel' AND id NOT IN (SELECT coaster_id FROM rides);
