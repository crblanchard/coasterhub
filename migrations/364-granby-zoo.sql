-- Granby Zoo / Zoo de Granby (Granby, Québec), from Carter's screenshots,
-- 2026-12-08. Pin: Wikidata Q3576020.
-- Python Panique: L&T Systems, opened 2008-07-11 as Anaconda (Captain
-- Coaster: 36 ft, 820 ft, 30 mph, 0 inversions; Guide-O-Parc: L&T, 2008).
-- No model: the site has no L&T compact-coaster string, and NULL beats a guess.
-- Comet Jr.: wood, opened 1973, closed at an unknown date.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Granby Zoo', 45.4172, -72.7233, 'Canada', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Granby Zoo');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
  ('Python Panique','Granby Zoo','Steel','L&T Systems',NULL,36,30,820,0,NULL,2008,'2008-07-11','day',NULL,NULL,1),
  ('Comet Jr.','Granby Zoo','Wood',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1973,'1973','year','?','unknown',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Anaconda', 'rcdb', date('now') FROM coasters WHERE name = 'Python Panique' AND park = 'Granby Zoo' AND NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = coasters.id AND a.former_name = 'Anaconda');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'Granby Zoo' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
