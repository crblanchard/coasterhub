-- Fill coasters.type (Steel / Wood) where it was blank: 1,161 rows, mostly from
-- Coasterpedia park tables, which have no material column. A blank type drops
-- a ride out of every Steel / Wood count and filter. (Carter, 2026-12-08:
-- "continue to look please"; standing ask 2026-11-30 to keep data consistent.)
--
-- Only where the answer is not a guess:
--   1. A linked source says it: Coasterpedia track_material, enwiki type,
--      dewiki typ (Stahl / Holz).
--   2. Otherwise the maker: at least 3 of its typed rides and 95%+ of them one
--      material, the ride's model not saying otherwise, and (for steel) not a
--      pre-1955 ride, when even steel-ride makers built some in wood.
-- Makers with a real mix (Intamin, Butlin's, Traver, S&S) and rides with no
-- maker are left blank. Filling a field on an existing ride: no activity rows.

UPDATE coasters SET type = (SELECT CASE WHEN SUM(r.v LIKE 'Steel%' OR r.v LIKE 'Stahl%') > 0 AND SUM(r.v LIKE 'Wood%' OR r.v LIKE 'Holz%') = 0 THEN 'Steel' WHEN SUM(r.v LIKE 'Wood%' OR r.v LIKE 'Holz%') > 0 AND SUM(r.v LIKE 'Steel%' OR r.v LIKE 'Stahl%') = 0 THEN 'Wood' END FROM open_links o JOIN open_raw r ON r.source = o.source AND r.ref = o.ref WHERE o.coaster_id = coasters.id AND (r.k = 'track_material' OR (r.source = 'enwiki' AND r.k = 'type') OR (r.source = 'dewiki' AND r.k = 'typ'))) WHERE type IS NULL AND EXISTS (SELECT 1 FROM open_links o JOIN open_raw r ON r.source = o.source AND r.ref = o.ref WHERE o.coaster_id = coasters.id AND (r.k = 'track_material' OR (r.source = 'enwiki' AND r.k = 'type') OR (r.source = 'dewiki' AND r.k = 'typ')) AND (r.v LIKE 'Steel%' OR r.v LIKE 'Stahl%' OR r.v LIKE 'Wood%' OR r.v LIKE 'Holz%'));

UPDATE coasters SET type = 'Steel' WHERE type IS NULL AND coalesce(model, '') NOT LIKE '%Wood%' AND (opened IS NULL OR opened = '?' OR substr(opened, 1, 4) >= '1955') AND manu IN (SELECT manu FROM coasters WHERE manu IS NOT NULL AND type IS NOT NULL GROUP BY manu HAVING COUNT(*) >= 3 AND SUM(type = 'Steel') * 100 >= COUNT(*) * 95);

UPDATE coasters SET type = 'Wood' WHERE type IS NULL AND coalesce(model, '') NOT LIKE '%Steel%' AND manu IN (SELECT manu FROM coasters WHERE manu IS NOT NULL AND type IS NOT NULL GROUP BY manu HAVING COUNT(*) >= 3 AND SUM(type = 'Wood') * 100 >= COUNT(*) * 95);

-- Ran 2026-12-08: 4 by source, 943 Steel by maker, 4 Wood by maker; 214 left
-- blank (126 have no maker). Also: 11 rides stored the maker as the literal
-- word "unknown", which made a fake "unknown" manufacturer page. Blank it.
UPDATE coasters SET manu = NULL WHERE lower(manu) = 'unknown';

-- Bad source stats seen while checking (Coasterpedia): a 63 m tall indoor
-- kiddie coaster and a 10 m long family coaster.
UPDATE coasters SET h = NULL, l = NULL WHERE id = 3282 AND name = 'Dragon Run' AND h > 200;
UPDATE coasters SET l = NULL WHERE id = 839 AND park = 'Suzhou Amusement Land Forest World' AND l < 40;
