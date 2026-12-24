-- Carter, 2026-12-24: "and buffalo?" (jamesboyle115's add at Drayton Manor). It is
-- Jormungandr, the Buffalo Coaster / Buffalo Mountain Coaster until 2022
-- (Coasterpedia). They already had Jormungandr, so the two credits become one.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM coasters f JOIN coasters t ON t.id = 991 AND t.name = 'Jormungandr' WHERE f.id = 7209 AND f.name = 'Buffalo';
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 991, v.column1, 'coasterpedia', date('now') FROM (VALUES ('Buffalo Coaster'), ('Buffalo Mountain Coaster')) v WHERE EXISTS (SELECT 1 FROM coasters WHERE id = 991 AND name = 'Jormungandr') AND NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = 991 AND a.former_name = v.column1);
DELETE FROM rides WHERE coaster_id = 7209 AND d IS NULL AND EXISTS (SELECT 1 FROM rides k WHERE k.coaster_id = 991 AND k.user_slug = rides.user_slug);
UPDATE rides SET coaster_id = 991 WHERE coaster_id = 7209 AND EXISTS (SELECT 1 FROM coasters WHERE id = 7209 AND name = 'Buffalo');
DELETE FROM coasters WHERE id = 7209 AND name = 'Buffalo' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
