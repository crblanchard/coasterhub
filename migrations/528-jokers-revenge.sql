-- Joker's Revenge, Six Flags Fiesta Texas (Carter's RCDB screenshot, 2026-12-23).
-- 167 added it in full and linked it to Jester at Six Flags New Orleans. It was later deleted and,
-- on 2026-11-30, added again from the sources review with only its dates, so it had no stats and
-- no relocation link. Fills the blanks from the screenshot (ride time from Jester, as 223 does)
-- and links the two again, Jester the home (the later stop). No activity row for stats.
UPDATE coasters SET model = COALESCE(model, 'Vekoma Hurricane'), h = COALESCE(h, 79), s = COALESCE(s, 40), l = COALESCE(l, 1935.7), inv = COALESCE(inv, 3), dur = COALESCE(dur, 84) WHERE name = 'Joker''s Revenge' AND park = 'Six Flags Fiesta Texas';
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Jester' AND h.park = 'Six Flags New Orleans' AND (c.id = h.id OR (c.name = 'Joker''s Revenge' AND c.park = 'Six Flags Fiesta Texas'));
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '528') FROM coasters h WHERE h.name = 'Jester' AND h.park = 'Six Flags New Orleans' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"528"%');
