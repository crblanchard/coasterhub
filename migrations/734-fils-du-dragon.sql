-- 734: Fils du Dragon (7939, held only by bedholm, unranked) is Fort des Pirates (855) under its first name
-- (ridden.fr, captaincoaster 5926). Carter, 2026-12-28, asked "merge ... taking them to 2,212?": "Yeah".
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 734 fils du dragon', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT user_slug s FROM rides WHERE coaster_id = 7939 UNION SELECT user_slug FROM rankings WHERE coaster_id = 7939) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 734 fils du dragon');

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM coasters f JOIN coasters t ON t.id = 855 WHERE f.id = 7939 AND f.name = 'Fils du Dragon';

-- 733 gave them an undated Fort des Pirates row for this same ride; the original row (118017) takes its place.
DELETE FROM rides WHERE user_slug = 'bedholm' AND coaster_id = 855 AND d IS NULL AND about IS NULL AND EXISTS (SELECT 1 FROM rides r WHERE r.id = 118017 AND r.coaster_id = 7939);

UPDATE rides SET coaster_id = 855 WHERE coaster_id = 7939;

DELETE FROM coasters WHERE id = 7939 AND name = 'Fils du Dragon' AND NOT EXISTS (SELECT 1 FROM rides WHERE coaster_id = 7939) AND NOT EXISTS (SELECT 1 FROM rankings WHERE coaster_id = 7939);

INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 855, 'Fils du Dragon', NULL, '2026-12-28' WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases WHERE coaster_id = 855 AND former_name = 'Fils du Dragon');
