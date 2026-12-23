-- Carter, 2026-12-23: cameron-edwards added "Mic doogans motocoaster" (7183) at
-- Dreamworld. It is Lost Mine Mayhem (2036), which already carries the former
-- name Mick Doohan's Motocoaster. Merged; the typo is not kept as a former name.
-- Nobody had it saved when this was written; the UPDATE moves any credit that
-- arrives first. Matched by name so a second run does nothing.
UPDATE rides SET coaster_id = 2036 WHERE coaster_id = (SELECT id FROM coasters WHERE id = 7183 AND name = 'Mic doogans motocoaster');
DELETE FROM rides WHERE coaster_id = 2036 AND d IS NULL AND id NOT IN (SELECT MIN(id) FROM rides WHERE coaster_id = 2036 AND d IS NULL GROUP BY user_slug);
UPDATE OR IGNORE rankings SET coaster_id = 2036 WHERE coaster_id = (SELECT id FROM coasters WHERE id = 7183 AND name = 'Mic doogans motocoaster');
INSERT INTO activity (at, kind, subject, detail)
SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'coaster_merged', 'Lost Mine Mayhem',
       json_object('from', 7183, 'to', 2036, 'fromName', name, 'park', park)
FROM coasters WHERE id = 7183 AND name = 'Mic doogans motocoaster';
DELETE FROM coasters WHERE id = 7183 AND name = 'Mic doogans motocoaster';
