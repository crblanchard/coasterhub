-- 315: two relocations from missing-parks.md whose stops are both on the site
-- now (2026-12-02, Carter: "clear the park to-do list").
--
--   Boblo Island's Nightmare (Vekoma, 1988-1993) became Wonderland Amusement
--   Park's Hornet (Vekoma, 2009-): the list's "Boblo Island — Wonderland's
--   Hornet (as Nightmare)", from Carter's RCDB screenshots, 2026-11-05.
--   Fantasilandia's Cyclon (Pinfari Zyklon, 1994-2004) became VulQano Park's
--   Krákaton (Pinfari, 2005-): "VulQano Park — Fantasilandia's Cyclon (as
--   Krákaton)".
--
-- The home is the row running now (Hornet, Krákaton); it links to itself too.
-- Then a same_ride_set activity row per home, and migration 223 to fill blank
-- stats from the other row. Left out on purpose: Funland's Euro Coaster vs
-- South Sabahiya's (Interpark vs SBF Visa) and Big Play's Biloxi Beach
-- Hurricane vs Jenkinson's Tornado (SBF Visa vs Zamperla): the makers
-- disagree, so they wait for Carter.

INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Hornet' AND h.park = 'Wonderland Amusement Park' AND ((c.name = 'Nightmare' AND c.park = 'Boblo Island') OR c.id = h.id);
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Krákaton' AND h.park = 'VulQano Park' AND ((c.name = 'Cyclon' AND c.park = 'Fantasilandia') OR c.id = h.id);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '315') FROM coasters h WHERE ((h.name = 'Hornet' AND h.park = 'Wonderland Amusement Park') OR (h.name = 'Krákaton' AND h.park = 'VulQano Park')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"315"%' AND json_extract(a.detail, '$.ride') = h.id);
