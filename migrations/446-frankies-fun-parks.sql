-- 446: three more Frankie's Fun Parks (Carter's screenshots, 2026-12-14).
-- Columbia SC: Spinning Coaster, SBF Visa spinner, opened 2024-09.
-- North Charleston SC: Spinning Coaster, SBF Visa spinner; the source says
--   opening 2026, Carter: "call north charleston open it's close enough".
-- Cumming GA: an unnamed indoor family coaster opening 2027 -> "Unknown".
-- Pins estimated from addresses (Parkridge Dr; Ashley Phosphate Rd; the
-- planned site on Bagwell Dr at Hwy 9 / Bethelview Rd), in missing-parks.md.
INSERT INTO parks (name, lat, lon, region, travel)
SELECT v.column1, v.column2, v.column3, v.column4, 0 FROM (VALUES
 ('Frankie''s Fun Park (Columbia)', 34.0960, -81.1680, 'South Carolina, US'),
 ('Frankie''s Fun Park (North Charleston)', 32.9405, -80.0920, 'South Carolina, US'),
 ('Frankie''s Fun Park (Cumming)', 34.1980, -84.1600, 'Georgia, US')
) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Spinning Coaster','Frankie''s Fun Park (Columbia)','Steel','SBF Visa','SBF Visa Spinner',NULL,NULL,NULL,0,NULL,2024,'2024-09','month',NULL,NULL,1),
 ('Spinning Coaster','Frankie''s Fun Park (North Charleston)','Steel','SBF Visa','SBF Visa Spinner',NULL,NULL,NULL,0,NULL,2026,'2026','year',NULL,NULL,1),
 ('Unknown','Frankie''s Fun Park (Cumming)','Steel',NULL,NULL,NULL,NULL,NULL,0,NULL,2027,'2027','year',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park IN ('Frankie''s Fun Park (Columbia)', 'Frankie''s Fun Park (North Charleston)', 'Frankie''s Fun Park (Cumming)') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE g.name = 'SBF Visa Spinners' AND c.model = 'SBF Visa Spinner' AND c.park IN ('Frankie''s Fun Park (Columbia)', 'Frankie''s Fun Park (North Charleston)') AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id) AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
