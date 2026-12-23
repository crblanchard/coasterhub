-- 538: the two Wonder Splashes we lacked (Carter, 2026-12-23, RCDB search list:
-- Bangalore, Kochi, Hyderabad, Bhubaneswar, Chennai; "do we have all of these?").
-- Bhubaneswar is a new park (opened 2024-05-24, news reports), Chennai was on
-- file with Tanjora (park opened 2025-12-02). The list shows no dates, so each
-- ride gets its park's opening YEAR only. No maker or model, like the other three.
-- Ids start after every id ever added, not MAX(id): 537 had just deleted 7177 and
-- 7178, the first run reused them, and the old activity rows then claimed the new
-- rides. They were moved to 7179 and 7180 straight after (nobody had them yet).
-- Bhubaneswar's pin is ESTIMATED at Khordha, the nearest town to Kumbharbasta.
INSERT INTO parks (name, lat, lon, region, travel, city) SELECT 'Wonderla Amusement Park Bhubaneswar', 20.18, 85.62, 'India', 0, 'Bhubaneswar' WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Wonderla Amusement Park Bhubaneswar');
INSERT INTO coasters (id, name, park, type, yr, opened, openedPrec, laps) SELECT MAX((SELECT MAX(id) FROM coasters), (SELECT COALESCE(MAX(json_extract(detail, '$.id')), 0) FROM activity WHERE kind = 'coaster_added')) + ROW_NUMBER() OVER (), v.column1, v.column2, 'Steel', v.column3, v.column4, 'year', 1 FROM (VALUES ('Wonder Splash', 'Wonderla Amusement Park Bhubaneswar', 2024, '2024'), ('Wonder Splash', 'Wonderla Amusement Park Chennai', 2025, '2025')) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.name = 'Wonder Splash' AND c.park IN ('Wonderla Amusement Park Bhubaneswar', 'Wonderla Amusement Park Chennai') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
