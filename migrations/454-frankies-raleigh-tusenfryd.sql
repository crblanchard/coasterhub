-- 454: Carter, 2026-12-14.
-- Frankie's (Raleigh) Spinning Coaster: SBF Visa spinner (MX612), opened 2023.
UPDATE coasters SET manu = 'SBF Visa', model = 'SBF Visa Spinner', inv = 0, yr = 2023, opened = '2023', openedPrec = 'year' WHERE park = 'Frankie''s (Raleigh)' AND name = 'Spinning Coaster' AND manu IS NULL;
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE g.name = 'SBF Visa Spinners' AND c.park = 'Frankie''s (Raleigh)' AND c.name = 'Spinning Coaster' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id) AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
-- Tusenfryd "Unknown" (4623) = Wikidata Q1426900, labelled only in de/nb as
-- "SuperSplash": a duplicate of Super Splash (1416). No logs ("probably remove").
UPDATE open_reviews SET decision = 'reject', note = 'SuperSplash @ Tusenfryd (duplicate of #1416, removed 2026-12-14)' WHERE kind = 'add' AND source = 'wikidata' AND ref = 'Q1426900';
DELETE FROM clone_members WHERE coaster = 4623;
DELETE FROM coasters WHERE id = 4623 AND name = 'Unknown' AND park = 'Tusenfryd' AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM activity WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 4623 AND NOT EXISTS (SELECT 1 FROM coasters WHERE id = 4623);
