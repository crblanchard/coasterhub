-- Shadows of Arkham (Parque Warner Madrid) is a Batman clone (Carter, 2026-12-09).
-- The Batman clones category is hand-picked, so it goes in by hand. Idempotent.
INSERT INTO activity (at, actor, kind, subject, n, detail)
SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', g.name, 1, json_object('made', 0, 'via', '396')
FROM coasters c, clone_groups g
WHERE c.name = 'Shadows of Arkham' AND c.park = 'Parque Warner Madrid' AND g.name = 'Batman clones'
  AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id AND m.group_id = g.id);
INSERT OR IGNORE INTO clone_members (coaster, group_id)
SELECT c.id, g.id FROM coasters c, clone_groups g
WHERE c.name = 'Shadows of Arkham' AND c.park = 'Parque Warner Madrid' AND g.name = 'Batman clones';
