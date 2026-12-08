-- Glorious Orient (Ningbo), from Carter's screenshots, 2026-12-08: it is a
-- second gate to Oriental Heritage (Ningbo). Its Parent-Child Roller Coaster
-- (2021) was filed under Oriental Heritage and moves here with its ride;
-- Sky Track (Shibaolai, Big Apple / Wacky Worm layout) is added; stats for
-- Fighter Jet and Frontline Charge.
UPDATE coasters SET park = 'Glorious Orient (Ningbo)', inv = 0 WHERE name = 'Parent-Child Roller Coaster' AND park = 'Oriental Heritage (Ningbo)';
UPDATE coasters SET manu = 'Vekoma', l = 2992.1, inv = 4 WHERE name = 'Fighter Jet' AND park = 'Glorious Orient (Ningbo)';
UPDATE coasters SET l = 672.6, inv = 0 WHERE name = 'Frontline Charge' AND park = 'Glorious Orient (Ningbo)';
INSERT INTO coasters (id, name, park, type, manu, model, inv, yr, opened, openedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Sky Track', 'Glorious Orient (Ningbo)', 'Steel', 'Beijing Shibaolai Amusement Equipment', 'Wacky Worm', 0, 2021, '2021-07-09', 'day', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Sky Track' AND park = 'Glorious Orient (Ningbo)');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'Glorious Orient (Ningbo)' AND c.name = 'Sky Track' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE c.name = 'Sky Track' AND c.park = 'Glorious Orient (Ningbo)' AND g.name = 'Wacky Worms';
