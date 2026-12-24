-- Carter, 2026-12-24: "Delete empty parks". Left behind by rider adds that were since
-- merged or rejected; neither has a coaster, a former name or a fair.
DELETE FROM parks WHERE name IN ('IAAPA Expo 2024', 'Dudley Zoo') AND region IS NULL AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
