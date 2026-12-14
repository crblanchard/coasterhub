-- 470: lowercase words in English coaster names (Carter, 2026-12-14: "please
-- leave beyond the cloud but fix all the others"). Each gets a coaster_renamed
-- row, as Brocken Coaster did. Run the activity insert BEFORE the renames: it
-- finds the rows by their old names.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', r.column3, NULL, json_object('id', c.id, 'from', c.name, 'park', c.park) FROM (VALUES
 ('Cyclone roller coaster','Výstaviště Praha','Cyclone Roller Coaster'),
 ('Gold mine coaster','Fantasiland','Gold Mine Coaster'),
 ('Astro-ride','Freedom Land U.S.A','Astro-Ride'),
 ('Cro-coaster','Boudewijn Seapark','Cro-Coaster'),
 ('Chase through the Clouds','Silver Beach Amusement Park','Chase Through the Clouds')) r
JOIN coasters c ON c.name = r.column1 AND c.park = r.column2;
UPDATE coasters SET name = CASE name WHEN 'Cyclone roller coaster' THEN 'Cyclone Roller Coaster' WHEN 'Gold mine coaster' THEN 'Gold Mine Coaster' WHEN 'Astro-ride' THEN 'Astro-Ride' WHEN 'Cro-coaster' THEN 'Cro-Coaster' WHEN 'Chase through the Clouds' THEN 'Chase Through the Clouds' END WHERE (name = 'Cyclone roller coaster' AND park = 'Výstaviště Praha') OR (name = 'Gold mine coaster' AND park = 'Fantasiland') OR (name = 'Astro-ride' AND park = 'Freedom Land U.S.A') OR (name = 'Cro-coaster' AND park = 'Boudewijn Seapark') OR (name = 'Chase through the Clouds' AND park = 'Silver Beach Amusement Park');
