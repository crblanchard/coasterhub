-- 460: Fantawild Adventure (Zhengzhou), Carter's screenshots 2026-12-14. Two Jinma rides
-- open since the park's opening, 2012-06-28. English names only.
--   Mount Tanggula: Jinma mine coaster (2x2, KSC-26A), no inversions. Jinma's mine trains
--     have no model string here (Kunlun / Osprey Mine Train are NULL), so NULL.
--   Worm Around: Jinma Fruit Worm Coaster (RHC-6B), kiddie oval. Jinma's fruit worms are
--     stored as 'Wacky Worm' (joins Wacky Worms).
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Mount Tanggula','Fantawild Adventure (Zhengzhou)','Steel','Jinma Rides',NULL,NULL,NULL,NULL,0,NULL,2012,'2012-06-28','day',NULL,NULL,1),
 ('Worm Around','Fantawild Adventure (Zhengzhou)','Steel','Jinma Rides','Wacky Worm',NULL,NULL,NULL,0,NULL,2012,'2012-06-28','day',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park = 'Fantawild Adventure (Zhengzhou)' AND c.name IN ('Mount Tanggula','Worm Around') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c JOIN clone_groups g ON g.name = 'Wacky Worms' WHERE c.name = 'Worm Around' AND c.park = 'Fantawild Adventure (Zhengzhou)' AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
