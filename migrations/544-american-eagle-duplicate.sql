-- Carter, 2026-12-24: "Delete all three" of foxrat64's empty duplicates. Dragon
-- Challenge (2) and Stardust Racers (2) had already gone through the review by
-- then; this is the third. Nobody had a ride on it, foxrat64 has both real sides
-- (157, 158). Guarded, so a ride logged first keeps it.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', name, NULL, json_object('id', id, 'park', park) FROM coasters WHERE id = 7194 AND name = 'The American Eagle (2)' AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM coasters WHERE id = 7194 AND name = 'The American Eagle (2)' AND id NOT IN (SELECT coaster_id FROM rides);
