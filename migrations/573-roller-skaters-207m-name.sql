-- 573: the small Roller Skaters are named for their variant too (Carter, 2026-12-24: "call the small ones Vekoma Roller
-- Skaters (207m) too"). Both statements by exact name, so the 335m ones are untouched.
UPDATE coasters SET model = 'Vekoma Roller Skater (207m)' WHERE model = 'Vekoma Roller Skater';
UPDATE clone_groups SET name = 'Vekoma Roller Skaters (207m)', note = 'Vekoma Roller Skater (207m)' WHERE name = 'Vekoma Roller Skaters';
