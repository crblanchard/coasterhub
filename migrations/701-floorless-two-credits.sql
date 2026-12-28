-- 701: stand-ups converted to floorless may be counted as two credits, like a Moebius coaster (Carter, 2026-12-28: "where you can make it two
-- credits only if you really really want. They should be vortex cga mantis cedar point apocalypse sfa"). mobius = 2: its own tick, off by default.
-- Run after the worker that reads 2 separately is live, or a Moebius default would switch these on.
UPDATE coasters SET mobius = 2 WHERE id IN (37, 110, 182) AND name IN ('Patriot', 'Rougarou', 'Firebird') AND mobius IS NULL;
