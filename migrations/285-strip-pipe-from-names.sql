-- 285: three coasters added from Coasterpedia park tables came in with a stray
-- leading "|" (a table-cell separator the reader kept): |Diving Coaster
-- (GrinPa), |Texas Twister (Julianatoren), |Achterbahn (Tatzmania Löffingen).
-- Carter, 2026-11-30: "remove the |". Their coaster_added rows are corrected
-- too (they were added minutes before; no rename row). The reader now strips
-- it (coasterpedia-parks-pull.py). Safe to run twice.
UPDATE activity SET subject = ltrim(subject, '| ') WHERE kind = 'coaster_added' AND subject LIKE '|%';
UPDATE coasters SET name = ltrim(name, '| ') WHERE name LIKE '|%' AND NOT EXISTS (SELECT 1 FROM coasters o WHERE o.park = coasters.park AND o.name = ltrim(coasters.name, '| '));
