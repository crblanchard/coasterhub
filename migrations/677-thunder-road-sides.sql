-- 677: Thunder Road (Carowinds), sides named by state and color (Carter, 2026-12-27: "maybe call them north
-- carolina/blue and south carolina/silver or vice versa whatever they were"). North Carolina ran the blue train and
-- South Carolina the gray one (Wikipedia's infobox; coasternation.com, "Farewell, Thunder Road!"), so Blue = NC, Silver = SC.
-- Same shape as "Stardust Racers (Photon/Yellow)". The old and one-word forms stay as 'search' names, which match
-- imports and old links but do not show as former names. No rides touched.
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT c.id, v.column2, 'search', NULL FROM (VALUES (1240,'Thunder Road (Blue)'),(1240,'Thunder Road (North Carolina)'),(1241,'Thunder Road (Silver)'),(1241,'Thunder Road (South Carolina)'),(1241,'Thunder Road (Gray)')) v JOIN coasters c ON c.id = v.column1 AND c.park = 'Carowinds';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', v.column3, NULL, json_object('id', c.id, 'from', c.name, 'park', c.park) FROM (VALUES (1240,'Thunder Road (Blue)','Thunder Road (North Carolina/Blue)'),(1241,'Thunder Road (Silver)','Thunder Road (South Carolina/Silver)')) v JOIN coasters c ON c.id = v.column1 AND c.name = v.column2;
UPDATE coasters SET name = CASE id WHEN 1240 THEN 'Thunder Road (North Carolina/Blue)' ELSE 'Thunder Road (South Carolina/Silver)' END WHERE (id = 1240 AND name = 'Thunder Road (Blue)') OR (id = 1241 AND name = 'Thunder Road (Silver)');
