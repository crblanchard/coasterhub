-- Scenic World (Katoomba, NSW) and Orphan Rocker (Carter, 2026-12-11, RCDB screenshot).
-- Orphan Rocker never opened to the public (built from about 1984, stalled,
-- parts of the track since removed). It breaks the never-opened rule on
-- purpose: Carter wants it on the site "because it's so special", shown as
-- defunct 1984-1984. Designer Phillip Hammon, no manufacturer or model
-- string. Stats from the screenshot: 2,755.9 ft, 82 ft, 28 mph, 0 inv, 3:20.
-- Park pin: Wikidata (Scenic World), -33.7285, 150.301.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Scenic World', -33.7285, 150.301, 'Australia', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Scenic World');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Orphan Rocker', 'Scenic World', 'Steel', NULL, NULL, 82.0, 28.0, 2755.9, 0, 200, 1984, '1984', 'year', '1984', 'year', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Orphan Rocker' AND park = 'Scenic World');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.name = 'Orphan Rocker' AND c.park = 'Scenic World' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
