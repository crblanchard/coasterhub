-- 522: Tropic Falls Theme Park (Foley, Alabama) was The Park at OWA, 2017-2022
-- (Carter, 2026-12-22: "tropic falls was formerly OWA Adventure Park or
-- something similar right" -> "Add former name"). It took the new name when the
-- indoor water park was added in 2022 (Coasterpedia, Coaster Gallery, City of
-- Foley). A former name only: nothing is renamed, so no activity row.
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT 'Tropic Falls Theme Park', 'The Park at OWA', 'coasterpedia', '2026-12-22' WHERE EXISTS (SELECT 1 FROM parks WHERE name = 'Tropic Falls Theme Park');
