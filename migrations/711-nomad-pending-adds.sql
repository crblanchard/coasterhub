-- Carter, 2026-12-28: "Can you look at all the pending added by riders and address/summarize".
-- One rider's import filed ten coasters under Six Flags AstroWorld with their list's own line
-- numbers in the names. Their list names the real park for each, and nine are already here:
--   Giant Digger, Giant Splash, Mysterious Cookie Train: Lotte World Adventure Busan
--   Children's Roller Coaster: Quancheng Euro Park (Children Coaster)
--   Dragon Roaring Heaven, Clouds of Fairyland: Wansuishan Taihu Bay Park, our Joyland
--   "Forest Park" is Suzhou Amusement Land Forest World, whose four coasters are the list's four:
--   Rebirth (its broken rail coaster), Jungle Airship (a spinning mini coaster), Goose Adventure (its
--   family coaster) and Beyond the cloud, which the import had matched.
-- The tenth, Parent-Child Roller Coaster, is their list's one at Oriental Heritage (Ningbo): the one at
-- Glorious Orient (Ningbo) they already have. It moves to that park and stays in the queue.
-- The rider holds none of the nine already, so nothing doubles. Nobody has any of the ten ranked.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 711 pending adds', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id BETWEEN 8175 AND 8184) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 711 pending adds');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', v.column3, 'park', t.park, 'via', 'sql') FROM (VALUES (8175,3198,'Giant Digger'),(8176,3200,'Giant Splash'),(8177,3201,'Mysterious Cookie Train'),(8179,4955,'Children''s Roller Coaster'),(8180,832,'Dragon Roaring Heaven'),(8181,831,'Clouds of Fairyland'),(8182,3162,'Jungle Airship'),(8183,838,'Rebirth'),(8184,839,'Goose Adventure')) v JOIN coasters f ON f.id = v.column1 AND f.park = 'Six Flags AstroWorld' JOIN coasters t ON t.id = v.column2;
UPDATE rides SET coaster_id = CASE coaster_id WHEN 8175 THEN 3198 WHEN 8176 THEN 3200 WHEN 8177 THEN 3201 WHEN 8179 THEN 4955 WHEN 8180 THEN 832 WHEN 8181 THEN 831 WHEN 8182 THEN 3162 WHEN 8183 THEN 838 WHEN 8184 THEN 839 END WHERE coaster_id IN (8175,8176,8177,8179,8180,8181,8182,8183,8184);
DELETE FROM coasters WHERE id IN (8175,8176,8177,8179,8180,8181,8182,8183,8184) AND park = 'Six Flags AstroWorld' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE coasters SET name = 'Parent-Child Roller Coaster', park = 'Oriental Heritage (Ningbo)', model = 'Kiddie' WHERE id = 8178 AND park = 'Six Flags AstroWorld';
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT v.column1, v.column2, 'search', '2026-12-28' FROM (VALUES (838,'Rebirth'),(838,'绝处重生'),(3162,'Jungle Airship'),(3162,'丛林飞艇'),(839,'Goose Adventure'),(839,'鹅冒险'),(4955,'Children''s Roller Coaster'),(4955,'儿童过山车'),(3161,'冲上云霄')) v WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases a WHERE a.coaster_id = v.column1 AND a.former_name = v.column2);
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Lotte World Adventure Busan - Magic Forest','Lotte World Adventure Busan','search','2026-12-28'),('Fanta Park Glorious Orient (Ningbo)','Glorious Orient Ningbo','search','2026-12-28'),('Glorious Orient (Hongze)','Glorious Orient Huai''an','search','2026-12-28'),('Joyland','Wansuishan Taihu Bay Park','search','2026-12-28');
INSERT OR IGNORE INTO rider_add_reviews (coaster_id, decision, by, at) SELECT id, 'approve', 'crblanchard', strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM coasters WHERE id = 8185;
