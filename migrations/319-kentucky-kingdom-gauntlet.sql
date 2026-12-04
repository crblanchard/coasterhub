-- 319: "The Gauntlet" at Kentucky Kingdom never existed (Carter, 2026-12-04:
-- "Remove their two credits yes"). The 2026-11-25 Wikidata import put Magic
-- Springs' Vekoma SLC (opened 2004-04-10, 2,260 ft; row "Gauntlet" at Magic
-- Springs Theme and Water Park) at the wrong park. Two Kentucky Kingdom riders
-- had ticked it (jhw3, rcm-2020; one ranked it): their ride and ranking go.
-- Its Wikidata link (Q96408757) is the Magic Springs ride's item, so it moves
-- there (that row had none), then the row goes the way the Worker deletes one,
-- with a coaster_deleted activity row naming the riders.

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', '319', 'riders', (SELECT json_group_array(json_object('slug', r.user_slug, 'rides', 1)) FROM rides r WHERE r.coaster_id = c.id), 'rides', (SELECT COUNT(*) FROM rides r WHERE r.coaster_id = c.id)) FROM coasters c WHERE c.name = 'The Gauntlet' AND c.park = 'Kentucky Kingdom';
UPDATE OR IGNORE open_links SET coaster_id = (SELECT id FROM coasters WHERE name = 'Gauntlet' AND park = 'Magic Springs Theme and Water Park') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'The Gauntlet' AND park = 'Kentucky Kingdom');
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'The Gauntlet' AND park = 'Kentucky Kingdom');
DELETE FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'The Gauntlet' AND park = 'Kentucky Kingdom');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'The Gauntlet' AND park = 'Kentucky Kingdom');
DELETE FROM coasters WHERE name = 'The Gauntlet' AND park = 'Kentucky Kingdom';
