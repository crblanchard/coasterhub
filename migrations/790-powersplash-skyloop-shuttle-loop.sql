-- 790: three categories Bradley suggested (Carter, 2026-12-31: "Group these three?", then "Yeah" to the lists). Each is a model, so 216 lists them.
-- Ukko was stored as an X-Car; its 492 ft / 170 ft / 2 inversions are the short SkyLoop's. Abismo (935) is the only long SkyLoop (1,476 ft),
-- so it is set aside in category_skipped, which 216 respects. The other X-Cars and the SuperSplashes have varied layouts: no category.
-- No ride or ranking is touched.
UPDATE coasters SET model = 'Maurer SkyLoop' WHERE id = 1371 AND name = 'Ukko' AND model = 'Maurer X-Car';
INSERT OR IGNORE INTO category_skipped (coaster, at) SELECT id, datetime('now') FROM coasters WHERE id = 935 AND name = 'Abismo';
INSERT INTO clone_groups (name, note, created) SELECT v.column1, v.column2, strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM (VALUES ('MACK PowerSplashes', 'MACK PowerSplash'), ('Maurer SkyLoops', 'Maurer SkyLoop'), ('Schwarzkopf Shuttle Loops', 'Schwarzkopf Shuttle Loop')) v WHERE NOT EXISTS (SELECT 1 FROM clone_groups g WHERE g.name = v.column1);
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM clone_groups g JOIN coasters c ON c.model = g.note WHERE g.name IN ('MACK PowerSplashes', 'Maurer SkyLoops', 'Schwarzkopf Shuttle Loops') AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', g.name, (SELECT COUNT(*) FROM clone_members m WHERE m.group_id = g.id), json_object('made', 1, 'via', '790') FROM clone_groups g WHERE g.name IN ('MACK PowerSplashes', 'Maurer SkyLoops', 'Schwarzkopf Shuttle Loops') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'clone_set' AND a.subject = g.name);
