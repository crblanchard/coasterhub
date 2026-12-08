-- Wuxi Sunac Land's Falcon is now Eagle Flying (Carter, 2026-12-08). A
-- rename reported now, so the former name is noted 'renamed'.
UPDATE coasters SET name = 'Eagle Flying' WHERE name = 'Falcon' AND park = 'Wuxi Sunac Land';
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Falcon', 'renamed', date('now') FROM coasters WHERE name = 'Eagle Flying' AND park = 'Wuxi Sunac Land' AND NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = coasters.id AND a.former_name = 'Falcon');
INSERT INTO activity (at, actor, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Eagle Flying', json_object('id', id, 'from', 'Falcon', 'park', park) FROM coasters WHERE name = 'Eagle Flying' AND park = 'Wuxi Sunac Land' AND NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'coaster_renamed' AND subject = 'Eagle Flying');
