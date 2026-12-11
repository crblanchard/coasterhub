-- Walking Dead - The Ride (Thorpe Park) already had "X" (2013-2017); add its
-- first name, X:\ No Way Out (1996-2012), Carter 2026-12-11. Wikipedia.
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT c.id, 'X:\ No Way Out', 'rcdb', date('now') FROM coasters c WHERE c.name = 'Walking Dead - The Ride' AND c.park = 'Thorpe Park' AND NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = c.id AND a.former_name = 'X:\ No Way Out');
