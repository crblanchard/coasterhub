-- 318: Hersheypark's Toboggan (Carter, 2026-12-04): "closed 10/2/1977. Remove
-- everyone's rides on it and there were two left and right make them two
-- entries separate".
--
-- The one row (Chance Rides Toboggan, 1972) becomes "Toboggan (Left)", closed
-- 1977-10-02, and a "Toboggan (Right)" goes in beside it with the same facts,
-- the duelling-track naming rule. The three riders who had it logged
-- (jonmy2026, npbohn87, riversidecoasters, 3 rides) lose it: a ride that shut
-- in 1977 is not a credit they have (no ranking or category held it).
-- Activity: coaster_renamed for Left, coaster_added for Right.

DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Toboggan' AND park = 'Hersheypark');
UPDATE coasters SET name = 'Toboggan (Left)', type = 'Steel', closed = '1977-10-02', closedPrec = 'day' WHERE name = 'Toboggan' AND park = 'Hersheypark';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', c.name, NULL, json_object('id', c.id, 'from', 'Toboggan', 'park', c.park) FROM coasters c WHERE c.name = 'Toboggan (Left)' AND c.park = 'Hersheypark' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_renamed' AND json_extract(a.detail, '$.id') = c.id AND json_extract(a.detail, '$.from') = 'Toboggan');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, laps, yr, opened, openedPrec, closed, closedPrec) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Toboggan (Right)', park, type, manu, model, h, s, l, inv, dur, laps, yr, opened, openedPrec, closed, closedPrec FROM coasters WHERE name = 'Toboggan (Left)' AND park = 'Hersheypark' AND NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Toboggan (Right)' AND park = 'Hersheypark');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.name = 'Toboggan (Right)' AND c.park = 'Hersheypark' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
