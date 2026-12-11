-- Remove "Heidi" (6559) and its park "Roy Cammack Shows" (Carter, 2026-12-11:
-- "delete heidi and the park"). The park had no region, pin or other ride;
-- Heidi had no maker, year or riders. Safe to run twice.
DELETE FROM open_links WHERE coaster_id = 6559;
DELETE FROM coaster_sources WHERE coaster_id = 6559;
DELETE FROM open_matches WHERE coaster_id = 6559;
DELETE FROM clone_members WHERE coaster = 6559;
DELETE FROM rankings WHERE coaster_id = 6559;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', name, NULL, json_object('id', id, 'park', park) FROM coasters WHERE id = 6559 AND park = 'Roy Cammack Shows';
DELETE FROM coasters WHERE id = 6559 AND park = 'Roy Cammack Shows' AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM parks WHERE name = 'Roy Cammack Shows' AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
