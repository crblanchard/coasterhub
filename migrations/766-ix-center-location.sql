-- 766: IX Center (added by a rider 2026-12-29 with no location) is the I-X Center in Cleveland, home of the spring I-X Indoor Amusement Park,
-- which ended when the building closed in 2020 (coaster101, Wikipedia). Pin from Wikipedia. Its rides were travelling showmen's: Wild Mouse
-- is probably Reithoffer's (6192); Dragon Wagon could be Bates' (7439) or Rockwell's (7260). Its two coasters (8301, 8302) wait on Carter.
UPDATE parks SET lat = 41.3985, lon = -81.85312, region = 'Ohio, US', city = 'Cleveland', travel = 0 WHERE name = 'IX Center' AND lat IS NULL AND region IS NULL;
