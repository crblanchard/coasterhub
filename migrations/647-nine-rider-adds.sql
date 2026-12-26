-- Carter, 2026-12-26: "just approved all nine please review and rename as necessary." Riders' additions 7623-7631.
-- Three were already here, and nobody held the new rows (0 rides, rankings, photos), so no archive was needed:
--   Twist-N-Shout @ Malibu Jack's Quad Cities = Malibu Jack's (Bettendorf); Rodelbahn @ Heimwehfluh = Rodelbahn Berg bis Tal;
--   Speedy @ Reithoffer Shows = Speedy Gonzalez (reithoffershows.com lists only that one).
-- Timber Twister: Spirit Mountain, Duluth. Wiegand, 3,200 ft, 26 mph, July 2010 (Duluth News Tribune, MPR). Pin estimated.
-- Spinning Coaster: Oklahoma City's Incredible Pizza, 5833 NW Expressway, Warr Acres. Maker not named anywhere: NULL. Pin estimated.
-- Crazy Mouse @ Talley: real, Reverchon (talleyamusements.com/rides/byid/60).
-- Moreno's Park (Brazil) travels. Happy Mountain is a caterpillar on the Brucomela track (raphafigs.com.br), so a Wacky Worm.
-- Dragon: Playcenter Family, Shopping Aricanduva; dismantled by December 2023 and rebuilt at their Santo André park in 2024.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM (VALUES (7630,'Twist-N-Shout',6614),(7627,'Rodelbahn',6567),(7631,'Speedy',7351)) v JOIN coasters f ON f.id = v.column1 AND f.name = v.column2 JOIN coasters t ON t.id = v.column3;
UPDATE rides SET coaster_id = CASE coaster_id WHEN 7630 THEN 6614 WHEN 7627 THEN 6567 ELSE 7351 END WHERE coaster_id IN (7630, 7627, 7631);
UPDATE import_misses SET coaster_id = CASE coaster_id WHEN 7630 THEN 6614 WHEN 7627 THEN 6567 ELSE 7351 END WHERE coaster_id IN (7630, 7627, 7631);
DELETE FROM coasters WHERE id IN (7630, 7627, 7631) AND name IN ('Twist-N-Shout', 'Rodelbahn', 'Speedy') AND manu IS NULL AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_renamed', v.column2, v.column3, json_object('from', p.name) FROM (VALUES ('Moreno’s Park', 'Moreno''s Park', 2), ('Oklahoma City’s Incredible Pizza Company', 'Oklahoma City''s Incredible Pizza Company', 1), ('Playcenter Family - Aricanduva', 'Playcenter Family (Aricanduva)', 1)) v JOIN parks p ON p.name = v.column1;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Montanha-Russa Looping', NULL, json_object('id', id, 'from', name, 'park', 'Moreno''s Park') FROM coasters WHERE id = 7624 AND name = 'Looping Coaster/Montanha-Russa';
UPDATE parks SET name = 'Moreno''s Park', region = 'Brazil', travel = 1 WHERE name = 'Moreno’s Park';
UPDATE parks SET name = 'Oklahoma City''s Incredible Pizza Company', region = 'Oklahoma, US', travel = 0, city = 'Warr Acres', lat = 35.5575, lon = -97.6205 WHERE name = 'Oklahoma City’s Incredible Pizza Company';
UPDATE parks SET name = 'Playcenter Family (Aricanduva)', region = 'Brazil', travel = 0, city = 'São Paulo', lat = -23.5665, lon = -46.5055 WHERE name = 'Playcenter Family - Aricanduva';
UPDATE parks SET region = 'Minnesota, US', travel = 0, city = 'Duluth', lat = 46.7183, lon = -92.2169 WHERE name = 'Spirit Mountain' AND region IS NULL;
UPDATE coasters SET park = 'Moreno''s Park', model = 'Wacky Worm', inv = 0 WHERE id = 7623 AND name = 'Happy Mountain';
UPDATE coasters SET park = 'Moreno''s Park', name = 'Montanha-Russa Looping' WHERE id = 7624 AND name = 'Looping Coaster/Montanha-Russa';
UPDATE coasters SET manu = 'Wiegand', model = 'Wiegand Alpine', s = 26, l = 3200, inv = 0, yr = 2010, opened = '2010-07', openedPrec = 'month' WHERE id = 7625 AND name = 'Timber Twister' AND manu IS NULL;
UPDATE coasters SET park = 'Oklahoma City''s Incredible Pizza Company', inv = 0 WHERE id = 7626 AND name = 'Spinning Coaster';
UPDATE coasters SET park = 'Playcenter Family (Aricanduva)', inv = 0, closed = '2023', closedPrec = 'year' WHERE id = 7628 AND name = 'Dragon';
UPDATE coasters SET manu = 'Reverchon', model = 'Reverchon Spinner', inv = 0 WHERE id = 7629 AND name = 'Crazy Mouse' AND manu IS NULL;
DELETE FROM parks WHERE name = 'Malibu Jack''s Quad Cities' AND region IS NULL AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Malibu Jack''s (Bettendorf)', 'Malibu Jack''s Quad Cities', 'search', date('now'));
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (7624, 'Looping Amarela', 'search', date('now')), (7624, 'Looping Coaster', 'search', date('now')), (7351, 'Speedy', 'search', date('now'));
-- then migrations/216-categories-catch-up.sql, both statements
