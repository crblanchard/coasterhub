-- 487, Carter 2026-12-14: "himeji central park has a ride called Free Fall like demon
-- drop at dorney park. opened in 1986 it's sbno now but per our site I guess still show
-- as operating. it's intamin same stats as demon drop let's say same model height speed
-- etc." Demon Drop (87) has the model but no stats on the site yet, so Free Fall copies
-- what there is: Intamin / Intamin FreeFall, no inversions. Operating (SBNO is not
-- recorded), opened 1986.
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + 1, 'Free Fall', 'Himeji Central Park', 'Steel', 'Intamin', 'Intamin FreeFall', NULL, NULL, NULL, 0, NULL, 1986, '1986', 'year', NULL, NULL, 1
WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Free Fall' AND park = 'Himeji Central Park');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.name = 'Free Fall' AND c.park = 'Himeji Central Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
