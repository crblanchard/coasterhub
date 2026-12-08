-- Category subtitles (Carter, 2026-12-08): "Roller balls should just say RES
-- Roller Ball below cause that's the model name." A category's subtitle on
-- the rankings is clone_groups.note, and four categories had none, so they
-- fell back to "the same ride at N parks". Each gets its model's name, the
-- way every other model category reads. Re-running sets the same values.
UPDATE clone_groups SET note = 'RES Roller Ball' WHERE name = 'RES Roller Balls' AND (note IS NULL OR note = '');
UPDATE clone_groups SET note = 'Wisdom Go Gator' WHERE name = 'Go Gators' AND (note IS NULL OR note = '');
UPDATE clone_groups SET note = 'SDC Galaxi' WHERE name = 'SDC Galaxis' AND (note IS NULL OR note = '');
UPDATE clone_groups SET note = 'Schwarzkopf Jet Star' WHERE name = 'Schwarzkopf Jet Stars' AND (note IS NULL OR note = '');
