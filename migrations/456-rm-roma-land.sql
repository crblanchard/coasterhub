-- 456: RM Roma Land (Carter's screenshots, 2026-12-14).
-- Riyadh: Junior Twister filled in (Zamperla Twister Coaster Junior, spinning
-- -> 'Zamperla Spinner'); Tornado and Dragon Coaster added.
UPDATE coasters SET manu = 'Zamperla', model = 'Zamperla Spinner', h = 26.2, s = 17.4, l = 574.1, inv = 0, yr = 2016, opened = '2016', openedPrec = 'year' WHERE park = 'RM Roma Land (Riyadh)' AND name = 'Junior Twister' AND manu IS NULL;
-- Dammam: a second RM Roma Land, new; pin estimated in Dammam (missing-parks.md).
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'RM Roma Land (Dammam)', 26.4207, 50.0888, 'Saudi Arabia', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'RM Roma Land (Dammam)');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Tornado','RM Roma Land (Riyadh)','Steel','Zamperla','Zamperla Powered',NULL,NULL,NULL,0,NULL,2017,'2017','year',NULL,NULL,1),
 ('Dragon Coaster','RM Roma Land (Riyadh)','Steel','I.E. Park',NULL,NULL,17.9,524.9,0,NULL,2017,'2017','year',NULL,NULL,1),
 ('Roller Coaster','RM Roma Land (Dammam)','Steel','I.E. Park',NULL,NULL,14.5,311.7,0,NULL,2005,'2005-06','month',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE ((c.park = 'RM Roma Land (Riyadh)' AND c.name IN ('Tornado', 'Dragon Coaster')) OR c.park = 'RM Roma Land (Dammam)') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
-- "Sale City (Riyadh)" is a typo for Sala City (Carter). Renamed without a
-- former name (a misspelling, not a name the park used). Its Spinning Coaster:
-- SBF Visa spinner (MX608 Park Model A), opened 2021.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_renamed', 'Sala City (Riyadh)', (SELECT COUNT(*) FROM coasters WHERE park = 'Sale City (Riyadh)'), json_object('from', 'Sale City (Riyadh)') WHERE EXISTS (SELECT 1 FROM parks WHERE name = 'Sale City (Riyadh)') AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Sala City (Riyadh)');
UPDATE parks SET name = 'Sala City (Riyadh)' WHERE name = 'Sale City (Riyadh)' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Sala City (Riyadh)');
UPDATE coasters SET park = 'Sala City (Riyadh)' WHERE park = 'Sale City (Riyadh)';
UPDATE park_aliases SET park = 'Sala City (Riyadh)' WHERE park = 'Sale City (Riyadh)';
UPDATE coasters SET manu = 'SBF Visa', model = 'SBF Visa Spinner', inv = 0, yr = 2021, opened = '2021', openedPrec = 'year' WHERE park = 'Sala City (Riyadh)' AND name = 'Spinning Coaster' AND manu IS NULL;
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE g.name = 'SBF Visa Spinners' AND c.park = 'Sala City (Riyadh)' AND c.name = 'Spinning Coaster' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id) AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
