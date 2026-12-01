-- STATUS: run on D1 2026-12-01 at Carter's ask: "Remove cascabel at Niagara
-- amusement park and Indiana beach (wherever it's been in storage). Typical for
-- others let me know if there's any you're not sure about", and "Why is dragon
-- challenge one consolidated row but YoY is two ... just want consistency".
--
-- 1. YoY. The site treats "Name (Side)" rows at one park as a racing pair
--    (app.js racingFamilies), which is why Dragon Challenge reads as one row.
--    YoY's sides were "YoY - Chill" / "YoY - Thrill", so they did not count.
--    Renamed to the same pattern.
--
-- 2. Storage stops. These rows are a relocated ride sitting at a park where it
--    never ran: the Coasterpedia park tables say "in storage", "Stored -
--    scrapped", "Unbuilt", or "Stored, relocated to ...", and none has an
--    opening date. All have 0 rides. A park that stored a ride it later ran
--    (Pepsi-Cola Loop at Ffrith Beach) keeps its row.
--    Left for Carter: Vipère at La Ronde (no dates, nothing said about storage)
--    and the unnamed Wild Mouse at Walygator Grand Est.
--    Cascabel 2.0's set had its home on the Indiana Beach row; it moves to the
--    Aztlán row (the latest place it ran) before that row goes.
-- Matched by name + park; a second run finds nothing to do.

UPDATE coasters SET name = 'YoY (Chill)' WHERE name = 'YoY - Chill' AND park = 'Walibi Holland';
UPDATE coasters SET name = 'YoY (Thrill)' WHERE name = 'YoY - Thrill' AND park = 'Walibi Holland';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', name, NULL, json_object('id', id, 'from', CASE name WHEN 'YoY (Chill)' THEN 'YoY - Chill' ELSE 'YoY - Thrill' END, 'park', park) FROM coasters WHERE park = 'Walibi Holland' AND name IN ('YoY (Chill)', 'YoY (Thrill)') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_renamed' AND a.subject = coasters.name);

CREATE TABLE IF NOT EXISTS _gone (name TEXT, park TEXT);
INSERT INTO _gone VALUES ('Cascabel 2.0','Indiana Beach'), ('Unknown','Niagara Amusement Park & Splash World'), ('Batman The Escape','Six Flags Darien Lake'), ('Excalibur','Frontier City'), ('Ultra Twister','Six Flags America'), ('Greased Lightnin''','Six Flags Discovery Kingdom'), ('Big Bend','Mid America Adventure'), ('Boardwalk Canyon Blaster','Six Flags Fiesta Texas'), ('Unknown','Six Flags Mexico'), ('Serial Thriller','Six Flags Great Escape'), ('Sky Mountain','Mirabilandia (Olinda)'), ('Unknown','Hopi Hari'), ('Unknown','Movie Animation Park Studios'), ('King Solomon''s Mines','Dreamland');
CREATE TABLE IF NOT EXISTS _gone_ids AS SELECT c.id, c.name, c.park FROM coasters c JOIN _gone g ON g.name = c.name AND g.park = c.park JOIN same_ride s ON s.coaster = c.id WHERE c.opened IS NULL AND NOT EXISTS (SELECT 1 FROM rides r WHERE r.coaster_id = c.id);

UPDATE same_ride SET ride = (SELECT id FROM coasters WHERE name = 'Cascabel 2.0' AND park = 'Aztlán Parque Urbano') WHERE ride IN (SELECT id FROM _gone_ids WHERE name = 'Cascabel 2.0');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', name, NULL, json_object('id', id, 'park', park) FROM _gone_ids;
DELETE FROM same_ride WHERE coaster IN (SELECT id FROM _gone_ids);
DELETE FROM coaster_aliases WHERE coaster_id IN (SELECT id FROM _gone_ids);
DELETE FROM open_links WHERE coaster_id IN (SELECT id FROM _gone_ids);
DELETE FROM coaster_sources WHERE coaster_id IN (SELECT id FROM _gone_ids);
DELETE FROM rankings WHERE coaster_id IN (SELECT id FROM _gone_ids);
DELETE FROM clone_members WHERE coaster IN (SELECT id FROM _gone_ids);
DELETE FROM rider_category_members WHERE coaster IN (SELECT id FROM _gone_ids);
DELETE FROM coasters WHERE id IN (SELECT id FROM _gone_ids) AND id NOT IN (SELECT coaster_id FROM rides);
-- a set left with one ride is not a set
DELETE FROM same_ride WHERE ride IN (SELECT ride FROM same_ride GROUP BY ride HAVING COUNT(*) < 2);
DROP TABLE _gone_ids;
DROP TABLE _gone;
