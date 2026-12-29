-- 774: one model for every Vekoma Roller Skater (Carter, 2026-12-29: "Vekoma roller skater should be one model the separate categories are
-- correct tho"). Undoes the model half of 571-573. Categories, their members and everyone's rankings are untouched; 216 now sorts by length.
UPDATE coasters SET model = 'Vekoma Roller Skater' WHERE model IN ('Vekoma Roller Skater (207m)', 'Vekoma Roller Skater (335m)');
