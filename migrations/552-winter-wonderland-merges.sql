-- Carter, 2026-12-24: "Merge James's three". jamesboyle115 re-added the Hyde Park
-- Winter Wonderland coasters; they tour, so they belong to their operators:
-- Munich Looping = Olympia Looping (Barth Family), Euro Coaster = Buwalda Family's,
-- Ice Mountain = Crow Family's (Ryan Crow has toured it since 2018, Coasterpedia).
-- The event is listed under each operator so a search for it leads to the rides.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM (VALUES (7210,'Munich Looping',1569),(7211,'Euro Coaster',1578),(7212,'Ice Mountain',1581)) v JOIN coasters f ON f.id = v.column1 AND f.name = v.column2 AND f.park = 'Hyde Park Winter Wonderland' JOIN coasters t ON t.id = v.column3;
DELETE FROM rides WHERE d IS NULL AND coaster_id IN (7210,7211,7212) AND EXISTS (SELECT 1 FROM rides k WHERE k.user_slug = rides.user_slug AND k.d IS NULL AND k.coaster_id = CASE rides.coaster_id WHEN 7210 THEN 1569 WHEN 7211 THEN 1578 ELSE 1581 END);
UPDATE rides SET coaster_id = CASE coaster_id WHEN 7210 THEN 1569 WHEN 7211 THEN 1578 ELSE 1581 END WHERE coaster_id IN (7210,7211,7212);
UPDATE OR IGNORE rankings SET coaster_id = CASE coaster_id WHEN 7210 THEN 1569 WHEN 7211 THEN 1578 ELSE 1581 END WHERE coaster_id IN (7210,7211,7212);
DELETE FROM coasters WHERE id IN (7210,7211,7212) AND park = 'Hyde Park Winter Wonderland' AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM parks WHERE name = 'Hyde Park Winter Wonderland' AND region IS NULL AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
INSERT OR IGNORE INTO fair_events (operator, fair, place, years, note, added) VALUES ('Barth Family', 'Hyde Park Winter Wonderland', 'London', NULL, NULL, date('now')), ('Buwalda Family', 'Hyde Park Winter Wonderland', 'London', NULL, NULL, date('now')), ('Crow Family', 'Hyde Park Winter Wonderland', 'London', NULL, NULL, date('now'));
