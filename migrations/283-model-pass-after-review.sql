-- 283: the model pass after Carter worked through the 2026-11-30 review ("done
-- model pass"). 389 coasters had come in, 329 linked to their moved rides on
-- add (worker linkMovedRide). Run on D1, each dry-run first:
--   282 again: 1 more pair (Screamer, Scandia -> Prairie Screamer, Prairie
--       Playland), then 223 (blank stats from linked stops).
--   226 (stat twins): none new.   224 (source products): none new — park-table
--       rows carry a type, not a product.
--   Park-table type, below: "Kiddie"/"Powered Kiddie" rides take Kiddie (the
--       one kiddie model, whoever built it), except where the name says the
--       product: a Pinfari/DAL/Güven/DPV caterpillar, Big Apple or Wacky Worm is
--       a Wacky Worm (224's Brucomela/Big Apple rule), a Wisdom dragon kiddie a
--       Wisdom Dragon Wagon; a Zamperla "Powered" is Zamperla Powered. 52 rides:
--       37 Kiddie, 8 Wacky Worm, 5 Dragon Wagon, 2 Zamperla Powered.
--   216: 61 rides joined 10 categories (12 Jet Stars, 11 Wacky Worms, 9 Tivolis,
--       8 Galaxis, 7 Boomerangs, 7 Dragon Wagons, 4 SLCs, and one each Volare,
--       Family Gravity Coaster, RES Roller Ball).
-- 112 of the 389 are left with no model: old woodies, customs and rides with no
-- maker, where a model would be a guess. Safe to run twice.
CREATE TABLE IF NOT EXISTS _km AS SELECT id, MAX(m) m FROM (SELECT c.id, CASE WHEN c.manu = 'Zamperla' AND o.v = 'Powered' THEN 'Zamperla Powered' WHEN o.v NOT IN ('Kiddie','Powered Kiddie') THEN NULL WHEN c.manu IN ('Pinfari','DAL Amusement Rides','Güven Lunapark','Güven Amusement Rides Factory','D.P.V. Rides','Levent Lunapark') AND (c.name LIKE '%caterpil%' OR c.name LIKE '%big apple%' OR c.name LIKE '%wacky worm%' OR c.name LIKE '%bruco%') THEN 'Wacky Worm' WHEN c.manu = 'Wisdom Rides' AND c.name LIKE '%dragon%' THEN 'Wisdom Dragon Wagon' ELSE 'Kiddie' END m FROM coasters c JOIN open_links l ON l.coaster_id = c.id AND l.source = 'coasterpedia' JOIN open_raw o ON o.source = 'coasterpedia' AND o.ref = l.ref AND o.k = 'type' WHERE c.model IS NULL) WHERE m IS NOT NULL GROUP BY id;
UPDATE coasters SET model = (SELECT m FROM _km WHERE _km.id = coasters.id) WHERE model IS NULL AND id IN (SELECT id FROM _km);
DROP TABLE IF EXISTS _km;
-- Then 216.
