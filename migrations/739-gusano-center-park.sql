-- 739: Bradley Edholm's "Center Park / El Gordito de Oro: Gusano" sits among the Peru parks on their own list; the
-- import matched it to Parque Bicentenario's Gusano in Mexico (6488, still parqueiros's). It gets its own row and
-- the ride moves. Carter: "Yes if you're comfortable with that" (2026-12-28). City unknown, so none, and no pin.
-- Also Train at Edelwies as Bonus, with Ghost Train ("We have train and ghost train in as bonus..?").
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 739 bedholm gusano', 'bedholm', (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = 'bedholm'), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = 'bedholm') WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 739 bedholm gusano');

INSERT INTO parks (name, lat, lon, region, travel, city) SELECT 'Center Park', NULL, NULL, 'Peru', 0, NULL WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Center Park');

INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Center Park', 'El Gordito de Oro', 'search', '2026-12-28');

INSERT INTO coasters (id, name, park, type, laps) SELECT MAX((SELECT MAX(id) FROM coasters), (SELECT COALESCE(MAX(json_extract(detail,'$.id')),0) FROM activity WHERE kind='coaster_added')) + 1, 'Gusano', 'Center Park', 'Steel', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Gusano' AND park = 'Center Park');

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.name = 'Gusano' AND c.park = 'Center Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);

UPDATE rides SET coaster_id = (SELECT id FROM coasters WHERE name = 'Gusano' AND park = 'Center Park') WHERE id = 118195 AND user_slug = 'bedholm' AND coaster_id = 6488;

UPDATE coasters SET optional = 1 WHERE id = 7951 AND name = 'Train' AND park = 'Edelwies' AND optional IS NULL;

-- It is ranked (#472), so the rank goes with the ride.
UPDATE rankings SET coaster_id = (SELECT id FROM coasters WHERE name = 'Gusano' AND park = 'Center Park') WHERE user_slug = 'bedholm' AND coaster_id = 6488;
