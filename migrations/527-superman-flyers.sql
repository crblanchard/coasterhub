-- 527: the category "Superman: Ultimate Flight Flyers" is just "Superman Flyers"
-- (Carter, 2026-12-22). Members and note unchanged. Safe to run twice.
UPDATE clone_groups SET name = 'Superman Flyers' WHERE name = 'Superman: Ultimate Flight Flyers' AND NOT EXISTS (SELECT 1 FROM clone_groups WHERE name = 'Superman Flyers');
