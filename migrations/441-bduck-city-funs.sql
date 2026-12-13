-- 441: the other nine B.Duck City Funs indoor parks, each with a B. Duck Be Playful.
-- Carter's screenshot, 2026-12-13: ten B.Duck Be Playful coasters, one per
-- B.Duck City Funs location. We had one (Xinda Jinmao Plaza, which Carter
-- says is a Tianhe one; its pin is already in Tianhe). Names follow the
-- existing "B. Duck" spelling, each park named by its district.
-- Carter: opening year 2026 for all ten; no other stats known.
-- Pins are district centres (estimates, listed in missing-parks.md).
INSERT INTO parks (name, lat, lon, region, travel)
SELECT v.column1, v.column2, v.column3, 'China', 0 FROM (VALUES
 ('B. Duck City Funs Wuzhong', 31.2700, 120.6300),
 ('B. Duck City Funs Tianhe', 23.1250, 113.3610),
 ('B. Duck City Funs Huidong', 22.9850, 114.7200),
 ('B. Duck City Funs Chancheng', 23.0200, 113.1200),
 ('B. Duck City Funs Xihu', 28.6600, 115.8800),
 ('B. Duck City Funs Binjiang', 30.2080, 120.2100),
 ('B. Duck City Funs Chaoyang', 39.9200, 116.4400),
 ('B. Duck City Funs Panyu', 22.9400, 113.3800),
 ('B. Duck City Funs Weiyang', 34.3300, 108.9500)
) v WHERE NOT EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), 'B. Duck Be Playful', p.name, 'Steel', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2026, '2026', 'year', NULL, NULL, 1
FROM parks p WHERE p.name LIKE 'B. Duck City Funs %' AND p.name <> 'B. Duck City Funs Xinda Jinmao Plaza'
 AND NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = 'B. Duck Be Playful' AND c.park = p.name);

UPDATE coasters SET yr = 2026, opened = '2026', openedPrec = 'year'
 WHERE name = 'B. Duck Be Playful' AND park = 'B. Duck City Funs Xinda Jinmao Plaza' AND opened IS NULL;

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.name = 'B. Duck Be Playful' AND c.park <> 'B. Duck City Funs Xinda Jinmao Plaza' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
