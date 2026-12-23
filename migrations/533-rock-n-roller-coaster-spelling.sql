-- RCDB's spelling (Carter's screenshot, 2026-12-23): Rock 'n Roller Coaster, like Mini Rock 'n
-- Roller Coaster beside it. Runs after 532. The Old Indiana stop RCDB lists was storage only, so
-- it stays out (the storage rule).
UPDATE coasters SET name = 'Rock ''n Roller Coaster' WHERE name = 'Rock n'' Roller Coaster' AND park = 'Opryland USA';
UPDATE activity SET subject = replace(subject, 'Rock n'' Roller', 'Rock ''n Roller'), detail = replace(detail, 'Rock n'' Roller', 'Rock ''n Roller') WHERE detail LIKE '%"via":"532"%';
