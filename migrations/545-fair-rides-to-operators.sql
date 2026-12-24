-- Carter, 2026-12-24: "just pushed wilson state fair and nc state fair rides.
-- find operators and sort properly", then a screenshot of five rider adds: "if you
-- find them give them to whoever uploaded and delete the question".
--
-- coaster-review's fair rides (credits all undated, one each):
--   NC State Fair is Powers Great American Midways with Wade Shows bringing the big
--   coasters. Super Cyclone, Mighty Mouse and two Wacky Worms are Wade's by name.
--   "Blue and Orange (don't know name)" is Wade's RC-48: blue track, orange supports
--   from 2009, photographed at this fair in 2011 and 2016 (Coasterpedia).
--   Cowboy Coaster: no source names its owner; it goes to Powers, who run the fair.
--   Wilson County Fair (Wilson, NC) is Big Rock Amusements: Dragon Wagon is theirs.
--   "Dragon" and "Dragon Coaster" move there too, as the rider named them (no source
--   shows Big Rock with more than one, so they may be the same ride).
-- The screenshot: Magic Mouse in Birmingham is Abie Danter Jnr.'s (pictured there in
-- 2025), Euro Coaster at Winter Wonderland is the Reverchon one under Buwalda Family,
-- American Eagle (2) went in 544. Sky Flyer was not on the site: a real Wiegand alpine
-- coaster (2011) at Holiday Valley, Ellicottville. Horror Hotel is a dark ride (EOS,
-- 2007): left for Carter.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM (VALUES (7188,'Coaster: Super Cyclone',4727),(7190,'Mighty Mouse',4663),(7185,'Wacky Worm',6297),(7193,'Wacky Worm',6298),(7187,'Blue and Orange (don’t know name)',6198),(7189,'Dragon Wagon',6273),(7204,'Magic Mouse (Birmingham Frankfurt Christmas Market)',6347),(7205,'Euro Coaster (Hyde Park Winter Wonderland)',1578)) v JOIN coasters f ON f.id = v.column1 AND f.name = v.column2 JOIN coasters t ON t.id = v.column3;
UPDATE rides SET coaster_id = CASE coaster_id WHEN 7188 THEN 4727 WHEN 7190 THEN 4663 WHEN 7185 THEN 6297 WHEN 7193 THEN 6298 WHEN 7187 THEN 6198 WHEN 7189 THEN 6273 WHEN 7204 THEN 6347 WHEN 7205 THEN 1578 END WHERE coaster_id IN (7188,7190,7185,7193,7187,7189,7204,7205);
UPDATE OR IGNORE rankings SET coaster_id = CASE coaster_id WHEN 7188 THEN 4727 WHEN 7190 THEN 4663 WHEN 7185 THEN 6297 WHEN 7193 THEN 6298 WHEN 7187 THEN 6198 WHEN 7189 THEN 6273 WHEN 7204 THEN 6347 WHEN 7205 THEN 1578 END WHERE coaster_id IN (7188,7190,7185,7193,7187,7189,7204,7205);
DELETE FROM coasters WHERE id IN (7188,7190,7185,7193,7187,7189,7204,7205) AND id NOT IN (SELECT coaster_id FROM rides);
INSERT INTO parks (name, lat, lon, region, travel, city) SELECT 'Holiday Valley', 42.2625, -78.6680, 'New York, US', 0, 'Ellicottville' WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Holiday Valley');
UPDATE coasters SET park = 'Powers Great American Midways' WHERE id = 7184 AND park = 'NC State Fair';
UPDATE coasters SET park = 'Big Rock Amusements' WHERE id IN (7186, 7191) AND park = 'Wilson County Fair';
UPDATE coasters SET park = 'Holiday Valley', manu = 'Wiegand', model = 'Wiegand Alpine', inv = 0, l = 4805, yr = 2011, opened = '2011', openedPrec = 'year' WHERE id = 7201 AND park = 'Sky High Adventure Club - (1)';
INSERT OR IGNORE INTO fair_events (operator, fair, place, years, note, added) VALUES ('Big Rock Amusements', 'Wilson County Fair', 'Wilson, North Carolina', NULL, NULL, date('now'));
INSERT OR REPLACE INTO rider_add_reviews (coaster_id, decision, by, at) SELECT id, 'approve', 'crblanchard', strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM coasters WHERE id = 7201 AND park = 'Holiday Valley';
DELETE FROM parks WHERE name IN ('NC State Fair', 'Wilson County Fair', 'Birmingham Frankfurt Christmas Market', 'Sky High Adventure Club - (1)') AND region IS NULL AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
