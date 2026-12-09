-- 383: link two Playcenter São Paulo rides to their other homes (Carter, 2026-12-09).
--
-- Dragon: HotZone (Rio de Janeiro) 1991-2003 -> Playcenter São Paulo 2003-2009.
--   Carter confirmed "the playland one did come from hotzone". Its later stop,
--   Playland Osasco, isn't on the site (missing-parks.md), so the Playcenter row
--   is the latest one and is the home.
-- Fogo do Dragão: Playland Park (Rye NY) "Hurricane" 1995-2003 -> Playcenter
--   "Windstorm" 2005-2012 -> Alpen Park "Fogo do Dragão" 2012-. From Carter's
--   screenshots of 2026-11-05 (missing-parks.md). Alpen Park is still running it,
--   so that row is the home.
-- Rio's Dragon was stored as model 'Kiddie'; the Playcenter row says Zamperla
-- Powered. Same ride, so both get Zamperla Powered. Re-run 223 afterwards.

INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Dragon' AND h.park = 'Playcenter São Paulo' AND ((c.name = 'Dragon' AND c.park IN ('Playcenter São Paulo', 'HotZone (Rio de Janeiro)')));
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Fogo do Dragão' AND h.park = 'Alpen Park' AND ((c.name = 'Fogo do Dragão' AND c.park = 'Alpen Park') OR (c.name = 'Windstorm' AND c.park = 'Playcenter São Paulo') OR (c.name = 'Hurricane' AND c.park = 'Playland Park'));
UPDATE coasters SET manu = 'Zamperla', model = 'Zamperla Powered' WHERE name = 'Dragon' AND park = 'HotZone (Rio de Janeiro)' AND model = 'Kiddie';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '383') FROM coasters h WHERE ((h.name = 'Dragon' AND h.park = 'Playcenter São Paulo') OR (h.name = 'Fogo do Dragão' AND h.park = 'Alpen Park')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"383"%' AND json_extract(a.detail, '$.ride') = h.id);
