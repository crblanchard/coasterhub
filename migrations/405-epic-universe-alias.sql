-- 405: Carter, 2026-12-10: drop "Epic Universe" as a former name of Universal
-- Epic Universe. It was the working name, not a rename riders need to see.
-- Its park photos are stored under the current name, so nothing hangs off it.
DELETE FROM park_aliases WHERE park = 'Universal Epic Universe' AND former_name = 'Epic Universe';
