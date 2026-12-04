-- 323: rides shown as operating that moved away, were torn out, or closed long
-- ago (Carter, 2026-12-04: "Do all that plus the two odd ones and geister.
-- Remove big fury riders"). Closing dates from each ride's Coasterpedia /
-- Wikipedia status ("Relocated to ...", "Removed", a replacement named), so
-- none of them is a standing-but-not-operating spell.
--
-- Moved to another park: Cliffhanger (Blackgang Chine, 2022-10-30), Air Bender
-- (Camel Creek, 2022), Looping Star (Codona's, 2019), Raptor Attack (Lightwater
-- Valley, 2019), Lightning (Kuwait Entertainment City, 2016-06-05), Twist 'n'
-- Shout (Magic Springs, 2012), Wild Kitty (Elitch Gardens, 2012), Hollys wilde
-- Autofahrt (Plopsaland Deutschland, 2016-11-01), Sky Spin (Skyline Park, 2025).
-- Torn out / replaced: Scorpion Express (2022-07), Flitzer (2018-09-30), Wild
-- Train (Fantasiana, 2024-11-02), Wild Kitty (Frontier City, 2018), Mindbender
-- (Galaxyland, 2021-07, its last run), Avalanche Hellcat (2017), Super Grover's
-- Box Car Derby (2024).
-- Long gone: Big Fury (Great Adventure, 1977; its one rider's credit goes, as
-- with Hersheypark's Toboggan in 318), Alpine Thriller (Manning Family, 1976),
-- Black Witch (Magic Harbor, a park long closed; no date, so '?').
-- Montaña Rusa at Worlds of Fun is the original Zambezi Zinger (Schwarzkopf,
-- opened 1973-05-26; "Montaña Rusa" was its name after it moved to Colombia):
-- renamed "Zambezi Zinger (Old)" beside the 2023 ride, closed 1997.
-- Geister Rikscha (Phantasialand) is a dark ride, not a coaster: deleted the
-- way the Worker deletes one (its 6 riders' credits and 1 ranking go).

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_edited', c.name, NULL, json_object('id', c.id, 'fields', json_array('closed', 'closedPrec'), 'via', '323') FROM coasters c JOIN (VALUES ('Cliffhanger','Blackgang Chine','2022-10-30','day'), ('Air Bender','Camel Creek Adventure Park','2022','year'), ('Looping Star','Codona''s Amusement Park','2019','year'), ('Raptor Attack','Lightwater Valley','2019','year'), ('Lightning','Kuwait Entertainment City','2016-06-05','day'), ('Twist ''n'' Shout','Magic Springs Theme and Water Park','2012','year'), ('Wild Kitty','Elitch Gardens','2012','year'), ('Hollys wilde Autofahrt','Plopsaland Deutschland','2016-11-01','day'), ('Sky Spin','Skyline Park','2025','year'), ('Scorpion Express','Chessington World of Adventures','2022-07','month'), ('Flitzer','Morey''s Piers','2018-09-30','day'), ('Wild Train','Fantasiana','2024-11-02','day'), ('Wild Kitty','Frontier City','2018','year'), ('Mindbender','Galaxyland','2021-07','month'), ('Avalanche Hellcat','Timber Falls Adventure Park','2017','year'), ('Super Grover''s Box Car Derby','SeaWorld San Antonio','2024','year'), ('Big Fury','Six Flags Great Adventure','1977','year'), ('Alpine Thriller','Manning Family','1976','year'), ('Black Witch','Magic Harbor','?','unknown')) v ON c.name = v.column1 AND c.park = v.column2 WHERE c.closed IS NOT v.column3;
UPDATE coasters SET closed = v.column3, closedPrec = v.column4 FROM (VALUES ('Cliffhanger','Blackgang Chine','2022-10-30','day'), ('Air Bender','Camel Creek Adventure Park','2022','year'), ('Looping Star','Codona''s Amusement Park','2019','year'), ('Raptor Attack','Lightwater Valley','2019','year'), ('Lightning','Kuwait Entertainment City','2016-06-05','day'), ('Twist ''n'' Shout','Magic Springs Theme and Water Park','2012','year'), ('Wild Kitty','Elitch Gardens','2012','year'), ('Hollys wilde Autofahrt','Plopsaland Deutschland','2016-11-01','day'), ('Sky Spin','Skyline Park','2025','year'), ('Scorpion Express','Chessington World of Adventures','2022-07','month'), ('Flitzer','Morey''s Piers','2018-09-30','day'), ('Wild Train','Fantasiana','2024-11-02','day'), ('Wild Kitty','Frontier City','2018','year'), ('Mindbender','Galaxyland','2021-07','month'), ('Avalanche Hellcat','Timber Falls Adventure Park','2017','year'), ('Super Grover''s Box Car Derby','SeaWorld San Antonio','2024','year'), ('Big Fury','Six Flags Great Adventure','1977','year'), ('Alpine Thriller','Manning Family','1976','year'), ('Black Witch','Magic Harbor','?','unknown')) v WHERE coasters.name = v.column1 AND coasters.park = v.column2 AND coasters.closed IS NOT v.column3;
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Big Fury' AND park = 'Six Flags Great Adventure');

UPDATE coasters SET name = 'Zambezi Zinger (Old)', closed = '1997', closedPrec = 'year' WHERE name = 'Montaña Rusa' AND park = 'Worlds of Fun';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', c.name, NULL, json_object('id', c.id, 'from', 'Montaña Rusa', 'park', c.park) FROM coasters c WHERE c.name = 'Zambezi Zinger (Old)' AND c.park = 'Worlds of Fun' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_renamed' AND json_extract(a.detail, '$.id') = c.id AND json_extract(a.detail, '$.from') = 'Montaña Rusa');

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', '323', 'riders', (SELECT json_group_array(json_object('slug', r.user_slug, 'rides', 1)) FROM rides r WHERE r.coaster_id = c.id), 'rides', (SELECT COUNT(*) FROM rides r WHERE r.coaster_id = c.id)) FROM coasters c WHERE c.name = 'Geister Rikscha' AND c.park = 'Phantasialand';
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Geister Rikscha' AND park = 'Phantasialand');
DELETE FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Geister Rikscha' AND park = 'Phantasialand');
DELETE FROM rider_category_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Geister Rikscha' AND park = 'Phantasialand');
DELETE FROM open_links WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Geister Rikscha' AND park = 'Phantasialand');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Geister Rikscha' AND park = 'Phantasialand');
DELETE FROM coasters WHERE name = 'Geister Rikscha' AND park = 'Phantasialand';
