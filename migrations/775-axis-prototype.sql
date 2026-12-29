-- 775: "Call this Axis Prototype at S&S Sansei Headquarters" (Carter, 2026-12-29; it was Axis at S&S Worldwide, from Bradley's list). Same rows,
-- so Bradley's ride stays put. Manufacturer and model as the other two S&S Axis coasters have them. Old names stay searchable.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_renamed', 'S&S Sansei Headquarters', 1, json_object('from', name) FROM parks WHERE name = 'S&S Worldwide';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Axis Prototype', NULL, json_object('id', id, 'from', name, 'park', 'S&S Sansei Headquarters') FROM coasters WHERE id = 8027 AND name = 'Axis';
UPDATE parks SET name = 'S&S Sansei Headquarters', travel = 0 WHERE name = 'S&S Worldwide' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'S&S Sansei Headquarters');
UPDATE coasters SET park = 'S&S Sansei Headquarters', name = 'Axis Prototype', manu = COALESCE(manu, 'S&S Sansei'), model = COALESCE(model, 'S&S Axis') WHERE id = 8027 AND park = 'S&S Worldwide';
INSERT INTO park_aliases (park, former_name, note, added) SELECT 'S&S Sansei Headquarters', 'S&S Worldwide', 'search', '2026-12-29' WHERE NOT EXISTS (SELECT 1 FROM park_aliases WHERE park = 'S&S Sansei Headquarters' AND former_name = 'S&S Worldwide');
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (8027, 'Axis', 'search', '2026-12-29');
