-- 730: the eight coasters Bradley Edholm (bedholm) had twice, once at Tusenfryd / Parc Saint Paul and
-- once at the import's misspelled "Tusenfyrd" / "Parc Saint Pual". Carter: "Yes" (2026-12-28).
-- Count 2,187 -> 2,179. The rider's own list has each once; all 16 rides are undated. Archived first.
-- A double goes only where its rider also has the right coaster undated; anything else moves over.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 730 bedholm doubles', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id IN (8129,8130,8131,8132,8127,8124,8125,8126)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 730 bedholm doubles');

WITH m(f,t) AS (VALUES (8129,1419),(8130,1415),(8131,1736),(8132,1418),(8127,4622),(8124,866),(8125,870),(8126,871)) INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM m JOIN coasters f ON f.id = m.f JOIN coasters t ON t.id = m.t;

WITH m(f,t) AS (VALUES (8129,1419),(8130,1415),(8131,1736),(8132,1418),(8127,4622),(8124,866),(8125,870),(8126,871)) DELETE FROM rides WHERE d IS NULL AND about IS NULL AND EXISTS (SELECT 1 FROM m JOIN rides k ON k.coaster_id = m.t WHERE m.f = rides.coaster_id AND k.user_slug = rides.user_slug AND k.d IS NULL AND k.about IS NULL);

WITH m(f,t) AS (VALUES (8129,1419),(8130,1415),(8131,1736),(8132,1418),(8127,4622),(8124,866),(8125,870),(8126,871)) UPDATE rides SET coaster_id = m.t FROM m WHERE rides.coaster_id = m.f;

DELETE FROM coasters WHERE id IN (8129,8130,8131,8132,8127,8124,8125,8126) AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);

UPDATE activity SET detail = json_set(detail, '$.park', CASE json_extract(detail, '$.park') WHEN 'Tusenfyrd' THEN 'Tusenfryd' ELSE 'Parc Saint Paul' END) WHERE kind = 'coaster_added' AND json_extract(detail, '$.park') IN ('Tusenfyrd', 'Parc Saint Pual');

DELETE FROM parks WHERE name IN ('Tusenfyrd', 'Parc Saint Pual') AND NOT EXISTS (SELECT 1 FROM coasters c WHERE c.park = parks.name);

INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Tusenfryd', 'Tusenfyrd', 'search', '2026-12-28'), ('Parc Saint Paul', 'Parc Saint Pual', 'search', '2026-12-28');
