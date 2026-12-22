-- 524: remove "Half Pipe" at Kings Dominion (Carter, 2026-12-22: "delete it i
-- think"). Added from the review on 2026-12-21 on one source, German
-- Wikipedia's Intamin list; no type, model or stats, no other source, nobody
-- has ridden or ranked it. Its open_reviews 'add' row stays, so the review
-- does not offer it again.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', name, NULL, json_object('id', id, 'park', park) FROM coasters WHERE name = 'Half Pipe' AND park = 'Kings Dominion';
DELETE FROM open_facts WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Half Pipe' AND park = 'Kings Dominion');
DELETE FROM open_links WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Half Pipe' AND park = 'Kings Dominion');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Half Pipe' AND park = 'Kings Dominion');
DELETE FROM coasters WHERE name = 'Half Pipe' AND park = 'Kings Dominion' AND NOT EXISTS (SELECT 1 FROM rides r WHERE r.coaster_id = coasters.id) AND NOT EXISTS (SELECT 1 FROM rankings k WHERE k.coaster_id = coasters.id);
