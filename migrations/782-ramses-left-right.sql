-- 782: Ramsés at Parque de Atracciones de Zaragoza is two tracks (Carter's RCDB screenshot, 2026-12-30: "Split Ramses into left and right and merge with
-- the one that was just approved"). The row we had becomes (Left) with every ride and ranking, as in 593. jalpys had it and added "Ramsés - Left" beside
-- it, so that row becomes (Right): the same two credits, and no ride moves. Ran 2000 to December 2025. Vikingo (Right), its Montjuic stop, joins it.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Ramsés (Left)', NULL, json_object('id', c.id, 'from', c.name, 'park', c.park) FROM coasters c WHERE c.id = 4484 AND c.name = 'Ramsés';
UPDATE coasters SET name = 'Ramsés (Left)', inv = 0, closed = '2025-12', closedPrec = 'month' WHERE id = 4484 AND name = 'Ramsés';
UPDATE coasters SET name = 'Ramsés (Right)', manu = 'Robles Bouso Atracciones', inv = 0, yr = 2000, opened = '2000', openedPrec = 'year', closed = '2025-12', closedPrec = 'month' WHERE id = 8303 AND name = 'Ramsés - Left';
UPDATE activity SET subject = 'Ramsés (Right)' WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 8303;
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 4484, 'Ramsés', 'search', '2026-12-30' WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases WHERE coaster_id = 4484 AND former_name = 'Ramsés');
INSERT OR IGNORE INTO same_ride (coaster, ride) VALUES (8303, 8303), (7383, 8303);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', 'Ramsés (Right)', 2, json_object('ride', 8303, 'at', json_array(json_object('id', 8303, 'park', 'Parque de Atracciones de Zaragoza', 'name', 'Ramsés (Right)'), json_object('id', 7383, 'park', 'Parque de Atracciones de Montjuic', 'name', 'Vikingo (Right)'))) WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'same_ride_set' AND json_extract(detail, '$.ride') = 8303);
INSERT OR IGNORE INTO rider_add_reviews (coaster_id, decision, by, at) VALUES (8303, 'approve', 'crblanchard', strftime('%Y-%m-%dT%H:%M:%fZ','now'));
