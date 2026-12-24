-- Carter, 2026-12-24: "Merge Munich Looping" (jamesboyle115's add at Hyde Park Winter
-- Wonderland) into Olympia Looping @ Barth Family, the same ride. The empty
-- Winter Wonderland park the add created goes too.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM coasters f JOIN coasters t ON t.id = 1569 AND t.name = 'Olympia Looping' WHERE f.id = 7206 AND f.name LIKE 'Munich Looping%';
UPDATE rides SET coaster_id = 1569 WHERE coaster_id = 7206 AND EXISTS (SELECT 1 FROM coasters WHERE id = 7206 AND name LIKE 'Munich Looping%');
DELETE FROM coasters WHERE id = 7206 AND name LIKE 'Munich Looping%' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
DELETE FROM parks WHERE name = 'Hyde Park Winter Wonderland' AND region IS NULL AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
