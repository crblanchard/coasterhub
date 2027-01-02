-- 2027-01-02, Carter's RCDB screenshots: Sun Park's removed rides. Crazy Skateboard (6746), Fruit Worm Coaster (3897) and
-- Space Scooter (6748) here are the OLD ones; each has a newer namesake at the park still to add once its page comes.
-- Four riders' credits sit on these old rows and some may mean the new ones: ask, never move them unasked.
-- Also Carter on Alameda's Dragon Wagon: "I think red", so that line-up row points at Butler's red one (581) and Carter
-- gets an undated ride on it, as they asked.
UPDATE coasters SET h = COALESCE(h, 44.9), l = COALESCE(l, 944.9), inv = COALESCE(inv, 0), closed = '2025-07-01', closedPrec = 'day' WHERE id = 6746 AND park = 'Sun Park' AND closed = '?';
UPDATE coasters SET inv = COALESCE(inv, 0), closed = '2022', closedPrec = 'year' WHERE id = 6748 AND park = 'Sun Park' AND closed = '?';
INSERT INTO coasters (id, name, park, type, manu, h, s, inv, yr, opened, openedPrec, closed, closedPrec, laps) SELECT MAX((SELECT MAX(id) FROM coasters), (SELECT COALESCE(MAX(json_extract(detail,'$.id')),0) FROM activity WHERE kind='coaster_added')) + 1, 'Jungle Block', 'Sun Park', 'Steel', 'Zhongshan Jinbo Recreation Equipment', 9.5, 13.7, 0, 2016, '2016', 'year', '2024', 'year', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Jungle Block' AND park = 'Sun Park');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', name, NULL, json_object('id', id, 'park', park, 'via', 'sql') FROM coasters c WHERE name = 'Jungle Block' AND park = 'Sun Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail,'$.id') = c.id);
UPDATE fair_lineups SET coaster_id = 581 WHERE fair = 'Alameda County Fair' AND name = 'Dragon Wagon' AND operator = 'Butler Amusements' AND coaster_id = 580;
INSERT INTO rides (user_slug, coaster_id, d, added) SELECT 'crblanchard', 581, NULL, strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NOT EXISTS (SELECT 1 FROM rides WHERE user_slug = 'crblanchard' AND coaster_id = 581);
