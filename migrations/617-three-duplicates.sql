-- 617: Carter, 2026-12-25: "7 yes please" (the possible duplicates). None of the three rows deleted
-- STATUS: run on D1 2026-12-25.
-- has a ride or a ranking, so nobody's list changes and no rider copy is needed.
-- * Texas Tornado: Frontierland "Western" and "Family" Theme Park are both the Morecambe park, twice.
--   Family keeps its nine coasters; 5611 is the duplicate of 3623's ride. The one-coaster Western
--   page goes and its name finds the other.
-- * Big Rock Amusements: one rider added "Dragon", then "Dragon Coaster" three minutes later and
--   logged only the second (with Dragon Wagon, which is another ride). 7186 goes.
-- * Fiesta Express: ran at Cypress Gardens 2004-2008, whose coasters we keep under Legoland Florida
--   (Galaxy Spin, Starliner). 5508 has the stats and the relocation link, so it moves there from the
--   Peppa Pig park next door (opened 2022) and the bare 6708 goes.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', f.park, 'via', 'sql') FROM coasters f JOIN coasters t ON (f.id = 5611 AND t.id = 3623) OR (f.id = 7186 AND t.id = 7191) OR (f.id = 6708 AND t.id = 5508);
DELETE FROM same_ride WHERE ride = 3623 AND coaster IN (3623, 5611);
DELETE FROM coasters WHERE id IN (5611, 7186, 6708) AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE coasters SET park = 'Frontierland Family Theme Park' WHERE id = 3623 AND park = 'Frontierland Western Theme Park';
UPDATE coasters SET park = 'Legoland Florida' WHERE id = 5508 AND park = 'Peppa Pig Theme Park (Winter Haven)';
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 7191, 'Dragon', 'search', date('now') WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases WHERE coaster_id = 7191 AND former_name = 'Dragon');
INSERT INTO park_aliases (park, former_name) SELECT 'Frontierland Family Theme Park', 'Frontierland Western Theme Park' WHERE NOT EXISTS (SELECT 1 FROM park_aliases WHERE former_name = 'Frontierland Western Theme Park');
DELETE FROM parks WHERE name = 'Frontierland Western Theme Park' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Frontierland Western Theme Park');
