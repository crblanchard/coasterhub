-- 471: Sparky's split into one park per RCDB park, named "Sparky's (Mall, City)"
-- (Carter, 2026-12-14: "can we put mall names on all of them maybe so it's
-- consistent ... Sparky's (Aseer Mall, Abha)"). 468 had one park per city.
-- Which ride is at which park comes from Carter's screenshots of each RCDB
-- park page (mall from its Location line). Ta'if's page names no mall, so it
-- stays "Sparky's (Ta'if)"; Mecca's is a complex, "Al Hokair Time".
-- Two rides are new: Medina Alnoor Mall's Roller Coaster (<= 2016) and Mecca's
-- Spinning Coaster (SBF MX608 = 'SBF Visa Spinner', 2017).
-- Rides that were " (Old)" only because they shared a city park lose it.
-- Pins: Wikidata where it has the mall (Kingdom Centre, Riyadh Gallery,
-- Panorama, Al Nakheel, Red Sea, Alandalus, Khalidiyah, Mushrif); the rest are
-- estimates, listed in missing-parks.md.

-- New parks (old city parks whose name changes are renamed below instead).
INSERT INTO parks (name, lat, lon, region, travel) SELECT v.* FROM (VALUES
 ('Sparky''s (Salam Mall, Riyadh)', 24.5920, 46.6430, 'Saudi Arabia', 0),
 ('Sparky''s (Panorama Mall, Riyadh)', 24.6923, 46.6695, 'Saudi Arabia', 0),
 ('Sparky''s (Al Nakheel Mall, Riyadh)', 24.7656, 46.7159, 'Saudi Arabia', 0),
 ('Sparky''s (Riyadh Gallery Mall, Riyadh)', 24.7431, 46.6581, 'Saudi Arabia', 0),
 ('Sparky''s (Kingdom Centre, Riyadh)', 24.7114, 46.6744, 'Saudi Arabia', 0),
 ('Sparky''s (Red Sea Mall, Jeddah)', 21.6278, 39.1111, 'Saudi Arabia', 0),
 ('Sparky''s (Alandalus Mall, Jeddah)', 21.5078, 39.2158, 'Saudi Arabia', 0),
 ('Sparky''s (Dareen Mall, Dammam)', 26.4555, 50.0935, 'Saudi Arabia', 0),
 ('Sparky''s (Alnoor Mall, Medina)', 24.4430, 39.6220, 'Saudi Arabia', 0),
 ('Sparky''s (Mazyad Mall, Abu Dhabi)', 24.3420, 54.5370, 'United Arab Emirates', 0),
 ('Sparky''s (Mushrif Mall, Abu Dhabi)', 24.4342, 54.4130, 'United Arab Emirates', 0),
 ('Sparky''s (Al Hokair Time, Mecca)', 21.3891, 39.8579, 'Saudi Arabia', 0)
) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);

-- Move rides out of the shared city parks (matched by name + park + opening year).
UPDATE coasters SET park = 'Sparky''s (Salam Mall, Riyadh)' WHERE park = 'Sparky''s (Riyadh)' AND name = 'Dragon Coaster';
UPDATE coasters SET park = 'Sparky''s (Panorama Mall, Riyadh)' WHERE park = 'Sparky''s (Riyadh)' AND name = 'Formula Fun';
UPDATE coasters SET park = 'Sparky''s (Al Nakheel Mall, Riyadh)' WHERE park = 'Sparky''s (Riyadh)' AND name = 'Spinning Coaster' AND opened = '2014';
UPDATE coasters SET park = 'Sparky''s (Riyadh Gallery Mall, Riyadh)' WHERE park = 'Sparky''s (Riyadh)' AND name = 'Roller Coaster' AND opened = '2008';
UPDATE coasters SET park = 'Sparky''s (Kingdom Centre, Riyadh)', name = 'Spinning Coaster' WHERE park = 'Sparky''s (Riyadh)' AND name = 'Spinning Coaster (Old)';
UPDATE coasters SET park = 'Sparky''s (Kingdom Centre, Riyadh)' WHERE park = 'Sparky''s (Riyadh)' AND name = 'Unknown' AND opened = '2019';
UPDATE coasters SET park = 'Sparky''s (Red Sea Mall, Jeddah)', name = 'Roller Coaster' WHERE park = 'Sparky''s (Jeddah)' AND name = 'Roller Coaster (Old)';
UPDATE coasters SET park = 'Sparky''s (Alandalus Mall, Jeddah)' WHERE park = 'Sparky''s (Jeddah)' AND name = 'Dragon Coaster';
UPDATE coasters SET park = 'Sparky''s (Dareen Mall, Dammam)', name = 'Roller Coaster' WHERE park = 'Sparky''s (Dammam)' AND name = 'Roller Coaster (Old)';
UPDATE coasters SET park = 'Sparky''s (Mazyad Mall, Abu Dhabi)' WHERE park = 'Sparky''s (Abu Dhabi)' AND name = 'Speedy Coaster';
UPDATE coasters SET park = 'Sparky''s (Mushrif Mall, Abu Dhabi)' WHERE park = 'Sparky''s (Abu Dhabi)' AND name = 'Crazy Twister';
UPDATE coasters SET name = 'Roller Coaster' WHERE park = 'Sparky''s (Riyadh)' AND name = 'Roller Coaster (Old)' AND opened = '2006';

-- Rename the city parks that keep one ride (park, its rides, its aliases).
-- Riyadh's leftover is the Hayat Mall inverted coaster (2006-2021).
UPDATE parks SET name = CASE name
 WHEN 'Sparky''s (Riyadh)' THEN 'Sparky''s (Hayat Mall, Riyadh)'
 WHEN 'Sparky''s (Jeddah)' THEN 'Sparky''s (Aziz Mall, Jeddah)'
 WHEN 'Sparky''s (Dammam)' THEN 'Sparky''s (Mall of Dhahran, Dammam)'
 WHEN 'Sparky''s (Medina)' THEN 'Sparky''s (Al Rashid Mega Mall, Medina)'
 WHEN 'Sparky''s (Abu Dhabi)' THEN 'Sparky''s (Khalidiyah Mall, Abu Dhabi)'
 WHEN 'Sparky''s (Fujairah)' THEN 'Sparky''s (Lulu Mall, Fujairah)'
 WHEN 'Sparky''s (Howtat Bani Tamim)' THEN 'Sparky''s (Almaken Mall, Howtat Bani Tamim)'
 WHEN 'Sparky''s (Jizan)' THEN 'Sparky''s (Al Rashid Mall, Jizan)'
 WHEN 'Sparky''s (Abha)' THEN 'Sparky''s (Aseer Mall, Abha)'
 WHEN 'Sparky''s (Al Mubarraz)' THEN 'Sparky''s (Al Ahsa Mall, Al Mubarraz)'
 WHEN 'Sparky''s (Dawadmi)' THEN 'Sparky''s (Almakan Mall, Dawadmi)'
 WHEN 'Sparky''s (Ras al-Khaimah)' THEN 'Sparky''s (RAK Mall, Ras al-Khaimah)'
 WHEN 'Sparky''s (Dubai)' THEN 'Sparky''s (Al Ghurair Centre, Dubai)' END
 WHERE name IN ('Sparky''s (Riyadh)','Sparky''s (Jeddah)','Sparky''s (Dammam)','Sparky''s (Medina)','Sparky''s (Abu Dhabi)','Sparky''s (Fujairah)','Sparky''s (Howtat Bani Tamim)','Sparky''s (Jizan)','Sparky''s (Abha)','Sparky''s (Al Mubarraz)','Sparky''s (Dawadmi)','Sparky''s (Ras al-Khaimah)','Sparky''s (Dubai)');
UPDATE coasters SET park = CASE park
 WHEN 'Sparky''s (Riyadh)' THEN 'Sparky''s (Hayat Mall, Riyadh)'
 WHEN 'Sparky''s (Jeddah)' THEN 'Sparky''s (Aziz Mall, Jeddah)'
 WHEN 'Sparky''s (Dammam)' THEN 'Sparky''s (Mall of Dhahran, Dammam)'
 WHEN 'Sparky''s (Medina)' THEN 'Sparky''s (Al Rashid Mega Mall, Medina)'
 WHEN 'Sparky''s (Abu Dhabi)' THEN 'Sparky''s (Khalidiyah Mall, Abu Dhabi)'
 WHEN 'Sparky''s (Fujairah)' THEN 'Sparky''s (Lulu Mall, Fujairah)'
 WHEN 'Sparky''s (Howtat Bani Tamim)' THEN 'Sparky''s (Almaken Mall, Howtat Bani Tamim)'
 WHEN 'Sparky''s (Jizan)' THEN 'Sparky''s (Al Rashid Mall, Jizan)'
 WHEN 'Sparky''s (Abha)' THEN 'Sparky''s (Aseer Mall, Abha)'
 WHEN 'Sparky''s (Al Mubarraz)' THEN 'Sparky''s (Al Ahsa Mall, Al Mubarraz)'
 WHEN 'Sparky''s (Dawadmi)' THEN 'Sparky''s (Almakan Mall, Dawadmi)'
 WHEN 'Sparky''s (Ras al-Khaimah)' THEN 'Sparky''s (RAK Mall, Ras al-Khaimah)'
 WHEN 'Sparky''s (Dubai)' THEN 'Sparky''s (Al Ghurair Centre, Dubai)' END
 WHERE park IN ('Sparky''s (Riyadh)','Sparky''s (Jeddah)','Sparky''s (Dammam)','Sparky''s (Medina)','Sparky''s (Abu Dhabi)','Sparky''s (Fujairah)','Sparky''s (Howtat Bani Tamim)','Sparky''s (Jizan)','Sparky''s (Abha)','Sparky''s (Al Mubarraz)','Sparky''s (Dawadmi)','Sparky''s (Ras al-Khaimah)','Sparky''s (Dubai)');
-- The old Riyadh search aliases (from before 468) follow the Hayat Mall park,
-- and "Sparky's (Riyadh)" itself (the park's name for years) joins them.
UPDATE park_aliases SET park = 'Sparky''s (Hayat Mall, Riyadh)' WHERE park = 'Sparky''s (Riyadh)';
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Sparky''s (Hayat Mall, Riyadh)', 'Sparky''s (Riyadh)', 'search', date('now'));

-- The two new rides.
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Roller Coaster','Sparky''s (Alnoor Mall, Medina)','Steel',NULL,NULL,NULL,NULL,NULL,0,NULL,2016,'2016','year',NULL,NULL,1),
 ('Spinning Coaster','Sparky''s (Al Hokair Time, Mecca)','Steel','SBF Visa','SBF Visa Spinner',NULL,NULL,NULL,0,NULL,2017,'2017','year',NULL,NULL,1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.park IN ('Sparky''s (Alnoor Mall, Medina)', 'Sparky''s (Al Hokair Time, Mecca)') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);

-- Today's /updates rows follow the rides to their new parks and names.
UPDATE activity SET subject = (SELECT name FROM coasters WHERE id = json_extract(activity.detail, '$.id')), detail = json_set(detail, '$.park', (SELECT park FROM coasters WHERE id = json_extract(activity.detail, '$.id'))) WHERE kind = 'coaster_added' AND json_extract(detail, '$.park') LIKE 'Sparky''s (%' AND json_extract(detail, '$.park') NOT LIKE '%,%';
UPDATE activity SET detail = json_set(detail, '$.at', json((SELECT json_group_array(json_object('id', c.id, 'park', c.park, 'name', c.name)) FROM coasters c JOIN same_ride s ON s.coaster = c.id WHERE s.ride = json_extract(activity.detail, '$.ride')))) WHERE kind = 'same_ride_set' AND json_extract(detail, '$.via') = '468';
