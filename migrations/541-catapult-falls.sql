-- 541: remove Catapult Falls (SeaWorld San Antonio, 2024), an Intamin log flume
-- with a launch, not a coaster (Carter, 2026-12-23: "Remove Catapult Falls"; asked
-- with the four riders named). Same rule as Perilous Plunge (536): the credits go
-- with it, the activity row names the riders, and rankings close up by one.
-- What went, if it is ever wanted back: Keltan (bugmonster1) 2025-08-15; MaxG
-- (maxg) undated, ranked #264; Quinn H (crazycoasterpovs) undated; Jeremy G
-- (bognose27) undated, ranked #38. Coaster id 823, opened 2024-03-02, 55 ft.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', c.name, NULL, json_object('id', c.id, 'park', c.park, 'riders', (SELECT json_group_array(json_object('slug', r.user_slug, 'name', u.name, 'rides', 1)) FROM rides r LEFT JOIN users u ON u.slug = r.user_slug WHERE r.coaster_id = c.id), 'rides', (SELECT COUNT(*) FROM rides r WHERE r.coaster_id = c.id)) FROM coasters c WHERE c.name = 'Catapult Falls' AND c.park = 'SeaWorld San Antonio';
UPDATE rankings SET pos = pos - 1 WHERE pos > (SELECT k.pos FROM rankings k JOIN coasters c ON c.id = k.coaster_id WHERE k.user_slug = rankings.user_slug AND c.name = 'Catapult Falls' AND c.park = 'SeaWorld San Antonio');
DELETE FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Catapult Falls' AND park = 'SeaWorld San Antonio');
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Catapult Falls' AND park = 'SeaWorld San Antonio');
DELETE FROM open_povs_yt WHERE coaster_id = (SELECT CAST(id AS TEXT) FROM coasters WHERE name = 'Catapult Falls' AND park = 'SeaWorld San Antonio');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Catapult Falls' AND park = 'SeaWorld San Antonio');
DELETE FROM coasters WHERE name = 'Catapult Falls' AND park = 'SeaWorld San Antonio' AND id NOT IN (SELECT coaster_id FROM rides);
