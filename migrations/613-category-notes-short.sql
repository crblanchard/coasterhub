-- 613: a category's `note` is shown to riders under its name. Two held working notes and dates (Carter, 2026-12-25: "Why's this blue fire text so
-- long?"). Keep a note to the maker and model only; reasons go in the migration's comments.
UPDATE clone_groups SET note = CASE name WHEN 'Blue Fire clones' THEN 'MACK Launch' ELSE 'Heege / Sunkid Butterfly' END WHERE (name = 'Blue Fire clones' AND note LIKE '%hand-picked%') OR (name = 'Butterflies' AND note LIKE '%(2026-%');
