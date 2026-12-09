-- 400: tidy thetalbothound's 2026-12-09 additions (run on D1 2026-12-09).
--
-- 1. "Hasenhorn Rodelbahn" @ new park "Hasenhorn" (6564) was a duplicate of
--    "Hasenhorn Coaster" @ "Hasenhorn Rodelbahn" (2863). Merge: activity row,
--    move the ride and any ranking, alias the old name, delete the row, then the
--    now-empty park "Hasenhorn".
-- 2. "Ice Mountain" (6562) went in at a new park "Mellors Showman"; the site
--    already has the travelling "Mellors Group". Move it there (its coaster_added
--    row too) and delete the empty park.
-- 3. Four new parks came in with no region/pin. Kinzler Family is a German
--    showman (travelling, no pin). Spielplatz Längmuur is Bern's adventure
--    playground (Langmauerweg 20A). The two Chinese ones are estimated pins
--    (missing-parks.md): Xinda Jinmao Plaza, Baiyun, Guangzhou; Children's
--    Carnival, Xinbei, Changzhou.
-- Hydro (6566, a water chute at Oakwood) is left alone until 2026-12-10.

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park) FROM coasters a JOIN coasters b ON b.id = 2863 WHERE a.id = 6564 AND NOT EXISTS (SELECT 1 FROM activity x WHERE x.kind='coaster_merged' AND json_extract(x.detail,'$.from')=6564);
UPDATE rides SET coaster_id = 2863 WHERE coaster_id = 6564;
UPDATE rankings SET coaster_id = 2863 WHERE coaster_id = 6564 AND NOT EXISTS (SELECT 1 FROM rankings r2 WHERE r2.user_slug = rankings.user_slug AND r2.coaster_id = 2863);
DELETE FROM rankings WHERE coaster_id = 6564;
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (2863, 'Hasenhorn Rodelbahn', 'rcdb', date('now'));
DELETE FROM coasters WHERE id = 6564 AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM parks WHERE name = 'Hasenhorn' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Hasenhorn');

UPDATE coasters SET park='Mellors Group' WHERE id=6562 AND park='Mellors Showman' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park='Mellors Group' AND name='Ice Mountain');
UPDATE activity SET detail=json_set(detail,'$.park','Mellors Group') WHERE kind='coaster_added' AND json_extract(detail,'$.id')=6562;
DELETE FROM parks WHERE name='Mellors Showman' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park='Mellors Showman');

UPDATE parks SET region = CASE name WHEN 'Kinzler Family' THEN 'Germany' WHEN 'Spielplatz Längmuur' THEN 'Switzerland' ELSE 'China' END, travel = CASE name WHEN 'Kinzler Family' THEN 1 ELSE 0 END, lat = CASE name WHEN 'Spielplatz Längmuur' THEN 46.9511 WHEN 'B. Duck City Funs Xinda Jinmao Plaza' THEN 23.1720 WHEN 'Children’s Carnival' THEN 31.8100 END, lon = CASE name WHEN 'Spielplatz Längmuur' THEN 7.4556 WHEN 'B. Duck City Funs Xinda Jinmao Plaza' THEN 113.3265 WHEN 'Children’s Carnival' THEN 119.9740 END WHERE name IN ('Kinzler Family','Spielplatz Längmuur','B. Duck City Funs Xinda Jinmao Plaza','Children’s Carnival') AND region IS NULL;
