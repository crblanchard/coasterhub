-- 311: former names two or more parks both had, which 309 left out because a
-- former name (park_aliases' key) can belong to one park only. Carter,
-- 2026-12-02 ("Do #1"): each gets the name with its place added. Skipped: Happy
-- Valley and Fun Spot America (the parks' names still say it), and Butlin's
-- Amusement Park at Manning Family (a showman, no one place). Idempotent.
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT v.column1, v.column2, 'coasterpedia', date('now') FROM (VALUES
 ('California''s Great America', 'Marriott''s Great America (Santa Clara)'),
 ('Six Flags Great America', 'Marriott''s Great America (Gurnee)'),
 ('Funland Amusement Park', 'Butlin''s Amusement Park (Hayling Island)'),
 ('Harbour Park', 'Butlin''s Amusement Park (Littlehampton)'),
 ('Clarence Pier', 'Butlin''s Amusement Park (Southsea)'),
 ('Dunes Leisure Family Fun Fair', 'Butlin''s Amusement Park (Mablethorpe)'),
 ('Go Bananas', 'Jeepers! (Illinois)'),
 ('Laugh Out Loud Stations', 'Jeepers! (Maryland)'),
 ('Zonkers', 'Jeepers! (Kansas)')
) v WHERE EXISTS (SELECT 1 FROM parks p WHERE p.name = v.column1);
