-- 735: 18 coasters Bradley Edholm's import added that the site already had. Carter: "11 duplicates yes. Greenland
-- yes. Formosan yes. Vinwonders yes. Dam sen yes. Dreamland yes but it should be called Busy Bee Coaster rename it.
-- Supi use my screenshot and make it whichever he doesn't have" (2026-12-28).
-- Nobody holds both copies of any pair, so no count moves. Bradley and coaster-nomad (Ladybug) archived first.
-- Greenland: no source says whether Fujin or Raijin was the blue side, and those names are retired, so the two rows
-- take today's colours (Blue is Hikoboshi, stand-up; Pink is Orihime, sit-down). Everyone on one is on both.
-- Suoi Tien: Bradley has all three operating rides, so "Roller Coaster" (8169, no riders) becomes the closed one,
-- Mini Roller Coaster (Old). Its Vekoma credit came from an unnamed open-data item and is dropped, not moved.
-- Skyrush is under construction there: no year given ('soon') because "2026" is nearly over and would show it open.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 735 bedholm duplicates', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT user_slug s FROM rides WHERE coaster_id IN (7805,7777,7950,7947,8016,8017,8018,8024,8025,8041,8052,7861,7862,7860,8120,7925,7926,7980) UNION SELECT user_slug FROM rankings WHERE coaster_id IN (7805,7777,7950,7947,8016,8017,8018,8024,8025,8041,8052,7861,7862,7860,8120,7925,7926,7980)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 735 bedholm duplicates');

WITH r(i,n) AS (VALUES (2223,'Milky Way (Blue)'),(5706,'Milky Way (Pink)'),(1538,'Busy Bee Coaster'),(8169,'Mini Roller Coaster (Old)')) INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', r.n, NULL, json_object('id', c.id, 'from', c.name, 'park', c.park, 'via', 'sql') FROM r JOIN coasters c ON c.id = r.i WHERE c.name <> r.n;

INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (2223, 'Milky Way (Fujin)', 'search', '2026-12-28'), (5706, 'Milky Way (Raijin)', 'search', '2026-12-28'), (2223, 'Milky Way (Hikoboshi)', 'search', '2026-12-28'), (5706, 'Milky Way (Orihime)', 'search', '2026-12-28'), (1538, 'Betty''s Beehive Coaster', 'rename', '2026-12-28');

WITH r(i,n) AS (VALUES (2223,'Milky Way (Blue)'),(5706,'Milky Way (Pink)'),(1538,'Busy Bee Coaster'),(8169,'Mini Roller Coaster (Old)')) UPDATE coasters SET name = r.n FROM r WHERE coasters.id = r.i AND coasters.name <> r.n;

WITH m(f,t) AS (VALUES (7805,829),(7777,6630),(7950,3089),(7947,883),(8016,1974),(8017,327),(8018,6610),(8024,1100),(8025,1102),(8041,2588),(8052,5741),(7861,2223),(7862,5706),(7860,2222),(8120,2490),(7925,2341),(7926,6764),(7980,1538)) INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM m JOIN coasters f ON f.id = m.f JOIN coasters t ON t.id = m.t;

WITH m(f,t) AS (VALUES (7805,829),(7777,6630),(7950,3089),(7947,883),(8016,1974),(8017,327),(8018,6610),(8024,1100),(8025,1102),(8041,2588),(8052,5741),(7861,2223),(7862,5706),(7860,2222),(8120,2490),(7925,2341),(7926,6764),(7980,1538)) INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT t.id, f.name, 'search', '2026-12-28' FROM m JOIN coasters f ON f.id = m.f JOIN coasters t ON t.id = m.t WHERE f.name <> 'Unknown' AND f.name <> t.name;

WITH m(f,t) AS (VALUES (7805,829),(7777,6630),(7950,3089),(7947,883),(8016,1974),(8017,327),(8018,6610),(8024,1100),(8025,1102),(8041,2588),(8052,5741),(7861,2223),(7862,5706),(7860,2222),(8120,2490),(7925,2341),(7926,6764),(7980,1538)) UPDATE rides SET coaster_id = m.t FROM m WHERE rides.coaster_id = m.f;

WITH m(f,t) AS (VALUES (7805,829),(7777,6630),(7950,3089),(7947,883),(8016,1974),(8017,327),(8018,6610),(8024,1100),(8025,1102),(8041,2588),(8052,5741),(7861,2223),(7862,5706),(7860,2222),(8120,2490),(7925,2341),(7926,6764),(7980,1538)) UPDATE rankings SET coaster_id = m.t FROM m WHERE rankings.coaster_id = m.f AND NOT EXISTS (SELECT 1 FROM rankings k WHERE k.user_slug = rankings.user_slug AND k.coaster_id = m.t);

DELETE FROM coaster_aliases WHERE coaster_id IN (7805,7777,7950,7947,8016,8017,8018,8024,8025,8041,8052,7861,7862,7860,8120,7925,7926,7980);

DELETE FROM coasters WHERE id IN (7805,7777,7950,7947,8016,8017,8018,8024,8025,8041,8052,7861,7862,7860,8120,7925,7926,7980) AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);

UPDATE activity SET detail = json_set(detail, '$.park', CASE json_extract(detail, '$.park') WHEN 'Pouget Groupe' THEN 'Pouzet Group' ELSE 'Rowdy Bear''s Funpark' END) WHERE kind = 'coaster_added' AND json_extract(detail, '$.park') IN ('Pouget Groupe', 'Rowdy Bear Ridge Adventure Park');

DELETE FROM parks WHERE name IN ('Pouget Groupe', 'Rowdy Bear Ridge Adventure Park') AND NOT EXISTS (SELECT 1 FROM coasters c WHERE c.park = parks.name);

INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Pouzet Group', 'Pouget Groupe', 'search', '2026-12-28'), ('Rowdy Bear''s Funpark', 'Rowdy Bear Ridge Adventure Park', 'search', '2026-12-28');

WITH v(i,o,cl) AS (VALUES (7908,2000,NULL),(7909,2015,NULL),(7907,2008,NULL),(8169,2012,2015)) UPDATE coasters SET yr = v.o, opened = CAST(v.o AS TEXT), openedPrec = 'year', closed = CAST(v.cl AS TEXT), closedPrec = CASE WHEN v.cl IS NULL THEN NULL ELSE 'year' END, manu = CASE WHEN id = 8169 THEN NULL ELSE manu END FROM v WHERE coasters.id = v.i AND coasters.opened IS NULL;

INSERT INTO coasters (id, name, park, type, laps, openedPrec) SELECT MAX((SELECT MAX(id) FROM coasters), (SELECT COALESCE(MAX(json_extract(detail,'$.id')),0) FROM activity WHERE kind='coaster_added')) + 1, 'Skyrush', 'Suối Tiên Theme Park', 'Steel', 1, 'soon' WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Skyrush' AND park = 'Suối Tiên Theme Park');

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.name = 'Skyrush' AND c.park = 'Suối Tiên Theme Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
