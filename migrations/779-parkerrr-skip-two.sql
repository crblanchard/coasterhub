-- 779: Dragon Wagon (added in 778 as a guess) comes back off Parkerrr's list, and it and the second Wild Mouse leave the admin's open lines
-- (Carter, 2026-12-29: "Ok skip those teo").
DELETE FROM rides WHERE user_slug = 'idkparkere' AND coaster_id = 6853 AND d IS NULL AND id > 134208;
UPDATE import_misses SET done = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_slug = 'idkparkere' AND coaster_id IS NULL AND done IS NULL AND name IN ('Dragon Wagon', 'Wild Mouse');
