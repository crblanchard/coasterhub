-- 729: Bradley Edholm's (bedholm) misspelled entries go to the right ones (2026-12-28).
-- Carter, from the list of changes: "Clear the list headings ones. Moved to the right entry yes.
-- Same coaster corrected park yes. Deleted in no one's account yes. Wait on the last eight".
-- Count 2,190 -> 2,187: only the three ": 1 Credit" list headings go; the real coaster under each
-- (1696, 7234, 7964) is already in the rider's credits. bedholm and elias-proost archived first.
-- NOT done, waiting for Carter: the eight counted twice. 8129>1419, 8130>1415, 8131>1736, 8132>1418,
-- 8127>4622 (Tusenfyrd) and 8124>866, 8125>870, 8126>871 (Parc Saint Pual). So those two parks stay.

INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 729 bedholm tidy', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id IN (7971,7972,7973,7943,7944,7945,7931,7932,6772,8004,8005,7949,8133,8147,7873,8139,7942,7781,7782,8112,8113,8114,8115,7880,7907,7908,7909,7937,8048,7964)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 729 bedholm tidy');

INSERT OR IGNORE INTO parks (name, lat, lon, region, travel, city) VALUES ('Sommerrodelbahn Grafenau', 48.85157, 13.3933, 'Germany', 0, 'Grafenau');

WITH m(f,t) AS (VALUES (7971,1417),(7972,1416),(7973,1737),(7943,868),(7944,869),(7945,4478),(7931,6283),(7932,6448),(6772,6213),(8004,1240),(8005,1241)) INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM m JOIN coasters f ON f.id = m.f JOIN coasters t ON t.id = m.t;

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', name, NULL, json_object('id', id, 'park', park, 'via', 'sql') FROM coasters WHERE id IN (7949,8133,8147,7873,8139);

WITH m(f,t) AS (VALUES (7971,1417),(7972,1416),(7973,1737),(7943,868),(7944,869),(7945,4478),(7931,6283),(7932,6448),(6772,6213),(8004,1240),(8005,1241)) UPDATE rides SET coaster_id = m.t FROM m WHERE rides.coaster_id = m.f AND EXISTS (SELECT 1 FROM coasters WHERE id = m.t);

WITH m(f,t) AS (VALUES (7971,1417),(7972,1416),(7973,1737),(7943,868),(7944,869),(7945,4478),(7931,6283),(7932,6448),(6772,6213),(8004,1240),(8005,1241)) UPDATE rankings SET coaster_id = m.t FROM m WHERE rankings.coaster_id = m.f AND NOT EXISTS (SELECT 1 FROM rankings k WHERE k.user_slug = rankings.user_slug AND k.coaster_id = m.t);

UPDATE OR IGNORE coaster_aliases SET coaster_id = 6448 WHERE coaster_id = 7932;

DELETE FROM rides WHERE coaster_id IN (7949, 8133, 8147) AND user_slug = 'bedholm' AND d IS NULL AND about IS NULL;

DELETE FROM coasters WHERE id IN (7971,7972,7973,7943,7944,7945,7931,7932,6772,8004,8005,7949,8133,8147,7873,8139) AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);

WITH r(id,p) AS (VALUES (7942,'Parc Saint Paul'),(7781,'Chuanlord Holiday Manor'),(7782,'Chuanlord Holiday Manor'),(8112,'Chuanlord Holiday Manor'),(8113,'Chuanlord Holiday Manor'),(8114,'Chuanlord Holiday Manor'),(8115,'Chuanlord Holiday Manor'),(7880,'Paleontology Fantasy Park'),(7907,'Suối Tiên Theme Park'),(7908,'Suối Tiên Theme Park'),(7909,'Suối Tiên Theme Park'),(7937,'Särkänniemi'),(8048,'Drew Exposition'),(7964,'Sommerrodelbahn Grafenau')) UPDATE coasters SET park = r.p FROM r WHERE coasters.id = r.id AND coasters.park <> r.p;

WITH r(id,p) AS (VALUES (7942,'Parc Saint Paul'),(7781,'Chuanlord Holiday Manor'),(7782,'Chuanlord Holiday Manor'),(8112,'Chuanlord Holiday Manor'),(8113,'Chuanlord Holiday Manor'),(8114,'Chuanlord Holiday Manor'),(8115,'Chuanlord Holiday Manor'),(7880,'Paleontology Fantasy Park'),(7907,'Suối Tiên Theme Park'),(7908,'Suối Tiên Theme Park'),(7909,'Suối Tiên Theme Park'),(7937,'Särkänniemi'),(8048,'Drew Exposition'),(7964,'Sommerrodelbahn Grafenau')) UPDATE activity SET detail = json_set(detail, '$.park', r.p) FROM r WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = r.id AND json_extract(detail, '$.park') <> r.p;

WITH p(o,n) AS (VALUES ('Chaunlord Holiday Manor','Chuanlord Holiday Manor'),('Palenteology Fantasy Park','Paleontology Fantasy Park'),('Suôí Tiên Park','Suối Tiên Theme Park'),('Särkänniemi Amusement Park','Särkänniemi'),('Bodet, Jeffrey','Jeffrey Bodet'),('Bufkens, René (ex-Marc)','Rene Bufkens'),('August Schneider','Fredy Schneider Schausteller'),('Drew Expositions','Drew Exposition')) UPDATE activity SET detail = json_set(detail, '$.park', p.n) FROM p WHERE kind = 'coaster_added' AND json_extract(detail, '$.park') = p.o;

WITH p(o,n) AS (VALUES ('Chaunlord Holiday Manor','Chuanlord Holiday Manor'),('Palenteology Fantasy Park','Paleontology Fantasy Park'),('Suôí Tiên Park','Suối Tiên Theme Park'),('Särkänniemi Amusement Park','Särkänniemi'),('Bodet, Jeffrey','Jeffrey Bodet'),('Bufkens, René (ex-Marc)','Rene Bufkens'),('August Schneider','Fredy Schneider Schausteller'),('Drew Expositions','Drew Exposition')) UPDATE activity SET subject = p.n FROM p WHERE kind = 'rides' AND subject = p.o;

DELETE FROM parks WHERE name IN ('Chaunlord Holiday Manor','Palenteology Fantasy Park','Suôí Tiên Park','Särkänniemi Amusement Park','Bodet, Jeffrey','Bufkens, René (ex-Marc)','August Schneider','Drew Expositions') AND NOT EXISTS (SELECT 1 FROM coasters c WHERE c.park = parks.name);

WITH p(o,n) AS (VALUES ('Chaunlord Holiday Manor','Chuanlord Holiday Manor'),('Palenteology Fantasy Park','Paleontology Fantasy Park'),('Suôí Tiên Park','Suối Tiên Theme Park'),('Särkänniemi Amusement Park','Särkänniemi'),('Bodet, Jeffrey','Jeffrey Bodet'),('Bufkens, René (ex-Marc)','Rene Bufkens'),('August Schneider','Fredy Schneider Schausteller'),('Drew Expositions','Drew Exposition')) INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT n, o, 'search', '2026-12-28' FROM p WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = p.o);
