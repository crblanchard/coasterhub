-- 448: remove "Unknown" at Gold Reef City (id 4302). It came from Wikidata
-- Q28649619, whose only label is Dutch, "Golden Loop": a duplicate of the
-- park's Golden Loop (2263). No logs, sources or matches (Carter, 2026-12-14).
-- The add is marked rejected so the weekly matcher stops offering it.
UPDATE open_reviews SET decision = 'reject', note = 'Golden Loop @ Gold Reef City (duplicate of #2263, removed 2026-12-14)' WHERE kind = 'add' AND source = 'wikidata' AND ref = 'Q28649619';
DELETE FROM clone_members WHERE coaster = 4302;
DELETE FROM coasters WHERE id = 4302 AND name = 'Unknown' AND park = 'Gold Reef City' AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM activity WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 4302 AND json_extract(detail, '$.park') = 'Gold Reef City';
