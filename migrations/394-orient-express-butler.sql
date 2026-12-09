-- Orient Express (1) (583) at Butler Amusements merges into the plain Orient
-- Express there (1159) (Carter, 2026-12-09: "merge orient express and orient
-- express (1) to without the number"). 583: colegarff's ride and ranking (#469);
-- 1159: bugmonster1 and robbiebacc. Orient Express (2) (584) is untouched.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park) FROM coasters a JOIN coasters b ON b.id = 1159 WHERE a.id = 583 AND a.name = 'Orient Express (1)';
UPDATE rides SET coaster_id = 1159 WHERE coaster_id = 583;
UPDATE OR IGNORE rankings SET coaster_id = 1159 WHERE coaster_id = 583;
UPDATE OR IGNORE open_links SET coaster_id = 1159 WHERE coaster_id = 583;
UPDATE OR IGNORE coaster_sources SET coaster_id = 1159 WHERE coaster_id = 583;
DELETE FROM rankings WHERE coaster_id = 583;
DELETE FROM open_links WHERE coaster_id = 583;
DELETE FROM coaster_sources WHERE coaster_id = 583;
DELETE FROM open_matches WHERE coaster_id = 583;
DELETE FROM clone_members WHERE coaster = 583;
DELETE FROM coasters WHERE id = 583 AND id NOT IN (SELECT coaster_id FROM rides);
-- Ran 2026-12-09, one statement at a time (empty deletes skipped).
