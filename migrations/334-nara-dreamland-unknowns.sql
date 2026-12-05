-- 334: the two "Unknown" rows at Nara Dreamland (Carter, 2026-12-05: "Remove the two
-- unknowns at ... Nara dreamland"). They are duplicates: Unknown is an Arrow Corkscrew
-- (Screw Coaster) and Unknown (2) a 1998 Intamin Wood (Aska), with no rides, rankings
-- or links. Deleted as 323 deletes; a second run is a no-op.

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', '334', 'rides', 0) FROM coasters c WHERE c.name = 'Unknown' AND c.park = 'Nara Dreamland';
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Unknown' AND park = 'Nara Dreamland');
DELETE FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Unknown' AND park = 'Nara Dreamland');
DELETE FROM rider_category_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Unknown' AND park = 'Nara Dreamland');
DELETE FROM clone_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Unknown' AND park = 'Nara Dreamland');
DELETE FROM open_links WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Unknown' AND park = 'Nara Dreamland');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Unknown' AND park = 'Nara Dreamland');
DELETE FROM open_facts WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Unknown' AND park = 'Nara Dreamland');
DELETE FROM coasters WHERE name = 'Unknown' AND park = 'Nara Dreamland';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', '334', 'rides', 0) FROM coasters c WHERE c.name = 'Unknown (2)' AND c.park = 'Nara Dreamland';
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Unknown (2)' AND park = 'Nara Dreamland');
DELETE FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Unknown (2)' AND park = 'Nara Dreamland');
DELETE FROM rider_category_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Unknown (2)' AND park = 'Nara Dreamland');
DELETE FROM clone_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Unknown (2)' AND park = 'Nara Dreamland');
DELETE FROM open_links WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Unknown (2)' AND park = 'Nara Dreamland');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Unknown (2)' AND park = 'Nara Dreamland');
DELETE FROM open_facts WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Unknown (2)' AND park = 'Nara Dreamland');
DELETE FROM coasters WHERE name = 'Unknown (2)' AND park = 'Nara Dreamland';
