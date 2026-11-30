-- 278: Chimelong Paradise's B&M Dive was moved within the park (Carter,
-- 2026-11-30): "Dive Coaster" ran 2008-01-21 to 2025-12-21 at its first spot,
-- and reopened as "Circus Roller Coaster" on 2026-09-30. Two rows, one ride:
-- Circus gets its own opening date (it carried the 2008 one), and the pair is
-- linked as a relocation with Circus, the one running now, as the home.
-- Dates are per location; the stats already match. Safe to run twice.
UPDATE coasters SET yr = 2026, opened = '2026-09-30', openedPrec = 'day' WHERE name = 'Circus Roller Coaster' AND park = 'Chimelong Paradise';
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Circus Roller Coaster' AND h.park = 'Chimelong Paradise' AND (c.id = h.id OR (c.name = 'Dive Coaster' AND c.park = 'Chimelong Paradise'));
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '278') FROM coasters h WHERE h.name = 'Circus Roller Coaster' AND h.park = 'Chimelong Paradise' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"278"%' AND json_extract(a.detail, '$.ride') = h.id);
