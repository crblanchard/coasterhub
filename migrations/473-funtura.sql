-- 473: the other four Funtura parks, one per city like "Funtura (Kochi)"
-- (Carter, 2026-12-14: "just cities for funtura i guess. keep it consistent"),
-- from his screenshots of each coaster page.
--   Thiruvananthapuram: Family Coaster, 2022, spinning cars, maker not given.
--   Bangalore: Gold Rush, 10/2021, SBF MX608 = 'SBF Visa Spinner'.
--   Al Khobar: Spinning Coaster, <= 2023, SBF MX608 = 'SBF Visa Spinner'.
--   Lucknow: Gold Rush, 2021-2025 (first year), Preston & Barbieri Family
--     Coaster 30 x 14 m (no such model string here yet, so model left NULL);
--     former name "Mini Roller Coaster".
-- Pins are city centres (estimates, listed in missing-parks.md).
INSERT INTO parks (name, lat, lon, region, travel) SELECT v.* FROM (VALUES
 ('Funtura (Thiruvananthapuram)', 8.5241, 76.9366, 'India', 0),
 ('Funtura (Bangalore)', 12.9716, 77.5946, 'India', 0),
 ('Funtura (Al Khobar)', 26.2172, 50.1971, 'Saudi Arabia', 0),
 ('Funtura (Lucknow)', 26.8467, 80.9462, 'India', 0)
) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Family Coaster','Funtura (Thiruvananthapuram)','Steel',NULL,NULL,NULL,NULL,NULL,0,NULL,2022,'2022','year',NULL,NULL,1),
 ('Gold Rush','Funtura (Bangalore)','Steel','SBF Visa','SBF Visa Spinner',NULL,NULL,NULL,0,NULL,2021,'2021-10','month',NULL,NULL,1),
 ('Spinning Coaster','Funtura (Al Khobar)','Steel','SBF Visa','SBF Visa Spinner',NULL,NULL,NULL,0,NULL,2023,'2023','year',NULL,NULL,1),
 ('Gold Rush','Funtura (Lucknow)','Steel','Preston & Barbieri',NULL,NULL,NULL,NULL,0,NULL,2021,'2021','year',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park IN ('Funtura (Thiruvananthapuram)', 'Funtura (Bangalore)', 'Funtura (Al Khobar)', 'Funtura (Lucknow)') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Mini Roller Coaster', 'rcdb', date('now') FROM coasters WHERE park = 'Funtura (Lucknow)' AND name = 'Gold Rush';
