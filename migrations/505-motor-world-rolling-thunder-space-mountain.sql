-- 505: three items from Carter's old notes, 2026-12-21.
--
-- 1. Motor World (Virginia Beach, VA), from his RCDB screenshots. Operating
--    since 1994 or earlier; pin estimated from the street address (700 South
--    Birdneck Road), listed in missing-parks.md.
--      Crazy Mouse: Reverchon spinner, 2000-05-24 to 2001. "Now travels with
--        Amusements of America", whose Crazy Mouse (6185, Reverchon Spinner,
--        2002, operating) is the home of the relocation group.
--      Motorworld Express: Allan Herschell Little Dipper, 2005-05-28 to
--        "2010 - 2011" (the last year named, per the rule).
--      Wacky Worm: Fajume, 2000 to 2001. Joins the Wacky Worms group.
--      Wild Wind is left out: it never opened there ("not believed to have
--        ever opened to the public").
--
-- 2. Rolling Thunder (Six Flags Great Adventure, 4555) was one row, but it
--    was two tracks racing side by side, so two credits. Carter: "give him
--    both credits". 4555 becomes "Rolling Thunder (Left)" and a "(Right)" row
--    with the same stats is added; every ride on Left is copied to Right with
--    the same date. Rankings are left alone (Right starts unranked).
--
-- 3. Disneyland's original Space Mountain, 1977-05-27 to 2003-04-10, from
--    Coasterpedia (76 ft, 28 mph, 3,559 ft, 3:00). Rebuilt as the current
--    one (17), which is a different coaster, so no relocation link. Named
--    "Space Mountain (Old)" like Big Thunder Mountain Railroad (Old).
--
-- Matched by name + park throughout; a second run changes nothing.

INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Motor World', 36.8320, -75.9985, 'Virginia, US', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Motor World');

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Crazy Mouse','Motor World','Steel','Reverchon','Reverchon Spinner',42.7,29.1,1377.9,0,90,2000,'2000-05-24','day','2001','year',1),
 ('Motorworld Express','Motor World','Steel','Allan Herschell','Allan Herschell Little Dipper',NULL,NULL,NULL,0,NULL,2005,'2005-05-28','day','2011','year',1),
 ('Wacky Worm','Motor World','Steel','Fajume','Wacky Worm',NULL,NULL,NULL,0,NULL,2000,'2000','year','2001','year',1),
 ('Rolling Thunder (Right)','Six Flags Great Adventure','Wood','Frontier Construction Company',NULL,96.0,56.0,3200.0,0,130,1979,'1979-06-06','day','2013-09-08','day',1),
 ('Space Mountain (Old)','Disneyland','Steel',NULL,'Indoor',76.0,28.0,3559.0,0,180,1977,'1977-05-27','day','2003-04-10','day',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);

INSERT INTO activity (at, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'coaster_renamed', 'Rolling Thunder (Left)', json_object('id', c.id, 'from', c.name, 'park', c.park) FROM coasters c WHERE c.name = 'Rolling Thunder' AND c.park = 'Six Flags Great Adventure';

UPDATE coasters SET name = 'Rolling Thunder (Left)' WHERE name = 'Rolling Thunder' AND park = 'Six Flags Great Adventure';

INSERT INTO rides (user_slug, coaster_id, d) SELECT l.user_slug, r.id, l.d FROM rides l, coasters r WHERE l.coaster_id = (SELECT id FROM coasters WHERE name = 'Rolling Thunder (Left)' AND park = 'Six Flags Great Adventure') AND r.name = 'Rolling Thunder (Right)' AND r.park = 'Six Flags Great Adventure' AND NOT EXISTS (SELECT 1 FROM rides x WHERE x.coaster_id = r.id AND x.user_slug = l.user_slug AND coalesce(x.d, '') = coalesce(l.d, ''));

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE ((c.park = 'Motor World') OR (c.name = 'Rolling Thunder (Right)' AND c.park = 'Six Flags Great Adventure') OR (c.name = 'Space Mountain (Old)' AND c.park = 'Disneyland')) AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;

INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE c.park = 'Motor World' AND c.name = 'Wacky Worm' AND g.name = 'Wacky Worms' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id);

INSERT OR IGNORE INTO same_ride (coaster, ride) SELECT c.id, h.id FROM coasters c, coasters h WHERE h.name = 'Crazy Mouse' AND h.park = 'Amusements of America' AND (c.id = h.id OR (c.name = 'Crazy Mouse' AND c.park = 'Motor World'));

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'same_ride_set', h.name, (SELECT COUNT(*) FROM same_ride s WHERE s.ride = h.id), json_object('ride', h.id, 'at', (SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = h.id), 'via', '505') FROM coasters h WHERE h.name = 'Crazy Mouse' AND h.park = 'Amusements of America' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'same_ride_set' AND a.detail LIKE '%"via":"505"%' AND json_extract(a.detail, '$.ride') = h.id);

-- After the link: Amusements of America's Crazy Mouse (6185) took the speed
-- and duration it lacked from the Motor World row (what 223 does, run for
-- this one group only).
INSERT OR REPLACE INTO coaster_sources (coaster_id, field, source, ref) SELECT 6185, f, 'manual', 'relocation (223)' FROM (SELECT 's' f UNION ALL SELECT 'dur') WHERE (SELECT name FROM coasters WHERE id = 6185) = 'Crazy Mouse';
UPDATE coasters SET s = COALESCE(s, 29.1), dur = COALESCE(dur, 90) WHERE id = 6185 AND name = 'Crazy Mouse' AND park = 'Amusements of America';

-- Carter, after: "add to rankings yeah". Each of the five riders who ranked
-- Rolling Thunder (Left) gets (Right) in the place just below it; everything
-- after it moves down one. Guarded so a second run does nothing.
UPDATE rankings SET pos = pos + 1 WHERE user_slug IN (SELECT user_slug FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Rolling Thunder (Left)' AND park = 'Six Flags Great Adventure')) AND user_slug NOT IN (SELECT user_slug FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Rolling Thunder (Right)' AND park = 'Six Flags Great Adventure')) AND pos > (SELECT l.pos FROM rankings l WHERE l.user_slug = rankings.user_slug AND l.coaster_id = (SELECT id FROM coasters WHERE name = 'Rolling Thunder (Left)' AND park = 'Six Flags Great Adventure'));
INSERT INTO rankings (user_slug, coaster_id, pos) SELECT l.user_slug, r.id, l.pos + 1 FROM rankings l, coasters r WHERE l.coaster_id = (SELECT id FROM coasters WHERE name = 'Rolling Thunder (Left)' AND park = 'Six Flags Great Adventure') AND r.name = 'Rolling Thunder (Right)' AND r.park = 'Six Flags Great Adventure' AND NOT EXISTS (SELECT 1 FROM rankings x WHERE x.user_slug = l.user_slug AND x.coaster_id = r.id);
