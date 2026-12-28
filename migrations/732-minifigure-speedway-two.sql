-- 732: Minifigure Speedway at Legoland Windsor is two separate tracks (Allstars 258 m, Legends 257 m;
-- open_raw, dewiki), so two coasters, as at Legoland Billund (180). Not a Mobius. Carter: "Yes do that.
-- Leaves give them both sides." (2026-12-28). The existing row (1355) becomes Team Allstars and everyone
-- keeps their credit, dates and rank on it; Team Legends goes to bedholm (both sides on their lists) and
-- gets the second of leavesonthelawn's two 2024-04-06 rides. All 19 holders archived first.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 732 minifigure split', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT user_slug s FROM rides WHERE coaster_id = 1355 UNION SELECT user_slug FROM rankings WHERE coaster_id = 1355) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 732 minifigure split');

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Minifigure Speedway (Team Allstars)', NULL, json_object('id', id, 'from', name, 'park', park, 'via', 'sql') FROM coasters WHERE id = 1355 AND name = 'Minifigure Speedway';

UPDATE coasters SET name = 'Minifigure Speedway (Team Allstars)', model = COALESCE(model, 'Zierer Force') WHERE id = 1355 AND name = 'Minifigure Speedway';

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, laps, yr, opened, openedPrec) SELECT MAX((SELECT MAX(id) FROM coasters), (SELECT COALESCE(MAX(json_extract(detail,'$.id')),0) FROM activity WHERE kind='coaster_added')) + 1, 'Minifigure Speedway (Team Legends)', park, type, manu, model, h, s, l, inv, dur, laps, yr, opened, openedPrec FROM coasters WHERE id = 1355 AND NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Minifigure Speedway (Team Legends)' AND park = 'Legoland Windsor');

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.name = 'Minifigure Speedway (Team Legends)' AND c.park = 'Legoland Windsor' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);

UPDATE rides SET coaster_id = (SELECT id FROM coasters WHERE name = 'Minifigure Speedway (Team Legends)' AND park = 'Legoland Windsor') WHERE id = 109832 AND user_slug = 'leavesonthelawn' AND coaster_id = 1355;

INSERT INTO rides (user_slug, coaster_id, d, added) SELECT 'bedholm', c.id, NULL, strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM coasters c WHERE c.name = 'Minifigure Speedway (Team Legends)' AND c.park = 'Legoland Windsor' AND NOT EXISTS (SELECT 1 FROM rides r WHERE r.user_slug = 'bedholm' AND r.coaster_id = c.id);
