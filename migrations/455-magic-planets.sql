-- 455: Magic Planet rides (Carter's screenshots, 2026-12-14).
-- Riyadh: Crystal Mine Train is an SBF Visa Big Apple / Wacky Worm (Family
-- Coaster MX48), opened "2017 - 2018" -> 2017. (The Dubai Magic Planet had a
-- different Crystal Mine Train; that park is not on the site.)
UPDATE coasters SET manu = 'SBF Visa', model = 'Wacky Worm', inv = 0, yr = 2017, opened = '2017', openedPrec = 'year' WHERE park = 'Magic Planet (Riyadh)' AND name = 'Crystal Mine Train' AND manu IS NULL;
-- Sharjah: Mine Train Coaster, SBF Visa powered coaster, opened 2021.
UPDATE coasters SET manu = 'SBF Visa', inv = 0, yr = 2021, opened = '2021', openedPrec = 'year' WHERE park = 'Magic Planet Sharjah' AND name = 'Mine Train Coaster' AND manu IS NULL;
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE g.name = 'Wacky Worms' AND c.park = 'Magic Planet (Riyadh)' AND c.name = 'Crystal Mine Train' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id) AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
-- Two Egyptian Magic Planets, new. Pins estimated at the host malls (City
-- Centre Alexandria; Mall of Egypt, 6th of October City), in missing-parks.md.
INSERT INTO parks (name, lat, lon, region, travel)
SELECT v.column1, v.column2, v.column3, 'Egypt', 0 FROM (VALUES
 ('Magic Planet (Alexandria)', 31.1690, 29.9430),
 ('Magic Planet (6th of October City)', 29.9725, 31.0170)
) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);
-- Magic Express: SBF Visa Mine Train Coaster (MX601), indoor, "<= 2019".
-- Spinning Coaster: Gosetto spinning coaster, indoor, "<= 2019".
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Magic Express','Magic Planet (Alexandria)','Steel','SBF Visa',NULL,NULL,NULL,NULL,0,NULL,2019,'2019','year',NULL,NULL,1),
 ('Spinning Coaster','Magic Planet (6th of October City)','Steel','Gosetto','Gosetto Spinning Coaster',NULL,NULL,NULL,0,NULL,2019,'2019','year',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Runway Train', 'search', date('now') FROM coasters WHERE name = 'Magic Express' AND park = 'Magic Planet (Alexandria)';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park IN ('Magic Planet (Alexandria)', 'Magic Planet (6th of October City)') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
