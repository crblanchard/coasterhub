-- 685: Carter, 2026-12-27: "call spinning coaster at live oak spinning cow coaster. make spinning coaster a past name".
-- 2200 had them the other way round (Spinning Cow Coaster as its past name), so the two swap. No rides touched.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Spinning Cow Coaster', NULL, json_object('id', id, 'from', name, 'park', park) FROM coasters WHERE id = 2200 AND name = 'Spinning Coaster' AND park = 'Live Oak Canyon Farm';
UPDATE coasters SET name = 'Spinning Cow Coaster' WHERE id = 2200 AND name = 'Spinning Coaster' AND park = 'Live Oak Canyon Farm';
UPDATE coaster_aliases SET former_name = 'Spinning Coaster' WHERE coaster_id = 2200 AND former_name = 'Spinning Cow Coaster';
