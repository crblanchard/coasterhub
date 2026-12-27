-- 684: Carter, 2026-12-27, on the three left from 683: "whichever name like before".
-- Dragon Roller Coaster (7714) is 3774 again, People's Choice's only coaster: merged as in 676, 3774 keeps its name, the other becomes a
-- search alias. jerrykoala's one undated ride moves (none on 3774). Power Dragon is on mampato.cl's Las Vizcachas page, and Montanha Maluca
-- on Internacional Shopping Guarulhos's (opened 2019-09-22), so each gets its own park. "Palenteology" was a typo. Rough pins: missing-parks.md.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 684 merge 7714 into 3774', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id IN (7714, 3774)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 684 merge 7714 into 3774');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', k.id, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 3774 AND k.name = 'Roller Coaster' WHERE c.id = 7714 AND c.name = 'Dragon Roller Coaster';
UPDATE rides SET coaster_id = 3774 WHERE coaster_id = 7714;
DELETE FROM rider_add_reviews WHERE coaster_id = 7714;
DELETE FROM coasters WHERE id = 7714 AND name = 'Dragon Roller Coaster' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (3774, 'Dragon Roller Coaster', 'search', '2026-12-27');
INSERT INTO parks (name, lat, lon, region, travel, city) SELECT v.* FROM (VALUES ('Mampato (Las Vizcachas)', -33.602, -70.518, 'Chile', 0, 'Puente Alto'), ('Neo Geo Family (Guarulhos)', -23.487, -46.549, 'Brazil', 0, 'Guarulhos')) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);
UPDATE coasters SET park = 'Mampato (Las Vizcachas)' WHERE id = 7702 AND name = 'Montana Power Dragon' AND park = 'Mampato';
UPDATE coasters SET park = 'Neo Geo Family (Guarulhos)', yr = 2019, opened = '2019-09-22', openedPrec = 'day' WHERE id = 7704 AND name = 'Montanha Maluca' AND park = 'Neo Geo Family';
UPDATE parks SET name = 'Paleontology Fantasy Park' WHERE name = 'Palenteology Fantasy Park';
UPDATE coasters SET park = 'Paleontology Fantasy Park' WHERE park = 'Palenteology Fantasy Park';
