-- 282: relocations found through Coasterpedia's park tables (Carter,
-- 2026-11-30: "please check for relocations"). A park page lists a moved ride
-- at its OLD park while the ride's page lives at its newest home; the import
-- now keeps that link (open_raw k='page'). Where both stops are on the site
-- and matched, and not yet one ride, they are linked here: 22 pairs on
-- 2026-11-30 (Beastie -> Dragon Challenge, Black Hole -> Rocket, Glissade ->
-- Tornado, Hurricane Santa Cruz -> Western Playland, 4 Man Bob -> Gold Rush,
-- Vleermuis -> Bat Glider, Zoomerang -> Recoil, ...). The home is the page's
-- coaster (Coasterpedia keeps a ride's page at its latest home), or that
-- coaster's existing home if it has one. Then 223 fills blank stats.
-- Re-runnable: finds only pairs not yet linked.
CREATE TABLE IF NOT EXISTS _rl (a INTEGER, h INTEGER);
DELETE FROM _rl;
INSERT INTO _rl (a, h) SELECT DISTINCT a.id, COALESCE((SELECT ride FROM same_ride WHERE coaster = b.id), b.id) FROM open_raw o JOIN open_links la ON la.source = 'coasterpedia' AND la.ref = o.ref JOIN open_links lb ON lb.source = 'coasterpedia' AND lb.ref = o.v JOIN coasters a ON a.id = la.coaster_id JOIN coasters b ON b.id = lb.coaster_id WHERE o.source = 'coasterpedia' AND o.k = 'page' AND a.id <> b.id AND a.park <> b.park AND NOT EXISTS (SELECT 1 FROM same_ride s WHERE s.coaster = a.id) AND NOT (COALESCE((SELECT ride FROM same_ride WHERE coaster = a.id), -1) = COALESCE((SELECT ride FROM same_ride WHERE coaster = b.id), -2));
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT DISTINCT h, h FROM _rl;
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT a, h FROM _rl;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', c.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = c.id), json_object('ride', c.id, 'at', (SELECT json_group_array(json_object('id', x.id, 'park', x.park, 'name', x.name)) FROM coasters x JOIN same_ride s ON s.coaster = x.id WHERE s.ride = c.id), 'via', '282') FROM coasters c WHERE c.id IN (SELECT DISTINCT h FROM _rl);
DROP TABLE IF EXISTS _rl;
-- Then migrations/223-relocation-stats.sql.
