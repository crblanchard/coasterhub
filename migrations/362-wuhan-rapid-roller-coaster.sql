-- Wuhan Zhongshan Park's Boomerang (2017) goes by "Rapid Roller Coaster" at
-- the park (Carter, 2026-12-08: "yeah name it rapid roller coaster"). The
-- old name stays as a former name so search still finds it.
UPDATE coasters SET name = 'Rapid Roller Coaster' WHERE name = 'Boomerang' AND park = 'Wuhan Zhongshan Park';
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Boomerang', 'rcdb', date('now') FROM coasters WHERE name = 'Rapid Roller Coaster' AND park = 'Wuhan Zhongshan Park' AND NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = coasters.id AND a.former_name = 'Boomerang');
INSERT INTO activity (at, actor, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Rapid Roller Coaster', json_object('id', id, 'from', 'Boomerang', 'park', 'Wuhan Zhongshan Park') FROM coasters WHERE name = 'Rapid Roller Coaster' AND park = 'Wuhan Zhongshan Park' AND NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'coaster_renamed' AND subject = 'Rapid Roller Coaster');
