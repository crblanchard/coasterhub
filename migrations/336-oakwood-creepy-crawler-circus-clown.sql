-- 336: two more Oakwood coasters (Carter, 2026-12-08: "add Creepy Crawler and
-- Circus Clown at Oakwood please. I'll add stats."). Dates from his message:
-- Circus Clown 1997-2018 (years only); Creepy Crawler 2017-08-01 to 2024-11-03,
-- the day Oakwood closed for good (same closing date as the park's other rides).
-- Maker, model and stats left NULL: Carter is filling them in. The Circus Clowns
-- at Pleasure Beach, Harbour Park and Southport are not linked as the same ride;
-- nothing says they are.
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Circus Clown','Oakwood','Steel',NULL,NULL,NULL,NULL,NULL,0,NULL,1997,'1997','year','2018','year',1),
 ('Creepy Crawler','Oakwood','Steel',NULL,NULL,NULL,NULL,NULL,0,NULL,2017,'2017-08-01','day','2024-11-03','day',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'Oakwood' AND c.name IN ('Circus Clown', 'Creepy Crawler') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id) ORDER BY c.id;
