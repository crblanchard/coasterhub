-- 625: every Wonderland Eurasia coaster closed in 2019 (Carter, 2026-12-26: "call
-- the wonderland eurasia coasters as closed 2019 ... 2019-2019 for a bunch is okay").
-- The park only opened that March, so the ones with no opening date are 2019 too.
UPDATE coasters SET closed = '2019', closedPrec = 'year' WHERE park = 'Wonderland Eurasia' AND (closed IS NULL OR closed = '?');
UPDATE coasters SET opened = '2019', openedPrec = 'year', yr = 2019 WHERE park = 'Wonderland Eurasia' AND opened IS NULL;
