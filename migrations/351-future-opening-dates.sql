-- Future rides with no opening date. Coasterpedia gives one ("opening" =
-- 2027, March 2028, 19 February 2027 ...) but the import left `opened` and
-- `yr` blank, so the site showed ~35 unbuilt rides as operating (no date = open)
-- instead of Under construction. (Carter, 2026-12-08: "run it back".)
-- Rides marked 'soon' (announced, no year) keep it for a 2026 date, which would
-- otherwise flip them to operating; with 2027+ they get the year.
-- "2026 or later" / "2027 or later" become 'soon' (Opening soon).
-- Also: Episodia Gliwice's two unnamed rides (Gerstlauer, Zierer) were both
-- "Unknown"; the second is "Unknown (2)", and the first gets its 2027 date.

UPDATE coasters SET opened = CAST(yr AS TEXT), openedPrec = 'year' WHERE opened IS NULL AND yr >= 2026 AND (openedPrec IS NULL OR openedPrec = 'year');

UPDATE coasters SET opened = x.v, openedPrec = 'year', yr = CAST(x.v AS INTEGER) FROM (SELECT o.coaster_id AS cid, MIN(r.v) AS v FROM open_links o JOIN open_raw r ON r.source = o.source AND r.ref = o.ref WHERE r.k = 'opening' AND r.v GLOB '202[6-9]' GROUP BY o.coaster_id) x WHERE coasters.id = x.cid AND coasters.opened IS NULL AND coasters.yr IS NULL AND (coasters.openedPrec IS NULL OR (coasters.openedPrec = 'soon' AND x.v >= '2027'));

UPDATE coasters SET opened = '2027-03', openedPrec = 'month', yr = 2027 WHERE id = 2238 AND name = 'Durango' AND opened IS NULL;

UPDATE coasters SET opened = '2028-03', openedPrec = 'month', yr = 2028 WHERE id = 2226 AND name = 'Wadatsumi' AND opened IS NULL;

UPDATE coasters SET opened = '2027-02-19', openedPrec = 'day', yr = 2027 WHERE id = 2521 AND name = 'Masters of Spinjitsu' AND opened IS NULL;

UPDATE coasters SET openedPrec = 'soon' WHERE id IN (2389, 2254, 4180) AND opened IS NULL AND yr IS NULL AND openedPrec IS NULL;

UPDATE coasters SET opened = '2027', openedPrec = 'year', yr = 2027 WHERE id = 3348 AND park = 'Episodia Gliwice' AND opened IS NULL;

UPDATE coasters SET name = 'Unknown (2)' WHERE id = 5902 AND park = 'Episodia Gliwice' AND name = 'Unknown';
