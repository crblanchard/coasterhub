-- 477: Silk Road Dreamland (Xiongguan, Jiayuguan, Gansu), from Carter's RCDB
-- screenshots (2026-12-14). All three opened 7/18/2019 and operate.
--   Puppy Coaster: Beijing Shibaolai Junior Coaster Rev A, filed by RCDB under
--     Big Apple / Wacky Worm, so model 'Wacky Worm' (the string 7 other
--     Shibaolai rides use).
--   Silk Road Speed: Beijing Shibaolai Suspended Loop Coaster v2, 4 inversions.
--     Chinese suspended loopers stay out of the Vekoma SLC category, no model.
--   Stress Express: Vekoma Boomerang, standard stats. No relocations listed.
-- English names only (Carter's rule). Pin is Jiayuguan's city centre, an
-- estimate (missing-parks.md). Re-run 216 after this.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Silk Road Dreamland', 39.7730, 98.2890, 'China', 0
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Silk Road Dreamland');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Puppy Coaster','Silk Road Dreamland','Steel','Beijing Shibaolai Amusement Equipment','Wacky Worm',NULL,NULL,NULL,0,NULL,2019,'2019-07-18','day',NULL,NULL,1),
 ('Silk Road Speed','Silk Road Dreamland','Steel','Beijing Shibaolai Amusement Equipment',NULL,NULL,NULL,NULL,4,NULL,2019,'2019-07-18','day',NULL,NULL,1),
 ('Stress Express','Silk Road Dreamland','Steel','Vekoma','Vekoma Boomerang',116.5,47,935,3,108,2019,'2019-07-18','day',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park = 'Silk Road Dreamland' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
