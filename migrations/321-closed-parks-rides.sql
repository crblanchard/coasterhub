-- 321: rides still shown as operating at parks that have shut for good
-- (Carter, 2026-12-04: "Whole park ones update but don't do the rest cause I
-- think a lot of those are sbno"). Closing dates from the open data's closed
-- fact for each ride (Coasterpedia, Wikipedia), the most precise one:
--   Space World (closed 2017-12-31, like its other six rows): Venus GP
--   Victorian Gardens (closed 2019): Mini Mouse
--   Oakwood (last day 2024-11-03, enwiki/dewiki for Megafobia and Speed):
--     Megafobia, Treetops Coaster, Crocodile Coaster; Speed: No Limits had
--     '2025' and is set to the same day
--   Niagara Amusement Park & Splash World: Crazy Mouse 2019, Max's Doggy Dog
--     Coaster 2021, Silver Comet 2025-09-22, Serpent 2025
--   Lakemont Park (closed 2023 with Leap-the-Dips): Skyliner, Little Leaper,
--     Lil'Leaper (two rows that look like one kiddie ride; left as they are)
-- Each change gets a coaster_edited activity row first, as the Worker writes
-- one; a second run finds every row already closed and does nothing.

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_edited', c.name, NULL, json_object('id', c.id, 'fields', json_array('closed', 'closedPrec'), 'via', '321') FROM coasters c JOIN (VALUES ('Venus GP','Space World','2017-12-31','day'), ('Mini Mouse','Victorian Gardens','2019','year'), ('Megafobia','Oakwood','2024-11-03','day'), ('Treetops Coaster','Oakwood','2024-11-03','day'), ('Crocodile Coaster','Oakwood','2024-11-03','day'), ('Speed: No Limits','Oakwood','2024-11-03','day'), ('Crazy Mouse','Niagara Amusement Park & Splash World','2019','year'), ('Max''s Doggy Dog Coaster','Niagara Amusement Park & Splash World','2021','year'), ('Silver Comet','Niagara Amusement Park & Splash World','2025-09-22','day'), ('Serpent','Niagara Amusement Park & Splash World','2025','year'), ('Skyliner','Lakemont Park','2023','year'), ('Little Leaper','Lakemont Park','2023','year'), ('Lil''Leaper','Lakemont Park','2023','year')) v ON c.name = v.column1 AND c.park = v.column2 WHERE c.closed IS NOT v.column3;
UPDATE coasters SET closed = v.column3, closedPrec = v.column4 FROM (VALUES ('Venus GP','Space World','2017-12-31','day'), ('Mini Mouse','Victorian Gardens','2019','year'), ('Megafobia','Oakwood','2024-11-03','day'), ('Treetops Coaster','Oakwood','2024-11-03','day'), ('Crocodile Coaster','Oakwood','2024-11-03','day'), ('Speed: No Limits','Oakwood','2024-11-03','day'), ('Crazy Mouse','Niagara Amusement Park & Splash World','2019','year'), ('Max''s Doggy Dog Coaster','Niagara Amusement Park & Splash World','2021','year'), ('Silver Comet','Niagara Amusement Park & Splash World','2025-09-22','day'), ('Serpent','Niagara Amusement Park & Splash World','2025','year'), ('Skyliner','Lakemont Park','2023','year'), ('Little Leaper','Lakemont Park','2023','year'), ('Lil''Leaper','Lakemont Park','2023','year')) v WHERE coasters.name = v.column1 AND coasters.park = v.column2 AND coasters.closed IS NOT v.column3;
