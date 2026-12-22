-- 509: four category notes ended in the day they were made, "(2026-12-14)", and
-- /categories shows the note to riders (Carter, 2026-12-22: "Why do some have a
-- date"). A note is the model name only; `created` already holds the date.
UPDATE clone_groups SET note = substr(note, 1, length(note) - 13) WHERE note LIKE '% (2026-__-__)';
