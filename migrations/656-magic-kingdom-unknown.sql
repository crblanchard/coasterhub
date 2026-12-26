-- 656: "Unknown" at Magic Kingdom (3119) off the site (Carter, 2026-12-26: "what's unknown at magic kingdom remove it"). It is the announced
-- Maleficent coaster, not open and with no name, date or stats. One rider (themeparkodyssey) had it by mistake; archived first, why
-- 'before 656 delete 3119 Unknown'. The review's record of it is set to reject, so it is not offered again until someone wants it.
DELETE FROM rides WHERE coaster_id = 3119 AND EXISTS (SELECT 1 FROM coasters WHERE id = 3119 AND name = 'Unknown' AND park = 'Magic Kingdom');
DELETE FROM open_links WHERE coaster_id = 3119 AND EXISTS (SELECT 1 FROM coasters WHERE id = 3119 AND name = 'Unknown' AND park = 'Magic Kingdom');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.id = 3119 AND c.name = 'Unknown' AND c.park = 'Magic Kingdom';
DELETE FROM coasters WHERE id = 3119 AND name = 'Unknown' AND park = 'Magic Kingdom' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE open_reviews SET decision = 'reject' WHERE kind = 'add' AND source = 'coasterpedia' AND ref = 'Unknown Maleficent Coaster (Magic Kingdom)' AND decision = 'approve';
