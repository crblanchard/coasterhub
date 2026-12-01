-- STATUS: run on D1 2026-12-01 at Carter's ask: "Vipere delete for now -- just
-- want to get it back if status changes on coasterpedia typical for all
-- coasters in storage. And the walygator one looks the same as zig zag the
-- Mack wild mouse there so delete unknown".
--
-- 1. Vipère at La Ronde (set 62, Green Lantern) and the unnamed MACK Wild
--    Mouse at Walygator Grand Est (set 2434; the same ride as Zig Zag there,
--    which stays). 0 rides on either; both sets keep 2+ rows.
-- 2. The storage stops 297 removed, and Vipère, become open_reviews 'add'
--    decisions of 'storage' (they were 'approve'). The note is what
--    Coasterpedia said about the ride then (closed/fate/opened/section/status
--    from open_raw). worker.js getPostLaunch keeps a 'storage' ride out of
--    the review's adds only while that still holds, so when a re-import shows
--    a new status the ride is offered again. Walygator's unknown stays
--    'approve': it is a duplicate, not a stored ride.
-- Matched by name + park; a second run finds nothing to do.

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', name, NULL, json_object('id', id, 'park', park) FROM coasters WHERE ((name = 'Vipère' AND park = 'La Ronde') OR (name = 'Unknown' AND park = 'Walygator Grand Est')) AND opened IS NULL AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM same_ride WHERE coaster IN (SELECT id FROM coasters WHERE ((name = 'Vipère' AND park = 'La Ronde') OR (name = 'Unknown' AND park = 'Walygator Grand Est')) AND opened IS NULL);
DELETE FROM coaster_aliases WHERE coaster_id IN (SELECT id FROM coasters WHERE ((name = 'Vipère' AND park = 'La Ronde') OR (name = 'Unknown' AND park = 'Walygator Grand Est')) AND opened IS NULL);
DELETE FROM open_links WHERE coaster_id IN (SELECT id FROM coasters WHERE ((name = 'Vipère' AND park = 'La Ronde') OR (name = 'Unknown' AND park = 'Walygator Grand Est')) AND opened IS NULL);
DELETE FROM coaster_sources WHERE coaster_id IN (SELECT id FROM coasters WHERE ((name = 'Vipère' AND park = 'La Ronde') OR (name = 'Unknown' AND park = 'Walygator Grand Est')) AND opened IS NULL);
DELETE FROM clone_members WHERE coaster IN (SELECT id FROM coasters WHERE ((name = 'Vipère' AND park = 'La Ronde') OR (name = 'Unknown' AND park = 'Walygator Grand Est')) AND opened IS NULL);
DELETE FROM coasters WHERE ((name = 'Vipère' AND park = 'La Ronde') OR (name = 'Unknown' AND park = 'Walygator Grand Est')) AND opened IS NULL AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM same_ride WHERE ride IN (SELECT ride FROM same_ride GROUP BY ride HAVING COUNT(*) < 2);

UPDATE open_reviews SET decision = 'storage', note = COALESCE((SELECT group_concat(k || '=' || COALESCE(v, ''), '|') FROM (SELECT k, v FROM open_raw r WHERE r.source = open_reviews.source AND r.ref = open_reviews.ref AND r.k IN ('closed','fate','opened','section','status') ORDER BY r.k)), '') WHERE kind = 'add' AND decision = 'approve' AND source = 'coasterpedia' AND ref IN ('Cascabel 2.0', 'Niagara Amusement Park and Splash World#Unknown (Ex-Cascabel 2.0 at La Feria Chapultepec Magico)', 'Six Flags Darien Lake#Batman The Escape', 'Frontier City#Excalibur', 'Six Flags America#Ultra Twister', 'Six Flags Discovery Kingdom#Greased Lightnin''', 'Mid America Adventure#Big Bend', 'Six Flags Fiesta Texas#Boardwalk Canyon Blaster', 'Six Flags Mexico#unknown', 'Great Escape#Serial Thriller', 'Mirabilandia (Brazil)#Sky Mountain', 'Hopi Hari#unknown', 'Movie Animation Park Studios#unknown', 'Dreamland Margate#King Solomon''s Mines', 'La Ronde#Vipère');
