-- 570: parks with a wrong, missing or messy name or location (Carter, 2026-12-24: "are there any loc names that you think
-- are wrong" -> "Fix all 13"; there were 12). Label fixes, so no park_renamed rows. Pins: Al Watan and Ai Pioppi from Wikipedia;
-- the rest ESTIMATED from the street address or district (missing-parks.md).
-- "Bruch, Familie" is Oscar Bruch, already on the site: its Spinning Racer (Maurer, 2000) moves there and is linked to
-- Fantasy Island and Lightwater Valley, where it went (Coasterpedia). Nobody has any of its rides. Thomas Bozec is French.
-- Plaza de Juegos was in Cordoba (Coasterpedia); its pin was in Buenos Aires. Parque Japones: Libertador and Callao (La Nacion).
UPDATE parks SET name = 'Al Watan Park', region = 'Saudi Arabia', city = 'Riyadh', travel = 0, lat = 24.645, lon = 46.71194 WHERE name = 'Al watan park';
UPDATE parks SET name = 'Highlands Outpost', city = 'Scaly Mountain', travel = 0, lat = 35.0195, lon = -83.3290 WHERE name = 'Highlands outpost';
UPDATE parks SET name = 'Track Family Fun Park (Myrtle Beach)', city = 'Myrtle Beach', travel = 0, lat = 33.7640, lon = -78.7960 WHERE name = 'Track Family Fun Myrtle Beach';
UPDATE parks SET name = 'Thomas Bozec', region = 'France', travel = 1 WHERE name = 'Bozec, Thomas';
UPDATE parks SET region = 'Belgium', city = 'Maaseik', travel = 0, lat = 51.1044, lon = 5.7891 WHERE name = 'Beverland' AND region = 'Maaseik Belgium';
UPDATE parks SET region = 'Poland', city = 'Kraków', travel = 0, lat = 50.0468, lon = 19.9355 WHERE name = 'Cracow Eye' AND region IS NULL;
UPDATE parks SET region = 'Italy', city = 'Nervesa della Battaglia', travel = 0, lat = 45.8431, lon = 12.17513 WHERE name = 'Osteria Ai Pioppi' AND region IS NULL;
UPDATE parks SET region = 'Hong Kong' WHERE name = 'Sky Fantasia' AND region = 'China';
UPDATE parks SET lat = -31.4201, lon = -64.1888 WHERE name = 'Plaza de Juegos' AND city = 'Córdoba';
UPDATE parks SET lat = -34.5840, lon = -58.3880 WHERE name = 'Parque Japonés' AND city = 'Buenos Aires';
UPDATE coasters SET park = CASE id WHEN 7230 THEN 'Al Watan Park' WHEN 7233 THEN 'Highlands Outpost' WHEN 7234 THEN 'Track Family Fun Park (Myrtle Beach)' WHEN 7236 THEN 'Thomas Bozec' ELSE 'Oscar Bruch' END WHERE id IN (7230,7233,7234,7236,7237) AND park IN ('Al watan park','Highlands outpost','Track Family Fun Myrtle Beach','Bozec, Thomas','Bruch, Familie');
UPDATE coasters SET name = CASE id WHEN 7230 THEN 'Roller Coaster' ELSE 'Shark Party' END WHERE (id = 7230 AND name = 'Roller coaster') OR (id = 7234 AND name = 'Shark party');
UPDATE activity SET detail = json_set(detail, '$.park', (SELECT park FROM coasters c WHERE c.id = json_extract(activity.detail, '$.id'))) WHERE id IN (9424, 9601, 9602, 9838, 9839) AND kind = 'coaster_added';
DELETE FROM parks WHERE name IN ('Bay beach', 'Bruch, Familie') AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
UPDATE coasters SET manu = 'Maurer Rides', model = 'Maurer Spinner', h = 50.9, inv = 0, yr = 2000, opened = '2000', openedPrec = 'year', closed = '?', closedPrec = 'unknown' WHERE id = 7237 AND park = 'Oscar Bruch' AND manu IS NULL;
INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT 7237, 3117 WHERE EXISTS (SELECT 1 FROM same_ride WHERE coaster = 3117 AND ride = 3117);
INSERT INTO activity (at, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'same_ride_set', h.name, 3, json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '570') FROM coasters h WHERE h.id = 3117 AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"570"%');
-- then migrations/216, both statements.
