-- Carter: "copy all the rides on this trip to cole sean and max. cole has one
-- each of many so don't want to give him extras give him the same as me" (July
-- 21-24, 2021), and "this should all be me cole sean and max too" (July 24-30, 2020).
--
-- Each of the three held exactly one ride on every coaster of the two trips:
-- Cole's partly dated, the rest undated. That one ride becomes the trip's first
-- lap (so no extras, as the 2026-08-05 trip copies did), then the rerides are
-- added until each day matches Carter's: 105 rides in 2020, 66 in 2021.
--
-- Cole's Little Amerricka moves from the 21st to the 22nd, Carter's date.
-- Left alone: Cole's Demon on 2021-07-21 (Carter did not ride it that day), his
-- Indiana Beach day (July 20), and The Racer (Blue) for Max, who counts only
-- Red: copying it would give Max a credit they never claimed.
-- Valleyfair differs (Carter: "remove one renegade from cole and max and give them
-- one more excalibur"): those two get Renegade once and Excalibur five times.
-- A second run does nothing.
UPDATE rides SET d = (SELECT MIN(k.d) FROM rides k WHERE k.user_slug = 'crblanchard' AND k.coaster_id = rides.coaster_id AND (k.d BETWEEN '2020-07-24' AND '2020-07-30' OR k.d BETWEEN '2021-07-21' AND '2021-07-24')) WHERE user_slug IN ('colegarff', 'seanpcoakley', 'maxg') AND (d IS NULL OR d BETWEEN '2020-07-24' AND '2020-07-30' OR d BETWEEN '2021-07-21' AND '2021-07-24') AND coaster_id IN (SELECT k.coaster_id FROM rides k WHERE k.user_slug = 'crblanchard' AND (k.d BETWEEN '2020-07-24' AND '2020-07-30' OR k.d BETWEEN '2021-07-21' AND '2021-07-24')) AND NOT EXISTS (SELECT 1 FROM rides h JOIN rides k ON k.coaster_id = h.coaster_id AND k.d = h.d AND k.user_slug = 'crblanchard' WHERE h.user_slug = rides.user_slug AND h.coaster_id = rides.coaster_id AND (h.d BETWEEN '2020-07-24' AND '2020-07-30' OR h.d BETWEEN '2021-07-21' AND '2021-07-24'));

INSERT INTO rides (user_slug, coaster_id, d) SELECT u.column1, k.coaster_id, k.d FROM (VALUES ('colegarff'), ('seanpcoakley'), ('maxg')) u CROSS JOIN (SELECT id, coaster_id, d, ROW_NUMBER() OVER (PARTITION BY coaster_id, d ORDER BY id) AS lap FROM rides WHERE user_slug = 'crblanchard' AND (d BETWEEN '2020-07-24' AND '2020-07-30' OR d BETWEEN '2021-07-21' AND '2021-07-24')) k WHERE k.lap > (SELECT COUNT(*) FROM rides h WHERE h.user_slug = u.column1 AND h.coaster_id = k.coaster_id AND h.d = k.d) AND NOT (u.column1 = 'maxg' AND k.coaster_id = (SELECT id FROM coasters WHERE name = 'The Racer (Blue)' AND park = 'Kings Island')) AND NOT (u.column1 IN ('colegarff', 'maxg') AND k.lap > 1 AND k.coaster_id = (SELECT id FROM coasters WHERE name = 'Renegade' AND park = 'Valleyfair!')) ORDER BY u.column1, k.d, k.id;

INSERT INTO rides (user_slug, coaster_id, d) SELECT u.column1, c.id, '2021-07-23' FROM (VALUES ('colegarff'), ('maxg')) u JOIN coasters c ON c.name = 'Excalibur' AND c.park = 'Valleyfair!' WHERE (SELECT COUNT(*) FROM rides h WHERE h.user_slug = u.column1 AND h.coaster_id = c.id AND h.d = '2021-07-23') = 4;
