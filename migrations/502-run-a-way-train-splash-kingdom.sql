-- Run-A-Way Train, Splash Kingdom Waterpark (Redlands, CA): Zamperla powered
-- coaster (single helix), operated by 2002 to 2006 (Carter's RCDB screenshot,
-- 2026-12-21: "other coaster at redlands"; RCDB "<= 2002" goes in as 2002).
-- Model: the site's existing "Zamperla Powered" string (103 rides use it).

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Run-A-Way Train','Splash Kingdom Waterpark','Steel','Zamperla','Zamperla Powered',NULL,NULL,NULL,0,NULL,2002,'2002','year','2006','year',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.name = 'Run-A-Way Train' AND c.park = 'Splash Kingdom Waterpark' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
