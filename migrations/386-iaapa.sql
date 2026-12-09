-- 386: IAAPA Expo demo coasters (Carter, 2026-12-09).
-- "Call the park IAAPA for now and make the location that convention center they're
-- always at": the Orange County Convention Center, Orlando (West Concourse pin).
-- Each show's coaster is there for one week, so the year goes in the name ("because
-- coasters are only there for a year at a time we can just put years in the names").
-- Dates are the show's month (all four shows ran in mid-November).
--
-- Big Air Coaster (2019): SBF Visa's Big Air, shown and ridden at the Rides 4-U booth
--   (CarnivalWarehouse "Rides 4-U will Debut Big Air Coaster at IAAPA Expo"; Coaster101's
--   2019 recap, the "Hamster Wheel"). Model 'SBF Visa Big Air', the string Xolo Loca uses.
--   The first unit sold went to Craig's Cruisers (Pearly Whirly Coaster, 2020) per
--   Amusement Today; not linked, since nothing says it was the show unit.
-- Big Air Coaster (2023): Carter.
-- Twist-N-Shout (2024): SBF Visa spinning coaster at the show (a 2024 IAAPA POV titled
--   "Twist-N-Shout, SBF VISA spinning coaster at IAAPA Expo Orlando 2024").
-- Paul Bunyan's Log Haul (2025): SBF Visa spinning coaster at the 2025 show, built for
--   Enchanted Forest Water Safari (Old Forge NY, not on the site yet).
-- No stats (dates-only default).

INSERT INTO parks (name, lat, lon, region, travel) SELECT 'IAAPA', 28.4247, -81.4691, 'Florida, US', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'IAAPA');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES ('Big Air Coaster (2019)', 'IAAPA', 'Steel', 'SBF Visa', 'SBF Visa Big Air', NULL, NULL, NULL, NULL, NULL, 2019, '2019-11', 'month', '2019-11', 'month', 1), ('Big Air Coaster (2023)', 'IAAPA', 'Steel', 'SBF Visa', 'SBF Visa Big Air', NULL, NULL, NULL, NULL, NULL, 2023, '2023-11', 'month', '2023-11', 'month', 1), ('Twist-N-Shout (2024)', 'IAAPA', 'Steel', 'SBF Visa', 'SBF Visa Spinner', NULL, NULL, NULL, NULL, NULL, 2024, '2024-11', 'month', '2024-11', 'month', 1), ('Paul Bunyan''s Log Haul (2025)', 'IAAPA', 'Steel', 'SBF Visa', 'SBF Visa Spinner', NULL, NULL, NULL, NULL, NULL, 2025, '2025-11', 'month', '2025-11', 'month', 1)) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'IAAPA' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c JOIN clone_groups g ON g.name = 'SBF Visa Spinners' WHERE c.park = 'IAAPA' AND c.model = 'SBF Visa Spinner' AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', 'SBF Visa Spinners', 2, json_object('made', 0, 'via', '386') WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'clone_set' AND detail LIKE '%"via":"386"%');
