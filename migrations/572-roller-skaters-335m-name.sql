-- 572: 571's category and model take Vekoma's own variant name (Carter, 2026-12-24: "if it's a certain type call it vekoma
-- roller skaters (model name?)"): "Vekoma Roller Skaters (335m)".
UPDATE coasters SET model = 'Vekoma Roller Skater (335m)' WHERE model = 'Vekoma Large Roller Skater';
UPDATE clone_groups SET name = 'Vekoma Roller Skaters (335m)', note = 'Vekoma Roller Skater (335m)' WHERE name = 'Vekoma Large Roller Skaters';
UPDATE activity SET subject = 'Vekoma Roller Skaters (335m)' WHERE kind = 'clone_set' AND subject = 'Vekoma Large Roller Skaters';
