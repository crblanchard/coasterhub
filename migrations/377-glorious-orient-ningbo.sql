-- The fourth Glorious Orient: Fanta Park Glorious Orient in Cixi, Ningbo,
-- opened 2021-07-09 (Captain Coaster; themeParX). It sits beside Oriental
-- Heritage (Ningbo) in Hangzhou Bay New Area; pin estimated next to it.
-- Its Fighter Jet was filed under Oriental Heritage (Ningbo) with the
-- 2021-07-09 date: it moves here with its ride. Frontline Charge is added
-- (Vekoma Family Boomerang, Captain Coaster).
-- Carter, 2026-12-08: "two have family boomerangs two have vekoma junior".
-- Ningbo and Ganzhou are the Family Boomerangs; Hongze (his screenshot) and
-- Jining are Junior Coasters, so Jining's leaves the Family Boomerangs.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Glorious Orient (Ningbo)', 30.3230, 121.1830, 'China', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Glorious Orient (Ningbo)');
UPDATE coasters SET park = 'Glorious Orient (Ningbo)' WHERE name = 'Fighter Jet' AND park = 'Oriental Heritage (Ningbo)' AND opened = '2021-07-09';
INSERT INTO coasters (id, name, park, type, manu, model, yr, opened, openedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Frontline Charge', 'Glorious Orient (Ningbo)', 'Steel', 'Vekoma', 'Vekoma Family Boomerang', 2021, '2021-07-09', 'day', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Frontline Charge' AND park = 'Glorious Orient (Ningbo)');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'Glorious Orient (Ningbo)' AND c.name = 'Frontline Charge' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
UPDATE coasters SET model = 'Vekoma Junior Coaster' WHERE name = 'Frontline Charge' AND park = 'Glorious Orient (Jining)';
DELETE FROM clone_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Frontline Charge' AND park = 'Glorious Orient (Jining)') AND group_id = (SELECT id FROM clone_groups WHERE name = 'Vekoma Family Boomerangs');
-- Then migrations/216-categories-catch-up.sql (Ningbo's joins the Family Boomerangs).
