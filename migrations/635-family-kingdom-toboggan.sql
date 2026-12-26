-- 635: "Grant Strand Amusement Park" (5202) was Family Kingdom's Toboggan (7076) entered twice. Carter, 2026-12-26: "yes merge".
-- Nobody had ridden or ranked either, so no rider to archive. The empty park row goes too. 5202 is now a deleted id: never reuse.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM coasters f JOIN coasters t ON t.id = 7076 AND t.name = 'Toboggan' AND t.park = 'Family Kingdom Amusement Park' WHERE f.id = 5202 AND f.park = 'Grant Strand Amusement Park';
UPDATE coasters SET closed = '1970', closedPrec = 'year' WHERE id = 7076 AND park = 'Family Kingdom Amusement Park' AND closed = '?';
DELETE FROM coasters WHERE id = 5202 AND park = 'Grant Strand Amusement Park' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
DELETE FROM clone_members WHERE coaster = 5202 AND NOT EXISTS (SELECT 1 FROM coasters WHERE id = 5202);
DELETE FROM coaster_sources WHERE coaster_id = 5202 AND NOT EXISTS (SELECT 1 FROM coasters WHERE id = 5202);
DELETE FROM parks WHERE name = 'Grant Strand Amusement Park' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Grant Strand Amusement Park');
